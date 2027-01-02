import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderActivity } from "../kit/testing";
import { skill } from ".";

/* No 3D here, so this plays the whole game on the plain cards. */
const open = (steps: object[], place?: string, practice = false) =>
  renderActivity(skill.activities["hidden-hunt"], { params: { question: { steps, place, practice } }, settings: { praiseMs: 0 } });
const showing = () => screen.queryAllByRole("button", { name: /part of a/ });
const wantedNames = () => screen.getByRole("list", { name: "Friends to find" }).textContent ?? "";

describe("Hide and Seek", () => {
  it("lets the child choose the place, and change it before the first find", async () => {
    const h = open([{ find: 2, show: "easy" }]);
    await h.press(/Jungle/);
    expect(h.text()).toContain("Jungle");
    await h.press("Let's start!");
    await h.press("Change place");
    await h.press(/Angkor Temple/);
    expect(screen.getByRole("group", { name: /Angkor Temple/ })).toBeTruthy();
  });

  it("finishes the question when every friend is found", async () => {
    const h = open([{ find: 2, show: "easy" }], "angkor");
    await h.press("Let's start!");
    expect(showing()).toHaveLength(2);
    fireEvent.click(showing()[0]);
    await waitFor(() => expect(showing()).toHaveLength(1));
    expect(h.text()).not.toContain("You found them all!");
    fireEvent.click(showing()[0]);
    await waitFor(() => expect(h.text()).toContain("You found them all!"));
  });

  it("says look again for a friend that is not in the pictures, and keeps the question", async () => {
    const h = open([{ find: 1, decoys: 1, decoy: "colour", show: "easy" }], "jungle");
    await h.press("Let's start!");
    const wanted = wantedNames();
    const other = showing().find((b) => !(b.getAttribute("aria-label") ?? "").includes(wanted));
    fireEvent.click(other!);
    await waitFor(() => expect(h.text()).toContain("Not this one"));
  });

  it("an empty place costs nothing once, but tapping everywhere asks the child to look", async () => {
    const h = open([{ find: 1, show: "easy" }], "angkor");
    await h.press("Let's start!");
    const empty = screen.getAllByRole("button", { name: /^(Clay pot|Purple pot|Fallen stones|Stone lantern|Bush|Doorway)$/ });
    fireEvent.click(empty[0]);
    expect(h.text()).not.toContain("Look first");
    for (const b of empty.slice(1, 4)) fireEvent.click(b);
    await waitFor(() => expect(h.text()).toContain("Look first"));
  });

  it("practice gives no hints", async () => {
    const h = open([{ find: 2, show: "easy" }], "angkor", true);
    await h.press("Let's start!");
    expect(h.buttons().some((name) => /hint/i.test(name))).toBe(false);
  });

  it("turns the pictures over in a memory hunt, and a tap on one peeks", async () => {
    const h = open([{ find: 2, decoys: 2, show: "easy", remember: true }], "angkor");
    await h.press("Let's start!");
    expect(screen.queryAllByRole("button", { name: "Peek at the picture" })).toHaveLength(0);
    // Starting to seek turns them over at once.
    fireEvent.click(screen.getAllByRole("button", { name: /^(Clay pot|Purple pot|Fallen stones|Stone lantern|Bush|Doorway)$/ })[0]);
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Peek at the picture" })).toHaveLength(2));
    fireEvent.click(screen.getAllByRole("button", { name: "Peek at the picture" })[0]);
    expect(screen.getAllByRole("button", { name: "Peek at the picture" })).toHaveLength(1);
  });
});
