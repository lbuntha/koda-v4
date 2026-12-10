import { useRef, useState } from "react";
import { ArrowLeft, Circle, Grid2X2, Hash, Shapes, Sparkles, Square, Triangle } from "lucide-react";

import { formatNumber, useT } from "../lib/i18n";
import type { MascotState } from "../lib/kodaFace";
import { UIButton } from "./ui";

const SHAPES = { circle: Circle, square: Square, triangle: Triangle };
type Shape = keyof typeof SHAPES;
type Round = {
  picture?: readonly string[];
  choices: readonly (number | string)[];
  answer: number | string;
};
const ACTIVITIES = {
  count: {
    icon: Hash,
    rounds: [
      { picture: ["🍓", "🍓", "🍓"], choices: [2, 3, 4], answer: 3 },
      { picture: ["⭐", "⭐", "⭐", "⭐", "⭐"], choices: [5, 6, 4], answer: 5 },
      { picture: ["🍎", "🍎", "🍎", "🍎", "🍎", "🍎", "🍎"], choices: [5, 8, 7], answer: 7 },
    ],
  },
  pattern: {
    icon: Grid2X2,
    rounds: [
      { picture: ["🍎", "🍐", "🍎", "🍐"], choices: ["🍌", "🍐", "🍎"], answer: "🍎" },
      { picture: ["⭐", "⭐", "🌙", "⭐", "⭐"], choices: ["🌙", "⭐", "☀️"], answer: "🌙" },
      { picture: ["🐱", "🐶", "🐶", "🐱", "🐶"], choices: ["🐱", "🐶", "🐰"], answer: "🐶" },
    ],
  },
  shapes: {
    icon: Shapes,
    rounds: [
      { choices: ["triangle", "circle", "square"], answer: "circle" },
      { choices: ["circle", "square", "triangle"], answer: "triangle" },
      { choices: ["square", "triangle", "circle"], answer: "square" },
    ],
  },
} as const satisfies Record<string, { icon: typeof Hash; rounds: readonly Round[] }>;

type Activity = keyof typeof ACTIVITIES;
const ACTIVITIES_ORDER = ["count", "pattern", "shapes"] as const;

export function KodaAvatarActivities({ onPose }: { onPose: (pose: MascotState) => void }) {
  const { t, language } = useT();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<"correct" | "retry" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const round: Round | undefined = activity ? ACTIVITIES[activity].rounds[index] : undefined;
  const message = (key: string) => t(`app.kodaAvatar.activities.${key}`);

  const goTo = (next: Activity | null, roundIndex = 0) => {
    heading.current?.focus();
    setActivity(next);
    setIndex(roundIndex);
    setFeedback(null);
    if (!next) onPose("idle");
    else onPose(roundIndex < ACTIVITIES[next].rounds.length ? "listening" : "celebrating");
  };

  return (
    <section className="space-y-3 rounded-2xl border border-line bg-surface-muted p-3">
      <div className={activity ? "flex items-center justify-between gap-2" : "sr-only"}>
        <h3 ref={heading} tabIndex={-1} className="text-sm font-semibold">{message(activity ?? "title")}</h3>
        {activity && (
          <UIButton variant="ghost" size="sm" icon={<ArrowLeft />} onClick={() => goTo(null)}>
            {message("title")}
          </UIButton>
        )}
      </div>
      {!activity ? (
        <div className="grid gap-2 sm:grid-cols-3">
          {ACTIVITIES_ORDER.map((id) => {
            const Icon = ACTIVITIES[id].icon;
            return (
              <button
                key={id}
                type="button"
                onClick={() => goTo(id)}
                className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-2 text-left text-sm font-medium hover:border-violet-500 focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <Icon className="size-4 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
                {message(id)}
              </button>
            );
          })}
        </div>
      ) : round ? (
        <>
          <p className="text-sm text-ink">
            {activity === "shapes"
              ? t("app.kodaAvatar.activities.findShape", { shape: message(String(round.answer)) })
              : message(`${activity}Question`)}
          </p>
          {round.picture && (
            <div className="flex flex-wrap justify-center gap-2 rounded-xl bg-surface p-3 text-xl" role="list">
              {round.picture.map((item, position) => <span key={position} role="listitem">{item}</span>)}
              {activity === "pattern" && <span role="listitem" aria-label={message("missing")}>?</span>}
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            {round.choices.map((choice) => {
              const ShapeIcon = activity === "shapes" ? SHAPES[choice as Shape] : undefined;
              const correct = feedback === "correct" && choice === round.answer;
              return (
                <button
                  key={choice}
                  type="button"
                  aria-disabled={feedback === "correct"}
                  aria-label={ShapeIcon ? message(String(choice)) : undefined}
                  onClick={() => {
                    if (feedback === "correct") return;
                    const isCorrect = choice === round.answer;
                    setFeedback(isCorrect ? "correct" : "retry");
                    onPose(isCorrect ? "celebrating" : "thinking");
                  }}
                  className={`grid min-h-11 place-items-center rounded-xl border-2 text-lg font-semibold focus-visible:ring-2 focus-visible:ring-violet-500 ${correct ? "border-emerald-500 bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200" : "border-line bg-surface enabled:hover:border-violet-400"}`}
                >
                  {ShapeIcon ? <ShapeIcon className="size-6" aria-hidden="true" /> : typeof choice === "number" ? formatNumber(choice, language) : choice}
                </button>
              );
            })}
          </div>
          <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
            <p role="status" className="text-sm text-ink">{feedback && message(feedback)}</p>
            {feedback === "correct" && (
              <UIButton variant="primary" size="sm" onClick={() => goTo(activity, index + 1)}>
                {message(index + 1 === ACTIVITIES[activity].rounds.length ? "finish" : "next")}
              </UIButton>
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="size-5 text-violet-600 dark:text-violet-300" aria-hidden="true" />
          <p className="flex-1 text-sm font-semibold">{message("complete")}</p>
          <UIButton variant="secondary" size="sm" onClick={() => goTo(activity)}>
            {message("playAgain")}
          </UIButton>
        </div>
      )}
    </section>
  );
}
