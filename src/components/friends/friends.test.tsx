import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Buddy, FriendLists } from "../../lib/leaderboardApi";

let session: Record<string, unknown> = {};
let rights: string[] = [];
const api = {
  friends: vi.fn(), privacy: vi.fn(), setPrivacy: vi.fn(), setFriendName: vi.fn(), invites: vi.fn(), createInvite: vi.fn(),
  cancelInvite: vi.fn(), lookAtInvite: vi.fn(), acceptInvite: vi.fn(), approveBuddy: vi.fn(), removeBuddy: vi.fn(), blockBuddy: vi.fn(), unblockBuddy: vi.fn(),
};
const request = vi.fn();
vi.mock("../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../lib/sync")>()),
  accessToken: async () => "token",
  request: (...args: unknown[]) => request(...args),
  useSession: () => session,
  usePermissions: () => ({ can: (right: string) => rights.includes(right) }),
}));
vi.mock("../../lib/leaderboardApi", () => ({ LeaderboardAPI: api }));
vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));
vi.mock("./usePresenceSharing", () => ({ usePresenceSharing: () => ({ sharing: { presence: false, activity: false }, save: vi.fn() }) }));
vi.mock("../learn/StudyFeedCard", () => ({ feedPicture: () => () => null, StudyFeedCard: ({ learnerId }: { learnerId: string }) => <div>feed for {learnerId}</div> }));

const { FriendsPage } = await import("./FriendsPage");
const { keepArrivedFriendCode, arrivedFriendCode } = await import("../../lib/friendLink");

const props = { onPlayTogether: vi.fn(), onStartLesson: vi.fn(), onOpenSkill: vi.fn(), onOpenBook: vi.fn(), onOpenLeaderboard: vi.fn() };
const friend = (nickname: string, status: Buddy["status"] = "accepted"): Buddy => ({
  relationshipId: `bud_${nickname}`, nickname, avatarSeed: null, sharingEnabled: false, connectedAt: "2026-12-12T10:00:00Z", status,
});
const nobody: FriendLists = { buddies: [], asking: [], waiting: [], blocked: [] };
const mia = { id: "l_mia", displayName: "Mia", avatarSeed: "a_mia" };
const privacy = { learnerId: "l_mia", sharingEnabled: false, visibility: "private", nickname: null, friendName: "SunnyOtter" };

beforeEach(() => {
  localStorage.clear();
  session = { role: "owner", familyId: "f_one" };
  rights = ["buddy:manage", "leaderboard:consent"];
  Object.values(api).forEach((call) => call.mockReset().mockResolvedValue(undefined));
  request.mockReset().mockResolvedValue({ learners: [mia] });
  api.friends.mockResolvedValue(nobody);
  api.privacy.mockResolvedValue(privacy);
  api.invites.mockResolvedValue([]);
  api.createInvite.mockResolvedValue({ id: "i1", code: "KODA-ABC234", expiresAt: "2027-01-02T10:00:00Z" });
});

describe("Friends for a child", () => {
  beforeEach(() => {
    session = { role: "child", familyId: "f_one", learnerId: "l_mia" };
    rights = [];
  });

  it("shows friends, the feed, and doors to play and to the board, with nothing to manage", async () => {
    api.friends.mockResolvedValue({ ...nobody, buddies: [friend("Rith")] });
    render(<FriendsPage {...props} />);
    expect(await screen.findByText("Rith")).toBeTruthy();
    expect(screen.getByText("feed for l_mia")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Play together/ }));
    expect(props.onPlayTogether).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Leaderboard/ }));
    expect(props.onOpenLeaderboard).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Add friend" })).toBeNull();
    expect(screen.queryByRole("button", { name: /What friends can see/ })).toBeNull();
  });

  it("hands a friend link to a parent", async () => {
    localStorage.setItem("koda.friendLink.arrived", "KODA-ABC234");
    render(<FriendsPage {...props} />);
    expect(await screen.findByText(/A friend link is for parents/)).toBeTruthy();
    expect(api.lookAtInvite).not.toHaveBeenCalled();
  });
});

