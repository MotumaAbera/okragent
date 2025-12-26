"""Pydantic models for Parser & Normalizer subagent (Subagent 1)."""

from pydantic import BaseModel, Field
from typing import List, Optional


class SignalFlags(BaseModel):
    """Signals detected in normalized text for downstream validation."""
    
    contains_number: bool = Field(
        default=False, 
        description="True if text contains any numeric value"
    )
    contains_percent: bool = Field(
        default=False, 
        description="True if text contains percentage (e.g., 50%, 25 percent)"
    )
    contains_currency: bool = Field(
        default=False, 
        description="True if text contains currency reference"
    )
    currency_token: Optional[str] = Field(
        default=None, 
        description="Currency symbol/code if detected (e.g., ETB, USD, $)"
    )
    contains_ratio_or_score: bool = Field(
        default=False, 
        description="True if text contains ratio (e.g., 3:1) or score reference"
    )
    contains_time_expression: bool = Field(
        default=False, 
        description="True if text contains time/deadline reference"
    )
    time_snippet: Optional[str] = Field(
        default=None, 
        description="Extracted time expression (e.g., 'by Q4', 'end of year')"
    )
    starts_with_activity_verb: bool = Field(
        default=False, 
        description="True if text starts with activity verb (launch, implement, train, etc.)"
    )
    activity_verb: Optional[str] = Field(
        default=None, 
        description="The detected activity verb if any"
    )
    starts_with_bau_verb: bool = Field(
        default=False, 
        description="True if text starts with BAU verb (maintain, continue, sustain, etc.)"
    )
    bau_verb: Optional[str] = Field(
        default=None, 
        description="The detected BAU verb if any"
    )


class ParsedObjective(BaseModel):
    """A parsed and normalized objective from user input."""
    
    id: str = Field(
        ..., 
        description="Objective ID (e.g., O1, O2)",
        pattern=r"^O\d+$"
    )
    raw: str = Field(
        ..., 
        description="Original text exactly as provided by user"
    )
    normalized: str = Field(
        ..., 
        description="Normalized text: lowercased, punctuation removed except %, currency, time units"
    )
    signals: SignalFlags = Field(
        default_factory=SignalFlags,
        description="Detected signals for downstream validation"
    )


class ParsedKeyResult(BaseModel):
    """A parsed and normalized key result from user input."""
    
    id: str = Field(
        ..., 
        description="Key Result ID (e.g., KR1, KR2)",
        pattern=r"^KR\d+$"
    )
    raw: str = Field(
        ..., 
        description="Original text exactly as provided by user"
    )
    normalized: str = Field(
        ..., 
        description="Normalized text: lowercased, punctuation removed except %, currency, time units"
    )
    signals: SignalFlags = Field(
        default_factory=SignalFlags,
        description="Detected signals for downstream validation"
    )
    # Note: KRs don't have bau_verb in their signals per spec


class ParserOutput(BaseModel):
    """Complete output from Parser & Normalizer subagent (Subagent 1).
    
    This is the entry point for the validation pipeline. It structures
    unstructured OKR text into machine-usable format WITHOUT making
    any validation judgments.
    """
    
    objectives: List[ParsedObjective] = Field(
        default_factory=list,
        description="List of extracted and normalized objectives"
    )
    key_results: List[ParsedKeyResult] = Field(
        default_factory=list,
        description="List of extracted and normalized key results"
    )
    notes: List[str] = Field(
        default_factory=list,
        description="Parsing ambiguity notes (no validation judgments)"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "objectives": [
                    {
                        "id": "O1",
                        "raw": "Become the most trusted digital bank in Ethiopia",
                        "normalized": "become the most trusted digital bank in ethiopia",
                        "signals": {
                            "contains_number": False,
                            "contains_percent": False,
                            "contains_currency": False,
                            "currency_token": None,
                            "contains_ratio_or_score": False,
                            "contains_time_expression": False,
                            "time_snippet": None,
                            "starts_with_activity_verb": False,
                            "activity_verb": None,
                            "starts_with_bau_verb": False,
                            "bau_verb": None
                        }
                    }
                ],
                "key_results": [
                    {
                        "id": "KR1",
                        "raw": "Increase NPS from 45 to 70 by Q4",
                        "normalized": "increase nps from 45 to 70 by Q4",
                        "signals": {
                            "contains_number": True,
                            "contains_percent": False,
                            "contains_currency": False,
                            "currency_token": None,
                            "contains_ratio_or_score": False,
                            "contains_time_expression": True,
                            "time_snippet": "by Q4",
                            "starts_with_activity_verb": False,
                            "activity_verb": None,
                            "starts_with_bau_verb": False,
                            "bau_verb": None
                        }
                    }
                ],
                "notes": []
            }
        }

