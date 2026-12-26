import { act, within, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KODA_PORTRAITS } from "../assets/models/kodaAvatars";

let session: Record<string, unknown> | null = null;
let rights: string[] = [];
const learnerRequest = vi.fn();
const privacy = vi.fn();
const weekly = vi.fn();
const publicWeekly = vi.fn();
const friends = vi.fn();
const onOpenFriends = vi.fn();
const setPrivacy = vi.fn();

const setCompactViewport = (compact: boolean) => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation(() => ({
      matches: !compact,
      media: "(min-width: 45rem)",
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
};

vi.mock("../lib/sync", async (original) => ({
  ...(await original<typeof import("../lib/sync")>()),
  ApiError: class ApiError extends Error {},
  accessToken: async () => "token",
  request: (...args: unknown[]) => learnerRequest(...args),
  useSession: () => session,
  usePermissions: () => ({ can: (right: string) => rights.includes(right) }),
}));

vi.mock("../lib/leaderboardApi", () => ({
  LeaderboardAPI: {
    privacy: (...args: unknown[]) => privacy(...args),
    weekly: (...args: unknown[]) => weekly(...args),
    publicWeekly: (...args: unknown[]) => publicWeekly(...args),
    friends: (...args: unknown[]) => friends(...args),
    setPrivacy: (...args: unknown[]) => setPrivacy(...args),
  },
}));

vi.mock("../utils/audio", () => ({ playSound: vi.fn() }));

const { LeaderboardPage } = await import("./LeaderboardPage");

const learner = { id: "l_mia", displayName: "Mia", avatarSeed: "a_mia" };
const privateChoice = {
  learnerId: learner.id,
  sharingEnabled: false,
  visibility: "private",
  nickname: null,
  consentedAt: null,
  revokedAt: null,
  friendName: "SunnyOtter",
};

beforeEach(() => {
  setCompactViewport(false);
  session = { role: "owner", familyId: "f_one" };
  rights = ["learner:read", "leaderboard:consent", "buddy:manage"];
  learnerRequest.mockReset().mockResolvedValue({ learners: [learner] });
  privacy.mockReset().mockResolvedValue(privateChoice);
  weekly.mockReset().mockResolvedValue({
    scope: "buddies",
    sharingEnabled: false,
    weekStart: "2026-09-14",
    weekEnd: "2026-09-20",
    generatedAt: "2026-09-20T10:00:00Z",
    rows: [],
  });
  publicWeekly.mockReset().mockResolvedValue({
    scope: "public",
    sharingEnabled: false,
    weekStart: "2026-09-14",
    weekEnd: "2026-09-20",
    generatedAt: "2026-09-20T10:00:00Z",
    rows: [],
  });
  friends.mockReset().mockResolvedValue({ buddies: [], asking: [], waiting: [], blocked: [] });
  onOpenFriends.mockReset();
  setPrivacy.mockReset().mockResolvedValue({ ...privateChoice, sharingEnabled: true });
});

describe("Leaderboard page", () => {
  it("starts private and sends a parent to Friends, where sharing with friends lives", async () => {
    render(<LeaderboardPage onOpenFriends={onOpenFriends} />);

    expect(await screen.findByText("Stars are private")).toBeTruthy();
    expect(screen.getByText("No email, age, real name, or lesson details")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open Friends" }));
    expect(onOpenFriends).toHaveBeenCalled();
  });

  it("joins the public board only with a picked name and an explicit yes", async () => {
    render(<LeaderboardPage onOpenFriends={onOpenFriends} />);
    fireEvent.click(await screen.findByRole("button", { name: "Join public" }));

    const confirm = screen.getByRole("button", { name: "Confirm public sharing" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    // Strangers see picked names only, so typing is not offered; cheers can be opened to everyone.
    expect(screen.queryByRole("button", { name: "Type a name instead" })).toBeNull();
    const names = screen.getByRole("radiogroup", { name: "Pick a nickname" });
    const picked = within(names).getAllByRole("radio")[1];
    fireEvent.click(picked);
    fireEvent.click(screen.getByRole("radio", { name: "Everyone" }));
    fireEvent.click(screen.getByRole("checkbox"));
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);

    await waitFor(() => expect(setPrivacy).toHaveBeenCalledWith("l_mia", "public", picked.textContent, "everyone"));
  });

  it("renders only the safe weekly leaderboard projection", async () => {
    privacy.mockResolvedValue({ ...privateChoice, sharingEnabled: true, visibility: "buddies", nickname: "MathMango" });
    weekly.mockResolvedValue({
      sharingEnabled: true,
      scope: "buddies",
      weekStart: "2026-09-14",
      weekEnd: "2026-09-20",
      generatedAt: "2026-09-20T10:00:00Z",
      rows: [
        { rank: 1, isYou: false, nickname: "StarFox", avatarSeed: "koda:bunny", weeklyStars: 21 },
        { rank: 2, isYou: true, nickname: "MathMango", avatarSeed: "a_mia", weeklyStars: 18 },
      ],
    });
    friends.mockResolvedValue({ asking: [], waiting: [], blocked: [], buddies: [
      {
        relationshipId: "bud_opaque",
        nickname: "StarFox",
        avatarSeed: null,
        sharingEnabled: true,
        connectedAt: "2026-09-19T10:00:00Z",
      },
    ] });
    const { container } = render(<LeaderboardPage onOpenFriends={onOpenFriends} />);

    expect(await screen.findByText("21 stars")).toBeTruthy();
    expect(screen.getByText("4 more stars to pass StarFox")).toBeTruthy();
    // The board shows StarFox once, as their own character; the friends themselves are on the Friends page.
    expect(container.querySelectorAll(`img[src="${KODA_PORTRAITS.bunny}"]`)).toHaveLength(1);
    expect(screen.getByText("You")).toBeTruthy();
    expect(screen.getByText("1 friend")).toBeTruthy();
    expect(document.body.textContent).not.toContain("f_one");
    expect(document.body.textContent).not.toContain("bud_opaque");
  });

  it("shows the public top 20 separately and asks for broader consent", async () => {
    publicWeekly.mockResolvedValue({
      scope: "public",
      sharingEnabled: false,
      weekStart: "2026-09-14",
      weekEnd: "2026-09-20",
      generatedAt: "2026-09-20T10:00:00Z",
      rows: [
        { rank: 1, isYou: false, nickname: "PublicPanda", avatarSeed: null, weeklyXp: 900 },
      ],
    });
    render(<LeaderboardPage onOpenFriends={onOpenFriends} />);

    fireEvent.click(await screen.findByRole("tab", { name: "Public" }));
    expect(await screen.findByText("PublicPanda")).toBeTruthy();
    expect(screen.getByText("Viewing only")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Join public leaderboard" }));
    expect(screen.getByText(/Anyone signed in to Koda can see only the nickname/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm public sharing" })).toBeTruthy();
  });

  it("lets a managed learner view privacy status without consent controls", async () => {
    session = { role: "child", familyId: "f_one", learnerId: "l_mia" };
    rights = ["learner:read"];
    render(<LeaderboardPage onOpenFriends={onOpenFriends} />);

    expect(await screen.findByText("Ask a parent to turn on sharing.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Join public" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Open Friends" })).toBeNull();
  });

  it("switches directly between a small set of learner cards", async () => {
    let resolveJuttaPrivacy!: (value: typeof privateChoice) => void;
    // Answered by learner, not by turn: a slow computer may ask for Jutta first.
    privacy.mockImplementation((id: string) =>
      id === "l_jutta" ? new Promise((resolve) => { resolveJuttaPrivacy = resolve; }) : Promise.resolve(privateChoice));
    learnerRequest.mockResolvedValue({
      learners: [
        learner,
        { id: "l_jutta", displayName: "Jutta", avatarSeed: "a_jutta" },
        { id: "l_thana", displayName: "Thana", avatarSeed: "a_thana" },
      ],
    });
    render(<LeaderboardPage onOpenFriends={onOpenFriends} />);

    const jutta = await screen.findByRole("radio", { name: "Jutta" });
    expect(jutta.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(jutta);

    await waitFor(() => expect(jutta.getAttribute("aria-checked")).toBe("true"));
    expect(await screen.findByText("Loading Jutta…")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Jutta" })).toBeTruthy();
    expect(screen.queryByText("Loading leaderboard")).toBeNull();
    await waitFor(() => expect(privacy).toHaveBeenCalledWith("l_jutta", expect.any(AbortSignal)));
    resolveJuttaPrivacy(privateChoice);
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("never shows one child's late answer under another child's name", async () => {
    let answerMia!: (value: typeof privateChoice) => void;
    privacy.mockImplementation((id: string) =>
      new Promise((resolve) => { if (id === learner.id) answerMia = resolve; }));
    learnerRequest.mockResolvedValue({ learners: [learner, { id: "l_jutta", displayName: "Jutta", avatarSeed: "a_jutta" }] });
    render(<LeaderboardPage onOpenFriends={onOpenFriends} />);
    const jutta = await screen.findByRole("radio", { name: "Jutta" });
    await waitFor(() => expect(privacy).toHaveBeenCalledWith(learner.id, expect.any(AbortSignal)));
    fireEvent.click(jutta);
    expect(await screen.findByText("Loading Jutta…")).toBeTruthy();
    await act(async () => { answerMia(privateChoice); });
    expect(screen.getByText("Loading Jutta…")).toBeTruthy();
  });
});
