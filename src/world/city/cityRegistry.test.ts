import { classicV2 } from "./classicV2";
import { describe, expect, it } from "vitest";
import { classic } from "./classic";
import { crossingGeometry } from "./cityLayout";
import { createCityRegistry, resolveCity, validateCity } from "./cityRegistry";
import { CITY, CITY_PLACES } from "./places";

describe("city registry", () => {
  it("resolves registered revisions and falls back to Classic for invalid selections", () => {
    const sample = { ...classic, id: "sample", revision: 2 };
    const resolve = createCityRegistry(classic, sample);
    expect(CITY).toBe(import.meta.env.VITE_CITY_CLASSIC_REVISION === "2" ? classicV2 : classic);
    expect(resolveCity("classic", 1)).toBe(CITY);
    expect(resolve("sample")).toBe(sample);
    expect(resolve("sample", 2)).toBe(sample);
    expect(resolve("sample", 1)).toBe(classic);
    expect(resolve("missing")).toBe(classic);
    expect(resolve({})).toBe(classic);
  });

  it("rejects conflicting IDs, invalid references and unsupported versions", () => {
    const [first, second, ...rest] = classic.buildings;
    expect(() => createCityRegistry(classic, classic)).toThrow(/Duplicate city/);
    expect(() => validateCity({ ...classic, schemaVersion: 2 })).toThrow(/Unsupported/);
    expect(() => validateCity({ ...classic, revision: 0 })).toThrow(/revision/);
    expect(() => validateCity({ ...classic, buildings: [first, first] })).toThrow(/Duplicate building/);
    expect(() => validateCity({ ...classic, buildings: [first, { ...second, activity: first.activity }] })).toThrow(/Duplicate activity/);
    expect(() => validateCity({ ...classic, buildings: rest })).toThrow(/Missing activity/);
    expect(() => validateCity({ ...classic, buildings: [{ ...first, activity: "missing" as never }] })).toThrow(/Unknown activity/);
  });

  it("preserves the original water boundaries and deck", () => {
    const { water, crossings } = crossingGeometry(classicV2.terrain);
    expect(water).toEqual({ minX: 56, maxX: 64, minZ: -110, maxZ: 90 });
    expect(crossings[0]).toMatchObject({ z: 6, span: 9.2, width: 2.4, surfaceY: 0.51 });
  });

  it("retains every Classic label and action", () => {
    expect(CITY_PLACES).toHaveLength(13);
    for (const place of CITY_PLACES) expect(place.label).toBe(`world.city.place.${place.id}`);
    expect(Object.fromEntries(CITY_PLACES.map((p) => [p.id, p.opens]))).toEqual({
      home: { kind: "home" }, school: { kind: "learn" }, library: { kind: "books" },
      science: { kind: "subject", subject: "science" }, art: { kind: "trace" },
      shop: { kind: "shop" }, community: { kind: "friends" }, cityhall: { kind: "missions" },
      funpark: { kind: "games" }, adventure: { kind: "skill", skill: "counting-adventure" },
      cafe: { kind: "soon" }, sports: { kind: "soon" }, ai: { kind: "soon" },
    });
  });
});
