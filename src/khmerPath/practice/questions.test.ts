import { describe, expect, it } from "vitest";
import type { RoundSettings } from "../find";
import { PATH_LETTERS, type PathLetter } from "../letters";
import type { StopContent } from "../content";
import { withPublished } from "../path";
import { practiceFor, practiceReport, type PracticeQuestion } from "./questions";

const ka = PATH_LETTERS[0]; // ក, frog
const every: RoundSettings = { canHear: () => true, showsWord: () => true };
const silent: RoundSettings = { canHear: () => false, showsWord: () => false };

const kaContent: StopContent = {
  symbol: "ក",
  sounds: [],
  words: [
    { text: "កោះ", help: { en: { meaning: "island" } }, picture: "island", tiles: ["ក", "ោះ"] },
    { text: "កុក", help: { en: { meaning: "egret" } }, picture: null, tiles: ["ក", "ុ", "ក"] },
  ],
  sentences: [
    { text: "កុក ហើរ។", help: {}, question: "", choices: [], answer: "" },
    { text: "កោះ ធំ។", help: {}, question: "What is big?", choices: ["កោះ", "កុក"], answer: "កោះ" },
  ],
  build: [],
};

const E = (id: string, letter: string, kind: string): PathLetter => ({ id, letter, series: 0, kind, group: 1, name: letter, hint: "", checked: true });
const english = [E("s", "s", "consonant"), E("a", "a", "vowel"), E("o", "o", "vowel"), E("c", "c", "consonant"), E("k", "k", "consonant"), E("d", "d", "consonant"), E("u", "u", "vowel"), E("ck", "ck", "team")];
const ck = { ...english[7], hint: "ck និយាយ ក ដូច c និង k", word: { km: "sock", en: "ស្រោមជើង", picture: "sock" } };
const ckContent: StopContent = {
  symbol: "ck",
  sounds: [],
  words: [
    { text: "sock", help: { km: { meaning: "ស្រោមជើង" } }, picture: "sock", tiles: ["s", "o", "ck"] },
    { text: "duck", help: { km: { meaning: "ទា" } }, picture: "duck", tiles: ["d", "u", "ck"] },
  ],
  sentences: [],
  build: [],
};

const base = { all: [...PATH_LETTERS], met: new Set<string>(), canHearText: () => false };
const kinds = (qs: readonly PracticeQuestion[]) => [...new Set(qs.map((q) => q.kind))].sort();

