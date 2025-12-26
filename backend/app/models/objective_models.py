"""Pydantic models for Objective Validator subagent (Subagent 3)."""

from pydantic import BaseModel, Field
from typing import List, Literal, Optional


class FailedRule(BaseModel):
    """A rule that caused a FAIL verdict."""
    
    rule_id: str = Field(
        ...,
        description="Rule ID: O-1, O-2, O-3, TC (Team Controllable), or AP-* (Anti-Pattern)"
    )
    reason: str = Field(
        ...,
        description="Short, specific reason tied to the objective text"
    )


class FixableIssue(BaseModel):
    """An issue that resulted in NEEDS FIX verdict."""
    
    check_id: str = Field(
        ...,
        description="Check ID from S.C.A.L.E.I.T or AP-* (Anti-Pattern)"
    )
    issue: str = Field(
        ...,
        description="What is missing or weak"
    )
    recommendation: str = Field(
        ...,
        description="How to improve (no full rewrite here)"
    )


class BookReasoning(BaseModel):
    """Book-based reasoning for explanation (NOT for decision authority)."""
    
    source: Literal["Doerr", "Grove", "Wodtke"] = Field(
        ...,
        description="Book author reference"
    )
    use: str = Field(
        ...,
        description="Only if legitimately applicable; how the concept relates"
    )
    note: str = Field(
        ...,
        max_length=200,
        description="One sentence maximum explanation"
    )


class WhyThisMatters(BaseModel):
    """Explanation of why a rule violation matters."""
    
    coop_rule: str = Field(
        ...,
        description="State the Coop Bank rule statement in plain language"
    )
    execution_impact: str = Field(
        ...,
        description="Explain why it harms focus/measurement/alignment"
    )
    book_reasoning: List[BookReasoning] = Field(
        default_factory=list,
        description="Optional book reasoning where legitimately applicable"
    )


class ObjectiveResult(BaseModel):
    """Validation result for a single objective.
    
    Rules enforced (Coop Bank):
    
    Hard Fail Gates:
    - O-1 Qualitative: Objective contains metrics → FAIL
    - O-2 Outcome vs Activity: task-like objective → FAIL  
    - O-3 Change vs BAU: pure BAU → FAIL, partial BAU → NEEDS FIX
    
    S.C.A.L.E.I.T Quality Checks:
    - Strategic alignment → NEEDS FIX if missing
    - Concrete → NEEDS FIX if vague
    - Ambitious → NEEDS FIX if trivial
    - Leadable → NEEDS FIX if weak
    - Evaluable → NEEDS FIX if unclear
    - Inspirational → NEEDS FIX if flat
    - Team-controllable → FAIL if not controllable; NEEDS FIX if partial
    
    Anti-Patterns:
    - Action list disguised → FAIL
    - Umbrella catch-all → NEEDS FIX
    - Moonshot in one cycle → NEEDS FIX
    - Vanity objective → NEEDS FIX
    - Jargon-heavy → NEEDS FIX
    """
    
    objective_id: str = Field(
        ...,
        description="Reference to objective ID from parser output",
        pattern=r"^O\d+$"
    )
    okr_level: Literal["Strategic", "Tactical", "Operational"] = Field(
        ...,
        description="OKR level from classifier output"
    )
    verdict: Literal["PASS", "NEEDS FIX", "FAIL"] = Field(
        ...,
        description="Validation verdict for this objective"
    )
    failed_rules: List[FailedRule] = Field(
        default_factory=list,
        description="Rules that caused FAIL verdict (required if verdict is FAIL)"
    )
    fixable_issues: List[FixableIssue] = Field(
        default_factory=list,
        description="Issues requiring fixes (required if verdict is NEEDS FIX)"
    )
    why_this_matters: List[WhyThisMatters] = Field(
        default_factory=list,
        description="Explanations for rule violations"
    )


class ObjectiveValidatorOutput(BaseModel):
    """Complete output from Objective Validator subagent (Subagent 3).
    
    This subagent validates ONLY objectives (not KRs) against Coop Bank rules.
    It does NOT produce the final overall verdict - that's the aggregator's job.
    """
    
    objective_results: List[ObjectiveResult] = Field(
        default_factory=list,
        description="Validation results for each objective"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "objective_results": [
                    {
                        "objective_id": "O1",
                        "okr_level": "Strategic",
                        "verdict": "NEEDS FIX",
                        "failed_rules": [],
                        "fixable_issues": [
                            {
                                "check_id": "C",
                                "issue": "Objective is too vague - 'improve efficiency' lacks specificity",
                                "recommendation": "Specify which efficiency metric and in what domain"
                            }
                        ],
                        "why_this_matters": [
                            {
                                "coop_rule": "Objectives must be concrete enough to guide action",
                                "execution_impact": "Vague objectives lead to scattered efforts and unclear success criteria",
                                "book_reasoning": [
                                    {
                                        "source": "Doerr",
                                        "use": "Conceptually supports concrete goals",
                                        "note": "Concrete objectives create focus and alignment across teams."
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        }

