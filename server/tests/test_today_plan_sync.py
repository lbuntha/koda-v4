from app.services.sync import merge_today_plan


def plan(day, created, steps=1, review=True, done=None):
    body = {"day": day, "createdAt": created, "reviewOn": review, "steps": [{"kind": "read"}] * steps}
    if done is not None:
        body["done"] = done
    return body


def test_a_later_day_wins_whole():
    old = plan("2026-12-01", "2026-12-01T01:00:00Z", done={"read:a": "x"})
    new = plan("2026-12-02", "2026-12-02T01:00:00Z")
    assert merge_today_plan(old, new) == new
    assert merge_today_plan(new, old) == new


def test_same_day_the_first_plan_wins_and_done_is_joined():
    tablet = plan("2026-12-02", "2026-12-02T01:00:00Z", done={"puzzle": "2026-12-02T03:00:00Z"})
    phone_done = {"lesson:a/b": "2026-12-02T06:00:00Z", "puzzle": "2026-12-02T02:00:00Z"}
    phone = plan("2026-12-02", "2026-12-02T05:00:00Z", steps=3, done=phone_done)
    merged = merge_today_plan(tablet, phone)
    assert merged["createdAt"] == "2026-12-02T01:00:00Z"
    assert merged["done"] == {"puzzle": "2026-12-02T02:00:00Z", "lesson:a/b": "2026-12-02T06:00:00Z"}


def test_a_flipped_review_switch_takes_the_newer_plan():
    old = plan("2026-12-02", "2026-12-02T01:00:00Z", review=True)
    new = plan("2026-12-02", "2026-12-02T05:00:00Z", review=False)
    assert merge_today_plan(old, new)["reviewOn"] is False


def test_same_start_keeps_the_longer_plan_and_junk_loses():
    short = plan("2026-12-02", "2026-12-02T01:00:00Z", steps=2)
    grown = plan("2026-12-02", "2026-12-02T01:00:00Z", steps=3)
    assert len(merge_today_plan(short, grown)["steps"]) == 3
    assert merge_today_plan(short, {"nope": 1}) == short
    assert merge_today_plan({}, short) == short


def test_play_time_keeps_each_devices_larger_reading():
    from app.services.sync import merge_play_time

    phone = {"day": "2026-12-02", "devices": {"d_phone": 600, "d_tab": 100}}
    tablet = {"day": "2026-12-02", "devices": {"d_tab": 900}}
    assert merge_play_time(phone, tablet) == {"day": "2026-12-02", "devices": {"d_phone": 600, "d_tab": 900}}
    old = {"day": "2026-12-01", "devices": {"d_tab": 5000}}
    assert merge_play_time(old, tablet) == tablet
    assert merge_play_time(tablet, {"devices": {"x": True, "y": -3}}) == tablet
