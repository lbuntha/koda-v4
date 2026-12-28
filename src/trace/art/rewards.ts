import { ActivityDone } from '../../lib/streak';
import type { AgeRange } from '../../lib/ages';
import type { TraceItem } from '../geometry/types';
import { TraceRecorder } from '../learning';
import { TraceProgress } from '../progress/store';
import { starsFor } from '../score/score';

/** One go at a guided drawing: every shape traced, then every shape practised, pays once. */
export class ArtRound {
  private next = 0;
  /** The score of each shape, traced then practised. */
  private scores: number[] = [];
  readonly recorder: TraceRecorder;
  constructor(
    private item: TraceItem,
    source: { collectionId: string; ages?: AgeRange | null } = { collectionId: 'art-basics' },
  ) {
    this.recorder = new TraceRecorder(item, { collectionId: source.collectionId, ages: source.ages ?? item.guided?.ages });
  }
  /** "Try again": this step's shapes from the first. What came before it stays, and a finished round stays paid. */
  restart(practice: boolean) {
    const n = this.item.strokes.length;
    if (this.next >= 2 * n) return;
    this.next = practice ? n : 0;
    this.scores.length = this.next;
  }
  accept(practice: boolean, index: number, score: number) {
    const n = this.item.strokes.length;
    if (index < 0 || index >= n || this.next !== index + (practice ? n : 0) || !score) return 0;
    this.next++;
    this.scores.push(score);
    this.recorder.attempt(practice ? 'faded' : 'guided', { passed: true, score });
    if (this.next !== 2 * n) return 0;
    const coins = this.recorder.complete('canDo', starsFor(Math.round(this.scores.reduce((a, b) => a + b, 0) / this.next)), n);
    // So its collection, the shelf and the parent's report all show it as drawn.
    const now = Date.now();
    TraceProgress.set(this.item.id, {
      ...TraceProgress.get(this.item.id),
      status: 'canDo',
      earnedAt: now,
      updatedAt: now,
      title: this.item.title,
      kind: this.item.kind,
    });
    ActivityDone.announce();
    return coins ?? 0;
  }
}
