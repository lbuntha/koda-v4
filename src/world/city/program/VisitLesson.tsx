import { scoreRound } from "../../../skills/kit/round/scoreRound";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NEXT_QUESTION_MS } from "../../../components/ui/answerReactions";
import { UIAnswerReaction, useAnswerReaction } from "../../../components/ui/UIAnswerReaction";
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
  /** Choices already tried on this question. */
  const [tried, setTried] = useState<number[]>([]);
  const { result, react, clear } = useAnswerReaction();
  const next = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [blocked, setBlocked] = useState(false);
  const tracker = useRef<LessonTracker | null>(null);
  const correctFirstTry = useRef(0);
  const locked = useRef(false);
  const done = index === visit.questions.length;
  const question = visit.questions[index];
  const lessonId = visit.id + "@" + day;
  useEffect(() => () => {
    clearTimeout(next.current);
    tracker.current?.abandonLesson();
  }, []);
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
      if (correct && !tried.length) correctFirstTry.current += 1;
      tracker.current?.answered({ questionId: String(index), correct, given: words(question.choices[choice], language) });
      if (!correct) {
        react("wrong");
        setTried([...tried, choice]);
        locked.current = false;
        return;
      }
      // The last right answer counts at once: closing the card during the cheer loses nothing.
      if (index + 1 === visit.questions.length && !finish()) { setBlocked(true); return; }
      react("right");
      next.current = setTimeout(() => show(index + 1), NEXT_QUESTION_MS);
      return;
    }
    show(0);
  }

  function show(at: number) {
    setTried([]);
    const q = visit.questions[at];
    if (q) {
      clear();
      tracker.current?.present({ questionId: String(at), index: at, taskKind: "choice",
        prompt: words(q.prompt, language), expected: words(q.choices[q.answer], language), itemCount: q.choices.length });
    } else react("done");
    setIndex(at);
  }

  /** Only the shared lesson completion can pay. Opening a visit or book never does. */
  function finish() {
    const { stars } = scoreRound({ correctFirstTry: correctFirstTry.current, total: visit.questions.length });
    if (!tracker.current?.completeLesson({ stars })) return false;
    tracker.current = null;
    try {
      const met = JSON.parse(localStorage.getItem(city.metKey) ?? "{}");
      localStorage.setItem(city.metKey, JSON.stringify({ ...met, [visit.id]: day }));
    } catch { /* The lesson log remains the source of credit. */ }
    city.refresh();
    return true;
  }

  const right = result?.mood === "right";
  return <GlassPanel title={words(visit.name, language)} onClose={close} closeLabel={t("world.city.objects.close")} reaction={result}>
    <div className="space-y-2 text-center text-ink">
      {done ? <UIAnswerReaction result={result}>{t("world.city.grow.finished")}</UIAnswerReaction>
        : blocked ? <p role="status">{t("world.city.grow.later")}</p>
        : !question ? <GlassButton primary wide onClick={() => advance()}>{t("world.city.grow.begin", { count: visit.questions.length })}</GlassButton>
        : <>
          <UIAnswerReaction result={result}>{t(right ? "world.city.garden.right" : "world.city.grow.retry")}</UIAnswerReaction>
          <p className="text-sm">{t("world.city.garden.step", { n: index + 1, total: visit.questions.length })}</p>
          <p className="font-semibold">{words(question.prompt, language)}</p>
          {question.choices.map((c, i) => {
            const won = right && i === question.answer;
            return <GlassButton key={index + "-" + i} wide big disabled={tried.includes(i)} icon={won ? <Check /> : undefined}
              className={won ? "bg-emerald-700! text-white! motion-safe:scale-[1.03]" : right || tried.includes(i) ? "opacity-40" : ""}
              onClick={() => advance(i)}>{words(c, language)}</GlassButton>;
          })}
        </>}
    </div>
  </GlassPanel>;
}
