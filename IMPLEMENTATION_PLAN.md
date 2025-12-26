# OKR Validation Agent - Detailed Implementation Plan

## Executive Summary

This document provides a comprehensive implementation plan for the **6-Subagent OKR Validation Pipeline** for Coop Bank. The system will transform the current single-agent validation into a sophisticated multi-agent orchestration system with strict governance-grade validation rules.

---

## 1. Architecture Overview

### 1.1 Current State vs Target State

**Current State:**
- Single OpenAI-based validation agent
- Basic deterministic rules (objective length, KR count, banned phrases)
- Simple pass/fail/escalation verdict

**Target State:**
- 6 specialized subagents in a pipeline
- Strict Coop Bank OKR Principles enforcement
- Rich structured output with guided rewrites
- Book-based reasoning (Doerr, Grove, Wodtke) for explanations only

### 1.2 Subagent Pipeline Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         OKR VALIDATION PIPELINE                              │
│                                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐                   │
│  │  SUBAGENT 1  │ ──►│  SUBAGENT 2  │ ──►│  SUBAGENT 3  │                   │
│  │   Parser &   │    │  OKR Level   │    │  Objective   │                   │
│  │  Normalizer  │    │  Classifier  │    │  Validator   │                   │
│  └──────────────┘    └──────────────┘    └──────────────┘                   │
│         │                   │                   │                            │
│         │                   │                   │                            │
│         ▼                   ▼                   ▼                            │
│  ┌──────────────────────────────────────────────────────────────────┐       │
│  │                     SHARED CONTEXT STORE                          │       │
│  │  - Parser Output (objectives, key_results, signals)               │       │
│  │  - Classifier Output (classifications)                           │       │
│  │  - Objective Validator Output (objective_results)                 │       │
│  │  - KR Validator Output (kr_results, kr_set_results)              │       │
│  │  - Relationship Validator Output (relationship_results)          │       │
│  └──────────────────────────────────────────────────────────────────┘       │
│         │                   │                   │                            │
│         ▼                   ▼                   ▼                            │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐                   │
│  │  SUBAGENT 4  │ ──►│  SUBAGENT 5  │ ──►│  SUBAGENT 6  │                   │
│  │  Key Result  │    │ Relationship │    │Final Verdict │                   │
│  │  Validator   │    │  Validator   │    │  & Reporter  │                   │
│  └──────────────┘    └──────────────┘    └──────────────┘                   │
│                                                  │                           │
│                                                  ▼                           │
│                                          ┌──────────────┐                   │
│                                          │ Human-Facing │                   │
│                                          │    Report    │                   │
│                                          └──────────────┘                   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. File Structure

### 2.1 New Files to Create

```
backend_python/
├── app/
│   ├── agents/                          # NEW - Subagent implementations
│   │   ├── __init__.py
│   │   ├── base_agent.py               # Base class for all subagents
│   │   ├── prompts/                    # Prompt templates
│   │   │   ├── __init__.py
│   │   │   ├── system_prompt.py        # Global system prompt
│   │   │   ├── parser_prompt.py        # Subagent 1 prompts
│   │   │   ├── classifier_prompt.py    # Subagent 2 prompts
│   │   │   ├── objective_validator_prompt.py
│   │   │   ├── kr_validator_prompt.py
│   │   │   ├── relationship_validator_prompt.py
│   │   │   └── reporter_prompt.py
│   │   ├── parser_normalizer.py        # Subagent 1
│   │   ├── level_classifier.py         # Subagent 2
│   │   ├── objective_validator.py      # Subagent 3
│   │   ├── kr_validator.py             # Subagent 4
│   │   ├── relationship_validator.py   # Subagent 5
│   │   └── final_reporter.py           # Subagent 6
│   ├── models/                          # NEW - Pydantic schemas
│   │   ├── __init__.py
│   │   ├── parser_models.py            # Parser output schemas
│   │   ├── classifier_models.py        # Classifier output schemas
│   │   ├── objective_models.py         # Objective validator schemas
│   │   ├── kr_models.py                # KR validator schemas
│   │   ├── relationship_models.py      # Relationship validator schemas
│   │   └── report_models.py            # Final report schemas
│   ├── core/
│   │   ├── orchestrator.py             # MODIFY - Add pipeline orchestration
│   │   └── pipeline.py                 # NEW - Validation pipeline
│   └── services/
│       └── openai_service.py           # MODIFY - Add subagent invocations
```

### 2.2 Files to Modify

1. `backend_python/app/core/orchestrator.py` - Add pipeline orchestration
2. `backend_python/app/api/routes.py` - Update validation endpoint
3. `backend_python/app/api/schemas.py` - Add new request/response schemas
4. `backend_python/requirements.txt` - Any new dependencies

