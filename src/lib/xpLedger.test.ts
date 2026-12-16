import { beforeEach, describe, expect, it } from "vitest";
import { XpLedger } from "./xpLedger";
import { biggerCounter } from "./sync/kinds";
import { learnerId as deviceId } from "./learning/learningLog";
import { Outbox } from "./sync/outbox";

/*
 * XP as one grow-only counter per device. The case this exists for: a phone and
 * a tablet both earning offline used to sync to max(phone, tablet), losing the
 * smaller one's XP. Here every device's counter adds up.
 */

const COUNTER = "koda_xp_device_v1";
const otherDevice = (learner: string, total: number, days: Record<string, number> = {}) =>
  localStorage.setItem(`${COUNTER}__${learner}:tablet-1`, JSON.stringify({ total, days }));

beforeEach(() => localStorage.clear());

describe("the XP ledger", () => {
  it("counts an active day once across devices and keeps siblings separate", () => {
    XpLedger.add("mia", 3, "2026-12-14");
    otherDevice("mia", 12, { "2026-12-14": 8, "2026-12-15": 4, "2026-12-16": 0 });
    otherDevice("sam", 5, { "2026-12-13": 5 });
    expect(XpLedger.activeDays("mia").sort()).toEqual(["2026-12-14", "2026-12-15"]);
  });

  it("starts from what the device held before counters, frozen once", () => {
    localStorage.setItem("koda_learner_progress_v1__mia", JSON.stringify({ xp: 1000 }));
    expect(XpLedger.total("mia")).toBe(1000);
    // A later write of the record (the display copy) must not move the baseline.
    localStorage.setItem("koda_learner_progress_v1__mia", JSON.stringify({ xp: 1234 }));
    expect(XpLedger.total("mia")).toBe(1000);
  });

  it("adds this device's XP and another device's instead of keeping the larger", () => {
    localStorage.setItem("koda_learner_progress_v1__mia", JSON.stringify({ xp: 1000 }));
    XpLedger.add("mia", 50, "2026-12-01"); // the phone, offline
    otherDevice("mia", 30, { "2026-12-01": 30 }); // the tablet's counter, pulled
    expect(XpLedger.total("mia")).toBe(1080);
    expect(XpLedger.today("mia", "2026-12-01")).toBe(80);
  });

  it("takes the server's baseline over its own guess once it has heard it", () => {
    localStorage.setItem("koda_learner_progress_v1__mia", JSON.stringify({ xp: 700 }));
    XpLedger.add("mia", 10, "2026-12-01");
    localStorage.setItem("koda_xp_baseline_v1__mia", JSON.stringify({ xp: 900, since: "2026-12-01" }));
    expect(XpLedger.total("mia")).toBe(910);
  });

  it("queues its counter as one document that carries the old total", () => {
    localStorage.setItem("koda_learner_progress_v1__mia", JSON.stringify({ xp: 400 }));
    XpLedger.add("mia", 10, "2026-12-01");
    XpLedger.add("mia", 5, "2026-12-01");
    const mine = Outbox.peekMutations(50).filter((m) => m.kind === "xpDevice");
    expect(mine).toHaveLength(1);
    expect(mine[0].key).toBe(`mia:${deviceId}`);
    expect(mine[0].body).toMatchObject({ total: 15, days: { "2026-12-01": 15 }, legacyXp: 400 });
  });

  it("keeps learners apart and ignores awards that are not XP", () => {
    XpLedger.add("mia", 10, "2026-12-01");
    XpLedger.add("leo", 0, "2026-12-01");
    XpLedger.add("leo", -5, "2026-12-01");
    expect(XpLedger.total("mia")).toBe(10);
    expect(XpLedger.total("leo")).toBe(0);
  });

  it("never lets an older pulled copy of a counter take XP off", () => {
    const merged = biggerCounter(
      { total: 50, days: { "2026-12-01": 50 }, legacyXp: 1000 },
      { total: 20, days: { "2026-12-01": 20, "2026-11-30": 4 } },
    );
    expect(merged).toEqual({ total: 50, days: { "2026-12-01": 50, "2026-11-30": 4 }, legacyXp: 1000 });
  });

  it("tells listeners about its own awards and about counters landing from elsewhere", () => {
    let heard = 0;
    const off = XpLedger.subscribe(() => (heard += 1));
    XpLedger.add("mia", 3, "2026-12-01");
    window.dispatchEvent(new StorageEvent("storage", { key: `${COUNTER}__mia:tablet-1` }));
    window.dispatchEvent(new StorageEvent("storage", { key: "koda_something_else" }));
    off();
    XpLedger.add("mia", 3, "2026-12-01");
    expect(heard).toBe(2);
  });
});
