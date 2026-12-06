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
import { Check, ListChecks, Lock, PenLine, Play, Plus, Star, Volume2 } from "lucide-react";
import { UIBadge, UIButton, UIProgressBar } from "../components/ui";
import { themeSystem } from "../lib/themeSystem";
import { useT } from "../lib/i18n";
import { useTraceShelf } from "../trace/data/shelf";
import { TraceProgress } from "../trace/progress/store";
import { TracePlayer } from "../trace/player/TracePlayer";
import { SoundNames, useSoundNames } from "../soundNames/store";
import { canSpeak, canSpeakAny } from "../library/voice";
import { WordPicture } from "../puzzles/ui/WordPicture";
import { glyph, PATH_LETTERS, type PathLetter } from "./letters";
import { activeLearnerId } from "../lib/learning";
import { MeetChoice } from "./meetChoice";
import { KhmerPathProgress, type PathProgressStore, type PathRecord, type PathStep } from "./progress";
import { prepareCourseForOffline, useCourseRegistrations } from "./courseRegistration";
import { canWrite, coreOf, doneCount, flowOfStop, lettersOf, meetWordFor, withPublished, metLetters, planPath, showsContent, stopsFromUnits, unitReached, stateOf, stopDone, traceItemsFor, type Stop, type UnitStops } from "./path";
import type { RoundSettings } from "./find";
import { Missed } from "./missed";
import { PracticeRound } from "./practice/PracticeRound";
import { practiceFor } from "./practice/questions";
import { Mastered, type Prize } from "./practice/Mastered";
import { hasRead, ReadContent, useCourseView, usePathUnits } from "./readContent";
import { pictureId } from "./content";
import { lookalikeGroups, type CourseView } from "./course";
import { languageName } from "./languages";
import { DiscoveryBack, DiscoveryPlaceHeader } from "../components/learn/DiscoveryPlaceHeader";
import { PathCourseProvider, pathCourseOf, sayIn, sayLetter, sayText, usePathCourse } from "./pathCourse";

interface Props {
  onExit(): void;
  onAwardXp?(xp: number): void;
  /** Can edit content: sees words and hints not yet checked, marked as such. */
  isAuthor?: boolean;
  /** A letter is being written — the host can give the phone its whole screen. */
  onPlayingChange?(playing: boolean): void;
  /** A letter is open (meeting, practice, writing): Discovery steps its title and chips aside. */
  onDeepChange?(deep: boolean): void;
  /** Inside Discovery, under its chips: the shared place header, no Back on the course's first screen. */
  embedded?: boolean;
  /** A live course to play, by id (Khmer when unsaid). */
  courseId?: string;
  /** A course given whole (the Studio's drafts): played as given, nothing downloaded. */
  course?: CourseView;
  /** Where progress goes: the learner's record for this course unless given (a preview keeps it in memory). */
  progress?: PathProgressStore;
  /** A preview: nothing goes in the learning log and nothing is downloaded. */
  practiceOnly?: boolean;
  /** Open this stop at once (the Studio's Preview step). */
  startAt?: string;
}

/** A letter's tile: a vowel sign larger (it is small on its circle), a longer symbol (កក, គ្រូ, a word) smaller. */
const tileSize = (l: PathLetter) => {
  const n = [...l.letter].length;
  return l.series && n <= 2 ? "text-3xl" : n <= 3 ? "text-4xl" : n <= 5 ? "text-2xl" : "text-base";
};

const EYEBROW = "text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300";

type Open = { id: string; step: "meet" | "find" | "trace" | "read" | "done" | "check" | "checkRead"; review?: string[] };

/** The path: a live course (Khmer unless `courseId` says), or a course given whole (`course`). */
// A course given whole is a preview: everything open. A live course opens as skills do (registered, in order, by age).
export const KhmerPathPage: React.FC<Props> = (props) =>
  props.course ? <PathScreen {...props} course={props.course} /> : <LivePath {...props} courseId={props.courseId ?? "km"} gated />;

/** A live course: its units, and the content of the ones near the child, downloaded as the child goes. */
const LivePath: React.FC<Props & { courseId: string; gated: boolean }> = ({ courseId, ...rest }) => {
  useSyncExternalStore(KhmerPathProgress.subscribe, KhmerPathProgress.version);
  const units = usePathUnits(courseId);
  const reachedOf = (us: readonly UnitStops[]) => unitReached(us, KhmerPathProgress.forCourse(courseId).all());
  const reached = units?.length ? reachedOf(units) : 0;
  const course = useCourseView(courseId, reachedOf, units?.[reached]?.id ?? "");
  return <PathScreen {...rest} course={course} />;
};

