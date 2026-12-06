import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ADJECTIVES, ANIMALS, hasDigitRun, isPicked, nicknameChoices } from "./nicknames";

const server = readFileSync(resolve(process.cwd(), "server/app/services/sharing.py"), "utf8");
const pyList = (name: string) => {
  const block = server.slice(server.indexOf(`${name}: tuple[str, ...] = (`));
  return [...block.slice(0, block.indexOf(")")).matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1]);
};

describe("picked names", () => {
  it("uses exactly the server's two lists", () => {
    expect([...ADJECTIVES]).toEqual(pyList("ADJECTIVES"));
    expect([...ANIMALS]).toEqual(pyList("ANIMALS"));
  });

  it("offers different, valid names", () => {
    const names = nicknameChoices(6);
    expect(names).toHaveLength(6);
    expect(new Set(names).size).toBe(6);
    expect(names.every(isPicked)).toBe(true);
  });

  it("knows a picked name from a typed one", () => {
    expect(isPicked("SunnyOtter")).toBe(true);
    expect(isPicked("Thana")).toBe(false);
    expect(isPicked("SunnyOtter2")).toBe(false);
    expect(hasDigitRun("Mia 012345")).toBe(true);
    expect(hasDigitRun("Mia 7")).toBe(false);
  });
});
