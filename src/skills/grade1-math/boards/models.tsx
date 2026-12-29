import React from "react";
import { motion } from "motion/react";
import { SPRING, useMotionOK } from "../../kit";
import { Picture } from "../../kit/early/Picture";
import { tensOf, type Choice, type Look, type Place, type Work } from "../internal/tens";
import { tx } from "../internal/i18n";

/** A bamboo stick. */
const Stick: React.FC = () => (
  <span className="block h-full w-full rounded-full border border-emerald-800 bg-gradient-to-b from-emerald-300 via-emerald-500 to-emerald-600" />
);

/** One of the things being counted. With a `flight`, it glides when it goes into a ten or comes out. */
export const One: React.FC<{ look: Look; flight?: string; className?: string }> = ({ look, flight, className = "" }) => {
  const motionOK = useMotionOK();
  return (
    <motion.span layoutId={motionOK ? flight : undefined} transition={SPRING.settle} className={`block ${className}`}>
      {look === "plants" ? <Picture name="seedling" className="size-full object-contain" /> : <Stick />}
    </motion.span>
  );
};

/** Ten together: a tray with ten places, or ten sticks tied with a band. `ids` shorter than ten leaves gaps. */
export const FullTen: React.FC<{ ids: number[]; look: Look; flight?: string }> = ({ ids, look, flight }) =>
  look === "plants" ? (
    <span className="grid w-full grid-cols-5 gap-0.5 rounded-lg border-b-4 border-[#7a3a1b] bg-[#a4562c] p-1" data-full-ten={ids.length}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="grid aspect-square place-items-center rounded-[4px] bg-[#fdf3ea]">
          {i < ids.length
            ? <One look={look} flight={flight && `${flight}-${ids[i]}`} className="size-[92%]" />
            : <span className="size-[70%] rounded-md border-2 border-dashed border-violet-400" />}
        </span>
      ))}
    </span>
  ) : (
    <span className="relative flex aspect-[2/1] w-full justify-center gap-[2%] px-[12%]" data-full-ten={ids.length}>
      {ids.map((id) => <One key={id} look={look} flight={flight && `${flight}-${id}`} className="h-full flex-1" />)}
      <span className="absolute inset-x-[8%] top-[40%] h-[20%] rounded-md border border-rose-800 bg-rose-500" />
    </span>
  );

const range10 = Array.from({ length: 10 }, (_, i) => i);

const tensColumns = (count: number) => (count <= 4 ? "grid-cols-2" : count <= 6 ? "grid-cols-3" : "grid-cols-4");
const looseColumns = (count: number) => (count <= 10 ? "grid-cols-5" : count <= 21 ? "grid-cols-7" : "grid-cols-10");

export interface ModelProps {
  work: Work;
  look: Look;
  flight?: string;
  /** Tap a full ten, by its place. */
  onTen?(at: number): void;
  tenLabel?: string;
  /** Tap a loose one, by its number. */
  onLoose?(id: number): void;
}

/** Full tens first, then the loose ones: the picture of a two-digit number. */
export const Model: React.FC<ModelProps> = ({ work, look, flight, onTen, tenLabel, onLoose }) => {
  const { tens, loose } = work;
  const shape = look === "plants" ? "aspect-square max-h-14 w-full" : "mx-auto h-12 w-2.5";
  return (
    <div className="flex w-full flex-col gap-3">
      {tens.length > 0 && (
        <div className={`grid items-start gap-2 ${tensColumns(tens.length)}`} data-testid="tens">
          {tens.map((ids, i) => {
            const inside = <FullTen ids={ids} look={look} flight={flight} />;
            return onTen
              ? <button key={ids[0]} type="button" data-early={`ten-${i}`} aria-label={tenLabel} onClick={() => onTen(i)} className="block min-h-12 w-full touch-manipulation rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600">{inside}</button>
              : <span key={ids[0]} className="block w-full">{inside}</span>;
          })}
        </div>
      )}
      {loose.length > 0 && (
        <div className={`grid gap-1 ${looseColumns(loose.length)}`} data-testid="loose">
          {loose.map((id) => {
            const inside = <One look={look} flight={flight && `${flight}-${id}`} className={shape} />;
            return onLoose
              ? <button key={id} type="button" data-early={`loose-${id}`} aria-label={tx("takeOut")} onClick={() => onLoose(id)} className="block touch-manipulation rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600">{inside}</button>
              : <span key={id} className="block">{inside}</span>;
          })}
        </div>
      )}
    </div>
  );
};

/** The number, big. The digit being asked about is lifted out of it. */
export const BigNumber: React.FC<{ n: number; mark?: Place; className?: string }> = ({ n, mark, className = "text-6xl" }) => (
  <span className={`font-extrabold leading-none tabular-nums text-ink ${className}`} data-testid="number">
    {[...String(n)].map((digit, i) => {
      const marked = mark && (mark === "tens") === (i === 0);
      return <span key={i} data-marked={marked || undefined} className={marked ? "mx-0.5 rounded-xl bg-violet-700 px-2 text-white" : mark ? "px-1 opacity-60" : ""}>{digit}</span>;
    })}
  </span>
);

/** How a choice is said and logged: "42", or "4 tens". */
export const choiceName = (choice: Choice): string =>
  "value" in choice ? String(choice.value) : tx(choice.place === "tens" ? "tens" : "ones", { count: choice.count });

/** A choice fills its card: big trays or plants, however few there are. */
export const ChoiceArt: React.FC<{ choice: Choice; look: Look }> = ({ choice, look }) => {
  if ("value" in choice) return <span className="text-4xl font-extrabold tabular-nums text-ink">{choice.value}</span>;
  const { count, place } = choice;
  const each = (draw: (i: number) => React.ReactNode, columns: string) => <span className={`grid w-full items-center gap-1.5 ${columns}`}>{Array.from({ length: count }, (_, i) => draw(i))}</span>;
  if (place === "tens") return each((i) => <FullTen key={i} look={look} ids={range10} />, count === 1 ? "" : "grid-cols-2");
  return each((i) => <One key={i} look={look} className={look === "plants" ? "aspect-square w-full" : "mx-auto h-9 w-2"} />, count === 1 ? "px-[25%]" : count <= 4 ? "grid-cols-2" : "grid-cols-3");
};

/** "30 + 4 = 34", on the edge of the board once it is right, so nothing moves to make room. */
export const Sum: React.FC<{ n: number; text?: string; shown: boolean }> = ({ n, text, shown }) => shown ? (
  <p className="absolute -bottom-5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-emerald-700 px-4 py-1 text-xl font-bold tabular-nums text-white" data-testid="sum">
    {text ?? `${tensOf(n) * 10} + ${n % 10} = ${n}`}
  </p>
) : null;