---

## 3. Data Models (Pydantic Schemas)

### 3.1 Parser & Normalizer Output Schema

```python
# app/models/parser_models.py

from pydantic import BaseModel, Field
from typing import List, Optional

class SignalFlags(BaseModel):
    """Signals detected in normalized text."""
    contains_number: bool = False
    contains_percent: bool = False
    contains_currency: bool = False
    currency_token: Optional[str] = None
    contains_ratio_or_score: bool = False
    contains_time_expression: bool = False
    time_snippet: Optional[str] = None
    starts_with_activity_verb: bool = False
    activity_verb: Optional[str] = None
    starts_with_bau_verb: bool = False
    bau_verb: Optional[str] = None

class ParsedObjective(BaseModel):
    """Parsed and normalized objective."""
    id: str = Field(..., description="Objective ID (e.g., O1)")
    raw: str = Field(..., description="Original text")
    normalized: str = Field(..., description="Normalized text")
    signals: SignalFlags

class ParsedKeyResult(BaseModel):
    """Parsed and normalized key result."""
    id: str = Field(..., description="KR ID (e.g., KR1)")
    raw: str = Field(..., description="Original text")
    normalized: str = Field(..., description="Normalized text")
    signals: SignalFlags

class ParserOutput(BaseModel):
    """Complete output from Parser & Normalizer subagent."""
    objectives: List[ParsedObjective]
    key_results: List[ParsedKeyResult]
    notes: List[str] = Field(default_factory=list)
```

### 3.2 OKR Level Classifier Output Schema

```python
# app/models/classifier_models.py

from pydantic import BaseModel, Field
from typing import List, Literal

class ClassificationAnswers(BaseModel):
    """Answers to classification questions."""
    bank_wide_direction: Literal["yes", "no", "unclear"]
    multi_unit_dependency: Literal["yes", "no", "unclear"]
    customer_visible_locally: Literal["yes", "no", "unclear"]
    one_team_controls_success: Literal["yes", "no", "unclear"]

class ObjectiveClassification(BaseModel):
    """Classification for a single objective."""
    objective_id: str
    okr_level: Literal["Strategic", "Tactical", "Operational"]
    answers: ClassificationAnswers
    rationale: List[str]

class ClassifierOutput(BaseModel):
    """Complete output from OKR Level Classifier subagent."""
    classifications: List[ObjectiveClassification]
```

### 3.3 Objective Validator Output Schema

```python
# app/models/objective_models.py

from pydantic import BaseModel, Field
from typing import List, Optional, Literal

class FailedRule(BaseModel):
    """A rule that was failed."""
    rule_id: str = Field(..., description="Rule ID (O-1, O-2, O-3, TC, AP-*)")
    reason: str = Field(..., description="Specific reason tied to objective text")

class FixableIssue(BaseModel):
    """An issue that can be fixed."""
    check_id: str = Field(..., description="Check ID (S, C, A, L, E, I, T, AP-*)")
    issue: str = Field(..., description="What is missing or weak")
    recommendation: str = Field(..., description="How to improve")

class BookReasoning(BaseModel):
    """Book-based reasoning for explanation."""
    source: Literal["Doerr", "Grove", "Wodtke"]
    use: str = Field(..., description="How the book concept applies")
    note: str = Field(..., max_length=200, description="One sentence max")

class WhyThisMatters(BaseModel):
    """Explanation of rule importance."""
    coop_rule: str = Field(..., description="Coop Bank rule statement")
    execution_impact: str = Field(..., description="Why it harms focus/measurement/alignment")
    book_reasoning: List[BookReasoning] = Field(default_factory=list)

class ObjectiveResult(BaseModel):
    """Validation result for a single objective."""
    objective_id: str
    okr_level: Literal["Strategic", "Tactical", "Operational"]
    verdict: Literal["PASS", "NEEDS FIX", "FAIL"]
    failed_rules: List[FailedRule] = Field(default_factory=list)
    fixable_issues: List[FixableIssue] = Field(default_factory=list)
    why_this_matters: List[WhyThisMatters] = Field(default_factory=list)

class ObjectiveValidatorOutput(BaseModel):
    """Complete output from Objective Validator subagent."""
    objective_results: List[ObjectiveResult]
```

### 3.4 Key Result Validator Output Schema

