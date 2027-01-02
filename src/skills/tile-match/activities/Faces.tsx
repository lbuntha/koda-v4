import React from "react";
import { UIArtIcon } from "../../../components/ui/UIArtIcon";
import type { SvgAssetId } from "../../../assets/svg/ids";
import type { Face } from "../internal/faces";

/**
 * One tile's face. Every drawing is a small SVG on a 100 × 100 box so it scales
 * with the tile; colours are violet, sky, rose and emerald (no yellow — it
 * cannot be read on the cream tile).
 *
 * Faces are pictures, not answers: a tile's accessible name comes from its
 * button, which reads `face.text`.
 */

const INK = "#1e1b4b";
const VIOLET = "#7c3aed";
const SKY = "#0284c7";
const ROSE = "#e11d48";
const EMERALD = "#059669";
const LINE = "#c7c2d6";

const Svg: React.FC<{ children: React.ReactNode; box?: string }> = ({ children, box = "0 0 100 100" }) => (
  <svg viewBox={box} className="h-full w-full" aria-hidden="true">{children}</svg>
);

/**
 * Text that fits the tile: the font shrinks with the text's width. A tile is
 * about 2.9em of its own font wide; a bold digit is about 0.62em, a space 0.3em.
 * Long lines (a word, an equation) wrap onto two lines instead of shrinking away.
 */
/** Rough width of one bold character, in em. Percent and fraction glyphs are wide. */
function charEm(ch: string): number {
  if (ch === " ") return 0.3;
  if (ch === "%") return 1.05;
  if (/[\u00bc-\u00be\u2150-\u215e]/.test(ch)) return 1.05;
  return 0.72;
}

const KHMER = /[\u1780-\u17d3]/;

/**
 * Rough width of Khmer text, in em. A subscript and the signs above and below a
 * letter take no room of their own; measured in the app, a letter is ~0.65em, and a wide one like យ ~0.95em.
 */
export function khmerEm(text: string): number {
  return [...text.replace(/\u17d2./g, "").replace(/[\u17b7-\u17bd\u17c6\u17c9-\u17d3\u200b]/g, "")]
    .reduce((w, ch) => w + (/[\u17b6\u17be\u17c1-\u17c3\u17c7\u17c8]/.test(ch) ? 0.3 : /[\u17bf\u17c0\u17c4\u17c5]/.test(ch) ? 0.65 : ch === " " ? 0.3 : /[\u1783\u1788\u178e\u1799\u179f\u17a2]/.test(ch) ? 0.95 : 0.68), 0);
}

/** The biggest size at which Khmer words, wrapped at spaces, still fit the tile. */
export function khmerSize(text: string): number {
  const parts = text.split(/[ \u200b]/).map(khmerEm);
  for (let size = 0.8; size > 0.4; size -= 0.02) {
    let lines = 1;
    let line = 0;
    for (const part of parts) {
      if (line > 0 && line + 0.3 + part > 2.3 / size) {
        lines += 1;
        line = 0;
      }
      line += (line > 0 ? 0.3 : 0) + part;
    }
    if (Math.max(...parts) <= 2.3 / size && lines * 1.25 * size <= 2.2) return Number(size.toFixed(2));
  }
  return 0.4;
}

function textSize(text: string): { fontSize: string; wrap: boolean } {
  // Measured in the app: a bold digit is ~0.72em wide; the tile's inner width
  // is ~2.4em of the tile's own font once padding is taken off.
  const em = (t: string) => [...t].reduce((w, ch) => w + charEm(ch), 0);
  const width = em(text);
  const oneLine = 2.3 / Math.max(width, 0.1);
  if (oneLine >= 0.55 || !text.includes(" ")) return { fontSize: `${Math.min(1.55, Math.max(0.4, oneLine))}em`, wrap: false };
  // Wrap at spaces only, and small enough that the longest word still fits.
  const longest = Math.max(...text.split(" ").map(em));
  return { fontSize: `${Math.max(0.4, Math.min(0.66, 2.3 / longest, 4.4 / width))}em`, wrap: true };
}

