"""The four messages a parent chooses between, and what the owner runs behind them."""

from datetime import UTC, datetime, timedelta

import pytest

from app.models.common import now
from app.repos import notify_prefs, push_runs, system
from app.services import email_notify, news, push, remind_later
from app.services import tasks as task_service
from tests.test_reminders import family, parent, seeded  # noqa: F401 — pytest fixtures
from tests.test_tasks import admin  # noqa: F401 — pytest fixture

#: 17:00 on a Tuesday for a family at UTC+2: the hour a reminder goes when none was chosen.
FIVE = datetime(2026, 8, 18, 15, 0, tzinfo=UTC)


async def choices(client, parent, **change):  # noqa: F811
    if change:
        return (await client.put("/push/choices", headers=parent, json=change)).json()
    return (await client.get("/push/choices", headers=parent)).json()


async def rang(db, kind: str) -> list[dict]:
    return await db.notifications.find({"kind": kind}).to_list(length=50)


async def settings_for(db, family, body: dict):  # noqa: F811
    await db.docs.update_one(
        {"familyId": family["familyId"], "kind": "childSettings", "key": family["learnerId"]},
        {"$set": {"body": body, "deletedAt": None}},
        upsert=True,
    )


async def test_a_new_parent_starts_with_a_weekly_report_and_no_reminder(client, parent, seeded):  # noqa: F811
    body = await choices(client, parent)

    assert (body["reminder"], body["report"], body["needs"], body["news"]) == (False, "week", True, True)
    assert (body["reportDay"], body["reportHour"], body["dailyHour"]) == (6, 18, 19)
    assert body["email"] is True


async def test_a_row_moves_every_kind_behind_it_on_both_channels(client, parent, db, family, seeded):  # noqa: F811
    body = await choices(client, parent, needs=False)

    assert body["needs"] is False
    assert body["news"] is True, "one row never moves another"
    chosen = await notify_prefs.for_user(db, family["userId"])
    mailed = await notify_prefs.for_user(db, family["userId"], channel="email")
    assert not push.wanted_by("learn.stuck", chosen)
    assert not email_notify.wanted_by("learn.stuck", mailed)


async def test_a_daily_report_replaces_the_weekly_one(client, parent, db, family, seeded):  # noqa: F811
    assert (await choices(client, parent, report="day"))["report"] == "day"
    chosen = await notify_prefs.for_user(db, family["userId"])
    assert push.wanted_by("learn.daily_digest", chosen)
    assert not push.wanted_by("learn.weekly_summary", chosen)
    assert (await choices(client, parent, report="off"))["report"] == "off"


async def test_no_email_leaves_the_rows_as_they_were(client, parent, seeded):  # noqa: F811
    body = await choices(client, parent, email=False)

    assert body["email"] is False
    assert (body["report"], body["needs"]) == ("week", True)


async def test_a_message_the_owner_switched_off_is_not_offered(client, parent, admin, seeded):  # noqa: F811
    await client.patch("/system/notify/groups/news", headers=admin, json={"on": False})
    await client.patch("/system/notify/groups/needs", headers=admin, json={"on": False})

    body = await choices(client, parent)

    assert body["news"] is None
    assert body["needs"] is None
    assert body["report"] == "week"


async def test_the_daily_report_reaches_the_phone(client, parent, db, family, seeded):  # noqa: F811
    from tests.test_tasks import practise

    await choices(client, parent, report="day")
    evening = datetime(2026, 8, 18, 17, 0, tzinfo=UTC)
    await practise(db, family, days=["2026-08-18"])

    await task_service.daily_digest(db, at=evening)
    await task_service.daily_digest(db, at=evening)

    (row,) = await rang(db, "learn.daily_digest")
    assert "Mia" in row["body"]


async def test_a_reminder_keeps_to_the_chosen_days(client, parent, db, family, seeded):  # noqa: F811
    await choices(client, parent, reminder=True)
    # Monday, Wednesday. FIVE is a Tuesday.
    await settings_for(db, family, {"reminderHour": 17, "reminderDays": [0, 2]})

    await task_service.daily_reminders(db, at=FIVE)
    assert await rang(db, "learn.practice_reminder") == []

    await task_service.daily_reminders(db, at=FIVE + timedelta(days=1))
    assert len(await rang(db, "learn.practice_reminder")) == 1


async def test_in_one_hour_asks_once_more(client, parent, db, family, seeded):  # noqa: F811
    await choices(client, parent, reminder=True)
    await task_service.daily_reminders(db, at=FIVE)
    raw = remind_later.token(family["userId"], family["learnerId"], 120)

    assert await remind_later.snooze(db, raw, at=FIVE + timedelta(minutes=5))
    for minute in (0, 1):
        await task_service.daily_reminders(db, at=FIVE + timedelta(hours=1, minutes=minute))

    assert len(await rang(db, "learn.practice_reminder")) == 2


async def test_a_made_up_link_moves_nothing(client, db):
    assert (await client.post("/notifications/later?token=nonsense")).status_code == 204
    assert await db.notify_later.count_documents({}) == 0


async def test_good_news_waits_under_the_bell(db, family, seeded, monkeypatch):  # noqa: F811
    await push.send(db, to=push.Recipient(family_id=family["familyId"]), kind="learn.mastered", title="Mia", body="Add")

    assert len(await rang(db, "learn.mastered")) == 1
    assert (await db.push_log.find_one({"kind": "learn.mastered"}))["devices"] == 0


# --- the owner's side ----------------------------------------------------------


