/**
 * Builds the Khmer course's Grade 1 path (docs/LANGUAGE_PATH_PLAN.md) from the
 * Grade 1 lessons in docs/library-books/km-g1-*.json: original words and
 * sentences written for Koda in the order the MoEYS Grade 1 book teaches
 * (docs/khmer-g1-lessons-map.md). Writes the seeds the API loads at start:
 *   server/app/khmer_path_seed.json  stops (drafts, every item unchecked)
 *   server/app/path_seed.json        the course's units
 *
 * Run: node_modules/.bin/tsx server/scripts/build_khmer_grade1_path.ts
 *
 * Book lesson = Koda lesson + 2. A review page (km-g1-NNNr) is its unit's check.
 * Consonant lessons (3–26) fill the existing letter stops (ka …): their sounds
 * become the book's syllable table, their words and sentences are added.
 * The API only replaces a draft nobody has touched (`refresh_untouched`).
 */

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeKhmer, spellingUnits } from "../../src/library/data/khmer";
import { PATH_LETTERS } from "../../src/khmerPath/letters";

const ROOT = join(new URL(".", import.meta.url).pathname, "../..");
const BOOKS = join(ROOT, "docs/library-books");
const STOPS_FILE = join(ROOT, "server/app/khmer_path_seed.json");
const UNITS_FILE = join(ROOT, "server/app/path_seed.json");

type Word = { km: string; say: string; en: string; picture: string | null; tiles: string[]; ok: boolean };
type Sentence = { km: string; en: string; question: string; choices: string[]; answer: string; pictures: string[]; ok: boolean };
type Meet = { symbol?: string; name: string; hint: string; word: Word | null; ok: boolean };
type Draft = { sounds: string[]; soundsOk: boolean; words: Word[]; sentences: Sentence[]; build: Word[]; note: string; meet?: Meet | null; steps: string[] };
type SeedStop = { id: string; draft: Draft };
type Tag = { framework: string; stage: string; code: string; label: string };
type Unit = { id: string; order: number; title: { en: string; km: string }; stops: string[]; tags: Tag[]; published: boolean };
type Lesson = { id: string; title: string; sentences: { text: string }[]; questions: { word: string }[] };

const tilesOf = (km: string) => spellingUnits(normalizeKhmer(km));
const word = (km: string, extra: Partial<Word> = {}): Word => ({ km, say: "", en: "", picture: null, tiles: tilesOf(km), ok: false, ...extra });
const sentence = (km: string): Sentence => ({ km, en: "", question: "", choices: [], answer: "", pictures: [], ok: false });
const uniq = <T>(xs: T[]) => [...new Set(xs)];

/** Lines that end like a sentence are read; the others are syllable tables and word lists. */
const isSentence = (line: string) => /[។?!៕]\s*$/.test(line);

/** A lesson's parts: its syllable tables, its word list (the last list), its sentences, its spelling words. */
function partsOf(lesson: Lesson) {
  const lines = lesson.sentences.map((s) => s.text.trim()).filter(Boolean);
  const lists = lines.filter((l) => !isSentence(l)).map((l) => l.split(/\s+/).filter(Boolean));
  const tables = lists.length > 1 ? lists.slice(0, -1) : [];
  const words = lists.length > 1 ? lists[lists.length - 1] : (lists[0] ?? []);
  return { tables: tables.flat(), words, sentences: lines.filter(isSentence), spell: lesson.questions.map((q) => q.word) };
}

const lessons = new Map<string, Lesson>(
  readdirSync(BOOKS)
    .filter((f) => /^km-g1-\d{3}r?\d?\.json$/.test(f))
    .map((f) => [f.slice(6, -5), JSON.parse(readFileSync(join(BOOKS, f), "utf8")) as Lesson]),
);
const bookLesson = (n: string) => Number(n.slice(0, 3)) + 2;
const focus = (n: string) => lessons.get(n)!.title.split("·").pop()!.trim();
const note = (n: string) =>
  `Grade 1, MoEYS book lesson ${bookLesson(n)}${n.includes("r") ? " (review)" : ""}: Koda's own words and sentences in the book's order (docs/library-books/km-g1-${n}.json). English meanings, pictures and questions are still to add.`;

