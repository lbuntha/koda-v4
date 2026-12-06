import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

let learnerId: string | null = "kid-1";
vi.mock("../../lib/sync", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/sync")>()),
  useSession: () => ({ learnerId }),
}));
vi.mock("../LeaderboardPage", () => ({ LeaderboardPage: () => <div>weekly board</div> }));
vi.mock("../learn/StudyFeedCard", () => ({ StudyFeedCard: ({ learnerId: id }: { learnerId: string }) => <div>feed for {id}</div> }));

const { FriendsPage } = await import("./FriendsPage");
const props = { lifetimeXp: 40, onPlayTogether: vi.fn(), onStartLesson: vi.fn(), onOpenSkill: vi.fn(), onOpenBook: vi.fn() };

describe("Friends", () => {
  it("starts a room to play together", () => {
    render(<FriendsPage {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Play together/ }));
    expect(props.onPlayTogether).toHaveBeenCalled();
  });

  it("holds the weekly board and the same-age feed", () => {
    render(<FriendsPage {...props} />);
    expect(screen.getByText("weekly board")).toBeTruthy();
    expect(screen.getByText("feed for kid-1")).toBeTruthy();
  });

  it("leaves the feed out for an account that is not a learner", () => {
    learnerId = null;
    render(<FriendsPage {...props} />);
    expect(screen.queryByText(/feed for/)).toBeNull();
    expect(screen.getByText("weekly board")).toBeTruthy();
  });
});
