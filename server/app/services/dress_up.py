"""Validate published outfits and freeze the starter selection at account creation."""

import hashlib
import json
import re
from pathlib import Path
from typing import Any

from app.errors import BadRequest

#: Every avatar, written from the app's own list by `npm run avatars`.
MODELS: tuple[str, ...] = tuple(json.loads((Path(__file__).parents[1] / "avatars.json").read_text()))
CUTE_GOODS = json.loads((Path(__file__).parents[1] / "cute_goods.json").read_text())
STYLES = {
    "hat": ("cap", "beanie", "sunhat", "crown", "party", "bow"),
    "hair": ("bob", "pigtails", "ponytail", "curls", "spikes"),
    "bag": ("backpack", "satchel"),
    "glasses": ("round", "square", "star"),
    "top": ("jacket", "stripes", "hoodie"),
    "pants": ("classic", "cargo", "track", "shorts"),
    "shoes": ("sneakers", "boots", "sandals", "hightops"),
}
for _piece in CUTE_GOODS:
    if "style" in _piece:
        _kind = _piece["kind"]
        STYLES[_kind] = (*STYLES.get(_kind, ()), _piece["style"])

REQUIRED = {"companion", "top", "pants", "shoes"}
SLOTS = REQUIRED | {"hat", "hair", "glasses", "bag", "ride", "pet"}
STORE_LOOKS = ("violet", "garden", "wood", "sea")
STORE_MUSIC = ("stroll", "sunny", "jazz", "off")


def check_store(store):
    """The 3D shop's layout: a known look, and each department once with a hex colour."""
    if not isinstance(store, dict) or store.keys() - {"look", "music", "stands"} or store.get("look") not in STORE_LOOKS:
        raise BadRequest("Invalid 3D shop design.")
    if store.get("music", "off") not in STORE_MUSIC:
        raise BadRequest("Unknown shop music.")
    stands = store.get("stands")
    if not isinstance(stands, list) or not all(
        isinstance(s, dict)
        and isinstance(s.get("id"), str)
        and s["id"] in SLOTS
        and isinstance(s.get("colour"), str)
        and re.fullmatch("#[0-9a-f]{6}", s["colour"])
        and type(s.get("floor")) is int
        and s["floor"] in (0, 1)
        and type(s.get("hidden", False)) is bool
        for s in stands
    ):
        raise BadRequest("Invalid 3D shop stand.")
    if len({s["id"] for s in stands}) != len(stands) or all(s.get("hidden") for s in stands):
        raise BadRequest("Show at least one stand, and each department once.")


BUILTIN = [
    {"id": f"starter-{kind}", "kind": kind, "value": value, "access": "free", "price": 0, "names": {"en": en, "km": km}}
    for kind, value, en, km in (
        ("companion", "bear", "Koda Bear", "ខ្លាឃ្មុំ"),
        ("top", "#8d55d4", "Classic shirt", "អាវ"),
        ("pants", "#433389", "Classic pants", "ខោ"),
        ("shoes", "#6836a7", "Classic shoes", "ស្បែកជើង"),
    )
]


def room_open(shop, learner):
    flags = shop.get("dressUp", {})
    if not flags.get("enabled", True) or flags.get("maintenance"):
        return False
    if flags.get("testOnly"):
        return hashlib.sha256(learner.encode()).hexdigest() in flags.get("testers", [])
    return True


def sale_allowed(shop, item, learner):
    flags = shop.get("dressUp", {})
    if not room_open(shop, learner):
        return False
    if item.get("access") == "free":
        return True
    return flags.get("purchases", True) and (item["kind"] != "companion" or flags.get("characters", True))


def available(shop, item):
    group = item.get("wardrobeCollection")
    return not item.get("hidden") and not item.get("archived") and (
        not group or any(c["id"] == group and not c.get("hidden") for c in shop.get("wardrobeCollections", []))
    )


