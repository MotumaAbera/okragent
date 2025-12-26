"""Parser & Normalizer subagent (Subagent 1).

Converts unstructured OKR text into clean, machine-usable structure.
Does NOT validate, score, or judge OKR quality.
"""

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.parser_models import ParserOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.parser_prompt import PARSER_DEVELOPER_PROMPT


class ParserNormalizerAgent(BaseSubagent[ParserOutput]):
    """Subagent 1: Parser & Normalizer.
    
    Purpose: Convert unstructured/semi-structured OKR text into a clean,
    machine-usable structure for downstream agents.
    
    This agent:
    - Extracts objectives and key results
    - Normalizes text (lowercase, remove punctuation except %, currency, time)
    - Detects signals (numbers, percentages, time expressions, verb types)
    - Does NOT make any validation judgments
    """
    
    def __init__(self):
        # Parser output is structured JSON, ~1500 tokens is sufficient
        super().__init__(ParserOutput, max_tokens=1500)
    
    @property
    def system_prompt(self) -> str:
        """Complete system prompt including global and developer prompts."""
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + PARSER_DEVELOPER_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        """Human prompt template for parsing OKR text."""
        return """Parse and normalize the following OKR text. Extract all objectives and key results, normalize the text, and detect signals for downstream validation.

---
OKR TEXT TO PARSE:
{okr_text}
---

{format_instructions}

Remember:
- Do NOT validate, score, or judge quality
- Do NOT output PASS/NEEDS FIX/FAIL
- Do NOT rewrite content
- Only extract, normalize, and detect signals
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Prepare input for the parser.
        
        Args:
            context: Must contain 'raw_input' with the OKR text
            
        Returns:
            Dictionary with okr_text for the prompt template
        """
        return {
            "okr_text": context.get("raw_input", "")
        }