/* ------------------------------------------------------------------ vowel signs (unit 9) */

const VOWEL_STEPS = ["meet", "find", "write", "read", "spell"];
const VOWELS: [id: string, symbol: string, name: string, hint: string, km: string, say: string, en: string, picture: string | null][] = [
  // The first five were written by hand in phase 4; kept as they are.
  ["vaa", "ា", "", "", "", "", "", null],
  ["vi", "ិ", "", "", "", "", "", null],
  ["vii", "ី", "", "", "", "", "", null],
  ["veu", "ឹ", "", "", "", "", "", null],
  ["veuu", "ឺ", "", "", "", "", "", null],
  ["vu", "ុ", "o / u", "o, like the o in hot; u, like the oo in book, after a second-series letter", "តុ", "tok", "table", "table"],
  ["vuu", "ូ", "ou / uu", "ou, like the o in go; uu, like the oo in moon, after a second-series letter", "ពូ", "puu", "uncle", "man"],
  ["vuo", "ួ", "uo", "uo, like the ua in truant, said quickly", "មួក", "muok", "hat", "hat"],
  ["vaeu", "ើ", "aeu / eu", "aeu, a long e then u; eu, like the ur in fur, after a second-series letter", "ជើង", "cheung", "leg, foot", "leg"],
  ["vuea", "ឿ", "uea", "uea, like the ewer in sewer, said as one sound", "ជឿ", "chuea", "to believe", null],
  ["vie", "ៀ", "iea", "iea, like the ea in idea", "ចៀម", "chiem", "sheep", "sheep"],
  ["ve", "េ", "ei / e", "ei, like the ay in say; e, like the e in hey, after a second-series letter", "ចេក", "chek", "banana", "banana"],
  ["vae", "ែ", "ae", "ae, like the a in cat, held longer", "កែវ", "kaev", "glass", "glass"],
  ["vai", "ៃ", "ai / ey", "ai, like the i in like; ey, like the ey in they, after a second-series letter", "ដៃ", "dai", "hand", "hand"],
  ["vao", "ោ", "ao / oo", "ao, like the ow in low; oo, like the oo in door, after a second-series letter", "គោ", "koo", "cow", "cow"],
  ["vau", "ៅ", "au / ov", "au, like the ow in cow; ov, like the ow in low, after a second-series letter", "ចៅ", "chau", "grandchild", "baby"],
  ["vom", "ុំ", "om / um", "om, like the om in tom; um, like the oom in room, after a second-series letter", "ទុំ", "tum", "ripe", null],
  ["vam", "ំ", "am / um", "am, like the um in drum; um after a second-series letter", "ធំ", "thum", "big", null],
  ["vaam", "ាំ", "am / oam", "am, like the am in calm; oam after a second-series letter", "ដាំ", "dam", "to plant", "plant"],
  ["vah", "ះ", "ah / eah", "ah, a short a with a breath at the end; eah after a second-series letter", "ទះ", "teah", "to clap, to slap", null],
  ["vuh", "ុះ", "oh / uh", "oh, a short o with a breath at the end; uh after a second-series letter", "ចុះ", "choh", "to go down", null],
  ["veh", "េះ", "eh", "eh, a short e with a breath at the end", "សេះ", "seh", "horse", "horse"],
  ["vaoh", "ោះ", "aoh / uoh", "aoh, a short ao with a breath at the end; uoh after a second-series letter", "កោះ", "kaoh", "island", "island"],
];
const SOUND_CONSONANTS = ["ក", "ខ", "ច", "ត", "គ", "ទ", "ព", "ម"];

