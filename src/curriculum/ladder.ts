import type { LessonCompletedEvent, LearningEvent } from "../lib/learning/events";
import { STRUGGLING_ACCURACY } from "../lib/learning/mastery";
import type { Viewer } from "../skills/viewer";
import { teachingRound } from "./challenge";
import { getCourseLessons, isPracticeLesson, resumeLesson, type ResolvedLesson } from "./index";

/**
 * One subject, grade after grade.
 *
 * Each grade's course is a skill of its own and opens by itself, so a child may
 * start at any of them. This file is what joins them: the course that comes
 * after one, and the easier lesson, a grade down, that helps with one. A new
 * grade joins by adding its skill to its row, and its lessons to EASIER.
 */
const COURSES: readonly (readonly string[])[] = [
  ["prek-words", "kindergarten-english", "grade1-english"],
  ["prek-math", "kindergarten-math", "grade1-math", "grade2-math"],
  ["kindergarten-science", "grade1-science"],
  ["kindergarten-community", "grade1-community"],
];

/**
 * The lesson one grade down that teaches the same idea more simply: its id,
 * then the lessons it helps with. Only real matches. A lesson with nothing
 * easier behind it is left out, and its own help and practice do the work.
 */
export const EASIER: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "kindergarten-english": {
    "big-and-small": "names partners",
    "look-alike-letters": "alike",
    "words-that-rhyme": "rhyme",
    "rhyme-odd": "rhymeodd",
    "clap-the-word": "syllables",
    "put-sounds-together": "blend segment",
    "same-first-sound": "first changefirst",
    "same-last-sound": "last",
    "letter-sounds-1": "sounds1",
    "letter-sounds-2": "sounds2",
    "middle-sound-a-o": "shortai shortou",
    "middle-sound-all": "shorte middle",
    "read-words-a": "reada",
    "read-words-i-o": "readi reado",
    "read-words-e-u": "reade readu",
    "small-words-1": "sight buildsight finishsight",
    "words-in-a-sentence": "insentence order",
    "goes-together": "belong",
    "action-words": "actions verbs",
    "telling-words": "describe",
    opposites: "opposites",
    "one-or-many": "plural",
    "parts-of-a-book": "cover",
    "real-or-pretend": "real",
    "what-happens-next": "next",
    "how-we-feel": "feel",
  },
  "grade1-english": {
    segment: "build-a-word hear-dots",
    changefirst: "fix-my-word hear-first",
    changeother: "hear-last",
    sh: "two-letters-one-sound pairs-sh",
    ch: "pairs-ch",
    th: "pairs-th",
    double: "pairs-ck",
    startblend: "pairs-starts",
    endblend: "pairs-ends",
    longshort: "quiet-e magic-name magic-cape magic-kite",
    rhyme: "hear-rhyme",
    syllables: "hear-beats longer-two",
    compound: "hear-parts longer-join",
    blend: "hear-push",
    sounds2: "short-letter",
    reada: "short-reada",
    readi: "short-readi",
    shortou: "short-hearo",
    shorte: "short-spelle",
    readu: "short-readu",
    middle: "short-middle",
    spell: "spelling-cvc",
    buildsight: "fluent-tricky",
    insentence: "fluent-phrase",
    whowhere: "listen-who listen-where story-setting",
    next: "listen-order",
    problem: "listen-problem listen-fix",
    real: "story-real",
    feel: "story-feel",
    about: "facts-topic facts-main",
    belong: "power-group",
    opposites: "power-opposite",
    newword: "longer-mean",
    order: "sentences-whole",
    plural: "sentences-many",
    verbs: "sentences-action",
    describe: "sentences-describe",
    capital: "grammar-capital",
    marks: "grammar-marks",
  },
  "kindergarten-math": {
    "how-many-to-five": "quick",
    "how-many-to-ten": "scatter pack",
    "find-the-number": "hear",
    "numbers-in-order": "order",
    "more-and-fewer": "pairs spread fewer",
    "the-same-number": "same",
    "bigger-number": "compare",
    "small-to-big": "line",
    "first-second-third": "queue",
    "one-more-one-less": "one-more one-less",
    "count-to-twenty": "small-teen big-teen twenty",
    "numbers-to-twenty": "match-teen",
    "what-number-next": "forward neighbors",
    "together-to-five": "join",
    "together-to-ten": "count-on match-sum",
    "take-away-five": "take match-take",
    "take-away-ten": "back-take",
    "number-stories": "join-story take-story join-or-take",
    "sides-corners": "sides",
    "find-the-shape": "turned",
    "solid-shapes": "solid-move",
    "flat-or-solid": "flat-faces",
    "shape-pattern": "pattern",
    "longer-pattern": "fix",
    "find-the-kind": "belong",
    "long-and-short": "measure",
    "heavy-light": "heavier",
    "holds-more": "holds",
    "first-and-last": "order-day",
    "us-coins": "coins",
    "count-cents": "pay",
  },
  "grade1-math": {
    order: "recount",
    hear: "hear-number",
    neighbors: "next-number number-before",
    tens: "hops-of-ten only-tens count-notes",
    ten: "full-ten",
    bundle: "pack-tens split-number",
    pairs: "match-groups",
    compare: "ones-decide signs",
    line: "order-three",
    queue: "place-in-line",
    join: "join-groups",
    "match-sum": "read-plus",
    "add-zero": "zero-one",
    "count-on": "count-on",
    "turn-around": "turn-around",
    partners: "partners-of-ten",
    "join-story": "join-story how-many-now",
    take: "take-away",
    hidden: "hidden-part missing-part",
    "match-take": "read-minus",
    "back-take": "count-back",
    split: "split-to-fill ten-first",
    "take-story": "other-part",
    measure: "line-up-ends order-lengths count-blocks",
    heavier: "heavier-lighter",
    holds: "holds-more",
    clock: "read-hour",
    "order-day": "day-order",
    coins: "know-notes",
    pay: "pay-exactly",
    sides: "count-sides",
    turned: "turned-shapes",
    compose: "join-shapes",
    "solid-move": "name-solids",
    "flat-faces": "flat-faces",
    halves: "equal-shares make-halves",
    pattern: "repeating-part what-comes-next",
    fix: "mend-pattern",
    "two-rules": "two-rules both-rules",
    graph: "count-votes finish-graph",
    "read-graph": "compare-graph",
  },
  "grade2-math": {
    "add-more-tens": "m07-01",
    "add-both": "m07-02",
    "cross-ten": "m07-03 m07-04 m07-05",
    "check-it": "m07-06",
  },
  "grade1-science": {
    push: "push-or-pull",
    speed: "travel-time",
    force: "stronger-push",
    magnetic: "test-materials",
    poles: "turn-magnets",
    describe: "both-clues",
    texture: "rougher",
    absorb: "soaks-more",
    state: "is-it-solid",
    temperature: "read-the-heat warm-it-cool-it",
    melt: "which-melts-first will-it-freeze",
    glow: "light-source",
    through: "light-through",
    shadow: "block-the-light",
    lamp: "big-shadow where-is-the-shadow",
    vibrate: "what-shakes stop-the-sound jumping-rice",
    signal: "send-a-message pick-a-signal",
    living: "is-it-alive",
    parts: "plant-jobs roots-find-water",
    plants: "light-to-grow",
    senses: "useful-sense",
    bodies: "body-jobs",
    babies: "who-is-my-parent what-is-different",
    animals: "what-do-they-need",
    habitat: "where-do-i-live",
    biomes: "pond-or-desert",
    builders: "who-made-this",
    earth: "look-at-rocks",
    drainage: "which-soil-drains",
    resources: "where-it-comes-from",
    reuse: "make-less-waste reuse-or-recycle",
    weather: "look-outside what-falls",
    chart: "keep-a-chart count-the-days",
    sky: "day-or-night",
    daylight: "longer-day",
    track: "join-the-track",
    road: "ramp-height",
    shade: "better-shade",
  },
  "grade1-community": {
    above: "view-from-above c02-01",
    position: "left-and-right between-landmarks",
    key: "read-the-key",
    compass: "follow-the-compass",
    route: "around-the-tree",
    water: "c02-02 c02-03",
    nature: "c02-04",
    places: "c03-01",
    town: "c03-02",
    needs: "c03-03 c07-01",
    jobs: "c03-04",
    tools: "c03-05",
    rules: "c04-01 c04-02",
    leader: "c04-03",
    help: "c04-04",
    care: "c04-05",
    vote: "c04-06 c05-05",
    fair: "c05-02 c05-03",
    turns: "c05-01 c05-04",
    goods: "c06-03",
    roles: "c06-04",
    trade: "c06-05 c06-06",
    enough: "c07-02 c07-03",
    save: "c07-05",
    days: "c08-01",
    months: "c08-02",
    before: "c08-04",
    timeline: "c08-05 c08-06",
    photo: "c09-01",
    "travel-time": "c09-02 c09-03",
    "home-time": "c09-04 c09-05",
    flags: "c10-01 c10-03",
    famous: "c10-02",
    "new-year": "c10-04",
    festivals: "c10-05",
    ask: "c11-01",
    source: "c11-02",
    people: "c11-03 c11-04",
    fact: "c11-05",
    check: "c11-06",
  },
};