/** The course's settings for every screen inside: language, help, whether practice is logged. */
const PathScreen: React.FC<Props & { course: CourseView; gated?: boolean }> = (props) => {
  const { language } = useT();
  const { course, practiceOnly = false } = props;
  const pc = useMemo(() => pathCourseOf(course, language, !practiceOnly), [course, language, practiceOnly]);
  return (
    <PathCourseProvider value={pc}>
      <PathBody {...props} />
    </PathCourseProvider>
  );
};

const PathBody: React.FC<Props & { course: CourseView; gated?: boolean }> = ({ onExit, onAwardXp, isAuthor = false, onPlayingChange, onDeepChange, embedded = false, course, progress, practiceOnly = false, startAt, gated = false }) => {
  const { t, language } = useT();
  const registration = useCourseRegistrations();
  // Authors see the whole course; a learner registers, then it opens in order by their age.
  const opensAll = !gated || isAuthor;
  const registered = opensAll || registration.isRegistered(course.id);
  const [registering, setRegistering] = useState(false);
  useEffect(() => {
    if (!gated || !registered || practiceOnly) return;
    const prepare = () => void prepareCourseForOffline(course.id).catch(() => undefined);
    window.addEventListener("online", prepare);
    return () => window.removeEventListener("online", prepare);
  }, [course.id, gated, practiceOnly, registered]);
  const shelf = useTraceShelf();
  useSoundNames(course.id);
  useSyncExternalStore(KhmerPathProgress.subscribe, KhmerPathProgress.version);
  useSyncExternalStore(TraceProgress.subscribe, TraceProgress.version);
  const store = useMemo(() => progress ?? KhmerPathProgress.forCourse(course.id), [progress, course.id]);
  const record = store.all();
  const pc = usePathCourse();
  const units = course.units;
  const reads = course.content;
  // The letters as published in the Studio (name, hint, word), else as built in (Khmer's 33),
  // and the stops that are not built-in letters (vowels, another course's letters) from their published meeting.
  const stops = useMemo(() => {
    const contentOf = (id: string) => reads[id];
    const builtIn = course.id === "km" ? withPublished(PATH_LETTERS, contentOf, pc.help) : [];
    return stopsFromUnits(units, builtIn, contentOf, (id) => reads[id]?.steps, pc.help);
  }, [units, reads, course.id, pc.help]);
  const letters = useMemo(() => lettersOf(stops), [stops]);
  /** Practice's wrong answers: the path's letters, and a preview's other letters of the course. */
  const choiceLetters = useMemo(() => {
    if (!course.poolUnits?.length) return letters;
    const builtIn = course.id === "km" ? withPublished(PATH_LETTERS, (id) => reads[id], pc.help) : [];
    const more = lettersOf(stopsFromUnits(course.poolUnits, builtIn, (id) => reads[id], (id) => reads[id]?.steps, pc.help));
    return [...letters, ...more.filter((l) => !letters.some((k) => k.id === l.id || k.letter === l.letter))];
  }, [course.poolUnits, course.id, letters, reads, pc.help]);
  const traces = useMemo(() => traceItemsFor(Object.values(shelf.bundles), letters, course.language), [shelf.bundles, letters, course.language]);
  /** A stop with reading published asks for its Read step too. */
  const needsRead = useCallback((id: string) => hasRead(reads[id]), [reads]);
  const traceVersion = TraceProgress.version();

  // A letter the child can already write (here, in Trace, or on another device)
  // has its write step done: the ladder is the one record of writing.
  useEffect(() => {
    const rec = store.all();
    for (const l of letters) {
      const entry = traces.get(l.letter);
      if (entry && !rec[l.id]?.trace && canWrite(TraceProgress.get(entry.item.id))) store.mark(l.id, "trace");
    }
  }, [traces, traceVersion, letters, store]);
  const [open, setOpen] = useState<Open | null>(null);
  /** The last practice's reward, for its stop's Mastered screen (after its writing, if any). */
  const [result, setResult] = useState<{ id: string; stars: 1 | 2 | 3; xp: number; mistakes: number } | null>(null);

  const playing = open?.step === "trace";
  useEffect(() => {
    onPlayingChange?.(playing);
  }, [playing, onPlayingChange]);
  useEffect(() => () => onPlayingChange?.(false), [onPlayingChange]);
  const deep = open !== null;
  useEffect(() => {
    onDeepChange?.(deep);
  }, [deep, onDeepChange]);
  useEffect(() => () => onDeepChange?.(false), [onDeepChange]);

  const settings: RoundSettings = {
    canHear: (l) => (course.language === "km" ? Boolean(SoundNames.clipFor("km", l.letter)) || canSpeak("km") : Boolean(SoundNames.clipFor(course.id, l.letter)) || canSpeakAny(course.language)),
    showsWord: (l) => showsContent(l, isAuthor),
  };
  const canHearText = (_text: string, clip?: string | null) => Boolean(clip) || (course.language === "km" ? canSpeak("km") : canSpeakAny(course.language));
  /** A step this stop can show now: no tracing published, or no reading published, is passed over. */
  const canShow = (stop: Stop, step: PathStep) =>
    step === "read" ? hasRead(reads[stop.id]) : step === "trace" ? stop.kind === "letter" && traces.has(stop.letter.letter) : true;
  /** A check's review, chosen when it opens: letters missed before, met before this unit (newest first). */
  const reviewFor = (stop: Extract<Stop, { kind: "check" }>): string[] => {
    const met = store.all();
    return Missed.recent(course.id, 6)
      .filter((id) => met[id]?.meet && !stop.letters.some((l) => l.id === id))
      .slice(0, 3);
  };
  const asOpen = (stop: Stop, step: PathStep | "done"): Open =>
    stop.kind === "check"
      ? step === "read"
        ? { id: stop.id, step: "checkRead" }
        : { id: stop.id, step: "check", ...(pc.logs ? { review: reviewFor(stop) } : {}) }
      : { id: stop.id, step: step === "trace" ? "trace" : step };
  /** Opening a stop: where the child left off when only its reading is left, else at its first step. */
  const firstStep = (stop: Stop): Open => {
    const rec = store.all()[stop.id];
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
        store.mark(stop.id, "trace");
        continue;
      }
      // Reading is practised with the letter: once mastered, it is done.
      if (s === "read" && store.all()[stop.id]?.read) continue;
      if (canShow(stop, s)) return setOpen(asOpen(stop, s));
    }
    setOpen({ id: stop.id, step: "done" });
  };
  /** Practice reached 100: the stop's find (and its reading) are done, XP as a skill gives it, then its writing if it has one left. */
  const mastered = (stop: Stop, r: { stars: 1 | 2 | 3; xp: number; mistakes: number }) => {
    store.mark(stop.id, "find");
    if (canShow(stop, "read")) store.mark(stop.id, "read");
    if (pc.logs && r.xp > 0) onAwardXp?.(r.xp);
    setResult({ id: stop.id, ...r });
    const flow = flowOfStop(stop);
    if (flow.includes("trace") && !store.all()[stop.id]?.trace && canShow(stop, "trace")) return setOpen(asOpen(stop, "trace"));
    if (flow.includes("trace") && !canShow(stop, "trace")) store.mark(stop.id, "trace");
    setOpen({ id: stop.id, step: "done" });
  };
  /** The unit's prize: one piece per stop of the unit done, its first picture word (else a star). */
  const prizeOf = (stopId: string): Prize | null => {
    const unit = units?.find((u) => u.stops.includes(stopId));
    if (!unit) return null;
    const inUnit = stops.filter((s) => unit.stops.includes(s.id));
    const rec = store.all();
    const picture = inUnit.map((s) => (s.kind === "letter" && showsContent(s.letter, isAuthor) ? s.letter.word?.picture : null)).find(Boolean) ?? null;
    return { picture, pieces: inUnit.length, open: inUnit.filter((s) => stopDone(s, rec, needsRead)).length };
  };
  /** A stop's practice: its letters, its words and sentences, and (a check) letters missed before. */
  const practise = (stop: Stop, title: string, onBack: () => void) => (
    <PracticeRound
      key={`${stop.id}-practice`}
      stopId={stop.id}
      title={title}
      hint={stop.kind === "letter" && showsContent(stop.letter, isAuthor) ? stop.letter.hint : undefined}
      log={{ kind: stop.kind === "check" ? "check" : "find", stopId: stop.id }}
      questions={practiceFor({
        targets: stop.kind === "letter" ? [stop.letter] : stop.letters,
        content: reads[stop.id] ?? null,
        all: choiceLetters,
        met: metLetters(store.all()),
        settings,
        canHearText,
        review: stop.kind === "check" ? letters.filter((l) => open?.review?.includes(l.id)) : [],
        lookalikes: lookalikeGroups(course),
      })}
      onBack={onBack}
      onMastered={(r) => mastered(stop, r)}
    />
  );
  const masteredScreen = (stop: Stop) => {
    const next = after(stop.id);
    return (
      <Mastered
        title={stop.kind === "letter" ? t("khmerPath.learned", { letter: glyph(stop.letter.letter) }) : t("khmerPath.practice.checkDone")}
        symbol={stop.kind === "letter" ? stop.letter.letter : undefined}
        result={result?.id === stop.id ? result : null}
        prize={prizeOf(stop.id)}
        next={next}
        onNext={() => next && openStop(next)}
        onBack={() => setOpen(null)}
      />
    );
  };
  const openStop = (stop: Stop) => {
    // A stop further on than the units on this phone: fetch its unit now (quietly; the stored copy is used meanwhile).
    const at = units?.findIndex((u) => u.stops.includes(stop.id)) ?? -1;
    if (at >= 0 && !reads[stop.id] && !practiceOnly) void ReadContent.refresh(course.id, () => at);
    setOpen(firstStep(stop));
  };
  const planOf = (rec: PathRecord) => planPath(stops, units ?? [], rec, { age: registration.age, all: opensAll, needsRead });
  const after = (fromId: string) => {
    const next = planOf(store.all()).next;
    return next && next.id !== fromId ? next : null;
  };
  /** The course's own name in the app's language (Khmer's is "Learn Khmer", as always). */
  const courseTitle = course.id === "km" ? t("khmerPath.title") : course.title[language] || course.title.en || languageName(course.language);

  // The Studio's Preview opens its stop at once, the way a child would meet it.
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (started || !startAt) return;
    const s = stops.find((x) => x.id === startAt);
    if (s) {
      setStarted(true);
      setOpen(firstStep(s));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the stop is there
  }, [startAt, stops, started]);

  const stop = open ? stops.find((s) => s.id === open.id) ?? null : null;

  if (open && stop?.kind === "check") {
    if (open.step === "done") return masteredScreen(stop);
    return practise(stop, t("khmerPath.check.title", { letters: stop.letters.map((l) => glyph(l.letter)).join(" ") }), () => setOpen(null));
  }

  if (open && stop?.kind === "letter") {
    const letter = stop.letter;
    const trace = traces.get(letter.letter);
    if (open.step === "find" || (open.step === "read" && hasRead(reads[letter.id]))) {
      return practise(stop, glyph(letter.letter), () => setOpen({ id: letter.id, step: "meet" }));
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
              store.mark(letter.id, "trace");
              advance(stop, "trace");
            } else setOpen({ id: letter.id, step: "meet" });
          }}
        />
      );
    }
    if (open.step === "done") return masteredScreen(stop);
    return (
      <MeetLetter
        letter={letter}
        isAuthor={isAuthor}
        onBack={() => setOpen(null)}
        onDone={() => {
          store.mark(letter.id, "meet");
          advance(stop, "meet");
        }}
      />
    );
  }

  const plan = planOf(record);
  const next = registered ? plan.next : null;
  const register = async () => {
    setRegistering(true);
    try {
      await registration.register(course.id);
    } finally {
      setRegistering(false);
    }
  };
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
    if (plan.hidden.has(st.kind === "check" ? st.group : st.letter.group)) continue;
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
    <div className={`max-w-3xl space-y-5 pb-10 ${embedded ? "" : "mx-auto"}`}>
      {embedded ? (
        <DiscoveryPlaceHeader title={courseTitle} />
      ) : (
        <div className="flex items-center gap-2">
          <DiscoveryBack onClick={onExit} />
          <h1 className="text-xl font-black text-ink">{courseTitle}</h1>
        </div>
      )}

      <section className={`${themeSystem.card("default")} ${themeSystem.spacing.card} space-y-4`}>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted">{t("khmerPath.hint")}</p>
            <p className="mt-1 font-mono text-sm font-black text-ink tabular-nums">
              {t("khmerPath.progress", { done: String(done), total: String(letters.length) })}
            </p>
          </div>
          {next?.kind === "letter" ? (
            <span lang={pc.language} dir={pc.dir} aria-hidden className="text-5xl font-bold leading-none text-indigo-700 dark:text-indigo-300">
              {glyph(next.letter.letter)}
            </span>
          ) : next ? (
            <ListChecks aria-hidden className="h-10 w-10 text-indigo-700 dark:text-indigo-300" />
          ) : null}
        </div>
        <UIProgressBar value={done} max={letters.length} label={courseTitle} />
        {!registered ? (
          <>
            <p className="text-sm text-body">{t("khmerPath.registerHint")}</p>
            <UIButton fullWidth size="lg" icon={<Plus className="h-5 w-5" />} isLoading={registering} onClick={() => void register()}>
              {t("khmerPath.register")}
            </UIButton>
          </>
        ) : next ? (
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
          <h2 id={`khmer-${section.key}`} lang={section.key.startsWith("unit") ? pc.language : undefined} className={EYEBROW}>
            {section.title}
          </h2>
          <ol className="grid grid-cols-5 gap-2 sm:grid-cols-8">
            {section.stops.map((st) => {
              const isDone = stopDone(st, record);
              const isNext = next?.id === st.id;
              // Not open yet: registered, the ones before it done (or a unit below their age).
              const locked = !registered || !plan.open.has(st.id);
              const tone = isDone
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                : isNext
                  ? "border-indigo-400 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200"
                  : locked
                    ? "border-line bg-surface-muted text-muted opacity-60"
                    : "border-line bg-surface text-ink";
              const tick = isDone ? (
                <span aria-hidden className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white">
                  <Check className="h-3 w-3" />
                </span>
              ) : locked ? (
                <span aria-hidden className="absolute right-1 top-1 text-muted">
                  <Lock className="h-3.5 w-3.5" />
                </span>
              ) : null;
              const base = `relative grid aspect-square w-full place-items-center rounded-2xl border-2 font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${tone}`;
              if (st.kind === "check") {
                const letters = st.letters.map((l) => glyph(l.letter)).join(" ");
                return (
                  <li key={st.id}>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => openStop(st)}
                      aria-label={`${t("khmerPath.check.title", { letters })}. ${t(`khmerPath.state.${isDone ? "done" : locked ? "locked" : "new"}`)}`}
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
                    disabled={locked}
                    onClick={() => openStop(st)}
                    aria-label={`${glyph(l.letter)}. ${t(`khmerPath.state.${locked ? "locked" : state}`)}${writes ? `. ${t("khmerPath.canWrite")}` : ""}`}
                    className={`${base} ${tileSize(l)}`}
                  >
                    <span lang={pc.language} dir={pc.dir}>{glyph(l.letter)}</span>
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

/** How long a child has to pick a key word before the recommended one is picked for them. */
const MEET_PICK_SECONDS = 4;

/** Step 1: the letter, its name, and a word with it — help in the learner's help language, if they read one. */
const MeetLetter: React.FC<{
  letter: PathLetter;
  isAuthor: boolean;
  onBack(): void;
  onDone(): void;
}> = ({ letter, isAuthor, onBack, onDone }) => {
  const { t } = useT();
  const pc = usePathCourse();
  const content = showsContent(letter, isAuthor);
  const helped = pc.help !== null;
  // A letter with several key words: the child picks one the first time (the recommended one after
  // a few seconds), and meets it with that word from then on. One key word: no choice to make.
  const learner = activeLearnerId();
  const keyWords = content ? (letter.meetWords ?? []) : [];
  const recommended = meetWordFor(letter, learner);
  const [chosenText, setChosenText] = useState(() => MeetChoice.get(learner, pc.id, letter.id));
  const chosen = keyWords.find((w) => w.km === chosenText);
  const picking = keyWords.length > 1 && !chosen;
  const word = chosen ?? recommended;
  const choose = useCallback(
    (w: NonNullable<typeof word>, hear: boolean) => {
      MeetChoice.set(learner, pc.id, letter.id, w.km);
      setChosenText(w.km);
      if (hear) void sayText(pc, w.km, w.audio);
    },
    [learner, letter.id, pc],
  );
  const [left, setLeft] = useState(MEET_PICK_SECONDS);
  useEffect(() => {
    if (!picking || !recommended) return;
    if (left <= 0) return choose(recommended, false);
    const id = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(id);
  }, [picking, left, recommended, choose]);

  // Say the letter's name as it appears: hearing it is the point of this step.
  useEffect(() => {
    void sayLetter(pc, letter.letter);
  }, [letter.letter, pc]);

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-10">
      <DiscoveryBack onClick={onBack} />
      <div className="flex items-center gap-2">
        <p className={EYEBROW}>{t("khmerPath.meetTitle")}</p>
        {isAuthor && !letter.checked ? <UIBadge variant="danger">{t("khmerPath.needsCheck")}</UIBadge> : null}
      </div>

      <button
        type="button"
        onClick={() => void sayLetter(pc, letter.letter)}
        aria-label={t("khmerPath.hearLetter", { letter: glyph(letter.letter) })}
        className={`${themeSystem.card("interactive")} grid w-full place-items-center gap-1 py-8`}
      >
        <span lang={pc.language} dir={pc.dir} data-testid="meet-symbol" className="text-[7.5rem] font-bold leading-none text-ink">
          {glyph(letter.letter)}
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-700 dark:text-indigo-300">
          <Volume2 className="h-4 w-4" aria-hidden />
          {content && helped && letter.name ? `“${letter.name}”` : t("khmerPath.tapToHear")}
        </span>
      </button>

      {content && helped && letter.hint ? (
        <p data-testid="meet-hint" lang={pc.help ?? undefined} className="text-center text-base font-semibold text-body">
          {t("khmerPath.soundsLike", { hint: letter.hint })}
        </p>
      ) : null}

      {picking && recommended ? (
        <div className="space-y-3" data-testid="meet-pick">
          <p className="text-center text-base font-black text-ink">{t("khmerPath.pickWord")}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {keyWords.map((w) => {
              const isRecommended = w.km === recommended.km;
              return (
                <button
                  key={w.km}
                  type="button"
                  onClick={() => choose(w, true)}
                  aria-label={t("khmerPath.pickThis", { word: w.km })}
                  className={`${themeSystem.card("interactive")} relative grid place-items-center gap-2 p-3 ${isRecommended ? "ring-2 ring-indigo-500" : ""}`}
                >
                  {isRecommended ? <Star aria-hidden className="absolute right-2 top-2 h-5 w-5 fill-indigo-500 text-indigo-500" /> : null}
                  {w.picture ? <WordPicture id={pictureId(w.picture)} label={w.en || w.km} size={64} /> : null}
                  <span lang={pc.language} dir={pc.dir} className="text-2xl font-bold text-ink">
                    {w.km}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="space-y-1" aria-live="polite">
            <p className="text-center text-sm font-semibold text-muted">{t("khmerPath.pickedIn", { n: String(Math.max(left, 0)) })}</p>
            <div className="mx-auto h-1.5 w-40 overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-950">
              <div className="h-full rounded-full bg-indigo-500 transition-[width] duration-1000 ease-linear" style={{ width: `${(Math.max(left - 1, 0) / MEET_PICK_SECONDS) * 100}%` }} />
            </div>
          </div>
        </div>
      ) : null}

      {content && word && !picking ? (
        <div className={`${themeSystem.card("default")} space-y-2 p-4`}>
          <button
            type="button"
            onClick={() => void sayText(pc, word.km, word.audio)}
            aria-label={t("khmerPath.hearWord", { word: word.km })}
            className="flex w-full items-center gap-4 rounded-2xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {word.picture ? <WordPicture id={pictureId(word.picture)} label={word.en || word.km} size={72} /> : null}
            <span lang={pc.language} dir={pc.dir} className="min-w-0 flex-1 text-3xl font-bold text-ink">
              {word.km}
            </span>
            <Volume2 className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden />
          </button>
          {helped && word.en ? (
            <button
              type="button"
              onClick={() => void sayIn(pc.help!, word.en, word.meaningAudio)}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm text-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span lang={pc.help!}>{word.en}</span>
              <Volume2 className="h-3.5 w-3.5" aria-hidden />
            </button>
          ) : null}
        </div>
      ) : null}

      <UIButton fullWidth size="lg" icon={<Play className="h-5 w-5" />} onClick={() => {
          if (picking && recommended) choose(recommended, false);
          onDone();
        }}>
        {t("khmerPath.findIt")}
      </UIButton>
    </div>
  );
};

/** The end of a letter: what was learned, and the next one. */
