# Node.js to Python Backend Migration Plan

## Executive Summary

This plan outlines the migration of the OKR Agent backend from Node.js to Python to resolve Qdrant connection timeout issues and leverage Python's superior ecosystem for AI/ML and vector database operations.

---

## 1. Current Architecture Analysis

### 1.1 Current Node.js Stack
- **Framework**: Express.js
- **AI/LLM**: LangChain (JavaScript)
- **Vector DB**: @qdrant/js-client-rest (has connection timeout issues)
- **Database**: PostgreSQL (pg library)
- **Validation**: Zod schemas
- **Logging**: Custom file-based logger

### 1.2 Key Components to Migrate

#### API Endpoints
1. `POST /api/build` - Generate OKR drafts
2. `POST /api/validate` - Validate OKR drafts
3. `POST /api/submit` - Submit validated OKRs
4. `POST /api/escalate` - Escalate validation issues
5. `POST /api/knowledge` - Ingest knowledge documents to Qdrant
6. `DELETE /api/knowledge/:id` - Delete specific document
7. `DELETE /api/knowledge` - Delete all documents
8. `GET /api/knowledge/test` - Test Qdrant connection
9. `GET /health` - Health check

#### Core Services
- **Qdrant Service**: Vector DB operations (SSOT retrieval, document ingestion/deletion)
- **OpenAI Adapter**: LangChain integration for OKR generation and validation
- **PostgreSQL Service**: Audit logging and persistence
- **Orchestrator**: Main business logic (build, validate, submit, escalate)
- **Deterministic Rules**: Rule-based validation logic
- **Memory Store**: In-memory state management
- **Logger**: File-based logging with rotation

---

## 2. Python Technology Stack

### 2.1 Recommended Stack

#### Web Framework
- **FastAPI** (Recommended)
  - Modern, fast, async support
  - Automatic OpenAPI documentation
  - Built-in request validation (Pydantic)
  - Excellent for AI/ML APIs
  - Alternative: Flask (simpler, synchronous)

#### AI/LLM Framework
- **LangChain (Python)**
  - Direct migration path from LangChain JS
  - Better ecosystem and community support
  - Native Python integration

#### Vector Database
- **qdrant-client (Python)**
  - Official Python client
  - Better connection handling
  - More reliable for cloud deployments
  - No undici timeout issues

#### Database
- **psycopg2** or **asyncpg**
  - PostgreSQL driver
  - asyncpg for async operations (if using FastAPI async)

#### Validation & Schemas
- **Pydantic v2**
  - Type-safe data validation
  - Similar to Zod but Python-native
  - Excellent FastAPI integration

#### Logging
- **Python logging** module
  - Built-in, robust
  - File handlers with rotation
  - JSON formatting option

#### Additional Libraries
- **python-dotenv**: Environment variable management
- **httpx** or **requests**: HTTP client (if needed)
- **uvicorn**: ASGI server for FastAPI

---

## 3. Project Structure

```
backend_python/
├── app/
│   ├── __init__.py
│   ├── main.py                 # FastAPI app initialization
│   ├── config.py               # Configuration management
│   │
│   ├── api/
│   │   ├── __init__.py
│   │   ├── routes.py            # API route handlers
│   │   └── schemas.py           # Pydantic schemas
│   │
│   ├── services/
│   │   ├── __init__.py
│   │   ├── qdrant_service.py   # Qdrant operations
│   │   ├── openai_service.py   # LangChain OpenAI integration
│   │   └── postgres_service.py  # PostgreSQL operations
│   │
│   ├── core/
│   │   ├── __init__.py
│   │   ├── orchestrator.py      # Main business logic
│   │   ├── rules.py             # Deterministic validation rules
│   │   └── store.py             # In-memory state management
│   │
│   └── utils/
│       ├── __init__.py
│       └── logger.py            # Logging configuration
│
├── logs/                        # Log files directory
├── requirements.txt             # Python dependencies
├── .env                         # Environment variables
└── README.md                    # Setup instructions
```

---

## 4. Migration Phases

### Phase 1: Setup & Infrastructure (Days 1-2)
**Goal**: Set up Python project structure and basic infrastructure

