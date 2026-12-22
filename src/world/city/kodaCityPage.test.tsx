import * as residents from "./residents";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../../lib/preferences";
import { CITY_ACTIVITIES } from "./activities";
import { KodaCityPage } from "./KodaCityPage";
import { resetCityCards } from "./cityCardsStore";
import { CoinLedger } from "../../lib/coinLedger";
import { XpLedger } from "../../lib/xpLedger";

const webgl = vi.hoisted(() => ({ on: false }));
/* SC10-03: the child's sign-up country, laid over the real session hook. */
const who = vi.hoisted(() => ({ country: undefined as string | undefined }));
vi.mock("../../lib/sync", async (load) => {
  const actual = await load<typeof import("../../lib/sync")>();
  return {
    ...actual,
    useSession: () => {
      const session = actual.useSession();
      return who.country ? ({ ...(session ?? {}), country: who.country } as typeof session) : session;
    },
  };
});
vi.mock("../../skills/kit/world3d/supportsWebGL", () => ({ supportsWebGL: () => webgl.on }));

beforeEach(() => {
  localStorage.clear();
  resetCityCards();
  PreferencesAPI.update({ language: "en" });
  webgl.on = false;
  /* SC10: the City follows the clock (fun places close at night), so every test starts at noon on an ordinary day. */
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2027, 0, 10, 12, 0) });
});
afterEach(() => {
  vi.useRealTimers();
});

const open = () => {
  const onBack = vi.fn();
  const onOpen = vi.fn();
  render(<KodaCityPage onBack={onBack} onOpen={onOpen} />);
  return { onBack, onOpen };
};
/** Open the Places menu and pick a place. */
const pick = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name: "Places" }));
  fireEvent.click(screen.getByRole("menuitem", { name: new RegExp(`^${name.replace(/[&]/g, "\\$&")}`) }));
};

