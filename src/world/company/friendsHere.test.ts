import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LIBRARY_DEFAULTS } from "../../lib/libraryDesign";
import type { OnlineFriend } from "../../lib/presence/types";
import { cornersOf, readerSeats } from "../reading/libraryPlan";
import { friendsAt, GRACE_MS, seatFriends, useFriendsHere } from "./friendsHere";

const libraryFriends = (friends: OnlineFriend[], unnamed: string) => friendsAt(friends, "library", unnamed);
const useLibraryFriends = (view: Parameters<typeof useFriendsHere>[0], unnamed: string) => useFriendsHere(view, "library", unnamed);
const seats = readerSeats(cornersOf(LIBRARY_DEFAULTS), Infinity);
const buddy = (id: string, extra: object = {}) => ({ id, generation: "g", revision: 1, away: false, state: "entered", place: "library", nickname: id, spot: "tree", appearance: { avatar: "fox", items: ["cap"] }, ...extra }) as OnlineFriend;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("only buddies who are in the library now, and one who shares no look is still somebody", () => {
  const seen = libraryFriends([buddy("dara"), buddy("mia", { place: "school" }), buddy("tom", { state: "online", place: undefined }), buddy("an", { away: true }), buddy("x1", { nickname: undefined, appearance: undefined, spot: undefined })], "Friend");
  expect(seen.map((f) => f.id)).toEqual(["dara", "x1"]);
  expect(seen[0]).toMatchObject({ name: "dara", avatar: "fox", items: ["cap"], place: "tree" });
  expect(seen[1]).toMatchObject({ name: "Friend", place: null });
  expect(libraryFriends([buddy("x1", { appearance: undefined })], "Friend")[0].avatar).toBe(seen[1].avatar);
});

it("seats a buddy beside the place they chose, two never share, and nobody jumps when another comes", () => {
  const first = seatFriends([{ id: "a", place: "table" }], seats);
  expect(seats[first.get("a")!].place).toBe("table");
  const more = seatFriends([{ id: "b", place: "table" }, { id: "c", place: "table" }, { id: "a", place: "table" }, { id: "d", place: null }], seats, first);
  expect(more.get("a")).toBe(first.get("a"));
  expect(new Set(more.values()).size).toBe(3);
  expect(seats[more.get("b")!].floor).toBe(0);
  expect(more.has("d")).toBe(false);
});

it("keeps the seat through a dropped connection, but not when the buddy leaves or stops sharing", () => {
  const { result, rerender } = renderHook((view: Parameters<typeof useLibraryFriends>[0]) => useLibraryFriends(view, "Friend"), { initialProps: { friends: [buddy("dara")], connection: "ready" } as Parameters<typeof useLibraryFriends>[0] });
  const names = () => result.current.map((f) => f.name);
  expect(names()).toEqual(["dara"]);
  rerender({ friends: [], connection: "reconnecting" });
  expect(names()).toEqual(["dara"]);
  rerender({ friends: [buddy("dara", { away: true, state: "online" })], connection: "ready" });
  act(() => { vi.advanceTimersByTime(GRACE_MS - 1000); });
  expect(names()).toEqual(["dara"]);
  act(() => { vi.advanceTimersByTime(2000); });
  expect(names()).toEqual([]);
  rerender({ friends: [buddy("dara")], connection: "ready" });
  expect(names()).toEqual(["dara"]);
  rerender({ friends: [], connection: "ready" });
  expect(names()).toEqual([]);
  rerender({ friends: [buddy("dara")], connection: "ready" });
  rerender({ friends: [], connection: "sharingOff" });
  expect(names()).toEqual([]);
});
