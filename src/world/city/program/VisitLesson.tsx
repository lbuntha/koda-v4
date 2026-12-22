import { scoreRound } from "../../../skills/kit/round/scoreRound";
import { useEffect, useRef, useState } from "react";
import { ChildSettingsAPI } from "../../../lib/childSettings";
import { useT } from "../../../lib/i18n";
import { activeLearnerId, LearningLog, localDayOf } from "../../../lib/learning/learningLog";
import { LessonTracker } from "../../../lib/learning/tracker";
import { studyGateNow } from "../../../lib/sessionTime";
import { GlassButton } from "../../../skills/kit/world3d/ui/GlassButton";
import { GlassPanel } from "../../../skills/kit/world3d/ui/GlassPanel";
import { words, type CityVisit } from "./program";
import { schedule, type CityProgram } from "./useCityProgram";

export function VisitLesson({ learner, visit, city, close }: {
  learner: string; visit: CityVisit; city: CityProgram; close(): void;
}) {
  const { t, language } = useT();
  const [day] = useState(city.today);
  const [index, setIndex] = useState(-1);
  const [error, setError] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const tracker = useRef<LessonTracker | null>(null);
  const correctFirstTry = useRef(0);
  const locked = useRef(false);
  const done = index === visit.questions.length;
  const question = visit.questions[index];
  const lessonId = visit.id + "@" + day;
  useEffect(() => () => tracker.current?.abandonLesson(), []);
  useEffect(() => { locked.current = false; }, [index]);

  function allowed() {
    const now = new Date();
    const gate = studyGateNow(now);
    const live = schedule(visit, now, ChildSettingsAPI.for(learner));
    return learner === activeLearnerId() && localDayOf(now) === day && live.active &&
      !gate.closed && gate.left !== 0 && city.met[visit.id] !== day &&
      !LearningLog.all({ skillId: "city-visit" }).some(e => e.type === "lesson_completed" && e.lessonId === lessonId);
  }

  function advance(choice?: number) {
    if (locked.current) return;
    if (!allowed()) { setBlocked(true); return; }
    locked.current = true;
    if (index === -1) {
      tracker.current = new LessonTracker({ skillId: "city-visit", activityId: visit.kind,
        lessonId, conceptKey: "city-visit/" + visit.id, practice: false });
      tracker.current.startLesson("picker");
    } else if (question && choice !== undefined) {
      const correct = choice === question.answer;
      if (correct && !error) correctFirstTry.current += 1;
      tracker.current?.answered({ questionId: String(index), correct, given: words(question.choices[choice], language) });
      if (!correct) { setError(true); locked.current = false; return; }
    }
    setError(false);
    const next = index + 1;
    const q = visit.questions[next];
    if (q) {
      tracker.current?.present({ questionId: String(next), index: next, taskKind: "choice",
        prompt: words(q.prompt, language), expected: words(q.choices[q.answer], language), itemCount: q.choices.length });
    } else {
      // Only the shared lesson completion can pay. Opening a visit or book never does.
      const { stars } = scoreRound({ correctFirstTry: correctFirstTry.current, total: visit.questions.length });
      if (!tracker.current?.completeLesson({ stars })) { setBlocked(true); return; }
      tracker.current = null;
      try {
        const met = JSON.parse(localStorage.getItem(city.metKey) ?? "{}");
        localStorage.setItem(city.metKey, JSON.stringify({ ...met, [visit.id]: day }));
      } catch { /* The lesson log remains the source of credit. */ }
      city.refresh();
    }
    setIndex(next);
  }

  return <GlassPanel title={words(visit.name, language)} onClose={close} closeLabel={t("world.city.objects.close")}>
    <div className="space-y-2 text-center text-ink">
      {done ? <p role="status">{t("world.city.grow.finished")}</p>
        : blocked ? <p role="status">{t("world.city.grow.later")}</p>
        : !question ? <GlassButton primary wide onClick={() => advance()}>{t("world.city.grow.begin", { count: visit.questions.length })}</GlassButton>
        : <>
          <p className="text-sm">{t("world.city.garden.step", { n: index + 1, total: visit.questions.length })}</p>
          <p className="font-semibold">{words(question.prompt, language)}</p>
          {question.choices.map((c,i) => <GlassButton key={index + "-" + i} wide big onClick={() => advance(i)}>{words(c, language)}</GlassButton>)}
          {error && <p role="status">{t("world.city.grow.retry")}</p>}
        </>}
    </div>
  </GlassPanel>;
}