describe("Koda City", () => {
  it("does not build a resident population in the plain view", () => {
    const schedules = vi.spyOn(residents, "residentSchedules");
    try {
      open();
      expect(screen.getByRole("button", { name: "Places" })).toBeTruthy();
      expect(schedules).not.toHaveBeenCalled();
    } finally {
      schedules.mockRestore();
    }
  });

  it("keeps the places behind one button, and lists every place there, also without 3D", () => {
    open();
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Places" }));
    for (const name of ["My Home", "Koda School", "Shop", "Library", "Friends", "City Hall", "AI & Robotics"]) expect(screen.getByRole("menuitem", { name: new RegExp(`^${name}`) })).toBeTruthy();
  });

  it("stops at a place and lets the child decide to go in", async () => {
    const { onOpen } = open();
    pick("Shop");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    fireEvent.click(await screen.findByRole("button", { name: "Go in" }));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith({ kind: "shop" }, "shop"));
    pick("Koda School");
    fireEvent.click(await screen.findByRole("button", { name: "Go in" }));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith({ kind: "learn" }, "school"));
  });

  it("shares a Library trip and a redirect to a closed building without entering it", async () => {
    const publish = vi.fn();
    render(<KodaCityPage onBack={vi.fn()} onOpen={vi.fn()} online={{
      enabled: true, connection: "ready", friends: [], publish,
      alreadyOffered: () => false, dismiss: vi.fn(),
    }} />);
    pick("Library");
    fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Go in" })).toBeNull());
    pick("AI & Robotics");
    expect(publish.mock.calls.map(([action]) => action)).toEqual([
      { state: "idle" }, { state: "walking", place: "library" }, { state: "arrived", place: "library" },
      { state: "idle" }, { state: "walking", place: "ai" }, { state: "arrived", place: "ai" },
    ]);
  });

  it("says a place is opening soon instead of leaving the city", async () => {
    const { onOpen } = open();
    pick("AI & Robotics");
    expect(await screen.findByRole("heading", { name: "AI & Robotics opens soon!" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Go in" })).toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("does not go in until the child says so", async () => {
    const { onOpen } = open();
    pick("Library");
    await screen.findByRole("button", { name: "Go in" });
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Go in" })).toBeNull());
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("shows the place the child chose at home, ready to go in", async () => {
    render(<KodaCityPage to="library" onBack={vi.fn()} onOpen={vi.fn()} />);
    expect(await screen.findByRole("heading", { name: "Go into Library?" })).toBeTruthy();
  });

  it("shows one optional City Studio card at the door, in the child's language only (SC12a)", async () => {
    PreferencesAPI.update({ language: "km" });
    localStorage.setItem("koda_city_cards_v1", JSON.stringify([{
      id: "library-free", kind: "question", place: "library", topics: [], ages: null,
      text: { en: "Does a library lend books for free?", km: "តើបណ្ណាល័យឱ្យខ្ចីសៀវភៅដោយមិនគិតថ្លៃទេ?" },
      choices: [{ text: { en: "Yes", km: "បាទ/ចាស" } }, { text: { en: "No", km: "ទេ" } }], answer: 0, after: {}, picture: "",
    }]));
    resetCityCards();
    render(<KodaCityPage to="library" onBack={vi.fn()} onOpen={vi.fn()} />);
    expect(await screen.findByText("តើបណ្ណាល័យឱ្យខ្ចីសៀវភៅដោយមិនគិតថ្លៃទេ?")).toBeTruthy();
    expect(screen.queryByText("Does a library lend books for free?")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "ទេ" }));
    expect(screen.getByText("មិនទាន់ត្រូវទេ។ សាកម្ដងទៀត!")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "បាទ/ចាស" }));
    expect(screen.getByText("ត្រូវហើយ!")).toBeTruthy();
    // Optional and unpaid: Go in is still there, and no coins or XP moved.
    expect(screen.getByRole("button", { name: "ចូល" })).toBeTruthy();
    expect(CoinLedger.balance("")).toBe(0);
    PreferencesAPI.update({ language: "en" });
  });

  it("with 3D, waits while the City loads, and asks at once only if 3D then fails", async () => {
    webgl.on = true;
    render(<KodaCityPage to="library" onBack={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.queryByRole("heading", { name: "Go into Library?" })).toBeNull();
    /* The test browser cannot draw 3D: the City falls back and asks, like an old phone. */
    expect(await screen.findByRole("heading", { name: "Go into Library?" })).toBeTruthy();
  });

  it("opens the daily plan inside City Hall and returns to the city", async () => {
    const onOpen = vi.fn();
    const onBack = vi.fn();
    render(<KodaCityPage onBack={onBack} onOpen={onOpen} onPlanStep={vi.fn()} />);
    pick("City Hall");
    fireEvent.click(await screen.findByRole("button", { name: "Go in" }));
    expect(await screen.findByRole("heading", { name: /today.s plan/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("heading", { name: /today.s plan/i })).toBeNull();
    expect(onBack).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("offers a permitted School visit once and gives no coins or XP for the City actions", async () => {
    const onStudy = vi.fn();
    const onOpen = vi.fn();
    const seen = new Set<string>();
    const learner = "school-visitor";
    const coins = CoinLedger.balance(learner);
    const xp = XpLedger.total(learner);
    const online = {
      enabled: true,
      connection: "ready" as const,
      friends: [{ id: "buddy", generation: "visit", state: "entered", place: "school", away: false, revision: 2, nickname: "Mango" }] as const,
      publish: vi.fn(),
      alreadyOffered: (id: string) => seen.has(id),
      dismiss: (id: string) => { seen.add(id); },
    };
    const page = () => <KodaCityPage learner={learner} onBack={vi.fn()} onOpen={onOpen} onStudy={onStudy} online={online} />;
    const first = render(page());
    expect(screen.getByText("Mango is at School. Go too?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Go to School" }));
    await waitFor(() => expect(onStudy).toHaveBeenCalledOnce());
    expect(onOpen).toHaveBeenCalledWith({ kind: "learn" }, "school");
    expect(online.publish.mock.calls.map(([state]) => state.state)).toEqual(["walking", "arrived", "entered"]);
    expect(CoinLedger.balance(learner)).toBe(coins);
    expect(XpLedger.total(learner)).toBe(xp);
    first.unmount();
    render(page());
    expect(screen.queryByText("Mango is at School. Go too?")).toBeNull();
  });

  it("tells friends Koda waits at City Hall, never that Koda went inside", async () => {
    const online = {
      enabled: true, connection: "ready" as const, friends: [] as const, publish: vi.fn(),
      alreadyOffered: () => false, dismiss: vi.fn(),
    };
    render(<KodaCityPage learner="hall-visitor" onBack={vi.fn()} onOpen={vi.fn()} onPlanStep={vi.fn()} online={online} />);
    pick("City Hall");
    fireEvent.click(await screen.findByRole("button", { name: "Go in" }));
    expect(await screen.findByRole("heading", { name: /today.s plan/i })).toBeTruthy();
    const states = online.publish.mock.calls.map(([activity]) => activity);
    expect(states).not.toContainEqual(expect.objectContaining({ state: "entered" }));
    expect(states.at(-1)).toEqual({ state: "arrived", place: "cityhall" });
  });

  it("explains disabled sharing instead of reporting zero friends", () => {
    render(<KodaCityPage onBack={vi.fn()} onOpen={vi.fn()} online={{
      enabled: true, connection: "sharingOff", friends: [],
      publish: vi.fn(), alreadyOffered: () => false, dismiss: vi.fn(),
    }} />);
    expect(screen.queryByText(/0 online/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Sharing off/ }));
    expect(screen.getByText(/Both buddies need to share activity/)).toBeTruthy();
  });

  it("opens the Friends panel and shows a status-only friend without a destination", () => {
    render(<KodaCityPage onBack={vi.fn()} onOpen={vi.fn()} online={{
      enabled: true,
      connection: "ready",
      friends: [{ id: "buddy", generation: "visit", revision: 1, state: "online", away: false }],
      publish: vi.fn(),
      alreadyOffered: () => false,
      dismiss: vi.fn(),
    }} />);
    fireEvent.click(screen.getByRole("button", { name: /1 online/ }));
    expect(screen.getByRole("heading", { name: "Online friends" })).toBeTruthy();
    expect(screen.getByText("Online", { exact: true })).toBeTruthy();
    expect(screen.queryByText("At School", { exact: true })).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("heading", { name: "Online friends" })).toBeNull();
  });

  it("goes back", () => {
    const { onBack } = open();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalled();
  });
});

describe("opening hours (SC10-02)", () => {
  afterEach(() => {
    vi.useRealTimers();
    PreferencesAPI.update({ language: "en" });
  });
  const at = (h: number) => vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2027, 0, 10, h, 0) });
  const choose = (places: string, name: string) => {
    fireEvent.click(screen.getByRole("button", { name: places }));
    fireEvent.click(screen.getByRole("menuitem", { name: new RegExp(`^${name}`) }));
  };

  it("shuts the Shop at night, says when it opens, and never goes in", async () => {
    at(21);
    const { onOpen } = open();
    choose("Places", "Shop");
    expect(await screen.findByText("Shop is closed now")).toBeTruthy();
    expect(screen.getByText(/^It opens at 7:00/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Go in" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("keeps Koda School open at night", async () => {
    at(21);
    const { onOpen } = open();
    choose("Places", "Koda School");
    fireEvent.click(await screen.findByRole("button", { name: "Go in" }));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith({ kind: "learn" }, "school"));
  });

  it("follows the admin's fun-place hours", async () => {
    const { cacheSystemSetting } = await import("../../lib/sync/system");
    cacheSystemSetting("world.funPlaces.close", "22:00");
    cacheSystemSetting("world.funPlaces.open", "8:30");
    try {
      at(21);
      open();
      choose("Places", "Shop");
      expect(await screen.findByRole("button", { name: "Go in" })).toBeTruthy();
      cleanup();
      at(23);
      open();
      choose("Places", "Shop");
      expect(await screen.findByText(/^It opens at 8:30/)).toBeTruthy();
    } finally {
      cacheSystemSetting("world.funPlaces.close", "19:30");
      cacheSystemSetting("world.funPlaces.open", "7:00");
    }
  });

  it("opens the Shop by day", async () => {
    at(12);
    open();
    choose("Places", "Shop");
    expect(await screen.findByRole("button", { name: "Go in" })).toBeTruthy();
  });

  it("says it in Khmer", async () => {
    at(21);
    PreferencesAPI.update({ language: "km" });
    open();
    choose("កន្លែង", "ហាង(?!កាហ្វេ)");
    expect(await screen.findByText("ហាង បិទហើយ")).toBeTruthy();
    expect(screen.getByText(/^នឹងបើកវិញម៉ោង /)).toBeTruthy();
  });

  it("gives hours only to fun places, never to a learning place", () => {
    const withHours = Object.entries(CITY_ACTIVITIES).filter(([, a]) => a.hours).map(([id]) => id).sort();
    expect(withHours).toEqual(["funpark", "shop", "sports"]);
  });
});

