import React from "react";
import type { WorksheetSource } from "../../types";
import type { Line, TapQuestion } from "./questions";

/** The pencil version of a tap question: the same pictures, and a ring round the right one. */
export function tapSheetFor<P, A>(build: (params: P, index: number) => TapQuestion<A>, { text, ring, Art, isWide }: {
  text(line: Line): string;
  /** "Circle it." */
  ring(): string;
  Art: React.FC<{ art: A; size: number | string }>;
  isWide(art: A): boolean;
}): WorksheetSource<P> {
  return {
    build,
    prompt: (q: TapQuestion<A>) => text(q.line),
    printed: (q: TapQuestion<A>) => ({ text: `${text(q.line)} ${ring()}`, answer: text(q.choices.find((c) => c.right)!.label) }),
    figure: (q: TapQuestion<A>) => (
      <span className="inline-flex items-center gap-4">
        {q.model && <span className={`block rounded border-2 border-slate-500 p-2 ${isWide(q.model.art) ? "w-72" : "h-20 w-20"}`}><Art art={q.model.art} size={56} /></span>}
        {q.choices.map((c) => <span key={c.id} className="block h-20 w-20 p-2"><Art art={c.art} size={60} /></span>)}
      </span>
    ),
  };
}
