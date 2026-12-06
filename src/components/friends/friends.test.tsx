import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

let learnerId: string | null = "kid-1";
vi.mock("../../lib/sync", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/sync")>()),
  useSession: () => ({ learnerId }),
}));
vi.mock("../learn/StudyFeedCard", () => ({ feedPicture: () => () => null, StudyFeedCard: ({ learnerId: id }: { learnerId: string }) => <div>feed for {id}</div> }));

const { FriendsPage } = await import("./FriendsPage");
const props = { lifetimeXp: 40, onPlayTogether: vi.fn(), onStartLesson: vi.fn(), onOpenSkill: vi.fn(), onOpenBook: vi.fn(), onOpenLeaderboard: vi.fn() };

describe("Friends", () => {
  it("starts a room to play together", () => {
    render(<FriendsPage {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Play together/ }));
    expect(props.onPlayTogether).toHaveBeenCalled();
  });

  it("holds the same-age feed and a door to the Leaderboard page, not a second board", () => {
    render(<FriendsPage {...props} />);
    expect(screen.getByText("feed for kid-1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Leaderboard/ }));
    expect(props.onOpenLeaderboard).toHaveBeenCalled();
  });

  it("leaves the feed out for an account that is not a learner", () => {
    learnerId = null;
    render(<FriendsPage {...props} />);
    expect(screen.queryByText(/feed for/)).toBeNull();
    expect(screen.getByRole("button", { name: /Leaderboard/ })).toBeTruthy();
  });
});
