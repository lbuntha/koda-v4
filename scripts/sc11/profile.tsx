import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../src/index.css";
import { World3D, type PlaceBuilder } from "../../src/skills/kit/world3d/World3D";
import { buildCity, type CityHandle } from "../../src/world/city/cityScene";
import { classic } from "../../src/world/city/classic";
import { classicV2 } from "../../src/world/city/classicV2";
import { residentCount } from "../../src/world/city/residentBudget";
import { neighbours } from "../../src/world/city/visitors";
import type { CityPlaceId } from "../../src/world/city/activities";
import type { CityFriend } from "../../src/lib/presence/types";

/** SC11-03: what a real visit asks of the phone, one thing at a time. */
type Load = "walk" | "crowd" | "bus" | "camera" | "far" | "night";
type Step = { name: string; layout: typeof classic; load: Load };
const PLANS = {
  maps: [
    { name: "3", layout: classic, load: "walk" },
    { name: "2", layout: classicV2, load: "walk" },
    { name: "3 again", layout: classic, load: "walk" },
  ],
  busy: [
    { name: "Walk", layout: classic, load: "walk" },
    { name: "Crowd", layout: classic, load: "crowd" },
    { name: "Bus", layout: classic, load: "bus" },
    { name: "Camera", layout: classic, load: "camera" },
    { name: "Far", layout: classic, load: "far" },
    { name: "Night", layout: classic, load: "night" },
  ],
} satisfies Record<string, Step[]>;
type Plan = keyof typeof PLANS;

/** Twenty walkers and eight friends: past today's budget on purpose. */
const CROWD = neighbours(20, 42);
const DOORS: CityPlaceId[] = ["school", "shop", "library", "home", "cafe", "art", "science", "cityhall"];
const FRIENDS: CityFriend[] = DOORS.map((place, i) => ({ id: `friend-${i}`, generation: "1", revision: 1, state: "walking", place }));
/** Corners of the map, so every area loads and unloads. */
const CORNERS = [{ x: -25, z: -30 }, { x: 74, z: 6 }, { x: 45, z: 30 }, { x: 0, z: 0 }].map(p => ({ ...p, y: 1 }));
const round = (n: number) => Math.round(n * 100) / 100;
type Row = {
  name: string; maxMs: number; loadMs: number; meanMs: number; p95Ms: number;
  heapMiB: number | null; blockInstances: number; blockKiB: number;
};

function Profile() {
  const [plan, setPlan] = useState<Plan>("maps");
  const maps = PLANS[plan];
  const [rows, setRows] = useState<Row[]>([]);
  const [started, start] = useState(0);
  const [error, fail] = useState("");
  const step: Step | undefined = maps[rows.length];
  const running = started > 0 && !!step && !error;
  useEffect(() => {
    if (!running) return;
    const interrupt = () => { if (document.hidden) fail("Page hidden. Restart the run."); };
    document.addEventListener("visibilitychange", interrupt);
    return () => document.removeEventListener("visibilitychange", interrupt);
  }, [running]);
  const build: PlaceBuilder<CityHandle> = ctx => {
    const { layout, load, name } = step!;
    const handle = buildCity({
      layout, to: "school", phase: load === "night" ? "night" : "day", residentSeed: 42,
      ...(load === "crowd" && { visitors: CROWD }),
    })(ctx);
    const begin = () => {
      if (load === "crowd") handle.setFriends(FRIENDS, "Friend");
      if (load === "far") ctx.view.zoomBy(0.25);
      if (load === "bus" && handle.travel?.ride) handle.travel.ride({ tripId: 1, destination: "school" }, () => {}, ctx.signal, () => {});
      else void handle.walkTo("school");
    };
    const update = handle.update.bind(handle);
    let frames = 0, last = 0, loadMs = 0;
    const times: number[] = [];
    handle.update = (dt, now) => {
      update(dt, now);
      if (!ctx.motion) return fail("Motion is reduced. A moving-route sample is unavailable.");
      if (++frames === 1) begin();
      if (load === "camera" && frames % 30 === 0) ctx.view.flyTo(CORNERS[(frames / 30) % CORNERS.length], 1);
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
        name, loadMs, meanMs: round(times.reduce((a,b) => a+b) / times.length),
        p95Ms: round(times.sort((a,b) => a-b)[Math.ceil(times.length * .95) - 1]),
        maxMs: round(times[times.length - 1]),
        heapMiB: heap ? round(heap.usedJSHeapSize / 1048576) : null,
        blockInstances, blockKiB: round(bytes / 1024),
      };
      start(performance.now());
      setRows(prev => [...prev, row]);
    };
    return handle;
  };
  const run = (next: Plan) => { setPlan(next); setRows([]); fail(""); start(performance.now()); };
  return <main className="relative h-dvh overflow-auto bg-slate-950 text-white">
    {running ? <>
      <World3D key={rows.length} build={build} label="City benchmark" fallback="Loading 3D…" onLost={() => fail("3D unavailable")} />
      <p className="absolute left-3 top-3 rounded-xl bg-slate-950/80 p-3">{step!.name} · {rows.length+1}/{maps.length}</p>
    </> : <section className="mx-auto max-w-xl space-y-4 p-5">
      <h1 className="text-2xl font-bold text-white">SC11 · City performance</h1>
      <p>{residentCount()} residents on this phone. Keep this page open and do not touch it while it runs. “Maps” opens Classic 3, 2 and 3 again. “Busy city” tries a crowd, the bus, fast camera moves, the far view and night.</p>
      {error && <p role="alert">{error}</p>}
      <div className="flex gap-3">
        <button className="rounded-xl bg-violet-600 px-5 py-3 font-bold" onClick={() => run("maps")}>Maps</button>
        <button className="rounded-xl bg-violet-600 px-5 py-3 font-bold" onClick={() => run("busy")}>Busy city</button>
      </div>
      {rows.length === maps.length && <Results rows={rows} />}
    </section>}
  </main>;
}

function Results({ rows }: { rows: Row[] }) {
  const metrics = [
    ["Load (ms)", "loadMs"], ["Mean (ms)", "meanMs"], ["P95 (ms)", "p95Ms"], ["Longest (ms)", "maxMs"],
    ["Heap (MiB)", "heapMiB"], ["Parts", "blockInstances"], ["Buffers (KiB)", "blockKiB"],
  ] as const;
  return <>
    <table className="w-full text-right text-sm tabular-nums">
      <thead className="text-violet-300"><tr>
        <th className="text-left">Run</th>
        {rows.map((r,i) => <th key={i}>{r.name}</th>)}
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
