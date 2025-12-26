"""Startup script for the backend."""
import uvicorn
from app.main import app
from app.config import config
from app.utils.logger import logger

if __name__ == "__main__":
    logger.info(f"OKR backend starting on port {config.port}")
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=config.port,
        reload=True
    )

