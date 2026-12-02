/**
 * The Khmer Path: the 33 consonants in the school book's order, one letter at a
 * time — meet it (see it, hear it, a word with it), then write it with the trace
 * ladder. One big button always opens the next letter, so a child who cannot
 * read the screen still knows where to go.
 *
 * Words and English hints show to children only once a Khmer reader has checked
 * them (see letters.ts); authors see them with a "needs a check" badge.
 */

import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Check, ListChecks, PenLine, Play, Volume2 } from "lucide-react";
import { UIBadge, UIButton, UIProgressBar } from "../components/ui";
import { themeSystem } from "../lib/themeSystem";
import { useT } from "../lib/i18n";
import { useTraceShelf } from "../trace/data/shelf";
import { TraceProgress } from "../trace/progress/store";
import { TracePlayer } from "../trace/player/TracePlayer";
import { UnitVoices, sayUnit, useUnitVoices } from "../library/unitVoices";
import { canSpeak, say } from "../library/voice";
import { WordPicture } from "../puzzles/ui/WordPicture";
import { glyph, PATH_LETTERS, type PathLetter } from "./letters";
import { KhmerPathProgress, type PathStep } from "./progress";
import { canWrite, coreOf, doneCount, flowOfStop, lettersOf, withPublished, metLetters, firstNotDone, showsContent, stopsFromUnits, unitReached, stateOf, stopDone, traceItemsFor, type Stop } from "./path";
import { findRound, type RoundSettings } from "./find";
import { FindRound } from "./FindRound";
import { ReadRound } from "./ReadRound";
import { readSteps } from "./read";
import { hasRead, ReadContent, usePathUnits, useReadContent } from "./readContent";
import { pictureId } from "./content";

interface Props {
  onExit(): void;
  onAwardXp?(xp: number): void;
  /** Can edit content: sees words and hints not yet checked, marked as such. */
  isAuthor?: boolean;
  /** A letter is being written — the host can give the phone its whole screen. */
  onPlayingChange?(playing: boolean): void;
}

/** A letter's tile: a vowel sign larger (it is small on its circle), a longer symbol (កក, គ្រូ, a word) smaller. */
const tileSize = (l: PathLetter) => {
  const n = [...l.letter].length;
  return l.series && n <= 2 ? "text-3xl" : n <= 3 ? "text-4xl" : n <= 5 ? "text-2xl" : "text-base";
};

const EYEBROW = "text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300";

type Open = { id: string; step: "meet" | "find" | "trace" | "read" | "done" | "check" | "checkRead" };