const courseBefore = (skillId: string): string | undefined => {
  const row = COURSES.find((course) => course.includes(skillId));
  return row?.[row.indexOf(skillId) - 1];
};

export const courseAfter = (skillId: string): string | undefined => {
  const row = COURSES.find((course) => course.includes(skillId));
  return row?.[row.indexOf(skillId) + 1];
};

/** "skill/lesson" one grade down for a lesson, if there is a good match. */
export function easierRef(skillId: string, lessonId: string): string | undefined {
  const found = Object.entries(EASIER[skillId] ?? {}).find(([, helps]) => helps.split(" ").includes(lessonId));
  return found && `${courseBefore(skillId)}/${found[0]}`;
}

/** The easier lesson itself, when this child can open its course. */
export function easierLesson(lesson: Pick<ResolvedLesson, "skillId" | "id">, viewer?: Viewer): ResolvedLesson | undefined {
  const ref = easierRef(lesson.skillId, lesson.id);
  return ref ? getCourseLessons(viewer).find((l) => l.ref === ref) : undefined;
}

/**
 * Where the next grade begins, once every lesson that teaches this one is done.
 * `justPlayed` counts as done: a round ends a moment before its stars are saved.
 */
export function nextCourseLesson(
  skillId: string,
  completed: Record<number, number>,
  viewer?: Viewer,
  justPlayed?: number,
): ResolvedLesson | undefined {
  const next = courseAfter(skillId);
  if (!next) return undefined;
  const course = getCourseLessons(viewer);
  const done = justPlayed === undefined ? completed : { ...completed, [justPlayed]: Math.max(1, completed[justPlayed] ?? 0) };
  const taught = course.filter((l) => l.skillId === skillId && !isPracticeLesson(l));
  if (!taught.length || taught.some((l) => !(done[l.levelNumber] > 0))) return undefined;
  return resumeLesson(course.filter((l) => l.skillId === next), done, viewer);
}

