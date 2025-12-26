"""Main orchestrator for OKR build and validation."""
import re
from typing import Dict, Any, List
from app.services.qdrant_service import fetch_ssot
from app.services.openai_service import generate_draft_with_openai, validate_draft_with_openai
from app.core.rules import run_deterministic_rules, validate_manager_inputs
from app.services.postgres_service import run_query
from app.core.store import save_audit, save_validation, save_escalation, get_validation
from app.utils.logger import logger


def parse_draft_text(text: str) -> Dict[str, Any]:
    """Parse draft text into OKR structure."""
    if not text:
        return {"okrs": []}
    
    sections = [seg.strip() for seg in re.split(r'objective\s*\d*[:\-]', text, flags=re.IGNORECASE) if seg.strip()]
    
    if not sections:
        return {
            "okrs": [{
                "objective": text[:120],
                "keyResults": [text[:120]]
            }]
        }
    
    okrs = []
    for section in sections:
        lines = section.split('\n')
        headline = lines[0].strip() if lines else ""
        key_results = [
            line.replace('-', '').replace('*', '').strip()
            for line in lines[1:]
            if line.strip()
        ]
        
        okrs.append({
            "objective": headline,
            "keyResults": key_results if key_results else [headline]
        })
    
    return {"okrs": okrs}


def merge_validation(det_rules: Dict[str, Any], ai_rules: Dict[str, Any]) -> Dict[str, Any]:
    """Merge deterministic and AI validation results."""
    reasons = (det_rules.get("reasons") or []) + (ai_rules.get("reasons") or [])
    actions = (det_rules.get("actions") or []) + (ai_rules.get("actions") or [])
    
    if det_rules.get("status") == "escalation" or ai_rules.get("status") == "escalation":
        return {
            "status": "escalation",
            "escalationCode": det_rules.get("escalationCode") or ai_rules.get("escalationCode") or "POLICY_REVIEW_REQUIRED",
            "reasons": reasons,
            "actions": actions
        }
    
    if det_rules.get("status") == "fail" or ai_rules.get("status") == "fail":
        return {"status": "fail", "reasons": reasons, "actions": actions}
    
    return {"status": "pass", "reasons": reasons, "actions": actions}


async def persist_audit(flow: str, context: Dict[str, Any], draft: Dict[str, Any], 
                        ssot: List[Dict[str, Any]], rules: Dict[str, Any], meta: Dict[str, Any] = None) -> Dict[str, Any]:
    """Persist audit log to database and memory."""
    audit = save_audit({
        "flow": flow,
        "context": context,
        "draft": draft,
        "ssot": ssot,
        "status": rules.get("status"),
        "reasons": rules.get("reasons", []),
        "escalationCode": rules.get("escalationCode"),
        "actions": rules.get("actions", []),
        "meta": meta or {}
    })
    
    # Try to persist to database
    db_result = await run_query(
        """INSERT INTO audit_logs(flow, status, context, payload)
           VALUES (%s, %s, %s::jsonb, %s::jsonb)""",
        (flow, rules.get("status"), str(context), str(audit))
    )
    
    if not db_result:
        logger.warn("[persistAudit] Database unavailable - audit saved in-memory only")
    
    return audit


def build_response(draft: Dict[str, Any], rules: Dict[str, Any], audit: Dict[str, Any], 
                  knowledge_refs: List[str] = None) -> Dict[str, Any]:
    """Build API response."""
    validation = save_validation({
        "auditId": audit.get("id"),
        "status": rules.get("status"),
        "reasons": rules.get("reasons", []),
        "escalationCode": rules.get("escalationCode"),
        "actions": rules.get("actions", []),
        "draft": draft.get("okrs", [])
    })
    
    return {
        "okrs": draft.get("okrs", []),
        "validationStatus": rules.get("status"),
        "insights": draft.get("insights", ""),
        "executionPlan": draft.get("executionPlan", []),
        "auditId": audit.get("id"),
        "validationId": validation.get("id"),
        "reasons": rules.get("reasons", []),
        "knowledgeReferences": knowledge_refs or [],
        "escalation": {
            "code": rules.get("escalationCode"),
            "actions": rules.get("actions", [])
        } if rules.get("status") == "escalation" else None
    }


