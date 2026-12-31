import React from "react";
import { motion } from "motion/react";
import { SPRING, useMotionOK } from "../../kit";
import { Press, QUIET } from "../../kit/early";
import { Picture } from "../../kit/early/Picture";
import { jump, lineOf } from "../internal/add";
import { tx } from "../internal/i18n";
import { NumberBox, SumLine } from "./parts";
import type { BoardProps } from "./types";

const WIDE = 320, FLOOR = 74;

/** A line that starts at the first number. Each jump draws a hop; the child names where it lands. */
export const LineBoard: React.FC<BoardProps> = (props) => {
  const { question, work, live, move } = props;
  const motionOK = useMotionOK();
  const { hop, stops } = lineOf(question);
  const at = (i: number) => 18 + (i * (WIDE - 36)) / stops;
  const step = at(1) - at(0);
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <SumLine question={question}><NumberBox {...props} box="total" /></SumLine>
      <div role="img" aria-label={tx("line", { a: question.a, count: work.jumps, hop })} className="relative rounded-3xl border-4 border-sky-200 bg-sky-50 px-1 pt-1 dark:border-sky-800 dark:bg-sky-950/40">
        <svg viewBox={`0 0 ${WIDE} 104`} className="block w-full text-ink">
          {Array.from({ length: work.jumps }, (_, i) => (
            <g key={i}>
              <motion.path d={`M ${at(i)} ${FLOOR - 4} Q ${at(i) + step / 2} ${FLOOR - 62} ${at(i + 1)} ${FLOOR - 4}`} fill="none" stroke="#7c3aed" strokeWidth={4} strokeLinecap="round"
                initial={motionOK ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 0.35 }} />
              <text x={at(i) + step / 2} y={FLOOR - 44} textAnchor="middle" fontSize={15} fontWeight={800} className="fill-violet-700 dark:fill-violet-300">+{hop}</text>
            </g>
          ))}
          <line x1={4} x2={WIDE - 4} y1={FLOOR} y2={FLOOR} stroke="currentColor" strokeWidth={4} strokeLinecap="round" />
          {Array.from({ length: stops + 1 }, (_, i) => <line key={i} x1={at(i)} x2={at(i)} y1={FLOOR - 8} y2={FLOOR + 8} stroke="currentColor" strokeWidth={3} strokeLinecap="round" />)}
          <text x={at(0)} y={FLOOR + 26} textAnchor="middle" fontSize={18} fontWeight={800} fill="currentColor">{question.a}</text>
        </svg>
        <motion.span className="absolute size-9 -translate-x-1/2" style={{ top: "48%" }} initial={false} animate={{ left: `${(at(work.jumps) / WIDE) * 100}%` }} transition={motionOK ? SPRING.settle : { duration: 0 }}>
          <Picture name="frog" className="size-full object-contain" />
        </motion.span>
      </div>
      <Press name="jump" onClick={() => move((w) => jump(question, w))} disabled={!live} className={`text-xl font-bold ${QUIET}`}>{tx("jump", { hop })}</Press>
    </div>
  );
};
