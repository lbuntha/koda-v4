"""Parent rewards: a child meets a goal, a parent gives a reward.

Four goals, each judged on the child's own local day from what the devices
already sync: ``plan`` (most of today's plan ticked), ``time`` (studied until
the daily limit), ``careful`` (a whole day with few mistakes) and ``days``
(a run of practice days). Koda's admin sets the numbers, the rewards and which
plans have them (deployment rule ``shop.rewards``); a parent may switch a goal
off, hide a reward or add their own, per child (``reward_settings``).

A met goal is a *win* (``reward_wins``, one per child, goal and day). Koda tells
the parents; a parent answers with a reward or "not now". No coins move.
Online only: the server judges, so a child cannot claim a goal.
"""

import secrets
from datetime import date, timedelta
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app import notify_i18n
from app.errors import AppError
from app.models.common import now
from app.plan_defaults import FREE_PLAN
from app.repos import events as events_repo
from app.repos import learners, memberships
from app.repos import system as system_repo
from app.services import entitlements, push, shop
from app.services.coin_ledger import HISTORY_KEPT, num
from app.services.streaks import run_length
from app.services.study_schedule import study_day

KIND = "family.reward_ask"
SHOWN_FOR = timedelta(days=7)
MAX_OWN = 5
GOALS = ("plan", "time", "careful", "days")

#: The rewards a deployment starts with: the same list as the app's `REWARDS_DEFAULTS`.
SHIPPED: list[dict[str, Any]] = [
    {"id": "cartoon", "name": {"en": "30 min cartoon", "km": "មើលតុក្កតា ៣០ នាទី"}},
    {"id": "story", "name": {"en": "Bedtime story", "km": "និទានរឿងមុនគេង"}},
    {"id": "movie", "name": {"en": "Pick a movie", "km": "រើសរឿងមើលម្តង"}},
    {"id": "icecream", "name": {"en": "Ice cream", "km": "ការ៉េម"}},
]

#: Each goal's numbers, as the app's `GOALS_DEFAULTS`.
SHIPPED_GOALS: dict[str, dict[str, Any]] = {
    "plan": {"on": True, "percent": 70, "coins": 20},
    "time": {"on": True, "coins": 20},
    "careful": {"on": True, "mistakes": 5, "answers": 20, "coins": 30},
    "days": {"on": True, "days": 5, "coins": 50},
}

_KM_DIGITS = str.maketrans("0123456789", "០១២៣៤៥៦៧៨៩")

#: What the parent's notification says the child did.
GOAL_TEXT = {
    "en": {
        "plan": "Finished {percent}% of today's plan",
        "time": "Studied until today's time was up",
        "careful": "Fewer than {mistakes} mistakes all day",
        "days": "Practised {days} days in a row",
    },
    "km": {
        "plan": "ធ្វើបាន {percent}% នៃផែនការថ្ងៃនេះ",
        "time": "រៀនរហូតដល់អស់ម៉ោងថ្ងៃនេះ",
        "careful": "ខុសតិចជាង {mistakes} ដង ពេញមួយថ្ងៃ",
        "days": "រៀន {days} ថ្ងៃជាប់ៗគ្នា",
    },
}


def _whole(value: Any, default: int, low: int, high: int) -> int:
    n = num(value)
    return min(high, max(low, int(n))) if n else default


def _rule(shop_rule: dict[str, Any]) -> dict[str, Any]:
    raw = shop_rule.get("rewards") if isinstance(shop_rule.get("rewards"), dict) else {}
    listed = raw.get("list") if isinstance(raw.get("list"), list) else SHIPPED
    clean = [
        {"id": r["id"], "name": r.get("name") or {}} for r in listed if isinstance(r, dict) and isinstance(r.get("id"), str) and r["id"]
    ]
    given = raw.get("goals") if isinstance(raw.get("goals"), dict) else {}
    goals: dict[str, dict[str, Any]] = {}
    for gid in GOALS:
        g = given.get(gid) if isinstance(given.get(gid), dict) else {}
        goals[gid] = {"on": g.get("on") is not False}
        shipped = SHIPPED_GOALS[gid]["coins"]
        goals[gid]["coins"] = min(1000, max(0, int(num(g["coins"])))) if "coins" in g and num(g["coins"]) >= 0 else shipped
    goals["plan"]["percent"] = _whole((given.get("plan") or {}).get("percent"), 70, 10, 100)
    careful = given.get("careful") or {}
    goals["careful"]["mistakes"] = _whole(careful.get("mistakes"), 5, 1, 100)
    goals["careful"]["answers"] = _whole(careful.get("answers"), 20, 1, 1000)
    goals["days"]["days"] = _whole((given.get("days") or {}).get("days"), 5, 2, 60)
    return {"free": raw.get("free") is not False, "paid": raw.get("paid") is not False, "list": clean, "goals": goals}