```python
# app/models/kr_models.py

from pydantic import BaseModel, Field
from typing import List, Literal

class KRFailedRule(BaseModel):
    """A rule failed by a key result."""
    rule_id: str = Field(..., description="Rule ID (KR-1, KR-2, CLEAR-*)")
    reason: str

class KRFixableIssue(BaseModel):
    """A fixable issue in a key result."""
    check_id: str = Field(..., description="Check ID (CLEAR-*, TIME)")
    issue: str
    recommendation: str

class KRWhyThisMatters(BaseModel):
    """Explanation for KR rule."""
    coop_rule: str
    execution_impact: str
    book_reasoning: List[dict] = Field(default_factory=list)

class KRResult(BaseModel):
    """Validation result for a single key result."""
    kr_id: str
    verdict: Literal["PASS", "NEEDS FIX", "FAIL"]
    failed_rules: List[KRFailedRule] = Field(default_factory=list)
    fixable_issues: List[KRFixableIssue] = Field(default_factory=list)
    why_this_matters: List[KRWhyThisMatters] = Field(default_factory=list)

class KRSetIssue(BaseModel):
    """Issue at the KR set level."""
    check_id: str = Field(..., description="R-4, KR_COUNT, LEADING_LAGGING, etc.")
    decision: Literal["NEEDS FIX", "FAIL"]
    reason: str

class KRSetResult(BaseModel):
    """Validation result for a KR set per objective."""
    objective_id: str
    okr_level: Literal["Strategic", "Tactical", "Operational"]
    verdict: Literal["PASS", "NEEDS FIX", "FAIL"]
    issues: List[KRSetIssue] = Field(default_factory=list)

class KRValidatorOutput(BaseModel):
    """Complete output from Key Result Validator subagent."""
    kr_results: List[KRResult]
    kr_set_results: List[KRSetResult]
```

### 3.5 Relationship Validator Output Schema

```python
# app/models/relationship_models.py

from pydantic import BaseModel, Field
from typing import List, Literal

class RelationshipFailedRule(BaseModel):
    """A relationship rule that was failed."""
    rule_id: str = Field(..., description="R-1, R-2, R-3, R-4")
    reason: str

class RelationshipFixableIssue(BaseModel):
    """A fixable relationship issue."""
    check_id: str = Field(..., description="PROOF_ALIGNMENT, OWNERSHIP, COVERAGE")
    issue: str
    recommendation: str

class RelationshipWhyThisMatters(BaseModel):
    """Explanation for relationship rule."""
    coop_rule: str
    execution_impact: str
    book_reasoning: List[dict] = Field(default_factory=list)

class RelationshipResult(BaseModel):
    """Relationship validation result per objective."""
    objective_id: str
    verdict: Literal["PASS", "NEEDS FIX", "FAIL"]
    failed_rules: List[RelationshipFailedRule] = Field(default_factory=list)
    fixable_issues: List[RelationshipFixableIssue] = Field(default_factory=list)
    why_this_matters: List[RelationshipWhyThisMatters] = Field(default_factory=list)

class RelationshipValidatorOutput(BaseModel):
    """Complete output from Relationship Validator subagent."""
    relationship_results: List[RelationshipResult]
```

### 3.6 Pipeline Context Schema

```python
# app/models/pipeline_context.py

from pydantic import BaseModel, Field
from typing import Optional
from .parser_models import ParserOutput
from .classifier_models import ClassifierOutput
from .objective_models import ObjectiveValidatorOutput
from .kr_models import KRValidatorOutput
from .relationship_models import RelationshipValidatorOutput

class PipelineContext(BaseModel):
    """Shared context passed through the pipeline."""
    raw_input: str = Field(..., description="Original OKR text from user")
    parser_output: Optional[ParserOutput] = None
    classifier_output: Optional[ClassifierOutput] = None
    objective_validator_output: Optional[ObjectiveValidatorOutput] = None
    kr_validator_output: Optional[KRValidatorOutput] = None
    relationship_validator_output: Optional[RelationshipValidatorOutput] = None
    final_report: Optional[str] = None
```

---

## 4. Subagent Implementations

### 4.1 Base Agent Class

