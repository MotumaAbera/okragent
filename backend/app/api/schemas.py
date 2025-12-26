"""Pydantic schemas for API request/response validation."""
from typing import List, Optional, Any
from pydantic import BaseModel, Field, field_validator


class KnowledgeDoc(BaseModel):
    title: str = Field(..., min_length=1)
    source: Optional[str] = None
    excerpt: Optional[str] = None
    content: Optional[str] = None
    id: Optional[str] = None
    createdAt: Optional[str] = None


class ContextSchema(BaseModel):
    managerKrs: List[str] = Field(default_factory=list)
    orgUnit: str = Field(..., min_length=1)
    role: str = Field(..., min_length=1)
    mode: str = Field(..., pattern="^(build|validate)$")
    
    @field_validator("orgUnit", "role")
    @classmethod
    def validate_required_for_build(cls, v, info):
        if info.data.get("mode") == "build" and not v:
            raise ValueError("orgUnit and role are required for build mode")
        return v


class ContextSchemaWithDefaults(BaseModel):
    managerKrs: List[str] = Field(default_factory=list)
    orgUnit: str = Field(default="")
    role: str = Field(default="")
    mode: str = Field(..., pattern="^(build|validate)$")
    
    def model_post_init(self, __context):
        # Provide defaults for validation mode
        if self.mode == "validate":
            if not self.orgUnit:
                self.orgUnit = "General"
            if not self.role:
                self.role = "Validator"


class HistoryItem(BaseModel):
    role: str = Field(..., pattern="^(user|assistant)$")
    content: Optional[str] = None
    okrData: Optional[Any] = None


class BuildRequest(BaseModel):
    prompt: str = Field(..., min_length=8)
    context: ContextSchema
    knowledgeBase: Optional[List[KnowledgeDoc]] = None
    history: Optional[List[HistoryItem]] = None


class ValidateRequest(BaseModel):
    prompt: str = Field(..., min_length=8)
    context: ContextSchemaWithDefaults
    knowledgeBase: Optional[List[KnowledgeDoc]] = None
    history: Optional[List[HistoryItem]] = None
    existingDraftText: Optional[str] = None


class SubmitRequest(BaseModel):
    validationId: str
    submittedBy: Optional[str] = None


class EscalateRequest(BaseModel):
    validationId: str
    reason: str = Field(..., min_length=4)
    requestedBy: Optional[str] = None


class KnowledgeIngestRequest(BaseModel):
    documents: List[dict] = Field(..., min_items=1)
    
    class Config:
        json_schema_extra = {
            "example": {
                "documents": [
                    {
                        "id": "doc1",
                        "title": "Strategy Document",
                        "content": "Content here...",
                        "source": "user"
                    }
                ]
            }
        }


# ============================================================
# Pipeline Validation Schemas (6-Subagent OKR Validation)
# ============================================================

class PipelineValidateRequest(BaseModel):
    """Request for full 6-subagent pipeline validation.
    
    This is the new governance-grade validation endpoint that runs
    OKR text through all 6 specialized subagents.
    """
    okr_text: str = Field(
        ..., 
        min_length=10, 
        description="Raw OKR text to validate (objectives and key results)"
    )
    include_intermediate: bool = Field(
        default=False, 
        description="Include detailed intermediate outputs from each subagent"
    )
    
    class Config:
        json_schema_extra = {
            "example": {
                "okr_text": """
Objective: Become the most trusted digital bank in Ethiopia

KR1: Increase NPS from 45 to 70 by end of Q4
KR2: Reduce customer complaints by 30% by Q3
KR3: Launch mobile banking app with 4.5+ rating by Q2
                """,
                "include_intermediate": False
            }
        }


class PipelineValidateResponse(BaseModel):
    """Response from pipeline validation."""
    status: str = Field(..., description="'success' or 'error'")
    verdict: Optional[str] = Field(
        None, 
        description="Aggregate verdict: PASSED, NEEDS FIX, or FAILED"
    )
    report: Optional[str] = Field(
        None, 
        description="Human-readable validation report with guided rewrites"
    )
    error: Optional[str] = Field(None, description="Error message if status is 'error'")
    stage: Optional[str] = Field(None, description="Pipeline stage where error occurred")
    intermediate: Optional[dict] = Field(
        None, 
        description="Intermediate outputs from each subagent (if requested)"
    )
