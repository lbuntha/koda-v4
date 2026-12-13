import * as three from "three";
import { describe, expect, it } from "vitest";
import { buildDoor } from "./door";

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("door turns", () => {
  it("first come, first served: the next goes when the first is through", async () => {
    const door = buildDoor(three, {}, true);
    const order: string[] = [];
    void door.claim("neighbour").then(() => order.push("neighbour"));
    void door.claim("koda").then(() => order.push("koda"));
    await flush();
    expect(order).toEqual(["neighbour"]);
    expect(door.ahead("koda")).toBe(1);
    door.release("neighbour");
    await flush();
    expect(order).toEqual(["neighbour", "koda"]);
  });

  it("stays open while someone is in line, and an open door opens at once", async () => {
    const door = buildDoor(three, {}, true);
    const opened = door.open();
    for (let i = 0; i < 120; i++) door.update(1 / 60);
    await opened;
    void door.claim("koda");
    await door.close();
    for (let i = 0; i < 60; i++) door.update(1 / 60);
    expect(door.openness).toBeGreaterThan(0.8);
    let again = false;
    void door.open().then(() => (again = true));
    await flush();
    expect(again).toBe(true);
  });
});
