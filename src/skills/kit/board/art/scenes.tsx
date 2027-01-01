import React from "react";
import { FILL } from "../../early/drawn/shapes";
import { Picture } from "../../early/Picture";
import type { Scene } from "../question";

/*
 * What one side of an experiment looks like, before the test and after it. Places are in per cent
 * of the box, so a scene fits any card; a change slides there unless the child prefers less motion.
 */
const span = (n: number) => Array.from({ length: n }, (_, i) => i);
const SLOW = "transition-all duration-700 ease-out motion-reduce:transition-none";
interface Spot { x: number; y: number; w: number; h?: number }
/** A picture standing on its spot: x is its middle, y its foot. */
const Img: React.FC<Spot & { name: string; className?: string; style?: React.CSSProperties }> = ({ x, y, w, name, className = "", style }) => (
  <span className={`absolute block aspect-square -translate-x-1/2 ${SLOW} ${className}`} style={{ left: `${x}%`, bottom: `${y}%`, width: `${w}%`, ...style }}><Picture name={name} className="size-full object-contain" /></span>
);
/** A plain block: x is its left edge, y its foot. */
const Block: React.FC<Spot & { fill: string; className?: string; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, w, h = 10, fill, className = "", style, children }) => (
  <span className={`absolute block ${SLOW} ${className}`} style={{ left: `${x}%`, bottom: `${y}%`, width: `${w}%`, height: `${h}%`, background: fill, ...style }}>{children}</span>
);
const WATER = "linear-gradient(180deg,#7dd3fc,#0284c7)", SOIL = "linear-gradient(180deg,#b98a68,#7c4f34)", WOOD = "linear-gradient(180deg,#d9a679,#a8683c)", STONE = "linear-gradient(180deg,#cbd5e1,#64748b)";
const GROUND: Record<string, string> = {
  smooth: "linear-gradient(180deg,#e0f2fe,#7dd3fc)", grass: "repeating-linear-gradient(100deg,#15803d 0 3px,#4ade80 3px 6px)",
  mat: "repeating-linear-gradient(0deg,#a78bfa 0 3px,#7c3aed 3px 6px)", sand: "radial-gradient(circle at 2px 2px,#a8683c 1px,transparent 1.5px) 0 0/6px 6px,#ecc6a6",
};
const GRAINS: Record<string, string> = { salt: "#ffffff", sugar: "#fbe9f3", sand: "#c98f62", pebbles: "#64748b" };

const Magnet: React.FC<{ x: number; poles: [string, string]; move: number }> = ({ x, poles, move }) => (
  <span className={`absolute flex h-[30%] w-[36%] overflow-hidden rounded-md border-2 border-slate-700 text-base font-extrabold text-white ${SLOW}`} style={{ left: `${x + move}%`, bottom: "34%" }}>
    {poles.map((p, i) => <span key={i} className="grid flex-1 place-items-center" style={{ background: p === "N" ? FILL.red : FILL.blue }}>{p}</span>)}
  </span>
);
const Clip: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <svg viewBox="0 0 10 22" className={`absolute w-[5%] ${SLOW}`} style={{ left: `${x}%`, bottom: `${y}%` }}><path d="M7.5 6V16Q7.5 20 5 20T2.5 16V5Q2.5 2 5 2T7.5 5" fill="none" stroke="#475569" strokeWidth={1.8} strokeLinecap="round" /></svg>
);
/** Little dots that light up, one for each that came through. */
const Lights: React.FC<{ of: number; lit: number }> = ({ of, lit }) => (
  <span className="absolute inset-x-[6%] bottom-[5%] flex justify-between">{span(of).map((i) => <span key={i} className={`size-2.5 rounded-full border border-slate-500 ${SLOW}`} style={{ background: i < lit ? FILL.green : "#fff" }} />)}</span>
);