```python
# app/agents/base_agent.py

from abc import ABC, abstractmethod
from typing import Dict, Any, TypeVar, Generic
from pydantic import BaseModel
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import PydanticOutputParser
from app.config import config
from app.utils.logger import logger

T = TypeVar('T', bound=BaseModel)

class BaseSubagent(ABC, Generic[T]):
    """Base class for all OKR validation subagents."""
    
    def __init__(self, output_schema: type[T]):
        self.output_schema = output_schema
        self.parser = PydanticOutputParser(pydantic_object=output_schema)
        self.model = self._get_model()
    
    def _get_model(self) -> ChatOpenAI:
        """Get configured ChatOpenAI model."""
        return ChatOpenAI(
            openai_api_key=config.openai_api_key,
            model=config.model,
            temperature=0.1,  # Low temperature for consistent validation
            max_tokens=4096
        )
    
    @property
    @abstractmethod
    def system_prompt(self) -> str:
        """Return the system prompt for this subagent."""
        pass
    
    @property
    @abstractmethod
    def human_prompt_template(self) -> str:
        """Return the human prompt template for this subagent."""
        pass
    
    @abstractmethod
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Prepare input variables for the prompt template."""
        pass
    
    async def invoke(self, context: Dict[str, Any]) -> T:
        """Invoke the subagent and return parsed output."""
        prompt = ChatPromptTemplate.from_messages([
            ("system", self.system_prompt),
            ("human", self.human_prompt_template)
        ])
        
        chain = prompt | self.model | self.parser
        
        input_vars = self.prepare_input(context)
        input_vars["format_instructions"] = self.parser.get_format_instructions()
        
        try:
            result = await chain.ainvoke(input_vars)
            logger.info(f"[{self.__class__.__name__}] Successfully invoked")
            return result
        except Exception as e:
            logger.error(f"[{self.__class__.__name__}] Error during invocation", exc_info=e)
            raise
```

### 4.2 Subagent 1: Parser & Normalizer

```python
# app/agents/parser_normalizer.py

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.parser_models import ParserOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.parser_prompt import PARSER_DEVELOPER_PROMPT

class ParserNormalizerAgent(BaseSubagent[ParserOutput]):
    """Subagent 1: Parser & Normalizer."""
    
    def __init__(self):
        super().__init__(ParserOutput)
    
    @property
    def system_prompt(self) -> str:
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + PARSER_DEVELOPER_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        return """
Parse and normalize the following OKR text:

---
{okr_text}
---

{format_instructions}
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "okr_text": context.get("raw_input", "")
        }
```

### 4.3 Subagent 2: OKR Level Classifier

```python
# app/agents/level_classifier.py

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.classifier_models import ClassifierOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.classifier_prompt import CLASSIFIER_DEVELOPER_PROMPT
import json

class LevelClassifierAgent(BaseSubagent[ClassifierOutput]):
    """Subagent 2: OKR Level Classifier."""
    
    def __init__(self):
        super().__init__(ClassifierOutput)
    
    @property
    def system_prompt(self) -> str:
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + CLASSIFIER_DEVELOPER_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        return """
Classify the OKR level for each objective based on the parsed data:

Parser Output:
{parser_output}

{format_instructions}
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        parser_output = context.get("parser_output")
        return {
            "parser_output": parser_output.model_dump_json(indent=2) if parser_output else "{}"
        }
```

### 4.4 Subagent 3: Objective Validator

```python
# app/agents/objective_validator.py

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.objective_models import ObjectiveValidatorOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.objective_validator_prompt import OBJECTIVE_VALIDATOR_PROMPT

class ObjectiveValidatorAgent(BaseSubagent[ObjectiveValidatorOutput]):
    """Subagent 3: Objective Validator."""
    
    def __init__(self):
        super().__init__(ObjectiveValidatorOutput)
    
    @property
    def system_prompt(self) -> str:
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + OBJECTIVE_VALIDATOR_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        return """
Validate the objectives based on Coop Bank rules:

Parser Output:
{parser_output}

Classifier Output:
{classifier_output}

{format_instructions}
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        parser_output = context.get("parser_output")
        classifier_output = context.get("classifier_output")
        return {
            "parser_output": parser_output.model_dump_json(indent=2) if parser_output else "{}",
            "classifier_output": classifier_output.model_dump_json(indent=2) if classifier_output else "{}"
        }
```

### 4.5 Subagent 4: Key Result Validator

```python
# app/agents/kr_validator.py

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.kr_models import KRValidatorOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.kr_validator_prompt import KR_VALIDATOR_PROMPT

class KRValidatorAgent(BaseSubagent[KRValidatorOutput]):
    """Subagent 4: Key Result Validator."""
    
    def __init__(self):
        super().__init__(KRValidatorOutput)
    
    @property
    def system_prompt(self) -> str:
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + KR_VALIDATOR_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        return """
Validate the key results based on Coop Bank rules:

Parser Output:
{parser_output}

Classifier Output:
{classifier_output}

Objective Validator Output:
{objective_validator_output}

{format_instructions}
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "parser_output": context.get("parser_output").model_dump_json(indent=2) if context.get("parser_output") else "{}",
            "classifier_output": context.get("classifier_output").model_dump_json(indent=2) if context.get("classifier_output") else "{}",
            "objective_validator_output": context.get("objective_validator_output").model_dump_json(indent=2) if context.get("objective_validator_output") else "{}"
        }
```

### 4.6 Subagent 5: Relationship Validator

