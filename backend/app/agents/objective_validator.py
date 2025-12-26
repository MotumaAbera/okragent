"""Objective Validator subagent (Subagent 3).

Validates each Objective against Coop Bank Objective rules including
hard fail gates, S.C.A.L.E.I.T quality checks, and anti-patterns.
"""

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.objective_models import ObjectiveValidatorOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.objective_validator_prompt import OBJECTIVE_VALIDATOR_PROMPT


class ObjectiveValidatorAgent(BaseSubagent[ObjectiveValidatorOutput]):
    """Subagent 3: Objective Validator.
    
    Purpose: Validate each Objective against Coop Bank Objective rules.
    
    Rules Enforced:
    
    Hard Fail Gates:
    - O-1: Objective contains metrics → FAIL
    - O-2: Task-like objective → FAIL
    - O-3: Pure BAU → FAIL, Partial BAU → NEEDS FIX
    
    S.C.A.L.E.I.T Quality Checks:
    - Strategic alignment, Concrete, Ambitious, Leadable, 
      Evaluable, Inspirational, Team-controllable
    
    Anti-Patterns:
    - Action list disguised, Umbrella catch-all, Moonshot in one cycle,
      Vanity objective, Jargon-heavy
    
    This agent:
    - Validates ONLY objectives (not KRs)
    - Does NOT produce overall final verdict
    - May reference books ONLY in why_this_matters for explanation
    """
    
    def __init__(self):
        # Objective validation output with details, ~1500 tokens
        super().__init__(ObjectiveValidatorOutput, max_tokens=1500)
    
    @property
    def system_prompt(self) -> str:
        """Complete system prompt including global and developer prompts."""
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + OBJECTIVE_VALIDATOR_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        """Human prompt template for validating objectives."""
        return """Validate each objective against Coop Bank Objective rules.

Apply these rules in order:
1. Hard fail gates (O-1, O-2, O-3)
2. S.C.A.L.E.I.T quality checks (S, C, A, L, E, I, T)
3. Anti-pattern detection

---
PARSER OUTPUT:
{parser_output}
---

CLASSIFIER OUTPUT:
{classifier_output}
---

{format_instructions}

Remember:
- Validate ONLY objectives (not KRs)
- Do NOT produce overall final verdict
- Do NOT override FAIL with NEEDS FIX
- If verdict is FAIL, include at least one failed_rules entry
- If verdict is NEEDS FIX, include at least one fixable_issues entry
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Prepare input for the objective validator.
        
        Args:
            context: Must contain 'parser_output' and 'classifier_output'
            
        Returns:
            Dictionary with outputs from previous subagents
        """
        parser_output = context.get("parser_output")
        classifier_output = context.get("classifier_output")
        return {
            "parser_output": parser_output.model_dump_json(indent=2) if parser_output else "{}",
            "classifier_output": classifier_output.model_dump_json(indent=2) if classifier_output else "{}"
        }

