import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { skill } from ".";

/*
 * Played the way a child plays, on the flat pond (jsdom has no WebGL, which is
 * also what an old phone gets): tap each duck once.
 */

const open = (features?: Record<string, boolean>) =>
  renderActivity(skill.activities.count, { settings: { praiseMs: 0 }, features });

const uncounted = (h: ActivityHarness) => h.screen.queryAllByRole("button", { name: /^Duck \d+$/ });
const counted = (h: ActivityHarness) => h.screen.queryAllByRole("button", { name: /^Duck, counted \d+$/ });

async function tapDuck(el: HTMLElement) {
  await act(async () => el.click());
}

/** Count every duck on screen, then let the round move on. Returns how many there were. */
async function countAll(h: ActivityHarness): Promise<number> {
  const ducks = uncounted(h);
  for (const duck of ducks) await tapDuck(duck);
  await h.settle(3000);
  return ducks.length;
}

const answers = (h: ActivityHarness) => h.koda.only("learning.answered").map((c) => c.args[0] as { expected?: string; correct?: boolean });

afterEach(() => vi.unstubAllGlobals());

describe("Duck Pond", () => {
  it("plays a whole round: each duck tapped once, every answer is the duck count", async () => {
    const h = open();
    const seen: number[] = [];
    for (let q = 0; q < 5; q++) seen.push(await countAll(h));
    expect(seen.every((n) => n >= 3 && n <= 6)).toBe(true);
    expect(answers(h).map((a) => a.expected)).toEqual(seen.map(String));
    expect(answers(h).every((a) => a.correct)).toBe(true);
    expect(h.results).toHaveLength(1);
    h.unmount();
  });

  it("refuses a second tap on a counted duck, without answering", async () => {
    const h = open();
    await tapDuck(uncounted(h)[0]);
    await tapDuck(counted(h)[0]);
    expect(counted(h)).toHaveLength(1);
    expect(h.text()).toContain("You already counted that duck.");
    expect(h.koda.count("learning.answered")).toBe(0);
    h.unmount();
  });

  it("never shows the total before the child has counted every duck", async () => {
    const h = open();
    const ducks = uncounted(h);
    for (const duck of ducks.slice(0, -1)) await tapDuck(duck);
    expect(h.text()).not.toContain(`${ducks.length} ducks!`);
    expect(h.koda.count("learning.answered")).toBe(0);
    h.unmount();
  });

  it("finishes with reduced motion on", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    const h = open();
    await countAll(h);
    expect(h.koda.count("learning.answered")).toBe(1);
    h.unmount();
  });

  it("offers Start over only after a tap, and it clears the numbers", async () => {
    const h = open();
    expect(h.buttons().some((b) => /start over/i.test(b))).toBe(false);
    await tapDuck(uncounted(h)[0]);
    await h.press(/start over/i);
    expect(counted(h)).toHaveLength(0);
    h.unmount();
  });
});

describe("Duck Pond switches", () => {
  const numberWords = (h: ActivityHarness) =>
    h.koda.only("speech.say").filter((c) => ["one", "two", "three"].includes(String(c.args[0])));

  it("says each number as it is tapped, and is silent with audio_speech off", async () => {
    const on = open();
    for (const duck of uncounted(on).slice(0, 3)) await tapDuck(duck);
    expect(numberWords(on)).toHaveLength(3);
    on.unmount();
    const off = open({ audio_speech: false });
    for (const duck of uncounted(off).slice(0, 3)) await tapDuck(duck);
    expect(numberWords(off)).toHaveLength(0);
    off.unmount();
  });

  it("counting_badges off: no numbers on the ducks, counting still finishes", async () => {
    const h = open({ counting_badges: false });
    const ducks = uncounted(h);
    await tapDuck(ducks[0]);
    expect(h.screen.queryByText("1", { selector: "[data-badge]" })).toBeNull();
    for (const duck of ducks.slice(1)) await tapDuck(duck);
    await h.settle(3000);
    expect(h.koda.count("learning.answered")).toBe(1);
    h.unmount();
  });

  it("sound_chimes and haptic_feedback off: no pops, no buzz", async () => {
    const h = open({ sound_chimes: false, haptic_feedback: false });
    await tapDuck(uncounted(h)[0]);
    expect(h.koda.only("sound.play").filter((c) => c.args[0] === "pop")).toHaveLength(0);
    expect(h.koda.count("haptics.tap")).toBe(0);
    h.unmount();
  });
});
