/*
 * One lesson is one topic: what it asks, how it helps, and a table of rows.
 * Row zero is Koda's own turn; the rest are the child's.
 *
 * A card, or what a row shows, is one string:
 *   rain            words          *goat           a picture
 *   *goat:The goat  a picture with its name       *cat+hat   two pictures together
 *   *seed>seedling  pictures in numbered steps
 */
export type Kind = 'pick' | 'build' | 'sort' | 'count' | 'make';
export interface Row {
  /** Heard after the question, one recording after another. Never on screen. */
  say?: string[];
  /** Shown for the child to read or look at. Never said when it is to be read. */
  see?: string[];
  /** Read to the child before the question. */
  story?: string[];
  /** The picture of a story that is only heard. */
  scene?: string;
  /** Asked instead of the topic's own question. */
  ask?: string;
  /** pick, build: what to choose among. The answer is in it. */
  cards: string[];
  answer: string[];
  /** sort, make: what each answer is for. */
  heads?: string[];
  /** make: what each part can be. */
  parts?: string[][];
  /** Other answers that are right too. */
  accept?: string[][];
}
export interface Topic {
  title: string;
  /** For parents: what the child learns. */
  goal: string;
  ask: string;
  help: string;
  kind: Kind;
  rows: Row[];
  /** Read a card out when it is chosen: this lesson is not about reading it. */
  hear?: boolean;
  /** Tiles are letters, and one can be used twice. */
  letters?: boolean;
}

export const split = (text: string, by = '/') => text.split(by).map((x) => x.trim());
const said = (word: string) => word + '.';

/** Say a word, find it among words that look much the same. The answer is first. */
export const heard = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const cards = row.split(' ');
    return { say: [said(cards[0])], cards, answer: [cards[0]] };
  });
/** Read a word, find its picture. */
export const photo = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const names = row.split(' ');
    return { see: [names[0]], cards: names.map((n) => '*' + n), answer: ['*' + names[0]] };
  });
/** Read a line, or a few, and find the picture: `line / right / wrong / wrong`. */
export const lines = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const [text, ...cards] = split(row);
    const shown = cards.map((c) => '*' + c);
    return { see: split(text, '|'), cards: shown, answer: [shown[0]] };
  });
/** Hear a word and spell it: `r ai n : ay ee`. `pictures` are the ones that have one. */
export const spell = (pictures: string, ...rows: string[]): Row[] => {
  const drawn = pictures.split(' ');
  return rows.map((row) => {
    const [tiles, extra = ''] = split(row, ':');
    const answer = tiles.split(' ');
    const word = answer.join('');
    return {
      say: [said(word)],
      ...(drawn.includes(word) ? { see: ['*' + word] } : {}),
      cards: [...new Set([...answer, ...extra.split(' ').filter(Boolean)])],
      answer,
    };
  });
};
/** Something to look at or hear, then cards: `see / right / wrong / wrong`. */
export const choose = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const [see, ...cards] = split(row);
    return { see: [see], cards, answer: [cards[0]] };
  });
/** Each thing goes to one of the same few places: `sun=yes, pin=no, cake=yes`. */
export const sorts = (places: string, heard: boolean, ...rows: string[]): Row[] =>
  rows.map((row) => {
    const pairs = split(row, ',').map((pair) => split(pair, '='));
    const heads = pairs.map(([head]) => head);
    return {
      cards: split(places),
      heads,
      answer: pairs.map(([, place]) => place),
      ...(heard ? { say: heads.map((h) => (/[.?!]$/.test(h) ? h : said(h))) } : {}),
    };
  });
/** Put words in order: `The frog can jump. : run`. More right orders follow, after `/`. */
export const sentence = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const [first, ...others] = split(row);
    const [text, extra = ''] = split(first, ':');
    const answer = text.split(' ');
    return {
      cards: [...answer, ...extra.split(' ').filter(Boolean)],
      answer,
      ...(others.length ? { accept: others.map((o) => o.split(' ')) } : {}),
    };
  });
