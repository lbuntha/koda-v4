"""Admin's change history: read it, and take one change back."""

from datetime import datetime
from typing import Any

from fastapi import APIRouter
from pydantic import Field

from app.deps import Db
from app.errors import Conflict, NotFound
from app.models.common import Model
from app.repos import setting_history
from app.repos import system as system_repo
from app.routers import system
from app.system_defaults import BY_ID

router = APIRouter(prefix="/system/history", tags=["system"])

#: A longer value is a whole layout or a list of events: "changed" says enough.
SHOWN_CHARS = 80


class ChangeOut(Model):
    id: str
    setting_id: str = Field(alias="settingId")
    label: str
    by: str | None = None
    at: str
    #: What it was and became, when that is a switch or a few words.
    before: Any = Field(default=None, alias="from")
    after: Any = Field(default=None, alias="to")
    can_undo: bool = Field(alias="canUndo")


class HistoryOut(Model):
    changes: list[ChangeOut]
    #: Pass back as `before` for the next page; absent on the last one.
    next: str | None = None


def _shown(value: Any) -> Any:
    return value if isinstance(value, bool) or (isinstance(value, str) and len(value) <= SHOWN_CHARS) else None


@router.get("")
async def read(db: Db, _: system.CanOperate, before: datetime | None = None) -> HistoryOut:
    rows = await setting_history.recent(db, before=before)
    people = db.users.find({"_id": {"$in": list({r["by"] for r in rows if r["by"]})}}, {"displayName": 1, "email": 1})
    names = {u["_id"]: u.get("displayName") or u.get("email") async for u in people}
    return HistoryOut(
        changes=[
            ChangeOut(
                id=row["_id"],
                settingId=row["settingId"],
                label=BY_ID.get(row["settingId"], {}).get("label", row["settingId"]),
                by=names.get(row["by"]),
                at=row["at"].isoformat(),
                **{"from": _shown(row.get("from")), "to": _shown(row.get("to"))},
                canUndo=not row["secret"] and row["settingId"] in BY_ID,
            )
            for row in rows
        ],
        next=rows[-1]["at"].isoformat() if len(rows) == setting_history.PAGE else None,
    )


@router.post("/{change_id}/undo")
async def undo(change_id: str, db: Db, p: system.CanOperate) -> system.SettingOut:
    """Put a setting back to what it was before this change, by the same checks as any other change."""
    row = await setting_history.by_id(db, change_id)
    if not row or row["secret"]:
        raise NotFound("That change cannot be undone.")
    current = await system_repo.value_of(db, row["settingId"], None)
    if current != row["to"]:
        raise Conflict("This setting was changed again after that. Undo the newest change first.", "changed_since")
    return await system.update(row["settingId"], system.ValueIn(value=row["from"]), db, p)
