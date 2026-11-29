"""engagement budgets (PSA bridge)

Revision ID: 0011_engagement_budgets
Revises: 0010_reconciliation_items
Create Date: 2026-11-29
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0011_engagement_budgets"
down_revision = "0010_reconciliation_items"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "engagement_budgets",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("scope_type", sa.String(16), nullable=False),
        sa.Column("scope_value", sa.String(200), nullable=False),
        sa.Column("client", sa.String(200), nullable=True),
        sa.Column("unit", sa.String(8), nullable=False, server_default="hours"),
        sa.Column("currency", sa.String(8), nullable=True),
        sa.Column("budget_total", sa.Float(), nullable=False, server_default="0"),
        sa.Column("spent_to_date", sa.Float(), nullable=False, server_default="0"),
        sa.Column("weekly_burn", sa.Float(), nullable=True),
        sa.Column("start_date", sa.DateTime(), nullable=True),
        sa.Column("end_date", sa.DateTime(), nullable=True),
        sa.Column("as_of", sa.DateTime(), nullable=True),
        sa.Column("source", sa.String(32), nullable=False, server_default="manual"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("scope_type", "scope_value", name="uq_engagement_budget_scope"),
    )


def downgrade() -> None:
    op.drop_table("engagement_budgets")
