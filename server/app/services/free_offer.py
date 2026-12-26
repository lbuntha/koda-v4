"""The free offer: a plan given for nothing, for as long as the operator says.

One `plan.freeOffer` setting, off until an operator turns it on. Two kinds:

* **new** — a family that joins between two dates gets the plan for some months,
  counted from the day it joined.
* **everyone** — every family without a paid plan gets it until the last day.

A family is given it the first time its entitlement is read, as an ordinary
subscription row with an end date. So it lapses, shows in Billing and is
extended by a payment like any other, and turning the offer off afterwards
never takes back what a family was already promised.
"""

import calendar
from datetime import date, datetime, time, timedelta
from typing import Any, Literal

from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import Field, ValidationError, model_validator

from app.models.common import Model, now
from app.plan_defaults import FREE_PLAN, LIVE_STATUSES
from app.repos import system as system_repo
from app.services.payway import CAMBODIA

SETTING = "plan.freeOffer"
#: What a subscription row given by the offer says about where it came from.
SOURCE = "offer"


class FreeOffer(Model):
    on: bool = False
    who: Literal["new", "everyone"] = "new"
    plan_id: str = Field(default="family", alias="planId", min_length=2, max_length=32)
    #: How long each new family gets. Not used for everyone: that ends on `until`.
    months: int = Field(default=3, ge=1, le=12)
    #: First and last day, in Cambodia. No last day: new families until it is turned off.
    start: date
    until: date | None = None

    @model_validator(mode="after")
    def _check(self) -> "FreeOffer":
        if self.plan_id == FREE_PLAN:
            raise ValueError("The Free plan is already free.")
        if self.until is None and self.who == "everyone":
            raise ValueError("An offer for everyone needs a last day.")
        if self.until and self.until < self.start:
            raise ValueError("The last day is before the first.")
        return self

    def opens(self) -> datetime:
        return datetime.combine(self.start, time.min, CAMBODIA)

    def closes(self) -> datetime | None:
        return datetime.combine(self.until + timedelta(days=1), time.min, CAMBODIA) if self.until else None

    def covers(self, moment: datetime) -> bool:
        closes = self.closes()
        return self.on and self.opens() <= moment and (closes is None or moment < closes)


def add_months(moment: datetime, months: int) -> datetime:
    """The same day some months later, or that month's last day."""
    year, month = divmod(moment.month - 1 + months, 12)
    year, month = moment.year + year, month + 1
    return moment.replace(year=year, month=month, day=min(moment.day, calendar.monthrange(year, month)[1]))


async def load(db: AsyncIOMotorDatabase) -> FreeOffer | None:
    """The offer while it is on, else nothing. An unreadable value is no offer."""
    raw = await system_repo.value_of(db, SETTING, "")
    if not raw:
        return None
    try:
        offer = FreeOffer.model_validate_json(raw)
    except ValidationError:
        return None
    return offer if offer.on else None


async def claim(
    db: AsyncIOMotorDatabase, family_id: str, row: dict[str, Any] | None
) -> dict[str, Any] | None:
    """Give a family with no live plan the offer, if it is theirs. Returns the row now in force."""
    if row is not None and (row.get("status") not in LIVE_STATUSES or row.get("planId") == FREE_PLAN):
        # Somebody decided this one by hand: an offer does not undo it.
        return None
    offer = await load(db)
    if offer is None or not await db.plans.find_one({"_id": offer.plan_id}, {"_id": 1}):
        return None

    at = now()
    if offer.who == "everyone":
        ends = offer.closes() if offer.covers(at) else None
    elif row is None:
        family = await db.families.find_one({"_id": family_id}, {"createdAt": 1})
        joined = (family or {}).get("createdAt")
        ends = add_months(joined, offer.months) if joined and offer.covers(joined) else None
    else:
        ends = None
    if ends is None or ends <= at:
        return None

    given = {
        "planId": offer.plan_id, "status": "trialing", "currentPeriodEnd": ends,
        "source": SOURCE, "note": None, "updatedBy": None, "updatedAt": at,
    }
    if row is None:
        await db.subscriptions.update_one(
            {"_id": family_id}, {"$setOnInsert": {**given, "createdAt": at}}, upsert=True
        )
    else:
        # Only over the row that was read: a payment landing meanwhile wins.
        await db.subscriptions.update_one(
            {"_id": family_id, "currentPeriodEnd": row.get("currentPeriodEnd")}, {"$set": given}
        )
    return await db.subscriptions.find_one({"_id": family_id})
