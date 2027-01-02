import { useEffect, useState } from "react";
import { autoTest, needsAutoTest } from "./autoTest";
import { TraceDrafts, type TraceDraft } from "./drafts";

/** The set test-writes itself: each letter with untested steps, in turn, saved together at the end. Returns how many are left. */
export function useSetTests(drafts: TraceDraft[]): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const todo = drafts.filter(needsAutoTest);
    if (!todo.length) return;
    let live = true;
    const siblings = drafts.map((d) => d.item);
    void (async () => {
      const done: TraceDraft[] = [];
      for (const d of todo) {
        setLeft(todo.length - done.length);
        const tests = await autoTest(d, siblings, () => !live);
        if (!tests) break;
        done.push({ ...d, tests });
      }
      // Leaving the board early keeps what was finished; a draft edited meanwhile is left alone.
      // What someone said about it in the meantime is kept: only the test scores are ours.
      const fresh = done.flatMap((d) => {
        const now = TraceDrafts.get(d.item.id);
        if (now?.item !== d.item) return [];
        const { looked: _before, ...scores } = d.tests;
        return [{ ...now, tests: { ...now.tests, ...scores } }];
      });
      if (fresh.length) {
        TraceDrafts.saveAll(fresh);
        void TraceDrafts.flush().catch(() => undefined);
      }
      if (live) setLeft(0);
    })();
    return () => {
      live = false;
      setLeft(0);
    };
  }, [drafts]);
  return left;
}

