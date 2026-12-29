import React from "react";
import { motion } from "motion/react";
import { SPRING } from "../../kit";
import { ALIKE, type Art, type Bin, type Paint, type Pic, type Shape, type Spot } from "./questions";

/*
 * 3D models rendered once to small pictures (`scripts/prek-pictures`), so a
 * cheap phone moves an image, not a scene.
 */
const files = import.meta.glob<string>("../pictures/*.webp", { query: "?url", import: "default", eager: true });
const picture = (name: string): string => files[`../pictures/prek-${name}.webp`];

/** One of this skill's things. The button around it carries the name. */
export const ThingArt: React.FC<{ id: Pic; size?: number | string }> = ({ id, size = 96 }) => (
  <img src={picture(id)} alt="" draggable={false} decoding="sync" className="pointer-events-none block select-none object-contain" style={{ width: size, height: size }} data-picture={id} />
);

const Img: React.FC<{ name: string; className?: string; style?: React.CSSProperties }> = ({ name, className = "", style }) => (
  <img src={picture(name)} alt="" draggable={false} decoding="sync" className={`pointer-events-none select-none ${className}`} style={style} data-picture={name} />
);

/** One half of the open toy box; things stand between the two. */
export const BoxArt: React.FC<{ half: "back" | "front"; className?: string }> = ({ half, className = "" }) => (
  <Img name={`box-${half}`} className={`absolute inset-0 h-full w-full ${className}`} />
);

/** A piece of furniture, filling its frame. */
export const FurnitureArt: React.FC<{ name: "table" | "shelf" | "plate"; className?: string }> = ({ name, className = "" }) => (
  <Img name={name} className={`absolute object-contain ${className}`} />
);

/** The box a sorted piece goes into: a hole of its shape, its colour, or the thing itself. */
export const BinArt: React.FC<{ look: Bin["look"] }> = ({ look }) => {
  if (look.kind === "box") return <Img name={`bin-${look.paint}`} className={`absolute inset-x-0 bottom-0 mx-auto ${look.size === "big" ? "w-full" : "w-[58%]"}`} />;
  if (look.kind === "stack") return (
    <span className="absolute inset-0 rounded-3xl border-4 border-line bg-surface"><Img name={`stack-${look.n}`} className="absolute inset-x-0 bottom-[4%] mx-auto h-[66%]" /></span>
  );
  if (look.kind === "shadow") return (
    <span className="absolute inset-0 grid place-items-center rounded-3xl border-4 border-line bg-surface">
      <Img name={look.thing} className="opacity-20 brightness-0 dark:invert" style={{ width: look.px, height: look.px }} />
    </span>
  );
  if (look.kind === "pair") return (
    <span className="absolute inset-0 rounded-3xl border-4 border-line bg-surface">
      <span className="absolute inset-x-1 top-[8%] flex h-[50%] justify-center">{look.things.map((art, i) => <span key={i} className="h-full w-1/2"><AnyArt art={art} size="100%" /></span>)}</span>
    </span>
  );
  if (look.kind === "sky") return (
    <span className={`absolute inset-0 overflow-hidden rounded-3xl border-4 border-line ${look.time === "day" ? "bg-gradient-to-b from-sky-300 to-sky-100" : "bg-gradient-to-b from-indigo-950 to-indigo-700"}`}>
      <Img name={look.time === "day" ? "sun" : "moon"} className="absolute inset-x-0 top-[8%] mx-auto h-[46%] object-contain" />
    </span>
  );
  return look.kind === "thing" ? (
    <span className="absolute inset-0 rounded-3xl border-4 border-line bg-surface">
      <Img name={look.thing} className="absolute inset-x-0 top-[6%] mx-auto h-[58%] w-[80%] object-contain" />
    </span>
  ) : <Img name={look.kind === "hole" ? `hole-${look.shape}` : `bin-${look.paint}`} className="absolute inset-0 h-full w-full" />;
};

/** Where the thing is in each little scene, in percent of a square. */
const SCENES: Record<Spot, { set: "table" | "box" | "cloud" | "gift"; left: number; bottom: number; hidden?: boolean }> = {
  "table-on": { set: "table", left: 20, bottom: 42.5 },
  "table-under": { set: "table", left: 20, bottom: 8 },
  "table-next": { set: "table", left: 69, bottom: 8 },
  "box-in": { set: "box", left: 17, bottom: 14 },
  "box-next": { set: "box", left: 67, bottom: 8 },
  "cloud-above": { set: "cloud", left: 34, bottom: 65 },
  "cloud-below": { set: "cloud", left: 34, bottom: 3 },
  "gift-front": { set: "gift", left: 46, bottom: 4 },
  "gift-behind": { set: "gift", left: 32, bottom: 55, hidden: true },
};
/** Its size: big enough to name, small enough to fit under the table. */
const IN_SCENE = 31;

