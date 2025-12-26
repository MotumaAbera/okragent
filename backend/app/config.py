"""Configuration management for OKR Agent Backend."""
import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field
from typing import Optional

# Load environment variables from .env files
from dotenv import load_dotenv

# Try to load from root .env and backend/.env
root_env = Path(__file__).parent.parent.parent / ".env"
backend_env = Path(__file__).parent.parent / ".env"

load_dotenv(root_env)
load_dotenv(backend_env)
load_dotenv()  # Load from current directory


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=False,
        extra="ignore"  # Ignore extra fields from .env
    )
    
    # Server
    port: int = Field(default=5004, alias="BACKEND_PORT")
    
    # OpenAI
    openai_api_key: str = Field(default="", alias="OPENAI_API_KEY")
    model: str = Field(default="gpt-4o-mini", alias="AI_MODEL")
    temperature: float = Field(default=0.4, alias="AI_TEMPERATURE")
    max_tokens: int = Field(default=2048, alias="AI_MAX_TOKENS")
    
    # PostgreSQL
    database_url: str = Field(default="", alias="DATABASE_URL")
    
    # Qdrant
    qdrant_url: str = Field(default="", alias="QDRANT_URL")
    qdrant_api_key: str = Field(default="", alias="QDRANT_API_KEY")
    qdrant_collection: str = Field(default="okr-pipeline-v2", alias="QDRANT_COLLECTION")
    qdrant_ssl_verify: bool = Field(default=True, alias="QDRANT_SSL_VERIFY")
    
    # Chunking
    chunk_size: int = Field(default=900, alias="CHUNK_SIZE")
    chunk_overlap: int = Field(default=150, alias="CHUNK_OVERLAP")
    chunk_max_size: int = Field(default=1200, alias="CHUNK_MAX_SIZE")
    chunk_min_size: int = Field(default=250, alias="CHUNK_MIN_SIZE")
    
    # Debug
    debug: bool = Field(default=False, alias="DEBUG")


config = Settings()
