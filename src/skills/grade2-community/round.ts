import type { RoundQuestion } from '../kit/early';
import { createMixer } from '../kit/early/mixer';
import { seededRandom } from '../kit/round/answerChoices';
import { adaptRange, type Pace } from '../kit/round/pace';
import { preferInterests } from '../kit/round/interests';
import { skillLocales } from '../kit/i18n';
import activities from './activities.json';
import { makeMap, type Board } from './maps';
import { shopping, type Purchase } from './market';

export const { t } = skillLocales('grade2-community');
export const words = (key: string) => t(key).split(';');
interface Setup {
  mode?: string;
  practice?: boolean;
  modes?: string[];
  seed?: string;
  finishEarly?: boolean;
  slot4Role?: string;
}
export interface Params extends Setup {
  question?: Setup;
}
export interface Card extends RoundQuestion {
  topic: string;
  kind: string;
  pic: string;
  prompt: string;
  tip: string;
  clue: string;
  rows: string[][];
  images: string[];
  options: string[];
  answer: string[];
  ordered: boolean;
  multi: boolean;
  fields: string[];
  values: number[];
  express: boolean;
  board?: Board;
  purchase?: Purchase;
  repair: boolean;
  initial: string[];
}
const catalog: Record<string, { kind: string; pic: string }> = activities;
const mixer = createMixer();
const abc = ['A', 'B', 'C'];
/** A phrase as it reads inside a sentence. */
const inside = (phrase: string) => phrase[0].toLowerCase() + phrase.slice(1);
export function deck(params: Params, paper = false) {
  const { mode = 'c01-03', modes = [], practice, seed } = { ...params, ...params.question };
  const offset = seed
    ? Math.floor(seededRandom(seed)() * 60)
    : mixer.pick(
        mode,
        Array.from({ length: 60 }, (_, i) => i),
      );
  return (index: number, pace: Pace = 0): Card => {
    const challenge = practice && index === 8;
    const topic =
      practice && !challenge && modes.length ? modes[Math.max(0, index - 1) % modes.length] : mode;
    const { kind, pic } = catalog[topic];
    const row = offset + (practice ? Math.floor(Math.max(0, index - 1) / Math.max(1, modes.length)) : index);
    const mix = seed ? createMixer(seededRandom(seed + '/' + topic + '/' + index)) : mixer;
    const { shuffle } = mix;
    if (seed || paper || practice) pace = 0;
    const [lo, hi] = adaptRange([2, 9], pace, !!seed);
    // Amounts that are drawn one by one stay small enough to count.
    const drawn = ['min', 'site', 'allocate', 'split', 'save'].includes(kind);
    const a = drawn ? (kind === 'split' ? 3 : 1) + (row % 4) : lo + (row % (hi - lo + 1)),
      b = a + 1 + (drawn ? (row >> 2) % 2 : row % 4),
      c = b + 1 + (drawn ? (row >> 3) % 2 : row % 3);
    const pick = <T>(arr: T[], d = 0) => arr[(row + d) % arr.length];
    const pool = words('cards.' + topic + '.0');
    const q: Card = {
      id: [mode, topic, index, row].join('/'),
      taskKind: topic,
      topic,
      kind,
      pic,
      prompt: t('lessons.' + topic + '.audioPrompt'),
      tip: t('lessons.' + topic + '.kidTip'),
      clue: '',
      rows: [],
      images: [],
      options: [],
      answer: [],
      fields: [],
      values: [],
      ordered: false,
      multi: false,
      express: ['split', 'retell', 'claim', 'bioFacts'].includes(kind) || topic === 'c08-06',
      repair: false,
      initial: [],
    };
    const one = (v: string, opts: string[]) => {
      q.options = shuffle([...new Set(opts)]);
      q.answer = [v];
    };
    const many = (vs: string[], opts: string[]) => {
      q.multi = true;
      q.answer = vs;
      q.options = shuffle([...new Set(opts)]);
    };
    const order = (vs: string[], opts = vs) => {
      many(vs, opts);
      q.ordered = true;
      if (q.answer.join() === q.options.join()) q.options.push(q.options.shift()!);
    };
    const number = (values: number[], labels = [t('answer')]) => {
      q.values = values;
      q.fields = labels;
    };
    const places = words('places'),
      names = words('people'),
      events = words('events');
    const labels = topic.startsWith('c03') ? places : events;
    const x = pick(labels),
      y = pick(labels, 1),
      z = pick(labels, 2),
      other = pick(labels, 3);
    const people = [pick(names), pick(names, 1)];
    const jobs = words('jobs'),
      teams = words('teams');
    const r = row % jobs.length,
      next = (r + 1) % jobs.length;
    const yr = 1990 + (row % 24);
    const table = (vals: number[]) => {
      q.rows = vals.map((v, i) => [abc[i], String(v)]);
    };
    if (makeMap(q, row, mix)) {
      // The map owns its routes, markers and printable answer.
    } else if (topic.startsWith('c07') || kind === 'need') {
      shopping(q, row, index, mix, !!practice, paper);
    } else if (kind === 'pair') {
      const pairs = pool.map((v) => v.split(':'));
      const [clue, answer] = pick(pairs);
      q.clue = clue;
      one(answer, [
        answer,
        ...shuffle([...new Set(pairs.map((p) => p[1]))].filter((v) => v !== answer)).slice(
          0,
          pace < 0 ? 1 : 2,
        ),
      ]);
    } else if (kind === 'min') {
      const values = shuffle([a, b, c]);
      table(values);
      q.clue = pool[0];
      one(abc[values.indexOf(a)], abc);
    } else if (kind === 'site') {
      q.clue = t('limit') + ' ' + b;
      const rows = shuffle([
        [a, b],
        [a, c],
        [c, a],
      ]);
      q.rows = [['', ...pool], ...rows.map((vs, i) => [abc[i], ...vs.map(String)])];
      one(abc[rows.findIndex((v) => v.every((n) => n <= b))], abc);
    } else if (['shared', 'different', 'change', 'speaker', 'retell', 'neither', 'scope'].includes(kind)) {
      const dated = kind === 'change';
      const who = dated ? [t('before'), t('after')] : topic.startsWith('c03') ? ['A', 'B'] : people;
      q.rows = [
        [who[0], ...shuffle([x, y])],
        [who[1], ...shuffle([x, z])],
      ];
      if (kind === 'change') order([x, z], [x, y, z]);
      else if (kind === 'speaker') {
        q.clue = row % 2 ? z : y;
        one(who[row % 2], who);
      } else if (kind === 'scope') {
        q.rows = [[t('neutral'), x, y]];
        const event = row % 2 ? x : y;
        const claim = (key: string, item: string) => t(key) + ' · ' + item;
        one(claim('inStory', event), [
          claim('inStory', event),
          claim('allStory', event),
          claim('inStory', z),
        ]);
      } else
        one(kind === 'neither' ? other : kind === 'shared' ? x : kind === 'different' ? y : z, [
          x,
          y,
          z,
          other,
        ]);
    } else if (kind === 'service' || kind === 'requests') {
      const ids = shuffle([r, next, (r + 2) % jobs.length]);
      q.clue = (kind === 'service' ? [jobs[r]] : [jobs[r], jobs[next]]).join(' → ');
      q.rows = ids.map((i) => [jobs[i], teams[i]]);
      if (kind === 'service')
        one(
          teams[r],
          ids.map((i) => teams[i]),
        );
      else
        order(
          [teams[r], teams[next]],
          ids.map((i) => teams[i]),
        );
    } else if (kind === 'allocate') {
      const needs = shuffle([a, b]);
      q.clue = t('total') + ' ' + (a + b);
      q.rows = [
        ['', t('need'), t('has')],
        ...needs.map((v, i) => [people[i], String(v + 2 + i), String(2 + i)]),
      ];
      number(needs, people);
    } else if (kind === 'split') {
      q.clue = pool[0] + ' · ' + 2 * a;
      number([a, a], topic === 'c15-05' ? [t('stand') + ' A', t('stand') + ' B'] : people);
    } else if (kind === 'turns') {
      const turn = shuffle(names).slice(0, 3);
      q.rows = [
        [t('first'), turn[0]],
        [t('last'), turn[2]],
      ];
      order(turn);
    } else if (kind === 'vote') {
      const counts = shuffle([a, b]);
      q.clue = shuffle(counts.flatMap((n, i) => Array(n).fill(i ? '◆' : '●'))).join(' ');
      number(counts, ['●', '◆']);
    } else if (kind === 'tie') {
      const list = shuffle(people);
      q.clue = t(row % 2 ? 'tieRule' : 'tieLast');
      q.rows = list.map((n) => [n, String(a)]);
      one(list[row % 2 ? 0 : 1], list);
    } else if (kind === 'chain') order(pick(words('chains')).split('>'));
    else if (kind === 'missing') {
      const inputs = words('supply'),
        steps = words('process');
      q.clue = '× ' + inputs[r];
      q.rows = shuffle([r, next, (r + 2) % 6]).map((i) => [inputs[i], steps[i]]);
      one(
        steps[r],
        q.rows.map((v) => v[1]),
      );
    } else if (kind === 'flags' || kind === 'caption') {
      const flags = words('flags'),
        symbols = words('symbols'),
        i = row % 3;
      const ids = shuffle([0, 1, 2]);
      q.images = ids.map((j) => ['cambodia', 'japan', 'vietnam'][j]);
      q.clue = flags[i];
      q.rows = ids.map((j) => (kind === 'flags' ? [flags[j]] : [flags[j], symbols[j]]));
      one(symbols[i], symbols);
    } else if (['calendar', 'timeline', 'history', 'between', 'interval'].includes(kind)) {
      const date = kind === 'calendar';
      const stamps = date
        ? [1 + (row % 3), 4 + (row % 3), 8 + (row % 4)].map(
            (m, i) => t('month') + ' ' + m + ' · ' + t('day') + ' ' + (a + i),
          )
        : [yr, yr + a, yr + b].map(String);
      if (kind === 'interval') {
        q.clue = stamps[0] + ' → ' + stamps[2];
        number([b]);
      } else if (kind === 'between') {
        q.clue = stamps[0] + ' → ? → ' + stamps[2];
        one(stamps[1], [String(yr - 1), stamps[1], String(yr + b + 1)]);
      } else {
        const facts = [x, y, z];
        const ids = shuffle([0, 1, 2]);
        q.rows = ids.map((i) => [stamps[i], facts[i]]);

        if (kind === 'history') {
          const reason = words('cause')[r];
          q.clue = words('effect')[r] + ' ' + t('because') + ' ' + inside(reason);
          order([...facts, reason], [...facts, reason, words('cause')[next]]);
        } else order(facts);
      }
    } else if (kind === 'cause' || kind === 'reason') {
      const causes = words('cause'),
        effects = words('effect');
      const explicit = kind === 'reason' || row % 2 === 0;
      q.clue = explicit ? effects[r] + ' ' + t('because') + ' ' + inside(causes[r]) : causes[r] + ', ' + t('then') + ' ' + inside(effects[r]);
      if (kind === 'cause') one(t(explicit ? 'why' : 'when'), [t('why'), t('when')]);
      else one(causes[r], [causes[r], causes[next], causes[(r + 2) % 6]]);
    } else if (kind.startsWith('bio')) {
      const i = row % 5,
        j = i === 4 ? 1 : (i + 1) % 4;
      const who = words('bio'),
        date = words('date'),
        problem = words('problem'),
        act = words('action'),
        result = words('result');
      const story = (k: number) => [who[k], date[k], act[k], result[k]];
      q.rows = [story(i)];
      if (kind === 'bioDate') {
        q.rows = [[who[i], act[i]], ...shuffle([i, j, (i + 3) % 5]).map((n) => [act[n], date[n]])];
        one(date[i], [date[i], date[j], date[(i + 3) % 5]]);
      }
      if (kind === 'bioNeed') one(problem[i], [problem[i], problem[j], problem[(i + 3) % 5]]);
      if (kind === 'bioOrder') {
        q.rows = [[who[i], date[i]]];
        order([problem[i], act[i], result[i]]);
      }
      if (kind === 'bioResult') {
        q.rows = [[who[i], act[i], result[i]]];
        one(result[i], [result[i], result[j], result[(i + 3) % 5]]);
      }
      if (kind === 'bioFacts') many([act[i], result[i]], [act[i], act[j], result[i], result[j]]);
      if (kind === 'bioBoth') {
        const architect = row % 2 ? 0 : 2;
        const mathematician = row % 3 ? 1 : 3;
        q.rows = [story(architect), story(mathematician)];
        if (row % 5 === 0) one(words('both')[0], words('both'));
        else many([act[architect], act[mathematician]], [act[0], act[1], act[2], act[3]]);
      }
      if (kind === 'bioMatch') {
        q.rows.push(story(j));
        order([act[i], act[j]], [act[i], act[j], act[(i + 3) % 5]]);
      }
    } else if (kind === 'lake' || kind === 'save') {
      const lake = kind === 'lake';
      q.clue = lake ? t('lake') : 'L';
      q.rows = [[t('before'), t('after')], (lake ? [a, b] : [c, a]).map(String)];
      number([lake ? b - a : c - a]);
    } else if (kind === 'border') {
      const nations = words('countries');
      const neighbours = nations.slice(1, 4);
      const inList = row % 2 === 0 ? neighbours : neighbours.filter((_, i) => i !== row % 3);
      many(inList, [...inList, pick(nations.slice(4)), pick(nations.slice(4), 1)]);
    } else if (kind === 'trade') {
      const countries = words('countries');
      // Laos has no coast, so it is never the port.
      const port = countries[(row + 2) % 10 === 2 ? 3 : (row + 2) % 10];
      const route = [pick(countries), port, pick(countries, 4)];
      q.rows = shuffle(words('shipping').map((label, i) => [label, route[i]]));
      order(route);
    } else {
      const features = words('features'),
        asks = words('questions');
      const loc = pick(places);
      q.clue = loc;
      const reports = [
        [people[0], String(yr), features[r], String(a)],
        [people[1], String(yr + 2), features[next], String(b)],
      ];
      q.rows = reports;
      if (kind === 'source') {
        const i = row % 2;
        q.clue = '◆ ' + features[i === 0 ? r : next];
        many(
          reports[i].slice(0, 2),
          reports.flatMap((v) => v.slice(0, 2)),
        );
      } else if (kind === 'conflict') {
        q.rows = [
          [t('report'), features[r], features[next]],
          ['A', String(a), String(c)],
          ['B', String(b), String(c)],
        ];
        one(features[r], [features[r], features[next]]);
      } else if (kind === 'focus') {
        q.rows = [];
        one(asks[r], [asks[r], ...words('vague')]);
      } else if (kind === 'unknown') {
        q.rows = [reports[0]];
        q.clue = loc + ' · ' + asks[row % 2 ? r : next];
        one(t(row % 2 ? 'yes' : 'no'), [t('yes'), t('no')]);
      } else if (kind === 'claim') {
        q.clue = asks[r];
        many([people[0], String(a)], [...people, String(a), String(b)]);
      } else if (kind === 'latest') {
        const status = [t('open'), t('closed')];
        const i = row % 2;
        q.rows = shuffle([
          [people[0], String(yr), status[1 - i]],
          [people[1], String(yr + 1), status[i]],
        ]);
        q.clue = t('path');
        one(people[1], people);
        number([yr + 1], [t('year')]);
      } else throw new Error('Unknown activity ' + kind);
    }
    if (
      !paper &&
      !practice &&
      !seed &&
      pace > 0 &&
      index === 3 &&
      q.options.length > 1 &&
      !q.multi &&
      !q.purchase &&
      !q.board &&
      !q.fields.length
    ) {
      q.repair = true;
      q.initial = [q.options.find((s) => !q.answer.includes(s))!];
    }
    if (kind === 'count' && !paper && !seed) {
      const art = preferInterests(['house', 'home-tent'], (v) => (v === 'house' ? ['family'] : ['places']), {
        skillId: 'grade2-community',
      });
      q.board!.tiles = q.board!.tiles!.map((v) =>
        v === 'tree-big' && art[0] === 'home-tent' ? 'home-tent' : v,
      );
    }
    q.expected = q.expected ?? [...q.answer, ...q.values.map(String)].join(' · ');
    return q;
  };
}
