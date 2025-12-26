"""OKR Validation Pipeline - Orchestrates the 6-subagent validation flow."""

from typing import Dict, Any, Optional
from app.agents.parser_normalizer import ParserNormalizerAgent
from app.agents.level_classifier import LevelClassifierAgent
from app.agents.objective_validator import ObjectiveValidatorAgent
from app.agents.kr_validator import KRValidatorAgent
from app.agents.relationship_validator import RelationshipValidatorAgent
from app.agents.final_reporter import FinalReporterAgent
from app.utils.logger import logger


class OKRValidationPipeline:
    """Orchestrates the 6-subagent OKR validation pipeline.
    
    Pipeline Flow:
    1. Parser & Normalizer → Structured OKR data
    2. OKR Level Classifier → Strategic/Tactical/Operational classification
    3. Objective Validator → Validate objectives against Coop Bank rules
    4. Key Result Validator → Validate KRs against Coop Bank rules
    5. Relationship Validator → Validate O↔KR relationships
    6. Final Verdict Reporter → Human-readable report with guided rewrites
    
    The pipeline accumulates context as it progresses, with each subagent
    having access to all previous outputs.
    """
    
    def __init__(self):
        """Initialize all subagents."""
        self.parser = ParserNormalizerAgent()
        self.classifier = LevelClassifierAgent()
        self.objective_validator = ObjectiveValidatorAgent()
        self.kr_validator = KRValidatorAgent()
        self.relationship_validator = RelationshipValidatorAgent()
        self.reporter = FinalReporterAgent()
        
        logger.info("[Pipeline] Initialized OKR Validation Pipeline with 6 subagents")
    
    async def run(self, raw_okr_text: str, include_intermediate: bool = False) -> Dict[str, Any]:
        """Run the complete validation pipeline.
        
        Args:
            raw_okr_text: The raw OKR text to validate
            include_intermediate: Whether to include intermediate subagent outputs
            
        Returns:
            Dictionary with status, verdict, report, and optionally intermediate outputs
        """
        context: Dict[str, Any] = {"raw_input": raw_okr_text}
        
        try:
            # ============================================================
            # Step 1: Parser & Normalizer
            # ============================================================
            logger.info("[Pipeline] Step 1/6: Parser & Normalizer")
            context["parser_output"] = await self.parser.invoke(context)
            
            # Validate we got objectives and KRs
            if not context["parser_output"].objectives:
                logger.warning("[Pipeline] No objectives extracted from input")
            if not context["parser_output"].key_results:
                logger.warning("[Pipeline] No key results extracted from input")
            
            # ============================================================
            # Step 2: OKR Level Classifier
            # ============================================================
            logger.info("[Pipeline] Step 2/6: OKR Level Classifier")
            context["classifier_output"] = await self.classifier.invoke(context)
            
            # ============================================================
            # Step 3: Objective Validator
            # ============================================================
            logger.info("[Pipeline] Step 3/6: Objective Validator")
            context["objective_validator_output"] = await self.objective_validator.invoke(context)
            
            # ============================================================
            # Step 4: Key Result Validator
            # ============================================================
            logger.info("[Pipeline] Step 4/6: Key Result Validator")
            context["kr_validator_output"] = await self.kr_validator.invoke(context)
            
            # ============================================================
            # Step 5: Relationship Validator
            # ============================================================
            logger.info("[Pipeline] Step 5/6: Relationship Validator")
            context["relationship_validator_output"] = await self.relationship_validator.invoke(context)
            
            # ============================================================
            # Step 6: Final Verdict & Report
            # ============================================================
            logger.info("[Pipeline] Step 6/6: Final Verdict & Report")
            context["final_report"] = await self.reporter.invoke(context)
            
            # ============================================================
            # Compute Aggregate Verdict
            # ============================================================
            aggregate_verdict = self._compute_aggregate_verdict(context)
            
            logger.info(f"[Pipeline] Completed with verdict: {aggregate_verdict}")
            
            # Build response
            response = {
                "status": "success",
                "verdict": aggregate_verdict,
                "report": context["final_report"],
            }
            
            # Include intermediate outputs if requested
            if include_intermediate:
                response["intermediate"] = {
                    "parser": context["parser_output"].model_dump() if context.get("parser_output") else None,
                    "classifier": context["classifier_output"].model_dump() if context.get("classifier_output") else None,
                    "objective_validator": context["objective_validator_output"].model_dump() if context.get("objective_validator_output") else None,
                    "kr_validator": context["kr_validator_output"].model_dump() if context.get("kr_validator_output") else None,
                    "relationship_validator": context["relationship_validator_output"].model_dump() if context.get("relationship_validator_output") else None,
                }
            
            return response
            
        except Exception as e:
            logger.error("[Pipeline] Error during validation", exc_info=e)
            return {
                "status": "error",
                "error": str(e),
                "stage": self._get_current_stage(context),
                "partial_context": self._serialize_partial_context(context) if include_intermediate else None
            }
    
    def _compute_aggregate_verdict(self, context: Dict[str, Any]) -> str:
        """Compute the aggregate verdict from all validators.
        
        Verdict Logic:
        - Any FAIL → FAILED
        - Else if any NEEDS FIX → NEEDS FIX
        - Else → PASSED
        
        Args:
            context: The complete pipeline context
            
        Returns:
            "PASSED", "NEEDS FIX", or "FAILED"
        """
        has_fail = False
        has_needs_fix = False
        
        # Check objective verdicts
        obj_results = context.get("objective_validator_output")
        if obj_results:
            for result in obj_results.objective_results:
                if result.verdict == "FAIL":
                    has_fail = True
                elif result.verdict == "NEEDS FIX":
                    has_needs_fix = True
        
        # Check individual KR verdicts
        kr_results = context.get("kr_validator_output")
        if kr_results:
            for result in kr_results.kr_results:
                if result.verdict == "FAIL":
                    has_fail = True
                elif result.verdict == "NEEDS FIX":
                    has_needs_fix = True
            
            # Check KR set verdicts
            for result in kr_results.kr_set_results:
                if result.verdict == "FAIL":
                    has_fail = True
                elif result.verdict == "NEEDS FIX":
                    has_needs_fix = True
        
        # Check relationship verdicts
        rel_results = context.get("relationship_validator_output")
        if rel_results:
            for result in rel_results.relationship_results:
                if result.verdict == "FAIL":
                    has_fail = True
                elif result.verdict == "NEEDS FIX":
                    has_needs_fix = True
        
        # Apply verdict logic
        if has_fail:
            return "FAILED"
        elif has_needs_fix:
            return "NEEDS FIX"
        else:
            return "PASSED"
    
    def _get_current_stage(self, context: Dict[str, Any]) -> str:
        """Get the current/failed stage of the pipeline."""
        if context.get("final_report") is not None:
            return "complete"
        if context.get("relationship_validator_output") is not None:
            return "reporter"
        if context.get("kr_validator_output") is not None:
            return "relationship_validator"
        if context.get("objective_validator_output") is not None:
            return "kr_validator"
        if context.get("classifier_output") is not None:
            return "objective_validator"
        if context.get("parser_output") is not None:
            return "classifier"
        return "parser"
    
    def _serialize_partial_context(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Serialize partial context for error response."""
        result = {}
        
        if context.get("parser_output"):
            result["parser"] = context["parser_output"].model_dump()
        if context.get("classifier_output"):
            result["classifier"] = context["classifier_output"].model_dump()
        if context.get("objective_validator_output"):
            result["objective_validator"] = context["objective_validator_output"].model_dump()
        if context.get("kr_validator_output"):
            result["kr_validator"] = context["kr_validator_output"].model_dump()
        if context.get("relationship_validator_output"):
            result["relationship_validator"] = context["relationship_validator_output"].model_dump()
            
        return result


# Singleton instance for the pipeline
_pipeline_instance: Optional[OKRValidationPipeline] = None


def get_pipeline() -> OKRValidationPipeline:
    """Get or create the singleton pipeline instance."""
    global _pipeline_instance
    if _pipeline_instance is None:
        _pipeline_instance = OKRValidationPipeline()
    return _pipeline_instance

