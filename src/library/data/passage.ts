/**
 * The shape of a story.
 *
 * One document that the reader, the quiz, the spelling ring and the Content
 * Studio all agree on. It is deliberately flat and plain JSON: it is published
 * at runtime, synced to devices and played offline, so it cannot contain
 * anything that needs code to interpret.
 *
 * Three ideas hold it together:
 *
 *  1. **A question always says where its answer lives.** A comprehension
 *     question carries an `evidence` sentence id. That single field is what
 *     lets a check prove the answer is in the story, lets a hint open the story
 *     with the right sentence marked, and lets a parent's summary say what was
 *     missed.
 *  2. **Words are stored, not re-derived.** Every sentence keeps the split an
 *     admin approved. Khmer has no spaces, and a segmenter only proposes a
 *     split, so re-deriving it on a child's device would change a story after
 *     it was approved.
 *  3. **Nothing in here is a lesson.** A passage is content published at
 *     runtime; lessons are bundled and ordered. A passage can never reorder,
 *     unlock or break a course.
 */

import { isAgeRange, type AgeRange } from "../../lib/ages";

export type Language = "en" | "km";

/**
 * A book's level: one a school grade, A = Grade 1 through L = Grade 12.
 *
 * Named for the grade because that is how a parent or teacher in Cambodia
 * places a child, and a level that matches a grade needs no explaining. A
 * book's own `ages` say exactly who it is for; a level's ages are where they
 * start.
 */
export type Band = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L";

export interface BandSpec {
  /** The school grade this level matches, 1–12. */
  grade: number;
  /** The requested maximum per section; publication accepts 85% or more. */
  understand: number;
  words: number;
  spell: number;
  /** Matching sets wanted. Absent leaves matching optional, as books saved before it were. */
  match?: number;
  ages: readonly [number, number];
}

/**
 * The per-book question targets. Any section may be 0 — a book can skip one.
 * `match` is the number of matching sets wanted (0–MATCH_MAX_QUESTIONS);
 * absent on books saved before it existed, which leaves matching optional.
 */
export type QuestionCounts = Pick<BandSpec, "understand" | "words" | "spell" | "match">;

/** The range an author may set each target to. */
export const TARGET_MAX = 10;

/** Every level, in order. */
export const LEVELS: readonly Band[] = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];

/** Grade N is ages N+5 to N+6: Grade 1 is 6–7, Grade 12 is 17–18. */
export const BANDS: Readonly<Record<Band, BandSpec>> = Object.fromEntries(
  LEVELS.map((band, i) => [band, { grade: i + 1, understand: 10, words: 10, spell: 10, ages: [i + 6, i + 7] as const }]),
) as Record<Band, BandSpec>;

/** The level whose grade a child of these ages starts in — Grade 1 for anyone younger. */
export const bandForAges = (ages: AgeRange): Band => LEVELS[Math.min(LEVELS.length - 1, Math.max(0, ages[0] - 6))];

/** A book's audience: its own ages, else its band's, for books published before ages were required. */
export const bookAges = (book: Pick<Passage, "ages" | "band">): AgeRange =>
  isAgeRange(book.ages) ? book.ages : (BANDS[book.band] ?? BANDS.A).ages;

/** Publication accepts at least 85% of the requested questions, rounded up. */
export const QUESTION_MINIMUM_RATIO = 0.85;
export const minimumQuestions = (requested: number): number => Math.ceil(requested * QUESTION_MINIMUM_RATIO);
/** One section is ready: at least 85% of its target and never over it. A target of 0 wants none. */
export const meetsTarget = (have: number, want: number): boolean => have >= minimumQuestions(want) && have <= want;

/** A word must be 2–8 tiles: a ninth tile does not fit a 360px ring. */
export const MIN_TILES = 2;
export const MAX_TILES = 8;
/** Tiles plus distractors on the ring never exceed this. */
export const RING_MAX = 8;
/** Choices on a comprehension or picture question. */
export const CHOICES = 3;

