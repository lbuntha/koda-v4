import { expect, it } from "vitest";
import { roomPaint } from "./houseState";

it("paints the bedroom as the house until the child chooses its own colour", () => {
  expect(roomPaint({ paint: {} }, "bedroom")).toBeUndefined();
  expect(roomPaint({ paint: {}, out: "sky" }, "bedroom")).toBe("sky");
  expect(roomPaint({ paint: { bedroom: "red" }, out: "sky" }, "bedroom")).toBe("red");
  /* The other rooms start in their own colours, whatever the house wears. */
  expect(roomPaint({ paint: {}, out: "sky" }, "living")).toBe("green");
});
