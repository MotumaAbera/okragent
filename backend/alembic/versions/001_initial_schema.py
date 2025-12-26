"""Initial schema for OKR sessions, submissions, reports, and chat.

Revision ID: 001_initial
Revises: 
Create Date: 2024-12-26

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '001_initial'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create okr_sessions table
    op.create_table(
        'okr_sessions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='active'),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    
    # Create okr_submissions table
    op.create_table(
        'okr_submissions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('session_id', postgresql.UUID(as_uuid=True), 
                  sa.ForeignKey('okr_sessions.id', ondelete='CASCADE'), nullable=False),
        sa.Column('version', sa.Integer(), nullable=False),
        sa.Column('raw_input', sa.Text(), nullable=False),
        sa.Column('parsed_okr', postgresql.JSONB(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index('idx_submissions_session_version', 'okr_submissions', ['session_id', 'version'])
    
    # Create validation_reports table
    op.create_table(
        'validation_reports',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('submission_id', postgresql.UUID(as_uuid=True), 
                  sa.ForeignKey('okr_submissions.id', ondelete='CASCADE'), nullable=False, unique=True),
        sa.Column('verdict', sa.String(20), nullable=False),
        sa.Column('report_markdown', sa.Text(), nullable=False),
        sa.Column('parser_output', postgresql.JSONB(), nullable=True),
        sa.Column('classifier_output', postgresql.JSONB(), nullable=True),
        sa.Column('objective_validation', postgresql.JSONB(), nullable=True),
        sa.Column('kr_validation', postgresql.JSONB(), nullable=True),
        sa.Column('relationship_validation', postgresql.JSONB(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index('idx_reports_submission', 'validation_reports', ['submission_id'])
    
    # Create chat_messages table
    op.create_table(
        'chat_messages',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('session_id', postgresql.UUID(as_uuid=True), 
                  sa.ForeignKey('okr_sessions.id', ondelete='CASCADE'), nullable=False),
        sa.Column('role', sa.String(20), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('extra_data', postgresql.JSONB(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index('idx_messages_session_created', 'chat_messages', ['session_id', 'created_at'])


def downgrade() -> None:
    op.drop_table('chat_messages')
    op.drop_table('validation_reports')
    op.drop_table('okr_submissions')
    op.drop_table('okr_sessions')

