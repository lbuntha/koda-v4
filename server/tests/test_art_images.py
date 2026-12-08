"""Image Studio WebP pictures: kept apart from the SVG list, served cached."""

import base64
import struct

from app.repos import users
from app.routers.art_images import webp_size
from app.security import passwords


def _webp(w: int, h: int, pad: int = 40) -> bytes:
    """A lossless WebP header of the given size (the server reads headers, never pixels)."""
    bits = (w - 1) | ((h - 1) << 14)
    payload = b"\x2f" + struct.pack("<I", bits) + b"\x00" * pad
    chunk = b"VP8L" + struct.pack("<I", len(payload)) + payload
    return b"RIFF" + struct.pack("<I", 4 + len(chunk)) + b"WEBP" + chunk


def _animated() -> bytes:
    payload = bytes([0x02, 0, 0, 0]) + (99).to_bytes(3, "little") + (99).to_bytes(3, "little")
    chunk = b"VP8X" + struct.pack("<I", len(payload)) + payload + b"\x00" * 16
    return b"RIFF" + struct.pack("<I", 4 + len(chunk)) + b"WEBP" + chunk


def b64(data: bytes) -> str:
    return base64.b64encode(data).decode()


async def _operator(client, db, role: str = "core") -> dict[str, str]:
    await users.create(db, f"{role}@example.com", passwords.hash_password("123456"), platform_role=role)
    tokens = (await client.post("/auth/login", json={"email": f"{role}@example.com", "password": "123456"})).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


def test_reads_sizes_from_every_webp_kind():
    assert webp_size(_webp(300, 200)) == (300, 200)
    one = "UklGRkAAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAAFZQOCAYAAAAMAEAnQEqAQABAAFAJiWkAANwAP79NmgA"
    assert webp_size(base64.b64decode(one)) == (1, 1)


async def test_upload_list_serve_replace(client, db, signup_body):
    admin = await _operator(client, db)
    owner = (await client.post("/auth/signup", json=signup_body())).json()
    parent = {"Authorization": f"Bearer {owner['accessToken']}"}

    body = {"data": b64(_webp(512, 512)), "category": "sea-friends"}
    assert (await client.put("/art-images/river-dolphin", headers=parent, json=body)).status_code == 403
    saved = await client.put("/art-images/river-dolphin", headers=admin, json=body)
    assert saved.status_code == 200, saved.text
    assert saved.json() | {"modified": 0} == {
        "id": "river-dolphin",
        "category": "sea-friends",
        "w": 512,
        "h": 512,
        "bytes": len(_webp(512, 512)),
        "rev": 1,
        "modified": 0,
        "editable": True,
        "created": True,
    }

    listed = (await client.get("/art-images", headers=parent)).json()["images"]
    assert [(i["id"], i["rev"], i["editable"]) for i in listed] == [("river-dolphin", 1, False)]
    assert "data" not in listed[0]

    # Public and cached: an <img> fetches it with no token.
    served = await client.get("/art-images/river-dolphin.webp?v=1")
    assert served.status_code == 200
    assert served.headers["content-type"] == "image/webp"
    assert "immutable" in served.headers["cache-control"]
    assert served.content == _webp(512, 512)

    replace = {"data": b64(_webp(256, 128)), "category": "sea-friends"}
    again = await client.put("/art-images/river-dolphin", headers=admin, json=replace)
    assert (again.json()["rev"], again.json()["created"], again.json()["w"]) == (2, False, 256)
    assert (await client.get("/art-images/river-dolphin.webp?v=2")).content == _webp(256, 128)
    assert (await client.get("/art-images/nope.webp")).status_code == 404


async def test_refuses_what_is_not_a_small_still_webp(client, db):
    admin = await _operator(client, db)

    def put(data, name="pic", category="sea"):
        return client.put(f"/art-images/{name}", headers=admin, json={"data": data, "category": category})

    assert (await put(b64(b"\x89PNG\r\n\x1a\n" + b"\x00" * 40))).json()["error"]["code"] == "invalid_image"
    assert (await put("not base64!")).status_code == 400
    assert (await put(b64(_animated()))).json()["error"]["code"] == "animated_image"
    assert (await put(b64(_webp(2000, 100)))).json()["error"]["code"] == "image_too_big"
    assert (await put(b64(_webp(100, 100, pad=300 * 1024)))).status_code in (413, 422)
    assert (await put(b64(_webp(10, 10)), name="Bad Name")).json()["error"]["code"] == "invalid_id"
    assert (await put(b64(_webp(10, 10)), category="Sea Life")).json()["error"]["code"] == "invalid_category"


async def test_bulk_move_and_delete(client, db):
    admin = await _operator(client, db)
    for name in ("a-one", "a-two", "a-three"):
        await client.put(f"/art-images/{name}", headers=admin, json={"data": b64(_webp(64, 64)), "category": "old"})
    move = {"ids": ["a-one", "a-two"], "action": "move", "category": "new-set"}
    moved = await client.post("/art-images/bulk", headers=admin, json=move)
    assert moved.json() == {"changed": 2}
    cats = {i["id"]: i["category"] for i in (await client.get("/art-images", headers=admin)).json()["images"]}
    assert cats == {"a-one": "new-set", "a-two": "new-set", "a-three": "old"}
    assert (await client.post("/art-images/bulk", headers=admin, json={"ids": ["a-one"], "action": "move"})).status_code == 400
    gone = await client.post("/art-images/bulk", headers=admin, json={"ids": ["a-one", "a-three"], "action": "delete"})
    assert gone.json() == {"changed": 2}
    assert [i["id"] for i in (await client.get("/art-images", headers=admin)).json()["images"]] == ["a-two"]