/** A word's spoken interval inside its sentence recording. */
export interface WordCue {
  startMs: number;
  endMs: number;
}

export interface Sentence {
  id: string;
  /** The sentence as a person reads it. Always equals `words` joined. */
  text: string;
  /** The approved split. Punctuation stays attached to its word. */
  words: string[];
  /**
   * A recording of this sentence: the id of an uploaded clip (the SHA-256 of its
   * normalized M4A bytes). Optional — pages with any missing recording do not
   * show the page-level read button.
   */
  audio?: string;
  /** One cue per approved `words` entry, generated from the finished audio. */
  audioCues?: WordCue[];
  /**
   * The illustration for the page this sentence is on, chosen by the author: a
   * picture key, or null for "no picture on this page". Absent means automatic —
   * the picture of the first pictured word on the page. The Studio writes it on
   * a page's first sentence, so a picture stays with its words if pages reflow.
   */
  picture?: string | null;
  /** Where that picture sits on its page. Absent means top. Written beside `picture`. */
  pictureAt?: PicturePlace;
  /**
   * Where the author put a page break: true starts a new page at this sentence,
   * false keeps it on the page before. Absent means automatic — the band's
   * sentences and characters per page decide.
   */
  pageBreak?: boolean;
  /** How large this page's words are set, against the band's own size. Absent means normal. Written beside `picture`. */
  textSize?: PageTextSize;
  /** How this page's words line up. Absent means left (start). Written beside `picture`. */
  textAlign?: PageTextAlign;
  /** Optional page design. Portrait screens stack the illustration and text. */
  pageDesign?: PageDesign;
}

export const PAGE_HEADING_LIMIT = 80;
export const READING_HELP_LIMIT = 400;

export interface PageDesign {
  heading?: string;
  layout?: "steps";
  /** "sun" was a warm yellow; it is drawn soft violet now, and keeps its name so saved books need no change. */
  tone?: "sky" | "sun";
  /** In a step layout, use the first sentence as an unnumbered introduction. */
  intro?: boolean;
  /** An optional explanation or recap a reader can open from this page. */
  why?: string;
  recap?: string;
}

/** Optional notes about a story word. */
export interface WordNote {
  /** How to say it, split by beat: ប្រជាប្រិយ is read "ប្រជា ប្រី". */
  reading?: string;
  /** A word meaning the opposite: big → small. */
  opposite?: string;
  /** What the word means in this story. */
  meaning?: string;
}

/** A word's note, found as written or in lower case (English is keyed lower case). */
export function noteFor(book: Pick<Passage, "wordNotes">, word: string): WordNote | undefined {
  const note = book.wordNotes?.[word] ?? book.wordNotes?.[word.toLowerCase()];
  return note && (note.reading || note.opposite || note.meaning) ? note : undefined;
}

export type PicturePlace = "top" | "bottom" | "left" | "right";
export const PICTURE_PLACES: readonly PicturePlace[] = ["top", "bottom", "left", "right"];

/**
 * A page's text size, for a page whose few words would sit small on it. Each is
 * a multiple of the band's size; the reader still shrinks a page that would not
 * fit its screen, so a large size never pushes words off a phone.
 */
export type PageTextSize = "normal" | "large" | "larger" | "huge";
export const PAGE_TEXT_SIZES: Record<PageTextSize, number> = { normal: 1, large: 1.35, larger: 1.75, huge: 2.25 };
export type PageTextAlign = "left" | "center" | "right";
export const PAGE_TEXT_ALIGNS: readonly PageTextAlign[] = ["left", "center", "right"];

export const QUESTION_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];

interface QuestionMetadata {
  difficulty?: QuestionDifficulty;
}

/** "Where did they walk?" — a choice, with the sentence that proves it. */
export interface ComprehensionQuestion extends QuestionMetadata {
  id: string;
  kind: "comprehension";
  prompt: string;
  options: string[];
  /** Index into `options`. */
  answer: number;
  /** The id of the sentence the answer comes from. */
  evidence: string;
  /** Studio recording of the question and its answer choices, in display order. */
  audio?: string;
}

