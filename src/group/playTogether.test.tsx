import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SkillRoomView } from "./types";

vi.mock("../utils/audio", () => ({ playSound: vi.fn() }));
vi.mock("../rebus/sound", () => ({ cue: vi.fn() }));
vi.mock("../lib/useSkillCatalog", () => ({
  useSkillCatalog: () => ({
    skills: [
      { id: "sudoku", name: "Sudoku", thumbnail: null, iconName: "grid", category: "logic" },
      { id: "tile-match", name: "Tile Match", thumbnail: null, iconName: "grid", category: "logic" },
    ],
  }),
}));
const api = { asks: vi.fn(), ask: vi.fn(), play: vi.fn(), later: vi.fn(), myAge: vi.fn(), open: vi.fn(), join: vi.fn(), again: vi.fn() };
vi.mock("./play/playApi", () => ({ PlayAPI: api }));
const rooms = { poll: vi.fn(), leave: vi.fn() };
vi.mock("./skillRoomsApi", () => ({ SkillRoomsAPI: rooms }));
const friends = vi.fn();
vi.mock("../lib/leaderboardApi", () => ({ LeaderboardAPI: { friends } }));

const { PlayTogetherPage } = await import("./PlayTogetherPage");
const { AskedToPlay } = await import("./play/AskedToPlay");
const { RaceRoom } = await import("./race/RaceRoom");

const buddy = (nickname: string) => ({ relationshipId: `bud_${nickname}`, nickname, avatarSeed: null, sharingEnabled: false, connectedAt: "", status: "accepted" });
const gameOf = (skill: string) => ({ skill, lesson: `${skill}-1`, language: "en" as const });
const props = () => ({
  online: true, learnerId: "l_me", myAge: "ask" as const, rebus: true, skillIds: ["tile-match", "sudoku", "missing", "rebus"], gameOf,
  presence: { enabled: true, connection: "ready" as const, friends: [{ id: "bud_Rith", away: false, state: "online" }] as never },
  onSeat: vi.fn(), onCode: vi.fn(), onHostRebus: vi.fn(), onOnePhone: vi.fn(),
});
const button = (name: RegExp | string) => screen.getByRole("button", { name });

beforeEach(() => {
  Object.values(api).forEach((call) => call.mockReset().mockResolvedValue(undefined));
  Object.values(rooms).forEach((call) => call.mockReset().mockResolvedValue(undefined));
  friends.mockReset().mockResolvedValue({ buddies: [buddy("Bopha"), buddy("Rith")], asking: [], waiting: [], blocked: [] });
});

describe("Play together", () => {
  it("puts friends who are here first, then asks one to a game in three taps", async () => {
    const on = props();
    api.ask.mockResolvedValue("a seat");
    render(<PlayTogetherPage {...on} />);
    await screen.findByText("Rith");
    const faces = screen.getAllByRole("button").map((one) => one.textContent ?? "").filter((text) => /Rith|Bopha/.test(text));
    expect(faces[0]).toContain("Rith");
    expect(faces[0]).toContain("Online");

    fireEvent.click(button(/Rith/));
    expect(button("Ask Rith").hasAttribute("disabled")).toBe(true);
    // A skill this device does not know is left out.
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByText("missing")).toBeNull();
    fireEvent.click(button("Rebus Rush"));
    expect(on.onHostRebus).not.toHaveBeenCalled();
    fireEvent.click(button("Sudoku"));
    fireEvent.click(button("Ask Rith"));
    await waitFor(() => expect(on.onSeat).toHaveBeenCalledWith("a seat"));
    expect(api.ask).toHaveBeenCalledWith("bud_Rith", gameOf("sudoku"));
  });

  it("opens on the game when a friend's face or a skill was tapped elsewhere", async () => {
    render(<PlayTogetherPage {...props()} startFriend="bud_Bopha" startSkill="sudoku" />);
    fireEvent.click(await screen.findByRole("button", { name: "Ask Bopha" }));
    expect(api.ask).toHaveBeenCalledWith("bud_Bopha", gameOf("sudoku"));
  });

  it("has other ways: one phone, beside me, a code, and my age only after a parent's yes", async () => {
    const on = props();
    api.open.mockResolvedValue("a room");
    const view = render(<PlayTogetherPage {...on} />);
    fireEvent.click(button(/One phone/));
    expect(on.onOnePhone).toHaveBeenCalled();
    fireEvent.click(button(/I have a code/));
    expect(on.onCode).toHaveBeenCalled();
    expect(button(/My age/).hasAttribute("disabled")).toBe(true);
    fireEvent.click(button(/Next to me/));
    fireEvent.click(button("Rebus Rush"));
    fireEvent.click(button("Show the code"));
    expect(on.onHostRebus).toHaveBeenCalled();
    fireEvent.click(button("Tile Match"));
    fireEvent.click(button("Show the code"));
    await waitFor(() => expect(on.onSeat).toHaveBeenCalledWith("a room"));
    view.unmount();

    render(<PlayTogetherPage {...on} myAge="on" />);
    fireEvent.click(button(/My age/));
    fireEvent.click(button("Tile Match"));
    fireEvent.click(button("Find someone"));
    expect(api.myAge).toHaveBeenCalledWith(gameOf("tile-match"));
  });

  it("keeps one-phone play but nobody online when a grown-up turned playing with others off", () => {
    render(<PlayTogetherPage {...props()} online={false} />);
    expect(screen.queryByRole("button", { name: /Next to me|My age|I have a code/ })).toBeNull();
    expect(friends).not.toHaveBeenCalled();
    expect(screen.getByText(/Ask a grown-up/)).toBeTruthy();
    expect(button(/One phone/)).toBeTruthy();
  });
});

