"""Plans, subscriptions and what a family may use.

Three audiences, three shapes of route:

* **A family** reads its own entitlements — no permission named, because the
  token decides whose they are. This is what the app draws its "Ask Koda is on
  the Family plan" notices from.
* **An operator** edits the plan catalogue and grants subscriptions. Behind
  `system:write`, the same right as the deployment switchboard, because this is
  the same job: running the service rather than running one family.
* **The tutor proxy** asks whether a family may use a feature. It holds the
  caller's own token, so it is answered by the same route the family uses.

There is no card processor here. A grant has an end date and lapses when it
passes — see `plan_defaults` for why that is the design and not an omission.
What a family *can* do is ask: `/billing/upgrade` records the plan they want, an
operator answers it with a grant, and when checkout exists it answers the same
request in the same place.
"""

import re
from datetime import datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from pydantic import Field

from app import notify_i18n
from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import Conflict, Forbidden, NotFound
from app.models.auth import Principal
from app.models.common import Model, now
from app.plan_defaults import DISCOUNT_DEFAULTS, FREE_PLAN, SOLD_FEATURE_IDS, SOLD_FEATURES, period_prices, price3_cents
from app.repos import families as families_repo
from app.repos import plans as plans_repo
from app.repos import subscriptions as subs_repo
from app.repos import upgrade_requests as wants_repo
from app.security import principal_can
from app.services import push as push_service
from app.services.entitlements import entitlements, is_live
from app.services.free_offer import add_months

router = APIRouter(prefix="/billing", tags=["billing"], dependencies=[AUTHENTICATED])

CanOperate = Annotated[Principal, Depends(require("system:write"))]
#: Asking to change the family's plan is a family-level act, so it sits with the
#: right that renames the family rather than with a billing right of its own. An
#: owner and a parent hold it; a caregiver and a child do not, which is correct
#: — a grandparent minding the tablet should not be able to order a plan.
CanBuy = Annotated[Principal, Depends(require("family:update"))]


class FeatureOut(Model):
    feature_id: str = Field(alias="featureId")
    label: str
    description: str


class PlanOut(Model):
    plan_id: str = Field(alias="planId")
    name: str
    description: str
    price_cents: int = Field(alias="priceCents")
    price3_cents: int = Field(alias="price3Cents")
    #: Percent less than paying three months at a time; `null` is not on sale.
    discount6: int | None = None
    discount12: int | None = None
    #: Months → cents, worked out from the three above.
    period_prices: dict[str, int | None] = Field(alias="periodPrices")
    currency: str
    learner_limit: int = Field(alias="learnerLimit")
    features: list[str]
    order: int
    koda_talk_minutes_per_day: int | None = Field(default=None, alias="kodaTalkMinutesPerDay")
    koda_writing_per_day: int | None = Field(default=None, alias="kodaWritingPerDay")


class PlanIn(Model):
    """A plan's numbers. Absent fields are left as they are."""

    name: str | None = Field(default=None, min_length=1, max_length=40)
    description: str | None = Field(default=None, max_length=200)
    price_cents: int | None = Field(default=None, ge=0, le=1_000_00, alias="priceCents")
    price3_cents: int | None = Field(default=None, ge=0, le=10_000_00, alias="price3Cents")
    # Explicit `null` is "not on sale"; an absent field is left as it is.
    discount6: int | None = Field(default=None, ge=0, le=90)
    discount12: int | None = Field(default=None, ge=0, le=90)
    learner_limit: int | None = Field(default=None, ge=1, le=100, alias="learnerLimit")
    features: list[str] | None = Field(default=None, max_length=50)
    order: int | None = Field(default=None, ge=0, le=1000)
    # Explicit `null` is "no limit"; an absent field is left as it is.
    koda_talk_minutes_per_day: int | None = Field(
        default=None, ge=0, le=24 * 60, alias="kodaTalkMinutesPerDay"
    )
    koda_writing_per_day: int | None = Field(default=None, ge=0, le=10_000, alias="kodaWritingPerDay")


