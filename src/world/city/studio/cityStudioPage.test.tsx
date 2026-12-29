import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../../../lib/preferences";

/* The whole Studio page is slow to draw on a busy computer. */
vi.setConfig({ testTimeout: 60_000 });

const request = vi.fn();
vi.mock("../../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../../lib/sync")>()),
  accessToken: async () => "token",
  request: (...args: unknown[]) => request(...args),
  usePermissions: () => ({ can: () => true }),
}));

import { CityStudioPage } from "./CityStudioPage";
import { blankCard, cardBody, issuesOf, parseCard } from "./cityCards";

const SIGN = {
  id: "sun-star", kind: "fact", place: "signs", topics: ["nature"], ages: [5, 12], text: { en: "The Sun is a star.", km: "ព្រះអាទិត្យជាផ្កាយមួយ។" },
  choices: [], answer: null, after: {}, picture: "sign-sun-star", status: "published", issues: [], seeded: true,
};

const serve = () => {
  request.mockImplementation(async (path: string, options?: { method?: string; body?: Record<string, unknown> }) => {
    if (path === "/city-cards/studio" && (options?.method ?? "GET") === "GET") return { cards: [SIGN], canPublish: true };
    if (path === "/city-cards/studio" && options?.method === "POST") return { ...options.body, id: "new-card", status: "draft", issues: [] };
    if (path === "/city-cards/studio/new-card/status") return { id: "new-card", ...request.mock.calls.find(([p, o]) => p === "/city-cards/studio" && o?.method === "POST")![1].body, status: "published", issues: [] };
    throw new Error(path);
  });
};

afterEach(() => {
  request.mockReset();
  PreferencesAPI.update({ language: "en" });
});

describe("City card rules (SC12a)", () => {
  it("checks a card like the server does, language by language", () => {
    const needed = ["en", "km"];
    expect(issuesOf(blankCard(), needed)).toEqual(["text", "ages"]);
    const fact = { ...blankCard(), text: { en: "Bees make honey.", km: "ឃ្មុំធ្វើទឹកឃ្មុំ។" }, ages: [5, 8] as const };
    expect(issuesOf(fact, needed)).toEqual([]);
    expect(issuesOf(fact, [...needed, "th"])).toEqual(["text"]);
    const choices: { text: Record<string, string> }[] = [{ text: { en: "1", km: "1" } }, { text: { en: "2" } }];
    const question = { ...fact, kind: "question" as const, choices };
    expect(issuesOf(question, needed)).toEqual(["choices", "answer"]);
  });
  it("sends a fact without question fields, and a phone drops what it cannot show", () => {
    const body = cardBody({ ...blankCard("shop"), text: { en: " Hi " }, after: { en: "x" } });
    expect(body).toMatchObject({ place: "shop", text: { en: "Hi" }, choices: [], answer: null, after: {} });
    expect(parseCard(SIGN)?.id).toBe("sun-star");
    expect(parseCard({ ...SIGN, place: "moon" })).toBeNull();
    expect(parseCard({ ...SIGN, kind: "question", choices: [{ text: { en: "1" } }], answer: 0 })).toBeNull();
  });
});

describe("City Studio page (SC12a)", () => {
  it("lists the sign facts, the languages, and makes a question with a phone preview", async () => {
    serve();
    render(<CityStudioPage />);
    expect(await screen.findByText("The Sun is a star.")).toBeTruthy();
    expect(screen.getByText(/The 1 street-sign facts now live here/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Content languages" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "New card" }));
    fireEvent.click(screen.getByRole("tab", { name: "Question" }));
    fireEvent.change(screen.getByLabelText("Card (English)"), { target: { value: "How many legs has a spider?" } });
    fireEvent.change(screen.getByLabelText("Choice 1"), { target: { value: "6" } });
    fireEvent.change(screen.getByLabelText("Choice 2"), { target: { value: "8" } });
    fireEvent.click(screen.getByLabelText("Choice 2 is the right answer"));
    // Khmer is still needed: Publish waits.
    expect(within(screen.getByRole("tablist", { name: "Languages" })).getByRole("tab", { name: /Khmer\s*needed/ })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement).disabled).toBe(true);

    // The preview plays the card: a wrong tap, then the right one.
    const preview = screen.getByTestId("card-preview");
    fireEvent.click(within(preview).getByRole("button", { name: "6" }));
    expect(within(preview).getByText("Not quite. Try again!")).toBeTruthy();
    fireEvent.click(within(preview).getByRole("button", { name: "8" }));
    expect(within(preview).getByText("Yes, that's right!")).toBeTruthy();

    const writing = screen.getByRole("tablist", { name: "Languages" });
    fireEvent.click(within(writing).getByRole("tab", { name: /Khmer/ }));
    fireEvent.change(screen.getByLabelText("Card (Khmer)"), { target: { value: "សត្វពីងពាងមានជើងប៉ុន្មាន?" } });
    fireEvent.change(screen.getByLabelText("Choice 1"), { target: { value: "6" } });
    fireEvent.change(screen.getByLabelText("Choice 2"), { target: { value: "8" } });
    fireEvent.click(within(screen.getByRole("group", { name: "Who it's for" })).getByRole("button", { name: "Grade 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(request.mock.calls.some(([p]) => p === "/city-cards/studio/new-card/status")).toBe(true));
    const sent = request.mock.calls.find(([p, o]) => p === "/city-cards/studio" && o?.method === "POST")![1].body;
    expect(sent).toMatchObject({ kind: "question", answer: 1, text: { en: "How many legs has a spider?", km: "សត្វពីងពាងមានជើងប៉ុន្មាន?" }, ages: [7, 7] });
    expect(await screen.findByText(/Published\. Children's phones get it/)).toBeTruthy();
  });
});

it("edits a visit and a growth stage in one owner draft and previews without launching a lesson", async () => {
  const { initialProgram } = await import("../program/program");
  const { LearningLog } = await import("../../../lib/learning/learningLog");
  const before = LearningLog.version();
  request.mockImplementation(async (path: string) => {
    if (path === "/city-cards/studio") return { cards:[],canPublish:true };
    if (path === "/city-cards/program/drafts") return { live:initialProgram, drafts:[] };
    if (path === "/city-cards/program/draft") return initialProgram;
    throw new Error(path);
  });
  render(<CityStudioPage />);
  fireEvent.click(await screen.findByRole("button",{ name:"Visits and growth" }));
  fireEvent.change(await screen.findByRole("textbox",{name:"Visit name"}), {target:{value:"Evening stories"}});
  fireEvent.click(screen.getByRole("tab",{name:"Growth stages"}));
  fireEvent.change(await screen.findByDisplayValue("Ripe mangoes"), {target:{value:"Mango harvest"}});
  fireEvent.click(screen.getByRole("button",{name:"Preview"}));
  expect(screen.getByText(/Mango harvest/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Save draft"}));
  await screen.findByText("Draft saved");
  const body = request.mock.calls.find(([path]) => path === "/city-cards/program/draft")![1].body;
  expect(body.visits[0].name.en).toBe("Evening stories");
  expect(body.growth.library.stages[3].en).toBe("Mango harvest");
  expect(body.growth.library.stages[3].km).toBe(initialProgram.growth.library.stages[3].km);
  expect(LearningLog.version()).toBe(before);
});
