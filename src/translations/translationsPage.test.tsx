import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const net = vi.hoisted(() => ({ request: vi.fn(), word: true }));
vi.mock("../lib/sync", async (orig) => ({
  ...(await orig<object>()),
  usePermissions: () => ({ can: (p: string) => p !== "wording:write" || net.word }),
  accessToken: async () => "t",
  request: net.request,
}));
const drafted = vi.hoisted(() => ({ rows: {} as Record<string, string> }));
vi.mock("./texts", async (orig) => ({ ...(await orig<object>()), loadDrafts: async () => drafted.rows }));

import { catalogMessages, overrideMessages, setOverrides } from "../lib/i18n";
import { onStudioLink, openStudio, studioLinkFor, studioLinkUsed } from "../lib/studioLink";
import { AREAS, areaOf } from "./areas";
import { allTexts, isMissing, loadSkillTexts, spokenTexts } from "./texts";
import { TranslationsPage } from "./TranslationsPage";

const puts = () => net.request.mock.calls.filter(([, o]) => o?.method === "PUT");
beforeEach(() => {
  net.word = true;
  net.request.mockReset().mockResolvedValue({});
  drafted.rows = {};
});
afterEach(() => {
  cleanup();
  setOverrides({});
  studioLinkUsed();
});
const tab = (name: RegExp) => fireEvent.click(screen.getByRole("tab", { name }));
const skillsRead = () => waitFor(() => expect(screen.getByRole("tab", { name: /^Skills\s*\d/ })).toBeTruthy(), { timeout: 15_000 });

describe("the texts", () => {
  it("files every screen of the app under a name of its own", () => {
    const lost = [...catalogMessages("en").keys()].filter((key) => !key.startsWith("skills.") && areaOf(key) === "other");
    expect(lost).toEqual([]);
    expect(new Set(AREAS.flatMap((a) => a.sections)).size).toBe(AREAS.flatMap((a) => a.sections).length);
  });

  it("counts a gap in a skill, and not a skill that teaches English", async () => {
    await loadSkillTexts();
    const missing = allTexts("km", {}).filter(isMissing);
    expect(missing.some((text) => text.skill === "prek-words")).toBe(false);
    expect(allTexts("km", {}).find((text) => text.skill === "prek-words")?.stays).toBe(true);
  }, 30_000);

  it("knows which texts children hear, with a line to open", async () => {
    const heard = await spokenTexts("grade1-math", "km");
    expect(heard.get("skills.grade1-math.yourTurn")).toBe("ដល់វេនអ្នកហើយ!");
    expect((await spokenTexts("prek-words", "km")).size).toBe(0);
  });
});

describe("TranslationsPage", () => {
  it("opens on the app's own text, twenty a page, by screen", async () => {
    render(<TranslationsPage />);
    const list = screen.getByRole("region", { name: "Koda World" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(20);
    fireEvent.click(screen.getByRole("button", { name: /^Coin shop and room/ }));
    expect(screen.getByRole("region", { name: "Coin shop and room" })).toBeTruthy();
    await skillsRead();
  }, 40_000);

  it("saves a correction, lists it as changed, and takes it back", async () => {
    render(<TranslationsPage />);
    const list = () => within(screen.getByRole("region", { name: "Koda World" }));
    fireEvent.click(list().getByText("Hello!"));
    fireEvent.change(screen.getByRole("textbox", { name: "Words" }), { target: { value: "ពាក្យថ្មី" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
        await waitFor(() => expect(screen.queryByRole("textbox", { name: "Words" })).toBeNull());
    expect(list().getByText("ពាក្យថ្មី")).toBeTruthy();
    expect(puts()).toHaveLength(1);
    tab(/^Changed/);
    expect(await screen.findByText("ពាក្យថ្មី")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(overrideMessages("km").size).toBe(0));
  }, 40_000);

  it("keeps what Koda fills in", async () => {
    render(<TranslationsPage />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "voiceStudio.changesInSkills" } });
    fireEvent.click(await screen.findByText(/This changes the words in/));
    fireEvent.change(screen.getByRole("textbox", { name: "Words" }), { target: { value: "ប្ដូរ" } });
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty("disabled", true);
    expect(screen.getByText(/Keep these exactly as they are: \{count\}/)).toBeTruthy();
  });

  it("offers a draft to check, and sends it to families only once it is saved", async () => {
    await loadSkillTexts();
    const gap = allTexts("km", {}).find((text) => isMissing(text) && text.skill === "sudoku" && text.kind === "name")!;
    drafted.rows = { [gap.key]: "ព្រាងឈ្មោះ" };
    render(<TranslationsPage />);
    await skillsRead();
    tab(/^Needs Khmer/);
    fireEvent.click(await screen.findByRole("button", { name: /^Sudoku/ }));
    fireEvent.click(await screen.findByText("ព្រាងឈ្មោះ"));
    expect(screen.getByText(/Families do not see it until you save it/)).toBeTruthy();
    expect(puts()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Save and next" }));
    await waitFor(() => expect(overrideMessages("km").get(gap.key)).toBe("ព្រាងឈ្មោះ"));
    // The next gap is open, and the one just filled has left the list.
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Words" })).toHaveProperty("value", ""));
    expect(screen.queryByText("ព្រាងឈ្មោះ")).toBeNull();
  }, 40_000);

  it("opens on the skill its page was opened for, and leads to its voice", async () => {
    const shown = vi.fn();
    const off = onStudioLink(shown);
    openStudio({ tab: "translations", skill: "grade1-math" });
    expect(shown).toHaveBeenCalledWith("translations");
    render(<TranslationsPage />);
    await skillsRead();
    expect(screen.getByRole("region", { name: /Math Builders · Grade 1/ })).toBeTruthy();
    expect(studioLinkFor("translations")).toBeNull();
    fireEvent.click((await screen.findAllByText("ដល់វេនអ្នកហើយ!"))[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Open in Voice Studio" }));
    expect(studioLinkFor("voice-studio")).toMatchObject({ skill: "grade1-math", line: "ដល់វេនអ្នកហើយ!" });
    off();
  }, 40_000);

  it("is for the owner and Admins", () => {
    net.word = false;
    render(<TranslationsPage />);
    expect(screen.queryByRole("searchbox")).toBeNull();
  });
});
