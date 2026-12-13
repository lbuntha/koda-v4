import { useRef, useState } from "react";
import { ArrowLeft, Star, Footprints, Circle, Grid2X2, Hash, Shapes, Sparkles, Square, Triangle } from "lucide-react";

import { formatNumber, useT } from "../lib/i18n";
import type { MascotState } from "../lib/kodaFace";
import { CopyKoda, type KodaMove } from "./CopyKoda";
import { UIButton } from "./ui";
import { SvgAsset } from "../assets/svg/SvgAsset";

/** Koda's own art, never emoji: the pictures the count and pattern rounds use. */
const PICTURES = ["apple", "orange", "mango", "grape", "kit-star"] as const;
type Picture = typeof PICTURES[number];
const isPicture = (v: unknown): v is Picture => PICTURES.some((p) => p === v);

const SHAPES = { circle: Circle, square: Square, triangle: Triangle };
type Shape = keyof typeof SHAPES;
type Round = {
  picture?: readonly string[];
  choices: readonly (number | string)[];
  answer: number | string;
};
const ACTIVITIES = {
  copy: {
    icon: Footprints,
    rounds: [{ length: 2 }, { length: 3 }, { length: 4 }],
  },
  count: {
    icon: Hash,
    rounds: [
      { picture: ["mango", "mango", "mango"], choices: [2, 3, 4], answer: 3 },
      { picture: ["kit-star", "kit-star", "kit-star", "kit-star", "kit-star"], choices: [5, 6, 4], answer: 5 },
      { picture: ["apple", "apple", "apple", "apple", "apple", "apple", "apple"], choices: [5, 8, 7], answer: 7 },
    ],
  },
  pattern: {
    icon: Grid2X2,
    rounds: [
      { picture: ["apple", "orange", "apple", "orange"], choices: ["mango", "orange", "apple"], answer: "apple" },
      { picture: ["kit-star", "kit-star", "mango", "kit-star", "kit-star"], choices: ["mango", "kit-star", "grape"], answer: "mango" },
      { picture: ["grape", "orange", "orange", "grape", "orange"], choices: ["grape", "orange", "apple"], answer: "orange" },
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
} as const;

type Activity = keyof typeof ACTIVITIES;
const ACTIVITIES_ORDER = ["copy", "count", "pattern", "shapes"] as const;

export function KodaAvatarActivities({ onPose, onMove }: {
  onPose: (pose: MascotState) => void;
  onMove: (move: KodaMove | null) => void;
}) {
  const { t, language } = useT();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<"correct" | "retry" | null>(null);
  const [counted, setCounted] = useState<number[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const round: Round | undefined = activity && activity !== "copy" ? ACTIVITIES[activity].rounds[index] : undefined;
  const message = (key: string) => t(`app.kodaAvatar.activities.${key}`);
  const named = (item: string) => message(`item.${item}`);
  const art = (item: string, size: number) => <SvgAsset id={item} size={size} title={named(item)} />;

  const solved = feedback === "correct";
  const total = activity ? ACTIVITIES[activity].rounds.length : 0;
  const answer = (correct: boolean) => {
    if (solved) return;
    setFeedback(correct ? "correct" : "retry");
    onPose(correct ? "celebrating" : "thinking");
  };

  const goTo = (next: Activity | null, roundIndex = 0) => {
    heading.current?.focus();
    setCounted([]);
    onMove(null);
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
      {activity && <div className="flex items-center gap-2">
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className="flex flex-1 items-center gap-1">
            <Star className={`size-4 ${i < index + Number(solved) ? "fill-violet-500 text-violet-600" : "text-muted"}`} aria-hidden />
            <span className={`h-1.5 flex-1 rounded-full ${i < index + Number(solved) ? "bg-violet-500" : i === index ? "bg-violet-400" : "bg-surface"}`} />
          </div>
        ))}
        <span className="text-xs font-semibold">{formatNumber(Math.min(index + 1, total), language)} / {formatNumber(total, language)}</span>
      </div>}
      {!activity ? (
        <div className="grid grid-cols-2 gap-2">
          {ACTIVITIES_ORDER.map((id) => {
            const Icon = ACTIVITIES[id].icon;
            return (
              <button
                key={id}
                type="button"
                onClick={() => goTo(id)}
                className="flex min-h-16 items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-2 text-left text-sm font-medium hover:border-violet-500 focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <Icon className="size-7 shrink-0 rounded-lg bg-violet-100 p-1.5 text-violet-600 dark:text-violet-300" aria-hidden="true" />
                {message(id)}
              </button>
            );
          })}
        </div>
      ) : activity === "copy" && index < total ? (
        <CopyKoda key={index} length={ACTIVITIES.copy.rounds[index].length} onMove={onMove} onAnswer={answer} solved={solved} />
      ) : round ? (
        <>
          <p className="text-sm text-ink">
            {activity === "shapes"
              ? t("app.kodaAvatar.activities.findShape", { shape: message(String(round.answer)) })
              : message(`${activity}Question`)}
          </p>
          {activity === "count" && round.picture && (
            <div className="flex flex-wrap justify-center gap-1 rounded-xl bg-surface p-2">
              {round.picture.map((item, i) => {
                const order = counted.indexOf(i);
                return <button key={i} type="button" aria-pressed={order >= 0} disabled={solved}
                  onClick={() => setCounted(order >= 0 ? counted.filter(n => n !== i) : [...counted, i])}
                  aria-label={named(item)}
                  className={`relative grid size-11 place-items-center rounded-xl ${order >= 0 ? "bg-violet-100 ring-1 ring-violet-300" : ""}`}>
                  {art(item, 32)}
                  {order >= 0 && <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-violet-700 text-xs font-semibold text-white">{formatNumber(order + 1, language)}</span>}
                </button>;
              })}
            </div>
          )}
          {activity === "pattern" && round.picture && (
            <div className="flex flex-wrap justify-center gap-1 rounded-xl bg-surface p-2 text-xl">
              {round.picture.map((item, i) => <span key={i} className={`rounded-lg p-1 ${feedback === "retry" && i < (index === 0 ? 2 : 3) ? "bg-violet-100" : ""}`}>{art(item, 28)}</span>)}
              <span className="rounded-lg border border-dashed border-violet-400 px-2 py-1" aria-label={solved ? undefined : message("missing")}>{solved ? art(String(round.answer), 28) : "?"}</span>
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
                  aria-label={ShapeIcon ? message(String(choice)) : isPicture(choice) ? named(choice) : undefined}
                  onClick={() => answer(choice === round.answer)}
                  className={`grid min-h-11 place-items-center rounded-xl border-2 text-lg font-semibold focus-visible:ring-2 focus-visible:ring-violet-500 ${correct ? "border-emerald-500 bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200" : "border-line bg-surface enabled:hover:border-violet-400"}`}
                >
                  {ShapeIcon ? <ShapeIcon className="size-6" aria-hidden="true" /> : typeof choice === "number" ? formatNumber(choice, language) : isPicture(choice) ? art(choice, 32) : choice}
                </button>
              );
            })}
          </div>
          <p role="status" className="text-sm text-ink">
            {solved ? message("correct") : feedback === "retry"
              ? message(activity === "shapes" ? `${round.answer}Hint` : `${activity}Hint`)
              : activity === "count" ? message("tapCount") : null}
          </p>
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
      {activity && solved && (
        <UIButton variant="primary" fullWidth onClick={() => goTo(activity, index + 1)}>
          {message(index + 1 === total ? "finish" : "next")}
        </UIButton>
      )}
    </section>
  );
}
