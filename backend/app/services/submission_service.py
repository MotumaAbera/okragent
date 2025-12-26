"""Service for managing OKR submissions and validation reports."""
import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import OKRSession, OKRSubmission, ValidationReport
from app.core.pipeline import OKRValidationPipeline
from app.utils.logger import logger


class SubmissionService:
    """Service for OKR submission operations."""
    
    def __init__(self):
        self.pipeline = OKRValidationPipeline()
    
    async def create_submission(
        self,
        db: AsyncSession,
        session_id: uuid.UUID,
        raw_input: str,
        run_validation: bool = True
    ) -> OKRSubmission:
        """Create a new submission and optionally run validation."""
        # Get next version number
        version_result = await db.execute(
            select(func.coalesce(func.max(OKRSubmission.version), 0))
            .where(OKRSubmission.session_id == session_id)
        )
        next_version = version_result.scalar() + 1
        
        # Create submission
        submission = OKRSubmission(
            id=uuid.uuid4(),
            session_id=session_id,
            version=next_version,
            raw_input=raw_input,
            created_at=datetime.utcnow()
        )
        db.add(submission)
        await db.flush()
        
        logger.info(f"Created submission {submission.id} (v{next_version}) for session {session_id}")
        
        # Run validation pipeline if requested
        if run_validation:
            try:
                report = await self._run_validation(db, submission)
                submission.report = report
                
                # Update parsed OKR from pipeline (parser_output is already a dict)
                if report.parser_output:
                    submission.parsed_okr = report.parser_output
                    await db.flush()
                    
            except Exception as e:
                logger.error(f"Validation failed for submission {submission.id}: {e}")
                # Create a failed report
                report = ValidationReport(
                    id=uuid.uuid4(),
                    submission_id=submission.id,
                    verdict="FAILED",
                    report_markdown=f"# Validation Error\n\nAn error occurred during validation:\n\n{str(e)}",
                    created_at=datetime.utcnow()
                )
                db.add(report)
                await db.flush()
        
        # Update session timestamp
        session = await db.get(OKRSession, session_id)
        if session:
            session.updated_at = datetime.utcnow()
            
            # Update session title from first objective if this is v1
            if next_version == 1 and submission.parsed_okr:
                objectives = submission.parsed_okr.get("objectives", [])
                if objectives and len(objectives) > 0:
                    # Use 'raw' for human-readable title, fallback to 'normalized'
                    first_obj = objectives[0].get("raw") or objectives[0].get("normalized", "")
                    if first_obj:
                        session.title = first_obj[:255]
        
        return submission
    
    async def _run_validation(
        self,
        db: AsyncSession,
        submission: OKRSubmission
    ) -> ValidationReport:
        """Run the validation pipeline and store results."""
        
        # Run the pipeline - it returns a dict with status, verdict, report, and optionally intermediate
        result = await self.pipeline.run(
            raw_okr_text=submission.raw_input,
            include_intermediate=True
        )
        
        # Handle error case
        if result.get("status") == "error":
            logger.error(f"Pipeline error: {result.get('error')}")
            report = ValidationReport(
                id=uuid.uuid4(),
                submission_id=submission.id,
                verdict="FAILED",
                report_markdown=f"# Validation Error\n\n{result.get('error', 'Unknown error')}",
                created_at=datetime.utcnow()
            )
            db.add(report)
            await db.flush()
            return report
        
        # Extract intermediate outputs
        intermediate = result.get("intermediate", {})
        
        # Create report from pipeline results
        report = ValidationReport(
            id=uuid.uuid4(),
            submission_id=submission.id,
            verdict=result.get("verdict", "FAILED"),
            report_markdown=result.get("report", ""),
            parser_output=intermediate.get("parser"),
            classifier_output=intermediate.get("classifier"),
            objective_validation=intermediate.get("objective_validator"),
            kr_validation=intermediate.get("kr_validator"),
            relationship_validation=intermediate.get("relationship_validator"),
            created_at=datetime.utcnow()
        )
        
        db.add(report)
        await db.flush()
        
        logger.info(f"Created validation report {report.id} with verdict {report.verdict}")
        return report
    
    async def get_submission(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        include_report: bool = True
    ) -> Optional[OKRSubmission]:
        """Get a submission by ID."""
        query = select(OKRSubmission).where(OKRSubmission.id == submission_id)
        
        if include_report:
            query = query.options(selectinload(OKRSubmission.report))
        
        result = await db.execute(query)
        return result.scalar_one_or_none()
    
    async def get_submission_by_version(
        self,
        db: AsyncSession,
        session_id: uuid.UUID,
        version: int
    ) -> Optional[OKRSubmission]:
        """Get a submission by session and version."""
        query = (
            select(OKRSubmission)
            .where(OKRSubmission.session_id == session_id)
            .where(OKRSubmission.version == version)
            .options(selectinload(OKRSubmission.report))
        )
        result = await db.execute(query)
        return result.scalar_one_or_none()
    
    async def get_session_submissions(
        self,
        db: AsyncSession,
        session_id: uuid.UUID,
        include_reports: bool = False
    ) -> List[OKRSubmission]:
        """Get all submissions for a session."""
        query = (
            select(OKRSubmission)
            .where(OKRSubmission.session_id == session_id)
            .order_by(OKRSubmission.version.desc())
        )
        
        if include_reports:
            query = query.options(selectinload(OKRSubmission.report))
        
        result = await db.execute(query)
        return list(result.scalars().all())
    
    async def get_latest_submission(
        self,
        db: AsyncSession,
        session_id: uuid.UUID
    ) -> Optional[OKRSubmission]:
        """Get the latest submission for a session."""
        query = (
            select(OKRSubmission)
            .where(OKRSubmission.session_id == session_id)
            .order_by(OKRSubmission.version.desc())
            .limit(1)
            .options(selectinload(OKRSubmission.report))
        )
        result = await db.execute(query)
        return result.scalar_one_or_none()
    
    async def compare_versions(
        self,
        db: AsyncSession,
        session_id: uuid.UUID,
        version1: int,
        version2: int
    ) -> Dict[str, Any]:
        """Compare two submission versions."""
        sub1 = await self.get_submission_by_version(db, session_id, version1)
        sub2 = await self.get_submission_by_version(db, session_id, version2)
        
        if not sub1 or not sub2:
            return {"error": "One or both versions not found"}
        
        return {
            "version1": {
                "version": sub1.version,
                "raw_input": sub1.raw_input,
                "parsed_okr": sub1.parsed_okr,
                "verdict": sub1.report.verdict if sub1.report else None,
                "created_at": sub1.created_at.isoformat()
            },
            "version2": {
                "version": sub2.version,
                "raw_input": sub2.raw_input,
                "parsed_okr": sub2.parsed_okr,
                "verdict": sub2.report.verdict if sub2.report else None,
                "created_at": sub2.created_at.isoformat()
            }
        }


# Singleton instance
submission_service = SubmissionService()

