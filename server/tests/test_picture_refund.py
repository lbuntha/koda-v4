"""Picture sets left the Shop: what a child paid comes back once, and only what they paid."""

from app.services import picture_refund
from app.services.picture_refund import PAID_KEY, WHY, owed
from tests.test_coin_ledger import auth, doc, family_with_child
from tests.test_shop_buy import buy, rich


def bought(ref, coins, why="shop"):
    return {"at": "2026-12-10T08:00:00Z", "coins": coins, "why": why, "ref": ref}


async def give(db, learner, body):
    """A child's shop record as an older version of Koda left it."""
    row = await db.learners.find_one({"_id": learner})
    await db.docs.insert_one({
        "familyId": row["familyId"], "kind": "coinDevice", "key": f"{learner}:shop", "learnerId": learner,
        "rev": 3, "serverSeq": 1, "deletedAt": None, "body": body,
    })


def test_what_is_owed():
    history = [bought("art:fox", -120), bought("art:cat", 0, "gift"), bought("frame-sky", -250)]
    items = {"art:fox": 1, "art:cat": 1, "frame-sky": 1, "art:owl": 1, "banner-fishing": 1}
    body = {"spent": 2000, "history": history, "items": items}
    # Paid for the fox, given the cat, the owl at the owner's price, the banner at the first price.
    assert owed([body], {"art:owl": 80}) == 120 + 80 + picture_refund.FIRST_PRICE
    assert owed([{**body, "spent": 200}], {}) == 200  # never more than was ever spent
    assert owed([{"spent": 500, "items": {"look-royal-hat": 1}}], {}) == 0


async def test_every_child_is_refunded_once(client, signup_body, db):
    _, mia, child = await family_with_child(client, signup_body)
    _, sam, other = await family_with_child(client, signup_body, email="sam@example.com")
    await rich(client, child, mia, earned=600)
    await rich(client, other, sam, earned=600)
    await give(db, mia, {"earned": 0, "spent": 420, "items": {"art:fox": 1, "banner-fishing": 1},
                         "bought": {"art:fox": 1}, "history": [bought("art:fox", -120)]})

    assert await picture_refund.refund_all(db) == (1, 420)
    assert await picture_refund.refund_all(db) == (0, 0)

    record = await doc(client, auth(child), f"{mia}:shop")
    assert record["rev"] == 4  # a new revision, so the child's phone takes it
    body = record["body"]
    assert (body["earned"], body["spent"], body["paid"][PAID_KEY]) == (420, 420, "*")
    assert (body["history"][-1]["why"], body["history"][-1]["coins"]) == (WHY, 420)
    assert await db.docs.count_documents({"key": f"{sam}:shop"}) == 0
    # The coins are real again: 600 to spend.
    assert (await buy(client, auth(child), mia, "scooter-sky")).status_code == 200


async def test_an_owners_set_price_is_used_when_history_forgot(client, signup_body, db):
    _, mia, _ = await family_with_child(client, signup_body)
    await db.art_images.insert_many([{"id": "robot", "category": "lab"}, {"id": "planet", "category": "lab"}])
    await db.defaults.insert_one({"_id": "shop", "value": {"collections": [
        {"id": "c", "category": "lab", "kind": "avatar", "price": 90, "pictures": {"robot": {"price": 40}}},
    ]}})
    await give(db, mia, {"earned": 0, "spent": 900, "items": {"art:robot": 1, "art:planet": 1}, "history": []})
    assert await picture_refund.refund_all(db) == (1, 130)
