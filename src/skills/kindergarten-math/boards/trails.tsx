import { motion } from "motion/react";
import { useMotionOK } from "../../kit";
import { Picture } from "../../kit/early/Picture";
import { STONES } from "../internal/hopQuestions";
import { Meadow, times } from "./parts";
import { valueOf, type Scene } from "./types";

/** Stepping stones with one number missing. Found, the frog hops onto it. */
export const NumberTrail: Scene = ({ art: { items }, answer }) => {
  const animate = useMotionOK();
  const gap = items.indexOf("?") - (items.length - 1) / 2;
  return (
    <Meadow>
      <motion.div className="grid w-full place-items-center" transition={{ duration: 0.45 }}
        animate={answer ? { y: animate ? [0, -14, 0] : 0, x: `${gap * 20}%` } : { y: 0, x: "0%" }}>
        <Picture name="frog" className="h-14" />
      </motion.div>
      <div className="flex w-full justify-center gap-1">
        {items.map((item, i) => (
          <span key={i} className={`grid aspect-square w-[19%] place-items-center rounded-2xl border-b-4 text-xl font-bold ${item === "?" ? "border-purple-900 bg-purple-600 text-white" : "border-emerald-400 bg-white"}`}>
            {item === "?" ? valueOf(answer) : item}
          </span>
        ))}
      </div>
    </Meadow>
  );
};

export const NumberLine: Scene = ({ art: { n, m }, answer }) => (
  <Meadow>
    <Picture name="frog" className="h-14" />
    <div className="relative flex w-full justify-between before:absolute before:inset-x-4 before:top-1/2 before:h-1 before:bg-indigo-900">
      {times(STONES, (i) => (
        <span key={i} className={`relative grid aspect-square w-[16%] place-items-center rounded-full text-xl font-bold ${i === m ? "bg-violet-700 text-white" : "bg-white"}`}>
          {i === m ? valueOf(answer) : i === 0 || i === STONES - 1 ? n + i : "•"}
        </span>
      ))}
    </div>
  </Meadow>
);