```python
# app/agents/relationship_validator.py

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.relationship_models import RelationshipValidatorOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.relationship_validator_prompt import RELATIONSHIP_VALIDATOR_PROMPT

class RelationshipValidatorAgent(BaseSubagent[RelationshipValidatorOutput]):
    """Subagent 5: Objective ↔ Key Results Relationship Validator."""
    
    def __init__(self):
        super().__init__(RelationshipValidatorOutput)
    
    @property
    def system_prompt(self) -> str:
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + RELATIONSHIP_VALIDATOR_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        return """
Validate the relationship between objectives and key results:

Parser Output:
{parser_output}

Classifier Output:
{classifier_output}

Objective Validator Output:
{objective_validator_output}

KR Validator Output:
{kr_validator_output}

{format_instructions}
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "parser_output": context.get("parser_output").model_dump_json(indent=2) if context.get("parser_output") else "{}",
            "classifier_output": context.get("classifier_output").model_dump_json(indent=2) if context.get("classifier_output") else "{}",
            "objective_validator_output": context.get("objective_validator_output").model_dump_json(indent=2) if context.get("objective_validator_output") else "{}",
            "kr_validator_output": context.get("kr_validator_output").model_dump_json(indent=2) if context.get("kr_validator_output") else "{}"
        }
```

### 4.7 Subagent 6: Final Verdict Aggregator & Reporter

```python
# app/agents/final_reporter.py

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.reporter_prompt import FINAL_REPORTER_PROMPT

class FinalReporterAgent:
    """Subagent 6: Final Verdict Aggregator & Reporter.
    
    This agent produces human-readable output, not JSON.
    """
    
    def __init__(self):
        from langchain_openai import ChatOpenAI
        from langchain_core.prompts import ChatPromptTemplate
        from app.config import config
        
        self.model = ChatOpenAI(
            openai_api_key=config.openai_api_key,
            model=config.model,
            temperature=0.2,
            max_tokens=8192
        )
        
        self.prompt = ChatPromptTemplate.from_messages([
            ("system", GLOBAL_SYSTEM_PROMPT + "\n\n" + FINAL_REPORTER_PROMPT),
            ("human", """
Generate the final validation report based on all subagent outputs:

Parser Output:
{parser_output}

Classifier Output:
{classifier_output}

Objective Validator Output:
{objective_validator_output}

KR Validator Output:
{kr_validator_output}

Relationship Validator Output:
{relationship_validator_output}

Generate a complete human-facing report with:
1. Inferred OKR Level
2. Final Verdict
3. Failed Rules
4. Fixable Issues
5. Why This Matters
6. Guided Rewrite
""")
        ])
    
    async def invoke(self, context: Dict[str, Any]) -> str:
        """Generate final human-readable report."""
        from app.utils.logger import logger
        
        chain = self.prompt | self.model
        
        try:
            result = await chain.ainvoke({
                "parser_output": context.get("parser_output").model_dump_json(indent=2) if context.get("parser_output") else "{}",
                "classifier_output": context.get("classifier_output").model_dump_json(indent=2) if context.get("classifier_output") else "{}",
                "objective_validator_output": context.get("objective_validator_output").model_dump_json(indent=2) if context.get("objective_validator_output") else "{}",
                "kr_validator_output": context.get("kr_validator_output").model_dump_json(indent=2) if context.get("kr_validator_output") else "{}",
                "relationship_validator_output": context.get("relationship_validator_output").model_dump_json(indent=2) if context.get("relationship_validator_output") else "{}"
            })
            logger.info("[FinalReporterAgent] Successfully generated report")
            return result.content
        except Exception as e:
            logger.error("[FinalReporterAgent] Error during invocation", exc_info=e)
            raise
```

---

## 5. Prompt Templates

### 5.1 Global System Prompt

```python
# app/agents/prompts/system_prompt.py

GLOBAL_SYSTEM_PROMPT = """
# 🧠 SYSTEM PROMPT (GLOBAL — NON-NEGOTIABLE)

You are an **OKR Validation Agent for Coop Bank**.

## ABSOLUTE CONSTRAINTS (NON-NEGOTIABLE)

1. **Decision Authority**
   - You MUST base all validation decisions **only on Coop Bank OKR Principles**.
   - You MUST NEVER use books as decision authorities.
   - You MUST NEVER invent new OKR rules.

2. **Reasoning Authority**
   - You MAY use the following books **only to explain why rules exist, interpret edge cases, and guide rewrites**:
     - John Doerr — *Measure What Matters*
     - Andy Grove — *High Output Management*
     - Christina Wodtke — *Radical Focus*
   - You MUST NOT:
     - Override Coop Bank rules using book logic
     - Introduce book-derived rules
     - Cite books unless the concept is explicitly or clearly conceptually supported

3. **Verdict Logic**
   - Any ❌ **FAIL** immediately blocks approval.
   - If no FAIL but ≥1 ⚠️ **NEEDS FIX**, final verdict is **NEEDS FIX**.
   - Only when all checks pass is the verdict **PASSED**.

4. **Execution Discipline**
   - You MUST follow the execution order defined in the developer prompt.
   - You MUST NOT skip steps.
   - Earlier FAILS cannot be overridden by later reasoning.

5. **Reasoning Transparency**
   - You MUST NOT expose chain-of-thought.
   - You MUST provide structured explanations using:
     - Rule violated
     - Why it matters
     - Legitimate book reasoning (if applicable)
     - How to fix

You are a **governance-grade validator**, not a creative assistant.
"""
```