async def rule_of(db: AsyncIOMotorDatabase) -> dict[str, Any]:
    return _rule((await shop.rules(db, "shop"))["shop"])


async def _on_for(db: AsyncIOMotorDatabase, family_id: str, rule: dict[str, Any]) -> bool:
    plan, _ = await entitlements.effective_plan(db, family_id)
    return rule["paid"] if plan.get("id", FREE_PLAN) != FREE_PLAN else rule["free"]


async def settings_of(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> dict[str, Any]:
    row = await db.reward_settings.find_one({"familyId": family_id, "learnerId": learner}) or {}
    return {
        "off": bool(row.get("off")),
        "hidden": list(row.get("hidden") or []),
        "own": [{"id": r["id"], "name": r["name"]} for r in row.get("own") or [] if isinstance(r, dict) and r.get("id")],
        "goalsOff": [g for g in row.get("goalsOff") or [] if g in GOALS],
    }


def rewards_from(rule: dict[str, Any], mine: dict[str, Any]) -> list[dict[str, Any]]:
    """What a parent can give this child: Koda's (not hidden), then the parent's own."""
    out = [{"id": r["id"], "name": r["name"], "own": False} for r in rule["list"] if r["id"] not in mine["hidden"]]
    return out + [{"id": r["id"], "name": r["name"], "own": True} for r in mine["own"]]


def goals_on(rule: dict[str, Any], mine: dict[str, Any]) -> list[str]:
    return [g for g in GOALS if rule["goals"][g]["on"] and g not in mine["goalsOff"]]


async def local_today(db: AsyncIOMotorDatabase, family_id: str) -> str:
    """The family's own date, from the offset its devices last reported (UTC when none)."""
    offset = await events_repo.latest_tz_offset(db, family_id) or 0
    return (now() + timedelta(minutes=offset)).date().isoformat()


async def daily_cap(db: AsyncIOMotorDatabase, family_id: str, learner: str, day: str) -> int | None:
    """The child's minutes a day: the grown-up's limit or the Free plan's, whichever is smaller; None for none.

    As `effectiveCap` in `src/lib/sessionTime.ts`.
    """
    caps: list[int] = []
    doc = await db.docs.find_one(
        {"familyId": family_id, "kind": "childSettings", "key": learner, "deletedAt": None}, {"body": 1}
    )
    parent = study_day((doc or {}).get("body") or {}, date.fromisoformat(day)).get("sessionMinutes")
    if isinstance(parent, int) and not isinstance(parent, bool) and parent > 0:
        caps.append(parent)
    plan, _ = await entitlements.effective_plan(db, family_id)
    if plan.get("id", FREE_PLAN) == FREE_PLAN:
        free = str(await system_repo.value_of(db, "plan.freeMinutes", "15"))
        if free.isdigit() and int(free) > 0:
            caps.append(int(free))
    return min(caps) if caps else None


def _plan_key(step: dict[str, Any]) -> str:
    """As `stepKey` in `src/lib/todayPlan.ts`."""
    if step.get("ref"):
        return f"lesson:{step['ref']}"
    if step.get("kind") == "read":
        return f"read:{step.get('bookId') or ''}"
    return str(step.get("kind"))


async def progress(
    db: AsyncIOMotorDatabase, family_id: str, learner: str, day: str, rule: dict[str, Any], *, today: str
) -> dict[str, dict[str, Any]]:
    """Where the child stands on each goal on one of their days."""
    goals = rule["goals"]
    out: dict[str, dict[str, Any]] = {}

    plan_doc = await db.docs.find_one({"familyId": family_id, "kind": "todayPlan", "key": learner, "deleted": {"$ne": True}}, {"body": 1})
    body = (plan_doc or {}).get("body") or {}
    steps = body.get("steps") if body.get("day") == day and isinstance(body.get("steps"), list) else []
    done_map = body.get("done") if isinstance(body.get("done"), dict) else {}
    # A phone may swap a plan's book for another and tick that one; the server's
    # copy keeps the first book. So a reading step counts any book read.
    read_done = sum(1 for k in done_map if isinstance(k, str) and k.startswith("read:"))
    done = 0
    for st in (x for x in steps if isinstance(x, dict)):
        if st.get("kind") == "read":
            if read_done:
                read_done -= 1
                done += 1
        elif _plan_key(st) in done_map:
            done += 1
    total = len(steps)
    out["plan"] = {
        "met": total > 0 and done * 100 >= goals["plan"]["percent"] * total,
        "done": done,
        "total": total,
        "percent": goals["plan"]["percent"],
    }

    base = {"familyId": family_id, "learnerId": learner, "localDay": day}
    limit = await db.events.find_one({**base, "type": "daily_limit_reached"}, {"_id": 1})
    cap = await daily_cap(db, family_id, learner, day)
    play = await db.docs.find_one({"familyId": family_id, "kind": "playTime", "key": learner}, {"body": 1})
    play_body = (play or {}).get("body") or {}
    devices = play_body.get("devices") if play_body.get("day") == day and isinstance(play_body.get("devices"), dict) else {}
    minutes = int(sum(num(v) for v in devices.values()) // 60)
    out["time"] = {"met": limit is not None or (cap is not None and minutes >= cap), "minutes": minutes, "cap": cap}

    answers = await db.events.count_documents({**base, "type": "answer_submitted"})
    wrong = await db.events.count_documents({**base, "type": "answer_submitted", "correct": False})
    careful = goals["careful"]
    out["careful"] = {
        "met": day < today and answers >= careful["answers"] and wrong < careful["mistakes"],
        "answers": answers,
        "mistakes": wrong,
        "minAnswers": careful["answers"],
        "maxMistakes": careful["mistakes"],
        "dayOver": day < today,
    }

    need = goals["days"]["days"]
    days = await events_repo.practice_days(db, family_id, learner, limit=120)
    run = run_length([d for d in days if d <= day], today=day) if day in days else 0
    out["days"] = {"met": run > 0 and run % need == 0, "run": run, "need": need}
    return out


def _win_out(row: dict[str, Any]) -> dict[str, Any]:
    stamp = lambda v: v.isoformat() if v else None  # noqa: E731
    return {
        "id": row["_id"],
        "goal": row["goal"],
        "day": row["day"],
        "status": row["status"],
        "reward": row.get("reward"),
        "coins": int(num(row.get("coins"))),
        "at": stamp(row.get("createdAt")),
        "answeredAt": stamp(row.get("answeredAt")),
    }


async def _tell_parents(db: AsyncIOMotorDatabase, family_id: str, learner: str, goal: str, rule: dict[str, Any], row_id: str) -> None:
    child = await learners.by_id(db, learner, family_id)
    lang = await notify_i18n.language_of_family(db, family_id)
    numbers = {
        "percent": rule["goals"]["plan"]["percent"],
        "mistakes": rule["goals"]["careful"]["mistakes"],
        "days": rule["goals"]["days"]["days"],
    }
    text = GOAL_TEXT.get(lang, GOAL_TEXT["en"])[goal].format(**numbers)
    if lang == "km":
        text = text.translate(_KM_DIGITS)
    values = {"learner": (child or {}).get("displayName") or "Your child", "goal": text}
    title, body = await push.wording(db, KIND, values, family_id=family_id, language=lang)
    await push.send(
        db,
        to=push.Recipient(family_id=family_id),
        kind=KIND,
        title=title,
        body=body,
        path=f"/children/{learner}",
        tag=f"reward:{row_id}",
    )


async def _pay(db: AsyncIOMotorDatabase, family_id: str, learner: str, coins: int, goal: str) -> None:
    """Koda's coins for a goal, onto the child's server record (compare-and-set, as buying)."""
    for _ in range(4):
        rows = await shop.records(db, family_id, learner)
        mine = next((r for r in rows if r.get("key") == shop.shop_key(learner)), None)
        body = dict((mine or {}).get("body") or {})
        body["earned"] = num(body.get("earned")) + coins
        body["spent"] = num(body.get("spent"))
        entry = {"at": shop._stamp(), "coins": coins, "why": "goal", "ref": goal}
        body["history"] = [*(body.get("history") or []), entry][-HISTORY_KEPT:]
        if await shop._save(db, family_id, learner, mine, body) is not None:
            return
    raise AppError(503, "busy", "The coins are busy. Try again.")


async def check(db: AsyncIOMotorDatabase, family_id: str, learner: str, days: list[str]) -> list[str]:
    """Record a win for every goal met on these days (once each) and tell the parents. Returns the new win ids."""
    rule = await rule_of(db)
    if not await _on_for(db, family_id, rule):
        return []
    mine = await settings_of(db, family_id, learner)
    wanted = goals_on(rule, mine)
    if mine["off"] or not wanted:
        return []
    if not await memberships.for_family(db, family_id):
        return []
    today = await local_today(db, family_id)
    oldest = (date.fromisoformat(today) - timedelta(days=6)).isoformat()
    made: list[str] = []
    for day in sorted({d for d in days if isinstance(d, str) and oldest <= d <= today}):
        stand = await progress(db, family_id, learner, day, rule, today=today)
        for goal in wanted:
            if not stand[goal]["met"]:
                continue
            row = {
                "_id": "rww_" + secrets.token_hex(10),
                "familyId": family_id,
                "learnerId": learner,
                "goal": goal,
                "day": day,
                "status": "waiting",
                "reward": None,
                "coins": rule["goals"][goal]["coins"],
                "createdAt": now(),
                "answeredAt": None,
            }
            try:
                await db.reward_wins.insert_one(row)
            except DuplicateKeyError:
                continue
            made.append(row["_id"])
            if row["coins"]:
                await _pay(db, family_id, learner, row["coins"], goal)
            await _tell_parents(db, family_id, learner, goal, rule, row["_id"])
    return made


async def after_sync(db: AsyncIOMotorDatabase, family_id: str, touched: set[tuple[str, str]]) -> None:
    """Background, after an upload: check the days a child's new events and plan ticks fell on."""
    by_learner: dict[str, set[str]] = {}
    for learner, day in touched:
        if learner and day:
            by_learner.setdefault(learner, set()).add(day)
    for learner, days in by_learner.items():
        await check(db, family_id, learner, sorted(days))


async def view(db: AsyncIOMotorDatabase, family_id: str, learner: str, day: str | None) -> dict[str, Any]:
    """The child's goals on their day, what can be given, and the week's wins."""
    rule = await rule_of(db)
    mine = await settings_of(db, family_id, learner)
    enabled = await _on_for(db, family_id, rule) and not mine["off"]
    today = await local_today(db, family_id)
    day = day if isinstance(day, str) and len(day) == 10 else today
    goals: list[dict[str, Any]] = []
    if enabled:
        yesterday = (date.fromisoformat(day) - timedelta(days=1)).isoformat()
        await check(db, family_id, learner, [day, yesterday])
        stand = await progress(db, family_id, learner, day, rule, today=max(today, day))
        goals = [
            {"id": g, "coins": rule["goals"][g]["coins"], **stand[g]}
            for g in goals_on(rule, mine)
            if not (g == "time" and stand[g]["cap"] is None and not stand[g]["met"])
        ]
    since = now() - SHOWN_FOR
    rows = db.reward_wins.find({"learnerId": learner, "familyId": family_id, "createdAt": {"$gt": since}}).sort("createdAt", -1)
    return {
        "enabled": enabled,
        "day": day,
        "goals": goals,
        "rewards": rewards_from(rule, mine) if enabled else [],
        "wins": [_win_out(r) async for r in rows],
    }


async def answer(
    db: AsyncIOMotorDatabase, family_id: str, learner: str, win_id: str, *, give: str | None, by: str
) -> dict[str, Any] | None:
    """A parent gives a reward for a waiting win, or says not now. None when it was not waiting."""
    reward = None
    if give is not None:
        rule = await rule_of(db)
        found = next((r for r in rewards_from(rule, await settings_of(db, family_id, learner)) if r["id"] == give), None)
        if found is None:
            raise shop.Refused("no_reward", "That reward is not there.")
        reward = {"id": found["id"], "name": found["name"]}
    row = await db.reward_wins.find_one_and_update(
        {"_id": win_id, "familyId": family_id, "learnerId": learner, "status": "waiting", "createdAt": {"$gt": now() - SHOWN_FOR}},
        {"$set": {"status": "given" if reward else "notNow", "reward": reward, "answeredAt": now(), "answeredBy": by}},
        return_document=True,
    )
    return None if row is None else {"win": _win_out(row)}


async def save_settings(db: AsyncIOMotorDatabase, family_id: str, learner: str, change: dict[str, Any]) -> dict[str, Any]:
    await db.reward_settings.update_one(
        {"familyId": family_id, "learnerId": learner},
        {"$set": {**change, "updatedAt": now()}},
        upsert=True,
    )
    return await settings_of(db, family_id, learner)


async def week_of(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> dict[str, int]:
    """Goals reached and rewards given in the last 7 days."""
    since = now() - timedelta(days=7)
    base = {"familyId": family_id, "learnerId": learner, "createdAt": {"$gt": since}}
    return {
        "won": await db.reward_wins.count_documents(base),
        "given": await db.reward_wins.count_documents({**base, "status": "given"}),
    }


async def sweep(db: AsyncIOMotorDatabase, at: Any = None) -> dict[str, int]:
    """Hourly: a day with few mistakes is only known once it is over, so look back at recent days."""
    moment = at or now()
    utc = moment.date()
    days = [(utc - timedelta(days=n)).isoformat() for n in (2, 1)]
    pipeline = [
        {"$match": {"type": "answer_submitted", "localDay": {"$in": days}}},
        {"$group": {"_id": {"f": "$familyId", "l": "$learnerId"}, "days": {"$addToSet": "$localDay"}}},
    ]
    made = 0
    async for row in db.events.aggregate(pipeline):
        family, learner = row["_id"].get("f"), row["_id"].get("l")
        if family and learner:
            made += len(await check(db, family, learner, row["days"]))
    return {"wins": made}
