# OKR Builder & Validator - Architecture Documentation

## Overview

This document provides a comprehensive overview of the OKR Builder and OKR Validator implementations, focusing on agent creation, architecture patterns, and system design.

---

## 1. System Architecture

### 1.1 High-Level Architecture

The system follows a **hybrid agent architecture** combining:
- **LLM-based AI Agent** (OpenAI GPT-4o-mini via LangChain)
- **Deterministic Rule Engine** (Rule-based validation)
- **Vector Database** (Qdrant for SSOT/knowledge retrieval)
- **Relational Database** (PostgreSQL for audit trails)
- **In-Memory Store** (Session/validation state management)

```
┌─────────────────┐
│  React Frontend │
│   (TypeScript)  │
└────────┬────────┘
         │ HTTP/REST
         ▼
┌─────────────────────────────────────┐
│      Express.js Backend             │
│  ┌───────────────────────────────┐  │
│  │   Orchestrator (Core Logic)   │  │
│  └───────────┬───────────────────┘  │
│              │                        │
│  ┌───────────┴───────────┐          │
│  │                        │          │
│  ▼                        ▼          │
│  ┌──────────┐    ┌──────────────┐   │
│  │ OpenAI   │    │ Deterministic│   │
│  │ Adapter  │    │ Rules Engine │   │
│  └────┬─────┘    └──────┬───────┘   │
│       │                 │            │
│       ▼                 ▼            │
│  ┌──────────┐    ┌──────────────┐   │
│  │ Qdrant   │    │ PostgreSQL   │   │
│  │ (Vector) │    │ (Audit Logs) │   │
│  └──────────┘    └──────────────┘   │
└─────────────────────────────────────┘
```

---

## 2. Agent Creation & Design

### 2.1 Agent Architecture Pattern

The system implements a **Multi-Agent Orchestration Pattern** with two specialized agents:

#### **Agent 1: OKR Builder Agent**
- **Purpose**: Generate OKR drafts from user prompts
- **Technology**: LangChain + OpenAI GPT-4o-mini
- **Input**: User prompt, context (role, orgUnit, managerKrs), SSOT snippets, knowledge base
- **Output**: Structured OKR objects with objectives and key results

#### **Agent 2: OKR Validator Agent**
- **Purpose**: Validate existing OKR drafts for compliance
- **Technology**: LangChain + OpenAI GPT-4o-mini + Deterministic Rules
- **Input**: Draft OKRs, context, SSOT snippets, knowledge base
- **Output**: Validation status (pass/fail/escalation) with reasons and actions

### 2.2 How the Agents Are Created

#### **2.2.1 LangChain-Based Agent Implementation**

The agents are created using **LangChain's structured output pattern**:

**Location**: `backend/src/services/openaiAdapter.js`

```javascript
// Agent Creation Process:

1. Define Zod Schema for structured output
   - Build Schema: { okrs: [], insights: string, executionPlan: [] }
   - Validation Schema: { status: enum, reasons: [], actions: [] }

2. Create Structured Output Parser
   - buildParser = StructuredOutputParser.fromZodSchema(buildOutputSchema)
   - validationParser = StructuredOutputParser.fromZodSchema(validationOutputSchema)

3. Create Prompt Templates
   - BUILD_SYSTEM_PROMPT: Instructions for OKR generation
   - VALIDATION_SYSTEM_PROMPT: Instructions for validation

4. Build LangChain Chain
   - Chain = PromptTemplate → ChatOpenAI Model → Parser
   - This creates a "conversational agent" that follows instructions

5. Invoke Chain with Context
   - Pass role, orgUnit, managerKrs, SSOT, knowledgeBase
   - Agent processes and returns structured JSON
```

#### **2.2.2 System Prompts (Agent Instructions)**

