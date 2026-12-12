import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { skill } from ".";

/*
 * Played the way a child plays, on the flat pond (jsdom has no WebGL, which is
 * also what an old phone gets): tap each duck once.
 */

async function open(features?: Record<string, boolean>) {
  // The way in (gate puzzle) has its own tests below; these start at the place.
  const h = renderActivity(skill.activities.count, { settings: { praiseMs: 0 }, features: { adventure_trail: false, ...features } });
  await h.press("Let's start!");
  return h;
}

const uncounted = (h: ActivityHarness) => h.screen.queryAllByRole("button", { name: /^Duck \d+$/ });
const counted = (h: ActivityHarness) => h.screen.queryAllByRole("button", { name: /^Duck, counted \d+$/ });

async function tapDuck(el: HTMLElement) {
  await act(async () => el.click());
}

/** Count every duck on screen, then let the round move on. Returns how many there were. */
async function countAll(h: ActivityHarness): Promise<number> {
  const ducks = uncounted(h);
  for (const duck of ducks) await tapDuck(duck);
  await h.settle(1500);
  return ducks.length;
}

const answers = (h: ActivityHarness) => h.koda.only("learning.answered").map((c) => c.args[0] as { expected?: string; correct?: boolean });

afterEach(() => vi.unstubAllGlobals());

describe("Duck Pond", () => {
  it("plays a whole round: each duck tapped once, every answer is the duck count", async () => {
    const h = await open();
    const seen: number[] = [];
    for (let q = 0; q < 5; q++) seen.push(await countAll(h));
    expect(seen.every((n) => n >= 3 && n <= 6)).toBe(true);
    expect(answers(h).map((a) => a.expected)).toEqual(seen.map(String));
    expect(answers(h).every((a) => a.correct)).toBe(true);
    expect(h.results).toHaveLength(1);
    h.unmount();
  }, 45_000);

  it("refuses a second tap on a counted duck, without answering", async () => {
    const h = await open();
    await tapDuck(uncounted(h)[0]);
    await tapDuck(counted(h)[0]);
    expect(counted(h)).toHaveLength(1);
    expect(h.text()).toContain("You already counted that duck.");
    expect(h.koda.count("learning.answered")).toBe(0);
    h.unmount();
  });

  it("never shows the total before the child has counted every duck", async () => {
    const h = await open();
    const ducks = uncounted(h);
    for (const duck of ducks.slice(0, -1)) await tapDuck(duck);
    expect(h.text()).not.toContain(`${ducks.length} ducks!`);
    expect(h.koda.count("learning.answered")).toBe(0);
    h.unmount();
  });

  it("finishes with reduced motion on", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    const h = await open();
    await countAll(h);
    expect(h.koda.count("learning.answered")).toBe(1);
    h.unmount();
  });

  it("offers Start over only after a tap, and it clears the numbers", async () => {
    const h = await open();
    expect(h.buttons().some((b) => /start over/i.test(b))).toBe(false);
    await tapDuck(uncounted(h)[0]);
    await h.press(/start over/i);
    expect(counted(h)).toHaveLength(0);
    h.unmount();
  });
});

describe("the start screen", () => {
  it("shows how to play, says the instruction, and holds the ducks until Start", async () => {
    const h = renderActivity(skill.activities.count, { settings: { praiseMs: 0 }, features: { adventure_trail: false } });
    expect(h.screen.getByRole("dialog")).toBeTruthy();
    expect(h.text()).toContain("Tap each duck once.");
    expect(h.koda.count("speech.say")).toBeGreaterThan(0);
    await tapDuck(h.screen.getAllByRole("button", { name: /^Duck \d+$/ })[0]);
    expect(counted(h)).toHaveLength(0);
    await h.press("Let's start!");
    expect(h.screen.queryByRole("dialog")).toBeNull();
    await tapDuck(uncounted(h)[0]);
    expect(counted(h)).toHaveLength(1);
    h.unmount();
  });
});

describe("Duck Pond switches", () => {
  const numberWords = (h: ActivityHarness) =>
    h.koda.only("speech.say").filter((c) => ["one", "two", "three"].includes(String(c.args[0])));

  it("says each number as it is tapped, and is silent with audio_speech off", async () => {
    const on = await open();
    for (const duck of uncounted(on).slice(0, 3)) await tapDuck(duck);
    expect(numberWords(on)).toHaveLength(3);
    on.unmount();
    const off = await open({ audio_speech: false });
    for (const duck of uncounted(off).slice(0, 3)) await tapDuck(duck);
    expect(numberWords(off)).toHaveLength(0);
    off.unmount();
  });

  it("counting_badges off: no numbers on the ducks, counting still finishes", async () => {
    const h = await open({ counting_badges: false });
    const ducks = uncounted(h);
    await tapDuck(ducks[0]);
    expect(h.screen.queryByText("1", { selector: "[data-badge]" })).toBeNull();
    for (const duck of ducks.slice(1)) await tapDuck(duck);
    await h.settle(1500);
    expect(h.koda.count("learning.answered")).toBe(1);
    h.unmount();
  });

  it("sound_chimes and haptic_feedback off: no pops, no buzz", async () => {
    const h = await open({ sound_chimes: false, haptic_feedback: false });
    await tapDuck(uncounted(h)[0]);
    expect(h.koda.only("sound.play").filter((c) => c.args[0] === "pop")).toHaveLength(0);
    expect(h.koda.count("haptics.tap")).toBe(0);
    h.unmount();
  });
});

describe("the gate puzzle before Duck Pond", () => {
  it("stepping stones: tap each stone once, a repeat is refused, then the place opens", async () => {
    const h = renderActivity(skill.activities.count, { settings: { praiseMs: 0 } });
    expect(h.text()).toContain("Tap each stone once to cross the stream!");
    expect(h.screen.queryByRole("dialog")).toBeNull();
    const stones = h.screen.getAllByRole("button", { name: /^Stone \d+$/ });
    expect(stones.length).toBeGreaterThanOrEqual(3);
    await tapDuck(stones[0]);
    await tapDuck(h.screen.getByRole("button", { name: "Stone, counted 1" }));
    expect(h.text()).toContain("You already counted that stone.");
    for (const stone of h.screen.getAllByRole("button", { name: /^Stone \d+$/ })) await tapDuck(stone);
    await h.settle(500);
    expect(h.koda.only("speech.say").map((c) => String(c.args[0]))).toContain(`${stones.length} stones! Let's cross.`);
    expect(h.screen.getByRole("dialog")).toBeTruthy();
    expect(h.koda.count("learning.answered")).toBe(0);
    h.unmount();
  });

  it("the parent switch adventure_trail off goes straight to the instruction card", () => {
    const h = renderActivity(skill.activities.count, { features: { adventure_trail: false } });
    expect(h.screen.queryAllByRole("button", { name: /^Stone \d+$/ })).toHaveLength(0);
    expect(h.screen.getByRole("dialog")).toBeTruthy();
    h.unmount();
  });
});