async def handle_build(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Handle OKR build request."""
    context = payload.get("context", {})
    
    # Validate manager inputs
    manager_check = validate_manager_inputs(context)
    if manager_check.get("status") != "ok":
        raise ValueError(manager_check.get("message"))
    
    # Fetch SSOT
    ssot = await fetch_ssot(context)
    
    # Generate draft
    draft = await generate_draft_with_openai({
        "prompt": payload.get("prompt", ""),
        "context": context,
        "knowledgeBase": payload.get("knowledgeBase", []),
        "ssot": ssot
    })
    
    # Run deterministic rules
    rules = run_deterministic_rules(draft, ssot)
    
    # Persist audit
    audit = await persist_audit("BUILD", context, draft, ssot, rules, {
        "knowledgeBase": payload.get("knowledgeBase", [])
    })
    
    knowledge_refs = [doc.get("title") for doc in payload.get("knowledgeBase", [])]
    return build_response(draft, rules, audit, knowledge_refs)


async def handle_validate(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Handle OKR validation request."""
    # Validation requires knowledge base documents
    knowledge_base = payload.get("knowledgeBase", [])
    if not knowledge_base:
        raise ValueError("Validation requires at least one knowledge base document. Please upload strategy or policy documents.")
    
    context = payload.get("context", {})
    # Provide defaults for validation mode
    if context.get("mode") == "validate":
        context.setdefault("orgUnit", context.get("orgUnit") or "General")
        context.setdefault("role", context.get("role") or "Validator")
    
    # Fetch SSOT from Qdrant
    try:
        logger.info("[api:validate] Fetching SSOT from Qdrant...")
        ssot = await fetch_ssot(context)
        logger.info(f"[api:validate] SSOT fetched successfully, count: {len(ssot)}")
    except Exception as e:
        logger.error("[api:validate] Failed to fetch SSOT from Qdrant", exc_info=e)
        error_msg = str(e)
        if "Qdrant" in error_msg:
            raise Exception(error_msg)
        raise Exception("Cannot connect to Qdrant vector database. Please ensure Qdrant is running and QDRANT_URL is configured correctly.")
    
    if not ssot:
        raise Exception("Failed to retrieve SSOT documents from Qdrant. Please ensure Qdrant is running and contains knowledge documents.")
    
    # Parse draft text
    existing_draft = payload.get("existingDraftText") or payload.get("prompt", "")
    draft = parse_draft_text(existing_draft)
    
    # Run validation
    det_rules = run_deterministic_rules(draft, ssot)
    ai_rules = await validate_draft_with_openai({
        "draft": draft,
        "context": context,
        "ssot": ssot,
        "knowledgeBase": knowledge_base
    })
    rules = merge_validation(det_rules, ai_rules)
    
    try:
        audit = await persist_audit("VALIDATE", context, draft, ssot, rules, {
            "aiRules": ai_rules,
            "detRules": det_rules
        })
        knowledge_refs = [doc.get("title") for doc in knowledge_base]
        return build_response(draft, rules, audit, knowledge_refs)
    except Exception as audit_error:
        logger.error("[api:validate] Failed to persist audit log", exc_info=audit_error)
        knowledge_refs = [doc.get("title") for doc in knowledge_base]
        return build_response(draft, rules, {"id": "in-memory-only", "flow": "VALIDATE"}, knowledge_refs)


async def handle_submit(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Handle OKR submission."""
    validation_id = payload.get("validationId")
    if not validation_id:
        raise ValueError("validationId is required")
    
    validation = get_validation(validation_id)
    if not validation:
        return {"status": "error", "message": "Validation record not found."}
    
    if validation.get("status") != "pass":
        return {
            "status": "blocked",
            "reasons": validation.get("reasons", ["Latest validation is not PASS."])
        }
    
    await run_query(
        """INSERT INTO submissions(validation_id, submitted_by, status)
           VALUES (%s, %s, 'accepted')""",
        (validation_id, payload.get("submittedBy", "unknown"))
    )
    
    return {"status": "accepted", "validationId": validation_id}


async def handle_escalate(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Handle escalation request."""
    validation_id = payload.get("validationId")
    reason = payload.get("reason", "")
    
    if not validation_id:
        raise ValueError("validationId is required")
    if not reason or len(reason) < 4:
        raise ValueError("reason must be at least 4 characters")
    
    validation = get_validation(validation_id)
    if not validation:
        return {"status": "error", "message": "Validation record not found."}
    
    record = save_escalation({
        "validationId": validation_id,
        "reason": reason,
        "requestedBy": payload.get("requestedBy", "unknown")
    })
    
    await run_query(
        """INSERT INTO escalations(validation_id, reason, requested_by)
           VALUES (%s, %s, %s)""",
        (validation_id, reason, payload.get("requestedBy", "unknown"))
    )
    
    return {"status": "escalated", "caseId": record.get("id")}