**OKR Builder Agent Prompt**:
```
You are an OKR drafting assistant for the Cooperative Bank of Oromia.
- Use manager directives (managerKrs), role, orgUnit, and mode to tailor outputs.
- Use SSOT and knowledgeBase excerpts as the primary authority; cite the titles in insights.
- Keep objectives <= 25 words and every key result measurable with numbers and timeframes.
- Stretch but realistic targets for the specified role.
- Treat each manager KR as the seed for an objective: rewrite managerKrs into clear objectives, then derive 3-5 measurable KRs per objective (minimum 3 KRs each).
Return ONLY valid JSON following the provided format instructions.
```

**OKR Validator Agent Prompt**:
```
You are an OKR validator for the Cooperative Bank of Oromia.
Treat knowledge snippets and SSOT as the primary source of truth; do not override them.
Assess if the provided OKRs are specific, measurable, and aligned with manager directives and SSOT.
- Fail if objectives are vague or fewer than 2 KRs per objective.
- Fail if KRs lack quantitative targets.
- Escalate if any KR contains banned or risky language (policy breach, high risk) or conflicts with SSOT or uploaded policies.
Summarize reasons and concrete actions. Return ONLY valid JSON per the format instructions.
```

### 2.3 Agent Invocation Flow

**Build Flow**:
```
User Input → Orchestrator.handleBuild()
  ↓
1. Validate Manager Inputs (deterministic)
  ↓
2. Fetch SSOT from Qdrant (vector search)
  ↓
3. Generate Draft with OpenAI Agent
   - Chain.invoke({ prompt, context, ssot, knowledgeBase })
  ↓
4. Run Deterministic Rules (rule-based validation)
  ↓
5. Persist Audit Log
  ↓
6. Return Response
```
<!-- 
**Validate Flow**:
```
User Input → Orchestrator.handleValidate()
  ↓
1. Fetch SSOT from Qdrant
  ↓
2. Parse Draft Text (if provided)
  ↓
3. Run Deterministic Rules (rule-based)
  ↓
4. Run AI Validation (LangChain agent)
   - Chain.invoke({ draft, context, ssot, knowledgeBase })
  ↓
5. Merge Validation Results
  ↓
6. Persist Audit Log
  ↓
7. Return Response -->
```

---

## 3. Detailed Component Architecture

### 3.1 Backend Components

#### **3.1.1 Orchestrator (`backend/src/orchestrator.js`)**

**Role**: Central coordinator that orchestrates the entire OKR workflow

**Key Functions**:
- `handleBuild()`: Orchestrates OKR generation
- `handleValidate()`: Orchestrates OKR validation
- `handleSubmit()`: Handles final submission
- `handleEscalate()`: Handles escalation requests

**Architecture Pattern**: **Orchestrator Pattern**
- Coordinates multiple services (AI, rules, databases)
- Manages data flow between components
- Handles error propagation and validation

**Key Design Decisions**:
1. **Dual Validation**: Combines deterministic rules + AI validation
2. **Audit Trail**: Every operation is logged to PostgreSQL
3. **State Management**: Uses in-memory store for session state
4. **Schema Validation**: Uses Zod for input validation

#### **3.1.2 OpenAI Adapter (`backend/src/services/openaiAdapter.js`)**

**Role**: LangChain-based agent interface for OpenAI

**Architecture**:
```javascript
// Agent Creation
const chain = buildPrompt
  .pipe(getModel())           // ChatOpenAI model
  .pipe(buildParser);         // Structured output parser

// Agent Invocation
const result = await chain.invoke({
  role: context.role,
  orgUnit: context.orgUnit,
  managerKrs: JSON.stringify(context.managerKrs),
  ssot: summarizeSnippets(ssot),
  knowledgeBase: summarizeSnippets(knowledgeBase),
  prompt: userPrompt,
  formatInstructions: parser.getFormatInstructions()
});
```

**Key Features**:
- **Structured Output**: Uses Zod schemas to enforce JSON structure
- **Prompt Engineering**: System prompts guide agent behavior
- **Context Injection**: SSOT and knowledge base are injected as context
- **Fallback Handling**: Returns fallback OKRs if API key is missing

#### **3.1.3 Deterministic Rules Engine (`backend/src/rules/deterministicRules.js`)**