describe("Friends for a parent", () => {
  it("asks before anyone becomes a friend", async () => {
    api.friends.mockResolvedValueOnce({ ...nobody, asking: [friend("Bopha", "asking")] }).mockResolvedValue({ ...nobody, buddies: [friend("Bopha")] });
    render(<FriendsPage {...props} />);
    expect(await screen.findByText("Bopha wants to be friends")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Yes, add" }));
    await waitFor(() => expect(screen.queryByText("Bopha wants to be friends")).toBeNull());
    expect(api.approveBuddy).toHaveBeenCalledWith("l_mia", "bud_Bopha");
    expect(screen.getByRole("button", { name: "Bopha" })).toBeTruthy();
  });

  it("keeps one unsent link, and makes a new one after it is sent", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } });
    render(<FriendsPage {...props} />);
    const open = async () => fireEvent.click(await screen.findByRole("button", { name: "Add friend" }));
    const back = () => fireEvent.click(screen.getByRole("button", { name: "Back to Friends" }));
    await open();
    expect(await screen.findByText("KODA-ABC234")).toBeTruthy();
    api.invites.mockResolvedValue([{ id: "i1", code: null, expiresAt: "2027-01-02T10:00:00Z" }]);
    back();
    await open();
    expect(await screen.findByText("KODA-ABC234")).toBeTruthy();
    expect(api.createInvite).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Copy the link" }));
    await screen.findByRole("button", { name: "Copied" });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringMatching(/\/\?friend=KODA-ABC234$/));
    api.createInvite.mockResolvedValue({ id: "i2", code: "KODA-XYZ567", expiresAt: "2027-01-02T10:00:00Z" });
    back();
    await open();
    expect(await screen.findByText("KODA-XYZ567")).toBeTruthy();
    expect(screen.getByText("Links you sent (1)")).toBeTruthy();
  });

  it("answers a link: the child, the name they show, then waits for the other parent", async () => {
    window.history.replaceState(null, "", "/?friend=koda-abc234&x=1");
    keepArrivedFriendCode();
    expect(window.location.search).toBe("?x=1");
    request.mockResolvedValue({ learners: [mia, { id: "l_sok", displayName: "Sokha", avatarSeed: "a_sok" }] });
    api.lookAtInvite.mockResolvedValue({ nickname: "Rith", avatarSeed: null, ownLearnerId: null });
    api.acceptInvite.mockResolvedValue(friend("Rith", "waiting"));
    render(<FriendsPage {...props} />);

    expect(await screen.findByText("Rith wants to be friends")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("radiogroup")).getByRole("radio", { name: "Sokha" }));
    expect(await screen.findByText(/They will see Sokha as SunnyOtter/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Yes, ask to be friends" }));
    expect(await screen.findByText("Sent to Rith's parent")).toBeTruthy();
    expect(api.setFriendName).toHaveBeenCalledWith("l_sok", "SunnyOtter");
    expect(api.acceptInvite).toHaveBeenCalledWith("l_sok", "KODA-ABC234");
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(arrivedFriendCode()).toBeNull();
    expect(await screen.findByText("Sokha's friends")).toBeTruthy();
  });

  it("removes a friend only from their own page, after asking", async () => {
    api.friends.mockResolvedValue({ ...nobody, buddies: [friend("Rith")] });
    render(<FriendsPage {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "Rith" }));
    fireEvent.click(screen.getByRole("button", { name: /Remove friend/ }));
    expect(api.removeBuddy).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Remove friend" }).pop()!);
    await waitFor(() => expect(api.removeBuddy).toHaveBeenCalledWith("l_mia", "bud_Rith"));
  });

  it("saves what friends can see as each switch is tapped", async () => {
    api.setPrivacy.mockResolvedValue({ ...privacy, sharingEnabled: true, visibility: "buddies", nickname: "SunnyOtter" });
    render(<FriendsPage {...props} />);
    await screen.findByText("Mia's friends");
    fireEvent.click(screen.getByRole("button", { name: /What friends can see/ }));
    fireEvent.click(await screen.findByRole("switch", { name: "Stars this week" }));
    await waitFor(() => expect(api.setPrivacy).toHaveBeenCalledWith("l_mia", "buddies", "SunnyOtter"));
    expect(await screen.findByRole("switch", { name: "Friends can cheer" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "When online" })).toBeTruthy();
  });
});
