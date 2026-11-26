import React from "react";

/**
 * Wonder Lab's pictures: one flat style, one 64×64 grid, one palette.
 *
 * Drawn here rather than borrowed, so every picture a child compares is the
 * same size, weight and style — a distractor never stands out because it came
 * from a different set. Each drawing is the real thing it names, simplified:
 * a waxing crescent is lit on the right, morning shadows fall away from a low
 * eastern Sun, a froglet still has its tail. Koda keeps to its readable palette: the Sun and
 * ripe rice are orange, as Koda's palette requires.
 */

const P = {
  ink: "#334155",
  inkSoft: "#64748B",
  skin: "#E8B48A",
  skinD: "#C98B5E",
  green: "#22C55E",
  greenD: "#15803D",
  leaf: "#4ADE80",
  brown: "#8B5E3C",
  brownD: "#6B4428",
  tan: "#D9A066",
  orange: "#FB923C",
  orangeD: "#EA580C",
  orangeL: "#FDBA74",
  peach: "#FFEDD5",
  sky: "#38BDF8",
  skyL: "#BAE6FD",
  skyXL: "#E0F2FE",
  water: "#0EA5E9",
  night: "#1E293B",
  moon: "#E2E8F0",
  grey: "#94A3B8",
  greyL: "#CBD5E1",
  greyXL: "#F1F5F9",
  white: "#FFFFFF",
  rose: "#F43F5E",
  roseL: "#FDA4AF",
  pink: "#F472B6",
  violet: "#8B5CF6",
  violetL: "#C4B5FD",
  emerald: "#10B981",
  emeraldL: "#6EE7B7",
} as const;

type Draw = () => React.ReactElement;

/* ---------- shared parts ---------- */

const SkyBox: React.FC<{ fill: string; children?: React.ReactNode }> = ({ fill, children }) => (
  <>
    <rect x="2" y="2" width="60" height="60" rx="12" fill={fill} />
    {children}
  </>
);
const Ground: React.FC<{ y?: number; fill?: string }> = ({ y = 48, fill = P.leaf }) => (
  <path d={`M2 ${y}H62V50a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z`} fill={fill} />
);
const Sun: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 7 }) => (
  <g>
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return (
        <line key={i} x1={x + Math.cos(a) * (r + 3)} y1={y + Math.sin(a) * (r + 3)} x2={x + Math.cos(a) * (r + 7)} y2={y + Math.sin(a) * (r + 7)}
          stroke={P.orangeL} strokeWidth="3" strokeLinecap="round" />
      );
    })}
    <circle cx={x} cy={y} r={r} fill={P.orange} />
  </g>
);
const Star: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-4L1.2-1.2L4 0L1.2 1.2L0 4L-1.2 1.2L-4 0L-1.2-1.2Z" fill={P.white} />
);
const Crescent: React.FC<{ x: number; y: number; r: number; bg: string }> = ({ x, y, r, bg }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={P.moon} />
    <circle cx={x - r * 0.55} cy={y} r={r * 0.95} fill={bg} />
  </g>
);
const HalfMoon: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#334155" />
    <path d={`M${x} ${y - r}A${r} ${r} 0 0 1 ${x} ${y + r}Z`} fill={P.moon} />
  </g>
);
const FullMoon: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={P.moon} />
    <circle cx={x - r * 0.3} cy={y - r * 0.2} r={r * 0.18} fill={P.greyL} />
    <circle cx={x + r * 0.35} cy={y + r * 0.3} r={r * 0.24} fill={P.greyL} />
    <circle cx={x + r * 0.1} cy={y - r * 0.5} r={r * 0.1} fill={P.greyL} />
  </g>
);
const Tree: React.FC<{ x: number; base: number; h?: number; fruit?: boolean }> = ({ x, base, h = 1, fruit }) => (
  <g>
    <rect x={x - 3 * h} y={base - 18 * h} width={6 * h} height={18 * h} rx={2} fill={P.brown} />
    <circle cx={x} cy={base - 26 * h} r={14 * h} fill={P.green} />
    <circle cx={x - 7 * h} cy={base - 22 * h} r={8 * h} fill={P.greenD} opacity="0.35" />
    {fruit && [[-6, -24], [5, -30], [7, -19], [-3, -33]].map(([dx, dy], i) => (
      <ellipse key={i} cx={x + dx * h} cy={base + dy * h} rx={3 * h} ry={2.4 * h} fill={P.orange} />
    ))}
  </g>
);
const Person: React.FC<{ x: number; base: number; h: number; shirt: string }> = ({ x, base, h, shirt }) => (
  <g>
    <circle cx={x} cy={base - h + 6} r={6} fill={P.skin} />
    <path d={`M${x - 6} ${base - h + 6}a6 6 0 0 1 12 0q-6-5-12 0Z`} fill={P.ink} />
    <rect x={x - 7} y={base - h + 13} width="14" height={h * 0.45} rx="5" fill={shirt} />
    <rect x={x - 5} y={base - h + 13 + h * 0.45 - 3} width="4" height={base - (base - h + 10 + h * 0.45)} rx="2" fill={P.ink} />
    <rect x={x + 1} y={base - h + 13 + h * 0.45 - 3} width="4" height={base - (base - h + 10 + h * 0.45)} rx="2" fill={P.ink} />
  </g>
);
const Eye: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 1.8 }) => <circle cx={x} cy={y} r={r} fill={P.ink} />;

/** A whole plant with one part in colour and the rest grey: plant parts are pointed at, not named. */
const PlantDiagram: React.FC<{ on: "root" | "stem" | "leaf" | "flower" }> = ({ on }) => {
  const col = (part: typeof on, colour: string) => (part === on ? colour : P.greyL);
  return (
    <g>
      <rect x="4" y="40" width="56" height="20" rx="6" fill={P.peach} />
      <g stroke={col("root", P.brown)} strokeWidth={on === "root" ? 3 : 2} strokeLinecap="round" fill="none">
        <path d="M32 40v12M32 44l-8 8M32 44l8 8M32 48l-5 8M32 48l5 8" />
      </g>
      <rect x="30" y="18" width="4" height="22" rx="2" fill={col("stem", P.greenD)} />
      <path d="M32 32c-6-6-14-6-18-2 5 5 13 5 18 2Z" fill={col("leaf", P.green)} />
      <path d="M32 26c6-6 14-6 18-2-5 5-13 5-18 2Z" fill={col("leaf", P.green)} />
      <g fill={col("flower", P.pink)}>
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="32" cy="9" rx="3.4" ry="6" transform={`rotate(${a} 32 14)`} />
        ))}
      </g>
      <circle cx="32" cy="14" r="3" fill={col("flower", P.orange)} />
    </g>
  );
};

