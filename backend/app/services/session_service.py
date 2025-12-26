"""Service for managing OKR sessions."""
import uuid
from datetime import datetime
from typing import List, Optional
from sqlalchemy import select, update, delete, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import OKRSession, OKRSubmission, ValidationReport, ChatMessage
from app.utils.logger import logger


class SessionService:
    """Service for OKR session CRUD operations."""
    
    async def create_session(
        self, 
        db: AsyncSession, 
        title: str
    ) -> OKRSession:
        """Create a new OKR session."""
        session = OKRSession(
            id=uuid.uuid4(),
            title=title[:255],  # Truncate if too long
            status="active",
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        db.add(session)
        await db.flush()
        logger.info(f"Created session {session.id}")
        return session
    
    async def get_session(
        self, 
        db: AsyncSession, 
        session_id: uuid.UUID,
        include_submissions: bool = False,
        include_messages: bool = False
    ) -> Optional[OKRSession]:
        """Get a session by ID with optional relationships."""
        query = select(OKRSession).where(OKRSession.id == session_id)
        
        if include_submissions:
            query = query.options(
                selectinload(OKRSession.submissions).selectinload(OKRSubmission.report)
            )
        if include_messages:
            query = query.options(selectinload(OKRSession.messages))
        
        result = await db.execute(query)
        return result.scalar_one_or_none()
    
    async def list_sessions(
        self, 
        db: AsyncSession,
        limit: int = 50,
        offset: int = 0,
        status: Optional[str] = None
    ) -> List[OKRSession]:
        """List all sessions with pagination."""
        query = select(OKRSession).order_by(OKRSession.updated_at.desc())
        
        if status:
            query = query.where(OKRSession.status == status)
        
        query = query.limit(limit).offset(offset)
        
        # Include latest submission info
        query = query.options(
            selectinload(OKRSession.submissions).selectinload(OKRSubmission.report)
        )
        
        result = await db.execute(query)
        return list(result.scalars().all())
    
    async def update_session(
        self, 
        db: AsyncSession, 
        session_id: uuid.UUID,
        title: Optional[str] = None,
        status: Optional[str] = None
    ) -> Optional[OKRSession]:
        """Update session fields."""
        update_data = {"updated_at": datetime.utcnow()}
        
        if title is not None:
            update_data["title"] = title[:255]
        if status is not None:
            update_data["status"] = status
        
        await db.execute(
            update(OKRSession)
            .where(OKRSession.id == session_id)
            .values(**update_data)
        )
        
        return await self.get_session(db, session_id)
    
    async def delete_session(
        self, 
        db: AsyncSession, 
        session_id: uuid.UUID
    ) -> bool:
        """Permanently delete a session and all related data."""
        result = await db.execute(
            delete(OKRSession).where(OKRSession.id == session_id)
        )
        deleted = result.rowcount > 0
        if deleted:
            logger.info(f"Deleted session {session_id}")
        return deleted
    
    async def get_session_count(self, db: AsyncSession) -> int:
        """Get total number of sessions."""
        result = await db.execute(select(func.count(OKRSession.id)))
        return result.scalar() or 0


# Singleton instance
session_service = SessionService()

