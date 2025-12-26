"""Pipeline context model for sharing state between subagents."""

from pydantic import BaseModel, Field
from typing import Optional

from .parser_models import ParserOutput
from .classifier_models import ClassifierOutput
from .objective_models import ObjectiveValidatorOutput
from .kr_models import KRValidatorOutput
from .relationship_models import RelationshipValidatorOutput


class PipelineContext(BaseModel):
    """Shared context passed through the validation pipeline.
    
    This model accumulates outputs from each subagent as the pipeline
    progresses, making previous outputs available to subsequent subagents.
    """
    
    raw_input: str = Field(
        ...,
        description="Original OKR text from user"
    )
    
    # Subagent 1 output
    parser_output: Optional[ParserOutput] = Field(
        default=None,
        description="Output from Parser & Normalizer (Subagent 1)"
    )
    
    # Subagent 2 output
    classifier_output: Optional[ClassifierOutput] = Field(
        default=None,
        description="Output from OKR Level Classifier (Subagent 2)"
    )
    
    # Subagent 3 output
    objective_validator_output: Optional[ObjectiveValidatorOutput] = Field(
        default=None,
        description="Output from Objective Validator (Subagent 3)"
    )
    
    # Subagent 4 output
    kr_validator_output: Optional[KRValidatorOutput] = Field(
        default=None,
        description="Output from Key Result Validator (Subagent 4)"
    )
    
    # Subagent 5 output
    relationship_validator_output: Optional[RelationshipValidatorOutput] = Field(
        default=None,
        description="Output from Relationship Validator (Subagent 5)"
    )
    
    # Subagent 6 output
    final_report: Optional[str] = Field(
        default=None,
        description="Human-facing report from Final Verdict Reporter (Subagent 6)"
    )
    
    # Computed aggregate verdict
    aggregate_verdict: Optional[str] = Field(
        default=None,
        description="Computed aggregate verdict: PASSED, NEEDS FIX, or FAILED"
    )

    def is_complete(self) -> bool:
        """Check if all pipeline stages have completed."""
        return all([
            self.parser_output is not None,
            self.classifier_output is not None,
            self.objective_validator_output is not None,
            self.kr_validator_output is not None,
            self.relationship_validator_output is not None,
            self.final_report is not None
        ])
    
    def get_current_stage(self) -> str:
        """Get the current stage of the pipeline."""
        if self.final_report is not None:
            return "complete"
        if self.relationship_validator_output is not None:
            return "reporting"
        if self.kr_validator_output is not None:
            return "relationship_validation"
        if self.objective_validator_output is not None:
            return "kr_validation"
        if self.classifier_output is not None:
            return "objective_validation"
        if self.parser_output is not None:
            return "classification"
        return "parsing"

