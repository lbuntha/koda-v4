"""SC14 · Learning music: songs the owner uploads, played softly while children learn.

Reading is `settings:read`, which every signed-in device has. Writing is
`content:write`: a creator uploads drafts; only the Koda owner (`content:all`)
puts a song in front of children, and says each time that Koda may use it.
"""

from __future__ import annotations

from typing import Annotated, Any
from uuid import uuid4

from fastapi import APIRouter, Depends, Path, Query, Request, Response

from app import music_store
from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import AppError, Forbidden, NotFound
from app.models import content_languages as langs
from app.models.auth import Principal
from app.models.common import now
from app.models.music import Mood, TrackPatch, TrackStatusIn
from app.repos import music as repo
from app.security import ownership, principal_can

router = APIRouter(prefix="/music", tags=["music"], dependencies=[AUTHENTICATED])

CanRead = Annotated[Principal, Depends(require("settings:read"))]
FileId = Annotated[str, Path(pattern=r"^[0-9a-f]{64}$")]

PROBLEMS = {
    "name": "Write the song's name in every needed language.",
    "licence": "Say where the song comes from and who made it.",
}
ALLOWED = {"draft": {"published"}, "published": {"off"}, "off": {"published", "draft"}}


def _may_author(p: CurrentPrincipal) -> Principal:
    if not principal_can(p, "content:write"):
        raise Forbidden("Only Koda's content team can manage music.", "not_an_operator")
    return p


CanWrite = Annotated[Principal, Depends(_may_author)]


async def _owned(db: Any, p: Principal, track_id: str) -> dict[str, Any]:
    row = await repo.get(db, track_id)
    if not row or not (ownership.sees_all(p) or row.get("createdBy") == p.subject_id):
        raise NotFound("There is no such song.")
    return row


def issues(row: dict[str, Any], needed: list[str]) -> list[str]:
    """Every reason this song may not go live, as codes."""
    codes = ["name"] if langs.missing(row.get("name"), needed) else []
    if not row.get("licence") or not str(row.get("owner") or "").strip():
        codes.append("licence")
    return codes


async def _needed(db: Any) -> list[str]:
    return langs.required_codes(await langs.load(db))


async def _out(db: Any, row: dict[str, Any]) -> dict[str, Any]:
    return {**row, "issues": issues(row, await _needed(db))}


async def _body(request: Request) -> bytes:
    """The uploaded file, refused as soon as it is too big rather than after it all arrived."""
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > music_store.MAX_UPLOAD:
            raise AppError(413, "song_too_big", "A song can be up to 20 MB.")
    return bytes(data)


# ---- what a phone plays -----------------------------------------------------------


@router.get("")
async def tracks(db: Db, p: CanRead) -> dict[str, Any]:
    """Every published song. A phone keeps this list, and downloads only what it plays."""
    return {"tracks": await repo.published(db)}


@router.get("/files/{file_id}")
async def track_file(file_id: FileId, db: Db, p: CanRead) -> Response:
    """The song. A draft can be heard only in the Studio."""
    status = None if principal_can(p, "content:write") else "published"
    data = await music_store.get(file_id) if await repo.file_in(db, file_id, status) else None
    if data is None:
        raise NotFound("There is no such song.")
    return Response(
        content=data,
        media_type=music_store.CONTENT_TYPE,
        headers={"Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"},
    )


# ---- Music Studio -----------------------------------------------------------------


@router.get("/studio")
async def studio_list(db: Db, p: CanWrite) -> dict[str, Any]:
    needed = await _needed(db)
    rows = await repo.listing(db, None if ownership.sees_all(p) else p.subject_id)
    return {"tracks": [{**r, "issues": issues(r, needed)} for r in rows], "canPublish": ownership.sees_all(p)}


@router.post("/studio", status_code=201)
async def studio_upload(
    request: Request, db: Db, p: CanWrite, title: Annotated[str, Query(max_length=80)] = "", mood: Mood = "calm"
) -> dict[str, Any]:
    """A new song, the file as the request's body. Saved as a draft; the response lists what is still missing."""
    data = await _body(request)
    try:
        file_id, size, seconds = await music_store.put(data)
    except ValueError as exc:
        raise AppError(422, "bad_song", str(exc)) from exc
    row = await repo.insert(db, {
        "id": uuid4().hex, "name": langs.clean_texts({"en": title}), "mood": mood, "file": file_id, "bytes": size, "seconds": seconds,
        "licence": None, "owner": "", "status": "draft", "createdBy": p.subject_id,
    })
    return await _out(db, row)


@router.patch("/studio/{track_id}")
async def studio_edit(track_id: str, body: TrackPatch, db: Db, p: CanWrite) -> dict[str, Any]:
    row = await _owned(db, p, track_id)
    if row["status"] != "draft" and not ownership.sees_all(p):
        raise Forbidden("Only the Koda owner can change a song children can hear.", "not_an_operator")
    fields = {k: v for k, v in body.model_dump(exclude_unset=True).items() if v is not None}
    if "name" in fields:
        fields["name"] = langs.clean_texts(fields["name"])
    if "owner" in fields:
        fields["owner"] = fields["owner"].strip()
    if row["status"] == "published" and (codes := issues({**row, **fields}, await _needed(db))):
        raise _refuse(codes)
    updated = await repo.update(db, track_id, {**fields, "editedBy": p.subject_id})
    assert updated is not None
    return await _out(db, updated)


def _refuse(codes: list[str]) -> AppError:
    return AppError(422, "song_not_ready", " ".join(PROBLEMS[c] for c in codes))


@router.post("/studio/{track_id}/status")
async def studio_status(track_id: str, body: TrackStatusIn, db: Db, p: CanWrite) -> dict[str, Any]:
    """draft → published → off → published again, or back to a draft. The owner's alone."""
    row = await _owned(db, p, track_id)
    if body.status not in ALLOWED[row["status"]]:
        raise AppError(409, "bad_transition", f"A {row['status']} song cannot become {body.status}.")
    if not ownership.sees_all(p):
        raise Forbidden("Only the Koda owner can give children a song or take it away.", "not_an_operator")
    fields: dict[str, Any] = {"status": body.status, "statusBy": p.subject_id}
    if body.status == "published":
        if codes := issues(row, await _needed(db)):
            raise _refuse(codes)
        if not body.rights:
            raise AppError(422, "rights_needed", "Confirm that Koda may use this song.")
        fields |= {"publishedAt": now(), "rightsBy": p.subject_id}
    updated = await repo.update(db, track_id, fields)
    assert updated is not None
    return await _out(db, updated)


@router.delete("/studio/{track_id}", status_code=204)
async def studio_delete(track_id: str, db: Db, p: CanWrite) -> None:
    """Only a draft that was never published. A song children heard is turned off instead."""
    row = await _owned(db, p, track_id)
    if row["status"] != "draft" or row.get("publishedAt") or row.get("seeded"):
        raise AppError(409, "not_deletable", "Turn off a song children may have heard instead; it can be put back.")
    await repo.delete(db, track_id)
    if not await repo.file_in(db, row["file"]):
        await music_store.delete(row["file"])
