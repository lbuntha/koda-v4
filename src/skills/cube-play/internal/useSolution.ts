import { useEffect, useState } from "react";
import { solved, turn } from "../cube";
import { solveShortCube } from "../solver";

type Solution = {path: number[]; searchMs: number};

// Keep the expensive full solver off the UI thread. Closing the screen or
// changing scrambles cancels the job, including table initialization.
export function useSolution(moves: number[] | null) {
  const [result, setResult] = useState<{input: number[]; answer: Solution | null}>();
  useEffect(() => {
    if (!moves) return;
    const cube = moves.reduce(turn,solved);
    const publish = (answer: Solution | null) => setResult({input:moves, answer});
    if (moves.length <= 6) {
      const start = performance.now();
      const path = solveShortCube(cube);
      if (path) { publish({path, searchMs: performance.now()-start}); return; }
    }
    try {
      const worker = new Worker(new URL("./solve.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = event => { publish(event.data); worker.terminate(); };
      worker.onerror = () => { publish(null); worker.terminate(); };
      worker.postMessage(cube);
      return () => worker.terminate();
    } catch { publish(null); }
  }, [moves]);
  return moves && result?.input === moves ? result.answer : undefined;
}