/** Words from the consonant lessons that use this vowel, for the vowel's own stop. */
const consonantLessonWords = uniq(
  [...lessons.keys()].filter((n) => !n.includes("r") && Number(n.slice(0, 3)) >= 3 && Number(n.slice(0, 3)) <= 26).flatMap((n) => partsOf(lessons.get(n)!).words),
);
const wordsWithVowel = (v: string, not: string) => consonantLessonWords.filter((w) => w !== not && tilesOf(w).includes(v)).slice(0, 3);

/* ------------------------------------------------------------------ stops */

/* The seed is stored in the item shape every course shares (server/app/path_items.py): `text` plus
   help per language. This script works in the first Khmer Path's shape (km, en, say), so it reads
   either shape into that one, and writes the shared shape back. */
type AnyItem = Record<string, unknown> & { km?: string; text?: string; help?: Record<string, Record<string, string>> };
const itemToOld = (i: AnyItem) => {
  if (i.km !== undefined) return i;
  const { text, help, ...rest } = i;
  const en = help?.en ?? {};
  return { km: text ?? "", say: en.sayAs ?? "", en: en.meaning ?? "", ...rest };
};
const itemToNew = (i: AnyItem) => {
  const { km, en, say, ...rest } = i as AnyItem & { en?: string; say?: string };
  const help: Record<string, string> = {};
  if (en) help.meaning = en;
  if (say) help.sayAs = say;
  return { text: km ?? "", help: Object.keys(help).length ? { en: help } : {}, ...rest };
};
function draftToOld(raw: Record<string, any>): Draft {
  const d: Record<string, any> = { ...raw };
  for (const k of ["words", "build", "sentences"]) d[k] = (d[k] ?? []).map(itemToOld);
  if (d.meet) {
    const en = d.meet.help?.en ?? {};
    const { help, ...meet } = d.meet;
    void help;
    d.meet = { symbol: d.symbol ?? meet.symbol ?? "", name: meet.name ?? en.sayAs ?? "", hint: meet.hint ?? en.hint ?? "", ...meet, word: meet.word ? itemToOld(meet.word) : null };
    if (!d.meet.symbol) delete d.meet.symbol;
  }
  delete d.symbol;
  delete d.kind;
  delete d.title;
  return d as Draft;
}
const KHMER_DIGITS = "០១២៣៤៥៦៧៨៩";
const khmerNumber = (n: number) => String(n).replace(/\d/g, (c) => KHMER_DIGITS[Number(c)]);
function draftToNew(id: string, d: Draft): Record<string, unknown> {
  const letter = PATH_LETTERS.find((l) => l.id === id);
  const symbol = letter?.letter ?? d.meet?.symbol ?? "";
  const lesson = id.match(/^g1l(\d{3})$/);
  const book = lesson ? Number(lesson[1]) + 2 : 0;
  const title = id.startsWith("check-") ? { en: "Unit check", km: "ពិនិត្យ" } : lesson ? { en: `Book lesson ${book}`, km: `មេរៀនទី ${khmerNumber(book)}` } : symbol ? { km: symbol } : {};
  const out: Record<string, any> = { title, symbol, kind: letter ? String(letter.series) : "", ...d };
  for (const k of ["words", "build", "sentences"]) out[k] = (d as any)[k].map(itemToNew);
  if (d.meet) {
    const { symbol: _s, name, hint, word, ...meet } = d.meet;
    void _s;
    const en: Record<string, string> = {};
    if (name || letter?.name) en.sayAs = name || letter!.name;
    if (hint || letter?.hint) en.hint = hint || letter!.hint;
    const w = word ?? (letter?.word ? { km: letter.word.km, say: "", en: letter.word.en, picture: letter.word.picture ?? null, tiles: [], ok: false } : null);
    out.meet = { ...meet, help: Object.keys(en).length ? { en } : {}, word: w ? itemToNew(w as AnyItem) : null };
  }
  return out;
}
const old: SeedStop[] = (JSON.parse(readFileSync(STOPS_FILE, "utf8")) as { id: string; draft: Record<string, any> }[]).map((s) => ({ id: s.id, draft: draftToOld(s.draft) }));
const out = new Map<string, SeedStop>();
const put = (s: SeedStop) => out.set(s.id, s);

