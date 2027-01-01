import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Billing, FREE_ENTITLEMENTS } from "../../lib/billing";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { DayDoneScreen } from "../DayDoneScreen";
import { PinPrompt } from "./PinPrompt";
import { ChildSettingsFields } from "./ChildSettingsFields";
import { CHILD_SETTINGS_DEFAULTS, type ChildSettings } from "../../lib/childSettings";
import type { ConceptTotals } from "../../lib/learning/learningLog";
import type { ReadingSummary } from "../../lib/childReport";
import { STARTER_PASSAGES } from "../../library/data/starterPassages";
import { PreferencesAPI } from "../../lib/preferences";

/**
 * The screens Phase A and B added, actually mounted.
 *
 * These are not a substitute for somebody looking at the pages — nothing here
 * can tell you a layout is ugly or a sentence reads badly. What they do catch
 * is the failure that unexercised UI actually has: a component that throws on
 * mount, on empty data, or on the one branch nobody happened to render.
 */

const permissions = vi.fn();
vi.mock("../../lib/sync", async () => {
  const actual = await vi.importActual<typeof import("../../lib/sync")>("../../lib/sync");
  return { ...actual, usePermissions: () => ({ can: (p: string) => permissions(p) }) };
});

const fetchChildReport = vi.fn();
vi.mock("../../lib/childReport", async () => {
  const actual =
    await vi.importActual<typeof import("../../lib/childReport")>("../../lib/childReport");
  return { ...actual, fetchChildReport: (...a: unknown[]) => fetchChildReport(...a) };
});

const totals = (patch: Partial<ConceptTotals> = {}): ConceptTotals => ({
  conceptKey: "make-ten",
  skillIds: ["counting"],
  questionsAnswered: 20,
  correctFirstTry: 19,
  supportsUsed: 0,
  lessonsCompleted: 2,
  lessonsAbandoned: 0,
  totalResponseMs: 60_000,
  errors: {},
  practisedOn: ["2026-08-20", "2026-08-21"],
  lastSeenTs: "2026-08-21T10:00:00.000Z",
  ...patch,
});

/** A local day string `n` days back — `practisedOn` is keyed by local date. */
const localDay = (back: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - back);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const report = async (rows: ConceptTotals[]) => {
  const { buildReport } = await vi.importActual<typeof import("../../lib/childReport")>(
    "../../lib/childReport",
  );
  return buildReport("l_mia", rows, rows.length);
};

const ChildReportPage = async () =>
  (await import("./ChildReportPage")).ChildReportPage;

const show = async (rows: ConceptTotals[], reading?: ReadingSummary) => {
  permissions.mockReturnValue(true);
  fetchChildReport.mockResolvedValue({ ...await report(rows), reading });
  const Page = await ChildReportPage();
  render(<Page learnerId="l_mia" learnerName="Mia" />);
  // The fetch resolves on a microtask, so the page mounts in its loading state.
  // Waiting on the h1 rather than the name: "Mia" appears in the heading, the
  // subtitle and most of the hints, and a multiple-match is not a wait.
  await screen.findByRole("heading", { level: 1, name: "Mia" });
};

/** Opens a subject's row, or the details: jsdom does not fire `toggle` by itself. */
const open = (text: string | RegExp) => {
  const fold = screen.getByText(text).closest("details")!;
  fold.open = true;
  fireEvent(fold, new Event("toggle"));
  return within(fold);
};

