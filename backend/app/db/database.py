"""Async SQLAlchemy database connection setup."""
import re
from typing import AsyncGenerator
from sqlalchemy import text, URL
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    create_async_engine,
    async_sessionmaker
)
from sqlalchemy.pool import NullPool
from app.config import config
from app.utils.logger import logger


def get_async_database_url() -> URL | None:
    """Build async database URL, properly handling special characters in password."""
    url_str = config.database_url or ""
    if not url_str:
        return None
    
    # Remove quotes if present
    url_str = url_str.strip('"').strip("'")
    
    try:
        # Parse URL manually to handle @ in password
        # Format: postgresql://user:password@host:port/database
        # The password can contain @ so we match from end: @host:port/database
        match = re.match(
            r'^(?:postgresql|postgres)://([^:]+):(.+)@([^@:]+):(\d+)/(.+?)(?:\?.*)?$',
            url_str
        )
        
        if match:
            user, password, host, port, database = match.groups()
            
            # Build URL using SQLAlchemy URL class
            # Note: We need to ensure password is passed correctly
            return URL.create(
                drivername="postgresql+asyncpg",
                username=user,
                password=password,
                host=host,
                port=int(port),
                database=database
            )
        else:
            logger.warning(f"Could not parse DATABASE_URL with regex, trying fallback")
            # Fallback: try simple string replacement
            if url_str.startswith("postgres://"):
                url_str = url_str.replace("postgres://", "postgresql+asyncpg://", 1)
            elif url_str.startswith("postgresql://"):
                url_str = url_str.replace("postgresql://", "postgresql+asyncpg://", 1)
            return url_str
            
    except Exception as e:
        logger.error(f"Failed to parse DATABASE_URL: {e}")
        return None


def get_async_database_url_string() -> str:
    """Get the database URL as a string for alembic."""
    url = get_async_database_url()
    if url is None:
        return ""
    if isinstance(url, str):
        return url
    # Render without hiding password for actual connection
    return url.render_as_string(hide_password=False)


# Create async engine
DATABASE_URL = get_async_database_url()

# For asyncpg, we need to pass the URL object directly, not as string
# This preserves the password without double-encoding
engine = create_async_engine(
    DATABASE_URL,
    poolclass=NullPool,
    echo=config.debug if hasattr(config, 'debug') else False
) if DATABASE_URL else None

# Create session factory
async_session_factory = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False
) if engine else None


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency to get database session."""
    if not async_session_factory:
        raise RuntimeError("Database not configured. Set DATABASE_URL environment variable.")
    
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def init_db() -> bool:
    """Initialize database connection and verify connectivity."""
    if not engine:
        logger.warning("Database URL not configured. Database features disabled.")
        return False
    
    try:
        async with engine.begin() as conn:
            await conn.execute(text("SELECT 1"))
        logger.info("Database connection established successfully")
        return True
    except Exception as e:
        logger.error(f"Failed to connect to database: {e}")
        return False


async def close_db() -> None:
    """Close database connections."""
    if engine:
        await engine.dispose()
        logger.info("Database connections closed")
