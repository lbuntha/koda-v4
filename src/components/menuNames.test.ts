import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import sidebarNav from "../data/sidebarNav.json";
import en from "../lib/i18n/locales/en.json";
import km from "../lib/i18n/locales/km.json";

/**
 * A page has one name. `nav.<id>` is where it is written; what the server seeds
 * and what the app shows before the server answers must say the same.
 */
const names = en.nav as Record<string, string>;
const khmer = km.nav as Record<string, string>;
const seeded = [...readFileSync("server/app/menu_defaults.py", "utf8").matchAll(/"itemId": "([^"]+)", "label": "([^"]+)"/g)];

describe("menu names", () => {
  it("are the same from the server, the app and the page", () => {
    expect(seeded.length).toBeGreaterThan(25);
    for (const [, id, label] of seeded) expect([id, label]).toEqual([id, names[id]]);
    for (const item of sidebarNav.sections.flatMap((s) => s.items)) expect([item.id, item.label]).toEqual([item.id, names[item.id]]);
  });

  it("are all in Khmer too", () => {
    expect(seeded.map(([, id]) => id).filter((id) => !khmer[id])).toEqual([]);
  });

  it("are never typed in capitals: the look does that", () => {
    expect(seeded.filter(([, , label]) => label === label.toUpperCase())).toEqual([]);
  });
});