#### Tasks:
1. Create Python project structure
2. Set up virtual environment
3. Install dependencies (FastAPI, LangChain, qdrant-client, etc.)
4. Create configuration management (`config.py`)
5. Set up logging system (`utils/logger.py`)
6. Create basic FastAPI app with health endpoint
7. Test Qdrant connection with Python client

**Deliverables**:
- Working Python backend skeleton
- Successful Qdrant connection test
- Health endpoint responding

---

### Phase 2: Core Services Migration (Days 3-5)
**Goal**: Migrate all service layers

#### 2.1 Qdrant Service
- Migrate `fetchSsot()` function
- Migrate `ingestKnowledgeDocs()` function
- Migrate `deleteKnowledgeDoc()` function
- Migrate `deleteAllKnowledgeDocs()` function
- Migrate `testCollection()` function
- Implement proper error handling and timeouts

#### 2.2 OpenAI Service
- Migrate LangChain prompt templates
- Migrate `generateDraftWithOpenAi()` function
- Migrate `validateDraftWithOpenAi()` function
- Set up structured output parsing (Pydantic models)
- Test OpenAI API integration

#### 2.3 PostgreSQL Service
- Migrate connection pooling
- Migrate `runQuery()` function
- Test database connectivity
- Verify audit logging works

**Deliverables**:
- All services working independently
- Unit tests for each service

---

### Phase 3: Business Logic Migration (Days 6-8)
**Goal**: Migrate orchestrator and validation logic

#### 3.1 Deterministic Rules
- Migrate `runDeterministicRules()` function
- Migrate `validateManagerInputs()` function
- Convert Zod schemas to Pydantic models
- Test rule-based validation

#### 3.2 Orchestrator
- Migrate `handleBuild()` function
- Migrate `handleValidate()` function
- Migrate `handleSubmit()` function
- Migrate `handleEscalate()` function
- Migrate `parseDraftText()` function
- Migrate `persistAudit()` function
- Migrate `buildResponse()` function
- Migrate `mergeValidation()` function

#### 3.3 Memory Store
- Migrate in-memory state management
- Implement same data structures
- Test state persistence

**Deliverables**:
- Complete business logic migrated
- Integration tests passing

---

### Phase 4: API Layer Migration (Days 9-10)
**Goal**: Migrate all API endpoints

#### Tasks:
1. Create Pydantic schemas for all request/response models
2. Migrate `/api/build` endpoint
3. Migrate `/api/validate` endpoint
4. Migrate `/api/submit` endpoint
5. Migrate `/api/escalate` endpoint
6. Migrate `/api/knowledge` endpoints (POST, DELETE, GET)
7. Add CORS middleware
8. Add request logging middleware
9. Add error handling middleware
10. Ensure API compatibility with frontend

**Deliverables**:
- All API endpoints working
- Frontend can communicate with Python backend
- API response formats match Node.js version

---

### Phase 5: Testing & Validation (Days 11-12)
**Goal**: Comprehensive testing and bug fixes

#### Tasks:
1. Unit tests for all services
2. Integration tests for API endpoints
3. End-to-end testing with frontend
4. Load testing
5. Error scenario testing
6. Performance comparison with Node.js version
7. Fix any bugs or compatibility issues

**Deliverables**:
- Test suite with >80% coverage
- All tests passing
- Performance benchmarks

---

### Phase 6: Deployment & Cutover (Days 13-14)
**Goal**: Deploy and switch from Node.js to Python

#### Tasks:
1. Update deployment scripts
2. Update environment variables
3. Deploy Python backend to staging
4. Run parallel testing (Node.js + Python)
5. Monitor logs and performance
6. Switch production traffic to Python backend
7. Keep Node.js backend as fallback initially
8. Monitor for 24-48 hours
9. Remove Node.js backend once stable

**Deliverables**:
- Python backend in production
- Zero downtime migration
- Monitoring and alerting in place

---

## 5. Detailed Component Mapping

### 5.1 Configuration (`config.js` → `config.py`)

