# OKR Agent Backend - Python Implementation

This is the Python backend for the OKR Agent application, migrated from Node.js to resolve Qdrant connection issues and leverage Python's superior AI/ML ecosystem.

## Setup

### 1. Install Dependencies

```bash
# Create virtual environment (recommended)
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Environment Variables

Create a `.env` file in the project root (or use the existing one) with:

```env
BACKEND_PORT=5004
OPENAI_API_KEY=your_openai_key
AI_MODEL=gpt-4o-mini
AI_TEMPERATURE=0.4
AI_MAX_TOKENS=2048
DATABASE_URL=your_postgres_url
QDRANT_URL=https://your-qdrant-url
QDRANT_API_KEY=your_qdrant_api_key
QDRANT_COLLECTION=okr-ssot
```

Note: `QDRANT_API_KEY` can also be set as `QDRANT_API` (for compatibility).

### 3. Run the Server

```bash
# Development
python -m app.main

# Or using uvicorn directly
uvicorn app.main:app --host 0.0.0.0 --port 5004 --reload
```

### 4. API Documentation

Once running, visit:
- Swagger UI: http://localhost:5004/docs
- ReDoc: http://localhost:5004/redoc

## API Endpoints

- `POST /api/build` - Generate OKR draft
- `POST /api/validate` - Validate OKR draft
- `POST /api/submit` - Submit validated OKR
- `POST /api/escalate` - Escalate validation issue
- `POST /api/knowledge` - Ingest knowledge documents
- `DELETE /api/knowledge/{id}` - Delete specific document
- `DELETE /api/knowledge` - Delete all documents
- `GET /api/knowledge/test?collection=<name>` - Test Qdrant connection
- `GET /health` - Health check

## Project Structure

```
backend_python/
├── app/
│   ├── main.py              # FastAPI application
│   ├── config.py            # Configuration
│   ├── api/
│   │   ├── routes.py        # API route handlers
│   │   └── schemas.py       # Pydantic schemas
│   ├── services/
│   │   ├── qdrant_service.py    # Qdrant operations
│   │   ├── openai_service.py    # LangChain OpenAI
│   │   └── postgres_service.py   # PostgreSQL
│   ├── core/
│   │   ├── orchestrator.py  # Main business logic
│   │   ├── rules.py         # Validation rules
│   │   └── store.py          # In-memory store
│   └── utils/
│       └── logger.py         # Logging
├── logs/                     # Log files
├── requirements.txt
└── README.md
```

## Key Improvements

1. **Qdrant Connection**: Native Python client with better connection handling
2. **Type Safety**: Pydantic for request/response validation
3. **Auto Documentation**: FastAPI generates OpenAPI docs automatically
4. **Better Error Handling**: Comprehensive error messages and logging
5. **Async Support**: Full async/await for better performance

## Migration Notes

- All API endpoints maintain the same request/response formats for frontend compatibility
- Environment variable names are the same (with Python naming conventions internally)
- Logging format is similar to Node.js version for consistency