const SceneArt: React.FC<{ spot: Spot; thing: Pic }> = ({ spot, thing }) => {
  const { set, left, bottom, hidden } = SCENES[spot];
  const inside = { left: `${left}%`, bottom: `${bottom}%`, width: `${IN_SCENE}%`, height: `${IN_SCENE}%` };
  const box = { left: "2%", bottom: "8%", width: "63%", height: "34%" };
  return (
    <span className={`relative block h-full w-full ${set === "table" || set === "box" ? "-translate-y-[9%]" : ""}`} data-scene={spot}>
      {set === "table"
        ? <Img name="table" className="absolute" style={{ left: "2%", bottom: "6%", width: "67%" }} />
        : set === "box" ? <Img name="box-back" className="absolute" style={box} />
          : set === "cloud" ? <Img name="cloud" className="absolute" style={{ left: "17%", bottom: "16%", width: "66%" }} /> : null}
      {set === "gift" && <Img name="gift" className="absolute" style={{ left: "19%", bottom: "10%", width: "62%", zIndex: hidden ? 1 : 0 }} />}
      <Img name={thing} className="absolute object-contain object-bottom" style={inside} />
      {set === "box" && <Img name="box-front" className="absolute" style={{ ...box, zIndex: 1 }} />}
    </span>
  );
};

/** A thick wooden tile, seen from the front so a circle stays a circle, not a ball. */
export const ShapeArt: React.FC<{ shape: Shape; paint: Paint; size: number | string }> = ({ shape, paint, size }) => (
  <Img name={`${shape}-${paint}`} className="block object-contain" style={{ width: size, height: size }} />
);

/** Things that come in one picture are drawn smaller; long and tall ones have a picture for each size. */
const SCALE = { small: "42%", middle: "68%", big: "100%" } as const;
const SizedArt: React.FC<{ art: Extract<Art, { kind: "sized" }>; size: number | string }> = ({ art, size }) => (
  <span className="grid place-items-center" style={{ width: size, height: size }} data-size={art.size}>
    {art.by === "size" || art.by === "holds"
      ? <Img name={art.thing} className="object-contain" style={{ width: SCALE[art.size], height: SCALE[art.size] }} />
      : <Img name={`${art.thing}-${art.size}`} className="h-full w-full object-contain" />}
  </span>
);

/** Food in a ring on a plate. Every piece is the same size, so more food really looks like more. */
const PlateArt: React.FC<{ art: Extract<Art, { kind: "plate" }> }> = ({ art: { food, count, turn } }) => (
  <span className="relative block h-full w-full" data-count={count}>
    <Img name="plate" className="absolute inset-[3%] h-[94%] w-[94%] object-contain" />
    {Array.from({ length: count }, (_, i) => {
      const angle = ((turn + (i * 360) / count - 90) * Math.PI) / 180;
      const away = count === 1 ? 0 : 23;
      return <Img key={i} name={food} className="absolute h-[27%] w-[27%] object-contain" style={{ left: `${36.5 + Math.cos(angle) * away}%`, top: `${36.5 + Math.sin(angle) * away}%` }} />;
    })}
  </span>
);

/** Pictures that need the whole width of the board. */
const WIDE: ReadonlySet<Art["kind"]> = new Set(["group", "row", "trays", "friends", "seesaw", "sum"]);
export const isWide = (art: Art): boolean => WIDE.has(art.kind);

/** Ten places, some with a counter in them. */
const Tray: React.FC<{ n: number; className?: string }> = ({ n, className = "" }) => (
  <span className={`relative block aspect-[480/210] ${className}`} data-count={n}>
    <Img name="tray" className="absolute inset-0 h-full w-full" />
    <span className="absolute inset-x-[4.5%] inset-y-[8%] grid grid-cols-5 grid-rows-2">
      {Array.from({ length: n }, (_, i) => <span key={i} className="grid min-h-0 place-items-center"><Img name="counter" className="w-[64%]" /></span>)}
    </span>
  </span>
);

/** One group of a sum, in lines of up to three. The ones that go fade where they stood, so they can still be counted. */
const Some: React.FC<{ name: Pic; count: number; from?: number; gone?: number; size: number }> = ({ name, count, from = 0, gone = 0, size }) => (
  <span className="flex flex-wrap content-center justify-center gap-1" data-count={count}>
    {Array.from({ length: count }, (_, i) => (
      <motion.span key={i} initial={from ? { x: from, opacity: 0 } : false} animate={i >= count - gone ? { opacity: 0.22, y: -6, scale: 0.9 } : { x: 0, opacity: 1 }} transition={{ ...SPRING.settle, delay: 0.5 + i * 0.12 }}>
        <ThingArt id={name} size={size} />
      </motion.span>
    ))}
  </span>
);

