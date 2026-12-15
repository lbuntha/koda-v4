import { describe, expect, it } from "vitest";
import { difficultyLevel } from "../skills/difficulty";
import { SKILLS } from "../skills/registry";
import type { Lesson } from "../skills/types";
import course from "./course.json";
import { VISUAL_TWINS } from "./visualTwin";

const entries = SKILLS.flatMap(({ manifest, lessons }) =>
  lessons.map(lesson => [`${manifest.id}/${lesson.id}`, lesson] as const),
);
const catalog = new Map<string, Lesson>(entries);

describe("bundled learning content", () => {
  it("orders challenge independently of practice mode", () => {
    expect(["Easy", "Medium", "Hard", "Advanced", "Expert"].map(difficultyLevel)).toEqual([1, 2, 3, 4, 5]);
    expect(difficultyLevel("Practice")).toBeUndefined();
    expect(difficultyLevel(undefined)).toBeUndefined();
  });

  it("registers every bundled lesson file", () => {
    const files = import.meta.glob("../skills/*/lessons.json");
    const registered = SKILLS.map(({ manifest }) => `../skills/${manifest.id}/lessons.json`);
    expect(Object.keys(files).sort()).toEqual(registered.sort());
  });

  it("gives each lesson an unambiguous reference and explicit learning metadata", () => {
    const seen = new Set<string>();
    const concepts = new Set(entries.map(([, lesson]) => lesson.conceptKey));
    for (const [ref, lesson] of entries) {
      expect(ref).toMatch(/^[^/\s]+\/[^/\s]+$/);
      expect(lesson.id, ref).toBeTruthy();
      expect(seen.has(ref), `duplicate lesson ${ref}`).toBe(false);
      seen.add(ref);
      expect(difficultyLevel(lesson.difficulty), ref).toBeDefined();
      expect(lesson.conceptKey, ref).toMatch(/^\S+$/);
      expect(Array.isArray(lesson.requires), ref).toBe(true);
      for (const key of lesson.requires ?? []) {
        expect(concepts.has(key), `${ref} requires unknown concept ${key}`).toBe(true);
      }
    }
  });

  it("offers a path through the full course in authored order", () => {
    const seen = new Set<string>();
    const taught = new Set<string>();
    for (const unit of course.units) {
      for (const ref of unit.lessons) {
        const lesson = catalog.get(ref);
        expect(lesson, `${unit.id} references missing lesson ${ref}`).toBeDefined();
        expect(seen.has(ref), `duplicate course entry ${ref}`).toBe(false);
        seen.add(ref);
        // A practice lesson can require its own concept after an introduction.
        for (const key of lesson?.requires ?? []) {
          expect(taught.has(key), `${ref} precedes its prerequisite ${key}`).toBe(true);
        }
        if (lesson?.conceptKey) taught.add(lesson.conceptKey);
      }
    }
  });

  it("keeps each 3D twin aligned with its original concept", () => {
    for (const [base, twin] of Object.entries(VISUAL_TWINS)) {
      const variants = SKILLS.find(skill => skill.manifest.id === twin)?.lessons;
      expect(variants?.length, twin).toBeGreaterThan(0);
      for (const lesson of variants ?? []) {
        const ref = `${base}/${lesson.id}`;
        expect(catalog.get(ref)?.conceptKey, ref).toBe(lesson.conceptKey);
      }
    }
  });
});
