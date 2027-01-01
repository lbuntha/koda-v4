import React, { useId } from "react";
import { FILL } from "./shapes";

/**
 * Real things, drawn with light on them to sit beside the 3D pictures. They are drawn and not
 * photographed because a child measures them: each is exactly as long as it says.
 */

export const INK = "#1e1b4b";
type Stops = readonly (readonly [at: number, colour: string])[];

/** Light from above: a colour for each height, top to bottom. */
const Lit: React.FC<{ id: string; stops: Stops }> = ({ id, stops }) => (
  <linearGradient id={id} x1={0} y1={0} x2={0} y2={1}>{stops.map(([at, colour]) => <stop key={at} offset={at} stopColor={colour} />)}</linearGradient>
);
/** The same light on any paint: a shine near the top, shade underneath. */
const Shine: React.FC<{ id: string }> = ({ id }) => (
  <linearGradient id={id} x1={0} y1={0} x2={0} y2={1}>
    <stop offset={0} stopColor="#fff" stopOpacity={0.18} /><stop offset={0.28} stopColor="#fff" stopOpacity={0.5} />
    <stop offset={0.5} stopColor="#fff" stopOpacity={0} /><stop offset={1} stopColor="#0f172a" stopOpacity={0.32} />
  </linearGradient>
);
const useIds = () => { const id = useId().replace(/:/g, ""); return (name: string) => ({ id: `${name}${id}`, url: `url(#${name}${id})` }); };

/** A pencil lying flat, from 0 to `width`. */
export const Pencil: React.FC<{ width: number }> = ({ width }) => {
  const id = useIds(), shine = id("shine");
  return (
    <g data-pencil={width}>
      <defs><Shine id={shine.id} /></defs>
      <rect x={1} y={11} width={width - 6} height={3} rx={1.5} fill="#0f172a" opacity={0.16} />
      <rect width={8} height={12} rx={2.5} fill="#fb7185" />
      <rect x={6} width={4} height={12} fill="#cbd5e1" />
      <rect x={10} width={width - 21} height={12} fill={FILL.purple} />
      <path d={`M${width - 11.2} 0L${width} 6L${width - 11.2} 12z`} fill="#fbd5bd" />
      <path d={`M2.5 0H${width - 11}L${width} 6L${width - 11} 12H2.5Q0 12 0 9.5V2.5Q0 0 2.5 0z`} fill={shine.url} />
      {/* Drawn last, and grey: the child measures to this point, on a light page or a dark one. */}
      <path d={`M${width - 4.2} 3.8L${width} 6L${width - 4.2} 8.2z`} fill="#64748b" />
    </g>
  );
};

/** A block with a lit edge. */
export const Block: React.FC<{ x: number; y: number; size: number }> = ({ x, y, size }) => {
  const id = useIds(), face = id("face");
  return (
    <g transform={`translate(${x} ${y})`} data-block="">
      <defs><Lit id={face.id} stops={[[0, "#38bdf8"], [0.5, "#0284c7"], [1, "#075985"]]} /></defs>
      <rect width={size} height={size} rx={3.5} fill={face.url} stroke="#0c4a6e" strokeWidth={1} />
      <rect x={2.6} y={2.4} width={size - 5.2} height={4} rx={2} fill="#fff" opacity={0.4} />
    </g>
  );
};

/** A satin ribbon with a stitched edge. Its ends are straight, so its length is plain. */
export const Ribbon: React.FC<{ x: number; y: number; width: number; height: number; colour: string }> = ({ x, y, width, height, colour }) => {
  const id = useIds(), shine = id("shine");
  return (
    <g transform={`translate(${x} ${y})`}>
      <defs><Shine id={shine.id} /></defs>
      <rect x={0.6} y={1.4} width={width - 1.2} height={height} rx={1.6} fill="#0f172a" opacity={0.18} />
      <rect width={width} height={height} rx={1.2} fill={colour} data-length={width / 10} />
      <rect width={width} height={height} rx={1.2} fill={shine.url} />
      {[1.5, height - 1.5].map((at) => <path key={at} d={`M2 ${at}H${width - 2}`} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.6} strokeDasharray="1.8 1.4" />)}
    </g>
  );
};

/** A piece of twisted string. */
export const Twine: React.FC<{ x: number; y: number; width: number }> = ({ x, y, width }) => {
  const turns = Math.floor((width - 2) / 3);
  return (
    <g transform={`translate(${x} ${y})`} data-string={width}>
      <rect width={width} height={4} rx={2} fill="#78716c" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.4} />
      {Array.from({ length: turns }, (_, i) => <path key={i} d={`M${1.6 + i * 3} 3.2Q${2.6 + i * 3} 2.4 ${3.4 + i * 3} 0.8`} fill="none" stroke="#e7e5e4" strokeWidth={0.9} strokeLinecap="round" />)}
    </g>
  );
};