const Text: React.FC<{ text: string }> = ({ text: said }) => {
  const khmer = KHMER.test(said);
  // "one sixth" is one long word in Khmer: let it break after "ភាគ" (parts).
  const text = khmer ? said.replace(/ភាគ(?=\S)/g, "ភាគ\u200b") : said;
  const { fontSize, wrap } = khmer ? { fontSize: `${khmerSize(text)}em`, wrap: true } : textSize(text);
  return (
    <span
      className={`block px-[0.15em] text-center font-black ${khmer ? "leading-tight" : "leading-[1.1]"} tabular-nums text-indigo-950 ${wrap ? "" : "whitespace-nowrap"}`}
      style={{ fontSize }}
    >
      {text}
    </span>
  );
};

/* ---------- counting pictures ---------- */

const DICE: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[30, 25], [70, 25], [30, 50], [70, 50], [30, 75], [70, 75]],
};

const Dots: React.FC<{ n: number }> = ({ n }) => {
  const points = DICE[n] ?? Array.from({ length: n }, (_, i) => [18 + (i % 5) * 16, n <= 10 ? 36 + Math.floor(i / 5) * 28 : 20 + Math.floor(i / 5) * 20] as [number, number]);
  const r = n <= 6 ? 9 : 6.5;
  return <Svg>{points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill={VIOLET} />)}</Svg>;
};

const TenFrame: React.FC<{ n: number }> = ({ n }) => {
  const frames = n > 10 ? 2 : 1;
  const cell = 17;
  return (
    <Svg>
      {Array.from({ length: frames }, (_, f) => {
        const top = frames === 1 ? 33 : 12 + f * 42;
        return Array.from({ length: 10 }, (_, i) => {
          const x = 7.5 + (i % 5) * cell;
          const y = top + Math.floor(i / 5) * cell;
          const filled = f * 10 + i < n;
          return (
            <g key={`${f}-${i}`}>
              <rect x={x} y={y} width={cell} height={cell} fill="white" stroke={LINE} strokeWidth={1.5} />
              {filled && <circle cx={x + cell / 2} cy={y + cell / 2} r={5.5} fill={SKY} />}
            </g>
          );
        });
      })}
    </Svg>
  );
};

/**
 * Counting pictures, laid out by hand so every one fits inside the tile: the
 * cell is sized by whichever of rows or columns is larger, and the block is
 * centred both ways.
 */
const Objects: React.FC<{ n: number; art: string }> = ({ n, art }) => {
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const cell = 88 / Math.max(cols, rows);
  const size = cell * 0.9;
  const x0 = 50 - (cols * cell) / 2;
  const y0 = 50 - (rows * cell) / 2;
  return (
    <span className="relative block h-full w-full leading-[0] [&_svg]:block">
      {Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / cols);
        // A short last row sits centred under the full ones.
        const inRow = row === rows - 1 ? n - row * cols : cols;
        const left = x0 + ((cols - inRow) * cell) / 2 + (i % cols) * cell + (cell - size) / 2;
        const top = y0 + row * cell + (cell - size) / 2;
        return (
          <span key={i} className="absolute" style={{ left: `${left}%`, top: `${top}%`, width: `${size}%`, height: `${size}%` }}>
            <UIArtIcon id={art as SvgAssetId} className="h-full w-full" />
          </span>
        );
      })}
    </span>
  );
};

const ArrayDots: React.FC<{ rows: number; cols: number }> = ({ rows, cols }) => {
  const step = Math.min(84 / cols, 84 / rows);
  const r = Math.min(5.5, step / 2.8);
  const x0 = 50 - ((cols - 1) * step) / 2;
  const y0 = 50 - ((rows - 1) * step) / 2;
  return (
    <Svg>
      {Array.from({ length: rows * cols }, (_, i) => (
        <circle key={i} cx={x0 + (i % cols) * step} cy={y0 + Math.floor(i / cols) * step} r={r} fill={EMERALD} />
      ))}
    </Svg>
  );
};

/* ---------- place value and money ---------- */

