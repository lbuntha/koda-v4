import { describe, expect, it } from "vitest";

import { LEARNER_TABS, learnerItems, splitTabs, withoutLeaderboardBesideFriends, withCounts } from "./navRecord";

/**
 * The sidebar draws the menu record, not its own opinion of it.
 *
 * Three entries used to be rewritten on the way past — System's label forced,
 * Learn's and Art's badges replaced with counts — so anything saved for them on
 * the Menu screen was thrown away before it reached the rail. Live counts are
 * still worth having, so the record asks for one with a placeholder instead.
 */
describe("badges and labels coming from the menu record", () => {
  const counts = { lessons: 15, art: 11 };

  it("fills a placeholder with the live count", () => {
    expect(withCounts("{lessons} Levels", counts)).toBe("15 Levels");
    expect(withCounts("{art} SVG", counts)).toBe("11 SVG");
  });

  it("leaves wording the record chose exactly as it is", () => {
    expect(withCounts("All skills", counts)).toBe("All skills");
    expect(withCounts("Pathway", counts)).toBe("Pathway");
  });

  it("keeps an absent badge absent rather than inventing one", () => {
    expect(withCounts(undefined, counts)).toBeUndefined();
    expect(withCounts(null, counts)).toBeNull();
  });

  it("replaces every occurrence, so a badge may name a count twice", () => {
    expect(withCounts("{lessons} of {lessons}", counts)).toBe("15 of 15");
  });
});

/**
 * Which destinations the phone's tab bar carries.
 *
 * The four are named rather than taken off the top of the menu record —
 * otherwise an operator adding Users, Roles and Devices to the menu quietly
 * pushes Learn off the bar on every phone in the family. What the four leave
 * out is not lost: Settings lists it.
 */
describe("splitting a menu into tabs and everywhere else", () => {
  const item = (id: string) => ({ id, label: id, icon: id });

  it("gives a family Home, Learn and Settings, in that order", () => {
    const { primary, overflow } = splitTabs([
      item("settings"),
      item("children"),
      item("leaderboard"),
      item("users"),
      item("game"),
      item("home"),
      item("profile"),
    ]);

    expect(primary.map((i) => i.id)).toEqual(["home", "game", "settings"]);
    expect(overflow.map((i) => i.id)).toEqual(["children", "leaderboard", "users", "profile"]);
  });

  it("keeps Profile off the bar and reachable from Settings", () => {
    const { primary, overflow } = splitTabs([item("home"), item("game"), item("profile"), item("settings")]);

    expect(primary.map((i) => i.id)).not.toContain("profile");
    expect(overflow.map((i) => i.id)).toEqual(["profile"]);
  });

  it("makes Billing a direct tab when the account's menu includes it", () => {
    const { primary, overflow } = splitTabs([item("home"), item("game"), item("family-billing"), item("settings")]);
    expect(primary.map((i) => i.id)).toEqual(["home", "game", "family-billing", "settings"]);
    expect(overflow).toEqual([]);
  });

  it("keeps the leaderboard off the bar and reachable from Settings", () => {
    const { primary, overflow } = splitTabs([
      item("home"),
      item("game"),
      item("leaderboard"),
      item("profile"),
      item("settings"),
    ]);

    expect(primary.map((i) => i.id)).toEqual(["home", "game", "settings"]);
    expect(primary).toHaveLength(3);
    expect(overflow.map((i) => i.id)).toEqual(["leaderboard", "profile"]);
  });

  it("keeps an admin's extra destinations off the bar, in record order", () => {
    const { primary, overflow } = splitTabs([
      item("home"),
      item("game"),
      item("profile"),
      item("leaderboard"),
      item("skills"),
      item("assets"),
      item("users"),
      item("children"),
      item("settings"),
    ]);

    expect(primary.map((i) => i.id)).toEqual(["home", "game", "settings"]);
    expect(overflow.map((i) => i.id)).toEqual(["profile", "leaderboard", "skills", "assets", "users", "children"]);
  });

  it("never invents a tab the record does not carry", () => {
    const { primary, overflow } = splitTabs([item("home"), item("game")]);

    expect(primary.map((i) => i.id)).toEqual(["home", "game"]);
    expect(overflow).toEqual([]);
  });
});

/**
 * A learner's own shell: Home, Learn, Collections and Friends, as the owner's
 * mockup draws them, on the phone bar and the laptop rail alike.
 */
describe("a learner's four places", () => {
  const item = (id: string) => ({ id, label: id, icon: id });
  const menu = ["settings", "profile", "friends", "game", "leaderboard", "collections", "home"].map(item);

  it("names the four in the mockup's order", () => {
    expect([...LEARNER_TABS]).toEqual(["home", "game", "collections", "friends"]);
  });

  it("puts those four on a learner's bar, then the Leaderboard (a phone hides it in CSS)", () => {
    expect(splitTabs(menu, { learner: true }).primary.map((i) => i.id)).toEqual(["home", "game", "collections", "friends", "leaderboard"]);
  });

  it("lists only those four in a learner's rail, in order", () => {
    expect(learnerItems(menu).map((i) => i.id)).toEqual(["home", "game", "collections", "friends"]);
  });

  it("names the four in the app's own words, whatever a stored row says", () => {
    const shouted = [{ id: "home", label: "HOME", icon: "home" }, { id: "game", label: "LEARN", icon: "game" }];
    const words: Record<string, string> = { "nav.home": "Home", "nav.game": "Discovery" };
    expect(learnerItems(shouted, (key) => words[key]).map((i) => i.label)).toEqual(["Home", "Discovery"]);
  });

  it("leaves an adult's bar as it was", () => {
    expect(splitTabs(menu).primary.map((i) => i.id)).toEqual(["home", "game", "settings"]);
  });

  it("drops Leaderboard where Friends is shown, since Friends holds it", () => {
    expect(withoutLeaderboardBesideFriends(menu).map((i) => i.id)).not.toContain("leaderboard");
    expect(withoutLeaderboardBesideFriends([item("home"), item("leaderboard")]).map((i) => i.id)).toEqual(["home", "leaderboard"]);
  });

  it("adds Activities to a learner's rail and tablet bar, after the four", () => {
    const rows = [item("home"), item("game"), item("collections"), item("friends"), item("activities")];
    expect(learnerItems(rows, undefined, { rail: true }).map((i) => i.id)).toEqual(["home", "game", "collections", "friends", "activities"]);
    expect(learnerItems(rows).map((i) => i.id)).toEqual(["home", "game", "collections", "friends"]);
  });
});
