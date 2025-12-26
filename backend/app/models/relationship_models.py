"""Pydantic models for Relationship Validator subagent (Subagent 5)."""

from pydantic import BaseModel, Field
from typing import List, Literal


class RelationshipBookReasoning(BaseModel):
    """Book-based reasoning for relationship rules."""
    
    source: Literal["Doerr", "Grove", "Wodtke"] = Field(
        ...,
        description="Book author reference"
    )
    use: str = Field(
        ...,
        description="Only if legitimately applicable"
    )
    note: str = Field(
        ...,
        max_length=200,
        description="One sentence max"
    )


class RelationshipFailedRule(BaseModel):
    """A relationship rule that was failed."""
    
    rule_id: str = Field(
        ...,
        description="Rule ID: R-1, R-2, R-3, R-4"
    )
    reason: str = Field(
        ...,
        description="Short, specific explanation"
    )


class RelationshipFixableIssue(BaseModel):
    """A fixable relationship issue."""
    
    check_id: str = Field(
        ...,
        description="Check ID: PROOF_ALIGNMENT, OWNERSHIP, COVERAGE"
    )
    issue: str = Field(
        ...,
        description="What is weak"
    )
    recommendation: str = Field(
        ...,
        description="How to repair the OKR structure"
    )


class RelationshipWhyThisMatters(BaseModel):
    """Explanation for relationship rule violation."""
    
    coop_rule: str = Field(
        ...,
        description="State the Coop Bank relationship rule in plain language"
    )
    execution_impact: str = Field(
        ...,
        description="Explain why it breaks OKR accountability and proof"
    )
    book_reasoning: List[RelationshipBookReasoning] = Field(
        default_factory=list,
        description="Optional book reasoning"
    )


class RelationshipResult(BaseModel):
    """Relationship validation result per objective.
    
    Relationship Rules Enforced (Coop Bank):
    
    R-1 Separation:
    - Objective has metrics → FAIL (confirm with Objective Validator)
    - KR lacks metric → FAIL (confirm with KR Validator)
    
    R-2 Proof Rule:
    - If KR hits target, does it meaningfully prove the Objective?
    - If majority misaligned → FAIL
    - Threshold: at least 80% of KRs must clearly support objective meaning
    
    R-3 Change vs Work Rule:
    - Any task-like KR present → FAIL (should match KR-2)
    - No outcome KR → FAIL
    
    R-4 Ownership Match / Controllability:
    - External-only dependency → FAIL
    """
    
    objective_id: str = Field(
        ...,
        description="Reference to objective ID",
        pattern=r"^O\d+$"
    )
    verdict: Literal["PASS", "NEEDS FIX", "FAIL"] = Field(
        ...,
        description="Relationship validation verdict"
    )
    failed_rules: List[RelationshipFailedRule] = Field(
        default_factory=list,
        description="Relationship rules that caused FAIL"
    )
    fixable_issues: List[RelationshipFixableIssue] = Field(
        default_factory=list,
        description="Relationship issues requiring fixes"
    )
    why_this_matters: List[RelationshipWhyThisMatters] = Field(
        default_factory=list,
        description="Explanations for relationship rule violations"
    )


class RelationshipValidatorOutput(BaseModel):
    """Complete output from Relationship Validator subagent (Subagent 5).
    
    This subagent focuses ONLY on relationship/system checks between
    objectives and their key results. It does NOT revalidate individual
    Objective/KR rules already decided by previous subagents.
    """
    
    relationship_results: List[RelationshipResult] = Field(
        default_factory=list,
        description="Relationship validation results per objective"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "relationship_results": [
                    {
                        "objective_id": "O1",
                        "verdict": "FAIL",
                        "failed_rules": [
                            {
                                "rule_id": "R-2",
                                "reason": "Only 1 of 4 KRs (25%) clearly supports proving the objective; threshold is 80%"
                            }
                        ],
                        "fixable_issues": [],
                        "why_this_matters": [
                            {
                                "coop_rule": "At least 80% of KRs must clearly prove the Objective when achieved",
                                "execution_impact": "Misaligned KRs mean the team can hit all targets but fail to achieve the actual objective",
                                "book_reasoning": [
                                    {
                                        "source": "Wodtke",
                                        "use": "Conceptually supports alignment between O and KRs",
                                        "note": "KRs should be the evidence that proves the objective was achieved."
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        }

