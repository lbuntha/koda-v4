import type { LessonCompletedEvent, LearningEvent } from "../lib/learning/events";
import { STRUGGLING_ACCURACY } from "../lib/learning/mastery";
import type { Viewer } from "../skills/viewer";
import { teachingRound } from "./challenge";
import { getCourseLessons, isExtraLesson, isPracticeLesson, resumeLesson, type ResolvedLesson } from "./index";

/**
 * One subject, grade after grade.
 *
 * Each grade's course is a skill of its own and opens by itself, so a child may
 * start at any of them. This file is what joins them: the course that comes
 * after one, and the easier lesson, a grade down, that helps with one. A new
 * grade joins by adding its skill to its row, and its lessons to EASIER.
 */
const COURSES: readonly (readonly string[])[] = [
  ["prek-words", "kindergarten-english", "grade1-english", "grade2-english"],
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
  "grade2-english": {
    "hear-rhyme": "e01-01",
    "hear-first": "e01-02 e04-05",
    "hear-last": "e01-03",
    "spelling-cvc": "e01-04",
    "pairs-sh": "e01-05",
    "pairs-ends": "e01-06",
    "magic-kite": "e02-01",
    "magic-cape": "e02-02",
    "teams-ai": "e02-03",
    "teams-oa": "e02-04",
    "teams-ee": "e02-05",
    "teams-line": "e02-06",
    "sounds-ar": "e03-01",
    "sounds-er": "e03-02",
    "sounds-oi": "e03-03",
    "sounds-ou": "e03-04",
    "short-middle": "e03-05",
    "short-letter": "e03-06",
    "hear-beats": "e04-01",
    "longer-join": "e04-02 e04-06",
    "longer-split": "e04-03 e05-01",
    "longer-two": "e04-04",
    "longer-un": "e05-02",
    "longer-mean": "e05-03",
    "longer-ing": "e05-04 e13-04",
    "spelling-dictate": "e05-05",
    "spelling-check": "e05-06 e15-04",
    "fluent-odd": "e06-01",
    "fluent-page": "e06-02 e06-06",
    "read-and-understand": "e06-03",
    "fluent-phrase": "e06-04",
    "fluent-voice": "e06-05",
    "story-speaker": "e07-01",
    "story-setting": "e07-02 e07-03 e16-02",
    "story-feel": "e07-04",
    "story-like": "e07-05",
    "story-proof": "e07-06 e08-06",
    "listen-order": "e08-01 e16-03",
    "listen-problem": "e08-02 e16-04",
    "story-why": "e08-03 e08-04",
    "listen-fix": "e08-05 e16-05",
    "facts-topic": "e09-01 e17-01",
    "facts-main": "e09-02 e09-06 e10-06 e17-03",
    "facts-proof": "e09-03 e09-04 e10-05 e17-02",
    "facts-purpose": "e09-05",
    "facts-heading": "e10-01",
    "facts-caption": "e10-02",
    "facts-diagram": "e10-03",
    "power-twice": "e10-04 e11-04 e11-05 e18-02",
    "power-group": "e11-01",
    "power-same": "e11-02",
    "power-opposite": "e11-03",
    "power-strong": "e11-06",
    "sentences-whole": "e12-01 e12-05",
    "sentences-many": "e12-02",
    "sentences-pronoun": "e12-03",
    "grammar-match": "e12-04 e13-02 e13-03",
    "spelling-space": "e12-06",
    "sentences-action": "e13-01 e14-03",
    "grammar-now": "e13-05 e13-06",
    "sentences-article": "e14-01",
    "sentences-describe": "e14-02",
    "sentences-place": "e14-04",
    "grammar-short": "e14-05",
    "grammar-join": "e14-06 e18-04",
    "grammar-capital": "e15-01",
    "grammar-marks": "e15-02 e15-03",
    "power-abc": "e15-05",
    "fluent-tricky": "e15-06",
    "write-plan": "e16-01",
    "write-clear": "e16-06 e17-06",
    "listen-steps": "e17-04",
    "write-fact": "e17-05 e18-01",
    "write-reason": "e18-03",
    "write-opinion": "e18-05",
    "write-send": "e18-06",
  },
  "grade2-math": {
    "past-hundred": "m01-01 m01-02",
    "place-in-line": "m01-06",
    "trade-ten": "m02-01",
    "read-number": "m02-02 m02-03",
    "split-number": "m02-04",
    "two-ways": "m02-05",
    "tens-decide": "m03-01",
    "order-three": "m03-02",
    "hops-of-ten": "m03-03 m03-04",
    "growing-numbers": "m03-06",
    "split-to-fill": "m04-01",
    doubles: "m04-02",
    "near-doubles": "m04-03",
    "turn-around": "m04-04",
    "three-numbers": "m04-05",
    "back-past-ten": "m05-01",
    "close-numbers": "m05-02",
    "think-plus": "m05-03",
    "hidden-part": "m05-04",
    "fact-family": "m05-05",
    "worth-more": "m16-01",
    "pay-exactly": "m16-02",
    "pay-two-ways": "m16-03",
    "enough-money": "m16-06",
    "both-sides": "m06-01",
    "missing-part": "m06-02",
    "what-first": "m06-03 m06-04",
    "true-false": "m06-05",
    "add-more-tens": "m07-01",
    "add-both": "m07-02",
    "cross-ten": "m07-03 m07-04 m07-05",
    "check-it": "m07-06",
    "take-tens": "m08-01",
    "how-many-came": "m09-02",
    "how-many-first": "m09-03",
    "how-many-more": "m09-04",
    "useful-fact": "m09-05",
    "equal-groups": "m13-01",
    "name-share": "m18-01",
    "make-halves": "m18-02",
    "make-fourths": "m18-04",
    "bigger-share": "m18-06",
    "read-ruler": "m14-02",
    "with-string": "m14-05",
    "heavier-lighter": "m23-03",
    "set-half-past": "m15-02",
    "read-hour": "m15-03",
    "calendar-week": "m15-05",
    "hour-later": "m15-06",
    "count-sides": "m17-01",
    "join-shapes": "m17-04",
    "flat-faces": "m17-05",
    "shape-clues": "m17-06",
    "tally-fives": "m20-01",
    "finish-graph": "m20-02 m20-04",
    "compare-graph": "m20-05",
    "fair-blocks": "m19-01",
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
  const taught = course.filter((l) => l.skillId === skillId && !isPracticeLesson(l) && !isExtraLesson(l));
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