const Blocks: React.FC<{ hundreds: number; tens: number; ones: number }> = ({ hundreds, tens, ones }) => {
  const parts: React.ReactNode[] = [];
  let x = 6;
  for (let i = 0; i < hundreds; i += 1) {
    parts.push(<rect key={`h${i}`} x={x} y={14} width={22} height={22} fill={VIOLET} stroke="white" strokeWidth={1} />);
    x += hundreds > 3 ? 10 : 24;
  }
  const rodY = hundreds ? 42 : 12;
  const rodH = hundreds ? 46 : 66;
  for (let i = 0; i < tens; i += 1) {
    parts.push(<rect key={`t${i}`} x={6 + i * 8.6} y={rodY} width={6.5} height={rodH} rx={1} fill={SKY} />);
  }
  const onesX = Math.max(6 + tens * 8.6 + 3, 70);
  for (let i = 0; i < ones; i += 1) {
    parts.push(<rect key={`o${i}`} x={Math.min(onesX, 82) + (i % 2) * 8} y={rodY + rodH - 8 - Math.floor(i / 2) * 9} width={6.5} height={6.5} rx={1} fill={EMERALD} />);
  }
  return <Svg>{parts}</Svg>;
};

const Money: React.FC<{ notes: number[]; symbol: string }> = ({ notes, symbol }) => {
  const h = Math.min(20, 84 / notes.length);
  return (
    <Svg>
      {notes.map((n, i) => {
        const coin = symbol !== "៛" && n <= 2;
        const y = 50 - (notes.length * (h + 2)) / 2 + i * (h + 2);
        const label = symbol === "៛" ? `${n}` : `${symbol}${n}`;
        return coin ? (
          <g key={i}>
            <circle cx={50} cy={y + h / 2} r={h / 2} fill={EMERALD} />
            <text x={50} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={800} fill="white">{label}</text>
          </g>
        ) : (
          <g key={i}>
            <rect x={10} y={y} width={80} height={h} rx={3} fill={n >= 5000 || n >= 20 ? VIOLET : n >= 1000 || n >= 5 ? SKY : EMERALD} />
            <text x={50} y={y + h / 2 + 4} textAnchor="middle" fontSize={Math.min(12, h * 0.62)} fontWeight={800} fill="white">{label}</text>
          </g>
        );
      })}
    </Svg>
  );
};

/* ---------- time ---------- */

const Clock: React.FC<{ h: number; m: number }> = ({ h, m }) => {
  const minuteAngle = (m / 60) * 360;
  const hourAngle = ((h % 12) / 12) * 360 + (m / 60) * 30;
  const hand = (angle: number, length: number) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return [50 + Math.cos(rad) * length, 50 + Math.sin(rad) * length];
  };
  const [hx, hy] = hand(hourAngle, 22);
  const [mx, my] = hand(minuteAngle, 34);
  return (
    <Svg>
      <circle cx={50} cy={50} r={44} fill="white" stroke={INK} strokeWidth={4} />
      {Array.from({ length: 12 }, (_, i) => {
        const [x1, y1] = hand(i * 30, 38);
        const [x2, y2] = hand(i * 30, i % 3 === 0 ? 31 : 34);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={i % 3 === 0 ? 3 : 1.5} />;
      })}
      <line x1={50} y1={50} x2={hx} y2={hy} stroke={ROSE} strokeWidth={6} strokeLinecap="round" />
      <line x1={50} y1={50} x2={mx} y2={my} stroke={SKY} strokeWidth={4} strokeLinecap="round" />
      <circle cx={50} cy={50} r={4} fill={INK} />
    </Svg>
  );
};

/* ---------- fractions, decimals, measures ---------- */

const Pie: React.FC<{ num: number; den: number }> = ({ num, den }) => {
  const slice = (i: number) => {
    const a0 = (i / den) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((i + 1) / den) * 2 * Math.PI - Math.PI / 2;
    const p = (a: number) => `${50 + Math.cos(a) * 42} ${50 + Math.sin(a) * 42}`;
    return `M50 50 L${p(a0)} A42 42 0 0 1 ${p(a1)} Z`;
  };
  return (
    <Svg>
      {Array.from({ length: den }, (_, i) => (
        <path key={i} d={slice(i)} fill={i < num ? ROSE : "white"} stroke={INK} strokeWidth={2} />
      ))}
    </Svg>
  );
};

const Bar: React.FC<{ num: number; den: number }> = ({ num, den }) => {
  const bars = Math.max(1, Math.ceil(num / den));
  const h = Math.min(22, 76 / bars);
  return (
    <Svg>
      {Array.from({ length: bars }, (_, b) => {
        const y = 50 - (bars * (h + 6)) / 2 + b * (h + 6);
        return Array.from({ length: den }, (_, i) => (
          <rect key={`${b}-${i}`} x={6 + (i * 88) / den} y={y} width={88 / den} height={h} fill={b * den + i < num ? ROSE : "white"} stroke={INK} strokeWidth={1.8} />
        ));
      })}
    </Svg>
  );
};