describe("a friend's ask", () => {
  const ask = { id: "ask_1", name: "Sokha", avatar: "", skill: "tile-match" };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  it("waits for the lesson to end, then one tap plays", async () => {
    api.asks.mockResolvedValue({ asks: [ask], checkSeconds: 10 });
    api.play.mockResolvedValue("a seat");
    const onSeat = vi.fn();
    const view = render(<AskedToPlay hold onSeat={onSeat} />);
    await pass(60_000);
    expect(api.asks).not.toHaveBeenCalled();
    view.rerender(<AskedToPlay hold={false} onSeat={onSeat} />);
    await pass(2_500);
    expect(screen.getByText("Sokha wants to play!")).toBeTruthy();
    fireEvent.click(button("Play"));
    await pass(0);
    expect(api.play).toHaveBeenCalledWith("ask_1");
    expect(onSeat).toHaveBeenCalledWith("a seat");
  });

  it("says Later once, and does not ask again", async () => {
    api.asks.mockResolvedValue({ asks: [ask], checkSeconds: 10 });
    render(<AskedToPlay hold={false} onSeat={vi.fn()} />);
    await pass(2_500);
    fireEvent.click(button("Later"));
    await pass(25_000);
    expect(api.later).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Sokha wants to play!")).toBeNull();
  });

  it("looks rarely when there is nobody to ask", async () => {
    api.asks.mockResolvedValue({ asks: [], checkSeconds: 300 });
    render(<AskedToPlay hold={false} onSeat={vi.fn()} />);
    await pass(120_000);
    expect(api.asks).toHaveBeenCalledTimes(1);
  });
});

describe("a game for two", () => {
  const player = (pid: string, name: string, score = 0) => ({ pid, name, avatar: "", score, solved: score, isHost: pid === "a", isKodaUser: true, connected: true });
  const room = (over: Partial<SkillRoomView>): SkillRoomView => ({
    code: "ABC234", status: "lobby", locked: true, players: [player("a", "Sokha")], me: { pid: "a", isHost: true, isKodaUser: true }, nowMs: Date.now(),
    settings: { game: "skill", skill: "tile-match", lesson: "x", title: "X", count: 5, language: "en", maxPlayers: 2, limitSec: 360 },
    pair: "friend", friendId: "bud_Rith", asked: { name: "Rith", avatar: "", answer: null }, next: null, ...over,
  });
  const show = (view: SkillRoomView) => {
    rooms.poll.mockResolvedValue(view);
    const onLeft = vi.fn();
    render(<RaceRoom code="ABC234" token="t" initial={view} renderRound={(_, round) => <div>round {round.seed.slice(0, 4)}</div>} games={["tile-match", "sudoku"]} gameOf={gameOf} onLeft={onLeft} />);
    return onLeft;
  };

  it("lets a child warm up while a friend decides", () => {
    show(room({}));
    expect(screen.getByText("Waiting for Rith")).toBeTruthy();
    fireEvent.click(button("Warm up"));
    expect(screen.getByText("round warm")).toBeTruthy();
  });

  it("says kindly that a friend will play later, and goes back to the friends", async () => {
    const onLeft = show(room({ asked: { name: "Rith", avatar: "", answer: "later" } }));
    expect(screen.getByText("Rith can play later")).toBeTruthy();
    fireEvent.click(button("Pick someone else"));
    await waitFor(() => expect(onLeft).toHaveBeenCalled());
    expect(rooms.leave).toHaveBeenCalledWith("ABC234", "t");
  });

  const finished = (over: Partial<SkillRoomView> = {}) => room({ status: "finished", asked: null, total: 5, players: [player("a", "Sokha", 5), player("b", "Rith", 4)], ...over });

  it("ends with one tap to play again, or another game, with the same friend", async () => {
    show(finished());
    expect(screen.getByText("Good game!")).toBeTruthy();
    expect(screen.getByText("4 of 5 right")).toBeTruthy();
    api.again.mockResolvedValue(finished({ next: { mine: true, skill: "sudoku" } }));
    fireEvent.click(button("Another game"));
    fireEvent.click(button("Sudoku"));
    fireEvent.click(button("Ask Rith"));
    expect(api.again).toHaveBeenCalledWith("ABC234", "t", gameOf("sudoku"));
    expect(await screen.findByText("Waiting for Rith")).toBeTruthy();
  });

  it("counts puzzles, not points, after Rebus Rush, and offers it for another game", async () => {
    const settings = { ...room({}).settings, game: "rebus" as const, skill: "rebus" };
    show(finished({ settings, players: [{ ...player("a", "Sokha", 9), solved: 3 }, { ...player("b", "Rith", 6), solved: 2 }], next: { mine: false, skill: "rebus" } }));
    expect(await screen.findByText("3 of 5 right")).toBeTruthy();
    expect(screen.getByText("2 of 5 right")).toBeTruthy();
    expect(screen.getByText("Rebus Rush")).toBeTruthy();
  });

  it("shows what the friend would like to play next", () => {
    show(finished({ next: { mine: false, skill: "sudoku" } }));
    expect(screen.getByText("Rith wants to play more!")).toBeTruthy();
    fireEvent.click(button("Play"));
    expect(api.again).toHaveBeenCalledWith("ABC234", "t", undefined);
  });
});
