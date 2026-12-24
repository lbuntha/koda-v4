import * as three from "three";
import { expect, it, vi } from "vitest";
import { createRoomKit } from "../house/roomKit";
import { createMotions } from "../motion/motions";
import { buildOpenBook } from "../props/readingNook";
import { createBookHands, handsOf, readingHold } from "./bookHands";

const setup = (motion = true) => {
  const scene = new three.Scene();
  const avatar = new three.Group();
  scene.add(avatar);
  const book = buildOpenBook(createRoomKit(three, scene, motion, createMotions(motion)));
  const paws = createBookHands(three, avatar, book, motion);
  const run = (seconds: number, now = { sitting: false, reading: false, lookingUp: false }) => {
    let grip = paws.update(0, now);
    for (let i = 0; i < seconds * 30; i++) {
      book.update(1 / 30);
      grip = paws.update(1 / 30, now);
    }
    return grip;
  };
  return { avatar, book, paws, run };
};
const reading = { sitting: true, reading: true, lookingUp: false };

it("reaches for the book, lifts it off the shelf only when the paw is there, and brings it to the chest", async () => {
  const { book, paws, run } = setup();
  const lifted = vi.fn();
  const there = vi.fn();
  const shelf = new three.Vector3(0.1, 1.2, 0.7);
  void paws.take(shelf, Math.PI, lifted).then(there);
  run(0.4);
  expect(lifted).not.toHaveBeenCalled();
  expect(book.root.visible).toBe(false);
  run(0.14);
  expect(lifted).toHaveBeenCalledTimes(1);
  expect(book.root.visible).toBe(true);
  expect(new three.Box3().setFromObject(book.root).getCenter(new three.Vector3()).distanceTo(shelf)).toBeLessThan(0.15); // from its own place
  expect(run(1.2).by).toBe(1);
  await Promise.resolve();
  expect(there).toHaveBeenCalled();
  const middle = new three.Box3().setFromObject(book.root).getCenter(new three.Vector3());
  expect(Math.abs(middle.x)).toBeLessThan(0.05);
  expect(middle.z).toBeLessThan(0.45);
});

it("puts it back the same way: up to its place, and it stands there again", async () => {
  const { book, paws, run } = setup();
  paws.give(true);
  run(1);
  const left = vi.fn();
  const done = vi.fn();
  void paws.putBack(new three.Vector3(0.1, 1.2, 0.7), Math.PI, left).then(done);
  run(0.6);
  expect(left).not.toHaveBeenCalled();
  expect(book.root.visible).toBe(true);
  run(0.6);
  expect(left).toHaveBeenCalledTimes(1);
  expect(book.root.visible).toBe(false);
  expect(run(1).by).toBe(0);
  await Promise.resolve();
  expect(done).toHaveBeenCalled();
});

it("opens on the lap, then is held up by its two edges; shut again for a rest", () => {
  const { avatar, book, paws, run } = setup();
  paws.give(true);
  expect(run(1).open).toBe(0);
  expect(run(0.5, reading)).toMatchObject({ up: 0 });
  expect(run(2, reading)).toMatchObject({ open: 1, up: 1 });
  const box = new three.Box3().setFromObject(book.root);
  const { span } = readingHold(handsOf(three, avatar), 1);
  expect(box.max.x - box.min.x).toBeGreaterThan(span - 0.12);
  expect(run(1, { ...reading, lookingUp: true }).up).toBe(0);
  expect(run(2, { ...reading, reading: false }).open).toBe(0);
});

it("turns the page with one paw while the other holds on", () => {
  const { book, paws, run } = setup();
  paws.give(true);
  const [left, right] = run(3, reading).arms;
  book.turn();
  const mid = run(0.4, reading).arms;
  expect(mid[0].z).toBeGreaterThan(left.z + 0.2);
  expect(mid[1]).toEqual(right);
  expect(run(1, reading).arms[0]).toEqual(left);
});

it("goes back a page with the other paw", () => {
  const { book, paws, run } = setup();
  paws.give(true);
  const [left, right] = run(3, reading).arms;
  book.turn(true);
  const mid = run(0.4, reading).arms;
  expect(mid[1].z).toBeLessThan(right.z - 0.2);
  expect(mid[0]).toEqual(left);
});

it("with less motion asked for the book is simply in the paws; given up, it is gone", async () => {
  const { book, paws, run } = setup(false);
  await paws.take(new three.Vector3(0, 1, 1), 0);
  expect(run(0.1, reading)).toMatchObject({ by: 1, open: 1, up: 1 });
  paws.give(false);
  expect(run(0.1).by).toBe(0);
  expect(book.root.visible).toBe(false);
});
