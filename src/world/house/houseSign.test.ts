import * as three from "three";
import { expect, it } from "vitest";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import { createHouseSign, type HouseSign } from "./houseSign";

const lines: HouseSign["lines"] = ["Built with", "14", "lessons"];
const lessons = { title: "14 lessons", subjects: [{ picture: "discovery-math", count: "9" }, { picture: "discovery-science", count: "5" }] };
const board = () => createHouseSign(createRoomKit(three, new three.Group(), true, createMotions(true)));

it("opens on a tap, folds by the eye in its corner, and the small plate brings it back", () => {
  const sign = board();
  sign.show({ lines, lessons }, 2);
  expect([...sign.targets.keys()]).toEqual(["sign", "sign:hide"]);
  sign.show({ lines, lessons, folded: "14" }, 2);
  expect([...sign.targets.keys()]).toEqual(["sign"]);
  const height = new three.Box3().setFromObject(sign.root).max.y;
  expect(height).toBeLessThan(1.4);
  sign.show({ lines, lessons }, 2);
  expect(sign.targets.has("sign:hide")).toBe(true);
});

it("with only words there is nothing to hide, and the same board is not drawn twice", () => {
  const sign = board();
  sign.show({ lines }, 1);
  expect([...sign.targets.keys()]).toEqual(["sign"]);
  const drawn = sign.root.children[0];
  sign.show({ lines: [...lines] }, 1);
  expect(sign.root.children[0]).toBe(drawn);
});

it("shows today's plan first, can be folded, and lets go of what moved", () => {
  const motions = createMotions(true);
  const sign = createHouseSign(createRoomKit(three, new three.Group(), true, motions));
  const plan = { key: "a|1", title: "Today's plan", steps: [true, false], next: 1, count: "1/2" };
  sign.show({ lines, lessons, plan }, 2);
  expect([...sign.targets.keys()]).toEqual(["sign", "sign:hide"]);
  sign.show({ lines, plan, folded: "1/2" }, 2);
  expect([...sign.targets.keys()]).toEqual(["sign"]);
  sign.dispose();
  expect(motions.size).toBe(0);
});