describe("holidays in the City (SC10-03)", () => {
  afterEach(() => {
    vi.useRealTimers();
    who.country = undefined;
    PreferencesAPI.update({ language: "en" });
  });
  const on = async (day: Date, country: string | undefined) => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: day });
    who.country = country;
  };

  it("offers the day's holiday for the child's country, and its fact card is optional", async () => {
    await on(new Date(2027, 10, 9, 12), "KH");
    const { onOpen } = open();
    fireEvent.click(screen.getByRole("button", { name: "Independence Day" }));
    expect(screen.getByText("Cambodia became independent on 9 November 1953.")).toBeTruthy();
    expect(screen.getByText("Holiday today")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByText("Cambodia became independent on 9 November 1953.")).toBeNull());
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("shows another country's holiday only to that country", async () => {
    await on(new Date(2027, 10, 9, 12), "US");
    open();
    expect(screen.queryByRole("button", { name: "Independence Day" })).toBeNull();
  });

  it("says it in Khmer", async () => {
    await on(new Date(2027, 3, 15, 12), "KH");
    PreferencesAPI.update({ language: "km" });
    open();
    fireEvent.click(screen.getByRole("button", { name: "ចូលឆ្នាំខ្មែរ" }));
    expect(screen.getByText(/^ចូលឆ្នាំខ្មែរ មានបីថ្ងៃ/)).toBeTruthy();
    expect(screen.getByText("ថ្ងៃនេះជាថ្ងៃបុណ្យ")).toBeTruthy();
  });

  it("shows nothing extra on an ordinary day", async () => {
    await on(new Date(2027, 2, 3, 12), "KH");
    open();
    expect(screen.queryByRole("button", { name: /Independence|New Year/ })).toBeNull();
  });
});
