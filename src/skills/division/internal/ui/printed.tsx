import React from "react";

/**
 * The worksheet's pictures for the activities that work in numbers.
 *
 * Each is a frame to write in. None of them holds the answer.
 */
const INK = "#334155";
const box = { fill: "none", stroke: INK, strokeWidth: 1.2, rx: 3 } as const;

const Svg: React.FC<{ w: number; h: number; label: string; children: React.ReactNode }> = ({ w, h, label, children }) => (
  <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{ maxWidth: "100%" }} role="img" aria-label={label}>{children}</svg>
);
const Text: React.FC<{ x: number; y: number; size?: number; children: React.ReactNode }> = ({ x, y, size = 12, children }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={size} fill={INK}>{children}</text>
);

/** Counters in tens, to ring into groups. */
export const Dots: React.FC<{ count: number; label: string }> = ({ count, label }) => (
  <Svg w={216} h={Math.ceil(count / 20) * 14 + 6} label={label}>
    {Array.from({ length: count }, (_, i) => (
      <circle key={i} cx={8 + (i % 20) * 10 + (i % 20 > 9 ? 8 : 0)} cy={10 + Math.floor(i / 20) * 14} r="3.8" fill="none" stroke={INK} strokeWidth="1.2" />
    ))}
  </Svg>
);

/** A sum on each line with a box after it, and one more for the total. */
export const SumBoxes: React.FC<{ sums: string[]; total?: boolean; label: string }> = ({ sums, total, label }) => (
  <Svg w={200} h={(sums.length + (total ? 1 : 0)) * 32 + 4} label={label}>
    {sums.map((sum, i) => (
      <g key={i}>
        <Text x={56} y={21 + i * 32}>{sum}</Text>
        <Text x={116} y={21 + i * 32}>=</Text>
        <rect x={132} y={3 + i * 32} width={60} height={26} {...box} />
      </g>
    ))}
    {total && <rect x={132} y={3 + sums.length * 32} width={60} height={26} {...box} strokeWidth={2.2} />}
  </Svg>
);

/** The divisor down the side, each part inside, and a box above each for its top. */
export const AreaBoxes: React.FC<{ side: number; parts: number[]; label: string }> = ({ side, parts, label }) => {
  const width = 200 / parts.length;
  return (
    <Svg w={236} h={92} label={label}>
      <Text x={14} y={64} size={14}>{side}</Text>
      {parts.map((part, i) => (
        <g key={part}>
          <rect x={30 + i * width + width / 2 - 24} y={2} width={48} height={24} {...box} />
          <rect x={30 + i * width} y={32} width={width} height={56} {...box} rx={0} />
          <Text x={30 + i * width + width / 2} y={64} size={14}>{part}</Text>
        </g>
      ))}
    </Svg>
  );
};

/** How many lots, and what they take away. */
export const ChunkRows: React.FC<{ rows: number; divisor: number; label: string }> = ({ rows, divisor, label }) => (
  <Svg w={210} h={rows * 30 + 4} label={label}>
    {Array.from({ length: rows }, (_, i) => (
      <g key={i}>
        <rect x={2} y={2 + i * 30} width={52} height={24} {...box} />
        <Text x={88} y={19 + i * 30}>{`× ${divisor}  =`}</Text>
        <rect x={124} y={2 + i * 30} width={76} height={24} {...box} />
      </g>
    ))}
  </Svg>
);

/** The written method, with room above the line and a place for each carried digit. */
export const BusStop: React.FC<{ divisor: number; digits: number[]; zeros: number; label: string }> = ({ divisor, digits, zeros, label }) => {
  const cells = [...digits.map(String), ...(zeros ? ["."] : []), ...Array<string>(zeros).fill("0")];
  return (
    <Svg w={54 + cells.length * 26} h={66} label={label}>
      <Text x={18} y={52} size={16}>{divisor}</Text>
      <path d={`M36 62 V32 H${46 + cells.length * 26}`} fill="none" stroke={INK} strokeWidth="1.6" />
      {cells.map((cell, i) => <Text key={i} x={54 + i * 26} y={52} size={16}>{cell}</Text>)}
    </Svg>
  );
};

/** One number to a box, to ring the ones that fit. */
export const NumberBoxes: React.FC<{ values: number[]; label: string }> = ({ values, label }) => (
  <Svg w={264} h={Math.ceil(values.length / 7) * 32 + 4} label={label}>
    {values.map((value, i) => (
      <g key={value}>
        <rect x={2 + (i % 7) * 37} y={2 + Math.floor(i / 7) * 32} width={33} height={26} {...box} />
        <Text x={18.5 + (i % 7) * 37} y={19 + Math.floor(i / 7) * 32}>{value}</Text>
      </g>
    ))}
  </Svg>
);

/** A number with its digits set apart, so the ones a rule needs can be ringed. */
export const DigitBoxes: React.FC<{ value: number; label: string }> = ({ value, label }) => (
  <Svg w={String(value).length * 34 + 4} h={34} label={label}>
    {String(value).split("").map((digit, i) => (
      <g key={i}>
        <rect x={2 + i * 34} y={2} width={30} height={30} {...box} />
        <Text x={17 + i * 34} y={22} size={15}>{digit}</Text>
      </g>
    ))}
  </Svg>
);

/** Ten groups at one end and a hundred at the other: mark where the total sits. */
export const RangeLine: React.FC<{ low: number; high: number; label: string }> = ({ low, high, label }) => (
  <Svg w={260} h={44} label={label}>
    <path d="M24 18 H236 M24 10 V26 M236 10 V26" stroke={INK} strokeWidth="1.4" />
    <Text x={24} y={41}>{low}</Text>
    <Text x={236} y={41}>{high}</Text>
  </Svg>
);