/** `n` is the result of the run on show, and `part` is how big it is next to the biggest one. Both are null before the test. */
export const SceneView: React.FC<{ scene: Scene; n: number | null; part: number }> = ({ scene, n, part }) => {
  const on = n !== null, v = on ? part : 0;
  const draw = () => {
    switch (scene.is) {
      case "roll": return <>
        <Block x={0} y={0} w={100} h={26} fill={GROUND[scene.ground]} />
        {span(7).map((i) => <Block key={i} x={22 + i * 11} y={0} w={1} h={8} fill="#334155" />)}
        <Img name="car" x={14 + v * 68} y={18} w={27} style={scene.blue ? { filter: "hue-rotate(215deg)" } : undefined} />
      </>;
      case "push": {
        const way = Math.sign(scene.left - scene.right), x = 50 + way * v * 20, arrows = (count: number, left: boolean) => (
          <span className={`absolute flex flex-col gap-0.5 ${left ? "left-[3%]" : "right-[3%]"}`} style={{ bottom: "24%" }}>
            {span(count).map((i) => <svg key={i} viewBox="0 0 30 12" className={`w-7 ${left ? "" : "rotate-180"}`}><path d="M1 6H22M16 1L24 6L16 11" fill="none" stroke={left ? FILL.purple : FILL.red} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" /></svg>)}
          </span>
        );
        return <><Block x={0} y={0} w={100} h={20} fill={GROUND.smooth} /><Block x={49.3} y={0} w={1.4} h={9} fill="#334155" /><Img name="box" x={x} y={15} w={28} />{arrows(scene.left, true)}{arrows(scene.right, false)}</>;
      }
      case "lift": return <><Block x={0} y={0} w={100} h={12} fill={WOOD} /><Img name="magnet" x={50} y={62} w={24} style={{ transform: "rotate(180deg)" }} /><Img name={scene.name} x={50} y={on && n > 0 ? 34 : 9} w={25} /></>;
      case "poles": {
        const pull = scene.left !== scene.right, other = (p: string) => (p === "N" ? "S" : "N"), by = on ? (pull ? 6 : -6) : 0;
        return <><Block x={0} y={0} w={100} h={28} fill={GROUND.smooth} /><Magnet x={8} poles={[other(scene.left), scene.left]} move={by} /><Magnet x={56} poles={[scene.right, other(scene.right)]} move={-by} /></>;
      }
      case "clips": {
        const held = n ?? 0;
        return <>
          <Block x={0} y={0} w={100} h={10} fill={WOOD} /><Img name="magnet" x={50} y={68} w={24} style={{ transform: "rotate(180deg)" }} />
          {scene.sheet && <Block x={22} y={62} w={56} h={5} fill={FILL.purple} className="rounded-full" />}
          {span(12).map((i) => (i < held ? <Clip key={i} x={28 + (i % 6) * 7.5} y={i < 6 ? 41 : 24} /> : <Clip key={i} x={8 + i * 7.2} y={3} />))}
          {!scene.sheet && <span className={`absolute right-[4%] top-[6%] w-2 border-y-2 border-r-2 border-slate-500`} style={{ height: `${scene.gap}%` }} />}
        </>;
      }
      case "glass": {
        const gone = on && scene.melts;
        return <>
          <span className="absolute inset-x-[27%] bottom-[6%] top-[12%] overflow-hidden rounded-b-2xl border-[3px] border-t-0 border-sky-700 bg-white/70">
            <Block x={0} y={0} w={100} h={78} fill={scene.melts && on ? "linear-gradient(180deg,#bae6fd,#7dd3fc)" : "linear-gradient(180deg,#bae6fd,#38bdf8)"} />
            {span(scene.grain === "pebbles" ? 9 : 24).map((i) => { const per = scene.grain === "pebbles" ? 4 : 9, size = scene.grain === "pebbles" ? 20 : 8; return <span key={i} className={`absolute rounded-full border border-slate-500/60 ${SLOW}`} style={{ width: `${size}%`, aspectRatio: "1", left: `${6 + (i % per) * (88 / per) + (Math.floor(i / per) % 2) * 3}%`, bottom: `${2 + Math.floor(i / per) * (per === 4 ? 13 : 6) + (gone ? 30 : 0)}%`, background: GRAINS[scene.grain], opacity: gone ? 0 : 1 }} />; })}
          </span>
        </>;
      }
      case "dish": {
        const w = scene.wide ? 76 : 30;
        return <>
          <Block x={0} y={0} w={100} h={10} fill={WOOD} />
          {scene.sky && <Img name={scene.sky === "sun" ? "sun" : "umbrella"} x={scene.sky === "sun" ? 84 : 50} y={scene.sky === "sun" ? 64 : 44} w={scene.sky === "sun" ? 28 : 46} />}
          <span className="absolute overflow-hidden rounded-b-2xl border-[3px] border-t-0 border-sky-700 bg-white/70" style={{ left: `${50 - w / 2}%`, width: `${w}%`, bottom: "9%", height: "40%" }}><Block x={0} y={0} w={100} h={86 - v * 62} fill={WATER} /></span>
          {scene.lid && <Block x={50 - w / 2 - 3} y={49} w={w + 6} h={6} fill={STONE} className="rounded-full" />}
        </>;
      }
      case "shadow": {
        const x = 26 + scene.at * 48;
        return <>
          <Block x={88} y={4} w={7} h={92} fill={STONE} />
          {on && <span className="absolute bg-sky-200/70" style={{ left: "20%", right: "12%", top: "4%", bottom: "4%", clipPath: "polygon(0 46%,100% 0,100% 100%,0 54%)" }} />}
          <Img name="torch" x={11} y={33} w={25} style={{ transform: "rotate(45deg)" }} /><Img name="ball-wood" x={x} y={41} w={11} />
          <span className={`absolute w-[4%] rounded-full bg-slate-800 ${SLOW}`} style={{ left: "86%", top: `${50 - v * 40}%`, height: `${v * 80}%` }} />
        </>;
      }
      case "string": {
        const from = scene.long ? 10 : 50, mid = (from + 150) / 2, sag = scene.loose ? 9 : 0, wave = (up: number) => `M${from} 44Q${mid} ${44 + sag + up} 150 44`;
        return <svg viewBox="0 0 160 100" className="absolute inset-0 size-full">
          <rect x={4} y={66} width={152} height={22} rx={6} fill="#a8683c" />{[from, 150].map((x) => <path key={x} d={`M${x} 40V68`} stroke="#334155" strokeWidth={5} strokeLinecap="round" />)}
          <path d={wave(0)} fill="none" stroke="#7c3aed" strokeWidth={scene.thick ? 5.5 : 2.4} strokeLinecap="round">
            {on && <animate attributeName="d" values={`${wave(-17)};${wave(17)};${wave(-17)}`} dur={`${(0.5 - part * 0.36).toFixed(2)}s`} repeatCount="8" />}
          </path>
        </svg>;
      }
      case "signal": return <>
        <Img name={scene.by === "light" ? "torch" : "bell"} x={17} y={32} w={28} />
        {on && span(3).map((i) => <span key={i} className={`absolute rounded-full border-r-4 ${scene.by === "light" ? "border-sky-500" : "border-violet-500"}`} style={{ left: `${26 + i * 11}%`, bottom: `${38 - i * 4}%`, width: "9%", height: `${24 + i * 8}%`, opacity: part > i * 0.3 ? 1 : 0.12 }} />)}
        <Img name="boy" x={84} y={24} w={30} /><Lights of={10} lit={n ?? 0} />
      </>;
      case "noise": return <>
        <span className="absolute left-[9%] bottom-[14%] grid aspect-square w-[44%] place-items-center rounded-xl bg-white" style={{ border: `${3 + scene.cover * 4}px solid ${scene.cover ? "#7c3aed" : "#94a3b8"}` }}><Picture name="bell" className="size-[72%] object-contain" /></span>
        <span className="absolute bottom-[8%] right-[10%] h-[82%] w-[16%] overflow-hidden rounded-lg border-2 border-slate-600 bg-white"><Block x={0} y={0} w={100} h={v * 92} fill={`linear-gradient(0deg,${FILL.green},${FILL.red})`} style={{ backgroundSize: "100% 90px", backgroundPosition: "bottom" }} /></span>
        {on && span(3).map((i) => <span key={i} className="absolute rounded-full border-r-4 border-violet-500" style={{ left: `${50 + i * 5}%`, bottom: `${30 - i * 5}%`, width: "8%", height: `${20 + i * 10}%`, opacity: part > i * 0.34 ? 1 : 0 }} />)}
      </>;
      case "pond": {
        const count = n ?? scene.from, low = scene.state === "dry";
        return <>
          <Block x={0} y={0} w={100} h={100} fill={SOIL} /><Block x={4} y={6} w={92} h={on && low ? 50 : 86} fill={on && scene.state === "dirty" ? "linear-gradient(180deg,#a8a29e,#57534e)" : WATER} className="rounded-2xl" />
          {(scene.state !== "bare" || !on) && [12, 88].map((x) => <Img key={x} name="grass" x={x} y={4} w={19} />)}
          {span(12).map((i) => <Img key={i} name="fish" x={24 + (i % 4) * 17.5} y={10 + Math.floor(i / 4) * 24} w={16} style={{ opacity: i < count ? 1 : 0 }} />)}
        </>;
      }
      case "slope": {
        const high = scene.steep ? 62 : 26;
        return <>
          <span className="absolute left-[3%] bottom-[6%] w-[66%]" style={{ height: `${high}%`, background: SOIL, clipPath: "polygon(0 0,0 100%,100% 100%)" }} />
          {scene.cover && span(3).map((i) => <Img key={i} name={scene.cover!} x={13 + i * 17} y={6 + high * (0.72 - i * 0.255)} w={15} />)}
          {(scene.heavy ? [18, 40, 62] : [34]).map((x) => <Img key={x} name="rain" x={x} y={66} w={27} />)}
          <span className="absolute bottom-[4%] right-[4%] h-[50%] w-[23%] overflow-hidden rounded-b-lg border-[3px] border-t-0 border-slate-600 bg-white"><Block x={0} y={0} w={100} h={v * 90} fill={scene.soil ? SOIL : WATER} /></span>
        </>;
      }
      case "supply": return (
        <span className="absolute inset-0 flex flex-col justify-evenly px-[6%]">
          {scene.steps.map(({ name, have, off = 0 }) => (
            <span key={name} className="flex h-[30%] items-center justify-center gap-1" data-step={`${have - off}/${have}`}>
              {span(have).map((i) => <span key={i} className="relative block aspect-square h-full"><Picture name={name} className={`size-full object-contain ${i >= have - off ? "opacity-40 grayscale" : ""}`} />{i >= have - off && <svg viewBox="0 0 20 20" className="absolute inset-0 size-full"><path d="M4 4L16 16M16 4L4 16" stroke="#be123c" strokeWidth={2.6} strokeLinecap="round" /></svg>}</span>)}
            </span>
          ))}
        </span>
      );
      case "wall": return <>
        <Block x={0} y={0} w={100} h={12} fill={SOIL} />
        <Block x={0} y={12} w={34} h={on ? 56 : 14} fill={WATER} />
        {scene.high !== 0 && <Block x={34} y={12} w={10} h={scene.high * 32} fill={STONE} className="rounded-t" />}
        <Block x={scene.high === 0 ? 34 : 44} y={12} w={66} h={v * 30} fill={WATER} /><Img name="house" x={76} y={10} w={38} />
      </>;
      case "bridge": {
        const inset = scene.near ? 16 : 0, paint = scene.blue ? FILL.blue : FILL.purple;
        return <>
          {[6 + inset, 78 - inset].map((x) => <Block key={x} x={x} y={4} w={16} h={38} fill={STONE} className="rounded-t" />)}
          {scene.folded
            ? <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="absolute bottom-[41%] left-[6%] h-[13%] w-[88%]"><path d={`M0 9${span(20).map((i) => `L${(i + 1) * 5} ${i % 2 ? 9 : 1}`).join("")}`} fill="none" stroke={paint} strokeWidth={2.4} strokeLinejoin="round" /></svg>
            : span(scene.layers ?? 1).map((i) => <Block key={i} x={6} y={42 + i * 6} w={88} h={5} fill={paint} className="rounded" />)}
          <span className="absolute left-1/2 flex w-[44%] -translate-x-1/2 flex-wrap-reverse justify-center gap-px" style={{ bottom: scene.folded ? "54%" : `${42 + (scene.layers ?? 1) * 6}%` }}>
            {span(n ?? 0).map((i) => <span key={i} className="size-2.5 rounded-sm border border-emerald-900 bg-emerald-500" />)}
          </span>
        </>;
      }
    }
  };
  return <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-gradient-to-b from-sky-50 to-white" aria-hidden="true" data-scene={scene.is}>{draw()}</span>;
};
