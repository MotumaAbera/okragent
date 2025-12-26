"""Async SQLAlchemy database connection setup."""
from typing import AsyncGenerator
from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    create_async_engine,
    async_sessionmaker
)
from sqlalchemy.pool import NullPool
from app.config import config
from app.utils.logger import logger

# Convert standard postgres URL to async format
def get_async_database_url() -> str:
    """Convert DATABASE_URL to async format for asyncpg."""
    url = config.database_url or ""
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url

# Create async engine
DATABASE_URL = get_async_database_url()

engine = create_async_engine(
    DATABASE_URL,
    poolclass=NullPool,  # Better for serverless/async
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
            # Test connection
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