async def test_the_owner_moves_a_schedule(client, admin, seeded):  # noqa: F811
    rows = (await client.patch("/system/notify/groups/report", headers=admin, json={"weekday": 5, "hour": 9, "dailyHour": 20})).json()

    report = next(row for row in rows if row["id"] == "report")
    assert (report["weekday"], report["hour"], report["dailyHour"], report["on"]) == (5, 9, 20, True)


async def test_the_schedule_tells_the_truth_about_an_old_switch_and_opens_it(client, admin, parent, db, seeded):  # noqa: F811
    for setting in ("push.practiceReminder", "push.weeklySummary", "push.streakEnding"):
        await system.set_value(db, setting, False, None)

    async def rows(**change):
        if change:
            for name in ("reminder", "report"):
                await client.patch(f"/system/notify/groups/{name}", headers=admin, json=change)
        return {row["id"]: row for row in (await client.get("/system/notify/groups", headers=admin)).json()}

    before = await rows()
    assert before["reminder"]["on"] is False
    assert (before["report"]["on"], before["report"]["phone"], before["report"]["email"]) == (True, False, True)
    assert (await choices(client, parent))["reminder"] is None

    after = await rows(on=True)
    assert after["reminder"]["on"] is True
    assert (after["report"]["phone"], after["report"]["email"]) == (True, True)
    assert (await choices(client, parent))["reminder"] is False, "offered, and still the parent's to choose"
    assert await system.value_of(db, "push.streakEnding", True) is False

    assert (await rows(on=False))["reminder"]["on"] is False
    assert (await choices(client, parent))["reminder"] is None


async def test_only_the_owner_sees_or_sends(client, parent, seeded):  # noqa: F811
    for path in ("groups", "news", "sent"):
        assert (await client.get(f"/system/notify/{path}", headers=parent)).status_code == 403
    body = {"title": "Hi", "message": "There"}
    assert (await client.post("/system/notify/news", headers=parent, json=body)).status_code == 403


async def test_news_waits_for_its_time_and_goes_once(client, admin, db, family, seeded):  # noqa: F811
    send_at = now() + timedelta(hours=2)
    made = await client.post(
        "/system/notify/news",
        headers=admin,
        json={"title": "Grade 2 maths", "message": "Learn bigger sums.", "sendAt": send_at.isoformat()},
    )
    assert made.status_code == 201

    assert (await news.send_due(db))["sent"] == 0
    assert (await news.send_due(db, at=send_at + timedelta(minutes=1)))["sent"] == 1
    assert (await news.send_due(db, at=send_at + timedelta(hours=1)))["sent"] == 0

    (row,) = await rang(db, "system.announcement")
    assert row["title"] == "Grade 2 maths"
    assert (await client.get("/system/notify/news", headers=admin)).json() == []
    sent = (await client.get("/system/notify/sent", headers=admin)).json()
    assert [(line["group"], line["title"], line["people"]) for line in sent] == [("news", "Grade 2 maths", 1)]


async def test_a_khmer_family_reads_the_khmer(client, admin, db, family, seeded):  # noqa: F811
    await db.docs.insert_one({"familyId": family["familyId"], "kind": "preferences", "key": "default", "body": {"language": "km"}})
    await client.post(
        "/system/notify/news",
        headers=admin,
        json={"title": "New", "message": "Try it.", "km": {"title": "ថ្មី", "message": "សាកល្បង។"}},
    )

    (row,) = await rang(db, "system.announcement")
    assert (row["title"], row["body"]) == ("ថ្មី", "សាកល្បង។")


async def test_news_for_a_grade_reaches_only_that_grade(client, admin, db, family, seeded):  # noqa: F811
    await settings_for(db, family, {"schoolGrade": 1})
    news_for = {"title": "Hi", "message": "There"}

    two = await client.post("/system/notify/news/reach", headers=admin, json={**news_for, "grades": [2]})
    one = await client.post("/system/notify/news/reach", headers=admin, json={**news_for, "grades": [1, 2]})

    assert two.json() == {"families": 0, "people": 0}
    assert one.json() == {"families": 1, "people": 1}
    assert await rang(db, "system.announcement") == []


def test_who_a_grade_reaches_by_age():
    assert news._in_grades(None, [])
    assert news._in_grades([2], [(None, 7)])
    assert news._in_grades([-1], [(None, 4)])
    assert news._in_grades([2], [(None, None)])
    assert not news._in_grades([2], [(None, 10)])
    assert not news._in_grades([2], [(1, 7)])


async def test_a_send_cut_short_is_finished_without_repeats(db, family, seeded):  # noqa: F811
    row = await news.create(db, {"title": "Hi", "message": "There", "sendAt": now()}, by=None)
    await db.notify_news.update_one({"_id": row["_id"]}, {"$set": {"status": "sending", "startedAt": now() - timedelta(hours=1)}})
    await push_runs.claim(db, kind=news.KIND, recipient_id=family["familyId"], date_key=row["_id"])

    await news.send_due(db)

    assert await rang(db, "system.announcement") == []
    assert (await db.notify_news.find_one({"_id": row["_id"]}))["status"] == "sent"


@pytest.mark.parametrize("image", ["https://evil.example/a.png", "/a/../b.png", "/skills/x.svg"])
async def test_a_picture_is_one_of_ours(client, admin, seeded, image):  # noqa: F811
    body = {"title": "Hi", "message": "There", "image": image}
    assert (await client.post("/system/notify/news", headers=admin, json=body)).status_code == 422
