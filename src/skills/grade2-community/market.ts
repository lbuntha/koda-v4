import type { Mixer } from '../kit/early/mixer';
import { t, words, type Card } from './round';
export const riel = (v: number) => v.toLocaleString('en-US') + '៛';
const pictures = [
  'pencil-big',
  'pen',
  'paper',
  'book',
  'banana',
  'bread',
  'water',
  'milk',
  'soap',
  'bag',
  'apple',
  'cake',
];
const base = [500, 1500, 1000, 2000, 1000, 1500, 1000, 2500, 1000, 5000, 1500, 2000];
export type Purchase = {
  budget: number;
  prices: number[];
  pairs: { ids: number[]; total: number; label: string }[];
  task: 'one' | 'every' | 'repair' | 'left';
  none: string;
};

export function shopping(q: Card, row: number, index: number, mix: Mixer, practice: boolean, paper: boolean) {
  const goods = words('goods'),
    needs = words('needs');
  const { shuffle } = mix;
  const i = row % 10,
    j = (i + 3) % 10,
    k = (i + 1) % 10;
  const show = (ids: number[], prices = base) => {
    q.rows = ids.map((n) => [goods[n], riel(prices[n])]);
    q.images = ids.map((n) => pictures[n]);
  };
  const single = (answer: string, choices: string[]) => {
    q.options = shuffle(choices);
    q.answer = [answer];
  };
  if (q.kind === 'market') {
    const transfer = q.topic.endsWith('practice');
    const task =
      transfer || index === 4
        ? 'every'
        : index === 3 && !practice && !paper
          ? 'repair'
          : index === 5 && !practice
            ? 'left'
            : 'one';
    if (!practice && !paper && index === 1) {
      show(shuffle([0, 1, 2, 3]));
      q.prompt = t('tools');
      q.multi = true;
      q.options = shuffle(goods.slice(0, 4));
      q.answer = goods.slice(0, 2);
      return;
    }
    const preset = !practice && !paper && index >= 2 && index <= 5;
    const cards = transfer ? [10, 11, 6, 7] : [0, 1, 2, 3];
    const price = [...base];
    // Change the shelf between visits, keeping the pilot's three valid pairs.
    const variant = (row - index) % 3;
    if (preset && variant === 1) {
      price[0] = 1000;
      price[1] = 2000;
      price[2] = 1000;
      price[3] = 2000;
    }
    if (preset && variant === 2) {
      price[0] = 500;
      price[1] = 1500;
      price[2] = 1500;
      price[3] = 2500;
    }
    if (!preset) {
      const factor = paper ? 2 : 1;
      price[cards[0]] = 500 * (1 + (row % 3));
      price[cards[1]] = price[cards[0]] + 500 * factor;
      price[cards[2]] = 500 * (2 + (row % 2));
      price[cards[3]] = price[cards[2]] + 500 * factor;
    }
    const min = price[cards[0]] + price[cards[2]];
    const budget = preset
      ? min + (index === 5 ? 500 : 1000)
      : min + 500 * (task === 'every' ? [-1, 0, 1, 2, 3][row % 5] : 1 + (row % 3));
    const pairs = shuffle(
      cards
        .slice(0, 2)
        .flatMap((a) =>
          cards
            .slice(2)
            .map((b) => ({ ids: [a, b], total: price[a] + price[b], label: goods[a] + ' + ' + goods[b] })),
        ),
    );
    const valid = pairs.filter(
      (p) => p.total <= budget && (task !== 'repair' || p.ids.includes(1) || p.ids.includes(3)),
    );
    const none = t('none');
    q.purchase = { budget, prices: cards.map((id) => price[id]), pairs, task, none };
    q.options = pairs.map((p) => p.label);
    q.multi = task === 'every';
    if (q.multi) q.options.push(none);
    q.answer = valid.length ? valid.map((p) => p.label) : [none];
    if (task === 'repair') q.initial = [pairs.find((p) => p.total > budget)!.label];
    if (task === 'one' || task === 'left') q.fields = [t(task === 'left' ? 'change' : 'total') + ' ៛'];
    q.expected = q.answer
      .map((label) => {
        const pair = valid.find((p) => p.label === label);
        return pair && q.fields.length
          ? label + ' = ' + riel(task === 'left' ? budget - pair.total : pair.total)
          : label;
      })
      .join(q.multi ? ' · ' : ' / ');
    show(shuffle(cards), price);
    q.clue = t('budget') + ' · ' + riel(budget);
  } else if (q.kind === 'saving') {
    const adds = [500 * (1 + (row % 4)), 500 * (1 + (row % 3)), 500 * (1 + (row % 5))];
    q.rows = adds.map((v, n) => [String(n + 1), '+' + riel(v), n ? '?' : riel(v)]);
    q.fields = ['2 · ៛', '3 · ៛'];
    q.values = [adds[0] + adds[1], adds.reduce((a, b) => a + b)];
  } else if (q.kind === 'changeMoney') {
    // Shop prices and banknote denominations are separate. Never sell an item below 500៛.
    const [first, second, cost, alternative, paid] = [
      [0, 1, 500, 1000, 2000],
      [4, 5, 800, 1500, 2000],
      [6, 7, 1000, 2000, 2000],
      [2, 3, 1200, 2000, 2000],
      [10, 11, 1500, 2000, 2000],
      [5, 7, 1700, 2000, 2000],
      [3, 9, 2500, 5000, 5000],
      [1, 3, 900, 1500, 2000],
      [6, 7, 700, 2000, 2000],
      [4, 10, 600, 1000, 2000],
    ][row % 10];
    const prices = [...base];
    prices[first] = cost;
    prices[second] = alternative;
    show(shuffle([first, second]), prices);
    q.clue = t('paid') + ' · ' + riel(paid);
    q.fields = [t('change') + ' ៛'];
    q.values = [paid - cost];
  } else if (q.kind === 'need') {
    q.clue = needs[i];
    show(shuffle([i, j, k]));
    single(goods[i], [goods[i], goods[j], goods[k]]);
  } else if (q.kind === 'forgone') {
    show(shuffle([i, k]));
    q.clue = t('marked') + ' · ' + goods[i];
    single(goods[k], [goods[i], goods[k]]);
  } else {
    const names = words('people');
    q.rows = [
      [names[0], goods[i], t('need') + ' ' + needs[j]],
      [names[1], goods[j], t('need') + ' ' + needs[i]],
    ];
    const swap = (a: number, b: number) => goods[a] + ' ⇄ ' + goods[b];
    single(swap(i, j), [swap(i, j), swap(i, k), swap(k, j)]);
  }
}
export function priceFor(q: Card, picks: string[]) {
  const deal = q.purchase;
  if (!deal || !q.fields.length) return q.values;
  const pair = deal.pairs.find((p) => p.label === picks[0]);
  return pair ? [deal.task === 'left' ? deal.budget - pair.total : pair.total] : [];
}
