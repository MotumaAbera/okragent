"""PostgreSQL service for audit logging and persistence."""
import psycopg2
from psycopg2 import pool
from typing import Optional, Any
import asyncio
from concurrent.futures import ThreadPoolExecutor
from app.config import config
from app.utils.logger import logger

connection_pool: Optional[pool.ThreadedConnectionPool] = None
executor = ThreadPoolExecutor(max_workers=5)

# Initialize connection pool
if config.database_url:
    try:
        # Parse connection string properly
        import re
        # Check if it's a valid PostgreSQL URL format
        if not config.database_url.startswith(('postgres://', 'postgresql://')):
            raise ValueError("Invalid database URL format")
        ssl_mode = "require" if "amazonaws.com" in config.database_url else None
        connection_pool = psycopg2.pool.ThreadedConnectionPool(
            minconn=1,
            maxconn=5,
            dsn=config.database_url,
            sslmode=ssl_mode
        )
        logger.info("PostgreSQL connection pool initialized")
    except Exception as e:
        logger.warn(f"Failed to initialize PostgreSQL connection pool: {e}. Using in-memory persistence only.")
        connection_pool = None
else:
    logger.warn("DATABASE_URL not set, using in-memory persistence only.")


def _run_query_sync(text: str, params: tuple = ()) -> Optional[Any]:
    """Synchronous query execution."""
    if not connection_pool:
        return None
    
    conn = None
    try:
        conn = connection_pool.getconn()
        cursor = conn.cursor()
        cursor.execute(text, params)
        
        # For SELECT queries, fetch results
        if text.strip().upper().startswith("SELECT"):
            result = cursor.fetchall()
            cursor.close()
            return result
        else:
            # For INSERT/UPDATE/DELETE, commit and return rowcount
            conn.commit()
            rowcount = cursor.rowcount
            cursor.close()
            return rowcount
    except Exception as e:
        logger.error("PostgreSQL query failed", exc_info=e)
        if conn:
            conn.rollback()
        return None
    finally:
        if conn:
            connection_pool.putconn(conn)


async def run_query(text: str, params: tuple = ()) -> Optional[Any]:
    """Execute a PostgreSQL query asynchronously."""
    if not connection_pool:
        return None
    
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(executor, _run_query_sync, text, params)

