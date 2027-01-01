import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { SPRING, useMotionOK } from "../../kit/motion";
import { Picture } from "../../kit/early/Picture";
import { tx } from "../internal/i18n";
import { PLACES, type Place, type Question } from "../internal/question";
import { waiting, type Work } from "../internal/work";

const span = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Boys and girls take turns; everything else is all one kind. */
export const thingAt = (place: Place, i: number): string => { const { things } = PLACES[place]; return things[i % things.length]; };
const seatsAcross = (size: number) => (size <= 4 ? 2 : 3);

/** One holder: its picture, and a place for each thing it takes. An empty place stays empty to see. */
export const Holder: React.FC<{ place: Place; size: number; inside: number; first?: number; still?: boolean }> = ({ place, size, inside, first = 0, still }) => {
  const motionOK = useMotionOK() && !still;
  return (
    <span className="flex flex-col items-center gap-0.5 rounded-2xl border-2 border-sky-300 bg-white p-1 dark:border-sky-700 dark:bg-slate-900" data-holder={inside}>
      <Picture name={PLACES[place].holder} className="h-7 w-11 object-contain" />
      <span className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${seatsAcross(size)}, minmax(0, 1fr))` }}>
        {span(size).map((i) => (
          <span key={i} className={`grid ${size > 4 ? "size-5" : "size-6"} place-items-center rounded-md ${i < inside ? "bg-sky-100 dark:bg-sky-900" : "border-2 border-dashed border-slate-400 dark:border-slate-500"}`}>
            {i < inside && <motion.span className="grid size-full place-items-center" initial={motionOK ? { y: -14, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ ...SPRING.settle, delay: motionOK ? i * 0.03 : 0 }}><Picture name={thingAt(place, first + i)} className="size-[90%] object-contain" /></motion.span>}
          </span>
        ))}
      </span>
    </span>
  );
};

/** The ones still waiting, then every holder that is out. */
export const Holders: React.FC<{ question: Question; work: Work; solved: boolean }> = ({ question: q, work, solved }) => {
  const left = waiting(q, work), motionOK = useMotionOK();
  // With a known number of holders, how many each takes is the question, so no empty places give it away.
  const places = (inside: number) => (q.kind === "each" && !solved ? Math.max(1, inside) : q.size);
  return (
    <div className={`flex w-full flex-col gap-1.5 rounded-3xl border-4 bg-sky-50 p-2 dark:bg-sky-950/40 ${solved ? "border-emerald-500" : "border-sky-200 dark:border-sky-800"}`}>
      <div className="flex min-h-9 flex-wrap content-center items-center justify-center gap-0.5" role="img" aria-label={tx("waiting", { n: left })} data-waiting={left}>
        {span(left).map((i) => <Picture key={i} name={thingAt(q.place, q.n - left + i)} className={`${left > 30 ? "size-5" : left > 16 ? "size-6" : "size-8"} object-contain`} />)}
        {left === 0 && <span className="text-base font-bold text-ink">{tx("noneWaiting")}</span>}
      </div>
      {work.out.length > 0 && (
        <div className="flex flex-wrap justify-center gap-1.5 border-t-2 border-dashed border-sky-300 pt-1.5 dark:border-sky-700" role="img" aria-label={tx("holdersOut", { n: work.out.length })}>
          <AnimatePresence initial={false}>
            {work.out.map((inside, i) => (
              <motion.span key={i} initial={motionOK ? { scale: 0.7, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }} exit={motionOK ? { scale: 0.7, opacity: 0 } : { opacity: 0 }} transition={SPRING.settle}>
                <Holder place={q.place} size={places(inside)} inside={inside} first={q.kind === "each" ? i : i * q.size} />
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
