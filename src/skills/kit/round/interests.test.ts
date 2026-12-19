import { expect, it } from "vitest";
import { preferInterests } from "./interests";

const items = [
  { key: "fish", tags: ["animals"] as const },
  { key: "leaf", tags: ["nature"] as const },
  { key: "pencil", tags: ["drawing"] as const },
];
const tags = (i: (typeof items)[number]) => i.tags;

it("draws from what the child likes most of the time, and from everything the rest", () => {
  expect(preferInterests(items, tags, { interests: ["animals"], random: () => 0.1 }).map(i => i.key)).toEqual(["fish"]);
  expect(preferInterests(items, tags, { interests: ["animals"], random: () => 0.9 })).toBe(items);
});

it("changes nothing without interests, or when nothing (or everything) matches", () => {
  expect(preferInterests(items, tags, { interests: null })).toBe(items);
  expect(preferInterests(items, tags, { interests: ["food"], random: () => 0 })).toBe(items);
  expect(preferInterests(items, tags, { interests: ["animals", "nature", "drawing"], random: () => 0 })).toBe(items);
});
