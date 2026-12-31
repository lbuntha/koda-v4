import { describe, expect, it } from "vitest";

import { CHILD_SETTINGS_DEFAULTS, ChildSettingsAPI, type ChildSettings } from "./childSettings";
import { studyCallDue } from "./studyCall";

/** A Wednesday, at five in the afternoon. */
const FIVE = new Date(2026, 11, 30, 17, 0);
const due = (patch: Partial<ChildSettings>, over = {}) =>
  studyCallDue({ settings: { ...CHILD_SETTINGS_DEFAULTS, ...patch }, now: FIVE, studied: false, quietUntil: 0, ...over });

describe("the child's study call", () => {
  it("comes at the parent's hour, and not before or without one", () => {
    expect(due({ reminderHour: 17 })).toBe(true);
    expect(due({ reminderHour: 18 })).toBe(false);
    expect(due({ reminderHour: null })).toBe(false);
    expect(due({})).toBe(false);
  });

  it("keeps to the chosen days", () => {
    expect(due({ reminderHour: 17, reminderDays: [2] })).toBe(true);
    expect(due({ reminderHour: 17, reminderDays: [0, 5] })).toBe(false);
  });

  it("stays away once the child has studied, or for ten minutes", () => {
    expect(due({ reminderHour: 17 }, { studied: true })).toBe(false);
    expect(due({ reminderHour: 17 }, { quietUntil: FIVE.getTime() + 1 })).toBe(false);
  });

  it("reads back only real days, and every day as none", () => {
    expect(ChildSettingsAPI.set("l_a", { reminderDays: [9, 2, 0, 2] }).reminderDays).toEqual([0, 2]);
    expect(ChildSettingsAPI.set("l_a", { reminderDays: [0, 1, 2, 3, 4, 5, 6] }).reminderDays).toBeUndefined();
  });
});
