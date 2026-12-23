import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { EMPTY_MEMORY, type SuggestContext } from "../../skills/kit/world3d/brain/suggest";
import { companionWordings } from "../../skills/kit/testing/companionWordings";
import { KodaHomePage } from "./KodaHomePage";

/* Koda's brain reads the app's stores; here each test says what the day looks like. */
const day: { ctx: Partial<SuggestContext> } = { ctx: {} };
const markBreak = vi.fn();
vi.mock("../kodaSuggest", async (orig) => {
  const real = await orig<typeof import("../kodaSuggest")>();
  return {
    ...real,
    markBreak: (...args: unknown[]) => markBreak(...args),
    suggestContext: ({ memory }: { memory: SuggestContext["memory"] }): SuggestContext => ({
      nowMs: Date.now(), hour: 16, minutesLeft: null, timeUp: false, opensAt: null, closesAt: null,
      plan: { total: 3, done: 0, fixesLeft: 0 }, studiedSinceBreak: 0, studyHour: null, likes: [],
      ...day.ctx, memory: day.ctx.memory ?? memory,
    }),
  };
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  day.ctx = {};
  markBreak.mockClear();
});

const open = (props: Partial<Parameters<typeof KodaHomePage>[0]> = {}) => {
  const onBack = vi.fn();
  const onShop = vi.fn();
  render(<KodaHomePage learner="mia" onBack={onBack} onShop={onShop} {...props} />);
  return { onBack, onShop };
};

