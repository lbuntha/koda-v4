"""The starter Shop Studio collections, merged into the deployment's shop rule.

Run on purpose, never at start-up (the owner decides when the shop changes):

    docker compose exec api python -m app.shop_starter          # local
    docker exec koda-api-1 python -m app.shop_starter            # VPS

Additive and safe to repeat: a collection is added only when neither its id
nor its Image Studio category is already sold, and a picture's names only
when it has none; nothing the owner set is changed. A collection with no
pictures yet shows nothing to children, so this can run before the WebP
files are uploaded (named by the picture ids in `shop_starter.json`).
"""

import asyncio
import json
from pathlib import Path
from typing import Any

from motor.motor_asyncio import AsyncIOMotorClient

from app.repos import defaults as defaults_repo
from app.settings import settings

DATA = Path(__file__).with_name("shop_starter.json")


def starter_collections() -> list[dict[str, Any]]:
    """The collections as the shop rule stores them (authoring notes dropped)."""
    out = []
    for col in json.loads(DATA.read_text(encoding="utf-8"))["collections"]:
        out.append({k: v for k, v in col.items() if not k.startswith("_")})
    return out


def merge(current: dict[str, Any] | None, starter: list[dict[str, Any]]) -> tuple[dict[str, Any], list[str], int]:
    """The shop rule with the starter added: (new value, collections added, picture names added)."""
    value = dict(current or {})
    value.setdefault("enabled", True)
    collections = [dict(c) for c in value.get("collections") or []]
    added: list[str] = []
    names = 0
    for col in starter:
        mine = next((c for c in collections if c.get("id") == col["id"] or c.get("category") == col["category"]), None)
        if mine is None:
            collections.append(json.loads(json.dumps(col)))
            added.append(col["id"])
            names += len(col.get("pictures", {}))
            continue
        pictures = dict(mine.get("pictures") or {})
        for pic, settings_ in col.get("pictures", {}).items():
            own = dict(pictures.get(pic) or {})
            if "names" not in own and "names" in settings_:
                own["names"] = settings_["names"]
                pictures[pic] = own
                names += 1
        mine["pictures"] = pictures
    value["collections"] = collections
    return value, added, names


async def main() -> None:
    config = settings()
    client = AsyncIOMotorClient(config.mongodb_uri)
    db = client[config.mongodb_db]
    rows = await defaults_repo.all_defaults(db)
    value, added, names = merge(rows.get("shop"), starter_collections())
    if added or names:
        await defaults_repo.put(db, "shop", value, "shop-starter")
    print(f"shop starter: {len(added)} collections added {added}, {names} picture names added")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
