# Embedding Pipeline - Quick Start

## Implementation Complete

The new pipeline is now live with these components:

### Modules Created
1. `app/services/normalize.py` - Text normalization (remove images, clean whitespace)
2. `app/services/chunking.py` - Structure-aware chunking (headings + character-based)
3. `app/services/inference.py` - Metadata inference (framework, policy_scope, reason_codes)
4. `app/services/embedding.py` - Embedding provider with composed templates
5. `app/services/qdrant_store.py` - Qdrant storage with new collection (`okr-pipeline-v2`)

### API Endpoints

#### 1. Health Check
```
GET http://localhost:5004/health
```

#### 2. Ingest Files (Main Pipeline)
```
POST http://localhost:5004/api/ingest/files
Content-Type: multipart/form-data

files: [one or more .md/.txt files]
source_system: "ssot" | "draft" | "upload"
doc_family: "rules" | "pillars" | "examples"
mode: "validate" | "build" | "both"
```

**Example with curl:**
```bash
curl -X POST "http://localhost:5004/api/ingest/files" \
  -F "files=@document.md" \
  -F "source_system=ssot" \
  -F "doc_family=rules" \
  -F "mode=validate"
```

**Response:**
```json
{
  "processed": 1,
  "succeeded": 1,
  "failed": 0,
  "results": [
    {
      "filename": "document.md",
      "doc_id": "abc123...",
      "title": "Document Title",
      "version": "v1",
      "chunks_count": 5,
      "upserted_count": 5,
      "status": "success"
    }
  ]
}
```

#### 3. Search
```
POST http://localhost:5004/api/search
Content-Type: multipart/form-data

query: "search text"
top_k: 5 (default, max 50)
doc_family: ["rules"] (optional)
mode: ["validate"] (optional)
framework: ["CLEAR"] (optional)
policy_scope: ["kr_rules"] (optional)
```

**Example with curl:**
```bash
curl -X POST "http://localhost:5004/api/search" \
  -F "query=How to validate key results?" \
  -F "top_k=8" \
  -F "doc_family=rules" \
  -F "mode=validate" \
  -F "framework=CLEAR"
```

**Response:**
```json
{
  "query": "How to validate key results?",
  "top_k": 8,
  "filters": {
    "doc_family": ["rules"],
    "mode": ["validate"],
    "framework": ["CLEAR"]
  },
  "results_count": 5,
  "results": [
    {
      "score": 0.89,
      "chunk_id": "doc123:2",
      "snippet": "Key results must contain...",
      "payload": {
        "title": "KR Validation Rules",
        "doc_family": "rules",
        "framework": "CLEAR",
        "policy_scope": "kr_rules",
        ...
      }
    }
  ]
}
```

### Configuration (Optional)

Add to your `.env` to customize:
```
CHUNK_SIZE=900
CHUNK_OVERLAP=150
CHUNK_MAX_SIZE=1200
CHUNK_MIN_SIZE=250
QDRANT_COLLECTION=okr-pipeline-v2
```

### Metadata

**User-provided (3 fields):**
1. `source_system` - Origin (ssot/draft/upload)
2. `doc_family` - Type (rules/pillars/examples)
3. `mode` - Context (validate/build/both)

**Auto-inferred per document:**
- `title` - From filename or first heading
- `version` - From filename patterns (v1, mvp1)
- `doc_id` - Stable hash
- `source_uri` - Generated path
- `language` - Default "en"
- `updated_at` - Timestamp

**Auto-inferred per chunk:**
- `framework` - CLEAR/SCALEIT/GUARDRAILS/GENERAL
- `policy_scope` - objective_rules/kr_rules/language_rules/reason_codes/etc
- `reason_codes` - Extracted validation codes
- `pillar_id` - Pillar identifier (if detected)
- `heading_context` - Section heading

### API Documentation

Visit http://localhost:5004/docs for interactive Swagger UI showing all endpoints.

### Testing

1. Upload a test file:
```bash
echo "## KR Rules\n\nKey results must contain INVALID_KR metrics." > test.md
curl -X POST "http://localhost:5004/api/ingest/files" \
  -F "files=@test.md" \
  -F "source_system=upload" \
  -F "doc_family=rules" \
  -F "mode=validate"
```

2. Search:
```bash
curl -X POST "http://localhost:5004/api/search" \
  -F "query=key result validation" \
  -F "top_k=5"
```

### Pipeline Flow

```
File Upload → Normalize (clean) → Chunk (900 chars, 150 overlap) 
  → Infer Metadata (doc + chunk) → Embed (with composed template) 
  → Upsert to Qdrant (okr-pipeline-v2)
```

### Next Steps

1. Test ingest with your actual files via `/api/ingest/files`
2. Verify chunks in Qdrant: `curl http://localhost:5004/api/search -F "query=test" -F "top_k=10"`
3. Adjust chunk size/overlap in `.env` if needed
4. Use filters in search to narrow results by doc_family, mode, framework, policy_scope

