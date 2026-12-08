"""The starter shop merges in without touching what the owner set."""

from app.repos import defaults as defaults_repo
from app.shop_starter import merge, starter_collections


def test_starter_has_four_collections_of_named_pictures():
    cols = starter_collections()
    assert [c["category"] for c in cols] == [
        "shop-koda-explorers",
        "shop-animals-of-cambodia",
        "shop-wonder-lab-friends",
        "shop-places-in-cambodia",
    ]
    assert sum(len(c["pictures"]) for c in cols) == 28
    assert all(not k.startswith("_") for c in cols for k in c)
    assert all(p["names"]["en"] and p["names"]["km"] for c in cols for p in c["pictures"].values())


def test_merge_adds_once_and_never_overwrites_the_owner():
    starter = starter_collections()
    value, added, names = merge(None, starter)
    assert value["enabled"] is True and "items" not in value
    assert len(added) == 4 and names == 28

    # The owner renames a collection, reprices it, names one picture their way, and hides the shop.
    value["enabled"] = False
    explorers = value["collections"][0]
    explorers["names"] = {"en": "My Koda", "km": "Koda ខ្ញុំ"}
    explorers["price"] = 99
    explorers["pictures"]["explorer-reader"] = {"names": {"en": "Bookworm"}, "price": 10}
    again, added2, names2 = merge(value, starter)
    assert (added2, names2) == ([], 0)
    assert again["enabled"] is False
    assert again["collections"][0]["names"]["en"] == "My Koda" and again["collections"][0]["price"] == 99
    assert again["collections"][0]["pictures"]["explorer-reader"] == {"names": {"en": "Bookworm"}, "price": 10}


def test_merge_keeps_a_collection_already_selling_the_same_category():
    mine = {"collections": [{"id": "col-mine", "category": "shop-animals-of-cambodia", "kind": "avatar", "price": 5}]}
    value, added, _ = merge(mine, starter_collections())
    assert "col-shop-animals-of-cambodia" not in added
    kept = next(c for c in value["collections"] if c["category"] == "shop-animals-of-cambodia")
    assert kept["id"] == "col-mine" and kept["price"] == 5
    assert kept["pictures"]["animal-kouprey"]["names"]["km"] == "គោព្រៃ"


async def test_seeding_twice_is_the_same_as_once(db):
    from app.shop_starter import main  # noqa: F401  (main opens its own client; the merge is what matters)

    value, _, _ = merge((await defaults_repo.all_defaults(db)).get("shop"), starter_collections())
    await defaults_repo.put(db, "shop", value, "test")
    second, added, names = merge((await defaults_repo.all_defaults(db)).get("shop"), starter_collections())
    assert (added, names) == ([], 0)
    assert len(second["collections"]) == 4