def validate(shop: dict[str, Any]) -> dict[str, Any]:
    flags = shop.get("dressUp", {})
    switches = {"enabled", "purchases", "characters", "testOnly", "maintenance"}
    if not isinstance(flags, dict) or any(
        key != "testers" and (key not in switches or type(value) is not bool) for key, value in flags.items()
    ):
        raise BadRequest("Invalid dress-up controls.")
    testers = flags.get("testers", [])
    if not isinstance(testers, list) or len(testers) > 100 or not all(
        isinstance(key, str) and re.fullmatch("[a-f0-9]{64}", key) for key in testers
    ):
        raise BadRequest("Invalid test account list.")
    items = shop.get("items", [])
    if not isinstance(items, list) or len(items) > 2000:
        raise BadRequest("Invalid shop items.")
    seen = {it["id"] for it in BUILTIN}
    if shop.get("roomTheme", "cozy") not in ("cozy", "forest"):
        raise BadRequest("Unknown room theme.")
    if "store" in shop:
        check_store(shop["store"])
    groups = shop.get("wardrobeCollections", [])
    if not isinstance(groups, list) or len(groups) > 50:
        raise BadRequest("Invalid collections.")
    ids: set[str] = set()
    for group in groups:
        if not isinstance(group, dict):
            raise BadRequest("Invalid collection.")
        uid = group.get("id")
        names = group.get("names")
        if not isinstance(uid, str) or not re.fullmatch("[a-z0-9][a-z0-9-]{1,39}", uid) or uid in ids:
            raise BadRequest("Invalid or duplicate collection.")
        if not isinstance(names, dict) or not all(
            isinstance(names.get(k), str) and 0 < len(names[k].strip()) <= 40 for k in ("en", "km")
        ) or type(group.get("hidden", False)) is not bool:
            raise BadRequest("Invalid collection details.")
        ids.add(uid)
    free = {it["id"]: it for it in BUILTIN}
    models = set()
    for item in items:
        if not isinstance(item, dict) or not isinstance(item.get("id"), str) or item["id"] in seen:
            raise BadRequest("Invalid or duplicate item ID.")
        key = item["id"]
        seen.add(key)
        kind = item.get("kind")
        if not isinstance(kind, str) or kind not in SLOTS | {"freeze", "avatar", "banner", "frame", "furniture", "house"}:
            raise BadRequest("Unknown shop item type.")
        if kind not in SLOTS:
            if any(field in item for field in ("access", "wardrobeCollection", "archived")):
                raise BadRequest("Only dress-up items support access settings.")
            continue
        if not re.fullmatch("[a-z0-9][a-z0-9-]{1,39}", key):
            raise BadRequest("Invalid wardrobe ID.")
        if "wardrobeCollection" in item and (
            not isinstance(item["wardrobeCollection"], str) or item["wardrobeCollection"] not in ids
        ):
            raise BadRequest("Unknown wardrobe collection.")
        if any(type(item.get(k, False)) is not bool for k in ("hidden", "archived")):
            raise BadRequest("Invalid visibility.")
        value = item.get("value")
        if kind == "companion":
            if value not in MODELS or value in models:
                raise BadRequest("Unsupported or duplicate companion.")
            models.add(value)
        elif not isinstance(value, str) or not re.fullmatch("#[0-9a-fA-F]{6}", value):
            raise BadRequest("Unsupported colour.")
        if "style" in item and item["style"] not in STYLES.get(kind, ()):
            raise BadRequest("Unsupported clothing style.")
        price = item.get("price")
        access = item.get("access", "paid")
        if type(price) is not int or not ((access == "free" and price == 0) or (access == "paid" and 1 <= price <= 5000)):
            raise BadRequest("Invalid wardrobe access or price.")
        if access == "free" and available(shop, item) and not item.get("ages"):
            free[key] = item

    if "starter" not in shop:
        return {"version": 1, "items": BUILTIN}
    starter = shop["starter"]
    if not isinstance(starter, dict) or type(starter.get("version")) is not int or starter["version"] < 1:
        raise BadRequest("Invalid starter version.")
    slots = starter.get("slots")
    if not isinstance(slots, dict) or not REQUIRED <= slots.keys() <= SLOTS:
        raise BadRequest("Incomplete starter outfit.")
    for slot, key in slots.items():
        if not isinstance(key, str) or free.get(key, {}).get("kind") != slot:
            raise BadRequest("Every starter piece must be available, free and match its slot.")
    return {"version": starter["version"], "items": [free[key] for key in slots.values()]}


async def for_new_learner(db, learner: str) -> dict[str, Any]:
    row = await db.defaults.find_one({"_id": "shop"})
    try:
        shop = (row or {}).get("value") or {}
        return validate(shop if room_open(shop, learner) else {})
    except (BadRequest, AttributeError):
        return {"version": 1, "items": BUILTIN}


async def prepare_catalog(db, shop: dict[str, Any]) -> None:
    """Retain retired pieces for owners, even when an older editor deletes them."""
    validate(shop)
    previous = await db.defaults.find_one({"_id": "shop"})
    old = (previous or {}).get("value") or {}
    # Older catalog editors must not reopen a paused rollout.
    if "dressUp" in old and "dressUp" not in shop:
        shop["dressUp"] = old["dressUp"]
    if "store" in old and "store" not in shop:
        shop["store"] = old["store"]
    if old.get("starter") and "starter" not in shop:
        raise BadRequest("Select a replacement starter before removing the current one.")
    current = {it["id"]: it for it in shop.get("items", [])}
    for item in old.get("items") or []:
        if item.get("kind") not in SLOTS:
            continue
        replacement = current.get(item["id"])
        if replacement is None:
            retired = {**item, "hidden": True, "archived": True}
            retired.pop("wardrobeCollection", None)
            shop.setdefault("items", []).append(retired)
        elif replacement.get("kind") != item["kind"] or (item["kind"] == "companion" and replacement.get("value") != item["value"]):
            raise BadRequest("Do not reuse a wardrobe ID for another slot or character.")
    validate(shop)


async def can_choose(db, family_id: str, learner: str, model: str) -> bool:
    """Only catalogued models require an unlock. Pre-shop learners keep all models."""
    row = await db.defaults.find_one({"_id": "shop"})
    items = ((row or {}).get("value") or {}).get("items") or []
    listing = next((it for it in items if it.get("kind") == "companion" and it.get("value") == model), None)
    if not listing:
        return True
    profile = await db.learners.find_one({"familyId": family_id, "_id": learner}, {"starter": 1})
    if not profile:
        return False
    starter = profile.get("starter")
    if not starter or any(it["kind"] == "companion" and it["value"] == model for it in starter["items"]):
        return True
    record = await db.docs.find_one(
        {"familyId": family_id, "kind": "coinDevice", "key": f"{learner}:shop", "deletedAt": None},
        {"body.items": 1},
    )
    return (record or {}).get("body", {}).get("items", {}).get(listing["id"], 0) > 0