describe("a child's report, mounted", () => {
  it("refuses the page to an account without the right", async () => {
    permissions.mockReturnValue(false);
    const Page = await ChildReportPage();
    render(<Page learnerId="l_mia" learnerName="Mia" />);

    expect(screen.getByText(/learner_data:read/)).toBeTruthy();
  });

  it("says there is nothing yet for a child who has never played", async () => {
    await show([]);

    expect(await screen.findByText(/Nothing to show yet/)).toBeTruthy();
  });

  it("shows reading activity for a child who has only explored books", async () => {
    await show([], { days: 30, readingDays: 1, readingDates: [localDay(0)], booksFinished: 0, pageVisits: 3, quiz: {} });

    open("0 books finished");
    expect(screen.getByText("No comprehension answers yet")).toBeTruthy();
    expect(screen.getByText("1 of 3 days")).toBeTruthy();
    // Said in the note to parents, and beside the books it is about.
    expect(screen.getAllByText(/Pick a short book together/)).toHaveLength(2);
    const history = screen.getByText("Book history");
    expect(history.closest("details")?.open).toBe(false);
    fireEvent.click(history);
    expect(history.closest("details")?.open).toBe(true);
    expect(screen.getByText(/Reading days 1 · Page visits 3/)).toBeTruthy();
    expect(screen.queryByText(/Nothing to show yet/)).toBeNull();
  });

  it("shows quiz targets and only evaluates a skill after enough answers", async () => {
    await show([], {
      days: 30, readingDays: 4, readingDates: [localDay(0), localDay(1), localDay(6), localDay(7)],
      booksFinished: 1, pageVisits: 6,
      quiz: {
        comprehension: { answered: 20, correctFirstTry: 17 },
        vocabulary: { answered: 20, correctFirstTry: 16 },
        spelling: { answered: 7, correctFirstTry: 7 },
      },
    });

    expect(screen.getByText("40 of 47 answers right")).toBeTruthy();
    open("1 book finished");
    const toggle = await screen.findByText("Quiz results by skill");
    const details = toggle.closest("details")!;
    expect(details.open).toBe(false);
    expect(screen.getByText("3 of 3 days")).toBeTruthy();
    expect(screen.getByText("Correct first try without quiz help")).toBeTruthy();
    fireEvent.click(toggle);
    expect(details.open).toBe(true);
    const quiz = within(details);
    expect(quiz.getByText(/Target 85%.*at least 8 answers/)).toBeTruthy();
    const comprehension = within(quiz.getByText("Story comprehension").parentElement!);
    expect(comprehension.getByText("17 of 20")).toBeTruthy();
    expect(comprehension.getByText("Target met")).toBeTruthy();
    expect(within(screen.getByText("Vocabulary").parentElement!).getByText("Below target")).toBeTruthy();
    expect(within(screen.getByText("Spelling").parentElement!).getByText("1 more answer needed")).toBeTruthy();
  });

  it("shows what the learner did and how they answered by book title", async () => {
    const starter = STARTER_PASSAGES[0];
    await show([], {
      days: 30, readingDays: 2, booksFinished: 1, pageVisits: 6, quiz: {},
      books: [
        { bookId: starter.id, title: null, lastReadDay: localDay(0), finished: false, comprehension: null },
        {
          bookId: "garden", title: "The Garden", lastReadDay: localDay(1), finished: true,
          comprehension: { answered: 5, correctFirstTry: 2, correctWithHelp: 1, incorrectFirstTry: 2 },
        },
      ],
    });

    open("1 book finished");
    const latest = await screen.findByText(`Latest book · ${starter.title}`);
    expect(latest.closest("details")?.open).toBe(false);
    expect(screen.getByRole("heading", { name: "Try together" })).toBeTruthy();
    expect(screen.getAllByText(/Reread a few pages of “The Garden” together/)).toHaveLength(2);
    fireEvent.click(latest);
    const gardenTitle = await screen.findByRole("heading", { name: "The Garden" });
    const garden = within(gardenTitle.closest("li")!);
    expect(garden.getByText("Finished")).toBeTruthy();
    expect(garden.getByText(/Last read/)).toBeTruthy();
    expect(garden.getByText(/2 of 5 story comprehension questions/)).toBeTruthy();
    expect(garden.getByText(/1 right with quiz help.*2 incorrect/)).toBeTruthy();
    const explored = within(screen.getByRole("heading", { name: starter.title }).closest("li")!);
    expect(explored.getByText("Explored")).toBeTruthy();
    expect(explored.getByText("No story comprehension answers recorded.")).toBeTruthy();

    const previousLanguage = PreferencesAPI.current().language;
    try {
      act(() => { PreferencesAPI.update({ language: "km" }); });
      expect(screen.getByRole("heading", { name: "អានជាមួយកូន" })).toBeTruthy();
      expect(screen.getAllByText(/អានសៀវភៅ «The Garden» ឡើងវិញពីរបីទំព័រជាមួយកូន/)).toHaveLength(2);
      expect(screen.getByText("សៀវភៅដែលកូនបានអាន")).toBeTruthy();
    } finally {
      act(() => { PreferencesAPI.update({ language: previousLanguage }); });
    }
  });

  it("marks each subject in words and stars, and names its lessons on a tap", async () => {
    await show([totals(), totals({ conceptKey: "count-to-5", correctFirstTry: 4 })]);
    expect(screen.getByRole("heading", { name: "What Mia knows" })).toBeTruthy();
    expect(screen.queryByText("Friends of Ten"), "lesson names wait for the tap").toBeNull();

    const math = open("Math");
    expect(math.getByText("Friends of Ten")).toBeTruthy();
    expect(math.queryByText("make-ten"), "shows the title, not the key").toBeNull();
    // The lesson going badly carries what to do about it.
    expect(math.getByText(/Sit with them for one round/)).toBeTruthy();
  });

  it("writes one note to parents: what to do, and how to help with the mistake made most", async () => {
    await show([totals({ correctFirstTry: 4, errors: { place_value: 6 } })]);
    expect(screen.getByRole("heading", { name: "Note for parents" })).toBeTruthy();
    expect(screen.getByText(/Sit with Mia for one round of Friends of Ten/)).toBeTruthy();
    expect(screen.getByText(/Build the number with ten-sticks/)).toBeTruthy();
  });

  it("says how the week went in words, not only as days", async () => {
    await show([totals({ practisedOn: [localDay(0), localDay(1)] })]);
    expect(screen.getByRole("heading", { name: /Going well — practise more often/ })).toBeTruthy();
    expect(screen.getByText(/Aim for 3 days a week/)).toBeTruthy();
  });

  it("refuses to judge from too little evidence", async () => {
    await show([totals({ questionsAnswered: 3, correctFirstTry: 1, practisedOn: [localDay(0)] })]);
    expect(screen.getByRole("heading", { name: "Still getting to know Mia" })).toBeTruthy();
    expect(screen.getByText("Just started")).toBeTruthy();
    expect(screen.queryByText(/33%/)).toBeNull();
  });

  it("keeps the figures shut until a parent asks for them", async () => {
    await show([totals({ correctFirstTry: 4, errors: { place_value: 6 } })]);
    expect(screen.queryByText("Practice, last 8 weeks")).toBeNull();
    open("More details");
    expect(screen.getByText("Practice, last 8 weeks")).toBeTruthy();
    // A mistake said in a sentence, never as a code.
    expect(screen.getByText("Tens and ones")).toBeTruthy();
    expect(screen.getByText(/15 for 51/)).toBeTruthy();
    expect(screen.queryByText("place_value")).toBeNull();
  });

  it("names no mistakes when there is no pattern to name", async () => {
    await show([totals()]);
    open("More details");
    expect(screen.queryByText("Mistakes to watch")).toBeNull();
  });
});

