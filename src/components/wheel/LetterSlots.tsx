import { Check, X } from "lucide-react";

/**
 * One box for each piece of the word being spelled.
 *
 * The boxes fill as the child traces. After a miss they keep what was tried,
 * and mark which pieces were already in the right place, so the next try starts
 * from what the child knows. Beside a LetterWheel it replaces the wheel's chip.
 */
export function LetterSlots({ answer, traced, missed, given = [], solved = false, display = (t) => t, label, className = "" }: {
  answer: readonly string[];
  traced: readonly string[];
  /** The last try, when it was wrong and the next one has not begun. */
  missed?: readonly string[] | null;
  /** Places a hint has given: the piece shows faintly until the child puts it there. */
  given?: readonly number[];
  solved?: boolean;
  display?(tile: string): string;
  /** Read by a screen reader in place of the boxes. */
  label: string;
  className?: string;
}) {
  const shown = solved ? answer : traced.length ? traced : missed ?? [];
  const judged = !solved && !traced.length && Boolean(missed);
  return (
    <div role="img" aria-label={label} data-letter-slots className="flex justify-center gap-1.5 sm:gap-2">
      {answer.map((piece, i) => {
        const tile = shown[i];
        const good = solved || (judged && tile === piece);
        const bad = judged && tile !== undefined && !good;
        const tone = good
          ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
          : bad
            ? "border-rose-400 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-200"
            : tile !== undefined
              ? "border-indigo-500 bg-indigo-50 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100"
              : i === shown.length
                ? "border-dashed border-indigo-400 bg-surface"
                : "border-dashed border-line bg-surface";
        return (
          <span key={i} data-slot={good ? "right" : bad ? "wrong" : tile !== undefined ? "filled" : "empty"} className={`relative grid h-14 min-w-0 max-w-14 flex-1 place-items-center rounded-2xl border-2 text-2xl font-extrabold transition-colors duration-200 motion-reduce:transition-none ${tone} ${className}`}>
            {tile !== undefined && display(tile)}
            {tile === undefined && given.includes(i) && <span data-given className="opacity-45">{display(piece)}</span>}
            {(good || bad) && (
              <span className={`absolute -right-1 -top-1.5 grid h-5 w-5 place-items-center rounded-full text-white ring-2 ring-surface ${good ? "bg-emerald-600" : "bg-rose-600"}`}>
                {good ? <Check className="h-3 w-3" strokeWidth={3.5} /> : <X className="h-3 w-3" strokeWidth={3.5} />}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
