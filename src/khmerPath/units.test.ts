import { describe, expect, it } from "vitest";
import { glyph, PATH_LETTERS } from "./letters";
import { distractors, KHMER_LOOKALIKES } from "./find";
import { lookalikeGroups } from "./course";
import { coreOf, flowOf, lettersOf, pathStops, stopDone, stopsFromUnits, unitReached, type Published } from "./path";
import { unitsToFetch, type PathUnit } from "./readContent";

const unit = (id: string, order: number, stops: string[]): PathUnit => ({ id, order, stops, title: {}, tags: [] });

describe("a course built from its units", () => {
  it("is the built-in groups before the first download", () => {
    expect(stopsFromUnits(null).map((s) => s.id)).toEqual(pathStops().map((s) => s.id));
  });

  it("follows the units' order, checks each unit's own letters, and leaves out stops it cannot show yet", () => {
    const stops = stopsFromUnits([unit("km-u1", 1, ["kha", "ka", "check-1"]), unit("km-u9", 9, ["aa", "check-9"]), unit("km-u2", 2, ["ca", "check-2"])]);
    expect(stops.map((s) => s.id)).toEqual(["kha", "ka", "check-1", "ca", "check-2"]);
    const check = stops.find((s) => s.id === "check-2");
    expect(check?.kind === "check" && check.letters.map((l) => l.id)).toEqual(["ca"]);
    // A unit that is only a check (the whole chart) reviews every letter before it.
    const whole = stopsFromUnits([unit("km-u1", 1, ["ka", "kha", "check-1"]), unit("km-u8", 8, ["check-8"])]).at(-1);
    expect(whole?.kind === "check" && whole.letters.map((l) => l.id)).toEqual(["ka", "kha"]);
  });

  it("knows which unit the child is in", () => {
    const units = [unit("km-u1", 1, ["ka", "check-1"]), unit("km-u2", 2, ["kha", "check-2"])];
    expect(unitReached(units, {})).toBe(0);
    expect(unitReached(units, { ka: { meet: 1, find: 1, trace: 1 }, "check-1": { find: 1 } })).toBe(1);
    expect(unitReached(units, { ka: { meet: 1, find: 1, trace: 1 }, "check-1": { find: 1 }, kha: { meet: 1, find: 1, trace: 1 }, "check-2": { find: 1 } })).toBe(1);
  });

  it("downloads the child's unit and the next, and the ones behind only when stale", () => {
    const units = [1, 2, 3, 4, 5].map((n) => unit(`km-u${n}`, n, []));
    const now = 10 * 60 * 60 * 1000;
    const fetched: Record<string, number> = { "km-u1": now - 1000, "km-u2": 0 };
    expect(unitsToFetch(units, 2, (id) => fetched[id], now)).toEqual(["km-u2", "km-u3", "km-u4"]);
    expect(unitsToFetch(units, 0, () => undefined, now)).toEqual(["km-u1", "km-u2"]);
    // A unit further on that was opened early is kept fresh too, but never fetched unasked.
    expect(unitsToFetch(units, 0, (id) => ({ "km-u5": 0, "km-u4": now - 1000 })[id], now)).toEqual(["km-u1", "km-u2", "km-u5"]);
  });

  it("covers every built-in letter in the seeded Khmer units", () => {
    expect(PATH_LETTERS.length).toBe(33);
  });

  it("shows a vowel once its meeting is published with a symbol, and checks it with its unit", () => {
    const published: Record<string, Published> = {
      vaa: { symbol: "◌ា", meet: { help: { en: { sayAs: "aa", hint: "aa, like the a in father" } }, word: { text: "ទា", help: { en: { meaning: "duck", sayAs: "tea" } }, picture: "duck", tiles: [] } } },
      vi: { symbol: "", meet: { help: { en: { sayAs: "e" } }, word: null } },
    };
    const units = [unit("km-u1", 1, ["ka", "check-1"]), unit("km-u9", 9, ["vaa", "vi", "check-9"])];
    const stops = stopsFromUnits(units, PATH_LETTERS, (id) => published[id]);
    // vi has no symbol yet: left out.
    expect(stops.map((s) => s.id)).toEqual(["ka", "check-1", "vaa", "check-9"]);
    const aa = lettersOf(stops)[1];
    expect(aa).toMatchObject({ id: "vaa", letter: "ា", series: 0, group: 9, name: "aa", checked: true, word: { km: "ទា", picture: "duck" } });
    const check = stops[3];
    expect(check.kind === "check" && check.letters.map((l) => l.id)).toEqual(["vaa"]);
  });

  it("draws a vowel on a dotted circle and a consonant as it is", () => {
    expect(glyph("ា")).toBe("◌ា");
    expect(glyph("ក")).toBe("ក");
  });

  it("finds a vowel among vowels, never among consonants", () => {
    const meet = (symbol: string): Published => ({ symbol, meet: { help: {}, word: null } });
    const symbols: Record<string, string> = { vaa: "ា", vi: "ិ", vii: "ី", veu: "ឹ" };
    const units = [unit("km-u1", 1, ["ka", "kha", "ca", "check-1"]), unit("km-u9", 9, ["vaa", "vi", "vii", "veu", "check-9"])];
    const all = lettersOf(stopsFromUnits(units, PATH_LETTERS, (id) => (symbols[id] ? meet(symbols[id]) : null)));
    const vi = all.find((l) => l.id === "vi")!;
    for (const kind of ["same", "hear"] as const) {
      const wrong = distractors(vi, all, new Set(["ka", "kha", "vaa"]), 3, kind, 5);
      expect(wrong.every((l) => l.series === 0)).toBe(true);
    }
    expect(distractors(vi, all, new Set(), 2, "same", 1).map((l) => l.letter).every((x) => ["ី", "ឹ"].includes(x))).toBe(true);
  });

  it("draws a vowel from the course index before its unit's content is downloaded", () => {
    const units = [{ ...unit("km-u9", 9, ["vaa", "vi", "check-9"]), symbols: { vaa: "ា" } }];
    const stops = stopsFromUnits(units, PATH_LETTERS, () => null);
    expect(stops.map((s) => s.id)).toEqual(["vaa", "check-9"]);
  });

  it("follows each stop's chosen steps, and counts reading as learning only where nothing else is practised", () => {
    expect(flowOf(undefined, false)).toEqual(["meet", "find", "trace", "read"]);
    expect(coreOf(flowOf(["meet", "find", "write", "read", "spell"], false))).toEqual(["meet", "find", "trace"]);
    // A finals lesson: meet, then read. A story: read only.
    expect(flowOf(["meet", "read", "spell"], false)).toEqual(["meet", "read"]);
    expect(coreOf(flowOf(["meet", "read", "spell"], false))).toEqual(["meet", "read"]);
    expect(flowOf(["read", "sentence"], false)).toEqual(["read"]);
    expect(flowOf(["sentence", "spell"], true)).toEqual(["read"]);

    const units = [{ ...unit("km-u12", 12, ["g1l040", "check-12"]), symbols: { g1l040: "កក" } }];
    const stops = stopsFromUnits(units, PATH_LETTERS, () => null, (id) => (id === "g1l040" ? ["meet", "read", "spell"] : ["sentence", "spell"]));
    const [lesson, check] = stops;
    expect(stopDone(lesson, { g1l040: { meet: 1 } })).toBe(false);
    expect(stopDone(lesson, { g1l040: { meet: 1, read: 1 } })).toBe(true);
    expect(stopDone(check, { "check-12": { read: 1 } })).toBe(true);
  });
});

describe("look-alike letters are the course's own", () => {
  const en = "abcdefghijklmnopqrstuvwxyz".split("").map((letter) => ({ id: `en-${letter}`, letter, series: 1 as const, kind: "letter", group: 1, name: letter, hint: "", checked: true, steps: [] }));
  const b = en.find((l) => l.letter === "b")!;
  it("offers b's look-alikes from the course's groups in 'find the same'", () => {
    const wrong = distractors(b, en, new Set(), 3, "same", 1, [["b", "d", "p", "q"]]);
    expect(wrong.map((l) => l.letter).sort()).toEqual(["d", "p", "q"]);
  });
  it("uses no Khmer groups for a course with none", () => {
    expect(lookalikeGroups({ language: "en" })).toEqual([]);
    expect(lookalikeGroups({ language: "km" })).toBe(KHMER_LOOKALIKES);
    expect(lookalikeGroups({ language: "km", lookalikes: [["ក", "គ"]] })).toEqual([["ក", "គ"]]);
  });
});