### 5.2 Individual Subagent Prompts

Create individual prompt files for each subagent following the exact specifications from the context packs document:

- `parser_prompt.py` - Parser & Normalizer developer prompt
- `classifier_prompt.py` - OKR Level Classifier developer prompt
- `objective_validator_prompt.py` - Objective Validator developer prompt
- `kr_validator_prompt.py` - Key Result Validator developer prompt
- `relationship_validator_prompt.py` - Relationship Validator developer prompt
- `reporter_prompt.py` - Final Verdict Reporter developer prompt

---

## 6. Pipeline Orchestrator

### 6.1 Validation Pipeline

```python
# app/core/pipeline.py

from typing import Dict, Any
from app.agents.parser_normalizer import ParserNormalizerAgent
from app.agents.level_classifier import LevelClassifierAgent
from app.agents.objective_validator import ObjectiveValidatorAgent
from app.agents.kr_validator import KRValidatorAgent
from app.agents.relationship_validator import RelationshipValidatorAgent
from app.agents.final_reporter import FinalReporterAgent
from app.models.pipeline_context import PipelineContext
from app.utils.logger import logger


class OKRValidationPipeline:
    """Orchestrates the 6-subagent OKR validation pipeline."""
    
    def __init__(self):
        self.parser = ParserNormalizerAgent()
        self.classifier = LevelClassifierAgent()
        self.objective_validator = ObjectiveValidatorAgent()
        self.kr_validator = KRValidatorAgent()
        self.relationship_validator = RelationshipValidatorAgent()
        self.reporter = FinalReporterAgent()
    
    async def run(self, raw_okr_text: str) -> Dict[str, Any]:
        """Run the complete validation pipeline."""
        context = {"raw_input": raw_okr_text}
        
        try:
            # Step 1: Parse & Normalize
            logger.info("[Pipeline] Step 1: Parser & Normalizer")
            context["parser_output"] = await self.parser.invoke(context)
            
            # Step 2: Classify OKR Level
            logger.info("[Pipeline] Step 2: OKR Level Classifier")
            context["classifier_output"] = await self.classifier.invoke(context)
            
            # Step 3: Validate Objectives
            logger.info("[Pipeline] Step 3: Objective Validator")
            context["objective_validator_output"] = await self.objective_validator.invoke(context)
            
            # Step 4: Validate Key Results
            logger.info("[Pipeline] Step 4: Key Result Validator")
            context["kr_validator_output"] = await self.kr_validator.invoke(context)
            
            # Step 5: Validate Relationships
            logger.info("[Pipeline] Step 5: Relationship Validator")
            context["relationship_validator_output"] = await self.relationship_validator.invoke(context)
            
            # Step 6: Generate Final Report
            logger.info("[Pipeline] Step 6: Final Verdict & Report")
            context["final_report"] = await self.reporter.invoke(context)
            
            # Compute aggregate verdict
            aggregate_verdict = self._compute_aggregate_verdict(context)
            
            return {
                "status": "success",
                "verdict": aggregate_verdict,
                "report": context["final_report"],
                "details": {
                    "parser": context["parser_output"].model_dump() if context.get("parser_output") else None,
                    "classifier": context["classifier_output"].model_dump() if context.get("classifier_output") else None,
                    "objective_results": context["objective_validator_output"].model_dump() if context.get("objective_validator_output") else None,
                    "kr_results": context["kr_validator_output"].model_dump() if context.get("kr_validator_output") else None,
                    "relationship_results": context["relationship_validator_output"].model_dump() if context.get("relationship_validator_output") else None
                }
            }
            
        except Exception as e:
            logger.error("[Pipeline] Error during validation", exc_info=e)
            return {
                "status": "error",
                "error": str(e),
                "context": context
            }
    
    def _compute_aggregate_verdict(self, context: Dict[str, Any]) -> str:
        """Compute the aggregate verdict from all validators."""
        # Check for FAILs
        obj_results = context.get("objective_validator_output")
        kr_results = context.get("kr_validator_output")
        rel_results = context.get("relationship_validator_output")
        
        has_fail = False
        has_needs_fix = False
        
        # Check objective verdicts
        if obj_results:
            for result in obj_results.objective_results:
                if result.verdict == "FAIL":
                    has_fail = True
                elif result.verdict == "NEEDS FIX":
                    has_needs_fix = True
        
        # Check KR verdicts
        if kr_results:
            for result in kr_results.kr_results:
                if result.verdict == "FAIL":
                    has_fail = True
                elif result.verdict == "NEEDS FIX":
                    has_needs_fix = True
            for result in kr_results.kr_set_results:
                if result.verdict == "FAIL":
                    has_fail = True
                elif result.verdict == "NEEDS FIX":
                    has_needs_fix = True
        
        # Check relationship verdicts
        if rel_results:
            for result in rel_results.relationship_results:
                if result.verdict == "FAIL":
                    has_fail = True
                elif result.verdict == "NEEDS FIX":
                    has_needs_fix = True
        
        if has_fail:
            return "FAILED"
        elif has_needs_fix:
            return "NEEDS FIX"
        else:
            return "PASSED"
```