class PlanCreate(PlanIn):
    plan_id: str = Field(min_length=2, max_length=32, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", alias="planId")


class EntitlementsOut(Model):
    plan_id: str = Field(alias="planId")
    plan_name: str = Field(alias="planName")
    description: str
    price_cents: int = Field(alias="priceCents")
    currency: str
    features: list[str]
    learner_limit: int = Field(alias="learnerLimit")
    learners_used: int = Field(alias="learnersUsed")
    koda_talk_minutes_per_day: int | None = Field(default=None, alias="kodaTalkMinutesPerDay")
    koda_writing_per_day: int | None = Field(default=None, alias="kodaWritingPerDay")
    can_add_learner: bool = Field(alias="canAddLearner")
    status: str
    renews_at: str | None = Field(default=None, alias="renewsAt")
    source: str | None = None


class UpgradeRequestOut(Model):
    plan_id: str = Field(alias="planId")
    plan_name: str = Field(alias="planName")
    months: int | None = None
    requested_at: str = Field(alias="requestedAt")


class UpgradeIn(Model):
    plan_id: str = Field(alias="planId")
    months: Literal[3, 6, 12] = 3


class PaymentOut(Model):
    reference: str = Field(validation_alias="_id")
    plan_name: str = Field(alias="planName")
    months: int = 1
    amount_cents: int = Field(alias="amountCents", gt=0)
    currency: str
    paid_at: datetime = Field(alias="paidAt")
    status: Literal["paid", "refunded"]
    sandbox: bool = False


class PaymentHistoryOut(Model):
    payments: list[PaymentOut]
    has_more: bool = Field(alias="hasMore")


class SubscriptionRow(Model):
    family_id: str = Field(alias="familyId")
    family_name: str = Field(alias="familyName")
    #: Who owns this family, so an operator can tell two "Smith Family" rows
    #: apart — and find the one belonging to an account they have the email for,
    #: which is the only handle anybody actually has when testing. Both, because
    #: a name is what somebody says on a support call and an address is what
    #: identifies the account: neither alone is enough to act on.
    owner_email: str | None = Field(default=None, alias="ownerEmail")
    owner_name: str | None = Field(default=None, alias="ownerName")
    plan_id: str = Field(alias="planId")
    plan_name: str = Field(alias="planName")
    status: str
    renews_at: str | None = Field(default=None, alias="renewsAt")
    learners_used: int = Field(alias="learnersUsed")
    learner_limit: int = Field(alias="learnerLimit")
    #: What is being honoured, which an expired row's `status` does not say.
    live: bool
    #: A plan this family has asked for and not been given. The reason an
    #: operator opens this screen at all, so it belongs on the row rather than
    #: behind a second call.
    wants_plan_id: str | None = Field(default=None, alias="wantsPlanId")
    wants_plan_name: str | None = Field(default=None, alias="wantsPlanName")
    wants_months: int | None = Field(default=None, alias="wantsMonths")
    #: Where the plan came from: "offer" was given free, not paid for.
    source: str | None = None
    requested_at: datetime | None = Field(default=None, alias="requestedAt")
    requested_by_name: str | None = Field(default=None, alias="requestedByName")
    requested_by_email: str | None = Field(default=None, alias="requestedByEmail")


class SubscriptionList(Model):
    subscriptions: list[SubscriptionRow]
    has_more: bool = Field(alias="hasMore")


class GrantIn(Model):
    plan_id: str = Field(alias="planId")
    status: Literal["active", "trialing", "cancelled", "past_due"] = "active"
    #: How long to grant it for. `None` never expires — for a school or a
    #: deployment's own account.
    months: int | None = Field(default=1, ge=0, le=120)
    note: str | None = Field(default=None, max_length=200)


def _plan_out(row: dict[str, Any]) -> PlanOut:
    return PlanOut(
        planId=row["_id"],
        name=row.get("name", row["_id"]),
        description=row.get("description", ""),
        priceCents=int(row.get("priceCents", 0)),
        price3Cents=price3_cents(row),
        discount6=row.get("discount6", DISCOUNT_DEFAULTS["discount6"]),
        discount12=row.get("discount12", DISCOUNT_DEFAULTS["discount12"]),
        periodPrices=period_prices(row),
        currency=row.get("currency", "USD"),
        learnerLimit=int(row.get("learnerLimit", 1)),
        features=list(row.get("features", [])),
        order=int(row.get("order", 100)),
        kodaTalkMinutesPerDay=row.get("kodaTalkMinutesPerDay"),
        kodaWritingPerDay=row.get("kodaWritingPerDay"),
    )


# ---- What this family may use -------------------------------------------


@router.get("/me")
async def my_entitlements(db: Db, p: CurrentPrincipal) -> EntitlementsOut:
    """What the caller may use — including the tutor proxy, which asks this.

    Operators are answered as staff: they run the deployment, they have no
    family to put on a plan, and they still have to be able to open Ask Koda
    and see what a paying family gets. It is the same right that already lets
    them grant a family the feature outright, two routes below.
    """
    return EntitlementsOut(
        **await entitlements(db, p.family_id, staff=principal_can(p, "system:write"))
    )


@router.get("/payments")
async def payment_history(
    db: Db, p: CanBuy, page: Annotated[int, Query(ge=1, le=1_000_000)] = 1
) -> PaymentHistoryOut:
    """Read confirmed payments for the family on the caller's session."""
    if not p.family_id:
        raise Forbidden("Payment history belongs to a family account.")

    page_size = 12
    rows = await (
        db.billing_payments.find(
            {"familyId": p.family_id, "status": {"$in": ["paid", "refunded"]}},
            {"planName": 1, "months": 1, "amountCents": 1, "currency": 1, "paidAt": 1, "status": 1, "source": 1},
        )
        .sort([("paidAt", -1), ("_id", -1)])
        .skip((page - 1) * page_size)
        .limit(page_size + 1)
        .to_list(length=page_size + 1)
    )
    return PaymentHistoryOut(
        payments=[
            PaymentOut.model_validate({**row, "sandbox": row.get("source") == "payway:sandbox"})
            for row in rows[:page_size]
        ],
        hasMore=len(rows) > page_size,
    )


@router.get("/plans")
async def plan_catalogue(db: Db, p: CurrentPrincipal) -> dict[str, Any]:
    """Every plan, and every feature a plan can carry.

    Readable by anyone signed in: a family being asked to upgrade has to be able
    to see what they would be buying, and none of it is a secret.
    """
    return {
        "plans": [_plan_out(row) for row in await plans_repo.listing(db)],
        "features": [
            FeatureOut(
                featureId=feature["featureId"],
                label=feature["label"],
                description=feature["description"],
            )
            for feature in sorted(SOLD_FEATURES, key=lambda f: f["order"])
        ],
    }


# ---- Asking for a plan ---------------------------------------------------


async def _want_out(db: Any, family_id: str) -> UpgradeRequestOut | None:
    """This family's outstanding ask, named rather than as a plan id."""
    row = await wants_repo.for_family(db, family_id)
    if not row:
        return None
    plan = await plans_repo.by_id(db, row["planId"])
    return UpgradeRequestOut(
        planId=row["planId"],
        # A plan deleted out from under a request still has to render, so the
        # id stands in for a name rather than blanking the card.
        planName=(plan or {}).get("name", row["planId"]),
        months=row.get("months"),
        requestedAt=row["requestedAt"].isoformat(),
    )


@router.get("/upgrade")
async def my_upgrade_request(db: Db, p: CurrentPrincipal) -> dict[str, Any]:
    """What this family has asked for, if anything.

    Read by anyone signed into the family rather than only by whoever asked: a
    second parent opening the plan card should see the ask already in flight,
    not an Upgrade button that would quietly overwrite it.
    """
    if not p.family_id:
        return {"request": None}
    return {"request": await _want_out(db, p.family_id)}


@router.post("/upgrade")
async def request_upgrade(body: UpgradeIn, db: Db, p: CanBuy) -> dict[str, Any]:
    """Ask to be put on a plan.

    Records the want and nothing else — no entitlement moves here. That is the
    point: until a card is charged or an operator agrees, a family asking for
    the Family plan must not be *on* the Family plan, and a route that both
    took the request and granted it would be one refactor away from being free
    Ask Koda for anybody who clicks.
    """
    if not p.family_id:
        raise Conflict("An operator account has no family to put on a plan.", "no_family")

    plan = await plans_repo.by_id(db, body.plan_id)
    if not plan:
        raise NotFound("No such plan.")
    if body.plan_id == FREE_PLAN:
        # Free is where a lapsed subscription lands by itself, so there is
        # nothing to ask for. Cancelling is `DELETE` on the grant, not this.
        raise Conflict("Free is what a plan falls back to; there is nothing to ask for.", "free_plan")

    state = await entitlements(db, p.family_id)
    # A plan that ends can be asked for again: the months are added to its end.
    if state["planId"] == body.plan_id and not state["renewsAt"]:
        raise Conflict(f"This family is already on {plan.get('name', body.plan_id)}.", "already_on_plan")

    await wants_repo.want(db, p.family_id, plan_id=body.plan_id, months=body.months, actor_id=p.subject_id)
    return {"request": await _want_out(db, p.family_id)}


@router.delete("/upgrade", status_code=204)
async def withdraw_upgrade(db: Db, p: CanBuy) -> None:
    """Changed their mind. Deleting an ask nobody made is not an error."""
    if p.family_id:
        await wants_repo.clear(db, p.family_id)


# ---- Running the catalogue ----------------------------------------------


@router.patch("/plans/{plan_id}")
async def edit_plan(plan_id: str, body: PlanIn, db: Db, p: CanOperate) -> PlanOut:
    patch = body.model_dump(by_alias=True, exclude_unset=True)
    if patch.get("price3Cents", 0) is None:
        del patch["price3Cents"]
    if "price3Cents" in patch:
        patch["priceCents"] = round(patch["price3Cents"] / 3)
    elif patch.get("priceCents") is not None:
        patch["price3Cents"] = patch["priceCents"] * 3
    if "features" in patch:
        # A plan may only promise what something enforces.
        unknown = set(patch["features"]) - SOLD_FEATURE_IDS
        if unknown:
            raise Conflict(f"No such feature: {', '.join(sorted(unknown))}.", "unknown_feature")
        patch["features"] = sorted(set(patch["features"]))
    if plan_id == FREE_PLAN and patch.get("features"):
        # The floor every lapsed subscription falls back to. A free plan that
        # includes a paid feature means nobody ever needs to subscribe.
        raise Conflict("The free plan cannot include paid features.", "free_plan_features")

    row = await plans_repo.update(db, plan_id, patch)
    if not row:
        raise NotFound("No such plan.")
    return _plan_out(row)


@router.post("/plans", status_code=201)
async def add_plan(body: PlanCreate, db: Db, p: CanOperate) -> PlanOut:
    """A fourth plan — a school tier, an annual price.

    Safe to allow because a plan is only a price, a limit and a set of features
    the code already enforces; there is no way to express one nothing honours.
    """
    if await plans_repo.by_id(db, body.plan_id):
        raise Conflict("A plan with that id already exists.", "plan_exists")
    features = sorted(set(body.features or []))
    unknown = set(features) - SOLD_FEATURE_IDS
    if unknown:
        raise Conflict(f"No such feature: {', '.join(sorted(unknown))}.", "unknown_feature")

    price = body.price3_cents if body.price3_cents is not None else (body.price_cents or 0) * 3
    await plans_repo.seed_default(
        db,
        {
            "planId": body.plan_id,
            "name": body.name or body.plan_id.title(),
            "description": body.description or "",
            "priceCents": round(price / 3),
            "price3Cents": price,
            **{
                field: getattr(body, field) if field in body.model_fields_set else usual
                for field, usual in DISCOUNT_DEFAULTS.items()
            },
            "currency": "USD",
            "learnerLimit": body.learner_limit or 1,
            "features": features,
            "order": body.order if body.order is not None else 100,
            # Unset means "not in this plan", never "no limit": a new plan must
            # not start paying for unlimited talking by omission.
            "kodaTalkMinutesPerDay": body.koda_talk_minutes_per_day
            if "koda_talk_minutes_per_day" in body.model_fields_set
            else 0,
            "kodaWritingPerDay": body.koda_writing_per_day
            if "koda_writing_per_day" in body.model_fields_set
            else 0,
        },
    )
    row = await plans_repo.by_id(db, body.plan_id)
    assert row is not None
    return _plan_out(row)


# ---- Granting a subscription --------------------------------------------


@router.get("/subscriptions")
async def subscription_listing(
    db: Db,
    p: CanOperate,
    query: str = Query(default="", max_length=80),
    limit: int = Query(default=50, ge=1, le=200),
    page: int = Query(default=1, ge=1, le=1_000_000),
    view: Literal["all", "pending"] = "all",
) -> SubscriptionList:
    """List families or the pending request queue, with bounded page lookups."""
    needle = query.strip()
    pattern = {"$regex": re.escape(needle), "$options": "i"} if needle else None
    offset = (page - 1) * limit
    if view == "pending":
        pending = await wants_repo.pending_page(db, pattern=pattern, offset=offset, limit=limit + 1)
        family_rows = [row["family"] for row in pending[:limit]]
        wants = {row["_id"]: row for row in pending[:limit]}
        has_more = len(pending) > limit
    else:
        selector: dict[str, Any] = {}
        if pattern:
            owner_ids = await db.users.distinct(
                "_id", {"$or": [{"email": pattern}, {"displayName": pattern}]}
            )
            selector["$or"] = [{"name": pattern}, {"ownerId": {"$in": owner_ids}}]
        family_rows = await (
            db.families.find(selector)
            .sort([("createdAt", -1), ("_id", -1)])
            .skip(offset)
            .limit(limit + 1)
            .to_list(length=limit + 1)
        )
        has_more = len(family_rows) > limit
        family_rows = family_rows[:limit]
        wants = await wants_repo.listing(db, [row["_id"] for row in family_rows])

    if not family_rows:
        return SubscriptionList(subscriptions=[], hasMore=False)

    family_ids = [row["_id"] for row in family_rows]
    subscriptions = await subs_repo.listing(db, family_ids)
    plan_ids = {FREE_PLAN} | {
        row["planId"] for row in [*subscriptions.values(), *wants.values()] if row.get("planId")
    }
    plans = {
        row["_id"]: row for row in await db.plans.find({"_id": {"$in": list(plan_ids)}}).to_list(length=len(plan_ids))
    }
    user_ids = {row["ownerId"] for row in family_rows if row.get("ownerId")} | {
        row["requestedBy"] for row in wants.values() if row.get("requestedBy")
    }
    users = {
        row["_id"]: row
        for row in await db.users.find(
            {"_id": {"$in": list(user_ids)}}, {"email": 1, "displayName": 1}
        ).to_list(length=len(user_ids))
    } if user_ids else {}
    counts = await db.learners.aggregate([
        {"$match": {"familyId": {"$in": family_ids}}},
        {"$group": {"_id": "$familyId", "count": {"$sum": 1}}},
    ]).to_list(length=len(family_ids))
    learners_used = {row["_id"]: row["count"] for row in counts}
    free = plans.get(FREE_PLAN, {})

    out: list[SubscriptionRow] = []
    for family in family_rows:
        family_id = family["_id"]
        row = subscriptions.get(family_id, {})
        plan_id = row.get("planId", FREE_PLAN)
        named = plans.get(plan_id)
        effective = (named if is_live(row) else None) or free
        ends = row.get("currentPeriodEnd")
        want = wants.get(family_id, {})
        wants_plan_id = want.get("planId")
        owner = users.get(family.get("ownerId"), {})
        requester = users.get(want.get("requestedBy"), {})
        out.append(
            SubscriptionRow(
                familyId=family_id,
                familyName=family.get("name", "Family"),
                ownerEmail=owner.get("email"),
                ownerName=owner.get("displayName"),
                planId=plan_id,
                planName=(named or {}).get("name", "Free"),
                status=row.get("status", "none"),
                renewsAt=ends.isoformat() if ends else None,
                learnersUsed=learners_used.get(family_id, 0),
                learnerLimit=int(effective.get("learnerLimit", 1)),
                live=effective.get("_id", FREE_PLAN) != FREE_PLAN,
                wantsPlanId=wants_plan_id,
                wantsPlanName=plans.get(wants_plan_id, {}).get("name", wants_plan_id),
                wantsMonths=want.get("months"),
                source=row.get("source"),
                requestedAt=want.get("requestedAt"),
                requestedByName=requester.get("displayName"),
                requestedByEmail=requester.get("email"),
            )
        )
    return SubscriptionList(subscriptions=out, hasMore=has_more)


@router.put("/subscriptions/{family_id}")
async def grant(
    family_id: str, body: GrantIn, db: Db, p: CanOperate, tasks: BackgroundTasks
) -> SubscriptionRow:
    """Put a family on a plan for a number of months, or take them off one."""
    family = await families_repo.by_id(db, family_id)
    if not family:
        raise NotFound("No such family.")
    plan = await plans_repo.by_id(db, body.plan_id)
    if not plan:
        raise NotFound("No such plan.")

    # `months=0` or no months means open-ended: granted until somebody says
    # otherwise, which is what a deployment's own account wants.
    ends: datetime | None = None
    if body.months:
        since = now()
        want = await wants_repo.for_family(db, family_id)
        held = await subs_repo.for_family(db, family_id)
        if (
            want and held and is_live(held) and held.get("currentPeriodEnd")
            and want["planId"] == held["planId"] == body.plan_id
        ):
            # They asked for more of the plan they are on: it is added to what is left.
            since = held["currentPeriodEnd"]
        ends = add_months(since, body.months)

    await subs_repo.set_plan(
        db,
        family_id,
        plan_id=body.plan_id,
        status=body.status,
        current_period_end=ends,
        actor_id=p.subject_id,
        note=body.note,
    )
    # An operator putting the family on the plan they asked for has answered the
    # request, so it stops being outstanding. A grant onto some *other* plan is
    # left alone: that is a different conversation, and the ask is the record of
    # what the family actually wanted.
    asked = await wants_repo.answer(db, family_id, body.plan_id)
    if asked:
        # The family asked, and somebody answered. An account kind: it is about
        # a request *they* made, it carries no preference, and the alternative
        # is a parent checking the plan screen every day to find out.
        #
        # Only for the plan they actually asked for — a grant onto some other
        # plan is a different conversation, which is the same reason the ask
        # above is left standing in that case.
        language = await notify_i18n.language_of_family(db, family_id)
        decided = {"decision": notify_i18n.phrase(language, "approved")}
        title, note = await push_service.wording(db, "plan.request_decided", decided, language=language)
        tasks.add_task(
            push_service.send,
            db,
            to=push_service.Recipient(
                family_id=family_id, user_id=asked.get("requestedBy")
            ),
            kind="plan.request_decided",
            title=title,
            body=note,
            path="/billing",
        )
        from app.services import email_notify

        requester = asked.get("requestedBy")
        tasks.add_task(
            email_notify.send,
            db,
            kind="plan.request_decided",
            values=decided,
            family_id=family_id,
            user_ids=[requester] if requester else None,
            path="/billing",
        )

    state = await entitlements(db, family_id)
    return SubscriptionRow(
        familyId=family_id,
        familyName=family.get("name", "Family"),
        planId=body.plan_id,
        planName=plan.get("name", body.plan_id),
        status=state["status"],
        renewsAt=ends.isoformat() if ends else None,
        learnersUsed=state["learnersUsed"],
        learnerLimit=state["learnerLimit"],
        live=state["planId"] != FREE_PLAN,
    )
