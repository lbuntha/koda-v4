"""Image Studio pictures in WebP: upload, replace, move, delete, and serve.

SVG pictures stay on `/art`. WebP ones live here so the list every device
downloads stays small: `/art-images` lists sizes and revisions, and each
picture's bytes come from `/art-images/{id}.webp?v={rev}`, public and cached
for a year like Rebus pictures (an `<img>` cannot send a sign-in token, and
these pictures are the app's own artwork, shown to every family).

PNG and JPEG are turned into WebP in the browser before upload, so the
server keeps one raster format.
"""

import base64
import binascii
import re
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Response
from pydantic import Field

from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import AppError, Forbidden, NotFound
from app.models.auth import Principal
from app.models.common import Model
from app.repos import art_images as repo
from app.security import ownership, principal_can

router = APIRouter(prefix="/art-images", tags=["art-images"], dependencies=[AUTHENTICATED])
files = APIRouter(prefix="/art-images", tags=["art-images"])

NAME = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
MAX_NAME = 64
MAX_BYTES = 256 * 1024
MAX_SIDE = 1536
MAX_BULK = 500

CanRead = Annotated[Principal, Depends(require("settings:read"))]


def _may_author(p: CurrentPrincipal) -> Principal:
    """The same gate as the SVG library: what the sidebar offers is what is allowed."""
    if not principal_can(p, "content:write"):
        raise Forbidden("Only an operator can change Image Studio.", "not_an_operator")
    return p


CanWrite = Annotated[Principal, Depends(_may_author)]


def _name(value: str, field: str) -> str:
    value = (value or "").strip()
    if len(value) > MAX_NAME or not NAME.fullmatch(value):
        raise AppError(400, f"invalid_{field}", f"{field.title()} must be lowercase words joined by single hyphens.")
    return value


def webp_size(data: bytes) -> tuple[int, int]:
    """Width and height from a WebP's header, or a 400 when it is not a still WebP.

    Reads only the header (no decoding): RIFF/WEBP, then a VP8 (lossy), VP8L
    (lossless) or VP8X (extended) chunk. Animated WebP is refused.
    """
    bad = AppError(400, "invalid_image", "Choose a WebP, PNG or JPEG picture.")
    if len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise bad
    chunk = data[12:16]
    if chunk == b"VP8X":
        if data[20] & 0x02:
            raise AppError(400, "animated_image", "Moving pictures are not supported. Use a still one.")
        w = 1 + int.from_bytes(data[24:27], "little")
        h = 1 + int.from_bytes(data[27:30], "little")
    elif chunk == b"VP8 ":
        if data[23:26] != b"\x9d\x01\x2a":
            raise bad
        w = int.from_bytes(data[26:28], "little") & 0x3FFF
        h = int.from_bytes(data[28:30], "little") & 0x3FFF
    elif chunk == b"VP8L":
        if data[20] != 0x2F:
            raise bad
        b = data[21:25]
        w = 1 + (b[0] | ((b[1] & 0x3F) << 8))
        h = 1 + ((b[1] >> 6) | (b[2] << 2) | ((b[3] & 0x0F) << 10))
    else:
        raise bad
    if w < 1 or h < 1:
        raise bad
    return w, h


class ImageMeta(Model):
    id: str
    category: str
    w: int
    h: int
    bytes: int
    rev: int
    modified: int
    editable: bool = False


class ImageList(Model):
    images: list[ImageMeta]


class ImageWrite(Model):
    data: str = Field(max_length=MAX_BYTES * 4 // 3 + 8)
    category: str


class ImageSaved(ImageMeta):
    created: bool


class Bulk(Model):
    ids: list[str] = Field(min_length=1, max_length=MAX_BULK)
    action: Literal["move", "delete"]
    category: str | None = None


class BulkDone(Model):
    changed: int


def _out(row: dict, editable: bool = False) -> ImageMeta:
    stamp = row.get("updatedAt")
    return ImageMeta(
        id=row["id"],
        category=row.get("category", "uncategorised"),
        w=row.get("w", 0),
        h=row.get("h", 0),
        bytes=row.get("bytes", 0),
        rev=row.get("rev", 1),
        modified=int(stamp.timestamp() * 1000) if isinstance(stamp, datetime) else 0,
        editable=editable,
    )


@router.get("")
async def list_images(db: Db, p: CanRead) -> ImageList:
    author = principal_can(p, "content:write")
    return ImageList(images=[_out(r, author and ownership.may_touch(p, r)) for r in await repo.list_meta(db)])


@router.put("/{image_id}")
async def save_image(image_id: str, body: ImageWrite, db: Db, p: CanWrite) -> ImageSaved:
    """Create a picture, or replace one keeping its id (children who bought it see the new one)."""
    image_id = _name(image_id, "id")
    category = _name(body.category, "category")
    existing = await repo.get_meta(db, image_id)
    if existing is not None and not ownership.may_touch(p, existing):
        raise Forbidden("This picture belongs to someone else. Save yours under a new name.", "image_not_yours")
    try:
        data = base64.b64decode(body.data, validate=True)
    except (binascii.Error, ValueError):
        raise AppError(400, "invalid_image", "Choose a WebP, PNG or JPEG picture.") from None
    if len(data) > MAX_BYTES:
        raise AppError(413, "image_too_large", "A picture may be at most 256 KB.")
    w, h = webp_size(data)
    if max(w, h) > MAX_SIDE:
        raise AppError(400, "image_too_big", "A picture may be at most 1536 pixels on its longest side.")
    row, created = await repo.put(db, image_id, category, data, w, h, p.subject_id)
    return ImageSaved(**_out(row, True).model_dump(), created=created)


@router.post("/bulk")
async def bulk(body: Bulk, db: Db, p: CanWrite) -> BulkDone:
    """Move or delete many pictures at once: the way to look after hundreds."""
    ids = sorted({_name(i, "id") for i in body.ids})
    if not ownership.sees_all(p):
        rows = [await repo.get_meta(db, i) for i in ids]
        if any(r is not None and not ownership.may_touch(p, r) for r in rows):
            raise Forbidden("Some of these pictures belong to someone else.", "image_not_yours")
    if body.action == "move":
        return BulkDone(changed=await repo.move(db, ids, _name(body.category or "", "category"), p.subject_id))
    return BulkDone(changed=await repo.delete(db, ids))


@files.get("/{image_id}.webp")
async def image_file(image_id: str, db: Db) -> Response:
    """The picture's bytes. The URL carries `?v=rev`, so a replaced picture is a new URL."""
    row = await repo.get_bytes(db, _name(image_id, "id"))
    if row is None:
        raise NotFound("No such picture.", "image_not_found")
    return Response(
        content=bytes(row["data"]),
        media_type="image/webp",
        headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"},
    )