export const KhmerPathPage: React.FC<Props> = ({ onExit, onAwardXp, isAuthor = false, onPlayingChange }) => {
  const { t, language } = useT();
  const shelf = useTraceShelf();
  useUnitVoices();
  useSyncExternalStore(KhmerPathProgress.subscribe, KhmerPathProgress.version);
  useSyncExternalStore(TraceProgress.subscribe, TraceProgress.version);
  const record = KhmerPathProgress.all();
  // The course's units (the Studio's), and the content of the ones near the child.
  const units = usePathUnits("km");
  const reached = units?.length ? unitReached(units, record) : 0;
  const reads = useReadContent("km", (us) => unitReached(us, KhmerPathProgress.all()), units?.[reached]?.id ?? "");
  // The letters as published in the Studio (name, hint, word), else as built in.
  // and the stops that are not built-in letters (vowels …) from their published meeting.
  const stops = useMemo(() => {
    const contentOf = (id: string) => reads[id];
    return stopsFromUnits(units, withPublished(PATH_LETTERS, contentOf), contentOf, (id) => reads[id]?.steps);
  }, [units, reads]);
  const letters = useMemo(() => lettersOf(stops), [stops]);
  const traces = useMemo(() => traceItemsFor(Object.values(shelf.bundles), letters), [shelf.bundles, letters]);
  /** A stop with reading published asks for its Read step too. */
  const needsRead = useCallback((id: string) => hasRead(reads[id]), [reads]);
  const traceVersion = TraceProgress.version();

  // A letter the child can already write (here, in Trace, or on another device)
  // has its write step done: the ladder is the one record of writing.
  useEffect(() => {
    const rec = KhmerPathProgress.all();
    for (const l of letters) {
      const entry = traces.get(l.letter);
      if (entry && !rec[l.id]?.trace && canWrite(TraceProgress.get(entry.item.id))) KhmerPathProgress.mark(l.id, "trace");
    }
  }, [traces, traceVersion, letters]);
  const [open, setOpen] = useState<Open | null>(null);

  const playing = open?.step === "trace";
  useEffect(() => {
    onPlayingChange?.(playing);
  }, [playing, onPlayingChange]);
  useEffect(() => () => onPlayingChange?.(false), [onPlayingChange]);

  const settings: RoundSettings = {
    canHear: (l) => Boolean(UnitVoices.clipFor(l.letter)) || canSpeak("km"),
    showsWord: (l) => showsContent(l, isAuthor),
  };
  /** A step this stop can show now: no tracing published, or no reading published, is passed over. */
  const canShow = (stop: Stop, step: PathStep) =>
    step === "read" ? hasRead(reads[stop.id]) : step === "trace" ? stop.kind === "letter" && traces.has(stop.letter.letter) : true;
  const asOpen = (stop: Stop, step: PathStep | "done"): Open =>
    stop.kind === "check"
      ? { id: stop.id, step: step === "read" ? "checkRead" : "check" }
      : { id: stop.id, step: step === "trace" ? "trace" : step };
  /** Opening a stop: where the child left off when only its reading is left, else at its first step. */
  const firstStep = (stop: Stop): Open => {
    const rec = KhmerPathProgress.all()[stop.id];
    const flow = flowOfStop(stop);
    const coreDone = coreOf(flow).every((s) => s === "read" || rec?.[s]);
    if (coreDone && flow.includes("read") && !rec?.read && canShow(stop, "read") && coreOf(flow).some((s) => s !== "read")) return asOpen(stop, "read");
    return asOpen(stop, flow.find((s) => canShow(stop, s)) ?? flow[0]);
  };
  /** After a step: the stop's next step it can show (a tracing not published yet counts as written), else done. */
  const advance = (stop: Stop, from: PathStep) => {
    const flow = flowOfStop(stop);
    for (const s of flow.slice(flow.indexOf(from) + 1)) {
      if (s === "trace" && !canShow(stop, s)) {
        KhmerPathProgress.mark(stop.id, "trace");
        continue;
      }
      if (canShow(stop, s)) return setOpen(asOpen(stop, s));
    }
    if (stop.kind === "check") goOn(stop.id);
    else setOpen({ id: stop.id, step: "done" });
  };
  const openStop = (stop: Stop) => {
    // A stop further on than the units on this phone: fetch its unit now (quietly; the stored copy is used meanwhile).
    const at = units?.findIndex((u) => u.stops.includes(stop.id)) ?? -1;
    if (at >= 0 && !reads[stop.id]) void ReadContent.refresh("km", () => at);
    setOpen(firstStep(stop));
  };
  const after = (fromId: string) => {
    const next = firstNotDone(stops, KhmerPathProgress.all(), needsRead);
    return next && next.id !== fromId ? next : null;
  };
  const goOn = (fromId: string) => {
    const next = after(fromId);
    setOpen(next ? firstStep(next) : null);
  };
  const readTitle = t("khmerPath.read.title");

  const stop = open ? stops.find((s) => s.id === open.id) ?? null : null;

  if (open && stop?.kind === "check" && open.step === "checkRead" && hasRead(reads[stop.id])) {
    return (
      <ReadRound
        key={`${stop.id}-read`}
        title={readTitle}
        stopId={stop.id}
        steps={readSteps(reads[stop.id], reads)}
        onBack={() => setOpen(null)}
        onFinish={({ xp }) => {
          KhmerPathProgress.mark(stop.id, "read");
          if (xp > 0) onAwardXp?.(xp);
          advance(stop, "read");
        }}
      />
    );
  }

  if (open && stop?.kind === "check") {
    return (
      <FindRound
        key={stop.id}
        title={t("khmerPath.check.title", { letters: stop.letters.map((l) => glyph(l.letter)).join(" ") })}
        log={{ kind: "check", stopId: stop.id }}
        questions={findRound(stop.letters, letters, metLetters(KhmerPathProgress.all()), settings)}
        onBack={() => setOpen(null)}
        onFinish={({ xp }) => {
          KhmerPathProgress.mark(stop.id, "find");
          if (xp > 0) onAwardXp?.(xp);
          advance(stop, "find");
        }}
      />
    );
  }

  if (open && stop?.kind === "letter") {
    const letter = stop.letter;
    const trace = traces.get(letter.letter);
    if (open.step === "read" && hasRead(reads[letter.id])) {
      return (
        <ReadRound
          key={`${letter.id}-read`}
          title={readTitle}
          stopId={letter.id}
          steps={readSteps(reads[letter.id], reads)}
          onBack={() => setOpen(null)}
          onFinish={({ xp }) => {
            KhmerPathProgress.mark(letter.id, "read");
            if (xp > 0) onAwardXp?.(xp);
            advance(stop, "read");
          }}
        />
      );
    }
    if (open.step === "find") {
      return (
        <FindRound
          key={`${letter.id}-find`}
          title={t("khmerPath.find.title")}
          log={{ kind: "find", stopId: letter.id }}
          questions={findRound([letter], letters, metLetters(KhmerPathProgress.all()), settings)}
          onBack={() => setOpen({ id: letter.id, step: "meet" })}
          onFinish={({ xp }) => {
            KhmerPathProgress.mark(letter.id, "find");
            if (xp > 0) onAwardXp?.(xp);
            advance(stop, "find");
          }}
        />
      );
    }
    if (open.step === "trace" && trace) {
      return (
        <TracePlayer
          key={trace.item.id}
          item={trace.item}
          plan={trace.plan}
          source={trace.source}
          onAwardXp={onAwardXp}
          onExit={() => {
            // Written when the trace ladder says so ("can write"), not on watching or a few tries.
            const writes = canWrite(TraceProgress.get(trace.item.id));
            if (writes) {
              KhmerPathProgress.mark(letter.id, "trace");
              advance(stop, "trace");
            } else setOpen({ id: letter.id, step: "meet" });
          }}
        />
      );
    }
    if (open.step === "done") {
      const next = after(letter.id);
      return <LetterDone letter={letter} next={next} onNext={() => next && openStop(next)} onBack={() => setOpen(null)} />;
    }
    return (
      <MeetLetter
        letter={letter}
        isAuthor={isAuthor}
        onBack={() => setOpen(null)}
        onDone={() => {
          KhmerPathProgress.mark(letter.id, "meet");
          advance(stop, "meet");
        }}
      />
    );
  }

  const next = firstNotDone(stops, record, needsRead);
  // Counts and ticks never go down when reading is published later: a letter
  // is learned once met, found and written. Reading still waiting is what the
  // big button offers next.
  const done = doneCount(record, letters);
  // One section per unit, under its title (the chart's rows, the vowels …).
  const unitTitle = (order: number) => {
    const title = units?.find((u) => u.order === order)?.title ?? {};
    return title[language] || title.en || Object.values(title).find(Boolean) || "";
  };
  const sections: { key: string; title: string; stops: Stop[] }[] = [];
  for (const st of stops) {
    const first = st.kind === "letter" ? st.letter : st.letters[0];
    const group = st.kind === "check" ? st.group : first.group;
    const key = `unit-${group}`;
    let section = sections.find((x) => x.key === key);
    if (!section) {
      section = { key, title: unitTitle(group) || (st.kind === "letter" ? lettersOf(stops).filter((l) => l.group === group).map((l) => l.letter).join(" ") : ""), stops: [] };
      sections.push(section);
    }
    section.stops.push(st);
  }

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
              {t("khmerPath.progress", { done: String(done), total: String(letters.length) })}
            </p>
          </div>
          {next?.kind === "letter" ? (
            <span lang="km" aria-hidden className="text-5xl font-bold leading-none text-indigo-700 dark:text-indigo-300">
              {glyph(next.letter.letter)}
            </span>
          ) : next ? (
            <ListChecks aria-hidden className="h-10 w-10 text-indigo-700 dark:text-indigo-300" />
          ) : null}
        </div>
        <UIProgressBar value={done} max={letters.length} label={t("khmerPath.title")} />
        {next ? (
          <UIButton fullWidth size="lg" icon={<Play className="h-5 w-5" />} onClick={() => openStop(next)}>
            {next.kind === "check"
              ? t("khmerPath.check.next")
              : done || record[next.id]
                ? t("khmerPath.continue", { letter: glyph(next.letter.letter) })
                : t("khmerPath.start", { letter: glyph(next.letter.letter) })}
          </UIButton>
        ) : (
          <p className="rounded-2xl bg-emerald-100 px-4 py-3 text-center font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            {t("khmerPath.allDone")}
          </p>
        )}
      </section>

      {sections.map((section) => (
        <section key={section.key} aria-labelledby={`khmer-${section.key}`} className="space-y-2">
          <h2 id={`khmer-${section.key}`} lang={section.key.startsWith("unit") ? "km" : undefined} className={EYEBROW}>
            {section.title}
          </h2>
          <ol className="grid grid-cols-5 gap-2 sm:grid-cols-8">
            {section.stops.map((st) => {
              const isDone = stopDone(st, record);
              const isNext = next?.id === st.id;
              const tone = isDone
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                : isNext
                  ? "border-indigo-400 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200"
                  : "border-line bg-surface text-ink";
              const tick = isDone ? (
                <span aria-hidden className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white">
                  <Check className="h-3 w-3" />
                </span>
              ) : null;
              const base = `relative grid aspect-square w-full place-items-center rounded-2xl border-2 font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${tone}`;
              if (st.kind === "check") {
                const letters = st.letters.map((l) => glyph(l.letter)).join(" ");
                return (
                  <li key={st.id}>
                    <button
                      type="button"
                      onClick={() => openStop(st)}
                      aria-label={`${t("khmerPath.check.title", { letters })}. ${t(`khmerPath.state.${isDone ? "done" : "new"}`)}`}
                      className={`${base} text-xs`}
                    >
                      <span className="grid place-items-center gap-0.5">
                        <ListChecks aria-hidden className="h-6 w-6" />
                        <span>{t("khmerPath.check.short")}</span>
                      </span>
                      {tick}
                    </button>
                  </li>
                );
              }
              const l = st.letter;
              const state = stateOf(l, record);
              const trace = traces.get(l.letter);
              const writes = trace ? canWrite(TraceProgress.get(trace.item.id)) : false;
              return (
                <li key={st.id}>
                  <button
                    type="button"
                    onClick={() => openStop(st)}
                    aria-label={`${glyph(l.letter)}. ${t(`khmerPath.state.${state}`)}${writes ? `. ${t("khmerPath.canWrite")}` : ""}`}
                    className={`${base} ${tileSize(l)}`}
                  >
                    <span lang="km">{glyph(l.letter)}</span>
                    {tick}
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
  onBack(): void;
  onDone(): void;
}> = ({ letter, isAuthor, onBack, onDone }) => {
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
        aria-label={t("khmerPath.hearLetter", { letter: glyph(letter.letter) })}
        className={`${themeSystem.card("interactive")} grid w-full place-items-center gap-1 py-8`}
      >
        <span lang="km" className="text-[7.5rem] font-bold leading-none text-ink">
          {glyph(letter.letter)}
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-700 dark:text-indigo-300">
          <Volume2 className="h-4 w-4" aria-hidden />
          {content && englishHints && letter.name ? `“${letter.name}”` : t("khmerPath.tapToHear")}
        </span>
      </button>

      {content && englishHints && letter.hint ? (
        <p className="text-center text-base font-semibold text-body">{t("khmerPath.soundsLike", { hint: letter.hint })}</p>
      ) : null}

      {content && letter.word ? (
        <button
          type="button"
          onClick={() => void say(letter.word!.km, "km", letter.word!.audio ?? undefined)}
          aria-label={t("khmerPath.hearWord", { word: letter.word.km })}
          className={`${themeSystem.card("interactive")} flex w-full items-center gap-4 p-4 text-left`}
        >
          {letter.word.picture ? <WordPicture id={pictureId(letter.word.picture)} label={letter.word.en} size={72} /> : null}
          <span className="min-w-0 flex-1">
            <span lang="km" className="block text-3xl font-bold text-ink">
              {letter.word.km}
            </span>
            {englishHints ? <span className="block text-sm text-muted">{letter.word.en}</span> : null}
          </span>
          <Volume2 className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden />
        </button>
      ) : null}

      <UIButton fullWidth size="lg" icon={<Play className="h-5 w-5" />} onClick={onDone}>
        {t("khmerPath.findIt")}
      </UIButton>
    </div>
  );
};

/** The end of a letter: what was learned, and the next one. */
const LetterDone: React.FC<{ letter: PathLetter; next: Stop | null; onNext(): void; onBack(): void }> = ({
  letter,
  next,
  onNext,
  onBack,
}) => {
  const { t } = useT();
  return (
    <div className="mx-auto max-w-xl space-y-5 pb-10 pt-6 text-center">
      <span lang="km" className="block text-[6rem] font-bold leading-none text-emerald-700 dark:text-emerald-300">
        {glyph(letter.letter)}
      </span>
      <h2 className="text-2xl font-black text-ink">{t("khmerPath.learned", { letter: glyph(letter.letter) })}</h2>
      {next ? (
        <UIButton fullWidth size="lg" icon={<Play className="h-5 w-5" />} onClick={onNext}>
          {next.kind === "letter" ? t("khmerPath.nextLetter", { letter: glyph(next.letter.letter) }) : t("khmerPath.check.next")}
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
