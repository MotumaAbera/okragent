"""SQLAlchemy ORM models for OKR validation system."""
import uuid
from datetime import datetime
from typing import Optional, List
from sqlalchemy import (
    String, Text, Integer, DateTime, ForeignKey, Index
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    """Base class for all models."""
    pass


class User(Base):
    """Anonymous user - identified by browser-generated UUID."""
    __tablename__ = "users"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    email: Mapped[Optional[str]] = mapped_column(
        String(255), 
        nullable=True,
        unique=True,
        index=True
    )  # Optional recovery email
    created_at: Mapped[datetime] = mapped_column(
        DateTime, 
        nullable=False, 
        default=datetime.utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, 
        nullable=False, 
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )
    
    # Relationships
    sessions: Mapped[List["OKRSession"]] = relationship(
        "OKRSession",
        back_populates="user",
        cascade="all, delete-orphan"
    )
    
    def __repr__(self) -> str:
        return f"<User(id={self.id}, email={self.email})>"


class OKRSession(Base):
    """OKR refinement session - groups related submissions and chat."""
    __tablename__ = "okr_sessions"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), 
        nullable=False, 
        default="active"
    )  # active, completed
    created_at: Mapped[datetime] = mapped_column(
        DateTime, 
        nullable=False, 
        default=datetime.utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, 
        nullable=False, 
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )
    
    # Relationships
    user: Mapped["User"] = relationship(
        "User",
        back_populates="sessions"
    )
    submissions: Mapped[List["OKRSubmission"]] = relationship(
        "OKRSubmission",
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="OKRSubmission.version"
    )
    messages: Mapped[List["ChatMessage"]] = relationship(
        "ChatMessage",
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="ChatMessage.created_at"
    )
    
    __table_args__ = (
        Index("idx_sessions_user", "user_id"),
    )
    
    def __repr__(self) -> str:
        return f"<OKRSession(id={self.id}, user_id={self.user_id}, title='{self.title[:30]}...', status={self.status})>"


class OKRSubmission(Base):
    """Individual OKR submission version within a session."""
    __tablename__ = "okr_submissions"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("okr_sessions.id", ondelete="CASCADE"),
        nullable=False
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    raw_input: Mapped[str] = mapped_column(Text, nullable=False)
    parsed_okr: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, 
        nullable=False, 
        default=datetime.utcnow
    )
    
    # Relationships
    session: Mapped["OKRSession"] = relationship(
        "OKRSession",
        back_populates="submissions"
    )
    report: Mapped[Optional["ValidationReport"]] = relationship(
        "ValidationReport",
        back_populates="submission",
        cascade="all, delete-orphan",
        uselist=False
    )
    
    __table_args__ = (
        Index("idx_submissions_session_version", "session_id", "version"),
    )
    
    def __repr__(self) -> str:
        return f"<OKRSubmission(id={self.id}, session_id={self.session_id}, version={self.version})>"


class ValidationReport(Base):
    """Validation report for an OKR submission."""
    __tablename__ = "validation_reports"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    submission_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("okr_submissions.id", ondelete="CASCADE"),
        nullable=False,
        unique=True
    )
    verdict: Mapped[str] = mapped_column(
        String(20), 
        nullable=False
    )  # PASSED, NEEDS FIX, FAILED
    report_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    parser_output: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    classifier_output: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    objective_validation: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    kr_validation: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    relationship_validation: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, 
        nullable=False, 
        default=datetime.utcnow
    )
    
    # Relationships
    submission: Mapped["OKRSubmission"] = relationship(
        "OKRSubmission",
        back_populates="report"
    )
    
    __table_args__ = (
        Index("idx_reports_submission", "submission_id"),
    )
    
    def __repr__(self) -> str:
        return f"<ValidationReport(id={self.id}, verdict={self.verdict})>"


class ChatMessage(Base):
    """Chat message in an OKR session."""
    __tablename__ = "chat_messages"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("okr_sessions.id", ondelete="CASCADE"),
        nullable=False
    )
    role: Mapped[str] = mapped_column(
        String(20), 
        nullable=False
    )  # user, assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    extra_data: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, 
        nullable=False, 
        default=datetime.utcnow
    )
    
    # Relationships
    session: Mapped["OKRSession"] = relationship(
        "OKRSession",
        back_populates="messages"
    )
    
    __table_args__ = (
        Index("idx_messages_session_created", "session_id", "created_at"),
    )
    
    def __repr__(self) -> str:
        return f"<ChatMessage(id={self.id}, role={self.role}, content='{self.content[:30]}...')>"

