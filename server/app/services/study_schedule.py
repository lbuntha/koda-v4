"""Read the parent-selected rules for a local calendar day, as in childSettings.ts."""

from datetime import date


def study_day(body: dict, day: date) -> dict:
    weekend = body.get("weekend")
    if day.weekday() >= 5 and isinstance(weekend, dict) and {"allowedHours", "sessionMinutes"} <= weekend.keys():
        return weekend
    return body


def reminder_day(body: dict, day: date) -> bool:
    """Whether the parent wants a reminder on this weekday (Monday is 0). No list means every day."""
    days = body.get("reminderDays")
    return not isinstance(days, list) or day.weekday() in days


def reminder_due(rule: dict, account_hour: int, hour: int) -> bool:
    target = rule.get("reminderHour", account_hour)
    if type(target) is not int or target != hour:
        return False
    hours = rule.get("allowedHours")
    if not isinstance(hours, dict):
        return True
    start, end = hours.get("from"), hours.get("to")
    if type(start) is not int or type(end) is not int or start == end:
        return True
    return start <= hour < end if start < end else hour >= start or hour < end