// Units 1–8: the consonant stops as seeded, filled from the book lessons.
const LETTERS_OF: Record<string, string[]> = {};
for (let n = 3; n <= 26; n++) {
  const id = String(n).padStart(3, "0");
  LETTERS_OF[id] = focus(id).replace(/^អក្សរ\s*/, "").split(/\s+/);
}
const CHECK_OF: Record<string, string> = { "006r": "check-1", "009r": "check-2", "011r": "check-3", "013r": "check-4", "019r": "check-5", "022r": "check-6", "024r": "check-7", "026r": "check-8", "026r2": "check-8" };
const idOfLetter = new Map(PATH_LETTERS.map((l) => [l.letter, l.id]));
/** PATH_LETTERS is in the chart's order (lesson 4): a letter's place in it, and the unit (row) it is in. */
const chartAt = new Map(PATH_LETTERS.map((l, i) => [l.letter, i]));
const rowOf = new Map(PATH_LETTERS.map((l) => [l.letter, l.group]));
const ROWS = Math.max(...PATH_LETTERS.map((l) => l.group));
/** The first row after which every consonant in this text has been met. */
const rowReadable = (text: string) => Math.max(1, ...[...text].map((c) => rowOf.get(c) ?? 0));

for (const s of old) put(structuredClone(s));
for (const [n, letters] of Object.entries(LETTERS_OF)) {
  const p = partsOf(lessons.get(n)!);
  letters.forEach((letter, i) => {
    const id = idOfLetter.get(letter);
    const stop = id && out.get(id);
    if (!stop) throw new Error(`no stop for ${letter} (lesson ${n})`);
    const d = stop.draft;
    const own = (w: string) => w.startsWith(letter);
    d.sounds = uniq(p.tables.filter(own));
    const have = new Set(d.words.map((w) => w.km));
    d.words = [...d.words, ...p.words.filter((w) => own(w) && !have.has(w) && tilesOf(w).length > 1).map((w) => word(w))].slice(0, 8);
    d.build = uniq(p.spell.filter(own)).map((w) => word(w));
    // A lesson's sentences are read at whichever of its letters comes last on the chart, when all of them are met.
    const read = new Set(d.sentences.map((x) => x.km));
    const last = letters.reduce((a, b) => ((chartAt.get(b) ?? 0) > (chartAt.get(a) ?? 0) ? b : a));
    void i;
    if (letter === last) d.sentences = [...d.sentences, ...p.sentences.filter((x) => !read.has(x)).map(sentence)];
    if (!d.note.includes(note(n))) d.note = [d.note, note(n)].filter(Boolean).join(" ");
  });
}
// The book's review pages follow its lessons, not the chart: each review sentence and spelling word goes to
// the first row's check where every consonant in it has been met. The last review pages (lessons 27–28)
// are the whole chart's review, check-8, a unit of its own after the seven rows.
const pool = { sentences: [] as string[], spell: [] as string[] };
const whole = { sentences: [] as string[], spell: [] as string[] };
for (const [n, check] of Object.entries(CHECK_OF)) {
  const p = partsOf(lessons.get(n)!);
  const to = check === "check-8" ? whole : pool;
  to.sentences.push(...p.sentences);
  to.spell.push(...p.spell);
}
// What was written for the first checks before the book (kept, after the book's own).
for (let row = 1; row <= ROWS; row++) {
  const d = out.get(`check-${row}`)!.draft;
  pool.sentences.push(...d.sentences.map((x) => x.km));
  pool.spell.push(...d.build.map((w) => w.km));
}
for (let row = 1; row <= ROWS + 1; row++) {
  const d = out.get(`check-${row}`)!.draft;
  const take = (list: string[]) => (row > ROWS ? uniq(list) : uniq(list).filter((x) => rowReadable(x) === row));
  const sentences = row > ROWS ? whole.sentences : pool.sentences;
  const spell = row > ROWS ? whole.spell : pool.spell;
  d.sentences = take(sentences).slice(0, 16).map(sentence);
  d.build = take(spell).filter((w) => tilesOf(w).length > 1).slice(0, 12).map((w) => word(w));
  d.note = row > ROWS ? "Grade 1: the whole chart of 33 consonants (MoEYS book lesson 4), reviewed with the book's last consonant review pages." : `Grade 1: row ${row} of the consonant chart (MoEYS book lesson 4). The book's review sentences and words that use only consonants met so far.`;
}

