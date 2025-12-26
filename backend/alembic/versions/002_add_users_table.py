"""Add users table and user_id to sessions

Revision ID: 002_add_users
Revises: 001_initial_schema
Create Date: 2024-12-26
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


# revision identifiers, used by Alembic.
revision: str = '002_add_users'
down_revision: Union[str, None] = '001_initial'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create users table
    op.create_table(
        'users',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('email', sa.String(255), nullable=True, unique=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    
    # Create index on email for faster lookups
    op.create_index('idx_users_email', 'users', ['email'], unique=True)
    
    # Create a default "legacy" user for existing sessions
    op.execute("""
        INSERT INTO users (id, email, created_at, updated_at) 
        VALUES ('00000000-0000-0000-0000-000000000000', NULL, NOW(), NOW())
        ON CONFLICT (id) DO NOTHING
    """)
    
    # Add user_id column to okr_sessions (nullable first for migration)
    op.add_column('okr_sessions', 
        sa.Column('user_id', UUID(as_uuid=True), nullable=True)
    )
    
    # Set existing sessions to the legacy user
    op.execute("""
        UPDATE okr_sessions 
        SET user_id = '00000000-0000-0000-0000-000000000000' 
        WHERE user_id IS NULL
    """)
    
    # Make user_id NOT NULL after setting default
    op.alter_column('okr_sessions', 'user_id', nullable=False)
    
    # Add foreign key constraint
    op.create_foreign_key(
        'fk_okr_sessions_user_id',
        'okr_sessions', 'users',
        ['user_id'], ['id'],
        ondelete='CASCADE'
    )
    
    # Create index on user_id for faster queries
    op.create_index('idx_sessions_user_id', 'okr_sessions', ['user_id'])


def downgrade() -> None:
    # Remove foreign key constraint
    op.drop_constraint('fk_okr_sessions_user_id', 'okr_sessions', type_='foreignkey')
    
    # Remove index
    op.drop_index('idx_sessions_user_id', table_name='okr_sessions')
    
    # Remove user_id column
    op.drop_column('okr_sessions', 'user_id')
    
    # Remove users table index
    op.drop_index('idx_users_email', table_name='users')
    
    # Drop users table
    op.drop_table('users')

