import { beforeEach, describe, expect, it } from "vitest";
import { chooseHomeView, homeIs3D, homeViewChoice } from "./homeView";

beforeEach(() => localStorage.clear());

describe("Koda's room as the child's Home", () => {
  const on = { childLayout: true, setting: true, webgl: true, choice: null } as const;
  it("is the room for a child when the Admin switch is on and the phone can draw 3D", () => {
    expect(homeIs3D(on)).toBe(true);
    expect(homeIs3D({ ...on, choice: "room" })).toBe(true);
  });
  it("stays the usual Home for parents, with the switch off, without 3D, or when plain view was chosen", () => {
    expect(homeIs3D({ ...on, childLayout: false })).toBe(false);
    expect(homeIs3D({ ...on, setting: false })).toBe(false);
    expect(homeIs3D({ ...on, setting: undefined })).toBe(false);
    expect(homeIs3D({ ...on, webgl: false })).toBe(false);
    expect(homeIs3D({ ...on, choice: "plain" })).toBe(false);
  });
  it("remembers the choice per child on this device", () => {
    expect(homeViewChoice("mia")).toBeNull();
    chooseHomeView("mia", "plain");
    expect(homeViewChoice("mia")).toBe("plain");
    expect(homeViewChoice("tom")).toBeNull();
    localStorage.setItem("koda.home.view.tom", "sideways");
    expect(homeViewChoice("tom")).toBeNull();
  });
});
