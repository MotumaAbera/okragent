# Implementation Plan: Chat-Based OKR Refinement with Persistent Storage

## Overview

This plan extends the existing OKR validation system with:
1. **Conversational refinement** - Users can chat to get insights and iteratively improve OKRs
2. **Session persistence** - Every OKR submission and its validation reports are stored
3. **History tracking** - Users can view past submissions and their refinement journey
4. **PostgreSQL integration** - All data persisted in a relational database

---

## Design Decisions

| Question | Decision |
|----------|----------|
| User Authentication | Anonymous sessions (auth added later) |
| Version Limits | No limit, but context uses last 5 versions |
| Data Retention | Permanent deletion only (no archiving) |
| Sharing | Not supported |
| Export Format | Both PDF and Markdown |

---

## Architecture Changes

### Current Flow
```
User Input → Validation Pipeline → Report → Done
```

### New Flow
```
User Input → Create/Resume Session → Validation Pipeline → Store Report
     ↓                                                          ↓
  Chat Loop ←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←
     ↓
Submit Refined OKR → Re-validate → Store New Version → Compare
```

---

## Database Schema (PostgreSQL)

### Tables

#### 1. `okr_sessions`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| title | VARCHAR(255) | Auto-generated from first objective |
| status | VARCHAR(20) | `active`, `completed` |
| created_at | TIMESTAMP | Session start |
| updated_at | TIMESTAMP | Last activity |

#### 2. `okr_submissions`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| session_id | UUID | FK to okr_sessions (CASCADE DELETE) |
| version | INTEGER | Submission version (1, 2, 3...) |
| raw_input | TEXT | Original user input |
| parsed_okr | JSONB | Parsed objective + key results |
| created_at | TIMESTAMP | Submission time |

#### 3. `validation_reports`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| submission_id | UUID | FK to okr_submissions (CASCADE DELETE) |
| verdict | VARCHAR(20) | `PASSED`, `NEEDS FIX`, `FAILED` |
| report_markdown | TEXT | Human-readable report |
| parser_output | JSONB | Agent 1 output |
| classifier_output | JSONB | Agent 2 output |
| objective_validation | JSONB | Agent 3 output |
| kr_validation | JSONB | Agent 4 output |
| relationship_validation | JSONB | Agent 5 output |
| created_at | TIMESTAMP | Report generation time |

#### 4. `chat_messages`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| session_id | UUID | FK to okr_sessions (CASCADE DELETE) |
| role | VARCHAR(20) | `user`, `assistant` |
| content | TEXT | Message content |
| metadata | JSONB | Optional context (e.g., referenced version) |
| created_at | TIMESTAMP | Message time |

### Indexes
- `idx_submissions_session` on `okr_submissions(session_id, version)`
- `idx_reports_submission` on `validation_reports(submission_id)`
- `idx_messages_session` on `chat_messages(session_id, created_at)`

### Cascade Deletes
- Deleting a session deletes all submissions, reports, and messages

---

## Backend Changes

### New API Endpoints

#### Session Management
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/sessions` | Create new OKR session |
| GET | `/api/sessions` | List all sessions (paginated) |
| GET | `/api/sessions/:id` | Get session with latest submission |
| DELETE | `/api/sessions/:id` | Permanently delete session |

#### OKR Submissions
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/sessions/:id/submit` | Submit OKR for validation (creates new version) |
| GET | `/api/sessions/:id/submissions` | Get all versions (summary) |
| GET | `/api/sessions/:id/submissions/:version` | Get specific version with report |
| GET | `/api/sessions/:id/compare?v1=1&v2=2` | Compare two versions |

#### Chat
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/sessions/:id/chat` | Send message, get AI response |
| GET | `/api/sessions/:id/chat` | Get chat history |

#### Export
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/sessions/:id/export?format=md` | Export as Markdown |
| GET | `/api/sessions/:id/export?format=pdf` | Export as PDF |

### New Backend Files