**Role**: Rule-based validation that runs in parallel with AI validation

**Rules Implemented**:
1. **Objective Validation**:
   - Must have at least 12 characters
   - Must exist

2. **Key Results Validation**:
   - Minimum 3 KRs per objective
   - Must contain quantitative targets (numbers)
   - Must not contain banned phrases

3. **SSOT Validation**:
   - Must have SSOT context available

4. **Escalation Triggers**:
   - Banned phrases: "policy breach", "high risk"
   - Triggers escalation status with code: "POLICY_REVIEW_REQUIRED"

**Architecture Pattern**: **Rule Engine Pattern**
- Fast, deterministic validation
- Runs before/simultaneously with AI validation
- Provides immediate feedback

#### **3.1.4 Qdrant Service (`backend/src/services/qdrant.js`)**

**Role**: Vector database service for SSOT (Single Source of Truth) retrieval

**Architecture**:
```javascript
// Vector Search Flow:
1. Create embedding from query (role + orgUnit + mode + managerKrs)
2. Search Qdrant collection with vector similarity
3. Return top 5 most relevant SSOT snippets
4. Fallback to mock data if Qdrant unavailable
```

**Key Features**:
- **Embedding Model**: OpenAI `text-embedding-3-small`
- **Similarity Search**: Cosine distance
- **Knowledge Ingestion**: Supports uploading documents to vector store
- **Fallback**: Returns mock SSOT if Qdrant is unavailable

**Vector Search Query Construction**:
```javascript
const queryText = [
  `role: ${context.role}`,
  `orgUnit: ${context.orgUnit}`,
  `mode: ${context.mode}`,
  `managerKrs: ${context.managerKrs.join('; ')}`
].join(' | ');
```

#### **3.1.5 PostgreSQL Service (`backend/src/services/postgres.js`)**

**Role**: Persistent storage for audit logs and submissions

**Tables** (implied from code):
- `audit_logs`: Stores all build/validate operations
- `submissions`: Stores final OKR submissions
- `escalations`: Stores escalation cases

**Architecture**:
- Connection pooling for performance
- Graceful degradation if database unavailable
- SSL support for cloud databases (AWS RDS)

#### **3.1.6 Memory Store (`backend/src/store/memoryStore.js`)**

**Role**: In-memory session state management

**Data Structures**:
- `validations`: Map of validation records
- `audits`: Map of audit records
- `escalations`: Map of escalation records

**Use Case**: 
- Fast access to recent validations
- Session state management
- Temporary storage before persistence

---

### 3.2 Frontend Components

#### **3.2.1 Main App Component (`src/app/App.tsx`)**

**Architecture Pattern**: **State Management + Service Layer**

**State Management**:
- React hooks for local state
- LocalStorage for persistence
- Session-based chat history

**Key Features**:
1. **Chat Interface**: Conversation-based OKR building
2. **Context Management**: Role, orgUnit, managerKrs configuration
3. **Knowledge Base UI**: Upload and manage policy documents
4. **OKR Editing**: Inline editing of generated OKRs
5. **Validation Display**: Visual feedback for validation status

**Service Integration**:
```typescript
// Service calls
- generateOkrSuggestion() → Calls /api/build or /api/validate
- pushKnowledgeDocs() → Calls /api/knowledge
```

#### **3.2.2 Service Layer (`src/app/services/`)**

**okrAgent.ts**:
- Handles API communication
- Dual fallback: middleware → backend
- Error handling and normalization

**knowledgeBase.ts**:
- Syncs knowledge documents to backend
- Handles document ingestion to Qdrant

---

## 4. Data Flow Architecture

### 4.1 OKR Build Flow (Detailed)

