import { describe, expect, it } from "vitest";
import { checkedCount, emptyDraft, parseTiles, tilesText } from "./content";

describe("Khmer Path content", () => {
  it("reads tiles typed with dots, spaces or commas", () => {
    expect(parseTiles("ច · េ · ក")).toEqual(["ច", "េ", "ក"]);
    expect(parseTiles("ក,ោះ")).toEqual(["ក", "ោះ"]);
    expect(tilesText(["ក", "ោះ"])).toBe("ក · ោះ");
  });

  it("counts the sounds as one item, and every word and sentence", () => {
    const d = { ...emptyDraft(), sounds: ["កា"], soundsOk: true, words: [{ text: "កោះ", help: {}, tiles: [], ok: false }] };
    expect(checkedCount(d)).toEqual({ ok: 1, total: 2 });
    expect(checkedCount(emptyDraft())).toEqual({ ok: 0, total: 0 });
  });
});

import { PATH_LETTERS } from "./letters";
import { withPublished } from "./path";
import { mediaOf, type PublishedStop } from "./readContent";
import { matchIcons } from "./studio/PicturePicker";
import { pictureId } from "./content";

describe("published letter content", () => {
  it("replaces a letter's built-in name, hint and word, and counts it as checked", () => {
    const word = { text: "កក", help: { en: { meaning: "ice" } }, picture: "photo-" + "c".repeat(64), audio: "a".repeat(64), tiles: [] };
    const letters = withPublished(PATH_LETTERS, (id) => (id === "ka" ? { meet: { help: { en: { sayAs: "kaw", hint: "k as in skip" } }, word } } : null));
    expect(letters[0]).toMatchObject({ id: "ka", hint: "k as in skip", checked: true, word: { km: "កក", picture: word.picture, audio: word.audio } });
    expect(letters[1]).toBe(PATH_LETTERS[1]);
  });

  it("draws photos as photos and icons by their art name", () => {
    expect(pictureId("island")).toBe("rebus-island");
    expect(pictureId("photo-abc")).toBe("photo-abc");
  });

  it("finds icons by the start of their name first", () => {
    expect(matchIcons("is", ["fish", "island", "cat"])).toEqual(["island", "fish"]);
    expect(matchIcons("ice cream", ["ice-cream", "ice"])).toEqual(["ice-cream"]);
  });

  it("lists every photo and recording published, once, to keep on the device", () => {
    const photo = "photo-" + "d".repeat(64);
    const stop: PublishedStop = {
      id: "ka",
      rev: 1,
      sounds: ["កា"],
      soundAudio: { "កា": "1".repeat(64) },
      meet: { help: {}, word: { text: "ក", help: {}, picture: photo, audio: "2".repeat(64), tiles: [] } },
      words: [{ text: "កោះ", help: {}, picture: "island", audio: "2".repeat(64), tiles: [] }],
      sentences: [],
      build: [],
    };
    expect(mediaOf([stop])).toEqual({ photos: [photo], clips: ["2".repeat(64), "1".repeat(64)] });
  });

  it("keeps the help meanings' voices on the device too", () => {
    const stop = {
      id: "en-s",
      rev: 1,
      sounds: [],
      meet: { help: {}, word: { text: "sun", help: { km: { meaning: "ព្រះអាទិត្យ", audio: "c-9" } }, picture: null, audio: null, tiles: [] } },
      words: [{ text: "sat", help: { km: { meaning: "អង្គុយ", audio: "c-8" } }, picture: null, audio: null, tiles: [] }],
      sentences: [{ text: "I sat.", help: { km: { meaning: "ខ្ញុំអង្គុយ", audio: "c-7" } }, answer: "", choices: [], audio: null }],
      build: [],
    } as unknown as PublishedStop;
    expect(mediaOf([stop]).clips.sort()).toEqual(["c-7", "c-8", "c-9"]);
  });
});