describe("Koda's Home", () => {
  it("thinks where to go first, then goes out of the front door to Koda City", async () => {
    const onOutside = vi.fn();
    open({ onOutside });
    fireEvent.click(screen.getByRole("button", { name: "Go outside" }));
    expect(screen.getByRole("dialog", { name: "Where do you want to go?" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "My Home" })).toBeNull();
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("menuitem", { name: "Shop" }));
    await vi.waitFor(() => expect(onOutside).toHaveBeenCalledWith("shop"));
  });

  it("shows how many buddies are online, lists them on a tap, and shows nothing when none are", () => {
    const friend = (id: string, nickname: string, away = false) =>
      ({ id, nickname, away, generation: id, revision: 0, state: "online" as const });
    const view = { enabled: true, connection: "ready" as const, friends: [friend("a", "Mango"), friend("b", "Kiwi"), friend("c", "Lime", true)] };
    open({ online: view });
    fireEvent.click(screen.getByTestId("room-online"));
    const list = screen.getByRole("region", { name: "Online friends" }).textContent;
    expect(list).toContain("Mango");
    expect(list).toContain("Kiwi");
    expect(list).not.toContain("Lime");
    cleanup();
    open({ online: { ...view, friends: [friend("c", "Lime", true)] } });
    expect(screen.queryByTestId("room-online")).toBeNull();
  });

  it("can just go for a walk, or stay in", async () => {
    const onOutside = vi.fn();
    open({ onOutside });
    fireEvent.click(screen.getByRole("button", { name: "Go outside" }));
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("dialog", { name: "Where do you want to go?" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Go outside" }));
    fireEvent.click(screen.getByRole("button", { name: "Just walk around" }));
    await vi.waitFor(() => expect(onOutside).toHaveBeenCalledWith(undefined));
  });

  it("keeps every thing to do in one menu, named by what the child does, also without 3D", () => {
    open();
    expect(screen.queryByRole("menuitem", { name: "Dress up" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    for (const name of ["Dress up", "My character", "Focus time", "Bedtime", "Toy box"]) expect(screen.getByRole("menuitem", { name })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "My collection" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: /^Move things/ })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Play mat" })).toBeNull();
  });

  it("shows two other places, then a chip for the rest", () => {
    const places = ["Discovery", "Collections", "Friends", "Leaderboard"].map((label) => ({ id: label.toLowerCase(), label }));
    const onPlace = vi.fn();
    open({ appPlaces: places, onPlace });
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    expect(screen.getByRole("menuitem", { name: "Collections" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Friends" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show 2 more" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Leaderboard" }));
    expect(onPlace).toHaveBeenCalledWith("leaderboard");
  });

  it("My things lists everything the child has, and a tap starts moving that piece", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^My things/ }));
    expect(screen.getByRole("heading", { name: "My things" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bed, in your room" }));
    expect(screen.queryByRole("heading", { name: "My things" })).toBeNull();
    expect(screen.getByText(/^Moving: Bed\./)).toBeTruthy();
  });

  it("says it is getting late at night, by the phone's clock and the admin's hours (SC10-07)", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2027, 0, 10, 21, 0) });
    try {
      open();
      expect(screen.getByText("It's getting late. Time to rest soon.")).toBeTruthy();
      cleanup();
      vi.setSystemTime(new Date(2027, 0, 10, 12, 0));
      open();
      expect(screen.queryByText("It's getting late. Time to rest soon.")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens a spot's panel, closes it, then Back leaves the home", () => {
    const { onBack } = open();
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Dress up" }));
    expect(screen.getByRole("heading", { name: "Dress Koda" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("heading", { name: "Dress Koda" })).toBeNull();
    expect(onBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalled();
  });

  it("has Today's plan in the room's menu; before Home makes it, it points there", () => {
    const onPlanStep = vi.fn();
    const onOpenPlan = vi.fn();
    open({ onPlanStep, onOpenPlan });
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Today's plan/ }));
    expect(screen.getByRole("heading", { name: "Today's plan" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open Home" }));
    expect(onOpenPlan).toHaveBeenCalled();
  });

  it("leaves Today's plan out of the menu when the page cannot start it", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "My room" }));
    expect(screen.queryByRole("menuitem", { name: /^Today's plan/ })).toBeNull();
  });

  it("returns to the play mat after dressing Koda from the companion launcher", () => {
    open({ startSpot: "play" });
    fireEvent.click(screen.getByRole("button", { name: "Dress up" }));
    expect(screen.getByRole("dialog", { name: "Try on outfits" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "My Items" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Try on outfits" })).toBeNull();
    expect(screen.getByText("Koda's dance")).toBeTruthy();
  });

  it("can open straight on a spot, and the wardrobe can send the child to the Market", () => {
    const { onShop } = open({ startSpot: "wardrobe" });
    fireEvent.click(screen.getByRole("button", { name: "Go to the Market" }));
    expect(onShop).toHaveBeenCalled();
  });

  it("as the child's Home: no Back, and Plain view goes to the usual Home", () => {
    const onPlainView = vi.fn();
    render(<KodaHomePage learner="mia" onShop={vi.fn()} onPlainView={onPlainView} />);
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Plain view" }));
    expect(onPlainView).toHaveBeenCalled();
  });

  it("on a slow phone, suggests the plain view once and keeps the room", () => {
    Object.defineProperty(navigator, "deviceMemory", { value: 1, configurable: true });
    try {
      const onPlainView = vi.fn();
      const first = render(<KodaHomePage learner="mia" onShop={vi.fn()} onPlainView={onPlainView} />);
      expect(screen.getByRole("dialog").textContent).toContain("a little slow");
      fireEvent.click(screen.getByRole("button", { name: "Stay here" }));
      expect(onPlainView).not.toHaveBeenCalled();
      first.unmount();
      render(<KodaHomePage learner="mia" onShop={vi.fn()} onPlainView={onPlainView} />);
      expect(screen.queryByText(/a little slow/)).toBeNull();
    } finally {
      Object.defineProperty(navigator, "deviceMemory", { value: undefined, configurable: true });
    }
  });

  it("never asks on a visit (no plain view to offer)", () => {
    Object.defineProperty(navigator, "deviceMemory", { value: 1, configurable: true });
    try {
      open();
      expect(screen.queryByText(/a little slow/)).toBeNull();
    } finally {
      Object.defineProperty(navigator, "deviceMemory", { value: undefined, configurable: true });
    }
  });

  describe("Koda's suggestions", () => {
    const arrive = (props: Partial<Parameters<typeof KodaHomePage>[0]> = {}) => {
      vi.useFakeTimers();
      open({ onPlanStep: vi.fn(), onOutside: vi.fn(), ...props });
      act(() => void vi.advanceTimersByTime(1600));
    };
    afterEach(() => vi.useRealTimers());
    const bubble = () => screen.queryByRole("dialog");

    it("recalls yesterday’s Counting lesson using its current title", () => {
      day.ctx = { day: "2026-12-16", encouragement: { kind: "yesterday", band: "early", ref: "counting/count-in-a-row" } };
      arrive({ lessonTitle: ref => ref === "counting/count-in-a-row" ? "Count the Row" : undefined });
      expect(companionWordings("early", "yesterday", { title: "Count the Row" }).some(line => bubble()?.textContent?.includes(line))).toBe(true);
    });

    it("acknowledges effort once, without opening another activity or repeating on return", () => {
      day.ctx = { day: "2026-12-16", encouragement: { kind: "improved", band: "early" } };
      arrive();
      expect(companionWordings("early", "improved").some(line => bubble()?.textContent?.includes(line))).toBe(true);
      fireEvent.click(screen.getByRole("button", { name: "Thanks, Koda!" }));
      act(() => void vi.advanceTimersByTime(400));
      expect(bubble()).toBeNull();
      const saved = JSON.parse(sessionStorage.getItem("koda.suggest.memory.mia")!);
      expect(saved.encouraged).toEqual({ day: day.ctx.day, kinds: ["improved"] });
      expect(saved.shown).toBe(1);
      arrive();
      expect(bubble()?.textContent).toContain("study time");
    });

    it("brings up mistakes waiting soon after the child arrives, and opens Today's plan", () => {
      day.ctx = { plan: { total: 3, done: 0, fixesLeft: 2 } };
      arrive();
      expect(bubble()?.textContent).toContain("2 mistakes are waiting for us");
      fireEvent.click(screen.getByRole("button", { name: "Let's go!" }));
      expect(screen.getByRole("heading", { name: "Today's plan" })).toBeTruthy();
    });

    it("says why: what the mistakes are about and when", () => {
      day.ctx = { plan: { total: 3, done: 0, fixesLeft: 1, fixAbout: "Math", fixWhen: "yesterday" } };
      arrive();
      expect(bubble()?.textContent).toContain("Let's fix your Math mistakes from yesterday");
    });

    it("cheers when the parent's goal is one thing away", () => {
      day.ctx = { plan: { total: 4, done: 2, fixesLeft: 0, minutesLeft: 8 }, goal: { id: "plan", left: 1, coins: 20 } };
      arrive();
      expect(bubble()?.textContent).toContain("Just 1 more thing and you reach your goal: 20 coins!");
    });

    it("tells how much is left at study time", () => {
      day.ctx = { plan: { total: 4, done: 1, fixesLeft: 0, minutesLeft: 12 } };
      arrive();
      expect(bubble()?.textContent).toContain("3 things left on today's plan, about 12 minutes");
    });

    it("never offers study when time is up: it says when Koda opens and offers bed", () => {
      day.ctx = { timeUp: true, opensAt: 16, plan: { total: 3, done: 0, fixesLeft: 2 } };
      arrive();
      expect(bubble()?.textContent).toContain("See you at");
      fireEvent.click(screen.getByRole("button", { name: "Let's go!" }));
      expect(screen.queryByRole("heading", { name: "Today's plan" })).toBeNull();
      expect(markBreak).toHaveBeenCalled();
    });

    it("goes away on Not now, and remembers it so the brain keeps quiet about it", () => {
      arrive();
      expect(bubble()?.textContent).toContain("study time");
      fireEvent.click(screen.getByRole("button", { name: "Not now" }));
      act(() => void vi.advanceTimersByTime(400));
      expect(bubble()).toBeNull();
      expect(JSON.parse(sessionStorage.getItem("koda.suggest.memory.mia")!).declined.studyTime).toBeTypeOf("number");
    });

    it("counts a rest on the play mat as a break", () => {
      day.ctx = { studiedSinceBreak: 20 };
      arrive();
      expect(bubble()?.textContent).toContain("You've studied 20 minutes");
      expect(bubble()?.textContent).toContain("rest a little");
      fireEvent.click(screen.getByRole("button", { name: "Let's go!" }));
      expect(markBreak).toHaveBeenCalled();
    });

    it("takes a child who likes animals to the Library", async () => {
      const onOutside = vi.fn();
      day.ctx = { plan: { total: 3, done: 3, fixesLeft: 0 }, likes: ["animals"] };
      arrive({ onOutside });
      expect(bubble()?.textContent).toContain("You like Animals");
      fireEvent.click(screen.getByRole("button", { name: "Let's go!" }));
      vi.useRealTimers();
      await vi.waitFor(() => expect(onOutside).toHaveBeenCalledWith("library"));
    });

    it("stays quiet once enough has been said this visit", () => {
      day.ctx = { memory: { ...EMPTY_MEMORY, shown: 4 } };
      arrive();
      expect(bubble()).toBeNull();
    });
  });
});
