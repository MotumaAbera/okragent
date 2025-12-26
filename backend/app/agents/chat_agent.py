"""Chat agent for OKR refinement conversations."""
from typing import Dict, Any, List, Optional
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage

from app.config import config
from app.utils.logger import logger
from app.agents.prompts.chat_prompt import CHAT_SYSTEM_PROMPT, CHAT_USER_TEMPLATE


class ChatAgent:
    """Agent for conversational OKR refinement."""
    
    def __init__(self):
        self.model = ChatOpenAI(
            openai_api_key=config.openai_api_key,
            model=config.model,
            temperature=0.7,  # More conversational
            max_tokens=1000
        )
    
    async def generate_response(
        self,
        user_message: str,
        current_okr: str,
        current_verdict: str,
        report_summary: str,
        version: int,
        versions_summary: str,
        conversation_history: List[Dict[str, str]]
    ) -> str:
        """Generate a chat response based on context."""
        
        # Format conversation history
        history_text = self._format_conversation_history(conversation_history)
        
        # Build messages
        messages = [
            SystemMessage(content=CHAT_SYSTEM_PROMPT),
            HumanMessage(content=CHAT_USER_TEMPLATE.format(
                version=version,
                current_okr=current_okr,
                verdict=current_verdict,
                report_summary=self._truncate_report(report_summary),
                versions_summary=versions_summary or "This is the first version.",
                conversation_history=history_text or "No previous messages.",
                user_message=user_message
            ))
        ]
        
        try:
            logger.info("[ChatAgent] Generating response...")
            response = await self.model.ainvoke(messages)
            logger.info("[ChatAgent] Response generated successfully")
            return response.content
        except Exception as e:
            logger.error(f"[ChatAgent] Error generating response: {e}")
            raise
    
    def _format_conversation_history(
        self, 
        history: List[Dict[str, str]], 
        max_messages: int = 10
    ) -> str:
        """Format conversation history for the prompt."""
        if not history:
            return ""
        
        # Take last N messages
        recent = history[-max_messages:]
        
        formatted = []
        for msg in recent:
            role = "User" if msg["role"] == "user" else "Assistant"
            content = msg["content"][:500]  # Truncate long messages
            if len(msg["content"]) > 500:
                content += "..."
            formatted.append(f"**{role}:** {content}")
        
        return "\n\n".join(formatted)
    
    def _truncate_report(self, report: str, max_length: int = 2000) -> str:
        """Truncate report to fit in context window."""
        if len(report) <= max_length:
            return report
        return report[:max_length] + "\n\n... [Report truncated for brevity]"
    
    async def generate_initial_message(
        self,
        current_okr: str,
        verdict: str,
        report_summary: str
    ) -> str:
        """Generate an initial helpful message after validation."""
        
        prompt = f"""Based on this OKR validation result, generate a brief, friendly initial message to the user.

**Verdict:** {verdict}

**OKR:**
{current_okr[:500]}

**Key Points from Report:**
{report_summary[:1000]}

Guidelines:
- If PASSED: Congratulate them and offer to help with any questions
- If NEEDS FIX: Highlight 1-2 main issues and offer specific help
- If FAILED: Be encouraging, explain the main issues briefly, and offer to help fix them
- Keep it under 150 words
- Be conversational and supportive"""

        messages = [
            SystemMessage(content="You are a helpful OKR coach. Generate a brief, friendly message."),
            HumanMessage(content=prompt)
        ]
        
        try:
            response = await self.model.ainvoke(messages)
            return response.content
        except Exception as e:
            logger.error(f"[ChatAgent] Error generating initial message: {e}")
            # Fallback message
            if verdict == "PASSED":
                return "Great job! Your OKR passed validation. Feel free to ask if you have any questions about improving it further."
            elif verdict == "NEEDS FIX":
                return "Your OKR needs a few adjustments. Check the report above for details, and I'm here to help you make the improvements!"
            else:
                return "Your OKR needs some work, but don't worry - I'm here to help! Let me know which parts you'd like to improve first."


# Singleton instance
chat_agent = ChatAgent()