**Node.js**:
```javascript
export const config = {
  port: Number(process.env.BACKEND_PORT ?? 5004),
  openAiApiKey: process.env.OPENAI_API_KEY ?? '',
  model: process.env.AI_MODEL ?? 'gpt-4o-mini',
  // ...
};
```

**Python**:
```python
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    port: int = 5004
    openai_api_key: str = ""
    model: str = "gpt-4o-mini"
    qdrant_url: str = ""
    qdrant_api_key: str = ""
    qdrant_collection: str = "okr-ssot"
    database_url: str = ""
    
    class Config:
        env_file = ".env"
        case_sensitive = False

config = Settings()
```

---

### 5.2 API Routes (`routes/api.js` → `api/routes.py`)

**Node.js**:
```javascript
router.post('/build', async (req, res) => {
  const result = await handleBuild(req.body);
  res.json(result);
});
```

**Python**:
```python
from fastapi import APIRouter, HTTPException
from app.api.schemas import BuildRequest, BuildResponse
from app.core.orchestrator import handle_build

router = APIRouter()

@router.post("/build", response_model=BuildResponse)
async def build_okr(request: BuildRequest):
    try:
        result = await handle_build(request)
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
```

---

### 5.3 Qdrant Service (`services/qdrant.js` → `services/qdrant_service.py`)

**Node.js**:
```javascript
import { QdrantClient } from '@qdrant/js-client-rest';
const client = new QdrantClient({ url, apiKey });
```

**Python**:
```python
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams

client = QdrantClient(
    url=config.qdrant_url,
    api_key=config.qdrant_api_key,
    timeout=60  # Configurable timeout!
)
```

**Key Advantages**:
- Native Python client with better connection handling
- Configurable timeouts
- Better error messages
- More reliable for cloud deployments

---

### 5.4 LangChain Integration (`services/openaiAdapter.js` → `services/openai_service.py`)

**Node.js**:
```javascript
import { ChatOpenAI } from '@langchain/openai';
const model = new ChatOpenAI({ modelName: 'gpt-4o-mini' });
```

**Python**:
```python
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import PydanticOutputParser

model = ChatOpenAI(
    model="gpt-4o-mini",
    temperature=0.4,
    api_key=config.openai_api_key
)
```

**Key Advantages**:
- More mature Python LangChain ecosystem
- Better structured output parsing
- More examples and documentation

---

### 5.5 Validation Schemas (`zod` → `Pydantic`)

**Node.js (Zod)**:
```javascript
const buildSchema = z.object({
  prompt: z.string().min(8),
  context: contextSchema,
  knowledgeBase: z.array(...).optional(),
});
```

**Python (Pydantic)**:
```python
from pydantic import BaseModel, Field, field_validator

class BuildRequest(BaseModel):
    prompt: str = Field(..., min_length=8)
    context: ContextSchema
    knowledge_base: Optional[List[KnowledgeDoc]] = None
    
    class Config:
        json_schema_extra = {
            "example": {
                "prompt": "Generate OKRs for...",
                "context": {...}
            }
        }
```

---

### 5.6 Logging (`utils/logger.js` → `utils/logger.py`)

**Node.js**:
```javascript
logger.info('[api:build] request');
```

**Python**:
```python
import logging
from logging.handlers import RotatingFileHandler

logger = logging.getLogger(__name__)
logger.info('[api:build] request')
```

---

## 6. Dependencies Mapping

| Node.js Package | Python Equivalent | Purpose |
|----------------|-------------------|---------|
| `express` | `fastapi` | Web framework |
| `@langchain/openai` | `langchain-openai` | LangChain OpenAI |
| `@qdrant/js-client-rest` | `qdrant-client` | Qdrant client |
| `pg` | `psycopg2` or `asyncpg` | PostgreSQL |
| `zod` | `pydantic` | Validation |
| `dotenv` | `python-dotenv` | Environment vars |
| `cors` | `fastapi.middleware.cors` | CORS |
| Built-in `fs` | `logging` module | Logging |

---

## 7. API Compatibility

