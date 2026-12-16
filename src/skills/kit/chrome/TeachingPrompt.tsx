import { useEffect, useRef, useState } from "react";
import { UIButton, UIKidMessage } from "../../../components/ui";
import { useT } from "../../../lib/i18n";
import type { ActivityLesson } from "../../types";
import type { TeachingUse } from "../../../lib/learning/events";
import type { PublishedStrategy } from "../../../lib/teachingLibrary";
import { teachingCue, type TeachingCue } from "../round/teachingRules";
import type { RoundController } from "../round/useSkillRound";

interface Props {
  load: NonNullable<ActivityLesson["loadGuidance"]>;
  round: RoundController;
  hints: readonly string[];
  misses: number;
  paused: boolean;
  onRequestOnly: boolean;
  requested: boolean;
  fallback: string;
  onDismiss(): void;
}

/** Fetch once on demand. Ordinary successful play never needs a library request. */
export function TeachingPrompt(props: Props) {
  const { language } = useT();
  const locale = language === "km" ? "km" : "en";
  const taskKind = props.round.question.taskKind;
  return <LessonPrompt key={taskKind} {...props} locale={locale} />;
}

function LessonPrompt({ load, round, hints, misses, paused, onRequestOnly, requested, onDismiss, fallback, locale }:
  Props & { locale: "en" | "km" }) {
  const { t } = useT();
  const taskKind = round.question.taskKind;
  const [published, setPublished] = useState<PublishedStrategy[] | null>(null);
  useEffect(() => {
    let live = true;
    load(taskKind, locale).then(rows => { if (live) setPublished(rows); }).catch(() => {
      if (live) setPublished([]);
    });
    return () => { live = false; };
  }, [load, taskKind, locale]);

  if (!published) return requested && !paused ? <p role="status">{t("lessonHelp.loading")}</p> : null;
  const methods = published.map(row => row[locale]);
  const cue: TeachingCue | null = requested
    ? teachingCue(methods, Math.max(1, misses), [], false) ?? {
        stage: "hint", method: "hint", lines: [hints.find(line => line.trim()) || fallback],
      }
    : teachingCue(methods, misses, hints, !!round.followUp);
  if (!cue) return null;
  const source = cue.strategyIndex == null ? undefined : published[cue.strategyIndex];
  const teaching = cue.method ? {
    method: cue.method, language: locale,
    ...(source && { strategyId: source.id, version: source.version }),
  } satisfies TeachingUse : undefined;
  return <PromptSteps teaching={teaching} onDismiss={requested ? onDismiss : undefined}
    key={`${round.index}/${round.question.id}/${misses}/${requested}`} cue={cue} onRequestOnly={onRequestOnly}
    paused={paused || !!round.feedback || !!round.score} report={round.useSupport} />;
}

function PromptSteps({ cue, paused, report, onRequestOnly, teaching, onDismiss }: {
  onDismiss?(): void;
  teaching?: TeachingUse;
  cue: TeachingCue;
  paused: boolean;
  report: RoundController["useSupport"];
  onRequestOnly: boolean;
}) {
  const { t } = useT();
  const [step, setStep] = useState(0);
  const reported = useRef(false);
  const independent = cue.stage === "independent";
  const [opened, setOpened] = useState(false);
  const offered = onRequestOnly && !independent && !opened;
  const hidden = paused || step >= cue.lines.length;
  useEffect(() => {
    if (hidden || offered || independent || reported.current) return;
    reported.current = true;
    if (cue.stage === "hint" || cue.stage === "context") report("hint", cue.stage === "hint" ? 1 : 2, teaching);
    else report("walkthrough", 3, teaching);
  }, [hidden, offered, independent, report, cue.stage, teaching]);

  if (hidden) return null;
  if (offered) return <UIButton size="sm" variant="secondary" onClick={() => setOpened(true)}>
    {t("lessonHelp.show")}
  </UIButton>;
  const more = step + 1 < cue.lines.length;
  return <UIKidMessage tone={independent ? "nudge" : "hint"} title={t(`lessonHelp.${cue.stage}`)}
    message={cue.lines[step]} actionLabel={t(more ? "lessonHelp.next" : "lessonHelp.dismiss")}
    onAction={() => !more && onDismiss ? onDismiss() : setStep(step + 1)} />;
}
