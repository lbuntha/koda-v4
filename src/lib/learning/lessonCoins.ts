import type { LearningEvent } from "./events";

const payments = new WeakMap<LearningEvent, number>();

export function recordLessonCoins(event: LearningEvent, coins: number): void {
  payments.set(event, coins);
}

/** Coins paid while this completion event was recorded locally. */
export function coinsForCompletedLesson(event: LearningEvent | undefined): number {
  return event ? payments.get(event) ?? 0 : 0;
}