### 7.1 Request/Response Formats
- **Maintain exact same JSON structures** to ensure frontend compatibility
- Use same endpoint paths (`/api/build`, `/api/validate`, etc.)
- Keep same HTTP status codes
- Preserve error message formats

### 7.2 Environment Variables
- Keep same variable names (or map them)
- `QDRANT_URL` → `QDRANT_URL`
- `QDRANT_API_KEY` or `QDRANT_API` → `QDRANT_API_KEY`
- `OPENAI_API_KEY` → `OPENAI_API_KEY`
- `DATABASE_URL` → `DATABASE_URL`
- `BACKEND_PORT` → `BACKEND_PORT`

---

## 8. Testing Strategy

### 8.1 Unit Tests
- Test each service independently
- Mock external dependencies (Qdrant, OpenAI, PostgreSQL)
- Use `pytest` framework

### 8.2 Integration Tests
- Test API endpoints with test database
- Test Qdrant operations with test collection
- Test full request/response cycles

### 8.3 End-to-End Tests
- Test with frontend application
- Verify all user flows work
- Performance testing

---

## 9. Risk Mitigation

### 9.1 Risks
1. **API Compatibility Issues**: Frontend may break if responses differ
   - **Mitigation**: Maintain exact response formats, comprehensive testing

2. **Performance Differences**: Python may have different performance characteristics
   - **Mitigation**: Benchmark early, optimize as needed

3. **Deployment Issues**: New deployment process may have issues
   - **Mitigation**: Test deployment in staging, have rollback plan

4. **Data Migration**: Need to ensure no data loss
   - **Mitigation**: PostgreSQL data is already separate, no migration needed

### 9.2 Rollback Plan
- Keep Node.js backend code available
- Can switch back quickly if critical issues arise
- Monitor closely for first 48 hours

---

## 10. Success Criteria

### 10.1 Functional Requirements
- ✅ All API endpoints working
- ✅ Qdrant connection stable (no timeouts)
- ✅ OpenAI integration working
- ✅ PostgreSQL logging working
- ✅ Frontend can communicate with backend
- ✅ All validation logic working correctly

### 10.2 Performance Requirements
- ✅ Response times < 2s for build/validate
- ✅ No connection timeouts
- ✅ Can handle concurrent requests
- ✅ Memory usage reasonable

### 10.3 Quality Requirements
- ✅ >80% test coverage
- ✅ No critical bugs
- ✅ Comprehensive logging
- ✅ Error handling in place

---

## 11. Timeline Summary

| Phase | Duration | Key Deliverables |
|-------|----------|------------------|
| Phase 1: Setup | 2 days | Python project structure, basic app |
| Phase 2: Services | 3 days | All services migrated and tested |
| Phase 3: Business Logic | 3 days | Orchestrator and rules migrated |
| Phase 4: API Layer | 2 days | All endpoints working |
| Phase 5: Testing | 2 days | Test suite complete |
| Phase 6: Deployment | 2 days | Production deployment |
| **Total** | **14 days** | **Full migration complete** |

---

## 12. Next Steps

1. **Review and approve this plan**
2. **Set up development environment**
3. **Begin Phase 1: Setup & Infrastructure**
4. **Daily progress reviews**
5. **Adjust timeline as needed**

---

## 13. Additional Considerations

### 13.1 Development Environment
- Python 3.11+ recommended
- Virtual environment (venv or poetry)
- IDE: VS Code with Python extensions or PyCharm

### 13.2 Documentation
- API documentation (auto-generated by FastAPI)
- Code comments and docstrings
- Migration notes for future reference

### 13.3 Monitoring
- Application logs
- Error tracking (Sentry or similar)
- Performance monitoring
- Qdrant connection health checks

---

## 14. Estimated Effort

- **Total Development Time**: ~14 days (2 weeks)
- **Testing Time**: ~2 days (included in phases)
- **Deployment & Monitoring**: ~2 days
- **Buffer for Issues**: ~2 days
- **Total Estimated Time**: **~18-20 days (3-4 weeks)**

---

This plan provides a comprehensive roadmap for migrating from Node.js to Python while maintaining functionality and improving reliability, especially for Qdrant operations.