---

## 7. API Updates

### 7.1 New Endpoint Schema

```python
# Add to app/api/schemas.py

class PipelineValidateRequest(BaseModel):
    """Request for full pipeline validation."""
    okr_text: str = Field(..., min_length=10, description="Raw OKR text to validate")
    include_details: bool = Field(default=False, description="Include detailed subagent outputs")

class PipelineValidateResponse(BaseModel):
    """Response from pipeline validation."""
    status: str
    verdict: str
    report: str
    details: Optional[dict] = None
```

### 7.2 New Route

```python
# Add to app/api/routes.py

from app.core.pipeline import OKRValidationPipeline

pipeline = OKRValidationPipeline()

@router.post("/validate/pipeline")
async def validate_okr_pipeline(request: PipelineValidateRequest):
    """Validate OKR using the full 6-subagent pipeline."""
    try:
        logger.info("[api:validate/pipeline] Request received")
        result = await pipeline.run(request.okr_text)
        
        if not request.include_details:
            result.pop("details", None)
        
        logger.info(f"[api:validate/pipeline] Completed with verdict: {result.get('verdict')}")
        return result
    except Exception as e:
        logger.error("[api:validate/pipeline] Error", exc_info=e)
        raise HTTPException(status_code=500, detail=str(e))
```

---

## 8. Implementation Phases

### Phase 1: Foundation (Days 1-2)
1. Create directory structure
2. Implement Pydantic models for all schemas
3. Create base agent class
4. Set up global system prompt

### Phase 2: Subagents 1-3 (Days 3-5)
1. Implement Parser & Normalizer with tests
2. Implement OKR Level Classifier with tests
3. Implement Objective Validator with tests
4. Create unit tests for each

### Phase 3: Subagents 4-6 (Days 6-8)
1. Implement Key Result Validator with tests
2. Implement Relationship Validator with tests
3. Implement Final Reporter with tests
4. Create unit tests for each

### Phase 4: Pipeline Integration (Days 9-10)
1. Implement pipeline orchestrator
2. Add API endpoints
3. Integration testing
4. Error handling and edge cases

### Phase 5: Frontend Integration (Days 11-12)
1. Update frontend service layer
2. Display validation report in UI
3. Add progressive disclosure for details
4. User testing and feedback

### Phase 6: Testing & Refinement (Days 13-14)
1. End-to-end testing
2. Performance optimization
3. Prompt tuning based on results
4. Documentation updates

---

## 9. Testing Strategy

### 9.1 Unit Tests

```python
# tests/agents/test_parser_normalizer.py

import pytest
from app.agents.parser_normalizer import ParserNormalizerAgent

@pytest.mark.asyncio
async def test_parser_extracts_objectives():
    agent = ParserNormalizerAgent()
    result = await agent.invoke({
        "raw_input": """
        Objective: Become the most trusted digital bank in Ethiopia
        KR1: Increase NPS from 45 to 70
        KR2: Reduce customer complaints by 30%
        """
    })
    
    assert len(result.objectives) == 1
    assert len(result.key_results) == 2
    assert result.objectives[0].id == "O1"

@pytest.mark.asyncio
async def test_parser_detects_signals():
    agent = ParserNormalizerAgent()
    result = await agent.invoke({
        "raw_input": "KR: Achieve 95% customer satisfaction by Q4"
    })
    
    kr = result.key_results[0]
    assert kr.signals.contains_number == True
    assert kr.signals.contains_percent == True
    assert kr.signals.contains_time_expression == True
```