/**
 * Two hard rounds of one lesson, one after the other. Sooner than the warm-up
 * inside a course waits: these lessons have three questions, and a six-year-old
 * should not have to miss a whole third round before anybody helps.
 */
export function needsEasier(round: LessonCompletedEvent, history: readonly LearningEvent[]): boolean {
  if (!teachingRound(round) || round.firstTryAccuracy >= STRUGGLING_ACCURACY) return false;
  const before = history.filter((event): event is LessonCompletedEvent =>
    teachingRound(event) && event.id !== round.id && event.learnerId === round.learnerId &&
    event.skillId === round.skillId && event.lessonId === round.lessonId);
  const last = before[before.length - 1];
  return Boolean(last) && last.firstTryAccuracy < STRUGGLING_ACCURACY;
}

/* The lesson a warm-up was for, so the child goes back to it and not on down
   the easier course. Kept for this visit only: tomorrow's plan starts afresh. */
const cameFrom = new Map<string, string>();
const keyOf = (learnerId: string | null, ref: string) => `${learnerId ?? ""}|${ref}`;

export function rememberWarmup(learnerId: string | null, warmupRef: string, fromRef: string): void {
  cameFrom.set(keyOf(learnerId, warmupRef), fromRef);
}

export function afterWarmup(learnerId: string | null, warmupRef: string, viewer?: Viewer): ResolvedLesson | undefined {
  const ref = cameFrom.get(keyOf(learnerId, warmupRef));
  return ref ? getCourseLessons(viewer).find((l) => l.ref === ref) : undefined;
}

export function forgetWarmup(learnerId: string | null, warmupRef: string): void {
  cameFrom.delete(keyOf(learnerId, warmupRef));
}
