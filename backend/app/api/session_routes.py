"""API routes for OKR session management."""
import uuid
from typing import Optional, List, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.db.models import User
from app.api.auth import get_current_user
from app.services.session_service import session_service
from app.services.submission_service import submission_service
from app.utils.logger import logger


router = APIRouter(prefix="/sessions", tags=["sessions"])


# ============ Request/Response Models ============

class CreateSessionRequest(BaseModel):
    """Request to create a new session."""
    okr_text: str = Field(..., min_length=10, description="Initial OKR text to validate")

class SubmitOKRRequest(BaseModel):
    """Request to submit an OKR for validation."""
    okr_text: str = Field(..., min_length=10, description="OKR text to validate")

class UpdateSessionRequest(BaseModel):
    """Request to update a session."""
    title: Optional[str] = Field(None, max_length=255)
    status: Optional[str] = Field(None, pattern="^(active|completed)$")

class SubmissionSummary(BaseModel):
    """Summary of a submission."""
    id: str
    version: int
    verdict: Optional[str]
    created_at: str
    
    class Config:
        from_attributes = True

class SessionResponse(BaseModel):
    """Response with session details."""
    id: str
    title: str
    status: str
    created_at: str
    updated_at: str
    submission_count: int
    latest_version: Optional[int]
    latest_verdict: Optional[str]

class SessionDetailResponse(BaseModel):
    """Response with full session details including submissions."""
    id: str
    title: str
    status: str
    created_at: str
    updated_at: str
    submissions: List[SubmissionSummary]

class SubmissionResponse(BaseModel):
    """Response with submission details."""
    id: str
    session_id: str
    version: int
    raw_input: str
    parsed_okr: Optional[dict]
    verdict: Optional[str]
    report_markdown: Optional[str]
    created_at: str

class CompareResponse(BaseModel):
    """Response comparing two versions."""
    version1: dict
    version2: dict


# ============ Session Endpoints ============

