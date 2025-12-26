"""Relationship Validator subagent (Subagent 5).

Enforces strict relationship rules between objectives and key results
including separation, proof rule, change vs work, and ownership match.
"""

from typing import Dict, Any
from app.agents.base_agent import BaseSubagent
from app.models.relationship_models import RelationshipValidatorOutput
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.relationship_validator_prompt import RELATIONSHIP_VALIDATOR_PROMPT


class RelationshipValidatorAgent(BaseSubagent[RelationshipValidatorOutput]):
    """Subagent 5: Objective ↔ Key Results Relationship Validator.
    
    Purpose: Enforce the strict relationship rules between objectives
    and their key results.
    
    Relationship Rules Enforced:
    
    R-1 Separation:
    - Objective has metrics → FAIL
    - KR lacks metric → FAIL
    
    R-2 Proof Rule:
    - At least 80% of KRs must clearly support objective meaning
    - If majority misaligned → FAIL
    
    R-3 Change vs Work:
    - Any task-like KR present → FAIL
    - No outcome KR → FAIL
    
    R-4 Ownership Match:
    - External-only dependency → FAIL
    
    This agent:
    - Does NOT revalidate individual Objective/KR rules already decided
    - Focuses ONLY on relationship/system checks
    - Does NOT rewrite OKRs
    """
    
    def __init__(self):
        # Relationship validation is focused, ~1000 tokens
        super().__init__(RelationshipValidatorOutput, max_tokens=1000)
    
    @property
    def system_prompt(self) -> str:
        """Complete system prompt including global and developer prompts."""
        return GLOBAL_SYSTEM_PROMPT + "\n\n" + RELATIONSHIP_VALIDATOR_PROMPT
    
    @property
    def human_prompt_template(self) -> str:
        """Human prompt template for validating relationships."""
        return """Validate the relationship between each objective and its key results.

Apply these relationship rules:
1. R-1 Separation: Objectives qualitative, KRs quantitative
2. R-2 Proof Rule: At least 80% of KRs must prove the objective
3. R-3 Change vs Work: No task-like KRs, must have outcome KRs
4. R-4 Ownership: No external-only dependencies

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

KR VALIDATOR OUTPUT:
{kr_validator_output}
---

{format_instructions}

Remember:
- Do NOT revalidate individual Objective/KR rules already decided
- Focus ONLY on relationship/system checks
- Do NOT rewrite OKRs, only provide fix guidance
"""
    
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Prepare input for the relationship validator.
        
        Args:
            context: Must contain outputs from all previous subagents
            
        Returns:
            Dictionary with outputs from previous subagents
        """
        parser_output = context.get("parser_output")
        classifier_output = context.get("classifier_output")
        objective_validator_output = context.get("objective_validator_output")
        kr_validator_output = context.get("kr_validator_output")
        return {
            "parser_output": parser_output.model_dump_json(indent=2) if parser_output else "{}",
            "classifier_output": classifier_output.model_dump_json(indent=2) if classifier_output else "{}",
            "objective_validator_output": objective_validator_output.model_dump_json(indent=2) if objective_validator_output else "{}",
            "kr_validator_output": kr_validator_output.model_dump_json(indent=2) if kr_validator_output else "{}"
        }