// Unit 9: every vowel sign.
for (const [id, symbol, name, hint, km, say, en, picture] of VOWELS) {
  if (out.has(id)) continue;
  const meetWord: Word = { km, say, en, picture, tiles: [], ok: false };
  put({
    id,
    draft: {
      sounds: SOUND_CONSONANTS.map((c) => c + symbol),
      soundsOk: false,
      words: wordsWithVowel(symbol, km).map((w) => word(w)),
      sentences: [],
      build: [],
      note: "Grade 1 vowel signs (MoEYS book lesson 3, ស្រៈនិស្ស័យ). Please check the name, the hint and the words.",
      meet: { symbol, name, hint, word: meetWord, ok: false },
      steps: VOWEL_STEPS,
    },
  });
}

// Units 10–30: book lessons 29–104, one stop per lesson, a review is the unit's check.
const TEXT = new Set(["027", "039", "072", "101", "102"]);
const TEXT_SYMBOL: Record<string, string> = { "027": "កំណាព្យ", "039": "គ្រួសារ", "072": "ចម្រៀង", "101": "គ្រូ", "102": "សាលា" };
function symbolOf(n: string): string {
  if (TEXT.has(n)) return TEXT_SYMBOL[n];
  const f = focus(n);
  const num = Number(n);
  if (num <= 38) return f.split(/\s+/)[0]; // ង៉ ប៊ …
  if (num <= 62) return partsOf(lessons.get(n)!).tables[0] ?? f; // finals: កក, then គក for the second series
  if (num <= 64) return f.replace("ស្រៈពេញតួ", "").trim().split(/\s+/)[0]; // ឥ, ឫ
  if (num === 65) return "ជើង";
  if (num <= 92) return f.replace(/^ជើង\s*/, "").split(/\s+/)[0]; // ក្ត …
  return f.replace(/^ព្យញ្ជនៈ ត្រួត\s*/, "").split(/\s+/)[0]; // ង្ក …
}
const stepsOf = (n: string) => {
  const num = Number(n);
  if (TEXT.has(n)) return ["read", "sentence"];
  if (num <= 38 || num === 63 || num === 64) return ["meet", "find", "read", "spell"];
  return ["meet", "read", "spell"];
};

