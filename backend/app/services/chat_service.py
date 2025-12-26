"""Service for managing chat messages and AI responses."""
import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ChatMessage, OKRSession, OKRSubmission
from app.agents.chat_agent import chat_agent
from app.services.submission_service import submission_service
from app.utils.logger import logger


class ChatService:
    """Service for chat operations."""
    
    async def send_message(
        self,
        db: AsyncSession,
        session_id: uuid.UUID,
        user_message: str
    ) -> Dict[str, Any]:
        """Process a user message and generate AI response."""
        
        # Get session context
        latest_submission = await submission_service.get_latest_submission(db, session_id)
        if not latest_submission:
            raise ValueError("No OKR submission found for this session")
        
        # Get conversation history
        history = await self.get_messages(db, session_id, limit=10)
        history_dicts = [
            {"role": msg.role, "content": msg.content}
            for msg in history
        ]
        
        # Get versions summary (last 5)
        submissions = await submission_service.get_session_submissions(
            db, session_id, include_reports=True
        )
        versions_summary = self._format_versions_summary(submissions[:5])
        
        # Save user message
        user_msg = await self._save_message(
            db, session_id, "user", user_message
        )
        
        # Generate AI response
        try:
            response_content = await chat_agent.generate_response(
                user_message=user_message,
                current_okr=latest_submission.raw_input,
                current_verdict=latest_submission.report.verdict if latest_submission.report else "UNKNOWN",
                report_summary=latest_submission.report.report_markdown if latest_submission.report else "",
                version=latest_submission.version,
                versions_summary=versions_summary,
                conversation_history=history_dicts
            )
        except Exception as e:
            logger.error(f"Failed to generate chat response: {e}")
            response_content = "I apologize, but I encountered an error generating a response. Please try again."
        
        # Save AI response
        ai_msg = await self._save_message(
            db, session_id, "assistant", response_content
        )
        
        return {
            "user_message": {
                "id": str(user_msg.id),
                "role": user_msg.role,
                "content": user_msg.content,
                "created_at": user_msg.created_at.isoformat()
            },
            "assistant_message": {
                "id": str(ai_msg.id),
                "role": ai_msg.role,
                "content": ai_msg.content,
                "created_at": ai_msg.created_at.isoformat()
            }
        }
    
    async def get_messages(
        self,
        db: AsyncSession,
        session_id: uuid.UUID,
        limit: Optional[int] = None
    ) -> List[ChatMessage]:
        """Get chat messages for a session."""
        query = (
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at.asc())
        )
        
        if limit:
            # Get last N messages
            query = (
                select(ChatMessage)
                .where(ChatMessage.session_id == session_id)
                .order_by(ChatMessage.created_at.desc())
                .limit(limit)
            )
            result = await db.execute(query)
            messages = list(result.scalars().all())
            messages.reverse()  # Restore chronological order
            return messages
        
        result = await db.execute(query)
        return list(result.scalars().all())
    
    async def generate_initial_message(
        self,
        db: AsyncSession,
        session_id: uuid.UUID
    ) -> Optional[Dict[str, Any]]:
        """Generate an initial AI message after first validation."""
        
        # Check if there are already messages
        existing = await self.get_messages(db, session_id, limit=1)
        if existing:
            return None  # Already has messages
        
        # Get latest submission
        latest = await submission_service.get_latest_submission(db, session_id)
        if not latest or not latest.report:
            return None
        
        # Generate initial message
        try:
            content = await chat_agent.generate_initial_message(
                current_okr=latest.raw_input,
                verdict=latest.report.verdict,
                report_summary=latest.report.report_markdown
            )
        except Exception as e:
            logger.error(f"Failed to generate initial message: {e}")
            return None
        
        # Save the message
        msg = await self._save_message(db, session_id, "assistant", content)
        
        return {
            "id": str(msg.id),
            "role": msg.role,
            "content": msg.content,
            "created_at": msg.created_at.isoformat()
        }
    
    async def _save_message(
        self,
        db: AsyncSession,
        session_id: uuid.UUID,
        role: str,
        content: str,
        extra_data: Optional[Dict] = None
    ) -> ChatMessage:
        """Save a chat message to the database."""
        message = ChatMessage(
            id=uuid.uuid4(),
            session_id=session_id,
            role=role,
            content=content,
            extra_data=extra_data,
            created_at=datetime.utcnow()
        )
        db.add(message)
        await db.flush()
        return message
    
    def _format_versions_summary(
        self, 
        submissions: List[OKRSubmission]
    ) -> str:
        """Format a summary of recent versions."""
        if not submissions:
            return "This is the first version."
        
        summaries = []
        for sub in submissions:
            verdict = sub.report.verdict if sub.report else "N/A"
            # Get first line of OKR as summary
            first_line = sub.raw_input.split('\n')[0][:100]
            summaries.append(f"- v{sub.version}: {verdict} - {first_line}")
        
        return "\n".join(summaries)


# Singleton instance
chat_service = ChatService()

