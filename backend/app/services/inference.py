"""Metadata inference for documents and chunks."""
import re
import hashlib
from typing import Dict, List, Optional
from datetime import datetime
from app.services.normalize import extract_title_from_text


def infer_version(filename: str, text: str) -> str:
    """
    Infer version from filename or text.
    
    Patterns: v1, v2.0, mvp1, mvp2, version_1, etc.
    
    Returns:
        Version string or "unknown"
    """
    # Check filename first
    if filename:
        version_match = re.search(r'(?:v|version|mvp)[\s_-]?(\d+(?:\.\d+)?)', filename, re.IGNORECASE)
        if version_match:
            return f"v{version_match.group(1)}"
    
    # Check text (first 500 chars)
    if text:
        text_sample = text[:500]
        version_match = re.search(r'(?:version|v|mvp)[\s:_-]?(\d+(?:\.\d+)?)', text_sample, re.IGNORECASE)
        if version_match:
            return f"v{version_match.group(1)}"
    
    return "unknown"


def generate_doc_id(clean_text: str, source_uri: str, version: str) -> str:
    """
    Generate stable document ID from content + metadata.
    
    Args:
        clean_text: Normalized document text
        source_uri: Source URI/path
        version: Version string
        
    Returns:
        SHA256 hash (first 16 chars)
    """
    combined = f"{clean_text[:1000]}|{source_uri}|{version}"
    hash_obj = hashlib.sha256(combined.encode('utf-8'))
    return hash_obj.hexdigest()[:16]


def infer_framework(chunk_text: str) -> str:
    """
    Infer framework from chunk text.
    
    Returns:
        "CLEAR" | "SCALEIT" | "GUARDRAILS" | "GENERAL"
    """
    text_lower = chunk_text.lower()
    
    if "clear" in text_lower and any(word in text_lower for word in ["framework", "objectives", "kr"]):
        return "CLEAR"
    
    if "scaleit" in text_lower or "scale it" in text_lower:
        return "SCALEIT"
    
    if any(word in text_lower for word in ["guardrail", "forbidden", "must not", "banned"]):
        return "GUARDRAILS"
    
    return "GENERAL"


def infer_policy_scope(chunk_text: str, heading_context: Optional[str] = None) -> str:
    """
    Infer policy scope from chunk text and heading.
    
    Returns:
        "objective_rules" | "kr_rules" | "language_rules" | "reason_codes" | "templates" | "guardrails" | "general"
    """
    # Combine heading and text for analysis
    combined = f"{heading_context or ''} {chunk_text}".lower()
    
    if any(word in combined for word in ["objective rule", "objective validation", "objective criteria"]):
        return "objective_rules"
    
    if any(word in combined for word in ["kr rule", "key result rule", "kr validation", "key result criteria"]):
        return "kr_rules"
    
    if any(word in combined for word in ["forbidden", "banned", "prohibited", "language rule", "word list"]):
        return "language_rules"
    
    if any(word in combined for word in ["reason code", "error code", "validation code"]):
        return "reason_codes"
    
    if any(word in combined for word in ["template", "example", "sample"]):
        return "templates"
    
    if any(word in combined for word in ["guardrail", "constraint", "boundary"]):
        return "guardrails"
    
    return "general"


def extract_reason_codes(text: str) -> List[str]:
    """
    Extract reason codes from text.
    
    Pattern: [A-Z]{2,6}_[A-Z0-9_]+
    
    Examples: INVALID_KR, OBJ_TOO_VAGUE, KR_NO_METRIC
    
    Returns:
        List of unique reason codes found
    """
    pattern = r'\b[A-Z]{2,6}_[A-Z0-9_]+\b'
    codes = re.findall(pattern, text)
    return list(set(codes))  # Remove duplicates


def infer_pillar_id(chunk_text: str, heading_context: Optional[str] = None) -> Optional[str]:
    """
    Infer pillar ID from chunk text.
    
    Returns:
        Pillar identifier or None
    """
    combined = f"{heading_context or ''} {chunk_text}".lower()
    
    # Look for pillar patterns
    pillar_match = re.search(r'pillar[\s_-]?(\d+|[a-z]+)', combined)
    if pillar_match:
        return f"pillar_{pillar_match.group(1)}"
    
    # Look for specific pillar names
    if "financial" in combined and "pillar" in combined:
        return "pillar_financial"
    if "customer" in combined and "pillar" in combined:
        return "pillar_customer"
    if "operational" in combined and "pillar" in combined:
        return "pillar_operational"
    
    return None


def infer_doc_metadata(
    text: str,
    filename: str,
    source_system: str,
    doc_family: str,
    mode: str
) -> Dict[str, any]:
    """
    Infer document-level metadata.
    
    Args:
        text: Cleaned document text
        filename: Original filename
        source_system: User-provided source system
        doc_family: User-provided doc family
        mode: User-provided mode
        
    Returns:
        Document metadata dictionary
    """
    title = extract_title_from_text(text, filename)
    version = infer_version(filename, text)
    timestamp = datetime.now().isoformat()
    source_uri = f"{source_system}/{filename}/{timestamp}"
    doc_id = generate_doc_id(text, source_uri, version)
    
    return {
        "doc_id": doc_id,
        "title": title,
        "source_uri": source_uri,
        "source_system": source_system,
        "doc_family": doc_family,
        "mode": mode,
        "language": "en",  # Default to English for now
        "version": version,
        "updated_at": timestamp
    }


def infer_chunk_metadata(
    chunk_text: str,
    heading_context: Optional[str] = None
) -> Dict[str, any]:
    """
    Infer chunk-level metadata.
    
    Args:
        chunk_text: Chunk text
        heading_context: Heading from markdown structure
        
    Returns:
        Chunk metadata dictionary
    """
    framework = infer_framework(chunk_text)
    policy_scope = infer_policy_scope(chunk_text, heading_context)
    reason_codes = extract_reason_codes(chunk_text)
    pillar_id = infer_pillar_id(chunk_text, heading_context)
    
    return {
        "framework": framework,
        "policy_scope": policy_scope,
        "reason_codes": reason_codes,
        "pillar_id": pillar_id,
        "heading_context": heading_context or ""
    }

