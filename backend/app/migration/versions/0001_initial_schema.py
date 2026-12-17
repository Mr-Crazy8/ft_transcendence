"""Initial schema.

Replaces the earlier migration history (squashed on 2026-12-17, during development, when no
real data existed). Every timestamp column is `timestamptz` and holds UTC.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-17 09:51:06.179840
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0001_initial'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Trigram operators for the fuzzy-search GIN indexes (gin_trgm_ops) and the `%` match.
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

    op.create_table('USERS',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('token', sa.Integer(), nullable=False),
    sa.Column('username', sa.String(length=20), nullable=False),
    sa.Column('email', sa.String(length=255), nullable=False),
    sa.Column('password', sa.String(length=255), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('google_id', sa.String(length=255), nullable=True),
    sa.Column('avatar_url', sa.String(length=500), nullable=True),
    sa.Column('expertise', sa.String(length=40), nullable=True),
    sa.Column('bio', sa.String(length=300), nullable=True),
    sa.Column('totp_secret', sa.String(length=255), nullable=True),
    sa.Column('totp_enabled', sa.Boolean(), server_default=sa.text('false'), nullable=False),
    sa.Column('interview_status', sa.String(length=20), server_default=sa.text("'unverified'"), nullable=False),
    sa.Column('totp_failed_attempts', sa.Integer(), server_default=sa.text('0'), nullable=False),
    sa.Column('totp_locked_until', sa.DateTime(timezone=True), nullable=True),
    sa.Column('totp_last_used_step', sa.BigInteger(), nullable=True),
    sa.Column('interview_fail_count', sa.Integer(), server_default=sa.text('0'), nullable=False),
    sa.Column('interview_retry_after', sa.DateTime(timezone=True), nullable=True),
    sa.Column('interview_last_score', sa.Integer(), nullable=True),
    sa.Column('interview_last_feedback', sa.JSON(), nullable=True),
    sa.Column('interview_last_reason', sa.Text(), nullable=True),
    sa.CheckConstraint("interview_status IN ('passed', 'failed', 'pending', 'unverified')", name='ck_users_interview_status'),
    sa.CheckConstraint('interview_fail_count >= 0', name='ck_users_interview_fail_count_nonneg'),
    sa.CheckConstraint('interview_last_score IS NULL OR (interview_last_score >= 0 AND interview_last_score <= 100)', name='ck_users_interview_score_range'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('email'),
    sa.UniqueConstraint('google_id'),
    sa.UniqueConstraint('username')
    )
    op.create_index(op.f('ix_USERS_interview_status'), 'USERS', ['interview_status'], unique=False)
    op.create_index('ix_users_expertise_trgm', 'USERS', ['expertise'], unique=False, postgresql_using='gin', postgresql_ops={'expertise': 'gin_trgm_ops'})
    op.create_index('ix_users_username_trgm', 'USERS', ['username'], unique=False, postgresql_using='gin', postgresql_ops={'username': 'gin_trgm_ops'})
    op.create_index('uq_users_username_lower', 'USERS', [sa.literal_column('lower(username)')], unique=True)
    op.create_table('API_KEYS',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('key_prefix', sa.String(length=16), nullable=False),
    sa.Column('key_hash', sa.String(length=64), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('last_used_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_API_KEYS_key_hash'), 'API_KEYS', ['key_hash'], unique=True)
    op.create_index(op.f('ix_API_KEYS_user_id'), 'API_KEYS', ['user_id'], unique=False)
    op.create_table('Account_Deletion_Codes',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('hashed', sa.String(length=255), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('attempts', sa.Integer(), server_default=sa.text('0'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('user_id')
    )
    op.create_index(op.f('ix_Account_Deletion_Codes_expires_at'), 'Account_Deletion_Codes', ['expires_at'], unique=False)
    op.create_table('POSTS',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('content', sa.String(length=5000), nullable=False),
    sa.Column('author_id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('edited_at', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['author_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_POSTS_author_id'), 'POSTS', ['author_id'], unique=False)
    op.create_index(op.f('ix_POSTS_created_at'), 'POSTS', ['created_at'], unique=False)
    op.create_index('ix_posts_content_fts', 'POSTS', [sa.literal_column("to_tsvector('simple'::regconfig, content::text)")], unique=False, postgresql_using='gin')
    op.create_index('ix_posts_content_trgm', 'POSTS', ['content'], unique=False, postgresql_using='gin', postgresql_ops={'content': 'gin_trgm_ops'})
    op.create_table('Reset_Pass',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('hashed', sa.String(length=255), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('attempts', sa.Integer(), server_default=sa.text('0'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('user_id')
    )
    op.create_index(op.f('ix_Reset_Pass_expires_at'), 'Reset_Pass', ['expires_at'], unique=False)
    op.create_table('User_Sessions',
    sa.Column('id', sa.String(length=32), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('refresh_ver', sa.Integer(), nullable=False),
    sa.Column('prev_ver', sa.Integer(), nullable=True),
    sa.Column('rotated_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_User_Sessions_expires_at'), 'User_Sessions', ['expires_at'], unique=False)
    op.create_index(op.f('ix_User_Sessions_user_id'), 'User_Sessions', ['user_id'], unique=False)
    op.create_table('conversations',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_low_id', sa.Integer(), nullable=True),
    sa.Column('user_high_id', sa.Integer(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.CheckConstraint('user_low_id < user_high_id', name='ck_conversations_user_pair_order'),
    sa.ForeignKeyConstraint(['user_high_id'], ['USERS.id'], ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['user_low_id'], ['USERS.id'], ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('user_low_id', 'user_high_id', name='uq_conversations_user_pair')
    )
    op.create_table('friendships',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('requester_id', sa.Integer(), nullable=False),
    sa.Column('receiver_id', sa.Integer(), nullable=False),
    sa.Column('status', sa.String(length=16), server_default='pending', nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.CheckConstraint("status IN ('pending', 'accepted', 'declined')", name='ck_friendships_status'),
    sa.CheckConstraint('requester_id <> receiver_id', name='ck_friendships_no_self'),
    sa.ForeignKeyConstraint(['receiver_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['requester_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_friendships_receiver_id'), 'friendships', ['receiver_id'], unique=False)
    op.create_index(op.f('ix_friendships_requester_id'), 'friendships', ['requester_id'], unique=False)
    op.create_index('uq_friendships_user_pair', 'friendships', [sa.literal_column('least(requester_id, receiver_id)'), sa.literal_column('greatest(requester_id, receiver_id)')], unique=True)
    op.create_table('interview_sessions',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('field', sa.String(), nullable=False),
    sa.Column('status', sa.String(), nullable=False),
    sa.Column('started_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('finished_at', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('uq_interview_sessions_one_open', 'interview_sessions', ['user_id'], unique=True, postgresql_where=sa.text("status = 'in_progress'"), sqlite_where=sa.text("status = 'in_progress'"))
    op.create_table('notifications',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('content', sa.Text(), nullable=False),
    sa.Column('is_read', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_notifications_user_id'), 'notifications', ['user_id'], unique=False)
    op.create_table('COMMENTS',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('post_id', sa.Integer(), nullable=False),
    sa.Column('author_id', sa.Integer(), nullable=False),
    sa.Column('parent_id', sa.Integer(), nullable=True),
    sa.Column('content', sa.String(length=2000), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('edited_at', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['author_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['parent_id'], ['COMMENTS.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['post_id'], ['POSTS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_COMMENTS_author_id'), 'COMMENTS', ['author_id'], unique=False)
    op.create_index(op.f('ix_COMMENTS_created_at'), 'COMMENTS', ['created_at'], unique=False)
    op.create_index(op.f('ix_COMMENTS_parent_id'), 'COMMENTS', ['parent_id'], unique=False)
    op.create_index(op.f('ix_COMMENTS_post_id'), 'COMMENTS', ['post_id'], unique=False)
    op.create_table('POST_LIKES',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('post_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['post_id'], ['POSTS.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('post_id', 'user_id', name='uq_post_likes_post_user')
    )
    op.create_index(op.f('ix_POST_LIKES_created_at'), 'POST_LIKES', ['created_at'], unique=False)
    op.create_index(op.f('ix_POST_LIKES_post_id'), 'POST_LIKES', ['post_id'], unique=False)
    op.create_index(op.f('ix_POST_LIKES_user_id'), 'POST_LIKES', ['user_id'], unique=False)
    op.create_table('conversation_participants',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('conversation_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['conversation_id'], ['conversations.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('conversation_id', 'user_id', name='uq_conversation_participant')
    )
    op.create_index(op.f('ix_conversation_participants_conversation_id'), 'conversation_participants', ['conversation_id'], unique=False)
    op.create_index(op.f('ix_conversation_participants_user_id'), 'conversation_participants', ['user_id'], unique=False)
    op.create_table('interview_questions',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('session_id', sa.Integer(), nullable=False),
    sa.Column('question_text', sa.Text(), nullable=False),
    sa.Column('order', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['session_id'], ['interview_sessions.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_table('messages',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('conversation_id', sa.Integer(), nullable=False),
    sa.Column('sender_id', sa.Integer(), nullable=False),
    sa.Column('content', sa.Text(), nullable=False),
    sa.Column('is_read', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['conversation_id'], ['conversations.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['sender_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_messages_conversation_created', 'messages', ['conversation_id', 'created_at'], unique=False)
    op.create_table('COMMENT_LIKES',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('comment_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['comment_id'], ['COMMENTS.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('comment_id', 'user_id', name='uq_comment_likes_comment_user')
    )
    op.create_index(op.f('ix_COMMENT_LIKES_comment_id'), 'COMMENT_LIKES', ['comment_id'], unique=False)
    op.create_index(op.f('ix_COMMENT_LIKES_user_id'), 'COMMENT_LIKES', ['user_id'], unique=False)
    op.create_table('interview_answers',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('question_id', sa.Integer(), nullable=False),
    sa.Column('answer_text', sa.Text(), nullable=False),
    sa.Column('submitted_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['question_id'], ['interview_questions.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('question_id')
    )
    op.create_table('message_reads',
    sa.Column('message_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('read_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['message_id'], ['messages.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['user_id'], ['USERS.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('message_id', 'user_id')
    )
    op.create_index('ix_message_reads_user_id', 'message_reads', ['user_id'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_message_reads_user_id', table_name='message_reads')
    op.drop_table('message_reads')
    op.drop_table('interview_answers')
    op.drop_index(op.f('ix_COMMENT_LIKES_user_id'), table_name='COMMENT_LIKES')
    op.drop_index(op.f('ix_COMMENT_LIKES_comment_id'), table_name='COMMENT_LIKES')
    op.drop_table('COMMENT_LIKES')
    op.drop_index('ix_messages_conversation_created', table_name='messages')
    op.drop_table('messages')
    op.drop_table('interview_questions')
    op.drop_index(op.f('ix_conversation_participants_user_id'), table_name='conversation_participants')
    op.drop_index(op.f('ix_conversation_participants_conversation_id'), table_name='conversation_participants')
    op.drop_table('conversation_participants')
    op.drop_index(op.f('ix_POST_LIKES_user_id'), table_name='POST_LIKES')
    op.drop_index(op.f('ix_POST_LIKES_post_id'), table_name='POST_LIKES')
    op.drop_index(op.f('ix_POST_LIKES_created_at'), table_name='POST_LIKES')
    op.drop_table('POST_LIKES')
    op.drop_index(op.f('ix_COMMENTS_post_id'), table_name='COMMENTS')
    op.drop_index(op.f('ix_COMMENTS_parent_id'), table_name='COMMENTS')
    op.drop_index(op.f('ix_COMMENTS_created_at'), table_name='COMMENTS')
    op.drop_index(op.f('ix_COMMENTS_author_id'), table_name='COMMENTS')
    op.drop_table('COMMENTS')
    op.drop_index(op.f('ix_notifications_user_id'), table_name='notifications')
    op.drop_table('notifications')
    op.drop_index('uq_interview_sessions_one_open', table_name='interview_sessions', postgresql_where=sa.text("status = 'in_progress'"), sqlite_where=sa.text("status = 'in_progress'"))
    op.drop_table('interview_sessions')
    op.drop_index('uq_friendships_user_pair', table_name='friendships')
    op.drop_index(op.f('ix_friendships_requester_id'), table_name='friendships')
    op.drop_index(op.f('ix_friendships_receiver_id'), table_name='friendships')
    op.drop_table('friendships')
    op.drop_table('conversations')
    op.drop_index(op.f('ix_User_Sessions_user_id'), table_name='User_Sessions')
    op.drop_index(op.f('ix_User_Sessions_expires_at'), table_name='User_Sessions')
    op.drop_table('User_Sessions')
    op.drop_index(op.f('ix_Reset_Pass_expires_at'), table_name='Reset_Pass')
    op.drop_table('Reset_Pass')
    op.drop_index('ix_posts_content_trgm', table_name='POSTS', postgresql_using='gin', postgresql_ops={'content': 'gin_trgm_ops'})
    op.drop_index('ix_posts_content_fts', table_name='POSTS', postgresql_using='gin')
    op.drop_index(op.f('ix_POSTS_created_at'), table_name='POSTS')
    op.drop_index(op.f('ix_POSTS_author_id'), table_name='POSTS')
    op.drop_table('POSTS')
    op.drop_index(op.f('ix_Account_Deletion_Codes_expires_at'), table_name='Account_Deletion_Codes')
    op.drop_table('Account_Deletion_Codes')
    op.drop_index(op.f('ix_API_KEYS_user_id'), table_name='API_KEYS')
    op.drop_index(op.f('ix_API_KEYS_key_hash'), table_name='API_KEYS')
    op.drop_table('API_KEYS')
    op.drop_index('uq_users_username_lower', table_name='USERS')
    op.drop_index('ix_users_username_trgm', table_name='USERS', postgresql_using='gin', postgresql_ops={'username': 'gin_trgm_ops'})
    op.drop_index('ix_users_expertise_trgm', table_name='USERS', postgresql_using='gin', postgresql_ops={'expertise': 'gin_trgm_ops'})
    op.drop_index(op.f('ix_USERS_interview_status'), table_name='USERS')
    op.drop_table('USERS')
    op.execute("DROP EXTENSION IF EXISTS pg_trgm")