```
backend/
├── app/
│   ├── db/
│   │   ├── __init__.py
│   │   ├── database.py          # SQLAlchemy async connection
│   │   └── models.py            # ORM models (Session, Submission, Report, Message)
│   ├── services/
│   │   ├── session_service.py   # Session CRUD operations
│   │   ├── submission_service.py # Submission + validation handling
│   │   ├── chat_service.py      # Chat logic with AI
│   │   └── export_service.py    # PDF/Markdown generation
│   ├── agents/
│   │   └── chat_agent.py        # Conversational refinement agent
│   └── api/
│       ├── session_routes.py    # Session endpoints
│       ├── chat_routes.py       # Chat endpoints
│       └── export_routes.py     # Export endpoints
├── alembic/                     # Database migrations
│   ├── versions/
│   └── env.py
└── alembic.ini
```

### Chat Agent Design

**Purpose:** Help users understand validation feedback and improve their OKRs

**Context Injection (per request):**
```python
{
    "current_okr": "...",           # Latest submission
    "current_report": "...",        # Latest validation report
    "recent_versions": [...],       # Last 5 versions (summary only)
    "conversation": [...],          # Last 10 messages
    "knowledge_snippets": [...]     # Relevant SSOT from Qdrant
}
```

**Capabilities:**
- Explain why specific rules failed
- Suggest concrete rewrites for objectives/KRs
- Answer OKR methodology questions
- Compare current vs previous versions
- Provide examples from best practices

**Token Management:**
- Max 10 messages in conversation context
- Summarize older messages if needed
- Only include last 5 version summaries (not full reports)

---

## Frontend Changes

### New Components

```
frontend/src/
├── app/
│   ├── components/
│   │   ├── chat/
│   │   │   ├── ChatPanel.tsx        # Main chat container
│   │   │   ├── ChatMessage.tsx      # Individual message bubble
│   │   │   ├── ChatInput.tsx        # Message input with send
│   │   │   └── SuggestionChip.tsx   # Quick action from AI
│   │   ├── session/
│   │   │   ├── SessionList.tsx      # Sidebar with all sessions
│   │   │   ├── SessionCard.tsx      # Session preview card
│   │   │   └── VersionSelector.tsx  # Dropdown for versions
│   │   ├── comparison/
│   │   │   ├── VersionDiff.tsx      # Side-by-side comparison
│   │   │   └── ChangeHighlight.tsx  # Diff highlighting
│   │   └── export/
│   │       └── ExportMenu.tsx       # Export dropdown (PDF/MD)
│   ├── pages/
│   │   ├── HomePage.tsx             # Session list + new session
│   │   └── SessionPage.tsx          # Main workspace
│   ├── hooks/
│   │   ├── useSession.ts            # Session data fetching
│   │   ├── useChat.ts               # Chat state management
│   │   └── useSubmissions.ts        # Submission history
│   └── services/
│       ├── sessionApi.ts            # Session API calls
│       ├── chatApi.ts               # Chat API calls
│       └── exportApi.ts             # Export downloads
```

### UI Layout

