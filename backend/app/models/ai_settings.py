'''
How AI features run (Settings > AI Models, docs/ai-models.md).

`ai_settings` is one row for the whole stack (id 1): the local model every AI
feature asks on the stack's Ollama (app/services/local_models.py). The
Ollama is the self-hoster's own machine, shared by every account, so the
choice is not per user. No row, or a null model, means SCOUT_MODEL.
`reading_model` overrides it for resume reading only (any installed model,
a custom one too); null reads with the same model as everything else.
`local_enabled` is the Local AI switch: off by default, so nothing asks
Ollama until a user turns it on.

`ai_preferences` is per applicant: whether their written answers and cover
letters go to the local model or to their own Claude through the MCP server
(docs/claude-mcp.md). The extension reads it to pick its default.

`ai_keys` is per applicant: their own Anthropic or OpenAI API key, sealed
(services/ai_keys.py), which drafts the extension's written answers on their
own account when saved. One key per applicant; `hint` is its last four
characters, the only part ever shown again.
'''
import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    LargeBinary,
    SmallInteger,
    String,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import BaseModel


class AI_Settings(BaseModel):
    __tablename__ = "ai_settings"
    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True, server_default=text("1"))
    ollama_model: Mapped[str | None] = mapped_column(String(200))
    # The model resume reading asks instead (Settings > AI Models, "Resume
    # Reading"); null means the same as `ollama_model`.
    reading_model: Mapped[str | None] = mapped_column(String(200))
    # Local AI on the stack's Ollama: off until a user presses Turn On Local
    # AI. Off, no AI feature asks Ollama (local_models.apply drops it).
    local_enabled: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="SET NULL")
    )

    __table_args__ = (CheckConstraint("id = 1", name="ai_settings_one_row"),)


class AI_Preference(BaseModel):
    __tablename__ = "ai_preferences"
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    # "local": the stack's model; "claude": the applicant's own Claude.
    writer: Mapped[str] = mapped_column(String(8), server_default=text("'local'"))

    __table_args__ = (
        CheckConstraint("writer IN ('local', 'claude')", name="ai_preferences_writer_check"),
    )


class AI_Key(BaseModel):
    __tablename__ = "ai_keys"
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applicant_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    provider: Mapped[str] = mapped_column(String(10))
    # AES-GCM: nonce + ciphertext + tag, under a key derived from
    # SITE_ACCOUNTS_KEY. Never read back to a browser.
    sealed: Mapped[bytes] = mapped_column(LargeBinary)
    hint: Mapped[str] = mapped_column(String(4))

    __table_args__ = (
        CheckConstraint("provider IN ('anthropic', 'openai')", name="ai_keys_provider_check"),
    )