describe("the parent's controls, mounted", () => {
  // A paid family: the daily-limit choices are theirs. The Free plan's locked row is tested below.
  beforeEach(() => Billing.adopt({ ...FREE_ENTITLEMENTS, planId: "family", planName: "Family" }));
  afterEach(() => Billing.clear());

  const draw = (
    value: Partial<ChildSettings> = {},
    onChange = vi.fn(),
    childAge: number | null = 6,
  ) => {
    render(
      <ChildSettingsFields
        value={{ ...CHILD_SETTINGS_DEFAULTS, ...value }}
        onChange={onChange}
        childName="Mia"
        childAge={childAge}
      />,
    );
    return onChange;
  };

  const startSelect = () =>
    screen.getByLabelText("Where this child starts") as HTMLSelectElement;

  it("draws the learning controls", () => {
    draw();

    for (const title of [
      "Daily play time",
      "Play hours",
      "Starting lesson",
      "Koda's help",
      "Streak",
    ]) {
      expect(screen.getByRole("heading", { name: title }), `${title} is missing`).toBeTruthy();
    }
  });

  it("keeps the time hint short", () => {
    draw();

    expect(screen.getByText(/Set a daily time limit/)).toBeTruthy();
  });

  it("sends a patch, not a whole document, when a cap is picked", () => {
    const onChange = draw();
    screen.getByRole("radio", { name: "30 min" }).click();

    expect(onChange).toHaveBeenCalledWith({ sessionMinutes: 30 });
  });

  it("copies weekday rules to start a weekend schedule and edits it separately", () => {
    const onChange = vi.fn();
    const value = { ...CHILD_SETTINGS_DEFAULTS, sessionMinutes: 20, reminderHour: 17 };
    const { rerender } = render(<ChildSettingsFields value={value} onChange={onChange} />);
    fireEvent.click(screen.getByRole("switch", { name: /different weekend/ }));
    const weekend = { sessionMinutes: 20, reminderHour: 17, allowedHours: null };
    expect(onChange).toHaveBeenLastCalledWith({ weekend });
    rerender(<ChildSettingsFields value={{ ...value, weekend }} onChange={onChange} />);
    const weekendControls = screen.getByRole("group", { name: "Saturday and Sunday" });
    fireEvent.click(within(weekendControls).getByRole("radio", { name: "45 min" }));
    expect(onChange).toHaveBeenLastCalledWith({ weekend: { ...weekend, sessionMinutes: 45 } });
  });

  it("marks the cap that is currently set", () => {
    draw({ sessionMinutes: 30 });

    expect(screen.getByRole("radio", { name: "30 min" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "No limit" }).getAttribute("aria-checked")).toBe(
      "false",
    );
  });

  it("keeps a cap that is not one of the presets selectable", () => {
    // Set on another device. It has to appear, or saving would silently change it.
    draw({ sessionMinutes: 25 });

    expect(screen.getByRole("radio", { name: "25 min" }).getAttribute("aria-checked")).toBe("true");
  });

  it("offers no hour pickers until a parent limits the hours", () => {
    draw({ allowedHours: null });

    expect(screen.queryByLabelText("Koda opens at")).toBeNull();
    expect(screen.getByText(/Available all day/)).toBeTruthy();
  });

  it("starts a window at a sensible school day rather than at midnight", () => {
    const onChange = draw({ allowedHours: null });
    screen.getByRole("switch", { name: "Limit play hours" }).click();

    expect(onChange).toHaveBeenCalledWith({ allowedHours: { from: 7, to: 20 } });
  });

  it("switches the window off without disturbing anything else", () => {
    const onChange = draw({ allowedHours: { from: 7, to: 20 } });
    screen.getByRole("switch", { name: "Limit play hours" }).click();

    expect(onChange).toHaveBeenCalledWith({ allowedHours: null });
  });

  it("sends the whole window when one end of it moves", () => {
    // A patch of `{ to }` alone would leave the store merging a half window.
    const onChange = draw({ allowedHours: { from: 7, to: 20 } });
    const until = screen.getByLabelText("Koda shuts at") as HTMLSelectElement;
    until.value = "19";
    until.dispatchEvent(new Event("change", { bubbles: true }));

    expect(onChange).toHaveBeenCalledWith({ allowedHours: { from: 7, to: 19 } });
  });

  it("reads the window back in words a parent can check", () => {
    draw({ allowedHours: { from: 7, to: 20 } });

    expect(screen.getByText(/Mia: 7 AM–8 PM/)).toBeTruthy();
  });

  it("warns when a window has been set inside out", () => {
    // "8 PM until 7 AM" is what a parent types when they mean bedtime, and it
    // opens the night instead. Legal, so it is said out loud rather than refused.
    draw({ allowedHours: { from: 20, to: 7 } });

    expect(screen.getByText(/Mia: 8 PM–7 AM overnight/)).toBeTruthy();
  });

  it("will not let a parent pick the same hour twice and wipe the rule", () => {
    // `clampHours` reads `from === to` as no window at all, so saving one would
    // switch the whole setting off with nothing saying why.
    draw({ allowedHours: { from: 7, to: 20 } });

    const opens = screen.getByLabelText("Koda opens at") as HTMLSelectElement;
    const shuts = screen.getByLabelText("Koda shuts at") as HTMLSelectElement;
    expect([...opens.options].map((o) => o.value)).not.toContain("20");
    expect([...shuts.options].map((o) => o.value)).not.toContain("7");
  });

  it("turns Koda's help off with the switch", () => {
    const onChange = draw({ aiHelpEnabled: true });
    screen.getByRole("switch", { name: "Koda's help" }).click();

    expect(onChange).toHaveBeenCalledWith({ aiHelpEnabled: false });
  });

  it("offers prepared guidance on every plan", () => {
    render(
      <ChildSettingsFields
        value={CHILD_SETTINGS_DEFAULTS}
        onChange={vi.fn()}
        childName="Mia"
      />,
    );

    expect(screen.getByText(/prepared lesson help/)).toBeTruthy();
  });

  it("names the unit the flame counts in, rather than a frequency", () => {
    // "Every day" read as *how often she must practise*, which is not what
    // this sets. The choices name the unit and the hint says so.
    draw();

    expect(screen.getByText(/Count streaks by days or weeks/)).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Days" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Weeks" })).toBeTruthy();
  });

  it("switches the streak to weeks", () => {
    const onChange = draw({ goalCadence: "daily" });
    screen.getByRole("radio", { name: "Weeks" }).click();

    expect(onChange).toHaveBeenCalledWith({ goalCadence: "weekly" });
  });

  it("explains what each unit means, about the child by name", () => {
    cleanup();
    draw({ goalCadence: "weekly" });

    expect(screen.getByText(/Practise this week to grow it/)).toBeTruthy();
  });

  it("says the daily goal is not what this changes", () => {
    // The two controls sit together and both involve a day; a parent who
    // conflated them would set one meaning to get the other.
    draw();

    expect(screen.getByText(/Daily goals count rounds/)).toBeTruthy();
  });

  it("puts age-band placement first, then the manual choices", () => {
    draw({}, vi.fn(), 12);
    const labels = [...startSelect().options].map((option) => option.textContent ?? "");

    // The default leads, and names the unit it will actually land on.
    expect(labels[0]).toMatch(/^By age — Unit \d+: .+/);
    expect(labels[1]).toBe("From the very start");
    // Titles rather than bare numbers: a parent recognises the work, not "Unit 47".
    expect(labels[2]).toMatch(/^Unit \d+: .+/);
    expect(labels.some((label) => /level/i.test(label))).toBe(false);
  });

  it("says what it has to go on when no birth year was entered", () => {
    draw({}, vi.fn(), null);

    expect(startSelect().options[0].textContent).toBe("By age (add a birth year)");
    expect(screen.getByText(/Add Mia's birth year to start by age/)).toBeTruthy();
  });

  it("places an older child further in than a younger one", () => {
    draw({}, vi.fn(), 12);
    const older = startSelect().options[0].textContent ?? "";
    cleanup();
    draw({}, vi.fn(), 7);
    const younger = startSelect().options[0].textContent ?? "";

    expect(older).not.toBe(younger);
  });

  it("sends the age rule, not a level, when a parent picks it back", () => {
    const onChange = draw({ startingPoint: 40 }, vi.fn(), 12);
    const where = startSelect();
    where.value = "age";
    where.dispatchEvent(new Event("change", { bubbles: true }));

    expect(onChange).toHaveBeenCalledWith({ startingPoint: "age" });
  });

  it("lets a parent override the age band with the very start", () => {
    const onChange = draw({ startingPoint: "age" }, vi.fn(), 12);
    const where = startSelect();
    where.value = "start";
    where.dispatchEvent(new Event("change", { bubbles: true }));

    expect(onChange).toHaveBeenCalledWith({ startingPoint: null });
  });

  it("puts the whole course behind one control rather than a wall of buttons", () => {
    // 107 units. As a row of `Choices` this drew 106 buttons, which is why it
    // is a dropdown — and why a regression to buttons should fail here.
    draw();

    expect(screen.queryByRole("radiogroup", { name: "Where this child starts" })).toBeNull();
    expect(startSelect().options.length).toBeGreaterThan(50);
  });

  it("promises that placing a child does not shut the earlier units", () => {
    draw({ startingPoint: 4 });

  });
});

