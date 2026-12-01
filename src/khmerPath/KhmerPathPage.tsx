/**
 * The Khmer Path: the 33 consonants in the school book's order, one letter at a
 * time — meet it (see it, hear it, a word with it), then write it with the trace
 * ladder. One big button always opens the next letter, so a child who cannot
 * read the screen still knows where to go.
 *
 * Words and English hints show to children only once a Khmer reader has checked
 * them (see letters.ts); authors see them with a "needs a check" badge.
 */

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Check, PenLine, Play, Volume2 } from "lucide-react";
import { UIBadge, UIButton, UIProgressBar } from "../components/ui";
import { themeSystem } from "../lib/themeSystem";
import { useT } from "../lib/i18n";
import { useTraceShelf } from "../trace/data/shelf";
import { TraceProgress } from "../trace/progress/store";
import { TracePlayer } from "../trace/player/TracePlayer";
import { sayUnit, useUnitVoices } from "../library/unitVoices";
import { say } from "../library/voice";
import { WordPicture } from "../puzzles/ui/WordPicture";
import { PATH_LETTERS, type PathLetter, type Series } from "./letters";
import { KhmerPathProgress } from "./progress";
import { canWrite, doneCount, nextLetter, showsContent, stateOf, traceItemsFor } from "./path";

interface Props {
  onExit(): void;
  onAwardXp?(xp: number): void;
  /** Can edit content: sees words and hints not yet checked, marked as such. */
  isAuthor?: boolean;
  /** A letter is being written — the host can give the phone its whole screen. */
  onPlayingChange?(playing: boolean): void;
}

const EYEBROW = "text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300";

type Open = { id: string; step: "meet" | "trace" | "done" };

