"""OpenAI/LangChain service for OKR generation and validation."""
from typing import Dict, Any, List
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import PydanticOutputParser
from pydantic import BaseModel, Field
from app.config import config
from app.utils.logger import logger


# Pydantic models for structured output
class OKRSchema(BaseModel):
    objective: str = Field(..., min_length=8)
    keyResults: List[str] = Field(..., min_items=3, max_items=6)
    owner: str = Field(None, optional=True)
    timeframe: str = Field(None, optional=True)


class BuildOutputSchema(BaseModel):
    okrs: List[OKRSchema] = Field(..., min_items=1)
    insights: str
    executionPlan: List[str] = Field(..., min_items=1, max_items=10)


class ValidationOutputSchema(BaseModel):
    status: str = Field(..., pattern="^(pass|fail|escalation)$")
    reasons: List[str] = Field(default_factory=list)
    actions: List[str] = Field(default_factory=list)
    escalationCode: str = Field(None, optional=True)
    suggestions: List[str] = Field(default_factory=list)


BUILD_SYSTEM_PROMPT = """You are an OKR drafting assistant for the Cooperative Bank of Oromia.
- Use manager directives (managerKrs), role, orgUnit, and mode to tailor outputs.
- Use SSOT and knowledgeBase excerpts as the primary authority; cite the titles in insights.
- Keep objectives <= 25 words and every key result measurable with numbers and timeframes.
- Stretch but realistic targets for the specified role.
- Treat each manager KR as the seed for an objective: rewrite managerKrs into clear objectives, then derive 3-5 measurable KRs per objective (minimum 3 KRs each).
Return ONLY valid JSON following the provided format instructions."""

VALIDATION_SYSTEM_PROMPT = """You are an OKR validator for the Cooperative Bank of Oromia.
Assess if the provided OKRs are specific, measurable, and aligned with manager directives and SSOT.
- Fail if objectives are vague or fewer than 2 KRs per objective.
- Fail if KRs lack quantitative targets.
- Escalate if any KR contains banned or risky language (policy breach, high risk) or conflicts with SSOT.
Summarize reasons and concrete actions. Return ONLY valid JSON per the format instructions."""

build_prompt = ChatPromptTemplate.from_messages([
    ("system", BUILD_SYSTEM_PROMPT),
    ("human", """Context:
- Role: {role}
- Org Unit: {orgUnit}
- Mode: {mode}
- Manager/Leader OKRs: {managerKrs}
- SSOT snippets: {ssot}
- Knowledge snippets: {knowledgeBase}

User request: {prompt}

Format instructions:
{formatInstructions}""")
])

validation_prompt = ChatPromptTemplate.from_messages([
    ("system", VALIDATION_SYSTEM_PROMPT),
    ("human", """Context:
- Role: {role}
- Org Unit: {orgUnit}
- Mode: {mode}
- Manager/Leader OKRs: {managerKrs}
- SSOT snippets: {ssot}
- Knowledge snippets: {knowledgeBase}

Draft OKRs:
{draft}

Format instructions:
{formatInstructions}""")
])


def get_model():
    """Get configured ChatOpenAI model."""
    return ChatOpenAI(
        openai_api_key=config.openai_api_key,
        model=config.model,
        temperature=config.temperature,
        max_tokens=config.max_tokens
    )


def summarize_snippets(snippets: List[Dict[str, Any]] = None) -> str:
    """Summarize knowledge base snippets."""
    if not snippets:
        return "None provided."
    return "\n".join(
        f"{idx + 1}. {doc.get('title', 'Document')}: {(doc.get('excerpt') or doc.get('content', ''))[:320]}"
        for idx, doc in enumerate(snippets[:6])
    )


async def generate_draft_with_openai(params: Dict[str, Any]) -> Dict[str, Any]:
    """Generate OKR draft using OpenAI."""
    if not config.openai_api_key:
        logger.error("OPENAI_API_KEY missing; cannot generate draft.")
        raise Exception("OPENAI_API_KEY missing; backend cannot generate OKRs.")
    
    parser = PydanticOutputParser(pydantic_object=BuildOutputSchema)
    chain = build_prompt | get_model() | parser
    
    try:
        result = await chain.ainvoke({
            "role": params["context"]["role"],
            "orgUnit": params["context"]["orgUnit"],
            "mode": params["context"]["mode"],
            "managerKrs": str(params["context"].get("managerKrs", [])),
            "ssot": summarize_snippets(params.get("ssot", [])),
            "knowledgeBase": summarize_snippets(params.get("knowledgeBase", [])),
            "prompt": params["prompt"],
            "formatInstructions": parser.get_format_instructions()
        })
        
        # Convert Pydantic model to dict
        return {
            "okrs": [okr.dict() for okr in result.okrs],
            "insights": result.insights,
            "executionPlan": result.executionPlan
        }
    except Exception as e:
        logger.error("OpenAI (LangChain build) error", exc_info=e)
        raise Exception("Unable to generate OKRs with OpenAI.")


async def validate_draft_with_openai(params: Dict[str, Any]) -> Dict[str, Any]:
    """Validate OKR draft using OpenAI."""
    if not config.openai_api_key:
        logger.error("OPENAI_API_KEY missing; cannot validate draft.")
        raise Exception("OPENAI_API_KEY missing; backend cannot validate OKRs.")
    
    parser = PydanticOutputParser(pydantic_object=ValidationOutputSchema)
    chain = validation_prompt | get_model() | parser
    
    try:
        draft = params.get("draft", {})
        okrs = draft.get("okrs", []) if isinstance(draft, dict) else []
        
        result = await chain.ainvoke({
            "role": params["context"]["role"],
            "orgUnit": params["context"]["orgUnit"],
            "mode": params["context"]["mode"],
            "managerKrs": str(params["context"].get("managerKrs", [])),
            "ssot": summarize_snippets(params.get("ssot", [])),
            "knowledgeBase": summarize_snippets(params.get("knowledgeBase", [])),
            "draft": str(okrs),
            "formatInstructions": parser.get_format_instructions()
        })
        
        return result.dict()
    except Exception as e:
        logger.error("OpenAI (LangChain validation) error", exc_info=e)
        return {"status": "fail", "reasons": ["AI validation failed."], "actions": []}

