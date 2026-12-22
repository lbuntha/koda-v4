import { useState, type ReactNode } from "react";

/**
 * SC12a · One card a place shows: a picture, a short badge ("Did you know?"),
 * the words, and for a question 2 to 4 choices. Drawn inside a glass bubble
 * (the door bubble) or the Studio's phone preview; the page only brings the
 * data, already in the child's one language.
 *
 * A question is gentle: a wrong tap says "try again", a second wrong tap
 * shows the right answer. Nothing is scored and nothing is paid (the SC4
 * credit rule); `onAnswered` only lets the page know it was answered.
 */
export function GlassPlaceCard({ picture, badge, text, lang, choices, answer, after, labels, onAnswered }: {
  picture?: ReactNode;
  badge: string;
  text: string;
  /** The language the words are in, for the right font. */
  lang?: string;
  choices?: readonly string[];
  answer?: number | null;
  /** Shown after a right answer (or once the answer is shown). */
  after?: string;
  labels: { tryAgain: string; answerIs(choice: string): string; right: string };
  onAnswered?(right: boolean): void;
}) {
  const [wrong, setWrong] = useState<number[]>([]);
  const [done, setDone] = useState<"right" | "shown" | null>(null);
  const asking = Boolean(choices?.length) && answer != null;

  const pick = (i: number) => {
    if (done || wrong.includes(i)) return;
    if (i === answer) {
      setDone("right");
      onAnswered?.(true);
    } else if (wrong.length >= 1) {
      setWrong([...wrong, i]);
      setDone("shown");
      onAnswered?.(false);
    } else setWrong([i]);
  };

  const tone = (i: number) =>
    done && i === answer ? "bg-emerald-500 text-white ring-emerald-600"
      : wrong.includes(i) ? "bg-rose-100 text-rose-800 ring-rose-300"
        : "bg-white/80 text-ink ring-white hover:bg-white";

  return (
    <div className="mt-2 text-left" lang={lang}>
      <div className="flex items-center gap-3">
        {picture && (
          <div className="grid size-16 shrink-0 place-items-center rounded-[1.2rem] bg-gradient-to-br from-white/90 to-violet-100/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_14px_rgba(76,29,149,0.14)] ring-1 ring-white/80">
            {picture}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-black uppercase tracking-wide text-violet-700">{badge}</span>
          <p className="text-base font-black leading-snug text-ink">{text}</p>
        </div>
      </div>
      {asking && (
        <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label={text}>
          {choices!.map((c, i) => (
            <button key={i} type="button" onClick={() => pick(i)} disabled={Boolean(done)} aria-pressed={wrong.includes(i) || (done != null && i === answer)}
              className={`min-h-11 rounded-2xl px-2 py-2 text-base font-black ring-1 transition ${tone(i)}`}>
              {c}
            </button>
          ))}
        </div>
      )}
      {asking && (
        <p role="status" className="mt-2 min-h-5 text-sm font-semibold text-slate-700">
          {done === "right" ? after || labels.right
            : done === "shown" ? [labels.answerIs(choices![answer!]), after].filter(Boolean).join(" ")
              : wrong.length ? labels.tryAgain : ""}
        </p>
      )}
    </div>
  );
}
