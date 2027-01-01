import { describe, it, expect } from 'vitest';
import { describeActivitySmoke, describeSkillContract, describeSkillLocales } from '../kit/testing';
import { skill } from '.';
import { initial, pondOf, run, shortest, stages, step, type Pond } from './internal/rules';
describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales('duck-trail', { complete: ['km'] });
describe('Duck Trail', () => {
  const pond: Pond = { rows: ['~.H', 'SF.', '.~.'], start: 3, home: 2, ducks: [4], match: false, limit: 3 };
  it('allows both routes from the example and stops before water', () => {
    expect(run(pond, ['right', 'up', 'right']).reason).toBe('home');
    expect(run(pond, ['right', 'right', 'up']).reason).toBe('home');
    expect(run(pond, ['right', 'down', 'right'])).toEqual({
      reason: 'water',
      states: [initial(pond), { at: 4, joined: [0], open: false }],
    });
    expect(step(pond, initial(pond), 'left')).toBe('water');
  });
  it('checks badge order, permits backtracking and never double counts', () => {
    const pair = { ...pond, rows: ['.FH', 'SL.', '...'], ducks: [1, 4], match: true, limit: 6 };
    expect(run(pair, ['right']).reason).toBe('order');
    expect(run(pair, ['up', 'right', 'right']).reason).toBe('missing');
    const ok = run(pair, ['up', 'right', 'down', 'up', 'right']);
    expect(ok.reason).toBe('home');
    expect(ok.states.at(-1)?.joined).toEqual([0, 1]);
  });
  it('keeps the bridge open for this attempt only', () => {
    const bridge = {
      ...pond,
      rows: ['S.~H', '.*BL', 'F.~~'],
      start: 0,
      home: 3,
      ducks: [8, 7],
      match: true,
      limit: 7,
    };
    expect(shortest(bridge)).toBe(7);
    expect(step(bridge, { at: 5, joined: [0], open: false }, 'right')).toBe('bridge');
    expect(run(bridge, ['down', 'down', 'right', 'up', 'right', 'right', 'up']).reason).toBe('home');
    expect(initial(bridge).open).toBe(false);
  });
  it('offers three distinct reachable ponds per seeded round', () => {
    for (let stage = 0; stage < stages; stage++)
      for (const seed of ['first', 'family', 'preview', 'replay']) {
        const ponds = [1, 2, 3].map((i) => pondOf(stage, i, seed));
        expect(new Set(ponds.map((p) => p.rows.join('/'))).size).toBe(3);
        for (const p of ponds) expect(p.limit).toBeGreaterThan(0);
        expect(pondOf(stage, 2, seed)).toEqual(ponds[1]);
      }
  });
});
