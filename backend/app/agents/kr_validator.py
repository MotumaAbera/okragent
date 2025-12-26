"""Key Result Validator subagent (Subagent 4).

Validates each KR candidate and the KR set against Coop Bank KR rules
including hard fail gates, C.L.E.A.R quality checks, and set integrity.
"""

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.kr_models import KRValidatorOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.kr_validator_prompt import KR_VALIDATOR_PROMPT


class KRValidatorAgent(BaseSubagent[KRValidatorOutput]):
    """Subagent 4: Key Result Validator.
    
    Purpose: Validate each KR candidate and the KR set against 
    Coop Bank KR rules.
    
    Rules Enforced:
    
    Hard Fail Gates:
    - KR-1: Not measurable → FAIL, Time unclear → NEEDS FIX
    - KR-2: Task-like or no measurable change → FAIL
    
    C.L.E.A.R Quality Checks:
    - Concrete, Leading & Lagging, Evaluated, Ambitious, Real-time
    
    KR Set Integrity:
    - KR count 2-5 per objective
    - KPI-only set flagged
    - Cascading/slicing upper-level metrics → FAIL
    
    This agent:
    - Validates ONLY Key Results (not Objectives)
    - Does NOT produce final overall verdict
    - May reference books ONLY in why_this_matters for explanation
    """
    
    def __init__(self):
        # KR validation output with per-KR details, ~1500 tokens
        super().__init__(KRValidatorOutput, max_tokens=1500)
    
    @property
    def system_prompt(self) -> str:
        """Complete system prompt including global and developer prompts."""
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + KR_VALIDATOR_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        """Human prompt template for validating key results."""
        return """Validate each key result and the KR set against Coop Bank KR rules.

Apply these rules:
1. Hard fail gates (KR-1, KR-2) for each KR
2. C.L.E.A.R quality checks (Concrete, Leading/Lagging, Evaluated, Ambitious, Real-time)
3. KR set integrity checks (count, KPI-only, cascading)

---
PARSER OUTPUT:
{parser_output}
---

CLASSIFIER OUTPUT:
{classifier_output}
---

OBJECTIVE VALIDATOR OUTPUT:
{objective_validator_output}
---

{format_instructions}

Remember:
- Validate ONLY Key Results (not Objectives)
- Do NOT produce final overall verdict
- If KR verdict is FAIL, include at least one failed_rules entry
- Include kr_set_results for each objective with set-level checks
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Prepare input for the KR validator.
        
        Args:
            context: Must contain outputs from Subagents 1, 2, and 3
            
        Returns:
            Dictionary with outputs from previous subagents
        """
        parser_output = context.get("parser_output")
        classifier_output = context.get("classifier_output")
        objective_validator_output = context.get("objective_validator_output")
        return {
            "parser_output": parser_output.model_dump_json(indent=2) if parser_output else "{}",
            "classifier_output": classifier_output.model_dump_json(indent=2) if classifier_output else "{}",
            "objective_validator_output": objective_validator_output.model_dump_json(indent=2) if objective_validator_output else "{}"
        }