/** "Which picture is 'banana'?" — options are picture keys. */
export interface VocabQuestion extends QuestionMetadata {
  id: string;
  kind: "vocab";
  prompt: string;
  word: string;
  options: string[];
  answer: number;
  /** Studio recording of the instruction and target word. */
  audio?: string;
}

/** The story sentence with one word missing, to be spelled on the ring. */
export interface SpellQuestion extends QuestionMetadata {
  id: string;
  kind: "spell";
  /** The id of the sentence the word is taken from. */
  sentence: string;
  word: string;
  /** Studio recording of the full sentence as a listening prompt. */
  audio?: string;
}

/** One pair a child joins: a question (or word) on the left, its answer on the right. */
export interface MatchPair {
  left: string;
  right: string;
  /** The sentence the answer comes from. Absent: the answer only has to be somewhere in the story. */
  evidence?: string;
}

/**
 * "Match each question to its answer" — an optional extra part. A book may have
 * none at all; when it has some, each is checked as fully as any other part.
 * The reader shuffles the right-hand side.
 */
export interface MatchQuestion extends QuestionMetadata {
  id: string;
  kind: "match";
  prompt: string;
  pairs: MatchPair[];
  /** Studio recording of the instruction and both columns in screen order. */
  audio?: string;
}

/** Pairs in one matching question: fewer is a guess, more does not fit a phone. */
export const MATCH_MIN_PAIRS = 3;
export const MATCH_MAX_PAIRS = 5;
/** Matching questions in one book. Optional, so there is no minimum. */
export const MATCH_MAX_QUESTIONS = 5;

export type Question = ComprehensionQuestion | VocabQuestion | SpellQuestion | MatchQuestion;
/** The question kinds that are answered by picking one of three choices. */
export type ChoiceQuestion = ComprehensionQuestion | VocabQuestion;

export interface Passage {
  id: string;
  /** Bumped on every publish. A child mid-quiz finishes on the revision they started. */
  rev: number;
  language: Language;
  band: Band;
  /**
   * Who the book is for, in years. Required to publish; books published before
   * it was have none, and `bookAges` reads their band instead.
   */
  ages?: AgeRange;
  /** What it is about, from the shared list in `src/lib/topics.ts`. See `bookTags`. */
  topics?: string[];
  /** Per-book question target chosen before generation. */
  questionCounts?: QuestionCounts;
  title: string;
  /** The shelf it sits on in the catalog. */
  category?: string;
  /** A key into the picture library. Used for the cover. */
  picture: string;
  sentences: Sentence[];
  questions: Question[];
  /**
   * Story word → picture key. This is the *only* source of "which picture is
   * this word", so a picture question can be checked without a library.
   */
  pictures: Record<string, string>;
  /**
   * Word → the picture a person looked at and agreed shows it. A picture not
   * named for its word passes the check only while it is still this one.
   */
  confirmedPictures?: Record<string, string>;
  /** Story word → how to read it and its opposite, for tap-a-word and the word list. */
  wordNotes?: Record<string, WordNote>;
  /** Which notes the author ticked to become quiz boards. Absent or false: not in the quiz. */
  notesInQuiz?: { opposite?: boolean; reading?: boolean };
  /** Studio recordings for the generated Opposites boards, keyed by board id. */
  oppositeAudio?: Record<string, string>;
  /** Optional recordings of single words, word → clip id, for tap-a-word. */
  wordAudio?: Record<string, string>;
  /** Words with no recording, so tapping one shows text and no dead speaker. */
  noRecording?: string[];
  /** Short credit shown on the book page. */
  provenance?: string;
  /** Attribution for an adapted work, displayed separately from the book credit. */
  sourceCredit?: { text: string; url: string; licenseUrl: string };
  learningTakeaway?: string;
}
