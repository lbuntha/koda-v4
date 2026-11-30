import type { LineStatus } from './lines';

/** The small labels on a line: status, grade, reaction. */
export const BADGE = 'rounded-full px-2 py-0.5 text-[11px] font-bold';
export const STATUS_TONE: Record<LineStatus, string> = {
  missing: 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  draft: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  approved:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
};

export const GRADE_TONE =
  'bg-cyan-50 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300';
export const GROUP_TONE =
  'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300';
