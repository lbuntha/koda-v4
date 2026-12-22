import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../src/index.css";
import { World3D, type PlaceBuilder } from "../../src/skills/kit/world3d/World3D";
import { buildCity, type CityHandle } from "../../src/world/city/cityScene";
import { classic } from "../../src/world/city/classic";
import { classicV2 } from "../../src/world/city/classicV2";
import { residentCount } from "../../src/world/city/residentBudget";

const maps = [classic, classicV2, classic];
const round = (n: number) => Math.round(n * 100) / 100;
type Row = {
  revision: number; loadMs: number; meanMs: number; p95Ms: number;
  heapMiB: number | null; blockInstances: number; blockKiB: number;
};

function Profile() {
  const [rows, setRows] = useState<Row[]>([]);
  const [started, start] = useState(0);
  const [error, fail] = useState("");
  const layout = maps[rows.length];
  const running = started > 0 && !!layout && !error;
  useEffect(() => {
    if (!running) return;
    const interrupt = () => { if (document.hidden) fail("Page hidden. Restart the run."); };
    document.addEventListener("visibilitychange", interrupt);
    return () => document.removeEventListener("visibilitychange", interrupt);
  }, [running]);
  const build: PlaceBuilder<CityHandle> = ctx => {
    const handle = buildCity({ layout, to: "school", phase: "day", residentSeed: 42 })(ctx);
    const update = handle.update.bind(handle);
    let frames = 0, last = 0, loadMs = 0;
    const times: number[] = [];
    handle.update = (dt, now) => {
      update(dt, now);
      if (!ctx.motion) return fail("Motion is reduced. A moving-route sample is unavailable.");
      if (++frames === 1) void handle.walkTo("school");
      if (frames === 2) loadMs = round(performance.now() - started);
      if (frames > 30) times.push(now - last);
      last = now;
      if (frames !== 150) return;
      let blockInstances = 0, bytes = 0;
      ctx.scene.traverse(o => {
        if (o.name !== "city-block" || !(o instanceof ctx.three.InstancedMesh)) return;
        blockInstances += o.count;
        bytes += o.instanceMatrix.array.byteLength + (o.instanceColor?.array.byteLength ?? 0);
      });
      const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
      const row = {
        revision: layout.revision, loadMs, meanMs: round(times.reduce((a,b) => a+b) / times.length),
        p95Ms: round(times.sort((a,b) => a-b)[Math.ceil(times.length * .95) - 1]),
        heapMiB: heap ? round(heap.usedJSHeapSize / 1048576) : null,
        blockInstances, blockKiB: round(bytes / 1024),
      };
      start(performance.now());
      setRows(prev => [...prev, row]);
    };
    return handle;
  };
  const run = () => { setRows([]); fail(""); start(performance.now()); };
  return <main className="relative h-dvh overflow-auto bg-slate-950 text-white">
    {running ? <>
      <World3D key={rows.length} build={build} label="City benchmark" fallback="Loading 3D…" onLost={() => fail("3D unavailable")} />
      <p className="absolute left-3 top-3 rounded-xl bg-slate-950/80 p-3">Classic {layout.revision} · {rows.length+1}/3</p>
    </> : <section className="mx-auto max-w-xl space-y-4 p-5">
      <h1 className="text-2xl font-bold text-white">SC11 · City performance</h1>
      <p>Classic 3 → 2 → 3 · {residentCount()} residents. Keep this page visible for 150 frames per map.</p>
      {error && <p role="alert">{error}</p>}
      <button className="rounded-xl bg-violet-600 px-5 py-3 font-bold" onClick={run}>Run benchmark</button>
      {rows.length === maps.length && <Results rows={rows} />}
    </section>}
  </main>;
}

function Results({ rows }: { rows: Row[] }) {
  const metrics = [
    ["Load (ms)", "loadMs"], ["Mean (ms)", "meanMs"], ["P95 (ms)", "p95Ms"],
    ["Heap (MiB)", "heapMiB"], ["Parts", "blockInstances"], ["Buffers (KiB)", "blockKiB"],
  ] as const;
  return <>
    <table className="w-full text-right text-sm tabular-nums">
      <thead className="text-violet-300"><tr>
        <th className="text-left">Classic</th>
        {rows.map((r,i) => <th key={i}>{r.revision}{i === 2 && " ↺"}</th>)}
      </tr></thead>
      <tbody>{metrics.map(([label, key]) =>
        <tr key={key} className="border-t border-slate-700">
          <th scope="row" className="py-2 text-left font-medium">{label}</th>
          {rows.map((r,i) => <td key={i}>{r[key] ?? "—"}</td>)}
        </tr>)}</tbody>
    </table>
    <p className="text-sm text-slate-300">P95 is the frame interval that 95% of frames met or beat. Parts and buffers cover town blocks only. A dash means the browser did not report heap size.</p>
  </>;
}
createRoot(document.getElementById("root")!).render(<Profile />);