@router.post("", response_model=SessionDetailResponse)
async def create_session(
    request: CreateSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Create a new OKR session and run initial validation."""
    logger.info(f"[api:sessions] Creating new session for user {current_user.id}")
    
    # Create session with placeholder title
    session = await session_service.create_session(
        db, 
        user_id=current_user.id,
        title="New OKR Session"
    )
    
    # Create first submission with validation
    submission = await submission_service.create_submission(
        db,
        session_id=session.id,
        raw_input=request.okr_text,
        run_validation=True
    )
    
    # Refresh session to get updated title
    session = await session_service.get_session(
        db, session.id, user_id=current_user.id, include_submissions=True
    )
    
    return SessionDetailResponse(
        id=str(session.id),
        title=session.title,
        status=session.status,
        created_at=session.created_at.isoformat(),
        updated_at=session.updated_at.isoformat(),
        submissions=[
            SubmissionSummary(
                id=str(submission.id),
                version=submission.version,
                verdict=submission.report.verdict if submission.report else None,
                created_at=submission.created_at.isoformat()
            )
        ]
    )


@router.get("", response_model=List[SessionResponse])
async def list_sessions(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    status: Optional[str] = Query(None, pattern="^(active|completed)$"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """List all sessions for the current user with pagination."""
    sessions = await session_service.list_sessions(
        db, user_id=current_user.id, limit=limit, offset=offset, status=status
    )
    
    result = []
    for session in sessions:
        latest = session.submissions[-1] if session.submissions else None
        result.append(SessionResponse(
            id=str(session.id),
            title=session.title,
            status=session.status,
            created_at=session.created_at.isoformat(),
            updated_at=session.updated_at.isoformat(),
            submission_count=len(session.submissions),
            latest_version=latest.version if latest else None,
            latest_verdict=latest.report.verdict if latest and latest.report else None
        ))
    
    return result


@router.get("/{session_id}", response_model=SessionDetailResponse)
async def get_session(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get session details with all submissions (only if owned by current user)."""
    session = await session_service.get_session(
        db, session_id, user_id=current_user.id, include_submissions=True
    )
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    return SessionDetailResponse(
        id=str(session.id),
        title=session.title,
        status=session.status,
        created_at=session.created_at.isoformat(),
        updated_at=session.updated_at.isoformat(),
        submissions=[
            SubmissionSummary(
                id=str(sub.id),
                version=sub.version,
                verdict=sub.report.verdict if sub.report else None,
                created_at=sub.created_at.isoformat()
            )
            for sub in session.submissions
        ]
    )


@router.patch("/{session_id}", response_model=SessionResponse)
async def update_session(
    session_id: uuid.UUID,
    request: UpdateSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update session title or status (only if owned by current user)."""
    session = await session_service.update_session(
        db, session_id,
        user_id=current_user.id,
        title=request.title,
        status=request.status
    )
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # Get submission info
    latest = await submission_service.get_latest_submission(db, session_id)
    submissions = await submission_service.get_session_submissions(db, session_id)
    
    return SessionResponse(
        id=str(session.id),
        title=session.title,
        status=session.status,
        created_at=session.created_at.isoformat(),
        updated_at=session.updated_at.isoformat(),
        submission_count=len(submissions),
        latest_version=latest.version if latest else None,
        latest_verdict=latest.report.verdict if latest and latest.report else None
    )


@router.delete("/{session_id}")
async def delete_session(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Permanently delete a session and all related data (only if owned by current user)."""
    deleted = await session_service.delete_session(db, session_id, user_id=current_user.id)
    
    if not deleted:
        raise HTTPException(status_code=404, detail="Session not found")
    
    return {"message": "Session deleted successfully"}


# ============ Submission Endpoints ============

@router.post("/{session_id}/submit", response_model=SubmissionResponse)
async def submit_okr(
    session_id: uuid.UUID,
    request: SubmitOKRRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Submit a new OKR version for validation (only if session owned by current user)."""
    # Verify session exists and belongs to user
    session = await session_service.get_session(db, session_id, user_id=current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # Create submission
    submission = await submission_service.create_submission(
        db,
        session_id=session_id,
        raw_input=request.okr_text,
        run_validation=True
    )
    
    return SubmissionResponse(
        id=str(submission.id),
        session_id=str(submission.session_id),
        version=submission.version,
        raw_input=submission.raw_input,
        parsed_okr=submission.parsed_okr,
        verdict=submission.report.verdict if submission.report else None,
        report_markdown=submission.report.report_markdown if submission.report else None,
        created_at=submission.created_at.isoformat()
    )


@router.get("/{session_id}/submissions", response_model=List[SubmissionSummary])
async def list_submissions(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get all submission versions for a session (only if owned by current user)."""
    # Verify session exists and belongs to user
    session = await session_service.get_session(db, session_id, user_id=current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    submissions = await submission_service.get_session_submissions(
        db, session_id, include_reports=True
    )
    
    return [
        SubmissionSummary(
            id=str(sub.id),
            version=sub.version,
            verdict=sub.report.verdict if sub.report else None,
            created_at=sub.created_at.isoformat()
        )
        for sub in submissions
    ]


@router.get("/{session_id}/submissions/{version}", response_model=SubmissionResponse)
async def get_submission(
    session_id: uuid.UUID,
    version: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get a specific submission version with full report (only if session owned by current user)."""
    # Verify session belongs to user
    session = await session_service.get_session(db, session_id, user_id=current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    submission = await submission_service.get_submission_by_version(
        db, session_id, version
    )
    
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    
    return SubmissionResponse(
        id=str(submission.id),
        session_id=str(submission.session_id),
        version=submission.version,
        raw_input=submission.raw_input,
        parsed_okr=submission.parsed_okr,
        verdict=submission.report.verdict if submission.report else None,
        report_markdown=submission.report.report_markdown if submission.report else None,
        created_at=submission.created_at.isoformat()
    )


@router.get("/{session_id}/compare", response_model=CompareResponse)
async def compare_versions(
    session_id: uuid.UUID,
    v1: int = Query(..., ge=1, description="First version to compare"),
    v2: int = Query(..., ge=1, description="Second version to compare"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Compare two submission versions (only if session owned by current user)."""
    # Verify session belongs to user
    session = await session_service.get_session(db, session_id, user_id=current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    result = await submission_service.compare_versions(db, session_id, v1, v2)
    
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    
    return CompareResponse(**result)

