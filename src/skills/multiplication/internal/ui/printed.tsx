import React from "react";

/**
 * The worksheet's pictures for the engines that work in numbers.
 *
 * Every one leaves the finding to the child: a frame to count, split or fill
 * in, and never the total it leads to.
 */
const INK = "#334155";
const box = { fill: "none", stroke: INK, strokeWidth: 1.2, rx: 3 } as const;

const Svg: React.FC<{ w: number; h: number; label: string; children: React.ReactNode }> = ({ w, h, label, children }) => (
  <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={label}>{children}</svg>
);

const Num: React.FC<{ x: number; y: number; children: React.ReactNode }> = ({ x, y, children }) => (
  <text x={x} y={y} textAnchor="middle" fontSize="12" fill={INK}>{children}</text>
);

/** A dot for every one, in rows: count one row, then add rows. */
export const DotArray: React.FC<{ rows: number; cols: number; label: string }> = ({ rows, cols, label }) => (
  <Svg w={cols * 12 + 12} h={rows * 12 + 12} label={label}>
    {Array.from({ length: rows * cols }, (_, i) => (
      <circle key={i} cx={12 + (i % cols) * 12} cy={12 + Math.floor(i / cols) * 12} r="3.6" fill={INK} />
    ))}
  </Svg>
);

/** A row of numbers to look through and ring. */
export const NumberStrip: React.FC<{ values: number[]; label: string }> = ({ values, label }) => (
  <Svg w={values.length * 32 + 4} h={30} label={label}>
    {values.map((value, i) => (
      <g key={value}>
        <rect x={2 + i * 32} y={2} width={29} height={26} {...box} />
        <Num x={16.5 + i * 32} y={19}>{value}</Num>
      </g>
    ))}
  </Svg>
);

/** The two lines of the table that matter, and the cell they share left open. */
export const TableCorner: React.FC<{ row: number; col: number; label: string }> = ({ row, col, label }) => (
  <Svg w={150} h={70} label={label}>
    <Num x={12} y={52}>{row}</Num>
    <Num x={122} y={12}>{col}</Num>
    <path d="M24 48 H104 M122 18 V34" stroke={INK} strokeWidth="1.2" strokeDasharray="4 4" fill="none" />
    <rect x={106} y={35} width={32} height={26} {...box} />
  </Svg>
);

/** One empty line for each pair there is to find. */
export const BlankPairs: React.FC<{ rows: number; label: string }> = ({ rows, label }) => (
  <Svg w={120} h={rows * 32 + 4} label={label}>
    {Array.from({ length: rows }, (_, i) => (
      <g key={i}>
        <rect x={2} y={2 + i * 32} width={46} height={26} {...box} />
        <Num x={60} y={19 + i * 32}>×</Num>
        <rect x={72} y={2 + i * 32} width={46} height={26} {...box} />
      </g>
    ))}
  </Svg>
);

/** A sum to write again as an easier one, with two boxes to write it in. */
export const Rewrite: React.FC<{ from: number[]; label: string }> = ({ from, label }) => (
  <Svg w={270} h={34} label={label}>
    <Num x={56} y={21}>{from.join(" × ")}</Num>
    <Num x={124} y={21}>=</Num>
    <rect x={142} y={3} width={50} height={27} {...box} />
    <Num x={205} y={21}>×</Num>
    <rect x={217} y={3} width={50} height={27} {...box} />
  </Svg>
);

/** A number between the two round numbers it could go to. */
export const RoundingLine: React.FC<{ low: number; high: number; value: number; label: string }> = ({ low, high, value, label }) => {
  const at = (n: number) => 20 + ((n - low) / (high - low)) * 240;
  return (
    <Svg w={280} h={48} label={label}>
      <line x1={20} y1={24} x2={260} y2={24} stroke={INK} strokeWidth="1.4" />
      {Array.from({ length: 11 }, (_, i) => (
        <line key={i} x1={20 + i * 24} x2={20 + i * 24} y1={i % 5 === 0 ? 17 : 20} y2={i % 5 === 0 ? 31 : 28} stroke={INK} strokeWidth="1.1" />
      ))}
      <circle cx={at(value)} cy={24} r="4" fill={INK} />
      <Num x={20} y={44}>{low}</Num>
      <Num x={260} y={44}>{high}</Num>
      {value !== low && value !== high && <Num x={at(value)} y={12}>{value}</Num>}
    </Svg>
  );
};

/** A rectangle with its two sides named, to cut wherever the child likes. */
export const OpenRectangle: React.FC<{ across: number; down: number; label: string }> = ({ across, down, label }) => (
  <Svg w={240} h={96} label={label}>
    <Num x={130} y={12}>{across}</Num>
    <Num x={14} y={58}>{down}</Num>
    <rect x={30} y={18} width={200} height={72} {...box} />
  </Svg>
);
