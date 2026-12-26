/**
 * Joining or opening a room, one question at a time.
 *
 * A child sees one thing to decide — the code, then a look, then a name — with
 * a progress bar over it and one big button under it. The last step's button
 * is the real action (Join, Open a room). Steps already done stay tappable in
 * the bar, so changing the look is one tap back, not a restart.
 */

import React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton } from "../../components/ui";

export interface RoomStep {
  id: string;
  /** A word for the bar: "Code", "Look", "Name". */
  label: string;
  /** The question this step asks, as its heading. */
  title: string;
  /** Whether Next (or the final action) may be pressed. */
  ready: boolean;
  content: React.ReactNode;
}

export interface RoomStepsProps {
  steps: readonly RoomStep[];
  step: number;
  onStep(step: number): void;
  /** The last step's button. */
  finish: { label: string; icon: React.ReactNode; busy: boolean; onClick(): void };
  error?: string;
}

export const RoomSteps: React.FC<RoomStepsProps> = ({ steps, step, onStep, finish, error }) => {
  const { t } = useT();
  const current = steps[step];
  const last = step === steps.length - 1;
  const next = () => (last ? finish.onClick() : onStep(step + 1));

  return (
    <div className="flex flex-col gap-5">
      {steps.length > 1 && <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={t("rebus.group.step.of", { n: step + 1, total: steps.length })}>
        {steps.map((s, i) => {
          const done = i < step;
          const here = i === step;
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={!done}
                onClick={() => onStep(i)}
                aria-current={here ? "step" : undefined}
                className="group flex w-full flex-col gap-1.5 text-left disabled:cursor-default"
              >
                <span className={`h-1.5 w-full rounded-full transition-colors ${done || here ? "bg-violet-600" : "bg-line"}`} />
                <span className={`text-xs font-bold ${here ? "text-ink" : done ? "text-violet-700 group-hover:underline dark:text-violet-300" : "text-muted"}`}>
                  {i + 1}. {s.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>}

      <section key={current.id} className="animate-fadeIn space-y-3" aria-labelledby={`room-step-${current.id}`}>
        <h3 id={`room-step-${current.id}`} className="text-lg font-bold leading-tight text-ink">
          {current.title}
        </h3>
        {current.content}
      </section>

      {error && (
        <p role="alert" className={themeSystem.flash("error")}>
          {error}
        </p>
      )}

      <div className="flex gap-2">
        {step > 0 && (
          <UIButton variant="secondary" size="lg" icon={<ArrowLeft />} onClick={() => onStep(step - 1)} disabled={finish.busy}>
            {t("rebus.group.step.back")}
          </UIButton>
        )}
        <UIButton
          size="lg"
          fullWidth
          icon={last ? finish.icon : <ArrowRight />}
          isLoading={last && finish.busy}
          disabled={!current.ready || finish.busy}
          onClick={next}
        >
          {last ? finish.label : t("rebus.group.step.next")}
        </UIButton>
      </div>
    </div>
  );
};
