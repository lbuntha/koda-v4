import React, { useId, useLayoutEffect, useRef } from "react";
import { ArrowLeft, Volume2 } from "lucide-react";
import { UIButton, UIGuideBubble } from "../../../components/ui";
import { useT } from "../../../lib/i18n";
import { workedExampleNarration, type WorkedExample } from "./workedExample";

export type { WorkedExample } from "./workedExample";

/**
 * Shows the current cue first and the lesson's method behind Back and Next.
 * Automatic cues appear beside the activity. A skill can open requested hints
 * in a dialog. The guide controller handles speech when it raises a cue.
 */

export interface SkillGuideCue {
  /** What to do next, in one sentence. */
  text: string;
  /**
   * Which rung of the ladder this is, if it came from one.
   *
   * Passed to the bubble as its reset key: a new rung is new help and starts at
   * page one, while the same rung rewording itself as the child works leaves
   * whoever is reading page three where they are.
   */
  level?: number;
}

export interface SkillGuideProps {
  /** The cue on screen, or nothing. */
  cue: SkillGuideCue | null;
  /**
   * Pages behind the instruction — the lesson's `stepByStep`, usually.
   *
   * Optional, and genuinely optional: the first page is the whole help for a
   * child who only wants to know what to touch next. These are for the one who
   * wants to know how it is done, and for the adult sitting beside them.
   */
  method?: string[];
  /** The child put it away. */
  onDismiss(): void;
  /** Return to the round from the worked example. */
  onClosePopup?(): void;
  example?: WorkedExample;
  onReadExample?(text: string): void;
  id?: string;
}

export const SkillGuide: React.FC<SkillGuideProps> = ({ cue, method, onDismiss, onClosePopup, example, onReadExample, id }) => {
  const { t } = useT();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const popupOpen = Boolean(example && onClosePopup);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!popupOpen || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [popupOpen]);

  if (!example || !onClosePopup) {
    return cue && (
      <UIGuideBubble
        id={id}
        message={[cue.text, ...(method ?? [])]}
        resetKey={cue.level ?? 0}
        onAction={onDismiss}
      />
    );
  }

  return (
    <dialog
      ref={dialogRef}
      id={id}
      aria-labelledby={titleId}
      aria-modal="true"
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(calc(100vw-1.5rem),48rem)] max-w-none overflow-hidden rounded-3xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-slate-950/40"
      onCancel={(event) => {
        event.preventDefault();
        onClosePopup();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClosePopup();
      }}
    >
      <div className="flex max-h-[calc(100dvh-1.5rem-2px)] flex-col">
        <h2 id={titleId} className="shrink-0 px-4 pb-2 pt-4 text-xl font-extrabold text-ink sm:px-6 sm:pt-6 sm:text-2xl">
          {t("round.example.title")}
        </h2>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-2 sm:px-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["question", example.question, example.questionVisual, "border-violet-200 bg-violet-50 dark:border-violet-800 dark:bg-violet-950/40"],
              ["solution", example.solution, example.solutionVisual, "border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40"],
            ] as const).map(([part, text, visual, colors]) => (
              <section key={part} className={`min-w-0 space-y-3 rounded-2xl border p-3 sm:p-4 ${colors}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-ink">{t(`round.example.${part}`)}</h3>
                  {onReadExample && (
                    <UIButton
                      type="button"
                      variant="secondary"
                      size="icon"
                      icon={<Volume2 aria-hidden />}
                      aria-label={t(part === "question" ? "round.readAloud" : "round.example.readSolution")}
                      onClick={() => onReadExample(part === "solution" ? workedExampleNarration(example) : text)}
                    />
                  )}
                </div>
                {part === "solution" && Boolean(example.steps?.length) && (
                  <ol className="space-y-2.5">
                    {example.steps?.map((step, index) => (
                      <li key={index} className="flex items-start gap-2.5">
                        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-violet-100 text-sm font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">{index + 1}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="min-w-0 flex-1 break-words text-base leading-relaxed">{step.text}</p>
                            {example.readSteps && onReadExample && (
                              <UIButton type="button" variant="secondary" size="icon"
                                className="min-h-12 min-w-12" icon={<Volume2 aria-hidden />}
                                aria-label={`${t("round.readAloud")} ${index + 1}`}
                                onClick={() => onReadExample(step.text)} />
                            )}
                          </div>
                          {step.visual && <p aria-hidden="true" dir="ltr" className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-surface px-2.5 py-1.5 text-lg font-bold leading-relaxed text-violet-800 dark:text-violet-200">{step.visual}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
                <p className={`break-words text-base font-semibold leading-relaxed ${part === "solution" && example.steps?.length ? "border-t border-line pt-2" : ""}`}>{text}</p>
                {visual && (
                  <p aria-hidden="true" dir="ltr" className="whitespace-pre-wrap break-words rounded-xl border border-line bg-surface px-3 py-2.5 text-center text-xl font-bold leading-relaxed text-violet-800 dark:text-violet-200">
                    {visual}
                  </p>
                )}
              </section>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 justify-end border-t border-line px-4 py-3 sm:px-6">
          <UIButton type="button" icon={<ArrowLeft aria-hidden />} onClick={onClosePopup}>{example.returnLabel ?? t("round.example.back")}</UIButton>
        </div>
      </div>
    </dialog>
  );
};