```
┌─────────────┐
│   User      │
│  (Frontend) │
└──────┬──────┘
       │ 1. POST /api/build
       │    { prompt, context, knowledgeBase, history }
       ▼
┌─────────────────────────────────────┐
│   Orchestrator.handleBuild()        │
└──────┬──────────────────────────────┘
       │
       │ 2. Validate Manager Inputs
       ▼
┌──────────────────────────┐
│ validateManagerInputs()  │
│ (Deterministic Check)    │
└──────┬───────────────────┘
       │
       │ 3. Fetch SSOT
       ▼
┌──────────────────────────┐
│   fetchSsot(context)     │
│   - Embed query          │
│   - Vector search Qdrant │
│   - Return top 5 snippets│
└──────┬───────────────────┘
       │
       │ 4. Generate Draft
       ▼
┌──────────────────────────┐
│ generateDraftWithOpenAi()│
│   - Build LangChain chain│
│   - Invoke with context  │
│   - Parse structured JSON│
└──────┬───────────────────┘
       │
       │ 5. Validate Rules
       ▼
┌──────────────────────────┐
│ runDeterministicRules()  │
│   - Check objective len  │
│   - Check KR count       │
│   - Check for banned text│
└──────┬───────────────────┘
       │
       │ 6. Persist Audit
       ▼
┌──────────────────────────┐
│ persistAudit()           │
│   - Save to memory store │
│   - Insert to PostgreSQL │
└──────┬───────────────────┘
       │
       │ 7. Build Response
       ▼
┌──────────────────────────┐
│ buildResponse()          │
│   - Create validation    │
│   - Format response      │
└──────┬───────────────────┘
       │
       │ 8. Return to Frontend
       ▼
┌─────────────┐
│   User      │
│  (Frontend) │
└─────────────┘
```

### 4.2 OKR Validation Flow (Detailed)

```
┌─────────────┐
│   User      │
│  (Frontend) │
└──────┬──────┘
       │ 1. POST /api/validate
       │    { existingDraftText, context, knowledgeBase }
       ▼
┌─────────────────────────────────────┐
│ Orchestrator.handleValidate()      │
└──────┬──────────────────────────────┘
       │
       │ 2. Fetch SSOT
       ▼
┌──────────────────────────┐
│   fetchSsot(context)     │
└──────┬───────────────────┘
       │
       │ 3. Parse Draft
       ▼
┌──────────────────────────┐
│ parseDraftText()         │
│   - Extract objectives   │
│   - Extract key results │
└──────┬───────────────────┘
       │
       │ 4. Parallel Validation
       ├──────────────────────┐
       │                       │
       ▼                       ▼
┌──────────────────┐  ┌──────────────────────┐
│ Deterministic    │  │ AI Validation        │
│ Rules            │  │ (LangChain Agent)    │
│ - Objective len  │  │ - Context analysis   │
│ - KR count       │  │ - Policy alignment   │
│ - Banned phrases │  │ - SSOT compliance    │
└──────┬───────────┘  └──────┬───────────────┘
       │                     │
       └──────────┬──────────┘
                  │
                  │ 5. Merge Results
                  ▼
┌──────────────────────────┐
│ mergeValidation()        │
│   - Combine reasons      │
│   - Combine actions      │
│   - Determine status     │
│     (escalation > fail > pass)│
└──────┬───────────────────┘
       │
       │ 6. Persist Audit
       ▼
┌──────────────────────────┐
│ persistAudit()           │
└──────┬───────────────────┘
       │
       │ 7. Return Response
       ▼
┌─────────────┐
│   User      │
│  (Frontend) │
└─────────────┘
```

---

## 5. Key Architectural Patterns

### 5.1 Multi-Agent Orchestration

**Pattern**: Two specialized agents (Builder + Validator) orchestrated by a central coordinator

**Benefits**:
- Separation of concerns
- Specialized prompts for each task
- Independent scaling

### 5.2 Hybrid Validation

**Pattern**: Combines rule-based + AI-based validation

**Implementation**:
- Deterministic rules: Fast, predictable
- AI validation: Context-aware, flexible
- Merged results: Best of both worlds

### 5.3 Context Injection

**Pattern**: Rich context provided to agents via:
- SSOT snippets (vector search)
- Knowledge base (user-uploaded documents)
- Manager directives
- Role/orgUnit metadata

