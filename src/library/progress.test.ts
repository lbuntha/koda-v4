import { beforeEach, expect, it } from "vitest";
import { LibraryProgress } from "./progress";

beforeEach(() => localStorage.clear());

it("keeps each child's own page in the same book", () => {
  for (const child of ["mia", "dara"]) LibraryProgress.set("rain", { stage: "read", rev: 1 }, child);
  LibraryProgress.keepPage("rain", 1, 4, "mia");
  expect(LibraryProgress.get("rain", 1, "mia")?.page).toBe(4);
  expect(LibraryProgress.get("rain", 1, "dara")?.page).toBeUndefined();
});
