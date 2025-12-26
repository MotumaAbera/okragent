"""FastAPI application entry point."""
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from datetime import datetime
import time

from app.config import config
from app.utils.logger import logger
from app.db.database import init_db, close_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager for startup/shutdown events."""
    # Startup
    logger.info("Starting OKR Agent Backend...")
    db_connected = await init_db()
    if db_connected:
        logger.info("Database connection established")
    else:
        logger.warning("Running without database - some features disabled")
    
    yield
    
    # Shutdown
    logger.info("Shutting down OKR Agent Backend...")
    await close_db()


app = FastAPI(
    title="OKR Agent Backend",
    description="Backend API for OKR generation, validation, and refinement",
    version="2.1.0",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify allowed origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request logging middleware
@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Log HTTP requests and responses."""
    start_time = time.time()
    logger.info(f"[http:start] {request.method} {request.url.path}")
    
    try:
        response = await call_next(request)
        duration = (time.time() - start_time) * 1000
        logger.info(f"[http:finish] {request.method} {request.url.path} {response.status_code} {duration:.2f}ms")
        return response
    except Exception as e:
        duration = (time.time() - start_time) * 1000
        logger.error(f"[http:error] {request.method} {request.url.path} {duration:.2f}ms", exc_info=e)
        raise


# Health check endpoint
@app.get("/health")
async def health():
    """Health check endpoint."""
    return {
        "status": "ok",
        "timestamp": datetime.now().isoformat(),
        "version": "2.1.0"
    }


# Database health check
@app.get("/health/db")
async def health_db():
    """Database health check endpoint."""
    from sqlalchemy import text
    from app.db.database import engine
    
    if not engine:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unavailable",
                "message": "Database not configured",
                "timestamp": datetime.now().isoformat()
            }
        )
    
    try:
        async with engine.begin() as conn:
            result = await conn.execute(text("SELECT 1"))
            result.fetchone()
        return {
            "status": "ok",
            "message": "Database connected",
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "message": str(e),
                "timestamp": datetime.now().isoformat()
            }
        )


# Include API routes
from app.api.routes import router as api_router
from app.api.ingest_routes import router as ingest_router
from app.api.session_routes import router as session_router
from app.api.chat_routes import router as chat_router
from app.api.export_routes import router as export_router
from app.api.user_routes import router as user_router

# Main API routes (build, validate, validate/pipeline, etc.)
app.include_router(api_router, prefix="/api", tags=["api"])
# Ingestion routes for document processing
app.include_router(ingest_router, prefix="/api", tags=["ingestion"])
# Session management routes
app.include_router(session_router, prefix="/api", tags=["sessions"])
# Chat routes
app.include_router(chat_router, prefix="/api", tags=["chat"])
# Export routes
app.include_router(export_router, prefix="/api", tags=["export"])
# User management routes
app.include_router(user_router, prefix="/api", tags=["user"])


# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Handle unhandled exceptions."""
    logger.error("Unhandled error", exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error."}
    )


if __name__ == "__main__":
    import uvicorn
    logger.info(f"OKR backend starting on port {config.port}")
    uvicorn.run(app, host="0.0.0.0", port=config.port)
