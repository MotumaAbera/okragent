"""Pydantic models for OKR Level Classifier subagent (Subagent 2)."""

from pydantic import BaseModel, Field
from typing import List, Literal


class ClassificationAnswers(BaseModel):
    """Answers to the mandatory classification questions for OKR level determination."""
    
    bank_wide_direction: Literal["yes", "no", "unclear"] = Field(
        ...,
        description="Does this Objective shape bank-wide direction?"
    )
    multi_unit_dependency: Literal["yes", "no", "unclear"] = Field(
        ...,
        description="Does success require multiple departments/districts (cross-unit dependency)?"
    )
    customer_visible_locally: Literal["yes", "no", "unclear"] = Field(
        ...,
        description="Is the outcome customer-visible locally?"
    )
    one_team_controls_success: Literal["yes", "no", "unclear"] = Field(
        ...,
        description="Can one team fully control success?"
    )


class ObjectiveClassification(BaseModel):
    """Classification result for a single objective."""
    
    objective_id: str = Field(
        ...,
        description="Reference to objective ID from parser output (e.g., O1)",
        pattern=r"^O\d+$"
    )
    okr_level: Literal["Strategic", "Tactical", "Operational"] = Field(
        ...,
        description="Inferred OKR level based on Coop Bank classification logic"
    )
    answers: ClassificationAnswers = Field(
        ...,
        description="Answers to all mandatory classification questions"
    )
    rationale: List[str] = Field(
        default_factory=list,
        description="Short factual rationale tied to the questions (no book citations)"
    )


class ClassifierOutput(BaseModel):
    """Complete output from OKR Level Classifier subagent (Subagent 2).
    
    Classification Logic (Coop Bank):
    - Bank-wide direction, long-lived → Strategic
    - Functional / district execution → Tactical
    - Branch / frontline execution, customer delivery locally → Operational
    """
    
    classifications: List[ObjectiveClassification] = Field(
        default_factory=list,
        description="Classification results for each objective"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "classifications": [
                    {
                        "objective_id": "O1",
                        "okr_level": "Strategic",
                        "answers": {
                            "bank_wide_direction": "yes",
                            "multi_unit_dependency": "yes",
                            "customer_visible_locally": "no",
                            "one_team_controls_success": "no"
                        },
                        "rationale": [
                            "This objective aims to transform the bank's digital positioning across all markets.",
                            "Requires coordination between IT, Operations, and all regional branches.",
                            "Success depends on multiple departments working together."
                        ]
                    }
                ]
            }
        }

