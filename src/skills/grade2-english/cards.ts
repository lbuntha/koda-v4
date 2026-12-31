/** English stays on the page. Only directions, feedback and hints are translated. */
export interface Card {
  page: string;
  choices: string[];
  answer: string[];
  mode: 'pick' | 'order' | 'mark' | 'spell';
  listen?: string;
  write?: string;
  image?: string;
  table?: string[][];
  branches?: string[];
}
export type Bank = Record<string, Card[]>;
export const pick = (page: string, right: string, ...others: string[]): Card => ({
  page,
  answer: [right],
  choices: [right, ...others],
  mode: 'pick',
});
export const order = (page: string, ...parts: string[]): Card => ({
  page,
  choices: parts,
  answer: parts,
  mode: 'order',
});
export const mark = (page: string, lines: string[], ...keys: number[]): Card => ({
  page,
  choices: lines,
  answer: keys.map((i) => lines[i]),
  mode: 'mark',
});
export const spell = (page: string, word: string, listen?: string): Card => ({
  page,
  choices: [],
  answer: [word],
  mode: 'spell',
  listen,
});
export const hear = (card: Card, listen: string): Card => ({ ...card, listen });
export const write = (card: Card, prompt: string): Card => ({ ...card, write: prompt });
export const list = (s: string) => s.split(' ');
export const pairs = (s: string) => list(s).map((pair) => pair.split('/'));
export const blanks = (s: string, ...teams: string[]) =>
  list(s).map((word) => {
    const answer = teams.find((team) => word.includes(team))!;
    return hear(pick(word.replace(answer, '___'), answer, ...teams.filter((team) => team !== answer)), word);
  });
export const classify = (s: string, first: string, second: string) =>
  pairs(s).flatMap(([a, b]) => [pick(a, first, second), pick(b, second, first)]);
