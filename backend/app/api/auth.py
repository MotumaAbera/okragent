"""Authentication dependency for anonymous user identification."""
import uuid
from typing import Optional
from fastapi import Depends, Header, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.db.models import User
from app.services.user_service import user_service
from app.utils.logger import logger


async def get_current_user(
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    db: AsyncSession = Depends(get_db)
) -> User:
    """Extract and validate user from X-User-Id header.
    
    This dependency:
    1. Extracts the X-User-Id header
    2. Validates it's a valid UUID
    3. Gets or creates the user in the database
    
    Raises:
        HTTPException 400: If header is missing or invalid UUID
    """
    if not x_user_id:
        raise HTTPException(
            status_code=400,
            detail="X-User-Id header is required. Please include your anonymous user ID."
        )
    
    # Validate UUID format
    try:
        user_uuid = uuid.UUID(x_user_id)
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid X-User-Id format. Must be a valid UUID."
        )
    
    # Get or create user
    user = await user_service.get_or_create_user(db, user_uuid)
    
    return user


async def get_optional_user(
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    db: AsyncSession = Depends(get_db)
) -> Optional[User]:
    """Optional user extraction - doesn't fail if header is missing.
    
    Useful for endpoints that work differently for authenticated vs anonymous users.
    """
    if not x_user_id:
        return None
    
    try:
        user_uuid = uuid.UUID(x_user_id)
    except ValueError:
        return None
    
    return await user_service.get_or_create_user(db, user_uuid)