**Home Page (Session List)**
```
┌─────────────────────────────────────────────────────────┐
│  Header                                                 │
├─────────────────────────────────────────────────────────┤
│                                                         │
│   [+ New OKR Session]                                   │
│                                                         │
│   ┌─────────────────────────────────────────────────┐   │
│   │ 📋 Increase customer satisfaction...            │   │
│   │    v3 • PASSED • 2 hours ago              [🗑️] │   │
│   └─────────────────────────────────────────────────┘   │
│   ┌─────────────────────────────────────────────────┐   │
│   │ 📋 Expand digital banking services...           │   │
│   │    v5 • NEEDS FIX • Yesterday             [🗑️] │   │
│   └─────────────────────────────────────────────────┘   │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

**Session Page (Main Workspace)**
```
┌─────────────────────────────────────────────────────────┐
│  [← Back]  Session: Increase customer...   [Export ▼]   │
├────────────────────────┬────────────────────────────────┤
│                        │                                │
│  OKR Editor            │  Validation Report             │
│  ┌──────────────────┐  │  ┌──────────────────────────┐  │
│  │ Version: [v3 ▼]  │  │  │ 🔧 NEEDS FIX             │  │
│  │                  │  │  │                          │  │
│  │ Objective:       │  │  │ ## Issues Found          │  │
│  │ ┌──────────────┐ │  │  │ - KR2 missing baseline   │  │
│  │ │ Increase...  │ │  │  │ - KR3 not measurable     │  │
│  │ └──────────────┘ │  │  │                          │  │
│  │                  │  │  │ ## Suggestions           │  │
│  │ Key Results:     │  │  │ ...                      │  │
│  │ ┌──────────────┐ │  │  └──────────────────────────┘  │
│  │ │ KR1: ...     │ │  │                                │
│  │ │ KR2: ...     │ │  ├────────────────────────────────┤
│  │ │ KR3: ...     │ │  │  💬 Chat                       │
│  │ └──────────────┘ │  │  ┌──────────────────────────┐  │
│  │                  │  │  │ 🤖 Your KR2 is missing a │  │
│  │ [Validate v4]    │  │  │ baseline. Try adding...  │  │
│  └──────────────────┘  │  │                          │  │
│                        │  │ 👤 What about "Reduce    │  │
│  [Compare Versions]    │  │ complaints from X to Y"? │  │
│                        │  │                          │  │
│                        │  │ [Type message...]    [➤] │  │
│                        │  └──────────────────────────┘  │
└────────────────────────┴────────────────────────────────┘
```

### Key UI Features

1. **Session Persistence** - Resume any previous OKR session
2. **Version History** - Dropdown to switch between versions
3. **Inline Chat** - Get help without leaving the workspace
4. **Quick Apply** - AI suggestions with one-click application
5. **Version Comparison** - Visual diff between any two versions
6. **Export Options** - Download as PDF or Markdown
7. **Delete Confirmation** - Modal before permanent deletion

---

## Implementation Phases

### Phase 1: Database Setup (1-2 days)
- [ ] Install dependencies: `sqlalchemy[asyncio]`, `asyncpg`, `alembic`
- [ ] Create `database.py` with async engine and session factory
- [ ] Create ORM models in `models.py`
- [ ] Initialize Alembic and create first migration
- [ ] Run migration to create tables
- [ ] Add `/health/db` endpoint to verify connection
- [ ] Update `.env` with `DATABASE_URL`

### Phase 2: Session & Submission API (2-3 days)
- [ ] Create `session_service.py` with CRUD operations
- [ ] Create `submission_service.py` for version management
- [ ] Modify `pipeline.py` to accept session context
- [ ] Create `session_routes.py` with all endpoints
- [ ] Store validation reports in database after pipeline
- [ ] Add version comparison logic
- [ ] Write API tests

### Phase 3: Chat Backend (2-3 days)
- [ ] Design chat agent prompt in `prompts/chat_prompt.py`
- [ ] Create `chat_agent.py` with context injection
- [ ] Create `chat_service.py` for message management
- [ ] Create `chat_routes.py` endpoints
- [ ] Implement context window management (last 10 messages)
- [ ] Add suggestion extraction from AI responses

### Phase 4: Export Feature (1 day)
- [ ] Create `export_service.py`
- [ ] Implement Markdown export (session + all versions + chat)
- [ ] Implement PDF export using `reportlab` or `weasyprint`
- [ ] Create `export_routes.py`

### Phase 5: Frontend - Session Management (2-3 days)
- [ ] Create HomePage with session list
- [ ] Create SessionPage layout (split panel)
- [ ] Build SessionList and SessionCard components
- [ ] Implement session creation flow
- [ ] Implement session deletion with confirmation
- [ ] Add routing between pages

### Phase 6: Frontend - Version & Validation (2 days)
- [ ] Integrate existing OKRInput into SessionPage
- [ ] Add VersionSelector component
- [ ] Display validation report for selected version
- [ ] Implement "Submit New Version" flow
- [ ] Build VersionDiff comparison view

### Phase 7: Frontend - Chat Integration (2-3 days)
- [ ] Build ChatPanel with message list
- [ ] Build ChatInput with send functionality
- [ ] Implement message sending and receiving
- [ ] Add typing indicator
- [ ] Style AI vs user messages
- [ ] Add SuggestionChip for quick actions

### Phase 8: Frontend - Export & Polish (1-2 days)
- [ ] Build ExportMenu component
- [ ] Implement file download logic
- [ ] Add loading states throughout
- [ ] Error handling and toasts
- [ ] Mobile responsive adjustments

### Phase 9: Testing & Refinement (2 days)
- [ ] End-to-end testing of full flow
- [ ] Chat quality tuning (prompt refinement)
- [ ] Performance optimization
- [ ] Bug fixes

---

## Estimated Timeline

| Phase | Duration | Dependencies |
|-------|----------|--------------|
| Phase 1: Database Setup | 1-2 days | PostgreSQL access |
| Phase 2: Session API | 2-3 days | Phase 1 |
| Phase 3: Chat Backend | 2-3 days | Phase 2 |
| Phase 4: Export | 1 day | Phase 2 |
| Phase 5: Frontend Sessions | 2-3 days | Phase 2 |
| Phase 6: Frontend Versions | 2 days | Phase 5 |
| Phase 7: Frontend Chat | 2-3 days | Phase 3, 6 |
| Phase 8: Frontend Polish | 1-2 days | Phase 7 |
| Phase 9: Testing | 2 days | All phases |

**Total: ~15-21 days**

---

## Dependencies to Add

### Backend (requirements.txt)
```
sqlalchemy[asyncio]>=2.0.0
asyncpg>=0.29.0
alembic>=1.13.0
reportlab>=4.0.0      # For PDF export
```

### Frontend (package.json)
```json
{
  "dependencies": {
    "react-router-dom": "^6.x",
    "react-query": "^5.x",
    "diff": "^5.x"
  }
}
```

---

## Environment Variables

```env
# Add to .env
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/okr_validator
```

---

## File Changes Summary

### New Files
| Location | File | Purpose |
|----------|------|---------|
| backend/app/db/ | database.py | Async SQLAlchemy setup |
| backend/app/db/ | models.py | ORM models |
| backend/app/services/ | session_service.py | Session CRUD |
| backend/app/services/ | submission_service.py | Version management |
| backend/app/services/ | chat_service.py | Chat + AI |
| backend/app/services/ | export_service.py | PDF/MD generation |
| backend/app/agents/ | chat_agent.py | Conversational agent |
| backend/app/agents/prompts/ | chat_prompt.py | Chat system prompt |
| backend/app/api/ | session_routes.py | Session endpoints |
| backend/app/api/ | chat_routes.py | Chat endpoints |
| backend/app/api/ | export_routes.py | Export endpoints |
| backend/alembic/ | env.py, versions/ | Migrations |
| frontend/src/app/pages/ | HomePage.tsx | Session list |
| frontend/src/app/pages/ | SessionPage.tsx | Main workspace |
| frontend/src/app/components/chat/ | ChatPanel.tsx, etc. | Chat UI |
| frontend/src/app/components/session/ | SessionList.tsx, etc. | Session UI |
| frontend/src/app/hooks/ | useSession.ts, etc. | Data hooks |
| frontend/src/app/services/ | sessionApi.ts, chatApi.ts | API calls |

### Modified Files
| File | Changes |
|------|---------|
| backend/app/main.py | Add new routers, DB lifecycle |
| backend/app/core/pipeline.py | Accept session context, return for storage |
| backend/requirements.txt | Add new dependencies |
| frontend/package.json | Add new dependencies |
| frontend/src/app/App.tsx | Add routing |

---

## Next Steps

Ready to proceed with **Phase 1: Database Setup**?

This will involve:
1. Adding database dependencies
2. Creating SQLAlchemy models
3. Setting up Alembic migrations
4. Creating the database tables