const Dog: React.FC<{ x?: number; y?: number; s?: number; coat?: string; spot?: string }> = ({ x = 0, y = 0, s = 1, coat = P.tan, spot }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="30" cy="38" rx="16" ry="9" fill={coat} />
    {spot && <ellipse cx="26" cy="36" rx="5" ry="4" fill={spot} />}
    <rect x="17" y="42" width="5" height="12" rx="2.5" fill={coat} />
    <rect x="37" y="42" width="5" height="12" rx="2.5" fill={coat} />
    <path d="M45 34q8-6 6-12" stroke={coat} strokeWidth="4" strokeLinecap="round" fill="none" />
    <circle cx="16" cy="28" r="9" fill={coat} />
    <ellipse cx="11" cy="24" rx="4" ry="7" fill={P.brownD} transform="rotate(20 11 24)" />
    <ellipse cx="9" cy="31" rx="4" ry="3" fill={coat} />
    <circle cx="6" cy="30" r="1.6" fill={P.ink} />
    <Eye x={15} y={26} />
  </g>
);
const Cat: React.FC<{ x?: number; y?: number; s?: number; coat?: string; patch?: string }> = ({ x = 0, y = 0, s = 1, coat = P.grey, patch }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M42 52q14-2 10-16" stroke={coat} strokeWidth="4" strokeLinecap="round" fill="none" />
    <ellipse cx="32" cy="44" rx="13" ry="12" fill={coat} />
    {patch && <ellipse cx="36" cy="44" rx="6" ry="7" fill={patch} />}
    <circle cx="32" cy="24" r="11" fill={coat} />
    <path d="M22 20l2-11 7 6ZM42 20l-2-11-7 6Z" fill={coat} />
    <Eye x={28} y={23} />
    <Eye x={36} y={23} />
    <path d="M30 28l2 2 2-2" stroke={P.ink} strokeWidth="1.2" fill="none" strokeLinecap="round" />
  </g>
);
const Chick: React.FC<{ x?: number; y?: number; s?: number }> = ({ x = 0, y = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="32" cy="40" rx="13" ry="11" fill={P.orangeL} />
    <circle cx="32" cy="26" r="9" fill={P.orangeL} />
    <path d="M40 26l6 2-6 2Z" fill={P.orangeD} />
    <Eye x={35} y={24} />
    <path d="M27 50v6M37 50v6" stroke={P.orangeD} strokeWidth="2" strokeLinecap="round" />
  </g>
);
const Hen: React.FC<{ x?: number; y?: number; s?: number; rooster?: boolean }> = ({ x = 0, y = 0, s = 1, rooster }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {rooster && <path d="M14 34q-8-16 2-22 2 10 6 14q-2-14 8-16-2 12 2 20Z" fill={P.emerald} />}
    {!rooster && <path d="M14 36q-6-10 2-14l6 10Z" fill={P.greyXL} stroke={P.greyL} />}
    <ellipse cx="30" cy="40" rx="16" ry="12" fill={P.white} stroke={P.greyL} strokeWidth="1.5" />
    <path d="M24 40q6 6 14 0" stroke={P.greyL} strokeWidth="1.5" fill="none" />
    <circle cx="42" cy="24" r="8" fill={P.white} stroke={P.greyL} strokeWidth="1.5" />
    <path d={rooster ? "M37 17q2-7 5-3 2-5 5 0 3-2 2 5Z" : "M39 17q2-4 4-1 2-3 4 1v2h-8Z"} fill={P.rose} />
    <path d="M42 30q1 5 3 4l1-4Z" fill={P.rose} />
    <path d="M49 23l6 2-6 3Z" fill={P.orange} />
    <Eye x={44} y={22} />
    <path d="M26 51v7M34 51v7" stroke={P.orangeD} strokeWidth="2" strokeLinecap="round" />
  </g>
);
const Duck: React.FC<{ x?: number; y?: number; s?: number }> = ({ x = 0, y = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M10 38q-2-8 6-8h20q6-12 14-10 6 2 4 8l6 2-7 3q-1 5-3 7 0 12-20 12H22q-12 0-12-14Z" fill={P.white} stroke={P.greyL} strokeWidth="1.5" />
    <path d="M54 28l7 2-7 3Z" fill={P.orange} />
    <Eye x={48} y={25} />
    <path d="M22 40q8 6 18 0" stroke={P.greyL} strokeWidth="1.5" fill="none" />
    <path d="M24 52l-4 8h10ZM36 52l-4 8h10Z" fill={P.orange} />
  </g>
);
const Fish: React.FC<{ x?: number; y?: number; s?: number }> = ({ x = 0, y = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M10 32l-6-10v20Z" fill={P.water} transform="translate(4 0)" />
    <ellipse cx="34" cy="32" rx="20" ry="12" fill={P.sky} />
    <path d="M30 21q6-8 12 0Z" fill={P.water} />
    <path d="M30 43q6 6 10 0Z" fill={P.water} />
    <path d="M44 26q-3 6 0 12" stroke={P.water} strokeWidth="1.5" fill="none" />
    <Eye x={48} y={29} r={2.2} />
  </g>
);
const Frog: React.FC<{ x?: number; y?: number; s?: number; tail?: boolean }> = ({ x = 0, y = 0, s = 1, tail }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {tail && <path d="M18 44q-10 2-12-4" stroke={P.green} strokeWidth="4" strokeLinecap="round" fill="none" />}
    <path d="M14 50q-4-4 4-6l6 4ZM50 50q4-4-4-6l-6 4Z" fill={P.greenD} />
    <ellipse cx="32" cy="40" rx="17" ry="12" fill={P.green} />
    <circle cx="24" cy="27" r="6" fill={P.green} />
    <circle cx="40" cy="27" r="6" fill={P.green} />
    <circle cx="24" cy="26" r="3" fill={P.white} />
    <circle cx="40" cy="26" r="3" fill={P.white} />
    <Eye x={24.5} y={26.5} r={1.5} />
    <Eye x={40.5} y={26.5} r={1.5} />
    <path d="M24 40q8 5 16 0" stroke={P.greenD} strokeWidth="1.8" fill="none" strokeLinecap="round" />
  </g>
);
const Butterfly: Draw = () => (
  <g>
    <path d="M32 30C22 12 6 14 8 26c2 10 14 10 24 6Z" fill={P.violet} />
    <path d="M32 30C42 12 58 14 56 26c-2 10-14 10-24 6Z" fill={P.violet} />
    <path d="M32 34c-10 0-20 6-16 14 4 6 12 0 16-10Z" fill={P.pink} />
    <path d="M32 34c10 0 20 6 16 14-4 6-12 0-16-10Z" fill={P.pink} />
    <circle cx="18" cy="24" r="3" fill={P.violetL} />
    <circle cx="46" cy="24" r="3" fill={P.violetL} />
    <rect x="30" y="20" width="4" height="28" rx="2" fill={P.ink} />
    <path d="M31 21q-4-8-8-9M33 21q4-8 8-9" stroke={P.ink} strokeWidth="1.5" fill="none" strokeLinecap="round" />
  </g>
);
const Caterpillar: Draw = () => (
  <g>
    <path d="M4 50h56" stroke={P.greenD} strokeWidth="3" strokeLinecap="round" />
    {[12, 20, 28, 36, 44].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 40 : 42} r="7" fill={i % 2 ? P.green : P.leaf} />)}
    <circle cx="52" cy="36" r="8" fill={P.green} />
    <Eye x={55} y={34} />
    <path d="M50 28l-2-6M55 28l2-6" stroke={P.ink} strokeWidth="1.5" strokeLinecap="round" />
  </g>
);
const Seed: Draw = () => (
  <g>
    <ellipse cx="32" cy="34" rx="14" ry="20" fill={P.tan} transform="rotate(20 32 34)" />
    <path d="M26 20q6 14 0 28" stroke={P.brown} strokeWidth="1.5" fill="none" transform="rotate(20 32 34)" opacity="0.6" />
    <ellipse cx="27" cy="26" rx="3" ry="6" fill={P.peach} opacity="0.7" transform="rotate(20 32 34)" />
  </g>
);
const Sprout: Draw = () => (
  <g>
    <path d="M10 54q22-10 44 0Z" fill={P.brown} />
    <rect x="31" y="28" width="3" height="22" rx="1.5" fill={P.greenD} />
    <path d="M32 34c-4-10-14-12-18-8 4 8 12 10 18 8Z" fill={P.green} />
    <path d="M33 30c4-10 14-12 18-8-4 8-12 10-18 8Z" fill={P.leaf} />
  </g>
);
const RiceTufts: React.FC<{ y: number; h: number; colour: string; heads?: boolean; xs?: number[] }> = ({ y, h, colour, heads, xs = [14, 26, 38, 50] }) => (
  <g>
    {xs.map((x) => (
      <g key={x}>
        {[-5, -2.5, 0, 2.5, 5].map((dx) => (
          <path key={dx} d={`M${x} ${y}Q${x + dx * 0.2} ${y - h * 0.6} ${x + dx} ${y - h + Math.abs(dx) * 1.2}`} stroke={colour} strokeWidth="2" strokeLinecap="round" fill="none" />
        ))}
        {heads && <path d={`M${x + 1} ${y - h + 2}q5 1 6 9`} stroke={P.orangeD} strokeWidth="3" strokeLinecap="round" strokeDasharray="2 1.5" fill="none" />}
      </g>
    ))}
  </g>
);
const Mango: React.FC<{ x?: number; y?: number; s?: number }> = ({ x = 0, y = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M18 18c10-8 26-6 30 8 4 14-4 28-16 30-12 2-18-8-16-20 1-6-4-12 2-18Z" fill={P.orange} transform="rotate(-20 32 34)" />
    <path d="M20 20c6-6 16-8 24-4-8 0-14 4-18 12Z" fill={P.green} opacity="0.6" transform="rotate(-20 32 34)" />
    <path d="M24 14q-2-6 2-8" stroke={P.brown} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    <path d="M26 8q10-6 16 2-8 4-16-2Z" fill={P.green} />
  </g>
);
const Drum: React.FC<{ rice?: boolean }> = ({ rice }) => (
  <g>
    <path d="M14 30v18q18 10 36 0V30Z" fill={P.rose} />
    <path d="M14 36q18 10 36 0M14 42q18 10 36 0" stroke={P.roseL} strokeWidth="1.5" fill="none" />
    <ellipse cx="32" cy="30" rx="18" ry="6" fill={P.peach} stroke={P.tan} strokeWidth="1.5" />
    {rice
      ? [[24, 16], [30, 10], [37, 14], [42, 20], [27, 22], [34, 20]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="2.4" ry="1.3" fill={P.white} stroke={P.greyL} strokeWidth="0.8" transform={`rotate(${i * 35} ${x} ${y})`} />
      ))
      : <path d="M48 8l-12 18M56 14l-16 14" stroke={P.brown} strokeWidth="3" strokeLinecap="round" />}
    <path d="M8 24q-3 6 0 12M56 24q3 6 0 12" stroke={P.violet} strokeWidth="2" strokeLinecap="round" fill="none" />
  </g>
);

/* ---------- the picture table ---------- */

const PICS: Record<string, Draw> = {
  /* sky and light */
  sun: () => <Sun x={32} y={32} r={12} />,
  moon: () => <SkyBox fill={P.night}><FullMoon x={32} y={32} r={18} /><Star x={10} y={12} s={0.8} /><Star x={54} y={52} s={0.7} /></SkyBox>,
  "moon-crescent": () => <SkyBox fill={P.night}><Crescent x={32} y={32} r={18} bg={P.night} /><Star x={12} y={14} s={0.8} /></SkyBox>,
  "moon-half": () => <SkyBox fill={P.night}><HalfMoon x={32} y={32} r={18} /><Star x={12} y={14} s={0.8} /></SkyBox>,
  "moon-full": () => <SkyBox fill={P.night}><FullMoon x={32} y={32} r={18} /><Star x={12} y={14} s={0.8} /></SkyBox>,
  night: () => <SkyBox fill={P.night}><Crescent x={42} y={20} r={10} bg={P.night} /><Star x={14} y={14} /><Star x={22} y={30} s={0.7} /><Star x={50} y={42} s={0.8} /><Ground y={50} fill="#0F172A" /></SkyBox>,
  stars: () => <SkyBox fill={P.night}>{[[12, 12, 1], [30, 20, 1.3], [50, 12, 0.9], [18, 36, 0.8], [44, 34, 1.2], [28, 48, 0.9], [54, 52, 0.7]].map(([x, y, s], i) => <Star key={i} x={x} y={y} s={s} />)}</SkyBox>,
  sunrise: () => <SkyBox fill={P.peach}><Sun x={16} y={44} r={6} /><Ground y={48} /></SkyBox>,
  midday: () => <SkyBox fill={P.skyL}><Sun x={32} y={14} r={7} /><Ground y={48} /></SkyBox>,
  sunset: () => <SkyBox fill={P.orangeL}><Sun x={48} y={44} r={6} /><Ground y={48} fill={P.green} /></SkyBox>,
  "day-moon": () => <SkyBox fill={P.skyL}><circle cx="40" cy="22" r="12" fill={P.white} opacity="0.6" /><path d="M40 10A12 12 0 0 1 40 34Z" fill={P.white} /><Ground y={50} /></SkyBox>,
  rain: () => (
    <g>
      <path d="M16 34a10 10 0 0 1 4-19 13 13 0 0 1 25 3 8 8 0 0 1 3 16Z" fill={P.grey} />
      {[[20, 42], [30, 46], [40, 42], [24, 54], [36, 56], [46, 52]].map(([x, y], i) => <path key={i} d={`M${x} ${y}q-2 4 0 5q2-1 0-5Z`} fill={P.water} stroke={P.water} strokeWidth="2" strokeLinejoin="round" />)}
    </g>
  ),
  storm: () => (
    <g>
      <path d="M14 34a10 10 0 0 1 4-19 13 13 0 0 1 25 3 8 8 0 0 1 3 16Z" fill={P.inkSoft} />
      <path d="M32 32l-8 14h8l-4 14 14-20h-8l4-8Z" fill={P.violetL} stroke={P.violet} strokeWidth="1.5" strokeLinejoin="round" />
    </g>
  ),
  rainbow: () => (
    <g fill="none" strokeWidth="5" strokeLinecap="round">
      {[[P.rose, 26], [P.orange, 21], [P.green, 16], [P.sky, 11], [P.violet, 6]].map(([c, r]) => <path key={c as string} d={`M${32 - (r as number)} 48a${r} ${r} 0 0 1 ${(r as number) * 2} 0`} stroke={c as string} />)}
    </g>
  ),
  "shadow-morning": () => <SkyBox fill={P.peach}><Sun x={14} y={34} r={4} /><Ground y={46} /><path d="M33 47l26 4-2 3-24-5Z" fill={P.greenD} opacity="0.75" /><Tree x={32} base={47} h={0.75} /></SkyBox>,
  "shadow-midday": () => <SkyBox fill={P.skyL}><Sun x={32} y={9} r={5} /><Ground y={46} /><ellipse cx="32" cy="48" rx="9" ry="2.5" fill={P.greenD} opacity="0.75" /><Tree x={32} base={47} h={0.75} /></SkyBox>,
  "shadow-evening": () => <SkyBox fill={P.orangeL}><Sun x={50} y={34} r={4} /><Ground y={46} fill={P.green} /><path d="M31 47l-26 4 2 3 24-5Z" fill={P.greenD} opacity="0.75" /><Tree x={32} base={47} h={0.75} /></SkyBox>,
  cave: () => (
    <g>
      <path d="M4 58q0-44 28-48 28 4 28 48Z" fill={P.grey} />
      <path d="M16 58q0-28 16-32 16 4 16 32Z" fill="#0F172A" />
      <path d="M10 30l6 2M50 24l6-2M44 44l8 2" stroke={P.inkSoft} strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  mirror: () => (
    <g>
      <ellipse cx="32" cy="28" rx="18" ry="22" fill={P.violet} />
      <ellipse cx="32" cy="28" rx="14" ry="18" fill={P.skyL} />
      <path d="M24 18l10-6M24 26l14-8" stroke={P.white} strokeWidth="3" strokeLinecap="round" />
      <rect x="28" y="48" width="8" height="10" rx="2" fill={P.violet} />
    </g>
  ),
  lamp: () => (
    <g>
      {[0, 45, 90, 135, 180].map((a) => <line key={a} x1="32" y1="26" x2={32 + Math.cos(((a + 180) * Math.PI) / 180) * 26} y2={26 + Math.sin(((a + 180) * Math.PI) / 180) * 26} stroke={P.orangeL} strokeWidth="3" strokeLinecap="round" strokeDasharray="0 18 8 40" />)}
      <circle cx="32" cy="26" r="14" fill={P.peach} stroke={P.orange} strokeWidth="2" />
      <path d="M28 30l4-6 4 6" stroke={P.orange} strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect x="25" y="40" width="14" height="10" rx="2" fill={P.grey} />
      <path d="M25 44h14M25 47h14" stroke={P.greyL} strokeWidth="1.5" />
      <rect x="29" y="50" width="6" height="4" rx="2" fill={P.inkSoft} />
    </g>
  ),
  candle: () => (
    <g>
      <circle cx="32" cy="16" r="10" fill={P.orangeL} opacity="0.45" />
      <path d="M32 6q7 9 0 16-7-7 0-16Z" fill={P.orange} />
      <path d="M32 12q3 5 0 8-3-3 0-8Z" fill={P.peach} />
      <path d="M32 22v4" stroke={P.ink} strokeWidth="1.5" />
      <rect x="24" y="26" width="16" height="28" rx="3" fill={P.roseL} />
      <path d="M28 26v8" stroke={P.white} strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="32" cy="56" rx="14" ry="3" fill={P.greyL} />
    </g>
  ),
  torch: () => (
    <g>
      <path d="M30 26L60 10v32Z" fill={P.orangeL} opacity="0.55" />
      <rect x="6" y="22" width="20" height="12" rx="3" fill={P.inkSoft} />
      <path d="M26 20h6v16h-6Z" fill={P.grey} />
      <rect x="12" y="25" width="6" height="3" rx="1.5" fill={P.rose} />
    </g>
  ),
  spoon: () => (
    <g>
      <ellipse cx="22" cy="24" rx="12" ry="15" fill={P.greyL} transform="rotate(-35 22 24)" />
      <ellipse cx="19" cy="20" rx="3" ry="6" fill={P.white} transform="rotate(-35 22 24)" />
      <path d="M30 34l22 22" stroke={P.greyL} strokeWidth="5" strokeLinecap="round" />
    </g>
  ),
  firefly: () => (
    <SkyBox fill={P.night}>
      <circle cx="38" cy="38" r="12" fill={P.emeraldL} opacity="0.35" />
      <ellipse cx="38" cy="38" rx="6" ry="5" fill={P.emeraldL} />
      <ellipse cx="28" cy="32" rx="8" ry="5" fill={P.inkSoft} />
      <ellipse cx="26" cy="24" rx="7" ry="4" fill={P.greyL} opacity="0.7" transform="rotate(-20 26 24)" />
      <circle cx="20" cy="31" r="3.5" fill={P.rose} />
      <path d="M18 29l-5-6M19 29l-2-8" stroke={P.greyL} strokeWidth="1.2" strokeLinecap="round" />
    </SkyBox>
  ),
  window: () => (
    <g>
      <rect x="8" y="8" width="48" height="48" rx="4" fill={P.brown} />
      <rect x="12" y="12" width="18" height="18" fill={P.skyL} />
      <rect x="34" y="12" width="18" height="18" fill={P.skyL} />
      <rect x="12" y="34" width="18" height="18" fill={P.skyL} />
      <rect x="34" y="34" width="18" height="18" fill={P.skyL} />
      <path d="M15 22l8-8M37 44l8-8" stroke={P.white} strokeWidth="2.5" strokeLinecap="round" />
    </g>
  ),
  "glass-water": () => (
    <g>
      <path d="M18 10h28l-4 46H22Z" fill={P.skyXL} stroke={P.grey} strokeWidth="2" strokeLinejoin="round" />
      <path d="M19.5 26h25l-2.8 30H22.3Z" fill={P.skyL} />
      <path d="M24 30v20" stroke={P.white} strokeWidth="2.5" strokeLinecap="round" />
    </g>
  ),
  bottle: () => (
    <g>
      <rect x="26" y="4" width="12" height="8" rx="2" fill={P.sky} />
      <path d="M27 12h10v6q8 4 8 12v24a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4V30q0-8 8-12Z" fill={P.skyXL} stroke={P.grey} strokeWidth="2" />
      <path d="M24 30v20" stroke={P.white} strokeWidth="2.5" strokeLinecap="round" />
    </g>
  ),
  paper: () => (
    <g>
      <path d="M14 8h28l10 10v38H14Z" fill={P.greyXL} stroke={P.greyL} strokeWidth="1.5" />
      <path d="M42 8v10h10" fill={P.greyL} />
      <circle cx="32" cy="34" r="9" fill={P.orangeL} opacity="0.4" />
    </g>
  ),
  cloth: () => (
    <g>
      <path d="M8 10h48v4H8Z" fill={P.brown} />
      <path d="M10 14q0 22-2 40h48q-2-18-2-40Z" fill={P.violetL} opacity="0.55" />
      <path d="M20 16q-2 18 0 36M32 16q2 18 0 36M44 16q-2 18 0 36" stroke={P.violet} strokeWidth="1" opacity="0.4" fill="none" />
      <circle cx="32" cy="34" r="8" fill={P.orangeL} opacity="0.5" />
    </g>
  ),
  bag: () => (
    <g>
      <path d="M20 18q0-10 4-10M44 18q0-10-4-10" stroke={P.greyL} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M14 18h36l-3 38H17Z" fill={P.greyXL} stroke={P.greyL} strokeWidth="1.5" opacity="0.9" />
      <path d="M22 26q4 10 2 22M38 24q-2 12 2 24" stroke={P.greyL} strokeWidth="1.2" fill="none" />
    </g>
  ),
  door: () => (
    <g>
      <rect x="14" y="6" width="36" height="52" rx="3" fill={P.brown} />
      <rect x="19" y="11" width="26" height="18" rx="2" fill={P.brownD} opacity="0.5" />
      <rect x="19" y="33" width="26" height="20" rx="2" fill={P.brownD} opacity="0.5" />
      <circle cx="43" cy="32" r="2.5" fill={P.orange} />
    </g>
  ),
  pot: () => (
    <g>
      <rect x="10" y="22" width="44" height="6" rx="3" fill={P.inkSoft} />
      <path d="M12 28h40v18a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10Z" fill={P.grey} />
      <path d="M4 32h8M52 32h8" stroke={P.inkSoft} strokeWidth="4" strokeLinecap="round" />
      <path d="M18 34v14" stroke={P.greyL} strokeWidth="3" strokeLinecap="round" />
      <rect x="28" y="16" width="8" height="6" rx="2" fill={P.inkSoft} />
    </g>
  ),
  wall: () => (
    <g>
      <rect x="6" y="8" width="52" height="48" rx="3" fill={P.roseL} />
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <g key={r}>
          <path d={`M6 ${16 + r * 8}h52`} stroke={P.white} strokeWidth="1.5" />
          {[0, 1, 2, 3].map((k) => <path key={k} d={`M${(r % 2 ? 12 : 18) + k * 13} ${8 + r * 8}v8`} stroke={P.white} strokeWidth="1.5" />)}
        </g>
      ))}
    </g>
  ),
  book: () => (
    <g>
      <rect x="14" y="8" width="36" height="48" rx="3" fill={P.rose} />
      <rect x="18" y="8" width="4" height="48" fill="#BE123C" opacity="0.4" />
      <rect x="26" y="16" width="18" height="8" rx="2" fill={P.white} opacity="0.85" />
      <path d="M48 12v42" stroke={P.white} strokeWidth="2" />
    </g>
  ),
  rock: () => (
    <g>
      <path d="M8 50q-2-16 12-24 8-10 20-6 16 4 18 22 2 10-8 12H16q-8 0-8-4Z" fill={P.grey} />
      <path d="M20 30q8-6 16-4" stroke={P.greyL} strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M38 46q6-2 10 2" stroke={P.inkSoft} strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </g>
  ),
  cup: () => (
    <g>
      <path d="M14 18h30v26a10 10 0 0 1-10 10h-10a10 10 0 0 1-10-10Z" fill={P.sky} />
      <path d="M44 24h4a7 7 0 0 1 0 14h-4" stroke={P.sky} strokeWidth="4" fill="none" />
      <path d="M20 24v18" stroke={P.skyL} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  ball: () => (
    <g>
      <circle cx="32" cy="32" r="22" fill={P.rose} />
      <path d="M10 32h44" stroke={P.white} strokeWidth="5" />
      <path d="M32 10q-12 22 0 44" stroke={P.white} strokeWidth="3" fill="none" />
      <circle cx="24" cy="22" r="3" fill={P.white} opacity="0.6" />
    </g>
  ),
  car: () => (
    <g>
      <path d="M6 42v-8q0-6 6-6h6l6-10h18l8 10h4q4 0 4 6v8Z" fill={P.sky} />
      <path d="M26 20h7v8H21ZM36 20h5l6 8H36Z" fill={P.skyXL} />
      <circle cx="18" cy="44" r="6" fill={P.ink} />
      <circle cx="46" cy="44" r="6" fill={P.ink} />
      <circle cx="18" cy="44" r="2.5" fill={P.greyL} />
      <circle cx="46" cy="44" r="2.5" fill={P.greyL} />
    </g>
  ),
  robot: () => (
    <g>
      <path d="M32 6v6" stroke={P.inkSoft} strokeWidth="2" />
      <circle cx="32" cy="5" r="3" fill={P.rose} />
      <rect x="18" y="12" width="28" height="20" rx="5" fill={P.greyL} />
      <circle cx="26" cy="22" r="3.5" fill={P.sky} />
      <circle cx="38" cy="22" r="3.5" fill={P.sky} />
      <rect x="16" y="34" width="32" height="20" rx="5" fill={P.grey} />
      <rect x="26" y="40" width="12" height="6" rx="2" fill={P.violetL} />
      <path d="M16 40h-6M48 40h6M24 54v6M40 54v6" stroke={P.inkSoft} strokeWidth="4" strokeLinecap="round" />
    </g>
  ),
  water: () => (
    <g>
      <path d="M32 6q18 22 18 34a18 18 0 0 1-36 0q0-12 18-34Z" fill={P.sky} />
      <path d="M24 38q0 8 6 10" stroke={P.white} strokeWidth="3" strokeLinecap="round" fill="none" />
    </g>
  ),
  blanket: () => (
    <g>
      <rect x="8" y="18" width="48" height="30" rx="5" fill={P.violet} />
      <path d="M8 26h48M8 40h48" stroke={P.violetL} strokeWidth="3" />
      <path d="M20 18v30M44 18v30" stroke={P.violetL} strokeWidth="1.5" />
    </g>
  ),
  milk: () => (
    <g>
      <path d="M18 10h28l-4 46H22Z" fill={P.greyXL} stroke={P.greyL} strokeWidth="2" strokeLinejoin="round" />
      <path d="M19 18h26l-3.4 38H22.4Z" fill={P.white} stroke={P.greyL} strokeWidth="1" />
    </g>
  ),
  "rice-bowl": () => (
    <g>
      <path d="M14 30q4-14 18-14t18 14Z" fill={P.white} stroke={P.greyL} strokeWidth="1.5" />
      <path d="M8 30h48q-2 22-24 22T8 30Z" fill={P.sky} />
      <path d="M14 38q18 8 36 0" stroke={P.skyL} strokeWidth="2" fill="none" />
    </g>
  ),
  ice: () => (
    <g>
      <rect x="10" y="26" width="22" height="22" rx="4" fill={P.skyL} stroke={P.sky} strokeWidth="1.5" transform="rotate(-8 21 37)" />
      <rect x="30" y="20" width="22" height="22" rx="4" fill={P.skyXL} stroke={P.sky} strokeWidth="1.5" transform="rotate(10 41 31)" />
      <path d="M15 32l6-4M35 26l6-3" stroke={P.white} strokeWidth="2.5" strokeLinecap="round" />
    </g>
  ),
  smoke: () => (
    <g>
      <circle cx="30" cy="30" r="8" fill={P.greyL} />
      <circle cx="38" cy="22" r="7" fill={P.grey} />
      <circle cx="30" cy="14" r="6" fill={P.greyL} />
      <circle cx="38" cy="8" r="4" fill={P.grey} />
      <path d="M32 54q-12-4-8-16 4 6 6 2-2-8 6-14 0 8 6 10 4 8-2 16Z" fill={P.orange} />
      <path d="M32 54q-6-2-4-8 3 3 4 0 4 2 4 6-1 2-4 2Z" fill={P.peach} />
      <path d="M16 58l32-6M16 52l32 6" stroke={P.brown} strokeWidth="5" strokeLinecap="round" />
    </g>
  ),

  /* plants */
  tree: () => <Tree x={32} base={58} h={1.2} />,
  flower: () => (
    <g>
      <path d="M32 30v26" stroke={P.greenD} strokeWidth="3" strokeLinecap="round" />
      <path d="M32 46q-10-6-14 0 8 4 14 0Z" fill={P.green} />
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="32" cy="12" rx="6" ry="9" fill={P.pink} transform={`rotate(${a} 32 22)`} />)}
      <circle cx="32" cy="22" r="5" fill={P.orange} />
    </g>
  ),
  sprout: Sprout,
  seed: Seed,
  "plant-seed": Seed,
  "plant-root": () => <PlantDiagram on="root" />,
  "plant-stem": () => <PlantDiagram on="stem" />,
  "plant-leaf": () => <PlantDiagram on="leaf" />,
  "plant-flower": () => <PlantDiagram on="flower" />,
  "plant-dry": () => (
    <g>
      <path d="M32 44V28q0-12-12-10" stroke={P.brown} strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M21 18q-6 4-6 14 5-3 7-8Z" fill={P.tan} />
      <path d="M24 19q4 6 2 14-4-4-4-10Z" fill={P.tan} />
      <path d="M32 32q8 0 12 10-6 0-12-6Z" fill={P.tan} />
      <path d="M18 44h28l-4 14H22Z" fill={P.orangeD} />
      <rect x="16" y="42" width="32" height="5" rx="2" fill={P.brown} />
      <path d="M23 44l3 2-2 2M38 43l-2 2 3 2" stroke={P.brownD} strokeWidth="1.2" fill="none" />
    </g>
  ),
  "rice-plant": () => <g><path d="M8 56h48" stroke={P.brown} strokeWidth="3" strokeLinecap="round" /><RiceTufts y={56} h={40} colour={P.green} heads xs={[22, 32, 42]} /></g>,
  "rice-field": () => <SkyBox fill={P.skyXL}><rect x="2" y="40" width="60" height="22" rx="0" fill={P.skyL} /><path d="M2 40h60v10a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.skyL} /><RiceTufts y={52} h={22} colour={P.green} xs={[10, 22, 34, 46, 56]} /></SkyBox>,
  "rice-seedling": () => <SkyBox fill={P.skyXL}><path d="M2 44h60v6a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.skyL} /><RiceTufts y={50} h={12} colour={P.leaf} xs={[12, 24, 36, 48]} /></SkyBox>,
  "rice-green": () => <SkyBox fill={P.skyXL}><path d="M2 44h60v6a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.skyL} /><RiceTufts y={50} h={36} colour={P.green} xs={[12, 24, 36, 48]} /></SkyBox>,
  "rice-golden": () => <SkyBox fill={P.peach}><path d="M2 44h60v6a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.tan} /><RiceTufts y={50} h={36} colour={P.tan} heads xs={[12, 24, 36, 48]} /></SkyBox>,
  "rice-harvest": () => (
    <g>
      {[18, 32, 46].map((x) => (
        <g key={x}>
          <path d={`M${x} 56l-6-34M${x} 56v-36M${x} 56l6-34`} stroke={P.tan} strokeWidth="3" strokeLinecap="round" />
          <path d={`M${x - 6} 22q2-6 6-4q4-2 6 4`} stroke={P.orangeD} strokeWidth="3" strokeLinecap="round" strokeDasharray="2 2" fill="none" />
          <rect x={x - 5} y="40" width="10" height="4" rx="2" fill={P.brown} />
        </g>
      ))}
    </g>
  ),
  mango: () => <Mango x={2} y={4} s={1.05} />,
  "mango-tree": () => <Tree x={32} base={60} h={1.15} fruit />,
  "mango-young": () => <Tree x={32} base={58} h={0.7} />,
  "banana-tree": () => (
    <g>
      <rect x="29" y="26" width="7" height="34" rx="3" fill={P.green} />
      <path d="M32 28q-20-10-26 6 14-8 26-4ZM32 26q20-12 28 2-14-6-28 0ZM32 26q-6-20 4-22 2 12-4 22Z" fill={P.leaf} />
      <g fill={P.greenD}>{[0, 1, 2].map((i) => <path key={i} d={`M36 ${36 + i * 6}q8 0 10-4`} stroke={P.greenD} strokeWidth="4" strokeLinecap="round" fill="none" />)}</g>
    </g>
  ),
  "coconut-tree": () => (
    <g>
      <path d="M30 60q2-24 6-40" stroke={P.brown} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M36 20q-20-8-30 6 16-4 30-6ZM36 20q20-10 26 6-12-6-26-6ZM36 20q-8-14 4-18 0 8-4 18ZM36 20q14-14 22-8-12 2-22 8Z" fill={P.green} />
      <circle cx="33" cy="24" r="3.5" fill={P.brownD} />
      <circle cx="39" cy="24" r="3.5" fill={P.brownD} />
    </g>
  ),
  lotus: () => (
    <g>
      <rect x="4" y="36" width="56" height="12" fill={P.skyL} />
      <rect x="4" y="48" width="56" height="12" rx="4" fill={P.brown} />
      <path d="M32 48v6M32 54l-6 4M32 54l6 4" stroke={P.peach} strokeWidth="2" strokeLinecap="round" />
      <path d="M32 48V24" stroke={P.greenD} strokeWidth="2.5" />
      <ellipse cx="48" cy="36" rx="10" ry="3" fill={P.green} />
      <path d="M32 26q-10-2-10-12 6 2 10 10ZM32 26q10-2 10-12-6 2-10 10ZM32 26q-4-12 0-18 4 6 0 18Z" fill={P.pink} />
    </g>
  ),
  durian: () => (
    <g>
      <path d="M32 14V6" stroke={P.brown} strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="32" cy="37" rx="19" ry="21" fill={P.greenD} />
      <ellipse cx="32" cy="37" rx="17" ry="19" fill="#65A30D" />
      {[[24, 24], [32, 22], [40, 24], [20, 32], [28, 31], [36, 31], [44, 32], [18, 41], [26, 40], [34, 40], [42, 40], [22, 49], [30, 49], [38, 49], [46, 47], [32, 56]].map(([x, y], i) => (
        <path key={i} d={`M${x - 3} ${y + 2}L${x} ${y - 3}L${x + 3} ${y + 2}Z`} fill={P.greenD} />
      ))}
    </g>
  ),

  /* animals */
  dog: () => <Dog x={2} y={2} />,
  puppies: () => <g><Dog x={-4} y={10} s={0.62} coat={P.tan} /><Dog x={20} y={18} s={0.62} coat={P.greyL} spot={P.inkSoft} /><Dog x={30} y={4} s={0.62} coat={P.brownD} /></g>,
  cat: () => <Cat />,
  kittens: () => <g><Cat x={-6} y={2} s={0.85} /><Cat x={28} y={26} s={0.5} coat={P.orangeL} /><Cat x={40} y={30} s={0.45} coat={P.grey} patch={P.white} /></g>,
  "cat-carry": () => <g><Cat x={-4} y={0} s={0.95} /><Cat x={26} y={30} s={0.42} coat={P.orangeL} /></g>,
  fish: () => <Fish />,
  bird: () => (
    <g>
      <path d="M14 36l-8 8h12Z" fill={P.violet} />
      <ellipse cx="30" cy="36" rx="16" ry="13" fill={P.violet} />
      <path d="M22 34q10-14 22-6-6 10-22 6Z" fill={P.violetL} />
      <circle cx="42" cy="24" r="9" fill={P.violet} />
      <path d="M50 22l8 3-8 3Z" fill={P.orange} />
      <Eye x={44} y={22} />
      <path d="M26 48l-2 8M34 48l2 8" stroke={P.orangeD} strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  nest: () => (
    <g>
      <path d="M8 40q24 26 48 0Z" fill={P.brown} />
      <path d="M10 42q22 8 44 0" stroke={P.tan} strokeWidth="2" fill="none" />
      {[22, 40].map((x) => (
        <g key={x}>
          <circle cx={x} cy="36" r="7" fill={P.violetL} />
          <path d={`M${x - 3} 30l3-8 3 8Z`} fill={P.orange} />
          <Eye x={x - 3} y={34} r={1.4} />
        </g>
      ))}
      <g transform="translate(26 -4) scale(0.5)">
        <ellipse cx="30" cy="36" rx="16" ry="13" fill={P.violet} />
        <circle cx="42" cy="24" r="9" fill={P.violet} />
        <path d="M44 30l8 10" stroke={P.pink} strokeWidth="3" strokeLinecap="round" />
        <path d="M50 22l8 3-8 3Z" fill={P.orange} />
      </g>
    </g>
  ),
  hen: () => <Hen />,
  rooster: () => <Hen rooster />,
  chick: () => <Chick />,
  "hen-nest": () => (
    <g>
      <Hen x={4} y={-6} s={0.9} />
      <path d="M6 48q26 14 52 0v6q-26 10-52 0Z" fill={P.tan} />
      <ellipse cx="14" cy="50" rx="4" ry="5" fill={P.peach} stroke={P.tan} />
      <ellipse cx="50" cy="50" rx="4" ry="5" fill={P.peach} stroke={P.tan} />
    </g>
  ),
  egg: () => <ellipse cx="32" cy="34" rx="15" ry="20" fill={P.peach} stroke={P.tan} strokeWidth="2" />,
  duck: () => <Duck />,
  ducklings: () => <g><Duck x={-2} y={-4} s={0.66} /><Duck x={28} y={28} s={0.42} /><Duck x={42} y={32} s={0.36} /></g>,
  frog: () => <Frog />,
  froglet: () => <Frog s={0.85} x={6} y={8} tail />,
  tadpole: () => (
    <g>
      <path d="M30 34q14-8 26 2-10 0-26 2Z" fill={P.inkSoft} />
      <circle cx="24" cy="34" r="11" fill={P.ink} />
      <circle cx="20" cy="31" r="2" fill={P.white} />
    </g>
  ),
  "frog-eggs": () => (
    <g>
      {[[20, 22], [32, 18], [44, 24], [16, 36], [28, 32], [40, 36], [24, 46], [36, 48], [48, 44]].map(([x, y], i) => (
        <g key={i}><circle cx={x} cy={y} r="7" fill={P.skyXL} stroke={P.skyL} strokeWidth="1.5" /><circle cx={x} cy={y} r="2.5" fill={P.ink} /></g>
      ))}
    </g>
  ),
  caterpillar: Caterpillar,
  chrysalis: () => (
    <g>
      <path d="M8 10h48" stroke={P.brown} strokeWidth="4" strokeLinecap="round" />
      <path d="M32 10v6" stroke={P.greyL} strokeWidth="2" />
      <path d="M32 16q12 10 8 30-4 10-8 12-4-2-8-12-4-20 8-30Z" fill={P.green} />
      <path d="M28 26q4 12 0 24M36 26q-4 12 0 24" stroke={P.greenD} strokeWidth="1.2" fill="none" />
    </g>
  ),
  butterfly: Butterfly,
  snail: () => (
    <g>
      <path d="M6 50q0-6 10-6h36q6 0 6 6Z" fill={P.greyL} />
      <path d="M50 44q4-10 2-16M54 44q4-8 6-14" stroke={P.greyL} strokeWidth="3" strokeLinecap="round" />
      <circle cx="30" cy="32" r="16" fill={P.orange} />
      <path d="M30 32m-10 0a10 10 0 1 0 10-10 7 7 0 1 0 6 7" stroke={P.orangeD} strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </g>
  ),
  turtle: () => (
    <g>
      <path d="M14 46l-4 8h8ZM46 46l4 8h-8Z" fill={P.green} />
      <circle cx="54" cy="38" r="6" fill={P.green} />
      <Eye x={56} y={36} />
      <path d="M8 44q0-26 24-26t24 26Z" fill={P.greenD} />
      <circle cx="32" cy="30" r="5" fill={P.leaf} /><circle cx="21" cy="37" r="4" fill={P.leaf} /><circle cx="43" cy="37" r="4" fill={P.leaf} />
    </g>
  ),
  elephant: () => (
    <g>
      <ellipse cx="34" cy="34" rx="20" ry="15" fill={P.grey} />
      <rect x="18" y="40" width="7" height="16" rx="3" fill={P.grey} />
      <rect x="40" y="40" width="7" height="16" rx="3" fill={P.grey} />
      <circle cx="16" cy="28" r="12" fill={P.grey} />
      <path d="M10 34q-6 10-2 20 2 2 4 0-2-8 4-16" fill={P.grey} />
      <ellipse cx="22" cy="28" rx="7" ry="10" fill={P.greyL} />
      <Eye x={12} y={25} />
      <path d="M8 34l-2 4" stroke={P.white} strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  rabbit: () => (
    <g>
      <ellipse cx="22" cy="16" rx="4" ry="13" fill={P.greyL} />
      <ellipse cx="32" cy="14" rx="4" ry="13" fill={P.greyL} />
      <ellipse cx="22" cy="16" rx="1.8" ry="9" fill={P.roseL} />
      <ellipse cx="32" cy="14" rx="1.8" ry="9" fill={P.roseL} />
      <ellipse cx="34" cy="46" rx="16" ry="12" fill={P.greyL} />
      <circle cx="27" cy="32" r="9" fill={P.greyL} />
      <circle cx="49" cy="48" r="4" fill={P.white} />
      <Eye x={24} y={31} />
      <circle cx="19" cy="34" r="1.5" fill={P.rose} />
    </g>
  ),
  crocodile: () => (
    <g>
      <path d="M38 56q4-18 18-18 6 0 6 18Z" fill={P.brown} />
      <ellipse cx="48" cy="48" rx="3" ry="4" fill={P.peach} />
      <ellipse cx="55" cy="49" rx="3" ry="4" fill={P.peach} />
      <path d="M2 40q2-6 10-6h14q8-4 14 0l-2 6q-6 6-16 6H8q-6 0-6-6Z" fill={P.greenD} />
      <path d="M38 40q6 2 8 8-6-2-10-4Z" fill={P.greenD} />
      <path d="M14 34l2-4 2 4M20 34l2-4 2 4M26 32l2-4 2 4" fill={P.green} />
      <path d="M2 40h12" stroke={P.green} strokeWidth="1.5" />
      <Eye x={11} y={36} />
      <path d="M10 46v6M28 46v6" stroke={P.greenD} strokeWidth="4" strokeLinecap="round" />
    </g>
  ),
  baby: () => (
    <g>
      <ellipse cx="32" cy="42" rx="16" ry="14" fill={P.skyL} />
      <path d="M18 42q14 6 28 0" stroke={P.sky} strokeWidth="2" fill="none" />
      <circle cx="32" cy="22" r="12" fill={P.skin} />
      <path d="M30 10q2-4 5 0" stroke={P.ink} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M27 22a1.5 1.5 0 0 0 3 0M34 22a1.5 1.5 0 0 0 3 0" stroke={P.ink} strokeWidth="1.5" fill="none" />
      <ellipse cx="32" cy="28" rx="3" ry="2" fill={P.rose} />
    </g>
  ),
  child: () => <Person x={32} base={60} h={40} shirt={P.sky} />,
  adult: () => <Person x={32} base={60} h={56} shirt={P.violet} />,

  /* body */
  ear: () => (
    <g>
      <path d="M38 8c-14 0-22 10-22 22 0 8 4 10 6 14s2 12 10 12c6 0 8-6 8-10" fill={P.skin} />
      <path d="M38 8c10 0 14 10 12 18-2 6-8 8-10 14" fill={P.skin} stroke={P.skinD} strokeWidth="0" />
      <path d="M26 30c0-8 6-12 12-10 6 2 4 10 0 12-2 2-2 6 0 8" stroke={P.skinD} strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
  ),
  eye: () => (
    <g>
      <path d="M6 32q26-26 52 0-26 26-52 0Z" fill={P.white} stroke={P.ink} strokeWidth="2" />
      <circle cx="32" cy="32" r="10" fill={P.brown} />
      <circle cx="32" cy="32" r="5" fill={P.ink} />
      <circle cx="35" cy="29" r="2" fill={P.white} />
      <path d="M14 22l-3-5M24 16l-1-6M40 16l1-6M50 22l3-5" stroke={P.ink} strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  nose: () => (
    <g>
      <path d="M34 8q-4 22-14 32q-4 6 4 10q8 4 16 0q6-3 2-8" fill={P.skin} />
      <path d="M26 44q4 3 8 0" stroke={P.skinD} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M34 8q-4 22-14 32" stroke={P.skinD} strokeWidth="2" fill="none" />
    </g>
  ),
  tongue: () => (
    <g>
      <path d="M8 26q24-10 48 0-4 26-24 26T8 26Z" fill={P.rose} />
      <path d="M12 27q20-4 40 0v4H12Z" fill={P.white} />
      <path d="M20 36q12-4 24 0-2 14-12 14t-12-14Z" fill={P.pink} />
      <path d="M32 38v8" stroke={P.rose} strokeWidth="1.5" strokeLinecap="round" />
    </g>
  ),
  hand: () => (
    <g fill={P.skin}>
      <rect x="18" y="28" width="28" height="28" rx="10" />
      {[[18, 12], [25, 6], [32, 4], [39, 8]].map(([x, y], i) => <rect key={i} x={x} y={y} width="6" height="30" rx="3" />)}
      <rect x="40" y="30" width="6" height="18" rx="3" transform="rotate(-40 43 39)" />
    </g>
  ),
  throat: () => (
    <g>
      <circle cx="28" cy="20" r="13" fill={P.skin} />
      <rect x="22" y="30" width="12" height="16" fill={P.skin} />
      <path d="M12 58q0-12 16-12t16 12Z" fill={P.sky} />
      <rect x="26" y="34" width="16" height="7" rx="3.5" fill={P.skinD} />
      <path d="M46 30q4 6 0 12M51 27q6 9 0 18" stroke={P.violet} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <Eye x={33} y={18} />
      <path d="M31 25q3 2 5 0" stroke={P.ink} strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </g>
  ),

  /* sound makers */
  drum: () => <Drum />,
  "drum-rice": () => <Drum rice />,
  bell: () => (
    <g>
      <path d="M32 8a4 4 0 0 1 4 4q12 4 12 20v10l4 6H12l4-6V32q0-16 12-20a4 4 0 0 1 4-4Z" fill={P.violet} />
      <path d="M22 30q0-10 8-12" stroke={P.violetL} strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="32" cy="52" r="5" fill={P.inkSoft} />
      <path d="M6 24q-3 6 0 12M58 24q3 6 0 12" stroke={P.violet} strokeWidth="2" strokeLinecap="round" fill="none" />
    </g>
  ),
  guitar: () => (
    <g transform="rotate(-35 32 32)">
      <rect x="29" y="2" width="6" height="30" rx="2" fill={P.brownD} />
      <rect x="27" y="0" width="10" height="6" rx="2" fill={P.ink} />
      <path d="M32 26c-10 0-12 8-8 12-8 4-8 20 8 20s16-16 8-20c4-4 2-12-8-12Z" fill={P.tan} />
      <circle cx="32" cy="42" r="4" fill={P.brownD} />
      <path d="M31 4v50M33 4v50" stroke={P.white} strokeWidth="0.8" />
    </g>
  ),
};

/** Steps in an order sequence are drawn as `<seq>-<step>`; most reuse a picture above. */
const ALIASES: Record<string, string> = {
  "mango-seed": "seed",
  "mango-sprout": "sprout",
  "mango-fruit": "mango-tree",
  "chicken-egg": "egg",
  "chicken-chick": "chick",
  "chicken-hen": "hen",
  "frog-eggs": "frog-eggs",
  "frog-tadpole": "tadpole",
  "frog-froglet": "froglet",
  "frog-frog": "frog",
  "butterfly-egg": "egg-small",
  "butterfly-caterpillar": "caterpillar",
  "butterfly-chrysalis": "chrysalis",
  "butterfly-butterfly": "butterfly",
  "person-baby": "baby",
  "person-child": "child",
  "person-adult": "adult",
  "sun-sunrise": "sunrise",
  "sun-midday": "midday",
  "sun-sunset": "sunset",
  "sun-night": "night",
};

PICS["egg-small"] = () => (
  <g>
    <path d="M6 40q26-24 52 0-26 12-52 0Z" fill={P.green} />
    <path d="M32 34v-6" stroke={P.greenD} strokeWidth="1.5" />
    {[[24, 34], [32, 31], [40, 34]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="3" ry="4" fill={P.peach} stroke={P.tan} />)}
  </g>
);

/* ========================================================================== */
/* Grade 2 pictures                                                             */
/* ========================================================================== */

const Bee: React.FC<{ x?: number; y?: number; s?: number; pollen?: boolean }> = ({ x = 0, y = 0, s = 1, pollen }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="26" cy="22" rx="9" ry="6" fill={P.skyXL} stroke={P.skyL} strokeWidth="1.2" transform="rotate(-25 26 22)" />
    <ellipse cx="36" cy="21" rx="8" ry="5" fill={P.skyXL} stroke={P.skyL} strokeWidth="1.2" transform="rotate(20 36 21)" />
    <ellipse cx="32" cy="34" rx="14" ry="10" fill={P.orange} />
    <path d="M26 25v18M32 24v20M38 25v18" stroke={P.ink} strokeWidth="3" />
    <circle cx="46" cy="32" r="6" fill={P.ink} />
    <circle cx="48" cy="30" r="1.4" fill={P.white} />
    <path d="M18 34l-5 0" stroke={P.ink} strokeWidth="2" strokeLinecap="round" />
    <path d="M48 26q2-6 6-7M45 26q0-6 3-8" stroke={P.ink} strokeWidth="1.3" fill="none" strokeLinecap="round" />
    {pollen && [[20, 38], [26, 43], [34, 44], [41, 40], [22, 30], [36, 27], [29, 36], [44, 34]].map(([px, py], i) => <circle key={i} cx={px} cy={py} r="2.4" fill={P.peach} stroke={P.orangeD} strokeWidth="0.8" />)}
  </g>
);
const Blossom: React.FC<{ x: number; y: number; r?: number; petal?: string; centre?: string }> = ({ x, y, r = 1, petal = P.pink, centre = P.orange }) => (
  <g>
    {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={x} cy={y - 7 * r} rx={4.5 * r} ry={7 * r} fill={petal} transform={`rotate(${a} ${x} ${y})`} />)}
    <circle cx={x} cy={y} r={4 * r} fill={centre} />
  </g>
);
const Pot: React.FC<{ x: number; base: number }> = ({ x, base }) => (
  <path d={`M${x - 9} ${base - 12}h18l-3 12h-12Z`} fill={P.orangeD} />
);
const Plant: React.FC<{ x: number; base: number; pale?: boolean; lean?: number }> = ({ x, base, pale, lean = 0 }) => {
  const g = pale ? P.greyL : P.green;
  return (
    <g transform={`rotate(${lean} ${x} ${base - 12})`}>
      <path d={`M${x} ${base - 12}v-20`} stroke={pale ? P.grey : P.greenD} strokeWidth="2.5" strokeLinecap="round" />
      <path d={`M${x} ${base - 22}c-4-6-11-7-13-3 4 5 9 5 13 3Z`} fill={g} />
      <path d={`M${x} ${base - 28}c4-6 11-7 13-3-4 5-9 5-13 3Z`} fill={g} />
      <path d={`M${x} ${base - 32}c-3-5-8-5-9-2 3 3 6 3 9 2Z`} fill={g} />
    </g>
  );
};
const Waves: React.FC<{ y: number; fill?: string }> = ({ y, fill = P.water }) => (
  <path d={`M2 ${y}q5-3 10 0t10 0 10 0 10 0 10 0 10 0 10 0V50a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z`} fill={fill} />
);
const Cloud: React.FC<{ x: number; y: number; s?: number; fill?: string }> = ({ x, y, s = 1, fill = P.white }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M-14 6a7 7 0 0 1 3-13 9 9 0 0 1 17 1 6 6 0 0 1 8 6 6 6 0 0 1-4 6Z" fill={fill} />
);
const Brick: React.FC<{ x: number; y: number }> = ({ x, y }) => <rect x={x} y={y} width="12" height="6" rx="1" fill={P.orangeD} stroke={P.peach} strokeWidth="1" />;
const BrickRows: React.FC<{ x: number; y: number; cols: number; rows: number }> = ({ x, y, cols, rows }) => (
  <g>
    {Array.from({ length: rows }, (_, r) => Array.from({ length: cols - (r % 2 ? 1 : 0) }, (_, c) => (
      <Brick key={`${r}-${c}`} x={x + c * 12 + (r % 2 ? 6 : 0)} y={y + r * 6} />
    )))}
  </g>
);
const Blocks: React.FC<{ items: [number, number, number, number, string][] }> = ({ items }) => (
  <g>{items.map(([bx, by, w, h, c], i) => <rect key={i} x={bx} y={by} width={w} height={h} rx="1.5" fill={c} stroke={P.ink} strokeWidth="1" />)}</g>
);
const Mountain: React.FC<{ snow?: boolean }> = ({ snow }) => (
  <g>
    <path d="M2 54L22 18l10 14 8-12 22 34Z" fill={P.greenD} />
    <path d="M22 18l-6 11 4-1 3 3 3-3 3 3Z" fill={snow ? P.white : P.green} />
    <path d="M40 20l-5 9 3-1 2 3 3-2 2 1Z" fill={snow ? P.white : P.green} />
  </g>
);
const Leaf: React.FC<{ x: number; y: number; a: number; s?: number; fill?: string }> = ({ x, y, a, s = 1, fill = P.green }) => (
  <path transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} d="M0 0c4-6 12-6 14 0-4 6-10 6-14 0Z" fill={fill} />
);

