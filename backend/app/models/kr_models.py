"""Pydantic models for Key Result Validator subagent (Subagent 4)."""

from pydantic import BaseModel, Field
from typing import List, Literal, Optional


class KRFailedRule(BaseModel):
    """A rule that caused a key result to FAIL."""
    
    rule_id: str = Field(
        ...,
        description="Rule ID: KR-1, KR-2, CLEAR-C, CLEAR-L, CASCADE, etc."
    )
    reason: str = Field(
        ...,
        description="Short, specific reason tied to the KR text"
    )


class KRFixableIssue(BaseModel):
    """An issue in a key result that can be fixed."""
    
    check_id: str = Field(
        ...,
        description="Check ID: CLEAR-L, CLEAR-E, CLEAR-A, CLEAR-R, TIME"
    )
    issue: str = Field(
        ...,
        description="What is missing or weak"
    )
    recommendation: str = Field(
        ...,
        description="How to improve (no full rewrite here)"
    )


class KRBookReasoning(BaseModel):
    """Book-based reasoning for KR rules."""
    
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


class KRWhyThisMatters(BaseModel):
    """Explanation for KR rule violation."""
    
    coop_rule: str = Field(
        ...,
        description="State the Coop Bank rule statement in plain language"
    )
    execution_impact: str = Field(
        ...,
        description="Explain why it harms measurability/accountability"
    )
    book_reasoning: List[KRBookReasoning] = Field(
        default_factory=list,
        description="Optional book reasoning"
    )


class KRResult(BaseModel):
    """Validation result for a single key result.
    
    Rules enforced (Coop Bank):
    
    Hard Fail Gates:
    - KR-1 Measurable & time-bound: not measurable → FAIL, time unclear → NEEDS FIX
    - KR-2 Outcome vs effort: task-like or completable without measurable change → FAIL
    
    C.L.E.A.R Quality Checks:
    - Concrete: ambiguous → FAIL
    - Leading & Lagging: no outcome KR in set → FAIL (set-level)
    - Evaluated (0.0–1.0): cannot be continuously scored → NEEDS FIX
    - Ambitious yet achievable: trivial or impossible → NEEDS FIX
    - Real-time trackable: retrospective only → NEEDS FIX
    """
    
    kr_id: str = Field(
        ...,
        description="Reference to key result ID from parser output",
        pattern=r"^KR\d+$"
    )
    verdict: Literal["PASS", "NEEDS FIX", "FAIL"] = Field(
        ...,
        description="Validation verdict for this key result"
    )
    failed_rules: List[KRFailedRule] = Field(
        default_factory=list,
        description="Rules that caused FAIL verdict"
    )
    fixable_issues: List[KRFixableIssue] = Field(
        default_factory=list,
        description="Issues requiring fixes"
    )
    why_this_matters: List[KRWhyThisMatters] = Field(
        default_factory=list,
        description="Explanations for rule violations"
    )


class KRSetIssue(BaseModel):
    """Issue at the KR set level (per objective)."""
    
    check_id: str = Field(
        ...,
        description="Check ID: R-4, KR_COUNT, LEADING_LAGGING, KPI_ONLY, CASCADE"
    )
    decision: Literal["NEEDS FIX", "FAIL"] = Field(
        ...,
        description="Whether this issue causes NEEDS FIX or FAIL"
    )
    reason: str = Field(
        ...,
        description="Short and specific reason"
    )


class KRSetResult(BaseModel):
    """Validation result for a KR set per objective.
    
    Set-level checks:
    - KR count 2-5 per objective → NEEDS FIX if violated
    - KPI-only set flagged → NEEDS FIX  
    - Cascading / slicing upper-level metrics → FAIL
    - No outcome KR in set → FAIL
    """
    
    objective_id: str = Field(
        ...,
        description="Reference to objective ID",
        pattern=r"^O\d+$"
    )
    okr_level: Literal["Strategic", "Tactical", "Operational"] = Field(
        ...,
        description="OKR level from classifier"
    )
    verdict: Literal["PASS", "NEEDS FIX", "FAIL"] = Field(
        ...,
        description="Set-level verdict"
    )
    issues: List[KRSetIssue] = Field(
        default_factory=list,
        description="Set-level issues found"
    )


class KRValidatorOutput(BaseModel):
    """Complete output from Key Result Validator subagent (Subagent 4).
    
    This subagent validates ONLY Key Results (not Objectives).
    It does NOT produce the final overall verdict.
    """
    
    kr_results: List[KRResult] = Field(
        default_factory=list,
        description="Individual KR validation results"
    )
    kr_set_results: List[KRSetResult] = Field(
        default_factory=list,
        description="KR set validation results per objective"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "kr_results": [
                    {
                        "kr_id": "KR1",
                        "verdict": "PASS",
                        "failed_rules": [],
                        "fixable_issues": [],
                        "why_this_matters": []
                    },
                    {
                        "kr_id": "KR2",
                        "verdict": "FAIL",
                        "failed_rules": [
                            {
                                "rule_id": "KR-2",
                                "reason": "'Conduct training sessions' is a task, not a measurable outcome"
                            }
                        ],
                        "fixable_issues": [],
                        "why_this_matters": [
                            {
                                "coop_rule": "KRs must measure change, not track completion of activities",
                                "execution_impact": "Task-based KRs can be completed without achieving the intended outcome",
                                "book_reasoning": [
                                    {
                                        "source": "Doerr",
                                        "use": "Conceptually supports outcome-based measurement",
                                        "note": "Key results should measure the impact, not the effort."
                                    }
                                ]
                            }
                        ]
                    }
                ],
                "kr_set_results": [
                    {
                        "objective_id": "O1",
                        "okr_level": "Strategic",
                        "verdict": "NEEDS FIX",
                        "issues": [
                            {
                                "check_id": "KR_COUNT",
                                "decision": "NEEDS FIX",
                                "reason": "Only 2 KRs provided; recommended range is 3-5 KRs per objective"
                            }
                        ]
                    }
                ]
            }
        }