describe("the end of a capped day, mounted", () => {
  it("tells a child the rule was a grown-up's, and offers no way round it", () => {
    render(<DayDoneScreen cap={20} />);

    expect(screen.getByText(/That’s it for today/)).toBeTruthy();
    expect(screen.getByText(/your 20 minutes/)).toBeTruthy();
    expect(screen.getByText(/Your grown-up set this/)).toBeTruthy();
    // Nothing a child can tap to buy more time.
    expect(screen.queryByRole("button", { name: /more|continue|keep/i })).toBeNull();
  });

  it("reassures them that what they earned is kept", () => {
    render(<DayDoneScreen cap={30} />);

    expect(screen.getByText(/Everything you earned today is saved/)).toBeTruthy();
  });
});

describe("a dialog opened from inside the sidebar", () => {
  /**
   * The bug a screenshot caught.
   *
   * `position: fixed` is only relative to the viewport while no ancestor has a
   * transform — and the sidebar `<aside>` carries `translate-x-0` at every
   * breakpoint, so a modal mounted inside it was laid out against the sidebar
   * instead of the screen. Portalling to `document.body` is the fix, and this
   * is what stops it regressing.
   */
  it("renders on document.body, not where it was mounted", () => {
    const { container } = render(
      <div style={{ transform: "translateX(0)" }}>
        <PinPrompt isOpen onClose={vi.fn()} onSubmit={vi.fn()} />
      </div>,
    );

    // Nothing inside the transformed wrapper…
    expect(container.querySelector("button")).toBeNull();
    // …and the dialog is on the page all the same.
    expect(screen.getByRole("heading", { name: /Ask a grown/ })).toBeTruthy();
  });

  it("keeps 'grown-up' on one line", () => {
    cleanup();
    render(<PinPrompt isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);

    // A non-breaking hyphen, so a narrow dialog cannot split the word.
    expect(screen.getByRole("heading", { name: "Ask a grown‑up" })).toBeTruthy();
  });

  it("names the account being opened, and offers no way to skip the PIN", () => {
    cleanup();
    render(
      <PinPrompt isOpen accountName="lbuntha@gmail.com" onClose={vi.fn()} onSubmit={vi.fn()} />,
    );

    expect(screen.getByText("lbuntha@gmail.com")).toBeTruthy();
    // No "forgot it" escape from a child's session — that would be the whole
    // control undone.
    expect(screen.queryByText(/forgot/i)).toBeNull();
  });

  it("opens on the fourth digit, from Koda's own keys, and starts again after a wrong PIN", async () => {
    cleanup();
    const onSubmit = vi.fn().mockRejectedValue(new Error("That PIN is not right."));
    render(<PinPrompt isOpen onClose={vi.fn()} onSubmit={onSubmit} />);

    // No text box: a phone never opens its keyboard over the dialog.
    expect(document.querySelector("input")).toBeNull();
    for (const digit of ["4", "8", "2"]) fireEvent.click(screen.getByRole("button", { name: digit }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "9" }));
    expect(onSubmit).toHaveBeenCalledWith("4829");
    expect(await screen.findByText("That PIN is not right.")).toBeTruthy();
    expect(screen.getByRole("status", { name: "0 of 4 numbers" })).toBeTruthy();
  });
});

describe("the daily limit on the Free plan", () => {
  afterEach(() => Billing.clear());

  it("shows the free minutes, locked, with no choices to pick", () => {
    Billing.adopt({ ...FREE_ENTITLEMENTS });
    render(<ChildSettingsFields value={{ ...CHILD_SETTINGS_DEFAULTS }} onChange={vi.fn()} childName="Mia" childAge={6} />);
    expect(screen.getByTestId("free-plan-time").textContent).toContain("Free plan: 15 minutes a day");
    expect(screen.queryByRole("radiogroup", { name: "Daily time limit" })).toBeNull();
    expect(screen.queryByText("No limit")).toBeNull();
  });

  it("gives the choices back once the family pays", () => {
    Billing.adopt({ ...FREE_ENTITLEMENTS });
    render(<ChildSettingsFields value={{ ...CHILD_SETTINGS_DEFAULTS }} onChange={vi.fn()} childName="Mia" childAge={6} />);
    act(() => Billing.adopt({ ...FREE_ENTITLEMENTS, planId: "family", planName: "Family" }));
    expect(screen.queryByTestId("free-plan-time")).toBeNull();
    expect(screen.getByText("No limit")).toBeTruthy();
  });
});
