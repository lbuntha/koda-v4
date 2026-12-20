"""Count what follows an aid, using the same question boundaries as teachingMemory.ts."""

from dataclasses import asdict, dataclass
from typing import Any

METHODS = ("hint", "context", "explanation", "correction", "demonstration", "alternative", "together")


@dataclass
class Counts:
    shown: int = 0
    helpedCorrect: int = 0
    checks: int = 0
    independent: int = 0
    reviews: int = 0
    retained: int = 0


@dataclass
class Pending:
    question: str
    day: str
    counts: Counts
    checked: bool = False


class TeachingOutcomes:
    """One chronological stream per learner. Attribute follow-ups to the day help was given."""

    def __init__(self) -> None:
        self.rows: dict[tuple[str, str], Counts] = {}
        self.open: dict[tuple[str, ...], Pending] = {}
        self.pending: dict[tuple[str, ...], Pending] = {}

    def record(self, event: dict[str, Any]) -> None:
        if event.get("entry") == "preview" or event.get("practice") or event.get("group"):
            return
        task = tuple(event.get(k) for k in ("skillId", "lessonId", "conceptKey", "taskKind"))
        day, question = event.get("localDay"), event.get("questionId")
        if not all(isinstance(x, str) and x for x in (*task, day, question)):
            return
        if event["type"] == "support_used":
            aid = event.get("teaching")
            if isinstance(aid, dict) and aid.get("method") in METHODS:
                counts = self.rows.setdefault((day, task[0]), Counts())
                counts.shown += 1
                self.open[task] = Pending(question, day, counts)
            elif task in self.open and self.open[task].question == question:
                del self.open[task]
            return

        if event["type"] != "answer_submitted":
            return
        previous = self.pending.get(task)
        if previous and event.get("attempt") == 1 and question != previous.question and day >= previous.day:
            solo = event.get("correct") is True and event.get("supportsUsed") == 0
            later = day > previous.day
            if later:
                previous.counts.reviews += 1
                previous.counts.retained += int(solo)
            elif not previous.checked:
                previous.counts.checks += 1
                previous.counts.independent += int(solo)
                previous.checked = True
            if later or not solo:
                del self.pending[task]

        aid_used = self.open.get(task)
        if aid_used and aid_used.question == question:
            del self.open[task]
            if event.get("correct") is True and (event.get("supportsUsed") or 0) > 0:
                aid_used.counts.helpedCorrect += 1
                self.pending[task] = aid_used

    def summary(self) -> list[dict[str, Any]]:
        return [{"day": day, "skillId": skill, **asdict(counts)} for (day, skill), counts in self.rows.items()]