export const KhmerPathPage: React.FC<Props> = ({ onExit, onAwardXp, isAuthor = false, onPlayingChange }) => {
  const { t } = useT();
  const shelf = useTraceShelf();
  useUnitVoices();
  useSyncExternalStore(KhmerPathProgress.subscribe, KhmerPathProgress.version);
  useSyncExternalStore(TraceProgress.subscribe, TraceProgress.version);
  const record = KhmerPathProgress.all();
  const traces = useMemo(() => traceItemsFor(Object.values(shelf.bundles)), [shelf.bundles]);
  const [open, setOpen] = useState<Open | null>(null);

  const playing = open?.step === "trace";
  useEffect(() => {
    onPlayingChange?.(playing);
  }, [playing, onPlayingChange]);
  useEffect(() => () => onPlayingChange?.(false), [onPlayingChange]);

  const letter = open ? PATH_LETTERS.find((l) => l.id === open.id) ?? null : null;
  if (open && letter) {
    const trace = traces.get(letter.letter);
    if (open.step === "trace" && trace) {
      return (
        <TracePlayer
          key={trace.item.id}
          item={trace.item}
          plan={trace.plan}
          source={trace.source}
          onAwardXp={onAwardXp}
          onResult={(step, result) => {
            // Watching the strokes is not writing: only a traced pass counts.
            if (result.accepted && step !== "watch") KhmerPathProgress.mark(letter.id, "trace");
          }}
          onExit={() => setOpen({ id: letter.id, step: KhmerPathProgress.all()[letter.id]?.trace ? "done" : "meet" })}
        />
      );
    }
    if (open.step === "done") {
      const next = nextLetter(KhmerPathProgress.all());
      return (
        <LetterDone
          letter={letter}
          next={next}
          onNext={() => next && setOpen({ id: next.id, step: "meet" })}
          onBack={() => setOpen(null)}
        />
      );
    }
    return (
      <MeetLetter
        letter={letter}
        isAuthor={isAuthor}
        canTrace={Boolean(trace)}
        onBack={() => setOpen(null)}
        onDone={() => {
          KhmerPathProgress.mark(letter.id, "meet");
          // A letter with no published tracing yet is done once met.
          if (trace) setOpen({ id: letter.id, step: "trace" });
          else {
            KhmerPathProgress.mark(letter.id, "trace");
            setOpen({ id: letter.id, step: "done" });
          }
        }}
      />
    );
  }

  const next = nextLetter(record);
  const done = doneCount(record);
  const series = (s: Series) => PATH_LETTERS.filter((l) => l.series === s);

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-10">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onExit}
          aria-label={t("khmerPath.back")}
          className={themeSystem.button("ghost", "icon")}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <h1 className="text-xl font-black text-ink">{t("khmerPath.title")}</h1>
      </div>

      <section className={`${themeSystem.card("default")} ${themeSystem.spacing.card} space-y-4`}>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted">{t("khmerPath.hint")}</p>
            <p className="mt-1 font-mono text-sm font-black text-ink tabular-nums">
              {t("khmerPath.progress", { done: String(done), total: String(PATH_LETTERS.length) })}
            </p>
          </div>
          {next ? (
            <span lang="km" aria-hidden className="text-5xl font-bold leading-none text-indigo-700 dark:text-indigo-300">
              {next.letter}
            </span>
          ) : null}
        </div>
        <UIProgressBar value={done} max={PATH_LETTERS.length} label={t("khmerPath.title")} />
        {next ? (
          <UIButton fullWidth size="lg" icon={<Play className="h-5 w-5" />} onClick={() => setOpen({ id: next.id, step: "meet" })}>
            {done ? t("khmerPath.continue", { letter: next.letter }) : t("khmerPath.start")}
          </UIButton>
        ) : (
          <p className="rounded-2xl bg-emerald-100 px-4 py-3 text-center font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            {t("khmerPath.allDone")}
          </p>
        )}
      </section>

      {([1, 2] as const).map((s) => (
        <section key={s} aria-labelledby={`khmer-series-${s}`} className="space-y-2">
          <h2 id={`khmer-series-${s}`} className={EYEBROW}>
            {t(s === 1 ? "khmerPath.series1" : "khmerPath.series2")}
          </h2>
          <ol className="grid grid-cols-5 gap-2 sm:grid-cols-8">
            {series(s).map((l) => {
              const state = stateOf(l, record);
              const isNext = next?.id === l.id;
              const trace = traces.get(l.letter);
              const writes = trace ? canWrite(TraceProgress.get(trace.item.id)) : false;
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => setOpen({ id: l.id, step: "meet" })}
                    aria-label={`${l.letter}. ${t(`khmerPath.state.${state}`)}${writes ? `. ${t("khmerPath.canWrite")}` : ""}`}
                    className={`relative grid aspect-square w-full place-items-center rounded-2xl border-2 text-3xl font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      state === "done"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                        : isNext
                          ? "border-indigo-400 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200"
                          : "border-line bg-surface text-ink"
                    }`}
                  >
                    <span lang="km">{l.letter}</span>
                    {state === "done" ? (
                      <span aria-hidden className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    ) : null}
                    {writes ? (
                      <span aria-hidden className="absolute bottom-1 right-1 text-indigo-600 dark:text-indigo-300">
                        <PenLine className="h-3.5 w-3.5" />
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
};

/** Step 1: the letter, its name, and a word with it. */
const MeetLetter: React.FC<{
  letter: PathLetter;
  isAuthor: boolean;
  canTrace: boolean;
  onBack(): void;
  onDone(): void;
}> = ({ letter, isAuthor, canTrace, onBack, onDone }) => {
  const { t, language } = useT();
  const content = showsContent(letter, isAuthor);
  const englishHints = language === "en";

  // Say the letter's name as it appears: hearing it is the point of this step.
  useEffect(() => {
    void sayUnit(letter.letter);
  }, [letter.letter]);

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-10">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label={t("khmerPath.back")} className={themeSystem.button("ghost", "icon")}>
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className={EYEBROW}>{t("khmerPath.meetTitle")}</p>
        {isAuthor && !letter.checked ? <UIBadge variant="danger">{t("khmerPath.needsCheck")}</UIBadge> : null}
      </div>

      <button
        type="button"
        onClick={() => void sayUnit(letter.letter)}
        aria-label={t("khmerPath.hearLetter", { letter: letter.letter })}
        className={`${themeSystem.card("interactive")} grid w-full place-items-center gap-1 py-8`}
      >
        <span lang="km" className="text-[7.5rem] font-bold leading-none text-ink">
          {letter.letter}
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-700 dark:text-indigo-300">
          <Volume2 className="h-4 w-4" aria-hidden />
          {content && englishHints ? `“${letter.name}”` : t("khmerPath.tapToHear")}
        </span>
      </button>

      {content && englishHints ? (
        <p className="text-center text-base font-semibold text-body">{t("khmerPath.soundsLike", { hint: letter.hint })}</p>
      ) : null}

      {content && letter.word ? (
        <button
          type="button"
          onClick={() => void say(letter.word!.km, "km")}
          aria-label={t("khmerPath.hearWord", { word: letter.word.km })}
          className={`${themeSystem.card("interactive")} flex w-full items-center gap-4 p-4 text-left`}
        >
          {letter.word.picture ? <WordPicture id={`rebus-${letter.word.picture}`} label={letter.word.en} size={72} /> : null}
          <span className="min-w-0 flex-1">
            <span lang="km" className="block text-3xl font-bold text-ink">
              {letter.word.km}
            </span>
            {englishHints ? <span className="block text-sm text-muted">{letter.word.en}</span> : null}
          </span>
          <Volume2 className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden />
        </button>
      ) : null}

      <UIButton fullWidth size="lg" icon={canTrace ? <PenLine className="h-5 w-5" /> : <Check className="h-5 w-5" />} onClick={onDone}>
        {canTrace ? t("khmerPath.writeIt") : t("khmerPath.gotIt")}
      </UIButton>
    </div>
  );
};

/** The end of a letter: what was learned, and the next one. */
const LetterDone: React.FC<{ letter: PathLetter; next: PathLetter | null; onNext(): void; onBack(): void }> = ({
  letter,
  next,
  onNext,
  onBack,
}) => {
  const { t } = useT();
  return (
    <div className="mx-auto max-w-xl space-y-5 pb-10 pt-6 text-center">
      <span lang="km" className="block text-[6rem] font-bold leading-none text-emerald-700 dark:text-emerald-300">
        {letter.letter}
      </span>
      <h2 className="text-2xl font-black text-ink">{t("khmerPath.learned", { letter: letter.letter })}</h2>
      {next ? (
        <UIButton fullWidth size="lg" icon={<Play className="h-5 w-5" />} onClick={onNext}>
          {t("khmerPath.nextLetter", { letter: next.letter })}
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
