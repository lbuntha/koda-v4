/**
 * The "why" card after a wrong answer: the word split into its pieces with the
 * one that matters lit up, a hear button, and one line — the learner's help
 * (a hint or meaning, in the language they read), or for a reader of the
 * course's own language the piece's sound name. "Got it" goes on.
 */

import React from "react";
import { Volume2 } from "lucide-react";
import { UIButton } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { SoundNames } from "../../soundNames/store";
import { helpOf } from "../items";
import { glyph } from "../letters";
import { sayLetter, sayText, usePathCourse } from "../pathCourse";
import type { Why } from "./questions";

export const WhyCard: React.FC<{ why: Why; /** The stop's own hint, for a word's card. */ hint?: string; onGotIt(): void }> = ({ why, hint, onGotIt }) => {
  const { t } = useT();
  const pc = usePathCourse();
  const piece = why.parts[why.hi] ?? why.parts[0] ?? "";
  const line = pc.help ? why.letter?.hint || hint || (why.word ? helpOf(why.word, pc.help).meaning : "") : why.parts.length > 1 || why.letter ? SoundNames.spoken(pc.id, piece) : "";
  const hear = () => void (why.word ? sayText(pc, why.word.text, why.word.audio) : why.letter ? sayLetter(pc, why.letter.letter) : sayText(pc, why.say));
  const lineLang = pc.help ?? pc.language;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex justify-center" role="dialog" aria-modal="true" aria-labelledby="practice-why-title">
      <div className="w-full max-w-xl animate-[koda-sheet-in_240ms_cubic-bezier(0.32,0.72,0,1)] rounded-t-3xl border border-line bg-surface px-5 pb-6 pt-5 shadow-2xl">
        <p id="practice-why-title" className="text-base font-black text-rose-600 dark:text-rose-300">
          {t("khmerPath.practice.why.title")}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2" lang={pc.language} dir={pc.dir} data-testid="practice-why-parts">
          {why.parts.map((p, i) => (
            <React.Fragment key={i}>
              {i > 0 ? <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-line" /> : null}
              <span className={`rounded-2xl px-3 py-1 text-4xl font-bold ${i === why.hi && why.parts.length > 1 ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200" : "text-ink"}`}>
                {why.parts.length === 1 && why.letter ? glyph(p) : p}
              </span>
            </React.Fragment>
          ))}
        </div>
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={hear}
            aria-label={t("khmerPath.practice.why.hear")}
            className="grid h-14 w-14 place-items-center rounded-full bg-indigo-600 text-white shadow transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300"
          >
            <Volume2 className="h-7 w-7" aria-hidden />
          </button>
        </div>
        {line ? (
          <p lang={lineLang} className="mt-4 text-center text-lg font-bold text-body">
            {line}
          </p>
        ) : null}
        <div className="mt-5">
          <UIButton fullWidth size="lg" onClick={onGotIt} autoFocus>
            {t("khmerPath.practice.why.gotIt")}
          </UIButton>
        </div>
      </div>
    </div>
  );
};
