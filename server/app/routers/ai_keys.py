"""A person's own AI keys: Settings → My AI keys.

AI is for Koda admins only (`system:write`), to make content they then publish:
no family, child or content creator has it. The one exception is Koda Voice
(`vox`): a content maker (`content:write`) may keep their own key for it, because
it is their own voice service and spends nobody else's AI. An admin can save a Gemini, OpenAI, or Claude key of
their own; the Studio's AI then calls with it instead of Koda's, so their
books, quizzes, Trace and art are paid from their account. Without one, only
the Koda owner (`ai:shared`) falls back to the key in Admin → API keys;
another admin must add their own before Studio AI works.

What leaves this router:
- to the person: which providers they have a key for and its last four
  characters, never the key;
- to the app's own server (`/resolve`): the key itself, and only with both the
  person's sign-in and the server's `X-Service-Token`, the same pair that
  guards Koda's own keys. No admin route reads anyone's key.
"""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Header
from pydantic import Field

from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import AppError, Forbidden, NotFound
from app.models.auth import Principal
from app.models.common import Model, now
from app.security.permissions import principal_can
from app.security.service_token import require_service_token
from app.services import key_box

router = APIRouter(prefix="/me/ai-keys", tags=["my ai keys"], dependencies=[AUTHENTICATED])

Provider = Literal["gemini", "openai", "anthropic", "vox"]
AI_RIGHT = "system:write"
VOICE_RIGHT = "content:write"
CanMake = Annotated[Principal, Depends(require(VOICE_RIGHT))]


def _may_use(p: Principal, provider: str) -> bool:
    """Koda Voice for any content maker; every other provider for Koda admins only."""
    return principal_can(p, AI_RIGHT) or (provider == "vox" and principal_can(p, VOICE_RIGHT))


def _check(p: Principal, provider: str) -> None:
    if not _may_use(p, provider):
        raise Forbidden("Only a Koda admin can use AI.", "ai_admin_only")


def _id(user_id: str, provider: str) -> str:
    return f"{user_id}:{provider}"


class KeyIn(Model):
    key: str = Field(min_length=20, max_length=400)


class KeyOut(Model):
    provider: Provider
    last4: str
    updated_at: Any = Field(alias="updatedAt")


class KeysOut(Model):
    keys: list[KeyOut]
    #: False when this deployment has no AI_KEYS_SECRET: saving is refused.
    available: bool
    #: Whether Studio AI falls back to Koda's keys for this person (the Koda owner only).
    shared: bool
    #: Whether this person may use the Studio's AI, not only Koda Voice (Koda admins only).
    studio_ai: bool = Field(alias="studioAi")


def _out(row: dict[str, Any]) -> KeyOut:
    return KeyOut(provider=row["provider"], last4=row["last4"], updatedAt=row["updatedAt"])


@router.get("")
async def list_keys(db: Db, p: CanMake) -> KeysOut:
    rows = await db.user_ai_keys.find({"userId": p.subject_id}, {"sealed": 0}).sort("provider", 1).to_list(10)
    return KeysOut(
        keys=[_out(r) for r in rows if _may_use(p, r["provider"])],
        available=key_box.available(),
        shared=principal_can(p, "ai:shared"),
        studioAi=principal_can(p, AI_RIGHT),
    )


@router.put("/{provider}")
async def save_key(provider: Provider, body: KeyIn, db: Db, p: CanMake) -> KeyOut:
    _check(p, provider)
    key = body.key.strip()
    if any(ch.isspace() for ch in key) or len(key) < 20:
        raise AppError(400, "invalid_key", "That does not look like an API key. Paste the whole key, with no spaces.")
    if not key_box.available():
        raise AppError(503, "keys_unavailable", "This Koda cannot keep personal keys yet. Ask an admin to set AI_KEYS_SECRET.")
    row = {
        "_id": _id(p.subject_id, provider),
        "userId": p.subject_id,
        "provider": provider,
        "sealed": key_box.seal(key),
        "last4": key[-4:],
        "updatedAt": now(),
    }
    await db.user_ai_keys.replace_one({"_id": row["_id"]}, row, upsert=True)
    return _out(row)


@router.delete("/{provider}", status_code=204)
async def delete_key(provider: Provider, db: Db, p: CanMake) -> None:
    _check(p, provider)
    await db.user_ai_keys.delete_one({"_id": _id(p.subject_id, provider)})


@router.post("/{provider}/resolve")
async def resolve_key(
    provider: Provider,
    db: Db,
    p: CurrentPrincipal,
    x_service_token: Annotated[str | None, Header()] = None,
) -> dict[str, str]:
    """The caller's own key, for the app's server and nothing else (see the module notes)."""
    require_service_token(x_service_token)
    # A key saved before AI became admin-only stays unused.
    _check(p, provider)
    row = await db.user_ai_keys.find_one({"_id": _id(p.subject_id, provider)})
    value = key_box.unseal(row["sealed"]) if row else None
    if value:
        return {"value": value}
    if provider != "vox" and principal_can(p, "ai:shared"):
        # The Koda owner: the app server uses Koda's own key instead.
        raise NotFound("No personal key for this provider.", "no_personal_key")
    raise Forbidden("Add your own AI key in Settings → My AI keys to use AI in the Studio.", "own_key_required")