const Grid: React.FC<{ n: number }> = ({ n }) => (
  <Svg>
    {Array.from({ length: 100 }, (_, i) => {
      const col = Math.floor(i / 10);
      const row = i % 10;
      return <rect key={i} x={8 + col * 8.4} y={8 + row * 8.4} width={8.4} height={8.4} fill={i < n ? EMERALD : "white"} stroke={LINE} strokeWidth={0.8} />;
    })}
  </Svg>
);

const NumberLine: React.FC<{ at: number; min: number; max: number; step: number }> = ({ at, min, max, step }) => {
  const x = (v: number) => 8 + ((v - min) / (max - min)) * 84;
  const ticks: number[] = [];
  const count = Math.round((max - min) / step);
  for (let i = 0; i <= count && i <= 40; i += 1) ticks.push(min + i * step);
  const whole = (v: number) => Math.abs(v - Math.round(v)) < 1e-9;
  return (
    <Svg>
      <line x1={6} y1={56} x2={94} y2={56} stroke={INK} strokeWidth={2.5} />
      {ticks.map((v, i) => (
        <line key={i} x1={x(v)} y1={whole(v) ? 47 : 51} x2={x(v)} y2={whole(v) ? 65 : 61} stroke={INK} strokeWidth={whole(v) ? 2.5 : 1.2} />
      ))}
      {ticks.filter((v) => whole(v) && (v === min || v === max || v === 0 || (max - min <= 3))).map((v) => (
        <text key={`l${v}`} x={x(v)} y={82} textAnchor="middle" fontSize={13} fontWeight={800} fill={INK}>{v < 0 ? `−${-v}` : v}</text>
      ))}
      <circle cx={x(at)} cy={56} r={6.5} fill={ROSE} stroke="white" strokeWidth={2} />
    </Svg>
  );
};

const Area: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const s = Math.min(84 / w, 84 / h);
  const x0 = 50 - (w * s) / 2;
  const y0 = 50 - (h * s) / 2;
  return (
    <Svg>
      {Array.from({ length: w * h }, (_, i) => (
        <rect key={i} x={x0 + (i % w) * s} y={y0 + Math.floor(i / w) * s} width={s} height={s} fill="#ddd6fe" stroke={VIOLET} strokeWidth={1.4} />
      ))}
    </Svg>
  );
};

/** Isometric unit cubes, drawn back to front so near cubes cover far ones. */
const Cubes: React.FC<{ l: number; w: number; h: number }> = ({ l, w, h }) => {
  const s = Math.min(14, 80 / (l + w + h));
  const ox = 50 - ((l - w) * s * 0.87) / 2;
  const oy = 50 + ((h * s) - (l + w) * s * 0.5) / 2 + s * 0.6;
  const at = (x: number, y: number, z: number): [number, number] => [ox + (x - y) * s * 0.87, oy + (x + y) * s * 0.5 - z * s];
  const cubes: React.ReactNode[] = [];
  for (let z = 0; z < h; z += 1) {
    for (let y = 0; y < w; y += 1) {
      for (let x = 0; x < l; x += 1) {
        const p = (dx: number, dy: number, dz: number) => at(x + dx, y + dy, z + dz).join(" ");
        cubes.push(
          <g key={`${x}-${y}-${z}`} stroke={INK} strokeWidth={0.8} strokeLinejoin="round">
            <polygon points={`${p(0, 0, 1)} ${p(1, 0, 1)} ${p(1, 1, 1)} ${p(0, 1, 1)}`} fill="#c4b5fd" />
            <polygon points={`${p(1, 0, 0)} ${p(1, 1, 0)} ${p(1, 1, 1)} ${p(1, 0, 1)}`} fill={VIOLET} />
            <polygon points={`${p(0, 1, 0)} ${p(1, 1, 0)} ${p(1, 1, 1)} ${p(0, 1, 1)}`} fill="#8b5cf6" />
          </g>,
        );
      }
    }
  }
  // Painter's order: lowest layer first, far corner first, so near cubes cover far ones.
  return <Svg>{cubes}</Svg>;
};