const SumArt: React.FC<{ art: Extract<Art, { kind: "sum" }>; done: boolean }> = ({ art: { thing, start, change }, done }) => {
  const most = Math.max(start, change);
  const size = most > 6 ? 34 : most > 3 ? 40 : 50;
  return (
    <span className="block w-full">
      <span className="flex min-h-24 items-stretch justify-center gap-2">
        <span className="flex flex-1 justify-center rounded-2xl bg-surface p-1.5"><Some name={thing} count={start} gone={Math.max(0, -change)} size={size} /></span>
        {change > 0 && <span className="flex flex-1 justify-center rounded-2xl bg-surface p-1.5"><Some name={thing} count={change} from={60} size={size} /></span>}
      </span>
      {/* How grown-ups write it, once the child has worked it out. */}
      <span className="mt-1 block h-8 text-center text-2xl font-black text-ink">{done ? `${start} ${change > 0 ? "+" : "−"} ${Math.abs(change)} = ${start + change}` : ""}</span>
    </span>
  );
};

/** Things to count in lines of five, or a pattern whose last place fills with the answer. */
export const WideArt: React.FC<{ art: Art; answer?: Art }> = ({ art, answer }) => {
  if (art.kind === "group") return (
    <span className="flex w-full flex-wrap justify-center gap-y-1" data-count={art.count}>
      {Array.from({ length: art.count }, (_, i) => <span key={i} className="grid w-1/5 place-items-center"><Img name={art.food} className="w-[82%]" /></span>)}
    </span>
  );
  if (art.kind === "trays") return (
    <span className="flex w-full flex-col items-center gap-1.5">
      <Tray n={Math.min(10, art.n)} className={art.n > 10 ? "w-[72%]" : "w-[82%]"} />
      {art.n > 10 && <Tray n={art.n - 10} className="w-[72%]" />}
    </span>
  );
  if (art.kind === "friends") return (
    <span className="flex w-full items-end justify-center gap-1">
      {art.door && <Img name="door" className="w-[17%] self-end" />}
      {art.items.map((id) => <Img key={id} name={id} className={`min-w-0 ${art.door ? "w-[15%]" : "w-[21%]"}`} />)}
    </span>
  );
  if (art.kind === "seesaw") return (
    <span className="relative block aspect-[560/300] w-full">
      <Img name="seesaw" className="absolute inset-x-0 bottom-0 w-full" />
      <Img name={art.down} className="absolute bottom-[24%] left-[2%] h-[46%] w-[28%] object-contain object-bottom" />
      <Img name={art.up} className="absolute bottom-[54%] right-[3%] h-[42%] w-[24%] object-contain object-bottom" />
    </span>
  );
  if (art.kind === "sum") return <SumArt art={art} done={Boolean(answer)} />;
  if (art.kind !== "row") return null;
  return (
    <span className="flex w-full items-center justify-center gap-1">
      {art.items.map((item, i) => <span key={i} className="grid aspect-square w-1/6 place-items-center"><AnyArt art={item} size="100%" /></span>)}
      <span className={`grid aspect-square w-1/6 place-items-center rounded-xl border-2 ${answer ? "border-transparent" : "border-dashed border-violet-500"}`}>{answer && <AnyArt art={answer} size="100%" />}</span>
    </span>
  );
};

/** Any picture a question can show, at a given size. */
export const AnyArt: React.FC<{ art: Art; size: number | string }> = ({ art, size }) => {
  if (art.kind === "tile") return <ShapeArt shape={art.shape} paint={art.paint} size={size} />;
  if (art.kind === "thing") return <ThingArt id={art.thing} size={size} />;
  if (art.kind === "alike") return <Img name={ALIKE[art.shape]} className="block object-contain" style={{ width: size, height: size }} />;
  if (art.kind === "sized") return <SizedArt art={art} size={size} />;
  if (art.kind === "picture") return <Img name={art.name} className="block object-contain" style={{ width: size, height: size }} />;
  if (art.kind === "dots") return (
    <span className="flex flex-col items-center justify-center gap-[6%]" style={{ width: size, height: size }}><Img name={`number-${art.n}`} className="h-[50%] min-h-0" /><Tray n={art.n} className="w-full" /></span>
  );
  if (art.kind === "number") return <Img name={`number-${art.n}`} className="block object-contain" style={{ width: size, height: size }} />;
  if (isWide(art)) return <WideArt art={art} />;
  if (art.kind === "plate") return <PlateArt art={art} />;
  if (art.kind !== "scene") return null;
  return <SceneArt spot={art.spot} thing={art.thing} />;
};

/** Only the outline, for paper: the child colours it in. */
export const OutlineArt: React.FC<{ shape: Shape; size: number }> = ({ shape, size }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="block" fill="#ffffff" stroke="#334155" strokeWidth="4" strokeLinejoin="round">
    {shape === "circle" ? <circle cx="50" cy="50" r="44" />
      : shape === "triangle" ? <path d="M50 8 94 90H6Z" />
        : shape === "rectangle" ? <rect x="4" y="24" width="92" height="52" />
          : <rect x="8" y="8" width="84" height="84" />}
  </svg>
);
