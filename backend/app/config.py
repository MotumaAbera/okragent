"""Configuration management for OKR Agent Backend."""
import os
from pathlib import Path
from pydantic_settings import BaseSettings
from typing import Optional

# Load environment variables from .env files
from dotenv import load_dotenv

# Try to load from root .env and backend_python/.env
root_env = Path(__file__).parent.parent.parent / ".env"
backend_env = Path(__file__).parent.parent / ".env"

load_dotenv(root_env)
load_dotenv(backend_env)
load_dotenv()  # Load from current directory


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    # Server
    port: int = int(os.getenv("BACKEND_PORT", os.getenv("PORT", "5004")))
    
    # OpenAI
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    model: str = os.getenv("AI_MODEL", "gpt-4o-mini")
    temperature: float = float(os.getenv("AI_TEMPERATURE", "0.4"))
    max_tokens: int = int(os.getenv("AI_MAX_TOKENS", "2048"))
    
    # PostgreSQL
    database_url: str = os.getenv("DATABASE_URL", "")
    
    # Qdrant
    qdrant_url: str = os.getenv("QDRANT_URL", "")
    qdrant_api_key: str = os.getenv("QDRANT_API_KEY", os.getenv("QDRANT_API", ""))
    qdrant_collection: str = os.getenv("QDRANT_COLLECTION", "okr-pipeline-v2")
    qdrant_ssl_verify: bool = os.getenv("QDRANT_SSL_VERIFY", "true").lower() in ("true", "1", "yes")
    
    # Chunking
    chunk_size: int = int(os.getenv("CHUNK_SIZE", "900"))
    chunk_overlap: int = int(os.getenv("CHUNK_OVERLAP", "150"))
    chunk_max_size: int = int(os.getenv("CHUNK_MAX_SIZE", "1200"))
    chunk_min_size: int = int(os.getenv("CHUNK_MIN_SIZE", "250"))
    
    class Config:
        env_file = ".env"
        case_sensitive = False


config = Settings()

