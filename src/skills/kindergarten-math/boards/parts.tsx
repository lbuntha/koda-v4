import React from "react";
import { motion } from "motion/react";
import { useMotionOK } from "../../kit";
import { Picture } from "../../kit/early/Picture";

export const times = (n: number, draw: (i: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => draw(i));

/** The outdoor board every scene stands on. */
export const Meadow: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = "", children }) => (
  <div className={`relative isolate grid min-h-32 w-full place-items-center overflow-hidden rounded-3xl bg-gradient-to-b from-sky-200 via-cyan-50 to-emerald-200 px-3 py-4 text-indigo-950 ${className}`}>
    {children}
  </div>
);

/** A number in the 3D numerals Pre-K teaches; past 20 it is made of the same digits. */
export const Numeral: React.FC<{ value: string; size: number | string }> = ({ value, size }) => {
  if (Number(value) <= 20) return <Picture name={`number-${value}`} style={{ width: size, height: size }} className="object-contain" />;
  const width = value.length === 2 ? "63%" : "42%";
  return (
    <span className="flex items-center justify-center" style={{ width: size }}>
      {[...value].map((digit, i) => <Picture key={i} name={`number-${digit}`} style={{ width, marginInline: "-6%" }} />)}
    </span>
  );
};

/** Places in rows of five, like the frames at school. `picture` says what is in place `i`; nothing leaves a gap. */
export const Frame: React.FC<{
  capacity: number;
  picture(i: number): string | null;
  /** Places from here on have just been filled: they drop in one after another. */
  newFrom?: number;
  small?: boolean;
}> = ({ capacity, picture, newFrom = capacity, small }) => {
  const animate = useMotionOK();
  return (
    <div className={`grid w-full grid-cols-5 bg-[#a4562c] ${small ? "gap-px rounded-md p-1" : "gap-1 rounded-2xl border-b-4 border-[#7a3a1b] p-2 shadow-sm"}`}>
      {times(capacity, (i) => {
        const name = picture(i);
        return (
          <div key={i} className={`relative grid aspect-square place-items-center bg-white ${small ? "rounded-sm" : "rounded-lg"}`}>
            {name ? (
              <motion.span key={name} className="absolute inset-[4%]" initial={animate && i >= newFrom ? { y: -24, opacity: 0 } : false}
                animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2, delay: Math.max(0, i - newFrom) * 0.05 }}>
                <Picture name={name} className="size-full object-contain" />
              </motion.span>
            ) : <span className="absolute inset-[12%] rounded-md border-2 border-dashed border-violet-300" />}
          </div>
        );
      })}
    </div>
  );
};

/** A ten is one full frame, so twenty places are two frames side by side. */
export const Frames: React.FC<React.ComponentProps<typeof Frame>> = ({ capacity, picture, newFrom = capacity, small }) => (
  capacity <= 10 ? <Frame capacity={capacity} picture={picture} newFrom={newFrom} small={small} /> : (
    <div className={`grid w-full ${small ? "gap-1" : "grid-cols-2 gap-2"}`}>
      {[0, 10].map((from) => (
        <Frame key={from} capacity={10} picture={(i) => picture(i + from)} newFrom={newFrom - from} small={small} />
      ))}
    </div>
  )
);

export const Row: React.FC<{ name: string; count: number; columns: number }> = ({ name, count, columns }) => (
  <div className="grid w-full" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
    {times(count, (i) => <Picture key={i} name={name} className="mx-auto aspect-square max-h-14 w-full object-contain" />)}
  </div>
);
