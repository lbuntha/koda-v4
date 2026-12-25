import { expect, it, vi } from "vitest";
import { createActor } from "../avatar/actor";
import { createMeeting, type Met, type MeetingNow } from "./meeting";

const friend = (id: string, x: number, z: number, floor = 0): Met => ({ id, x, z, floor });
function meet(motion = true) {
  const koda = createActor({ x: 0, y: 0, z: 0 }, 0, "planted");
  koda.restFacing(0);
  const on = { onMeet: vi.fn(), onAnswer: vi.fn(), onEnd: vi.fn() };
  const meeting = createMeeting({ koda, motion, ...on });
  let top = 0;
  const run = (seconds: number, people: Met[], now: Partial<MeetingNow> = {}) => {
    let waved = false;
    for (let i = 0; i < seconds * 30; i++) {
      top = Math.max(top, koda.step(1 / 30).y);
      waved = (meeting.update(1 / 30, people, { floor: 0, free: true, far: true, ...now })?.by ?? 0) > 0.9 || waved;
    }
    return waved;
  };
  return { koda, meeting, run, ...on, top: () => top };
}

it("Koda hops in surprise, turns to the friend (still showing the child the face) and waves, the friend answers, and Koda turns back", () => {
  const m = meet();
  expect(m.run(1.6, [friend("dara", 3, 0)])).toBe(true);
  expect(m.koda.pose().yaw).toBeCloseTo(0.55, 1);
  expect(m.top()).toBeGreaterThan(0.1);
  expect(m.onMeet).toHaveBeenCalledWith(["dara"]);
  expect(m.onAnswer).toHaveBeenCalledWith("dara", { x: 0, z: 0 });
  m.run(4, [friend("dara", 3, 0)]);
  expect(m.onEnd).toHaveBeenCalledOnce();
  expect(m.koda.pose().yaw).toBeCloseTo(0, 1);
  m.run(20, [friend("dara", 3, 0)]);
  expect(m.onMeet).toHaveBeenCalledOnce(); // not again and again
});

it("greets a full room once, and each friend again on coming beside them", async () => {
  const m = meet();
  const all = [friend("a", 3, 0), friend("b", 4, 1), friend("c", -4, 1), friend("d", 5, 1), friend("up", 1, 0, 1)];
  m.run(4, all);
  expect(m.onMeet.mock.calls[0][0]).toEqual(["a", "b", "c", "d"]);
  expect(m.onAnswer).toHaveBeenCalledTimes(3);
  void m.koda.walkTo({ x: 2, y: 0, z: 0 });
  m.run(5, all);
  expect(m.onMeet.mock.calls[1][0]).toEqual(["a"]);
  expect(m.onMeet).toHaveBeenCalledTimes(2);
});

it("greets who comes back, but never while busy, and across the room only when asked to", () => {
  const m = meet();
  m.run(2, [friend("a", 3, 0)], { free: false });
  m.run(2, [friend("a", 3, 0)], { far: false });
  expect(m.onMeet).not.toHaveBeenCalled();
  m.run(4, [friend("a", 3, 0)]);
  m.run(5, []); // the internet dropped for a moment
  m.run(4, [friend("a", 3, 0)]);
  expect(m.onMeet).toHaveBeenCalledTimes(1);
  m.run(25, []);
  m.run(4, [friend("a", 3, 0)]);
  expect(m.onMeet).toHaveBeenCalledTimes(2);
  m.meeting.greet("a");
  m.run(1, [friend("a", 3, 0)]);
  expect(m.onMeet).toHaveBeenCalledTimes(3);
});

it("a new errand ends the hello at once, and on a seat Koda stays put", () => {
  const m = meet();
  m.run(1, [friend("a", 3, 0)]);
  void m.koda.walkTo({ x: -2, y: 0, z: 0 });
  m.run(0.2, [friend("a", 3, 0)]);
  expect(m.onEnd).toHaveBeenCalledOnce();
  const s = meet();
  expect(s.run(1.5, [friend("a", 1, 0)], { seated: true, far: false })).toBe(true);
  expect(s.top()).toBe(0);
  expect(s.koda.pose().yaw).toBe(0);
});

it("with reduced motion the words come, without the jumping", () => {
  const m = meet(false);
  expect(m.run(2, [friend("a", 3, 0)])).toBe(false);
  expect(m.onMeet).toHaveBeenCalledOnce();
  expect(m.top()).toBe(0);
});