/** A balance scale, tipped by `tilt` degrees. A pan's floor is at 48 or 240 across, `dip` lower or higher than 98. */
export const Scale: React.FC<{ tilt: number; dip: number }> = ({ tilt, dip }) => {
  const id = useIds(), beam = id("beam"), pan = id("pan"), post = id("post"), knob = id("knob");
  return (
    <svg viewBox="0 0 288 176" className="absolute inset-0" aria-hidden="true">
      <defs>
        <Lit id={beam.id} stops={[[0, "#c4b5fd"], [0.45, "#7c3aed"], [1, "#4c1d95"]]} />
        <Lit id={pan.id} stops={[[0, "#8b5cf6"], [1, "#4c1d95"]]} />
        <linearGradient id={post.id}><stop offset={0} stopColor="#64748b" /><stop offset={0.35} stopColor="#f1f5f9" /><stop offset={1} stopColor="#64748b" /></linearGradient>
        <radialGradient id={knob.id} cx={0.35} cy={0.3} r={0.8}><stop offset={0} stopColor="#fecdd3" /><stop offset={0.5} stopColor="#e11d48" /><stop offset={1} stopColor="#9f1239" /></radialGradient>
      </defs>
      <ellipse cx={144} cy={168} rx={54} ry={6} fill="#0f172a" opacity={0.14} />
      <path d="M137 98H151L155 156H133z" fill={post.url} />
      <path d="M96 166Q98 154 122 153H166Q190 154 192 166z" fill={post.url} />
      <g transform={`rotate(${tilt} 144 112)`}><rect x={44} y={106} width={200} height={12} rx={6} fill={beam.url} /></g>
      <circle cx={144} cy={112} r={11} fill={knob.url} />
      {[[48, dip], [240, -dip]].map(([x, low]) => (
        <g key={x} transform={`translate(${x} ${98 + low})`}>
          <path d="M-46 -5H46Q38 14 0 14Q-38 14 -46 -5z" fill={pan.url} />
          <ellipse cy={-5} rx={46} ry={6} fill="#ddd6fe" stroke="#7c3aed" strokeWidth={2} />
        </g>
      ))}
    </svg>
  );
};

const NOTE: Record<number, string> = { 100: "#0f766e", 200: "#c2410c", 500: "#be185d", 1000: "#6d28d9", 2000: "#0369a1", 5000: "#15803d", 10000: "#1e3a8a" };
/** Play money, like no real note: the number is what matters. */
export const Note: React.FC<{ value: number }> = ({ value }) => (
  <span className="relative flex h-12 w-24 items-center justify-center overflow-hidden rounded-md text-lg font-extrabold tabular-nums text-white shadow-md" style={{ background: NOTE[value] }} data-note={value}>
    <svg viewBox="0 0 96 48" className="absolute inset-0 size-full" fill="none" stroke="#fff" aria-hidden="true">
      <path d="M0 0H96V20Q48 30 0 14z" fill="#fff" fillOpacity={0.1} stroke="none" />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M4 ${32 + i * 4}q11 -7 22 0t22 0t22 0t22 0`} strokeOpacity={0.22} />)}
      <rect x={3.5} y={3.5} width={89} height={41} rx={3} strokeOpacity={0.75} strokeWidth={1.4} />
      {[[10, 10], [86, 10], [10, 38], [86, 38]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y - 4}l1.3 2.7 2.7 1.3-2.7 1.3L${x} ${y + 4}l-1.3-2.7-2.7-1.3 2.7-1.3z`} fill="#fff" fillOpacity={0.8} stroke="none" />)}
    </svg>
    <span className="relative flex items-center">{value.toLocaleString("en-US")}<span className="ml-1 text-2xl leading-none">៛</span></span>
  </span>
);

/** A clock whose hour hand moves on with the minutes. `hourAt` puts that hand somewhere else; `ticks` draws the minutes. */
export const Clock: React.FC<{ minutes: number; label: string; hourAt?: number; ticks?: boolean; className?: string }> = ({ minutes, label, hourAt = minutes, ticks, className = "size-full" }) => {
  const hand = (turn: number, length: number, width: number, colour: string, name: string) => <path d={`M50 54V${50 - length}`} stroke={colour} strokeWidth={width} strokeLinecap="round" transform={`rotate(${turn} 50 50)`} data-hand={name} data-turn={turn} />;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={label}>
      <circle cx={50} cy={50} r={46} fill="#ffffff" stroke={FILL.purple} strokeWidth={5} />
      {ticks && Array.from({ length: 60 }, (_, i) => <path key={i} d={`M50 ${i % 5 ? 7.6 : 7}V${i % 5 ? 8.6 : 10}`} stroke={INK} strokeWidth={i % 5 ? 0.7 : 1.3} transform={`rotate(${i * 6} 50 50)`} />)}
      {Array.from({ length: 12 }, (_, i) => {
        const n = i + 1, a = (n * Math.PI) / 6;
        return <text key={n} x={50 + 35 * Math.sin(a)} y={50 - 35 * Math.cos(a) + 3.8} textAnchor="middle" fontSize={11} fontWeight={800} fill={INK}>{n}</text>;
      })}
      {hand((hourAt / 2) % 360, 18, 5.5, FILL.red, "hour")}{hand((minutes % 60) * 6, 28, 3.4, INK, "minute")}
      <circle cx={50} cy={50} r={3.6} fill={INK} />
    </svg>
  );
};