describe("practice questions from a stop", () => {
  it("makes every kind a stop's content allows, and hears only what the device can say", () => {
    const heard = practiceFor({ ...base, targets: [ka], content: kaContent, settings: every });
    expect(kinds(heard.normal)).toEqual(["answer", "build", "gap", "hearLetter", "picture", "read", "readPick", "same"]);
    const quiet = practiceFor({ ...base, targets: [ka], content: kaContent, settings: { ...every, canHear: () => false } });
    expect(quiet.normal.some((q) => q.kind === "hearLetter")).toBe(false);
    for (const q of [...heard.normal, ...heard.challenge]) {
      if (q.kind === "hearLetter" || q.kind === "same" || q.kind === "picture") {
        expect(q.choices.filter((c) => c.id === q.answer.id)).toHaveLength(1);
        expect(new Set(q.choices.map((c) => c.id)).size).toBe(q.choices.length);
      }
    }
  });

  it("finds a letter among its own kind when the course has two others, even in the Challenge Zone", () => {
    const course = [E("s", "s", "consonant"), E("t", "t", "consonant"), E("p", "p", "consonant"), E("a", "a", "vowel"), E("i", "i", "vowel")];
    const { normal, challenge } = practiceFor({ ...base, all: course, targets: [course[0]], content: null, settings: every });
    for (const q of [...normal, ...challenge]) if (q.kind === "same" || q.kind === "hearLetter") expect(q.choices.every((c) => c.kind === "consonant")).toBe(true);
  });

  it("uses each illustrated Meet word for Find and keeps picture answers within the lesson when possible", () => {
    const frog = { text: "កង្កែប", help: {}, picture: "frog", tiles: [] };
    const egret = { ...kaContent.words[1], picture: "egret" };
    const content = { ...kaContent, words: [egret, kaContent.words[0]], meet: { help: {}, word: frog, more: [egret, kaContent.words[0]] } };
    const targets = withPublished([ka], () => content);
    const { normal } = practiceFor({ ...base, targets, content, settings: every });
    const find = normal.filter((q): q is Extract<PracticeQuestion, { answer: PathLetter }> => q.kind === "picture");
    expect(find.map((q) => q.answer.word?.picture)).toEqual(["frog", "egret", "island"]);
    expect(find[0].key).toBe("picture:ka");
    expect(new Set(find.map((q) => q.key)).size).toBe(3);
    expect(find[2].why.say).toBe("កោះ");
    for (const q of normal) {
      if (q.kind === "readPick") expect([...q.choices].sort()).toEqual(["egret", "frog", "island"]);
    }
  });

  it("a word published without tiles is read and pictured, never built", () => {
    const meetOnly = { ...ckContent, words: [], meet: { help: {}, word: { text: "sock", help: {}, picture: "sock" } as never } };
    const { normal } = practiceFor({ ...base, all: english, targets: [ck], content: meetOnly, settings: every });
    expect(normal.some((q) => q.kind === "readPick")).toBe(true);
    expect(normal.some((q) => q.kind === "build" || q.kind === "gap")).toBe(false);
  });

  it("asks a letter missed before first, so a check brings it back early", () => {
    const { normal } = practiceFor({ ...base, targets: PATH_LETTERS.slice(5, 10), content: null, settings: every, review: [ka] });
    expect(normal.findIndex((q) => "answer" in q && q.answer.id === "ka")).toBe(0);
  });

  it("a Khmer letter with no words, picture or voice still has scored questions (same)", () => {
    const { normal } = practiceFor({ ...base, targets: [ka], content: null, settings: silent });
    expect(normal.length).toBeGreaterThan(0);
    expect(normal.every((q) => q.kind === "same" && q.scored)).toBe(true);
  });

  it("a sentence with no question is shown to read, unscored", () => {
    const { normal, challenge } = practiceFor({ ...base, targets: [ka], content: kaContent, settings: silent });
    const read = normal.filter((q) => q.kind === "read");
    expect(read).toHaveLength(1);
    expect(read[0].scored).toBe(false);
    expect(challenge.some((q) => q.kind === "read")).toBe(false);
    expect(challenge.some((q) => q.kind === "answer")).toBe(true);
  });

  it("fills the gap at the stop's own piece: du_ → ck among 3 choices, once", () => {
    const { normal } = practiceFor({ ...base, all: english, targets: [ck], content: ckContent, settings: every });
    const gap = normal.find((q) => q.kind === "gap" && q.word.text === "duck");
    expect(gap && gap.kind === "gap" && gap.at).toBe(2);
    if (gap?.kind !== "gap") return;
    expect(gap.choices).toHaveLength(3);
    expect(gap.choices.filter((c) => c === "ck")).toHaveLength(1);
    expect(new Set(gap.choices).size).toBe(3);
  });

  it("a challenge build has two extra tiles that are never part of the word", () => {
    const { challenge } = practiceFor({ ...base, all: english, targets: [ck], content: ckContent, settings: every });
    const builds = challenge.filter((q) => q.kind === "build");
    expect(builds.length).toBeGreaterThan(0);
    for (const b of builds) {
      if (b.kind !== "build") continue;
      expect(b.challenge).toBe(true);
      expect(b.tiles).toHaveLength(b.word.tiles.length + 2);
      const extras = [...b.tiles];
      for (const t of b.word.tiles) extras.splice(extras.indexOf(t), 1);
      expect(extras).toHaveLength(2);
      for (const x of extras) expect(b.word.tiles).not.toContain(x);
    }
  });

  it("the why card lights the piece that matters: s·o·ck, hi 2", () => {
    const { normal } = practiceFor({ ...base, all: english, targets: [ck], content: ckContent, settings: every });
    const sock = normal.find((q) => q.kind === "build" && q.word.text === "sock");
    expect(sock?.why.parts).toEqual(["s", "o", "ck"]);
    expect(sock?.why.hi).toBe(2);
    expect(sock?.why.say).toBe("sock");
  });

  it("the Studio report names what would add questions", () => {
    const noPicture: StopContent = { ...kaContent, words: [{ ...kaContent.words[1] }], sentences: [] };
    const report = practiceReport({ ...base, targets: [ka], content: noPicture, settings: { canHear: () => false, showsWord: () => true } });
    expect(report.kinds).toContain("build");
    expect(report.kinds).not.toContain("hearLetter");
    expect(report.tips).toEqual(["picture", "recording"]);
    const full = practiceReport({ ...base, all: english, targets: [ck], content: { ...ckContent, sentences: kaContent.sentences.slice(1) }, settings: every });
    expect(full.tips).toEqual([]);
  });
});