Object.assign(PICS, {
  /* A sour, unripe mango is green (Grade 1 senses: "A green mango tastes sour"). */
  "mango-green": () => (
    <g>
      <path d="M18 18c10-8 26-6 30 8 4 14-4 28-16 30-12 2-18-8-16-20 1-6-4-12 2-18Z" fill={P.green} transform="rotate(-20 32 34)" />
      <path d="M20 20c6-6 16-8 24-4-8 0-14 4-18 12Z" fill={P.leaf} opacity="0.7" transform="rotate(-20 32 34)" />
      <path d="M24 14q-2-6 2-8" stroke={P.brown} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M26 8q10-6 16 2-8 4-16-2Z" fill={P.greenD} />
    </g>
  ),
  /* ---- matter ---- */
  balloon: () => (
    <g>
      <ellipse cx="32" cy="24" rx="15" ry="18" fill={P.rose} />
      <path d="M24 14q3-5 8-5" stroke={P.roseL} strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M30 42h4l-2 3Z" fill={P.rose} />
      <path d="M32 45q-4 6 0 10t0 8" stroke={P.inkSoft} strokeWidth="1.5" fill="none" />
    </g>
  ),
  tyre: () => (
    <g>
      <circle cx="32" cy="32" r="24" fill={P.ink} />
      <circle cx="32" cy="32" r="17" fill={P.greyXL} />
      {[0, 30, 60, 90, 120, 150].map((a) => <path key={a} d="M32 16v32" stroke={P.grey} strokeWidth="1" transform={`rotate(${a} 32 32)`} />)}
      <circle cx="32" cy="32" r="3" fill={P.inkSoft} />
      <path d="M32 8v-4" stroke={P.grey} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  wind: () => (
    <SkyBox fill={P.skyXL}>
      <path d="M8 18h26a6 6 0 1 0-6-6M8 30h38a6 6 0 1 1-6 6M8 42h20" stroke={P.sky} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M50 56V20" stroke={P.brown} strokeWidth="2.5" />
      <path d="M50 20l12 3-12 4Z" fill={P.rose} />
    </SkyBox>
  ),
  oil: () => (
    <g>
      <rect x="26" y="6" width="12" height="6" rx="2" fill={P.emerald} />
      <path d="M27 12h10v6l6 8v28a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4V26l6-8Z" fill={P.orangeL} stroke={P.orange} strokeWidth="1.5" />
      <path d="M21 34h22v20a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4Z" fill={P.orange} opacity="0.55" />
      <path d="M26 30v18" stroke={P.white} strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
    </g>
  ),
  soda: () => (
    <g>
      <path d="M18 10h28l-4 46H22Z" fill={P.skyXL} stroke={P.greyL} strokeWidth="1.5" />
      <path d="M20 22h24l-3 34H23Z" fill={P.rose} opacity="0.75" />
      {[[28, 48, 2], [36, 44, 1.6], [30, 38, 1.4], [38, 32, 1.8], [27, 28, 1.3], [34, 26, 1.2], [32, 16, 1.5], [40, 14, 1.2]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={P.white} stroke={P.roseL} strokeWidth="0.6" />
      ))}
      <path d="M40 4l-4 18" stroke={P.emerald} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  sponge: () => (
    <g>
      <path d="M10 22l8-8h36l-8 8Z" fill={P.orangeL} />
      <path d="M46 22l8-8v28l-8 8Z" fill={P.orangeD} opacity="0.8" />
      <rect x="10" y="22" width="36" height="28" rx="3" fill={P.orange} />
      {[[16, 28], [26, 32], [38, 28], [20, 42], [32, 44], [40, 38], [28, 26]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.2" fill={P.orangeD} />)}
    </g>
  ),
  krama: () => (
    <g>
      <rect x="6" y="14" width="52" height="36" rx="3" fill={P.white} stroke={P.greyL} />
      {[14, 26, 38, 50].map((x) => <rect key={x} x={x - 3} y="14" width="6" height="36" fill={P.rose} opacity="0.7" />)}
      {[22, 34, 46].map((y) => <rect key={y} x="6" y={y - 3} width="52" height="6" fill={P.rose} opacity="0.45" />)}
      <path d="M8 50v6M14 50v6M20 50v6M26 50v6M32 50v6M38 50v6M44 50v6M50 50v6M56 50v6" stroke={P.rose} strokeWidth="1.5" />
    </g>
  ),
  "rubber-band": () => (
    <g fill="none" strokeLinecap="round">
      <path d="M10 32c0-12 20-16 30-10s16 4 16 10-8 14-22 12S10 44 10 32Z" stroke={P.rose} strokeWidth="4" />
      <path d="M16 34c4 4 14 6 22 4" stroke={P.roseL} strokeWidth="1.5" />
    </g>
  ),
  raincoat: () => (
    <g>
      <path d="M22 10q10-6 20 0l10 8 6 20-8 2-4-12v30H18V28l-4 12-8-2 6-20Z" fill={P.sky} />
      <path d="M26 10q6 8 12 0" fill={P.water} />
      <path d="M32 16v42" stroke={P.water} strokeWidth="1.5" />
      {[24, 32, 40].map((y) => <circle key={y} cx="35" cy={y} r="1.4" fill={P.white} />)}
      <path d="M8 6q-1 3 0 4 1-1 0-4ZM56 4q-1 3 0 4 1-1 0-4Z" fill={P.water} stroke={P.water} strokeWidth="1.5" />
    </g>
  ),
  log: () => (
    <g>
      <rect x="6" y="24" width="44" height="18" rx="2" fill={P.brown} />
      <path d="M12 30h20M18 36h24" stroke={P.brownD} strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="50" cy="33" rx="6" ry="9" fill={P.tan} />
      <ellipse cx="50" cy="33" rx="3" ry="5" fill="none" stroke={P.brown} strokeWidth="1" />
    </g>
  ),
  boat: () => (
    <SkyBox fill={P.skyXL}>
      <Waves y={46} />
      <path d="M8 38h48l-8 10H16Z" fill={P.brown} />
      <path d="M12 38h40" stroke={P.brownD} strokeWidth="2" />
      <path d="M30 38V14" stroke={P.brownD} strokeWidth="2" />
      <path d="M32 16l14 18H32Z" fill={P.white} stroke={P.greyL} />
    </SkyBox>
  ),
  house: () => (
    <SkyBox fill={P.skyXL}>
      <Ground y={50} />
      <rect x="14" y="30" width="36" height="22" fill={P.tan} />
      <path d="M8 32l24-18 24 18Z" fill={P.grey} />
      <path d="M14 27l4-3M22 21l4-3M30 15l4 3M38 21l4 3M46 27l4 3" stroke={P.greyXL} strokeWidth="1.5" />
      <rect x="28" y="38" width="9" height="14" fill={P.brownD} />
      <rect x="17" y="35" width="7" height="7" fill={P.skyL} />
      <rect x="41" y="35" width="7" height="7" fill={P.skyL} />
    </SkyBox>
  ),
  "stilt-house": () => (
    <SkyBox fill={P.skyXL}>
      <Waves y={48} fill={P.skyL} />
      {[16, 28, 40, 50].map((x) => <rect key={x} x={x - 1.5} y="30" width="3" height="28" fill={P.brownD} />)}
      <rect x="12" y="20" width="42" height="12" fill={P.tan} />
      <path d="M8 22l25-14 25 14Z" fill={P.orangeD} />
      <rect x="29" y="23" width="7" height="9" fill={P.brownD} />
      <path d="M36 32l8 14" stroke={P.brown} strokeWidth="2" />
    </SkyBox>
  ),
  soup: () => (
    <g>
      <path d="M20 10q-3 4 0 8t0 8M30 8q-3 4 0 8t0 8" stroke={P.greyL} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M6 30h52q0 24-26 24T6 30Z" fill={P.white} stroke={P.greyL} strokeWidth="1.5" />
      <ellipse cx="32" cy="30" rx="26" ry="5" fill={P.orangeL} />
      <circle cx="24" cy="30" r="2" fill={P.green} /><circle cx="38" cy="29" r="2.5" fill={P.orange} />
      <path d="M44 30l12-22" stroke={P.grey} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  "wooden-spoon": () => (
    <g transform="rotate(-35 32 32)">
      <ellipse cx="32" cy="14" rx="8" ry="10" fill={P.tan} />
      <rect x="30" y="22" width="4" height="36" rx="2" fill={P.tan} />
      <path d="M32 26v28" stroke={P.brown} strokeWidth="0.8" opacity="0.6" />
    </g>
  ),
  "ice-melt": () => (
    <g>
      <ellipse cx="32" cy="50" rx="24" ry="6" fill={P.skyL} />
      <rect x="20" y="24" width="22" height="22" rx="6" fill={P.skyXL} stroke={P.sky} strokeWidth="1.5" />
      <path d="M24 30l6-4" stroke={P.white} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M44 40q-1 4 0 5 1-1 0-5ZM16 44q-1 3 0 4 1-1 0-4Z" fill={P.sky} stroke={P.sky} strokeWidth="1.5" />
    </g>
  ),
  "ice-tray": () => (
    <g>
      <rect x="6" y="20" width="52" height="26" rx="4" fill={P.greyL} />
      {[0, 1, 2].map((c) => [0, 1].map((r) => (
        <rect key={`${c}${r}`} x={10 + c * 16} y={23 + r * 11} width="12" height="9" rx="2" fill={P.skyXL} stroke={P.sky} strokeWidth="1" />
      )))}
      <path d="M12 12l3 3M15 12l-3 3M48 10l3 3M51 10l-3 3M30 8l3 3M33 8l-3 3" stroke={P.sky} strokeWidth="1.5" strokeLinecap="round" />
    </g>
  ),
  chocolate: () => (
    <g>
      <rect x="10" y="12" width="44" height="34" rx="3" fill={P.brownD} />
      {[0, 1, 2].map((c) => [0, 1].map((r) => <rect key={`${c}${r}`} x={13 + c * 13.5} y={15 + r * 14.5} width="11" height="12" rx="1.5" fill={P.brown} />))}
      <path d="M20 46q0 8 4 8t3-8M38 46q0 6 3 6t3-6" fill={P.brownD} />
    </g>
  ),
  "egg-fried": () => (
    <g>
      <ellipse cx="32" cy="38" rx="28" ry="12" fill={P.grey} />
      <path d="M8 36l-4-2" stroke={P.inkSoft} strokeWidth="4" strokeLinecap="round" />
      <path d="M16 36q-2-10 10-10 6-6 14-1 10 0 8 9 2 8-10 9-6 4-14 1-8 2-8-8Z" fill={P.white} />
      <circle cx="32" cy="34" r="6" fill={P.orange} />
      <circle cx="30" cy="32" r="1.6" fill={P.orangeL} />
    </g>
  ),
  ash: () => (
    <g>
      <path d="M10 52q22-10 44 0Z" fill={P.greyL} />
      <path d="M14 50l14-8 4 6-14 6ZM36 44l14 6-2 4-14-6Z" fill={P.ink} />
      <path d="M30 44l2-4 3 4ZM24 48l2-3 2 3Z" fill={P.inkSoft} />
      <path d="M30 34q-6-8 0-14t0-14M40 32q-4-6 0-10" stroke={P.grey} strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
    </g>
  ),
  popcorn: () => (
    <g>
      <path d="M16 26h32l-4 32H20Z" fill={P.white} stroke={P.rose} strokeWidth="1.5" />
      {[22, 30, 38].map((x) => <path key={x} d={`M${x} 26l-1 32`} stroke={P.rose} strokeWidth="3" opacity="0.8" />)}
      {[[20, 22], [28, 18], [36, 20], [44, 23], [24, 12], [34, 11], [40, 14]].map(([x, y], i) => (
        <g key={i}><circle cx={x} cy={y} r="5" fill={P.peach} /><circle cx={x + 2} cy={y - 2} r="3" fill={P.white} /></g>
      ))}
    </g>
  ),
  cycle: () => (
    <g fill="none" stroke={P.emerald} strokeWidth="5" strokeLinecap="round">
      <path d="M14 30a18 18 0 0 1 32-10" /><path d="M50 34a18 18 0 0 1-32 10" />
      <path d="M46 10v10H36M18 54V44h10" />
    </g>
  ),
  "one-way": () => (
    <g fill="none" stroke={P.rose} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 32h44M40 20l12 12-12 12" />
    </g>
  ),
  /* ---- building from pieces ---- */
  "house-bricks": () => <g><BrickRows x={14} y={40} cols={3} rows={3} /><Brick x={20} y={26} /><Brick x={34} y={22} /></g>,
  "house-wall": () => <g><BrickRows x={8} y={16} cols={4} rows={7} /><path d="M6 58h52" stroke={P.inkSoft} strokeWidth="2" /></g>,
  "house-house": () => (
    <SkyBox fill={P.skyXL}>
      <Ground y={52} />
      <BrickRows x={12} y={28} cols={3} rows={4} />
      <path d="M8 30l24-18 24 18Z" fill={P.orangeD} stroke={P.brownD} strokeWidth="1" />
      <rect x="27" y="38" width="10" height="14" fill={P.brownD} />
    </SkyBox>
  ),
  "mat-reeds": () => (
    <g>
      {[14, 20, 26, 32, 38, 44, 50].map((x, i) => <path key={x} d={`M${x} 56L${x + (i % 2 ? 4 : -4)} 8`} stroke={i % 2 ? P.tan : P.brown} strokeWidth="3" strokeLinecap="round" />)}
      <path d="M10 46h44" stroke={P.emerald} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  "mat-weave": () => (
    <g>
      {[12, 20, 28, 36, 44, 52].map((x) => <rect key={x} x={x - 2.5} y="8" width="5" height="48" fill={P.tan} />)}
      {[16, 28, 40].map((y, r) => [12, 20, 28, 36, 44, 52].map((x, c) => (c + r) % 2 === 0 && <rect key={`${x}${y}`} x={x - 4} y={y - 3} width="8" height="6" fill={P.violet} />))}
      {[16, 28, 40].map((y) => <path key={y} d={`M8 ${y}h48`} stroke={P.violet} strokeWidth="2" opacity="0.5" />)}
    </g>
  ),
  "mat-mat": () => (
    <g>
      <rect x="6" y="14" width="44" height="40" rx="2" fill={P.tan} />
      {[18, 26, 34, 42].map((y, i) => <rect key={y} x="6" y={y} width="44" height="4" fill={i % 2 ? P.violet : P.rose} opacity="0.8" />)}
      <path d="M50 14q10 0 10 8v24q0 8-10 8Z" fill={P.brown} />
      <path d="M50 18q6 0 6 6v20q0 6-6 6" fill="none" stroke={P.tan} strokeWidth="2" />
    </g>
  ),
  "krama-cotton": () => (
    <g>
      <path d="M32 60V34" stroke={P.greenD} strokeWidth="3" />
      <path d="M32 44l-10-6M32 40l10-6" stroke={P.greenD} strokeWidth="2.5" strokeLinecap="round" />
      {[[32, 24, 11], [18, 32, 8], [46, 28, 8]].map(([x, y, r], i) => (
        <g key={i}>
          <path d={`M${x - r * 0.8} ${y + r * 0.6}l${r * 0.8} ${r * 0.6} ${r * 0.8}-${r * 0.6}`} fill={P.brown} />
          <circle cx={x - r * 0.4} cy={y} r={r * 0.6} fill={P.white} stroke={P.greyL} />
          <circle cx={x + r * 0.4} cy={y} r={r * 0.6} fill={P.white} stroke={P.greyL} />
          <circle cx={x} cy={y - r * 0.4} r={r * 0.6} fill={P.white} stroke={P.greyL} />
        </g>
      ))}
    </g>
  ),
  "krama-thread": () => (
    <g>
      <rect x="20" y="8" width="24" height="6" rx="2" fill={P.brown} />
      <rect x="20" y="50" width="24" height="6" rx="2" fill={P.brown} />
      <rect x="22" y="14" width="20" height="36" fill={P.white} stroke={P.greyL} />
      {[18, 22, 26, 30, 34, 38, 42, 46].map((y) => <path key={y} d={`M22 ${y}h20`} stroke={P.rose} strokeWidth="1.6" />)}
      <path d="M42 30q10 2 14 14" stroke={P.rose} strokeWidth="1.6" fill="none" />
    </g>
  ),
  "blocks-house": () => (
    <Blocks items={[[12, 40, 14, 14, P.sky], [26, 40, 14, 14, P.emerald], [40, 40, 14, 14, P.violet], [19, 26, 14, 14, P.rose], [33, 26, 14, 14, P.orange], [26, 12, 14, 14, P.pink]]} />
  ),
  "blocks-apart": () => (
    <Blocks items={[[6, 42, 14, 14, P.sky], [24, 46, 14, 14, P.emerald], [44, 40, 14, 14, P.violet], [10, 20, 14, 14, P.rose], [30, 24, 14, 14, P.orange], [46, 14, 14, 14, P.pink]]} />
  ),
  "blocks-boat": () => (
    <g>
      <Blocks items={[[4, 36, 14, 14, P.sky], [18, 36, 14, 14, P.emerald], [32, 36, 14, 14, P.violet], [46, 36, 14, 14, P.orange], [25, 22, 14, 14, P.rose], [25, 8, 14, 14, P.pink]]} />
      <path d="M4 50h56l-6 8H10Z" fill={P.skyL} opacity="0.8" />
    </g>
  ),
  /* ---- plants ---- */
  "plants-light": () => (
    <SkyBox fill={P.skyXL}>
      <Sun x={12} y={12} r={5} />
      <path d="M2 54h60v-4H2Z" fill={P.brown} />
      <Pot x={18} base={54} /><Plant x={18} base={54} />
      <Pot x={46} base={54} /><Plant x={46} base={54} />
      <path d="M33 54V22h26v32Z" fill={P.brown} />
      <path d="M33 22l4-5h26l-4 5Z" fill={P.tan} />
      <path d="M59 22l4-5v32l-4 5Z" fill={P.brownD} />
      <path d="M40 30h12" stroke={P.tan} strokeWidth="2" strokeLinecap="round" />
    </SkyBox>
  ),
  "watering-can": () => (
    <g>
      <path d="M14 26h26v26H14Z" fill={P.emerald} />
      <path d="M40 34l14-14 3 3-13 15Z" fill={P.emerald} />
      <path d="M14 30q-8 0-8 10t8 8" stroke={P.emerald} strokeWidth="3.5" fill="none" />
      <path d="M20 26q7-10 14 0" stroke={P.emeraldL} strokeWidth="3" fill="none" />
      {[[58, 26], [60, 32], [56, 34]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill={P.water} />)}
    </g>
  ),
  cupboard: () => (
    <g>
      <rect x="10" y="6" width="44" height="52" rx="3" fill={P.brown} />
      <rect x="14" y="10" width="17" height="44" rx="1" fill={P.brownD} />
      <rect x="33" y="10" width="17" height="44" rx="1" fill={P.night} />
      <path d="M33 10l10 4v36l-10 4Z" fill={P.tan} />
      <circle cx="28" cy="32" r="1.6" fill={P.tan} />
      <Pot x={41} base={52} />
    </g>
  ),
  "plant-window": () => (
    <g>
      <rect x="4" y="6" width="26" height="34" rx="2" fill={P.brown} />
      <rect x="7" y="9" width="9" height="13" fill={P.skyL} /><rect x="18" y="9" width="9" height="13" fill={P.skyL} />
      <rect x="7" y="24" width="9" height="13" fill={P.skyL} /><rect x="18" y="24" width="9" height="13" fill={P.skyL} />
      <Sun x={11} y={15} r={3} />
      <path d="M2 56h60" stroke={P.brown} strokeWidth="4" />
      <Pot x={44} base={54} /><Plant x={44} base={54} />
    </g>
  ),
  "pot-plant": () => <g transform="translate(-12.8 -14.8) scale(1.4)"><Pot x={32} base={52} /><Plant x={32} base={52} /></g>,
  coconut: () => (
    <g>
      <circle cx="32" cy="34" r="20" fill={P.brown} />
      <path d="M16 26q8-10 20-10" stroke={P.tan} strokeWidth="2" fill="none" />
      <circle cx="26" cy="30" r="2.5" fill={P.brownD} /><circle cx="36" cy="30" r="2.5" fill={P.brownD} /><circle cx="31" cy="38" r="2.5" fill={P.brownD} />
    </g>
  ),
  "coconut-sea": () => (
    <SkyBox fill={P.skyXL}>
      <Cloud x={46} y={14} />
      <circle cx="30" cy="40" r="9" fill={P.brown} />
      <path d="M22 36q4-6 10-6" stroke={P.tan} strokeWidth="1.5" fill="none" />
      <Waves y={42} />
    </SkyBox>
  ),
  burr: () => (
    <g>
      <circle cx="32" cy="32" r="12" fill={P.brown} />
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i * Math.PI * 2) / 14;
        const x1 = 32 + Math.cos(a) * 12, y1 = 32 + Math.sin(a) * 12, x2 = 32 + Math.cos(a) * 22, y2 = 32 + Math.sin(a) * 22;
        return <path key={i} d={`M${x1} ${y1}L${x2} ${y2}q${Math.cos(a + 1.6) * 4} ${Math.sin(a + 1.6) * 4} ${-Math.cos(a) * 3} ${-Math.sin(a) * 3}`} stroke={P.brownD} strokeWidth="2" fill="none" strokeLinecap="round" />;
      })}
    </g>
  ),
  kapok: () => (
    <SkyBox fill={P.skyXL}>
      {[[20, 40], [42, 24], [50, 46]].map(([x, y], i) => (
        <g key={i}>
          {Array.from({ length: 9 }, (_, k) => <path key={k} d={`M${x} ${y}l${Math.cos(k * 0.7 - 2.8) * 11} ${Math.sin(k * 0.7 - 2.8) * 11}`} stroke={P.white} strokeWidth="2" strokeLinecap="round" />)}
          <ellipse cx={x} cy={y + 2} rx="2.5" ry="3.5" fill={P.ink} />
        </g>
      ))}
      <path d="M6 14h16M10 20h10" stroke={P.sky} strokeWidth="2.5" strokeLinecap="round" />
    </SkyBox>
  ),
  "winged-seed": () => (
    <g>
      <path d="M30 44C20 30 16 14 22 6c6 4 10 20 10 36Z" fill={P.tan} stroke={P.brown} strokeWidth="1.2" />
      <path d="M34 44c10-14 14-30 8-38-6 4-10 20-10 36Z" fill={P.tan} stroke={P.brown} strokeWidth="1.2" />
      <path d="M24 10q4 16 8 32M40 10q-4 16-8 32" stroke={P.brown} strokeWidth="0.8" fill="none" />
      <circle cx="32" cy="50" r="8" fill={P.brown} />
      <path d="M46 50a8 8 0 0 0 6-10M14 40a8 8 0 0 0 4 10" stroke={P.sky} strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  ),
  "bird-fruit": () => (
    <g>
      <path d="M2 50q20-6 34 0" stroke={P.brown} strokeWidth="3" fill="none" />
      <Leaf x={6} y={50} a={-150} />
      <g transform="translate(0 -2)">
        <path d="M14 36l-8 8h12Z" fill={P.violet} />
        <ellipse cx="28" cy="36" rx="14" ry="11" fill={P.violet} />
        <circle cx="40" cy="26" r="8" fill={P.violet} />
        <path d="M47 24l8 3-8 3Z" fill={P.orange} />
        <Eye x={42} y={24} />
      </g>
      <circle cx="56" cy="26" r="4" fill={P.rose} />
      <path d="M56 22q2-4 4-4" stroke={P.greenD} strokeWidth="1.5" fill="none" />
    </g>
  ),
  pod: () => (
    <g>
      <path d="M8 50q10-4 16-14" stroke={P.greenD} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M24 36q6-18 26-24-6 12-24 26Z" fill={P.tan} stroke={P.brown} strokeWidth="1.5" />
      <path d="M24 36q16-4 30 4-14 6-30-2Z" fill={P.tan} stroke={P.brown} strokeWidth="1.5" />
      {[[40, 24], [50, 30], [58, 14], [44, 50], [56, 50]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="3.4" ry="2.8" fill={P.brown} />)}
      <path d="M52 22l4-4M54 34l5 1M48 44l2 3M46 18l1-5" stroke={P.inkSoft} strokeWidth="1.4" strokeLinecap="round" />
    </g>
  ),
  /* ---- bees ---- */
  bee: () => <Bee />,
  "bee-flower": () => (
    <g>
      <path d="M32 40v22" stroke={P.greenD} strokeWidth="3" strokeLinecap="round" />
      <Blossom x={32} y={40} r={1.6} />
      <Bee x={18} y={-4} s={0.6} />
    </g>
  ),
  "bee-pollen": () => <Bee pollen />,
  hive: () => (
    <g>
      <path d="M32 2v6" stroke={P.brown} strokeWidth="3" />
      {[[32, 16, 18], [32, 28, 22], [32, 40, 22], [32, 51, 17]].map(([x, y, rx], i) => <ellipse key={i} cx={x} cy={y} rx={rx} ry="7" fill={i % 2 ? P.orange : P.orangeL} />)}
      <ellipse cx="32" cy="46" rx="5" ry="4" fill={P.brownD} />
      {[[24, 22], [36, 22], [20, 32], [30, 32], [42, 32], [26, 40], [40, 40]].map(([x, y], i) => (
        <path key={i} d={`M${x - 3} ${y}l1.5-2.6h3l1.5 2.6-1.5 2.6h-3Z`} fill="none" stroke={P.orangeD} strokeWidth="1" />
      ))}
    </g>
  ),
  "bee-egg": () => (
    <g>
      {[0, 1, 2].map((c) => [0, 1].map((r) => {
        const x = 18 + c * 14 + (r ? 7 : 0), y = 24 + r * 14;
        return <path key={`${c}${r}`} d={`M${x - 8} ${y}l4-7h8l4 7-4 7h-8Z`} fill={P.orangeL} stroke={P.orangeD} strokeWidth="1.5" />;
      }))}
      <ellipse cx="32" cy="24" rx="1.6" ry="3.5" fill={P.white} stroke={P.greyL} strokeWidth="0.6" />
      <ellipse cx="25" cy="38" rx="1.6" ry="3.5" fill={P.white} stroke={P.greyL} strokeWidth="0.6" />
    </g>
  ),
  "bee-larva": () => (
    <g>
      <path d="M8 32l12-20h24l12 20-12 20H20Z" fill={P.orangeL} stroke={P.orangeD} strokeWidth="2" />
      <path d="M22 38c-4-10 6-18 14-12 6 4 2 12-6 10" fill="none" stroke={P.white} strokeWidth="7" strokeLinecap="round" />
      <path d="M22 38c-4-10 6-18 14-12 6 4 2 12-6 10" fill="none" stroke={P.greyL} strokeWidth="1" strokeDasharray="2 3" />
    </g>
  ),
  "bee-pupa": () => (
    <g>
      <path d="M8 32l12-20h24l12 20-12 20H20Z" fill={P.orangeL} stroke={P.orangeD} strokeWidth="2" />
      <ellipse cx="32" cy="32" rx="8" ry="14" fill={P.peach} stroke={P.tan} strokeWidth="1.5" />
      <circle cx="32" cy="22" r="4" fill={P.tan} />
      <path d="M28 30h8M27 36h10M28 42h8" stroke={P.tan} strokeWidth="1.5" />
    </g>
  ),
  "honey-honey": () => (
    <g>
      <rect x="20" y="10" width="24" height="8" rx="2" fill={P.brown} />
      <path d="M18 18h28v34a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6Z" fill={P.orange} stroke={P.orangeD} strokeWidth="1.5" />
      <path d="M22 26v22" stroke={P.orangeL} strokeWidth="3" strokeLinecap="round" />
      <rect x="24" y="32" width="16" height="10" rx="2" fill={P.white} opacity="0.85" />
      <path d="M28 37l2-2h4l2 2-2 2h-4Z" fill="none" stroke={P.orangeD} />
    </g>
  ),
  "mango-blossom": () => (
    <g>
      <path d="M32 62V36" stroke={P.brown} strokeWidth="3" />
      <Leaf x={32} y={50} a={200} s={1.4} /><Leaf x={32} y={46} a={-20} s={1.4} />
      <path d="M32 38L32 8" stroke={P.roseL} strokeWidth="2" />
      {[[32, 8], [26, 14], [38, 14], [24, 22], [40, 22], [26, 30], [38, 30], [32, 18], [32, 28]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.4" fill={i % 2 ? P.white : P.peach} stroke={P.roseL} strokeWidth="1" />
      ))}
    </g>
  ),
  "mango-visit": () => (
    <g>
      <g transform="translate(-6 0)">{PICS["mango-blossom"]()}</g>
      <Bee x={22} y={-2} s={0.55} />
    </g>
  ),
  "mango-small": () => (
    <g>
      <path d="M32 4v12" stroke={P.brown} strokeWidth="3" />
      <Leaf x={32} y={10} a={200} s={1.3} /><Leaf x={32} y={8} a={-20} s={1.3} />
      <path d="M32 16L22 30M32 16v18M32 16l10 12" stroke={P.greenD} strokeWidth="1.5" />
      <ellipse cx="22" cy="36" rx="4" ry="6" fill={P.green} transform="rotate(15 22 36)" />
      <ellipse cx="32" cy="40" rx="4.5" ry="7" fill={P.green} />
      <ellipse cx="42" cy="34" rx="4" ry="6" fill={P.leaf} transform="rotate(-15 42 34)" />
    </g>
  ),
  /* ---- habitats ---- */
  gibbon: () => (
    <g>
      <path d="M4 8h56" stroke={P.brown} strokeWidth="4" strokeLinecap="round" />
      <path d="M24 10q2 12 6 18M42 10q-2 12-6 18" stroke={P.inkSoft} strokeWidth="4" strokeLinecap="round" fill="none" />
      <ellipse cx="33" cy="38" rx="9" ry="11" fill={P.inkSoft} />
      <circle cx="33" cy="25" r="7" fill={P.inkSoft} />
      <circle cx="33" cy="26" r="5" fill={P.greyL} />
      <Eye x={31} y={25} r={1.2} /><Eye x={35} y={25} r={1.2} />
      <path d="M28 46q-4 8-2 14M38 46q4 8 2 14" stroke={P.inkSoft} strokeWidth="4" strokeLinecap="round" fill="none" />
    </g>
  ),
  hornbill: () => (
    <g>
      <path d="M14 36l-10 12h14Z" fill={P.ink} />
      <ellipse cx="26" cy="36" rx="14" ry="11" fill={P.ink} />
      <path d="M16 40q10 6 20 0" stroke={P.white} strokeWidth="3" fill="none" />
      <circle cx="36" cy="24" r="7" fill={P.ink} />
      <path d="M40 20q12-4 20 6-8-2-18 6Z" fill={P.orange} />
      <path d="M40 18q8-6 14-2-6 0-12 4Z" fill={P.orangeD} />
      <circle cx="37" cy="22" r="1.6" fill={P.white} />
      <path d="M24 46l-2 8M30 46l2 8" stroke={P.inkSoft} strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  "sun-bear": () => (
    <g>
      <ellipse cx="34" cy="40" rx="20" ry="13" fill={P.ink} />
      <rect x="18" y="44" width="7" height="12" rx="3" fill={P.ink} /><rect x="42" y="44" width="7" height="12" rx="3" fill={P.ink} />
      <circle cx="16" cy="28" r="10" fill={P.ink} />
      <circle cx="10" cy="20" r="3.5" fill={P.ink} /><circle cx="22" cy="19" r="3.5" fill={P.ink} />
      <ellipse cx="11" cy="31" rx="5" ry="4" fill={P.tan} />
      <circle cx="8" cy="30" r="1.5" fill={P.ink} />
      <circle cx="17" cy="25" r="1.4" fill={P.white} />
      <path d="M24 38q4 6 10 0-2 6-5 6t-5-6Z" fill={P.orangeL} />
    </g>
  ),
  catfish: () => (
    <SkyBox fill={P.skyL}>
      <path d="M10 32l-6-8v16Z" fill={P.inkSoft} />
      <ellipse cx="32" cy="32" rx="22" ry="10" fill={P.grey} />
      <path d="M12 32h40" stroke={P.greyL} strokeWidth="1.5" />
      <path d="M50 36q6 4 10 2M50 34q6 8 8 10" stroke={P.inkSoft} strokeWidth="1.2" fill="none" />
      <Eye x={48} y={29} />
    </SkyBox>
  ),
  snakehead: () => (
    <SkyBox fill={P.skyL}>
      <path d="M8 32l-5-6v12Z" fill={P.greenD} />
      <path d="M8 32q4-8 20-8h18q12 0 14 8-2 8-14 8H28q-16 0-20-8Z" fill={P.greenD} />
      <path d="M16 25h30M16 39h30" stroke={P.green} strokeWidth="2" strokeDasharray="4 3" />
      <path d="M54 34h6" stroke={P.ink} strokeWidth="1.5" />
      <Eye x={52} y={30} />
    </SkyBox>
  ),
  starfish: () => (
    <SkyBox fill={P.skyL}>
      <path d="M2 50h60v0a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.peach} />
      <path d="M32 10l6 14 15 1-11 10 4 15-14-8-14 8 4-15-11-10 15-1Z" fill={P.orange} stroke={P.orangeD} strokeWidth="1.5" strokeLinejoin="round" />
      {[[32, 20], [44, 28], [40, 42], [24, 42], [20, 28], [32, 32]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.4" fill={P.peach} />)}
    </SkyBox>
  ),
  coral: () => (
    <SkyBox fill={P.skyL}>
      <path d="M2 52h60v-2a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.peach} />
      <path d="M20 54V34M20 42l-8-10M20 38l7-12M12 32v-8M27 26l-2-8" stroke={P.pink} strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M44 54V30M44 40l8-8M44 36l-6-10M52 32l2-8" stroke={P.rose} strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="33" cy="48" r="6" fill={P.violetL} />
      <Fish x={36} y={4} s={0.35} />
    </SkyBox>
  ),
  "sea-turtle": () => (
    <SkyBox fill={P.skyL}>
      <path d="M22 24l-14-10 4 12ZM22 42l-14 10 4-12Z" fill={P.green} />
      <path d="M44 26l10-10-2 12ZM44 40l8 8-2-10Z" fill={P.green} />
      <ellipse cx="32" cy="33" rx="16" ry="12" fill={P.greenD} />
      <path d="M24 28l8-4 8 4-2 9h-12Z" fill={P.green} />
      <circle cx="52" cy="33" r="6" fill={P.green} />
      <Eye x={55} y={31} />
    </SkyBox>
  ),
  octopus: () => (
    <SkyBox fill={P.skyL}>
      <ellipse cx="32" cy="24" rx="14" ry="13" fill={P.violet} />
      {[14, 20, 26, 32, 38, 44, 50].map((x, i) => <path key={x} d={`M${x + (32 - x) * 0.5} 34q${(x - 32) * 0.6} 10 ${(x - 32) * 0.4} 20`} stroke={P.violet} strokeWidth="4" strokeLinecap="round" fill="none" opacity={i % 2 ? 0.8 : 1} />)}
      <circle cx="27" cy="24" r="3" fill={P.white} /><circle cx="37" cy="24" r="3" fill={P.white} />
      <Eye x={27} y={25} r={1.5} /><Eye x={37} y={25} r={1.5} />
    </SkyBox>
  ),
  river: () => (
    <SkyBox fill={P.leaf}>
      <path d="M22 2q-4 14 8 22t2 26q-2 8 4 12h16q-8-6-4-14 6-16-6-24T40 2Z" fill={P.water} />
      <Tree x={10} base={30} h={0.45} /><Tree x={54} base={50} h={0.45} />
    </SkyBox>
  ),
  sea: () => (
    <SkyBox fill={P.skyXL}>
      <Sun x={48} y={14} r={5} />
      <rect x="2" y="26" width="60" height="26" fill={P.water} />
      <path d="M8 34q4-2 8 0M30 40q4-2 8 0M44 32q4-2 8 0" stroke={P.skyL} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M2 50h60a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.peach} />
    </SkyBox>
  ),
  /* ---- water and land ---- */
  "ice-sun": () => (
    <SkyBox fill={P.skyXL}>
      <Sun x={46} y={16} r={7} />
      <path d="M2 48h60v2a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.tan} />
      <rect x="12" y="28" width="20" height="20" rx="4" fill={P.white} stroke={P.sky} strokeWidth="1.5" />
      <path d="M16 34l6-4" stroke={P.skyL} strokeWidth="2.5" strokeLinecap="round" />
    </SkyBox>
  ),
  freezer: () => (
    <g>
      <rect x="14" y="4" width="36" height="56" rx="4" fill={P.greyXL} stroke={P.greyL} strokeWidth="2" />
      <path d="M14 24h36" stroke={P.greyL} strokeWidth="2" />
      <rect x="44" y="10" width="2.5" height="10" rx="1" fill={P.grey} /><rect x="44" y="30" width="2.5" height="14" rx="1" fill={P.grey} />
      <g stroke={P.sky} strokeWidth="2" strokeLinecap="round">
        <path d="M28 8v12M22 11l12 6M22 17l12-6" />
      </g>
    </g>
  ),
  globe: () => (
    <g>
      <circle cx="32" cy="32" r="26" fill={P.water} />
      <path d="M14 20q8-6 14 0t-2 12q-4 6-10 2t-2-14ZM36 14q8-2 12 6-2 6-8 4-6 0-4-10ZM38 38q8-2 10 6-4 8-10 6-4-6 0-12Z" fill={P.green} />
      <path d="M18 14a26 26 0 0 1 10-6" stroke={P.skyL} strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </g>
  ),
  cloud: () => <SkyBox fill={P.skyL}><Cloud x={34} y={30} s={1.8} /></SkyBox>,
  "snow-mountain": () => <SkyBox fill={P.skyL}><Mountain snow /><path d="M2 52h60a12 12 0 0 1-12 10H14A12 12 0 0 1 2 52Z" fill={P.white} /></SkyBox>,
  mountain: () => <SkyBox fill={P.skyXL}><Mountain /><Ground y={52} fill={P.green} /></SkyBox>,
  lake: () => (
    <SkyBox fill={P.leaf}>
      <ellipse cx="32" cy="32" rx="24" ry="16" fill={P.water} />
      <path d="M22 30q4-2 8 0M34 38q4-2 8 0" stroke={P.skyL} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M38 26l4-2v6Z" fill={P.brown} />
      <path d="M36 30h10l-2 2h-6Z" fill={P.brown} />
    </SkyBox>
  ),
  island: () => (
    <SkyBox fill={P.water}>
      <ellipse cx="32" cy="40" rx="20" ry="8" fill={P.peach} />
      <ellipse cx="32" cy="36" rx="14" ry="6" fill={P.green} />
      <path d="M34 36q0-14 4-22" stroke={P.brown} strokeWidth="2.5" fill="none" />
      <path d="M38 14q-10-2-14 4M38 14q10-4 14 2M38 14q-4 6-2 12M38 14q8 2 8 10" stroke={P.greenD} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M8 18q3-2 6 0M48 52q3-2 6 0" stroke={P.skyL} strokeWidth="2" fill="none" strokeLinecap="round" />
    </SkyBox>
  ),
  map: () => (
    <g>
      <rect x="4" y="6" width="56" height="52" rx="3" fill={P.peach} stroke={P.tan} strokeWidth="1.5" />
      <ellipse cx="22" cy="24" rx="10" ry="6" fill={P.sky} />
      <path d="M40 6q-4 14 2 24t-2 28" stroke={P.sky} strokeWidth="4" fill="none" />
      <path d="M4 50q14-4 24 2v6H4Z" fill={P.sky} />
      <path d="M44 20l4-6 4 6ZM50 26l4-6 4 6Z" fill={P.greenD} />
      <circle cx="30" cy="42" r="2" fill={P.rose} />
    </g>
  ),
  riverbank: () => (
    <SkyBox fill={P.skyXL}>
      <path d="M2 22h30l6 6-4 4 6 4-2 6H2Z" fill={P.brown} />
      <path d="M2 18h28v4H2Z" fill={P.leaf} />
      <path d="M34 34l3 2M36 40l2 1" stroke={P.brownD} strokeWidth="2" strokeLinecap="round" />
      <path d="M38 42h24v8a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50v-8h30Z" fill={P.water} />
      <path d="M40 48h10M46 54h10" stroke={P.skyL} strokeWidth="2" strokeLinecap="round" />
      <path d="M44 48l6-2-6-2" stroke={P.skyL} strokeWidth="2" fill="none" strokeLinecap="round" />
    </SkyBox>
  ),
  roots: () => (
    <g>
      <rect x="2" y="2" width="60" height="22" rx="10" fill={P.skyXL} />
      <rect x="2" y="24" width="60" height="38" rx="0" fill={P.tan} />
      <path d="M2 24h60v26a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.tan} />
      <path d="M2 24h60" stroke={P.green} strokeWidth="3" />
      <path d="M32 24V6" stroke={P.greenD} strokeWidth="3" />
      <path d="M32 12c-6-6-14-4-14 0 4 4 10 4 14 0ZM32 10c6-6 14-4 14 0-4 4-10 4-14 0Z" fill={P.green} />
      <g stroke={P.brownD} strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M32 24v20M32 30l-12 10-6 10M32 30l12 10 6 12M32 38l-6 14M32 38l8 16M20 40l-8 0M44 40l8-2" />
      </g>
    </g>
  ),
  "hill-rain": () => (
    <SkyBox fill={P.skyL}>
      <Cloud x={24} y={14} s={1.1} fill={P.grey} />
      <Cloud x={46} y={10} s={0.9} fill={P.grey} />
      {[[14, 24], [22, 28], [30, 22], [40, 26], [50, 22], [36, 32]].map(([x, y], i) => <path key={i} d={`M${x} ${y}l-2 5`} stroke={P.water} strokeWidth="2" strokeLinecap="round" />)}
      <path d="M2 62V50q20-20 36-14t24 14v12Z" fill={P.brown} />
      <path d="M14 46l2-1M28 40l3 0M44 42l2 1" stroke={P.brownD} strokeWidth="2" strokeLinecap="round" />
    </SkyBox>
  ),
  windbreak: () => (
    <SkyBox fill={P.skyXL}>
      <path d="M4 18h14M4 26h10M4 34h14" stroke={P.sky} strokeWidth="2.5" strokeLinecap="round" />
      {[22, 30, 38].map((x) => <Tree key={x} x={x} base={46} h={0.55} />)}
      <path d="M2 46h60v4a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.tan} />
      <RiceTufts y={52} h={10} colour={P.green} xs={[46, 54]} />
    </SkyBox>
  ),
  sandbags: () => (
    <SkyBox fill={P.skyXL}>
      <path d="M2 40h18v22H14A12 12 0 0 1 2 50Z" fill={P.water} />
      <path d="M4 44h10" stroke={P.skyL} strokeWidth="2" strokeLinecap="round" />
      {[[22, 52], [36, 52], [50, 52], [29, 44], [43, 44], [36, 36]].map(([x, y], i) => <rect key={i} x={x - 7} y={y - 4} width="14" height="9" rx="4" fill={P.tan} stroke={P.brown} strokeWidth="1" />)}
      <rect x="46" y="20" width="14" height="12" fill={P.peach} /><path d="M44 21l9-7 9 7Z" fill={P.orangeD} />
    </SkyBox>
  ),
  "rock-wall": () => (
    <SkyBox fill={P.skyXL}>
      <path d="M2 20h60v8H2Z" fill={P.leaf} />
      <path d="M2 28h60v12H2Z" fill={P.brown} />
      {[[8, 40], [18, 42], [28, 40], [38, 42], [48, 40], [57, 42], [13, 34], [33, 34], [52, 34]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="6" ry="4.5" fill={i % 2 ? P.grey : P.greyL} stroke={P.inkSoft} strokeWidth="0.8" />)}
      <path d="M2 46h60v4a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.water} />
    </SkyBox>
  ),
  mangrove: () => (
    <SkyBox fill={P.skyXL}>
      <path d="M2 44h60v6a12 12 0 0 1-12 12H14A12 12 0 0 1 2 50Z" fill={P.water} />
      <path d="M4 46q4-2 8 0" stroke={P.skyL} strokeWidth="2" fill="none" />
      <circle cx="32" cy="18" r="13" fill={P.green} /><circle cx="22" cy="22" r="8" fill={P.greenD} opacity="0.6" />
      <g stroke={P.brown} strokeWidth="2.5" fill="none" strokeLinecap="round">
        <path d="M32 28v12M32 34q-10 2-14 18M32 34q-4 6-6 18M32 34q4 6 6 18M32 34q10 2 14 18M32 38q-16 0-20 14M32 38q16 0 20 14" />
      </g>
    </SkyBox>
  ),
  /* ---- fast and slow changes ---- */
  flood: () => (
    <SkyBox fill={P.skyL}>
      <Cloud x={20} y={12} fill={P.grey} />
      <rect x="34" y="22" width="20" height="18" fill={P.tan} /><path d="M30 24l14-10 14 10Z" fill={P.orangeD} />
      <Tree x={14} base={40} h={0.5} />
      <Waves y={36} fill={P.brown} />
      <path d="M8 44q4-2 8 0M30 50q4-2 8 0" stroke={P.tan} strokeWidth="2" fill="none" strokeLinecap="round" />
    </SkyBox>
  ),
  landslide: () => (
    <SkyBox fill={P.skyXL}>
      <path d="M2 10q20 6 30 24t30 20v8H2Z" fill={P.green} />
      <path d="M14 14q10 10 14 22 6 14 22 18l12 2v6H30q-8-10-12-24-4-12-4-24Z" fill={P.brown} />
      {[[30, 44], [40, 50], [22, 34], [48, 54]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="3" ry="2.4" fill={P.grey} />)}
      <path d="M36 30l6 4M40 26l6 4" stroke={P.inkSoft} strokeWidth="2" strokeLinecap="round" />
    </SkyBox>
  ),
  "tree-fallen": () => (
    <SkyBox fill={P.greyL}>
      <path d="M12 26l-4 10M24 22l-4 10M40 24l-4 10M52 20l-4 10" stroke={P.water} strokeWidth="2" strokeLinecap="round" />
      <Ground y={46} fill={P.green} />
      <rect x="8" y="40" width="36" height="7" rx="2" fill={P.brown} />
      <circle cx="48" cy="38" r="11" fill={P.green} /><circle cx="42" cy="42" r="7" fill={P.greenD} opacity="0.5" />
      <path d="M8 40l-3 8M8 46l-4 4" stroke={P.brownD} strokeWidth="2" />
    </SkyBox>
  ),
  volcano: () => (
    <SkyBox fill={P.skyXL}>
      <path d="M26 14q-6-6 0-10M38 12q6-6 2-10" stroke={P.grey} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M2 56L24 20h16l22 36Z" fill={P.inkSoft} />
      <path d="M24 20h16l-4 8 2 10-4 8 2 10h-6l2-12-4-8 2-8Z" fill={P.orangeD} />
      <path d="M26 20q6-6 12 0" fill={P.orange} />
    </SkyBox>
  ),
  "river-bend": () => (
    <SkyBox fill={P.leaf}>
      <path d="M2 14q24 0 26 16t32 16v10q-34 2-40-16T2 26Z" fill={P.water} />
      <path d="M8 8q20-2 26 14t26 16" stroke={P.skyL} strokeWidth="1.5" fill="none" strokeDasharray="3 3" />
    </SkyBox>
  ),
  "temple-stone": () => (
    <SkyBox fill={P.skyXL}>
      <Ground y={52} fill={P.green} />
      <path d="M14 52V28h36v24Z" fill={P.tan} />
      <path d="M20 28V18h24v10ZM26 18V10h12v8Z" fill={P.tan} />
      <path d="M14 36h36M14 44h36M20 22h24M26 14h12" stroke={P.brown} strokeWidth="1" />
      <path d="M14 30q4 2 2 6M50 40q-4 0-3 6M38 10q2 2 0 4" stroke={P.brownD} strokeWidth="1.5" fill="none" />
      <path d="M28 52v-10a4 4 0 0 1 8 0v10Z" fill={P.brownD} />
    </SkyBox>
  ),
});

Object.assign(ALIASES, {
  "krama-krama": "krama",
  "mango-ripe": "mango",
  "bee-adult": "bee",
  "honey-flower": "flower",
  "honey-sip": "bee-flower",
  "honey-hive": "hive",
});

export const resolvePic = (id: string): string => ALIASES[id] ?? id;
export const hasPic = (id: string): boolean => resolvePic(id) in PICS;
export const PIC_IDS = Object.keys(PICS);

export const Pic: React.FC<{ id: string; className?: string }> = ({ id, className }) => {
  const draw = PICS[resolvePic(id)];
  if (!draw) return null;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false" data-pic={resolvePic(id)}>
      {draw()}
    </svg>
  );
};
