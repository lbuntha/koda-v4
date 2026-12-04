/**
 * A stop mastered: the skills' own reward (stars and XP, as `scoreRound` gave
 * them), and the unit's prize picture with one piece uncovered per stop of the
 * unit done. One big "Next" goes on.
 */

import React from "react";
import { Play, Star } from "lucide-react";
import { UIButton, UIXpReward } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { WordPicture } from "../../puzzles/ui/WordPicture";
import { pictureId } from "../content";
import { glyph } from "../letters";
import type { Stop } from "../path";
import { usePathCourse } from "../pathCourse";

export interface Prize {
  /** The unit's picture (an icon name or a library photo), or none: a star. */
  picture: string | null;
  pieces: number;
  open: number;
}

interface Props {
  title: string;
  /** The letter, shown big (none for a check). */
  symbol?: string;
  /** The practice's reward; none when the stop was finished without practising now. */
  result: { stars: 1 | 2 | 3; xp: number; mistakes: number } | null;
  prize: Prize | null;
  next: Stop | null;
  onNext(): void;
  onBack(): void;
}

const PrizeBoard: React.FC<{ prize: Prize }> = ({ prize }) => {
  const { t } = useT();
  const cols = Math.ceil(Math.sqrt(prize.pieces));
  const rows = Math.ceil(prize.pieces / cols);
  const left = prize.pieces - prize.open;
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
        {left > 0 ? t("khmerPath.practice.prizeLeft", { n: String(left) }) : t("khmerPath.practice.prizeDone")}
      </p>
      <div role="img" aria-label={t("khmerPath.practice.prize", { n: String(prize.open), total: String(prize.pieces) })} className="relative mx-auto h-40 w-40 overflow-hidden rounded-3xl border-2 border-indigo-200 bg-white dark:border-indigo-800 dark:bg-slate-900">
        <div className="absolute inset-0 grid place-items-center">
          {prize.picture ? <WordPicture id={pictureId(prize.picture)} label="" size={128} /> : <Star aria-hidden className="h-28 w-28 fill-indigo-500 text-indigo-500" />}
        </div>
        <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}>
          {Array.from({ length: cols * rows }, (_, i) => {
            // A spare square (5 pieces on a 3 × 2 grid) opens with the last piece.
            const covered = prize.open < prize.pieces && (i >= prize.open);
            return <span key={i} data-covered={covered} className={`border border-white/70 transition-opacity duration-700 dark:border-slate-900/70 ${covered ? "bg-indigo-200 dark:bg-indigo-900" : "opacity-0"}`} />;
          })}
        </div>
      </div>
    </div>
  );
};

/**
 * A label with a course letter in it ("You learned ក!"): the letter marked as the course's language,
 * so it gets that script's font at a readable size, not the label's own font.
 */
const WithLetter: React.FC<{ text: string; letter: string }> = ({ text, letter }) => {
  const pc = usePathCourse();
  const at = letter ? text.indexOf(letter) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span lang={pc.language} dir={pc.dir} className="text-[1.3em] leading-none">
        {letter}
      </span>
      {text.slice(at + letter.length)}
    </>
  );
};

export const Mastered: React.FC<Props> = ({ title, symbol, result, prize, next, onNext, onBack }) => {
  const { t } = useT();
  const pc = usePathCourse();
  const nextLetter = next?.kind === "letter" ? glyph(next.letter.letter) : "";
  return (
    <div className="mx-auto max-w-xl space-y-5 pb-10 pt-6 text-center">
      {symbol ? (
        <span lang={pc.language} dir={pc.dir} className="block text-[5rem] font-bold leading-none text-emerald-700 dark:text-emerald-300">
          {glyph(symbol)}
        </span>
      ) : null}
      <h2 className="text-2xl font-black text-ink">
        <WithLetter text={title} letter={symbol ? glyph(symbol) : ""} />
      </h2>
      {result ? (
        <>
          <div className="flex justify-center gap-1" role="img" aria-label={t("khmerPath.practice.stars", { n: String(result.stars) })}>
            {[1, 2, 3].map((n) => (
              <Star key={n} aria-hidden className={`h-9 w-9 ${n <= result.stars ? "fill-indigo-500 text-indigo-500" : "text-line"}`} />
            ))}
          </div>
          <UIXpReward xp={result.xp} title={t("khmerPath.practice.mastered")} format={(n) => `+${n} XP`} />
        </>
      ) : null}
      {prize && prize.pieces > 1 ? <PrizeBoard prize={prize} /> : null}
      {next ? (
        <UIButton fullWidth size="lg" icon={<Play className="h-5 w-5" />} onClick={onNext}>
          {nextLetter ? <WithLetter text={t("khmerPath.nextLetter", { letter: nextLetter })} letter={nextLetter} /> : t("khmerPath.check.next")}
        </UIButton>
      ) : (
        <p className="font-black text-emerald-800 dark:text-emerald-200">{t("khmerPath.allDone")}</p>
      )}
      <UIButton fullWidth variant="secondary" onClick={onBack}>
        {t("khmerPath.backToLetters")}
      </UIButton>
    </div>
  );
};
