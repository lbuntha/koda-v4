import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ChildSettingsAPI } from "../../lib/childSettings";
import { useT } from "../../lib/i18n";
import { LearningLog, localDayOf } from "../../lib/learning/learningLog";
import { useStudyGate } from "../../lib/sessionTime";
import { CALL_AGAIN_MINUTES, putOff, quietUntil, studyCallDue } from "../../lib/studyCall";
import { useSession } from "../../lib/sync";
import { STEP_MINUTES, type PlanStep, type TodayPlan } from "../../lib/todayPlan";
import clock from "../../skills/kit/early/pictures/prek-clock.webp";
import { UIButton } from "../ui";

const STEPS_SHOWN = 3;

/**
 * "Study time, Dara!": the child's own reminder, over Home once the hour their
 * parent chose has come and nothing is done yet today. Start opens the first
 * thing in the plan; "In 10 minutes" brings it back. Koda's 3D room has its own
 * invitation at the same hour (`world/kodaSuggest`).
 */
export function StudyCall({ learner, plan, done, titleOf, onStart }: {
  learner: string;
  plan: TodayPlan | null;
  done: readonly boolean[];
  titleOf(step: PlanStep): string;
  onStart(step: PlanStep): void;
}) {
  const { t } = useT();
  const session = useSession();
  const name = session?.learnerName;
  const gate = useStudyGate();
  const [now, setNow] = useState(() => new Date());
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const today = localDayOf(now);
  const left = plan?.steps.filter((_, i) => !done[i]) ?? [];
  const due = session?.learnerId === learner && !gate.closed && left.length > 0 && studyCallDue({
    settings: ChildSettingsAPI.for(learner),
    now,
    studied: done.some(Boolean) || LearningLog.all().some((event) => event.learnerId === learner && event.localDay === today),
    quietUntil: quietUntil(learner),
  });
  useEffect(() => { if (due) box.current?.focus(); }, [due]);
  if (!due) return null;

  const wait = (until: number) => {
    putOff(learner, until);
    setNow(new Date());
  };
  const start = () => {
    // Said once: a child who has started is not called again today.
    wait(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime());
    onStart(left[0]);
  };
  const later = () => wait(Date.now() + CALL_AGAIN_MINUTES * 60_000);

  return createPortal(
    <div
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-call"
      onKeyDown={(event) => { if (event.key === "Escape") later(); }}
      className="fixed inset-0 z-[80] overflow-y-auto bg-sky-100 outline-none animate-fadeIn dark:bg-slate-950"
    >
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center gap-4 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-8 text-center">
        <img src={clock} alt="" className="h-[min(28dvh,14rem)] w-auto object-contain" />
        <h1 id="study-call" className="text-4xl font-black leading-tight text-ink">
          {name ? t("studyCall.titleName", { name }) : t("studyCall.title")}
        </h1>
        <p className="text-lg text-body">{t(left.length === 1 ? "studyCall.one" : "studyCall.things", { count: left.length })}</p>
        <ol className="w-full space-y-2.5 text-left">
          {left.slice(0, STEPS_SHOWN).map((step, i) => (
            <li key={i} className="flex items-center gap-3 rounded-3xl bg-surface p-4 text-lg font-bold text-ink">
              <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-100 font-black text-violet-800 dark:bg-violet-900 dark:text-violet-100">{i + 1}</span>
              <span className="min-w-0 flex-1">{titleOf(step)}</span>
              <span className="shrink-0 text-sm font-semibold text-body">{t("childSettings.playTime.minutes", { count: STEP_MINUTES[step.kind] })}</span>
            </li>
          ))}
        </ol>
        <div className="mt-auto w-full space-y-2 pt-2">
          <UIButton size="lg" fullWidth onClick={start}>{t("studyCall.start")}</UIButton>
          <button type="button" onClick={later} className="min-h-12 w-full rounded-2xl text-base font-bold text-body hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
            {t("studyCall.later", { count: CALL_AGAIN_MINUTES })}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