const Ratio: React.FC<{ a: number; b: number }> = ({ a, b }) => {
  const total = a + b;
  const s = Math.min(16, 88 / total);
  const x0 = 50 - (total * s) / 2;
  return (
    <Svg>
      {Array.from({ length: total }, (_, i) => (
        <rect key={i} x={x0 + i * s + 1} y={50 - s / 2} width={s - 2} height={s - 2} rx={2} fill={i < a ? ROSE : SKY} />
      ))}
    </Svg>
  );
};

/* ---------- shapes and tallies ---------- */

/** A regular flat shape, turned a little so a square is not always "upright". */
const SHAPE_FILL = [VIOLET, SKY, ROSE, EMERALD];
const Shape: React.FC<{ sides: number; turn: number }> = ({ sides, turn }) => {
  const start = -Math.PI / 2 + (turn * Math.PI) / (sides * 2);
  const points = Array.from({ length: sides }, (_, i) => {
    const a = start + (i * 2 * Math.PI) / sides;
    return `${(50 + 36 * Math.cos(a)).toFixed(1)},${(52 + 36 * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  const fill = SHAPE_FILL[(sides + turn) % SHAPE_FILL.length];
  return (
    <Svg>
      <polygon points={points} fill={fill} fillOpacity={0.25} stroke={fill} strokeWidth={5} strokeLinejoin="round" />
    </Svg>
  );
};

/** Tally marks: four sticks and a crossing stroke for every five. */
const Tally: React.FC<{ n: number }> = ({ n }) => {
  const fives = Math.floor(n / 5);
  const rest = n % 5;
  const bundles = fives + (rest ? 1 : 0);
  const perRow = bundles > 2 ? 2 : bundles;
  const rows = Math.ceil(bundles / Math.max(perRow, 1));
  const bw = 34;
  const bh = rows > 1 ? 30 : 44;
  const x0 = 50 - (perRow * bw + (perRow - 1) * 8) / 2;
  const y0 = 50 - (rows * bh + (rows - 1) * 8) / 2;
  const marks: React.ReactNode[] = [];
  for (let b = 0; b < bundles; b += 1) {
    const count = b < fives ? 5 : rest;
    const bx = x0 + (b % perRow) * (bw + 8);
    const by = y0 + Math.floor(b / perRow) * (bh + 8);
    for (let i = 0; i < Math.min(count, 4); i += 1) {
      const x = bx + 4 + i * 8.5;
      marks.push(<line key={`${b}-${i}`} x1={x} y1={by} x2={x} y2={by + bh} stroke={INK} strokeWidth={4} strokeLinecap="round" />);
    }
    if (count === 5) marks.push(<line key={`${b}-x`} x1={bx} y1={by + bh * 0.8} x2={bx + bw} y2={by + bh * 0.2} stroke={ROSE} strokeWidth={4} strokeLinecap="round" />);
  }
  return <Svg>{marks}</Svg>;
};

export const FaceView: React.FC<{ face: Face }> = ({ face }) => {
  switch (face.kind) {
    case "picture":
      return <UIArtIcon id={face.art as SvgAssetId} className="h-[82%] w-[82%]" />;
    case "numeral":
    case "expr":
    case "word":
      return <Text text={face.text} />;
    case "dots":
      return <Dots n={face.n} />;
    case "tenframe":
      return <TenFrame n={face.n} />;
    case "objects":
      return <Objects n={face.n} art={face.art} />;
    case "blocks":
      return <Blocks hundreds={face.hundreds} tens={face.tens} ones={face.ones} />;
    case "money":
      return <Money notes={face.notes} symbol={face.symbol} />;
    case "clock":
      return <Clock h={face.h} m={face.m} />;
    case "array":
      return <ArrayDots rows={face.rows} cols={face.cols} />;
    case "pie":
      return <Pie num={face.num} den={face.den} />;
    case "bar":
      return <Bar num={face.num} den={face.den} />;
    case "grid":
      return <Grid n={face.n} />;
    case "numberline":
      return <NumberLine at={face.at} min={face.min} max={face.max} step={face.step} />;
    case "area":
      return <Area w={face.w} h={face.h} />;
    case "cubes":
      return <Cubes l={face.l} w={face.w} h={face.h} />;
    case "ratio":
      return <Ratio a={face.a} b={face.b} />;
    case "shape":
      return <Shape sides={face.sides} turn={face.turn} />;
    case "tally":
      return <Tally n={face.n} />;
  }
};