const tag = (from: string, to: string, label: string): Tag => ({ framework: "moeys", stage: "Grade 1", code: `L${bookLesson(from)}–${bookLesson(to)}`, label });
const CHART_TAG: Tag = { framework: "moeys", stage: "Grade 1", code: "L4", label: "Khmer Grade 1: the 33 consonants (ព្យញ្ជនៈ ៣៣ តួ)" };
// Units 1–7: the chart's rows. Unit 8: the whole chart, reviewed. Live or not is kept from the seed as it was.
const wasLive = new Map<string, boolean>(JSON.parse(readFileSync(UNITS_FILE, "utf8")).units.km.map((u: Unit) => [u.id, u.published]));
const units: Unit[] = [];
for (let row = 1; row <= ROWS; row++) {
  const own = PATH_LETTERS.filter((l) => l.group === row);
  const title = own.map((l) => l.letter).join(" ");
  units.push({ id: `km-u${row}`, order: row, title: { en: title, km: title }, stops: [...own.map((l) => l.id), `check-${row}`], tags: [CHART_TAG], published: wasLive.get(`km-u${row}`) ?? false });
}
units.push({ id: "km-u8", order: 8, title: { en: "All 33 consonants", km: "ព្យញ្ជនៈ ៣៣ តួ" }, stops: ["check-8"], tags: [CHART_TAG], published: wasLive.get("km-u8") ?? false });
units.push({
  id: "km-u9",
  order: 9,
  title: { en: "Vowel signs", km: "ស្រៈនិស្ស័យ" },
  stops: [...VOWELS.map((v) => v[0]), "check-9"],
  tags: [{ framework: "moeys", stage: "Grade 1", code: "L3", label: "Khmer Grade 1: vowel signs (ស្រៈនិស្ស័យ)" }],
  published: false,
});

