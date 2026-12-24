import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AVATARS, avatarGroups, avatarName } from "./avatars";
import { COUNTRY_CODES } from "./countries";
import { CITY_LOOKS } from "../world/city/cityPeople";

const models = "src/assets/models/";

describe("The avatar list", () => {
  it.each(AVATARS.map((a) => a.id))("%s has its three files, a name and a story in both languages, and walks in the City", (id) => {
    const avatar = AVATARS.find((a) => a.id === id)!;
    const stem = id === "bear" ? "koda" : `koda-${id}`;
    for (const file of [`${stem}.glb`, `${stem}-portrait.webp`, `full-body/koda-full-${id}.webp`]) expect(existsSync(models + file), file).toBe(true);
    for (const words of [avatar.name, avatar.story]) {
      expect(words.en).toBeTruthy();
      expect(words.km).toMatch(/[\u1780-\u17ff]/);
    }
    if ("country" in avatar) expect(COUNTRY_CODES).toContain(avatar.country);
    expect(CITY_LOOKS.some((look) => look.avatar === id)).toBe(true);
  });

  it("is the list the server has (if not: npm run avatars)", () => {
    expect(JSON.parse(readFileSync("server/app/avatars.json", "utf8"))).toEqual(AVATARS.map((a) => a.id));
  });

  it("shows the child's own country first, then the Koda friends, then the rest", () => {
    const ids = AVATARS.map((a) => a.id);
    expect(avatarGroups(ids, "KH").map((g) => g.country)).toEqual(["KH", undefined, "IN", "US", "DE"]);
    expect(avatarGroups(ids, "FR").map((g) => g.country)).toEqual([undefined, "KH", "IN", "US", "DE"]);
    expect(avatarGroups(ids, "KH").flatMap((g) => g.avatars).sort()).toEqual([...ids].sort());
    expect(avatarName("srey", "km")).toBe("ថាណា");
  });
});
