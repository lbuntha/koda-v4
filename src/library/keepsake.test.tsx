import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("../assets/svg", () => ({ SvgAsset: ({ fallback }: { fallback?: React.ReactNode }) => <>{fallback}</>, SvgMarkup: () => null }));
vi.mock("../utils/audio", () => ({ playSound: vi.fn() }));

import type { Passage } from "./data/passage";
import { FavouritePicture } from "./FavouritePicture";
import { keepsakeOf, storyPictures } from "./keepsake";
import { LibraryProgress } from "./progress";

const book = (pictures: (string | null)[]) => ({
  id: "b", rev: 1, title: "B", language: "en", band: "A", picture: "cover", pictures: {}, questions: [],
  sentences: pictures.map((picture, i) => ({ id: `s${i}`, text: "One two.", words: ["One", "two."], picture, pageBreak: true })),
}) as unknown as Passage;
const done = () => LibraryProgress.set("b", { stage: "done", rev: 1, stars: 2 });
beforeEach(() => { localStorage.clear(); LibraryProgress.clear(); });

it("offers the story's own pictures from beginning to end, six at most", () => {
  expect(storyPictures(book(["cat", null, "cat", "rain"]))).toEqual(["cat", "rain"]);
  const many = storyPictures(book(Array.from({ length: 11 }, (_, i) => `p${i}`)));
  expect(many).toEqual(["p0", "p2", "p4", "p6", "p8", "p10"]);
});

it("asks nothing of a lesson with no pictures to choose between, and keeps it off the shelf", () => {
  const lesson = book([null, "cat"]);
  done();
  expect(render(<FavouritePicture book={lesson} />).container.textContent).toBe("");
  expect(keepsakeOf(lesson, LibraryProgress.get("b", 1))).toBeNull();
});

it("puts the liked picture on the shelf, and keeps it when the book is read again", () => {
  const story = book(["cat", "rain"]);
  expect(keepsakeOf(story, null)).toBeNull();
  done();
  expect(keepsakeOf(story, LibraryProgress.get("b", 1))).toBe("cover");
  render(<FavouritePicture book={story} />);
  fireEvent.click(screen.getByRole("button", { name: "Picture 2" }));
  expect(screen.getByText("It is on your shelf now!")).toBeTruthy();
  done();
  expect(keepsakeOf(story, LibraryProgress.get("b", 1))).toBe("rain");
  expect(LibraryProgress.get("b", 1, "someone-else")).toBeNull();
});
