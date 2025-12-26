"""Service for managing anonymous users."""
import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.utils.logger import logger


class UserService:
    """Service for user CRUD operations."""
    
    async def get_or_create_user(
        self, 
        db: AsyncSession, 
        user_id: uuid.UUID
    ) -> User:
        """Get existing user or create a new anonymous user.
        
        This is the main entry point for user identification.
        If the user_id doesn't exist, we create a new anonymous user.
        """
        user = await self.get_user(db, user_id)
        
        if not user:
            user = await self.create_user(db, user_id)
            logger.info(f"Created new anonymous user: {user_id}")
        
        return user
    
    async def create_user(
        self, 
        db: AsyncSession, 
        user_id: uuid.UUID
    ) -> User:
        """Create a new anonymous user with a specific ID."""
        user = User(
            id=user_id,
            email=None,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        db.add(user)
        await db.flush()
        return user
    
    async def get_user(
        self, 
        db: AsyncSession, 
        user_id: uuid.UUID
    ) -> Optional[User]:
        """Get a user by ID."""
        result = await db.execute(
            select(User).where(User.id == user_id)
        )
        return result.scalar_one_or_none()
    
    async def get_user_by_email(
        self, 
        db: AsyncSession, 
        email: str
    ) -> Optional[User]:
        """Get a user by email (for recovery)."""
        result = await db.execute(
            select(User).where(User.email == email)
        )
        return result.scalar_one_or_none()
    
    async def update_email(
        self, 
        db: AsyncSession, 
        user_id: uuid.UUID,
        email: str
    ) -> Optional[User]:
        """Set or update recovery email for a user."""
        # Check if email is already in use by another user
        existing = await self.get_user_by_email(db, email)
        if existing and existing.id != user_id:
            raise ValueError("Email is already linked to another account")
        
        await db.execute(
            update(User)
            .where(User.id == user_id)
            .values(email=email, updated_at=datetime.utcnow())
        )
        
        logger.info(f"Updated recovery email for user {user_id}")
        return await self.get_user(db, user_id)
    
    async def check_email_available(
        self, 
        db: AsyncSession, 
        email: str
    ) -> bool:
        """Check if an email is available for registration."""
        existing = await self.get_user_by_email(db, email)
        return existing is None


# Singleton instance
user_service = UserService()

