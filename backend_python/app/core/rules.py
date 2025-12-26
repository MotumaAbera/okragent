"""Deterministic validation rules for OKRs."""
from typing import Dict, Any, List

BANNED_PHRASES = ['policy breach', 'high risk']


def validate_manager_inputs(context: Dict[str, Any]) -> Dict[str, Any]:
    """Validate manager inputs."""
    filled = [kr.strip() for kr in (context.get("managerKrs") or []) if kr.strip()]
    if not filled:
        return {
            "status": "error",
            "message": "Please paste at least one manager/leader OKR before generating yours."
        }
    return {"status": "ok", "managerKrs": filled}


def run_deterministic_rules(draft: Dict[str, Any], ssot: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Run deterministic validation rules on OKR draft."""
    issues = []
    escalation_actions = []
    
    okrs = draft.get("okrs", [])
    if not okrs:
        issues.append("No objectives generated.")
    
    for idx, okr in enumerate(okrs):
        objective = okr.get("objective", "")
        if not objective or len(objective) < 12:
            issues.append(f"Objective {idx + 1} is too generic.")
        
        key_results = okr.get("keyResults", [])
        if not key_results or len(key_results) < 3:
            issues.append(f"Objective {idx + 1} needs at least 3 key results.")
        
        for kr_idx, kr in enumerate(key_results):
            if not any(c.isdigit() for c in kr):
                issues.append(f"Objective {idx + 1} KR {kr_idx + 1} lacks quantitative targets.")
            
            kr_lower = kr.lower()
            for phrase in BANNED_PHRASES:
                if phrase in kr_lower:
                    escalation_actions.append(
                        f"Remove banned phrase \"{phrase}\" from Objective {idx + 1} KR {kr_idx + 1}."
                    )
    
    if not ssot:
        issues.append("Unable to retrieve SSOT context.")
    
    if escalation_actions:
        return {
            "status": "escalation",
            "escalationCode": "POLICY_REVIEW_REQUIRED",
            "actions": escalation_actions
        }
    
    if issues:
        return {
            "status": "fail",
            "reasons": issues
        }
    
    return {"status": "pass", "reasons": []}