const GROUPS: [first: number, last: number, en: string, km: string][] = [
  [27, 34, "The sign ៉", "សញ្ញា ៉ (មូសិកទន្ត)"],
  [35, 38, "The sign ៊", "សញ្ញា ៊ (ត្រីសព្ទ)"],
  [39, 45, "Final ក ង ច", "ព្យញ្ជនៈ​ខាងក្រោយ ក ង ច"],
  [46, 51, "Final ញ ត ន", "ព្យញ្ជនៈ​ខាងក្រោយ ញ ត ន"],
  [52, 57, "Final ប ម យ", "ព្យញ្ជនៈ​ខាងក្រោយ ប ម យ"],
  [58, 62, "Final ល វ ស", "ព្យញ្ជនៈ​ខាងក្រោយ ល វ ស"],
  [63, 64, "Independent vowels", "ស្រៈពេញតួ"],
  [65, 67, "Feet: ក", "ជើង ក"],
  [68, 69, "Feet: ខ", "ជើង ខ"],
  [70, 71, "Feet: គ ឃ", "ជើង គ ឃ"],
  [72, 75, "Feet: ច ឆ", "ជើង ច ឆ"],
  [76, 78, "Feet: ជ ឈ ត", "ជើង ជ ឈ ត"],
  [79, 80, "Feet: ថ ទ", "ជើង ថ ទ"],
  [81, 83, "Feet: ធ ប ផ", "ជើង ធ ប ផ"],
  [84, 86, "Feet: ផ ព ភ", "ជើង ផ ព ភ"],
  [87, 89, "Feet: ម", "ជើង ម"],
  [90, 92, "Feet: ល ស", "ជើង ល ស"],
  [93, 94, "Stacked letters: ង", "ព្យញ្ជនៈ​ត្រួត ង"],
  [95, 98, "Stacked letters: ញ ណ ន ម", "ព្យញ្ជនៈ​ត្រួត ញ ណ ន ម"],
  [99, 100, "Three-level stacks", "ព្យញ្ជនៈ​ត្រួត​បី​ជាន់"],
  [101, 102, "Reading: my teacher, my school", "អាន៖ គ្រូខ្ញុំ សាលាខ្ញុំ"],
];
/** Independent vowels, one stop each, in the order of the book's review page (រៀនសាឡើងវិញស្រៈពេញតួ). */
const INDEPENDENT: [id: string, symbol: string, name: string, hint: string, km: string, en: string, picture: string | null][] = [
  ["iqa", "អ", "aw / o", "the letter អ on its own, carrying no vowel sign", "", "", null],
  ["iqaa", "អា", "aa", "aa, the same as អ with ា", "អាវ", "shirt", null],
  ["ii", "ឥ", "e", "e, the same sound as អិ", "ឥឡូវ", "now", null],
  ["iii", "ឦ", "ei", "ei, the same sound as អី", "", "", null],
  ["iu", "ឧ", "o", "o, the same sound as អុ", "ឧស", "firewood", "wood"],
  ["iuu", "ឩ", "ou", "ou, the same sound as អូ", "", "", null],
  ["iuv", "ឪ", "euv", "euv, the same sound as អៅ", "ឪពុក", "father", "man"],
  ["iry", "ឫ", "rue", "rue, the same sound as រឹ", "", "", null],
  ["iryy", "ឬ", "rueu", "rueu, the same sound as រឺ", "ឬ", "or", null],
  ["ily", "ឭ", "lue", "lue, the same sound as លឹ", "", "", null],
  ["ilyy", "ឮ", "lueu", "lueu, the same sound as លឺ", "ឮ", "to hear", null],
  ["ie", "ឯ", "ae", "ae, the same sound as អេ", "ឯង", "you (to a friend)", null],
  ["iai", "ឰ", "ai", "ai, the same sound as អៃ", "", "", null],
  ["io", "ឱ", "ao", "ao, the same sound as អោ", "ឱកាស", "a chance", null],
  ["iau", "ឳ", "au", "au, the same sound as អៅ", "", "", null],
];
function independentVowels(checkId: string): string[] {
  const parts = ["063", "064"].map((n) => partsOf(lessons.get(n)!));
  const words = uniq(parts.flatMap((p) => [...p.words, ...p.spell])).filter((w) => !INDEPENDENT.some((v) => v[1] === w));
  const sentences = parts.flatMap((p) => p.sentences);
  // A sentence is read at the last of these vowels it uses, once every one of them is met.
  const at = (text: string) => Math.max(-1, ...INDEPENDENT.map((v, i) => (i > 0 && text.includes(v[1]) ? i : -1)));
  INDEPENDENT.forEach(([id, symbol, name, hint, km, en, picture], i) => {
    const own = words.filter((w) => w.startsWith(symbol) && w !== km && i > 1);
    put({
      id,
      draft: {
        sounds: [],
        soundsOk: false,
        words: own.filter((w) => tilesOf(w).length > 1).map((w) => word(w)),
        sentences: sentences.filter((x) => at(x) === i).map(sentence),
        build: (km && tilesOf(km).length > 1 ? [km] : []).map((w) => word(w)),
        note: `Grade 1 independent vowels (MoEYS book lessons 65–66, ស្រៈពេញតួ), in the order of the book's review page.${km ? "" : " No word for it yet: add one if there is an everyday word a child knows."}`,
        meet: { symbol, name, hint, word: km ? { km, say: "", en, picture, tiles: [], ok: false } : null, ok: false },
        steps: VOWEL_STEPS,
      },
    });
  });
  // Sentences with none of the vowels from អា on (only អ) are read at the last one.
  const rest = sentences.filter((x) => at(x) < 0);
  if (rest.length) out.get("iau")!.draft.sentences.push(...rest.map(sentence));
  return [...INDEPENDENT.map((v) => v[0]), checkId];
}

