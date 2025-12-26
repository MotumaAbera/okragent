"""OKR Level Classifier subagent (Subagent 2).

Infers OKR Level (Strategic/Tactical/Operational) using Coop Bank's 
classification questions and logic.
"""

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.classifier_models import ClassifierOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.classifier_prompt import CLASSIFIER_DEVELOPER_PROMPT


class LevelClassifierAgent(BaseSubagent[ClassifierOutput]):
    """Subagent 2: OKR Level Classifier.
    
    Purpose: Infer OKR Level for each objective using Coop Bank's 
    classification questions and logic.
    
    Classification Logic:
    - Bank-wide direction, long-lived → Strategic
    - Functional / district execution → Tactical
    - Branch / frontline execution, customer delivery locally → Operational
    
    This agent:
    - Answers mandatory classification questions for each objective
    - Does NOT validate objectives or KRs
    - Does NOT use book reasoning as authority
    """
    
    def __init__(self):
        # Classifier output is small JSON, ~500 tokens is sufficient
        super().__init__(ClassifierOutput, max_tokens=500)
    
    @property
    def system_prompt(self) -> str:
        """Complete system prompt including global and developer prompts."""
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + CLASSIFIER_DEVELOPER_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        """Human prompt template for classifying OKR level."""
        return """Classify the OKR level for each objective based on the parsed data below.

For each objective, answer these mandatory questions:
1. Does this Objective shape bank-wide direction?
2. Does success require multiple departments/districts (cross-unit dependency)?
3. Is the outcome customer-visible locally?
4. Can one team fully control success?

---
PARSER OUTPUT:
{parser_output}
---

{format_instructions}

Remember:
- Do NOT validate objectives or KRs (no PASS/FAIL/NEEDS FIX)
- Do NOT use book reasoning as authority
- Only classify based on Coop Bank's classification logic
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Prepare input for the classifier.
        
        Args:
            context: Must contain 'parser_output' from Subagent 1
            
        Returns:
            Dictionary with parser_output JSON for the prompt template
        """
        parser_output = context.get("parser_output")
        return {
            "parser_output": parser_output.model_dump_json(indent=2) if parser_output else "{}"
        }

