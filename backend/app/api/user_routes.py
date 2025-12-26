"""API routes for user management."""
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.db.models import User
from app.api.auth import get_current_user
from app.services.user_service import user_service
from app.utils.logger import logger


router = APIRouter(prefix="/user", tags=["user"])


# ============ Request/Response Models ============

class UserResponse(BaseModel):
    """Response with user info."""
    id: str
    email: Optional[str]
    has_recovery_email: bool
    created_at: str
    
class RegisterEmailRequest(BaseModel):
    """Request to register a recovery email."""
    email: EmailStr = Field(..., description="Email address for account recovery")

class RegisterEmailResponse(BaseModel):
    """Response after registering email."""
    success: bool
    message: str
    email: str

class CheckEmailRequest(BaseModel):
    """Request to check if email is available."""
    email: EmailStr


# ============ User Endpoints ============

@router.get("/me", response_model=UserResponse)
async def get_current_user_info(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get current user information."""
    return UserResponse(
        id=str(current_user.id),
        email=current_user.email,
        has_recovery_email=current_user.email is not None,
        created_at=current_user.created_at.isoformat()
    )


@router.post("/recovery-email", response_model=RegisterEmailResponse)
async def register_recovery_email(
    request: RegisterEmailRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Register or update recovery email for the current user.
    
    This email can be used to recover access if the user clears their browser data.
    Magic link functionality will be added in a future update.
    """
    logger.info(f"[api:user] Registering recovery email for user {current_user.id}")
    
    try:
        updated_user = await user_service.update_email(
            db, 
            user_id=current_user.id, 
            email=request.email
        )
        
        return RegisterEmailResponse(
            success=True,
            message="Recovery email registered successfully. You can use this email to recover your data if you clear your browser.",
            email=request.email
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/recovery-email")
async def remove_recovery_email(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Remove recovery email from the current user."""
    logger.info(f"[api:user] Removing recovery email for user {current_user.id}")
    
    # Set email to None
    from sqlalchemy import update
    from app.db.models import User as UserModel
    from datetime import datetime
    
    await db.execute(
        update(UserModel)
        .where(UserModel.id == current_user.id)
        .values(email=None, updated_at=datetime.utcnow())
    )
    
    return {"success": True, "message": "Recovery email removed"}


@router.post("/check-email")
async def check_email_availability(
    request: CheckEmailRequest,
    db: AsyncSession = Depends(get_db)
):
    """Check if an email address is available for registration."""
    is_available = await user_service.check_email_available(db, request.email)
    
    return {
        "email": request.email,
        "available": is_available
    }


@router.get("/stats")
async def get_user_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get statistics for the current user."""
    from sqlalchemy import select, func
    from app.db.models import OKRSession, OKRSubmission
    
    # Count sessions
    session_count = await db.execute(
        select(func.count(OKRSession.id))
        .where(OKRSession.user_id == current_user.id)
    )
    
    # Count total submissions
    submission_count = await db.execute(
        select(func.count(OKRSubmission.id))
        .join(OKRSession)
        .where(OKRSession.user_id == current_user.id)
    )
    
    return {
        "session_count": session_count.scalar() or 0,
        "submission_count": submission_count.scalar() or 0,
        "has_recovery_email": current_user.email is not None
    }