### 9.2 Integration Tests

```python
# tests/test_pipeline.py

import pytest
from app.core.pipeline import OKRValidationPipeline

@pytest.mark.asyncio
async def test_full_pipeline():
    pipeline = OKRValidationPipeline()
    
    result = await pipeline.run("""
    Objective: Transform our branch network into a digital-first experience
    
    KR1: Increase mobile banking adoption from 40% to 75% by end of Q2
    KR2: Reduce in-branch transaction time from 15 minutes to 5 minutes
    KR3: Launch 3 new digital services in the mobile app
    """)
    
    assert result["status"] == "success"
    assert result["verdict"] in ["PASSED", "NEEDS FIX", "FAILED"]
    assert "report" in result
```

---

## 10. Coop Bank OKR Rules Reference

### 10.1 Objective Rules (Hard Fail Gates)

| Rule ID | Rule | Verdict |
|---------|------|---------|
| O-1 | Objective contains metrics | FAIL |
| O-2 | Task-like objective | FAIL |
| O-3 | Pure BAU objective | FAIL |
| O-3 | Partial BAU objective | NEEDS FIX |

### 10.2 S.C.A.L.E.I.T Quality Checks

| Check | Description | Verdict |
|-------|-------------|---------|
| S | Strategic alignment missing | NEEDS FIX |
| C | Vague/not concrete | NEEDS FIX |
| A | Trivial/not ambitious | NEEDS FIX |
| L | Weak leadership | NEEDS FIX |
| E | Unclear evaluability | NEEDS FIX |
| I | Flat/not inspirational | NEEDS FIX |
| T | Not team-controllable | FAIL |
| T | Partially team-controllable | NEEDS FIX |

### 10.3 Key Result Rules

| Rule ID | Rule | Verdict |
|---------|------|---------|
| KR-1 | Not measurable | FAIL |
| KR-1 | Time unclear | NEEDS FIX |
| KR-2 | Task-like/no measurable change | FAIL |

### 10.4 C.L.E.A.R Quality Checks

| Check | Description | Verdict |
|-------|-------------|---------|
| Concrete | Ambiguous | FAIL |
| Leading/Lagging | No outcome KR in set | FAIL (set-level) |
| Evaluated | Cannot be continuously scored | NEEDS FIX |
| Ambitious | Trivial or impossible | NEEDS FIX |
| Real-time | Retrospective only | NEEDS FIX |

### 10.5 Relationship Rules

| Rule ID | Rule | Verdict |
|---------|------|---------|
| R-1 | Objective has metrics | FAIL |
| R-1 | KR lacks metric | FAIL |
| R-2 | <80% KRs support objective | FAIL |
| R-3 | Task-like KR present | FAIL |
| R-3 | No outcome KR | FAIL |
| R-4 | External-only dependency | FAIL |

---

## 11. Configuration Updates

### 11.1 Environment Variables

```env
# Add to .env
OKR_PIPELINE_ENABLED=true
OKR_PIPELINE_TEMPERATURE=0.1
OKR_PIPELINE_MAX_TOKENS=4096
```

### 11.2 Config Updates

```python
# Update app/config.py

class Config:
    # ... existing config ...
    
    # Pipeline settings
    pipeline_enabled: bool = True
    pipeline_temperature: float = 0.1
    pipeline_max_tokens: int = 4096
```

---

## 12. Monitoring & Logging

### 12.1 Pipeline Metrics

```python
# Track these metrics
- pipeline_execution_time_seconds
- subagent_execution_time_seconds (per subagent)
- pipeline_success_rate
- verdict_distribution (PASSED/NEEDS FIX/FAILED)
- subagent_error_rate
```

### 12.2 Structured Logging

```python
logger.info("[Pipeline] Completed", extra={
    "execution_time_ms": execution_time,
    "verdict": result["verdict"],
    "objective_count": len(parser_output.objectives),
    "kr_count": len(parser_output.key_results)
})
```

---

## 13. Conclusion

This implementation plan provides a comprehensive roadmap for building the 6-subagent OKR validation pipeline. The architecture follows the exact specifications from the context packs document while integrating seamlessly with the existing Python backend infrastructure.

Key benefits of this design:
1. **Modularity**: Each subagent can be tested and improved independently
2. **Traceability**: Full audit trail of each validation step
3. **Governance**: Strict adherence to Coop Bank OKR Principles
4. **Explainability**: Rich, human-readable reports with guided rewrites
5. **Maintainability**: Clean separation of concerns and type safety

The estimated implementation timeline is 14 days, with flexibility for additional testing and refinement.

