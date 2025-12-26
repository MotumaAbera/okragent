"""FastAPI application entry point."""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from datetime import datetime
import time
# Routes are included below
from app.config import config
from app.utils.logger import logger

app = FastAPI(
    title="OKR Agent Backend",
    description="Backend API for OKR generation and validation",
    version="2.0.0"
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
        "timestamp": datetime.now().isoformat()
    }


# Include API routes
from app.api.routes import router as api_router
from app.api.ingest_routes import router as ingest_router

# Main API routes (build, validate, validate/pipeline, etc.)
app.include_router(api_router, prefix="/api", tags=["api"])
# Ingestion routes for document processing
app.include_router(ingest_router, prefix="/api", tags=["ingestion"])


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