**Benefits**:
- Agents have domain-specific knowledge
- Compliance with bank policies
- Alignment with organizational structure

### 5.4 Structured Output Parsing

**Pattern**: LangChain StructuredOutputParser with Zod schemas

**Benefits**:
- Guaranteed JSON structure
- Type safety
- Validation at parse time

### 5.5 Graceful Degradation

**Pattern**: Fallback mechanisms throughout:
- Qdrant unavailable → Mock SSOT
- OpenAI unavailable → Fallback OKRs
- PostgreSQL unavailable → In-memory only

---

## 6. Technology Stack

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js
- **AI Framework**: LangChain
- **LLM**: OpenAI GPT-4o-mini
- **Vector DB**: Qdrant
- **Relational DB**: PostgreSQL
- **Validation**: Zod
- **Logging**: Custom logger

### Frontend
- **Framework**: React + TypeScript
- **UI Library**: Material-UI (MUI) v5
- **State Management**: React Hooks + LocalStorage
- **HTTP Client**: Fetch API

---

## 7. Agent Prompt Engineering

### 7.1 Builder Agent Prompt Structure

```
System Prompt:
- Role definition (OKR drafting assistant)
- Instructions (use SSOT, cite sources, measurable KRs)
- Constraints (objective length, KR count)

Human Prompt Template:
- Context injection (role, orgUnit, managerKrs)
- SSOT snippets
- Knowledge base snippets
- User request
- Format instructions (JSON schema)
```

### 7.2 Validator Agent Prompt Structure

```
System Prompt:
- Role definition (OKR validator)
- Validation criteria (specific, measurable, aligned)
- Escalation triggers (banned phrases, policy conflicts)

Human Prompt Template:
- Context injection
- Draft OKRs to validate
- SSOT snippets
- Knowledge base snippets
- Format instructions
```

---

## 8. Security & Compliance

### 8.1 Input Validation
- Zod schema validation on all endpoints
- Manager input validation
- Prompt length validation

### 8.2 Audit Trail
- All operations logged to PostgreSQL
- In-memory store for fast access
- Audit records include: flow, context, draft, SSOT, status, reasons

### 8.3 Escalation Handling
- Automatic escalation for policy violations
- Escalation codes (e.g., "POLICY_REVIEW_REQUIRED")
- Escalation records stored separately

---

## 9. Performance Considerations

### 9.1 Vector Search Optimization
- Limit to top 5 SSOT snippets
- Embedding caching (implicit)
- Fallback to avoid blocking

### 9.2 AI Agent Optimization
- Temperature: 0.4 (balanced creativity/consistency)
- Max tokens: 2048
- Structured output reduces retries

### 9.3 Database Optimization
- Connection pooling (PostgreSQL)
- In-memory store for hot data
- Async operations throughout

---

## 10. Future Enhancements

### Potential Improvements:
1. **Streaming Responses**: Real-time OKR generation
2. **Multi-turn Conversations**: Refinement loops
3. **Version Control**: OKR versioning and history
4. **Advanced Analytics**: OKR quality metrics
5. **Integration**: Connect to HR systems
6. **Caching**: Cache SSOT embeddings
7. **Rate Limiting**: API rate limiting
8. **Authentication**: User authentication/authorization

---

## Conclusion

The OKR Builder and Validator system implements a sophisticated multi-agent architecture that combines:
- **AI-powered generation** (LangChain + OpenAI)
- **Rule-based validation** (Deterministic rules)
- **Vector search** (Qdrant for SSOT)
- **Persistent storage** (PostgreSQL for audit trails)
- **Modern UI** (React + Material-UI)

The agents are created using LangChain's structured output pattern, which ensures reliable JSON responses while maintaining the flexibility of LLM reasoning. The hybrid validation approach provides both speed (deterministic rules) and context-awareness (AI validation).

This architecture provides a robust, scalable foundation for OKR management at the Cooperative Bank of Oromia.