const pad = (n: number) => String(n).padStart(3, "0");
const built = new Set<string>();
GROUPS.forEach(([first, last, en, km], i) => {
  const order = 10 + i;
  if (first === 63) {
    const checkId = `check-${order}`;
    const p = partsOf(lessons.get("064r")!);
    put({ id: checkId, draft: { sounds: [], soundsOk: false, words: [], sentences: p.sentences.map(sentence), build: uniq(p.spell).filter((w) => tilesOf(w).length > 1).map((w) => word(w)), note: note("064r"), meet: null, steps: ["find", "sentence", "spell"] } });
    units.push({ id: `km-u${order}`, order, title: { en, km }, stops: independentVowels(checkId), tags: [tag("063", "064", `Khmer Grade 1: ${en}`)], published: false });
    return;
  }
  const ids = [...lessons.keys()].filter((n) => Number(n.slice(0, 3)) >= first && Number(n.slice(0, 3)) <= last).sort();
  const stops: string[] = [];
  const checkId = `check-${order}`;
  for (const n of ids) {
    const p = partsOf(lessons.get(n)!);
    if (n.includes("r")) {
      // Built afresh each run (a later review page of the same unit adds to it).
      const prev = built.has(checkId) ? out.get(checkId)?.draft : undefined;
      built.add(checkId);
      const d: Draft = prev ?? { sounds: [], soundsOk: false, words: [], sentences: [], build: [], note: "", meet: null, steps: ["sentence", "spell"] };
      d.sentences = [...d.sentences, ...p.sentences.map(sentence)];
      d.build = uniq([...d.build.map((w) => w.km), ...p.spell, ...p.words])
        .filter((w) => tilesOf(w).length > 1)
        .slice(0, 8)
        .map((w) => d.build.find((b) => b.km === w) ?? word(w));
      d.note = [d.note, note(n)].filter(Boolean).join(" ");
      put({ id: checkId, draft: d });
      if (!stops.includes(checkId)) stops.push(checkId);
      continue;
    }
    const id = `g1l${n}`;
    const symbol = symbolOf(n);
    const firstWord = p.spell[0] ?? p.words.find((w) => tilesOf(w).length > 1) ?? "";
    put({
      id,
      draft: {
        sounds: uniq(p.tables).slice(0, 40),
        soundsOk: false,
        words: uniq(p.words).slice(0, 10).map((w) => word(w)),
        sentences: p.sentences.map(sentence),
        build: uniq(p.spell).filter((w) => tilesOf(w).length > 1).map((w) => word(w)),
        note: note(n),
        // A reading text has no Meet step: its meeting only carries the symbol the path shows for it.
        meet: { symbol, name: "", hint: "", word: !TEXT.has(n) && firstWord ? { km: firstWord, say: "", en: "", picture: null, tiles: [], ok: false } : null, ok: false },
        steps: stepsOf(n),
      },
    });
    stops.push(id);
  }
  // A review page ends the unit; a unit without one (the last) has no check.
  const ordered = [...stops.filter((s) => s !== checkId), ...(stops.includes(checkId) ? [checkId] : [])];
  units.push({ id: `km-u${order}`, order, title: { en, km }, stops: ordered, tags: [tag(pad(first), pad(last), `Khmer Grade 1: ${en}`)], published: false });
});

/* ------------------------------------------------------------------ checks and write */

const all = [...out.values()];
for (const s of all) {
  for (const w of [...s.draft.words, ...s.draft.build]) if (w.tiles.length && w.tiles.join("") !== w.km) throw new Error(`tiles do not spell ${w.km} in ${s.id}`);
}
const listed = units.flatMap((u) => u.stops);
if (new Set(listed).size !== listed.length) throw new Error("a stop is in two units");
const missing = listed.filter((id) => !out.has(id));
if (missing.length) throw new Error(`units list stops with no content: ${missing.join(" ")}`);
const unlisted = all.filter((s) => !listed.includes(s.id)).map((s) => s.id);
if (unlisted.length) throw new Error(`stops in no unit: ${unlisted.join(" ")}`);

writeFileSync(STOPS_FILE, JSON.stringify(all.map((s) => ({ id: s.id, draft: draftToNew(s.id, s.draft) })), null, 2) + "\n");
const seed = JSON.parse(readFileSync(UNITS_FILE, "utf8"));
seed.units.km = units;
writeFileSync(UNITS_FILE, JSON.stringify(seed, null, 2) + "\n");
console.log(`${units.length} units, ${all.length} stops (${listed.filter((s) => s.startsWith("g1l")).length} lessons, ${listed.filter((s) => s.startsWith("check-")).length} checks)`);
