import { describe, expect, it } from "vitest";
import { cleanTexts, DEFAULT_CONTENT_LANGUAGES, languageFor, missingIn, neededCodes, parseContentLanguages, serialiseContentLanguages, textFor } from "./contentLanguages";

const grown = [...DEFAULT_CONTENT_LANGUAGES, { code: "th", name: "Thai", required: false }];

describe("content languages", () => {
  it("shows one language only: the child's, else the first needed one", () => {
    const texts = { en: "The Sun is a star.", km: "ព្រះអាទិត្យជាផ្កាយមួយ។" };
    expect(textFor(texts, "km")).toBe("ព្រះអាទិត្យជាផ្កាយមួយ។");
    expect(textFor(texts, "en")).toBe("The Sun is a star.");
    // A child who chose Thai sees English until Thai is written.
    expect(textFor(texts, "th", grown)).toBe("The Sun is a star.");
    expect(languageFor(texts, "th", grown)).toBe("en");
    expect(textFor({ ...texts, th: "ดวงอาทิตย์เป็นดาว" }, "th", grown)).toBe("ดวงอาทิตย์เป็นดาว");
    expect(textFor({ km: "តែខ្មែរ" }, "en")).toBe("តែខ្មែរ");
    expect(textFor(undefined, "en")).toBe("");
  });

  it("lists the needed languages still to write", () => {
    expect(missingIn({ en: "Hi", km: " " }, neededCodes(grown))).toEqual(["km"]);
    expect(cleanTexts({ en: " Hi ", km: "", th: "  " })).toEqual({ en: "Hi" });
  });

  it("reads the admin's list and refuses a broken one", () => {
    expect(parseContentLanguages(serialiseContentLanguages(grown))?.map((l) => l.code)).toEqual(["en", "km", "th"]);
    expect(parseContentLanguages("")).toBeNull();
    expect(parseContentLanguages(JSON.stringify({ languages: [{ code: "en", name: "English", required: false }] }))).toBeNull();
    expect(parseContentLanguages(JSON.stringify({ languages: [{ code: "English", required: true }] }))).toBeNull();
  });
});
