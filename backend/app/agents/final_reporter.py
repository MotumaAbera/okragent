"""Final Verdict Aggregator & Reporter subagent (Subagent 6).

Computes overall verdict and produces human-facing validation report
with guided rewrites.
"""

from typing import Dict, Any
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from app.config import config
from app.utils.logger import logger
from app.agents.prompts.system_prompt import GLOBAL_SYSTEM_PROMPT
from app.agents.prompts.reporter_prompt import FINAL_REPORTER_PROMPT


class FinalReporterAgent:
    """Subagent 6: Final Verdict Aggregator & Reporter.
    
    Purpose: Compute the overall verdict per Objective and produce
    the human-facing report with guided rewrites.
    
    This agent produces HUMAN-READABLE OUTPUT, not JSON.
    
    Report Sections:
    1. Inferred OKR Level
    2. Final Verdict
    3. Failed Rules
    4. Fixable Issues
    5. Why This Matters
    6. Guided Rewrite
    
    Verdict Logic:
    - Any FAIL → FAILED
    - Else if any NEEDS FIX → NEEDS FIX
    - Else → PASSED
    
    This agent:
    - Does NOT re-run validations
    - Does NOT invent rules
    - Does NOT change subagent verdicts
    """
    
    def __init__(self):
        self.model = self._get_model()
        self._prompt = None
    
    def _get_model(self) -> ChatOpenAI:
        """Get configured ChatOpenAI model."""
        return ChatOpenAI(
            openai_api_key=config.openai_api_key,
            model=config.model,
            temperature=0.2,  # Slightly higher for natural language
            max_tokens=2000  # Concise report with guided rewrites
        )
    
    @property
    def prompt(self) -> ChatPromptTemplate:
        """Get the prompt template."""
        if self._prompt is None:
            self._prompt = ChatPromptTemplate.from_messages([
                ("system", GLOBAL_SYSTEM_PROMPT + "\n\n" + FINAL_REPORTER_PROMPT),
                ("human", self._human_prompt_template)
            ])
        return self._prompt
    
    @property
    def _human_prompt_template(self) -> str:
        """Human prompt template for generating the report."""
        return """Generate a concise validation report based on the outputs below.

PARSER: {parser_output}

CLASSIFIER: {classifier_output}

OBJECTIVE VALIDATOR: {objective_validator_output}

KR VALIDATOR: {kr_validator_output}

RELATIONSHIP VALIDATOR: {relationship_validator_output}

For each Objective, include these sections:
1. **OKR Level** - Strategic/Tactical/Operational
2. **Verdict** - PASSED/NEEDS FIX/FAILED
3. **Issues** - Failed rules and fixable issues (brief)
4. **Guided Rewrite** - Corrected O + KRs

Be concise. Use bullets. No JSON.
"""
    
    async def invoke(self, context: Dict[str, Any]) -> str:
        """Generate the final human-readable report.
        
        Args:
            context: Must contain outputs from all previous subagents
            
        Returns:
            Human-readable validation report as a string
        """
        chain = self.prompt | self.model
        
        parser_output = context.get("parser_output")
        classifier_output = context.get("classifier_output")
        objective_validator_output = context.get("objective_validator_output")
        kr_validator_output = context.get("kr_validator_output")
        relationship_validator_output = context.get("relationship_validator_output")
        
        try:
            logger.info("[FinalReporterAgent] Generating validation report...")
            result = await chain.ainvoke({
                "parser_output": parser_output.model_dump_json(indent=2) if parser_output else "{}",
                "classifier_output": classifier_output.model_dump_json(indent=2) if classifier_output else "{}",
                "objective_validator_output": objective_validator_output.model_dump_json(indent=2) if objective_validator_output else "{}",
                "kr_validator_output": kr_validator_output.model_dump_json(indent=2) if kr_validator_output else "{}",
                "relationship_validator_output": relationship_validator_output.model_dump_json(indent=2) if relationship_validator_output else "{}"
            })
            logger.info("[FinalReporterAgent] Successfully generated report")
            return result.content
        except Exception as e:
            logger.error("[FinalReporterAgent] Error generating report", exc_info=e)
            raise
    
    def __repr__(self) -> str:
        return "<FinalReporterAgent()>"

