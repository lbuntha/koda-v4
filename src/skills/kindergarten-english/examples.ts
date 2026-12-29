import { ALPHABET, CVC, ENDS, RHYMES, SHORT, STARTS, sameSound } from './words';

/*
 * Seven or more questions for every lesson. The first is Koda's worked example.
 *
 * A card is one string:
 *   bag              the picture of a bag; `sleep|Sleeping` says another name
 *   @L:b             a letter, big on the card
 *   @w:bag           a written word            @s:The cat ran.  a sentence
 *   @g:apple,cake    pictures that show a group
 *   @p:cup,on,box    a cup on a box           @many:cat,3      three cats
 *   @b:title,Red Kite  part of a book cover   @yes @no
 */
export type Kind = 'tap' | 'build' | 'count' | 'place';
export interface Example {
  kind: Kind;
  /** On screen and spoken. */
  prompt: string;
  /** Said first, and written small above the question. */
  story?: string;
  /** The thing the question is about. */
  subject?: string;
  answer: string;
  others: string[];
  /** build: the row. `null` is a gap to fill. */
  cells?: (string | null)[];
  /** build: what goes in the gaps, in order. */
  fill?: string[];
  /** count: how many taps. */
  count?: number;
  /** Shown in place of the subject once it is right. */
  becomes?: string;
  /** The choices in this order, when the order is part of the picture. */
  row?: string[];
  /** Said when it is right. */
  after?: string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const w = (word: string) => '@w:' + word;
const L = (letter: string) => '@L:' + letter;
/** `n` items after place `at` in the list, going round, so choices differ but stay the same for a question. */
const from = (list: readonly string[], at: number, n: number, bad: (x: string) => boolean = () => false) => {
  const out: string[] = [];
  for (let i = 0; out.length < n && i < list.length; i++) {
    const x = list[(at * 3 + i * 5 + (i * i) % 7) % list.length];
    if (!out.includes(x) && !bad(x)) out.push(x);
  }
  for (const x of list) if (out.length < n && !out.includes(x) && !bad(x)) out.push(x);
  return out;
};
const tap = (prompt: string, subject: string, answer: string, others: string[], more: Partial<Example> = {}): Example => ({
  kind: 'tap',
  prompt,
  subject,
  answer,
  others,
  ...more,
});
const build = (prompt: string, subject: string, cells: (string | null)[], fill: string[], others: string[], more: Partial<Example> = {}): Example => ({
  kind: 'build',
  prompt,
  subject,
  cells,
  fill,
  answer: fill.join(' '),
  others,
  ...more,
});
/** Words that look most like this one: the child has to read every letter. */
const alike = (word: string, n: number, list = CVC) =>
  list
    .filter((x) => x !== word)
    .map((x, i) => ({ x, d: [...word].filter((c, j) => x[j] !== c).length * 100 + ((i * 37 + word.charCodeAt(0)) % 90) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((o) => o.x);

const read = (list: string[]) =>
  list.map((word) => tap('Read the word. Which picture is it?', w(word), word, alike(word, 2), { after: cap(word) }));
const gap = (word: string, at: number, size = 1) => [...word.slice(0, at)].map((c): string | null => c).concat([null], [...word.slice(at + size)]);
const middle = (words: string[], vowels: string[]) =>
  words.map((word) =>
    build(`Which letter goes in the middle of ${word}?`, word, gap(word, 1), [word[1]], vowels.filter((v) => v !== word[1]), { after: cap(word) }),
  );
const letterFor = (letters: string[]) =>
  letters.flatMap((c, i) =>
    STARTS[c].slice(0, 2).map((word, k) =>
      tap(`Which letter makes the first sound in ${word}?`, word, L(c), from(letters, i + k, 2, (x) => sameSound(x, c)).map(L), {
        after: `${cap(word)} starts with ${c.toUpperCase()}.`,
      }),
    ),
  );
const same = (sounds: Record<string, string[]>, prompt: (word: string) => string) => {
  const keys = Object.keys(sounds).filter((k) => sounds[k].length > 1);
  return keys.map((k, i) => {
    const [word, answer] = [sounds[k][i % 2], sounds[k][(i % 2) + 1] ?? sounds[k][0]];
    const others = from(keys, i, 2, (x) => sameSound(x, k)).map((x) => sounds[x][(i + 1) % sounds[x].length]);
    return tap(prompt(word), word, answer, others, { after: `${cap(word)}, ${answer}` });
  });
};
/** Two letters that make one sound: once with the tile, once by ear. */
const pair = (list: [word: string, at: number, two: string][], tiles: string[]) =>
  list.map(([word, at, two]) =>
    build(`Finish the word ${word}.`, word, gap(word, at, two.length), [two], tiles.filter((t) => t !== two), { after: cap(word) }),
  );
const hear = (two: string, yes: string[], no: string[]) =>
  yes.map((word, i) =>
    tap(`Which one has the ${two} sound, as in ${yes[(i + 1) % yes.length]}?`, '', word, from(no, i, 2), { after: cap(word) }),
  );
const story = (rows: [text: string, prompt: string, answer: string, ...others: string[]][]) =>
  rows.map(([text, prompt, answer, ...others]) => tap(prompt, '', answer, others, { story: text }));
const words = (sentence: string) => sentence.split(' ');
/** A sentence with one word taken out, put back by the child. */
const missing = (rows: [sentence: string, word: string, picture: string, ...others: string[]][], prompt: string) =>
  rows.map(([sentence, word, picture, ...others]) =>
    build(prompt, picture, words(sentence).map((x) => (x === word ? null : x)), [word], others, { after: sentence }),
  );
const NUMBERS = ['', 'One', 'Two', 'Three', 'Four', 'Five'];
const beats = (rows: [word: string, n: number, split: string][], prompt: (word: string) => string, unit: string): Example[] =>
  rows.map(([word, n, split]) => ({
    kind: 'count',
    prompt: prompt(word.replace('-', ' ')),
    subject: word,
    answer: String(n),
    others: [],
    count: n,
    after: `${split} ${NUMBERS[n]} ${unit}${n > 1 ? 's' : ''}.`,
  }));
const yesNo = (prompt: string, rows: [string, boolean, string?][], card: (s: string) => string = (s) => s) =>
  rows.map(([subject, yes, after]) => tap(prompt, card(subject), yes ? '@yes' : '@no', [yes ? '@no' : '@yes'], { after: after ?? (yes ? 'Yes' : 'No') }));
const groups = {
  food: '@g:cake,apple|Food',
  animals: '@g:dog,duck|Animals',
  clothes: '@g:hat,sock|Clothes',
  ride: '@g:car,bus|Things we ride in',
};
const groupOf = (rows: [string, keyof typeof groups, keyof typeof groups][]) =>
  rows.map(([thing, right, wrong]) =>
    tap(`Where does the ${thing} belong?`, thing, groups[right], [groups[wrong]], { after: `${cap(thing)} goes with ${groups[right].split('|')[1].toLowerCase()}.` }),
  );
const place = (rows: [thing: string, spot: string, base: 'box' | 'table', other: string][]): Example[] =>
  rows.map(([thing, spot, base, other]) => ({
    kind: 'place',
    prompt: 'Read it. Then do it.',
    subject: `@s:Put the ${thing} ${spot} the ${base}.`,
    answer: `${thing},${spot},${base}`,
    others: [other],
    after: `The ${thing} is ${spot} the ${base}.`,
  }));

const SIGHT = ['the', 'and', 'see', 'you', 'said', 'was', 'they', 'have', 'this', 'with', 'she', 'like', 'my', 'are', 'here', 'look'];
const BOOKS: [title: string, picture: string, writer: string][] = [
  ['The Red Kite', 'kite', 'Dara Sok'],
  ['A Big Pig', 'pig', 'Ana Cruz'],
  ['My Cat Can Nap', 'cat', 'Sam Lee'],
  ['The Lost Duck', 'duck', 'Mina Chan'],
  ['Frog and Bee', 'frog', 'Ben Hill'],
  ['A Ship at Sea', 'ship', 'Lily Moss'],
  ['The Sad Lion', 'lion', 'Omar Ali'],
  ['Moon and Star', 'moon', 'Kim Dao'],
];

export const bank: Record<string, Example[]> = {
  // E1 Alphabet detectives
  names: [...'gRkTbMsAwEhYfN'].map((c, i) => {
    const list = c === c.toUpperCase() ? ALPHABET.map((x) => x.toUpperCase()) : ALPHABET;
    return tap(`Find the letter ${c.toUpperCase()}.`, '', L(c), from(list, i + 2, 3, (x) => x === c).map(L), { after: c.toUpperCase() });
  }),
  partners: [...'BGARDEQNHTMF'].map((c, i) => {
    const small = c.toLowerCase();
    const near: Record<string, string> = { b: 'dp', g: 'qp', d: 'bq', q: 'gp', n: 'mh', h: 'nb', a: 'oe', e: 'ac', r: 'nt', t: 'fl', m: 'nw', f: 'tj' };
    return tap(`Which small letter goes with big ${c}?`, L(c), L(small), [...(near[small] ?? from(ALPHABET, i, 2))].map(L), { after: `Big ${c}, small ${c}` });
  }),
  alike: ['bdpq', 'dbqp', 'pqbd', 'qpdb', 'mnwu', 'nmuh', 'unvm', 'hnbk', 'wvmu', 'tfil', 'gqpy', 'vwyu'].map((set) =>
    tap(`Find the small letter ${set[0].toUpperCase()}.`, '', L(set[0]), [...set.slice(1)].map(L), { after: set[0].toUpperCase() }),
  ),
  abc: ['b', 'a', 'd', 'f', 'h', 'k', 'm', 'p', 's', 'u'].map((start, i) => {
    const at = ALPHABET.indexOf(start);
    const four = ALPHABET.slice(at, at + 4);
    const gaps = i % 2 ? [1, 3] : [0, 2];
    const fill = gaps.map((g) => four[g]);
    return build('Put the letters in A B C order.', '', four.map((c, k) => (gaps.includes(k) ? null : c)), fill, [ALPHABET[(at + 9) % 26]], {
      after: four.join(', ').toUpperCase(),
    });
  }),
  vowels: ['atm', 'bei', 'ikr', 'soe', 'osd', 'gau', 'uhn', 'pio', 'efz', 'nea'].map((set, i) =>
    i % 2
      ? tap('Which letter is not a vowel?', '', L(set[0]), [L(set[1]), L(set[2])], { after: `${set[0].toUpperCase()} is not a vowel.` })
      : tap('Which letter is a vowel?', '', L(set[0]), [L(set[1]), L(set[2])], { after: `${set[0].toUpperCase()} is a vowel.` }),
  ),
  wordends: ['I see a cat', 'We run', 'The pig is big', 'Look at me', 'Go up', 'I like my red hat', 'We can hop', 'The sun is hot', 'She has a pet dog'].map((s) => {
    const n = words(s).length;
    const others = n === 2 ? [3, 4] : n === 5 ? [4, 3] : [n - 1, n + 1];
    return tap('How many words do you see?', '@s:' + s, `number-${n}|${NUMBERS[n]}`, others.map((x) => `number-${x}|${NUMBERS[x]}`), {
      after: `${NUMBERS[n]} words. There is a space after each word.`,
    });
  }),

  // E2 Listen closely
  rhyme: RHYMES.map((set, i) => {
    const [word, answer] = i % 2 ? [set[1], set[0]] : [set[0], set[1]];
    const others = from(RHYMES.map((s) => s[0]), i + 1, 2, (x) => set.includes(x));
    return tap(`What rhymes with ${word}?`, word, answer, others, { after: `${cap(word)}, ${answer}` });
  }),
  rhymeodd: RHYMES.slice(0, 12).map((set, i) => {
    const odd = RHYMES[(i + 5) % RHYMES.length][0];
    return tap(`${cap(set[0])}, ${odd}, ${set[1]}. Which one does not rhyme?`, '', odd, [set[0], set[1]], { after: `${cap(set[0])} and ${set[1]} rhyme.` });
  }),
  syllables: beats(
    [
      ['banana', 3, 'Ba-na-na.'],
      ['cat', 1, 'Cat.'],
      ['rabbit', 2, 'Rab-bit.'],
      ['elephant', 3, 'El-e-phant.'],
      ['pencil', 2, 'Pen-cil.'],
      ['umbrella', 3, 'Um-brel-la.'],
      ['fish', 1, 'Fish.'],
      ['penguin', 2, 'Pen-guin.'],
      ['octopus', 3, 'Oc-to-pus.'],
      ['mango', 2, 'Man-go.'],
      ['sheep', 1, 'Sheep.'],
    ],
    (word) => `Say ${word}. Clap each part.`,
    'clap',
  ),
  compound: (
    [
      ['cup', 'cake', 'star'],
      ['star', 'fish', 'pan'],
      ['sun', 'flower', 'book'],
      ['book', 'shelf', 'rain'],
      ['pan', 'cake', 'cup'],
      ['snow', 'ball', 'fish'],
      ['cat', 'fish', 'sun'],
      ['sand', 'box', 'bell'],
      ['door', 'bell', 'ball'],
    ] as const
  ).map(([a, b, x]) => build(`Make the word ${a + b}.`, '', [null, null], [a, b], [x], { after: `${cap(a)} and ${b} make ${a + b}.` })),
  first: same(STARTS, (x) => `What starts with the same sound as ${x}?`),
  last: [...same(ENDS, (x) => `What ends with the same sound as ${x}?`), ...same(Object.fromEntries(Object.entries(ENDS).map(([k, v]) => [k, [...v].reverse()])), (x) => `What ends with the same sound as ${x}?`)],

  // E3 Letters make sounds
  sounds1: letterFor(['s', 'm', 't', 'p', 'n', 'c', 'b', 'f']),
  sounds2: letterFor(['d', 'g', 'h', 'l', 'r', 'j', 'k', 'w']),
  shortai: middle(['cat', 'pig', 'map', 'pin', 'bat', 'zip', 'fan', 'bib', 'ham', 'bin'], ['a', 'i']),
  shortou: middle(['dog', 'sun', 'mop', 'bug', 'fox', 'cup', 'pot', 'rug', 'log', 'nut'], ['o', 'u']),
  shorte: middle(['hen', 'cat', 'net', 'bed', 'pin', 'pen', 'web', 'map', 'jet'], ['e', 'a', 'i']),
  middle: CVC.filter((_, i) => i % 3 === 0).map((word, i) => {
    const mates = SHORT[word[1]].filter((x) => x !== word && x.slice(1) !== word.slice(1));
    const vowels = Object.keys(SHORT).filter((v) => v !== word[1]);
    const others = [vowels[i % 4], vowels[(i + 1) % 4]].map((v) => SHORT[v][i % SHORT[v].length]);
    const answer = mates[i % mates.length];
    return tap(`What has the same middle sound as ${word}?`, word, answer, others, { after: `${cap(word)}, ${answer}` });
  }),

  // E4 Build a word
  blend: ['bag', 'sun', 'pig', 'net', 'dog', 'map', 'cup', 'bin', 'hen', 'box'].map((word) =>
    tap('Push the sounds together. What is the word?', w(word), word, alike(word, 2), { after: cap(word) }),
  ),
  segment: beats(
    [
      ['bag', 3, 'Bag.'],
      ['bee', 2, 'Bee.'],
      ['frog', 4, 'Frog.'],
      ['duck', 3, 'Duck.'],
      ['key', 2, 'Key.'],
      ['nest', 4, 'Nest.'],
      ['fish', 3, 'Fish.'],
      ['shoe', 2, 'Shoe.'],
      ['drum', 4, 'Drum.'],
      ['sock', 3, 'Sock.'],
    ],
    (word) => `Say ${word} slowly. Tap once for each sound.`,
    'sound',
  ),
  spell: ['bag', 'pen', 'top', 'sun', 'pig', 'hat', 'bed', 'mop', 'bus', 'pin', 'van'].map((word) => {
    const extra = [...'tsmdnghp'].find((c) => !word.includes(c))!;
    return build(`Build the word ${word}.`, word, [null, null, null], [...word], [extra], { after: cap(word) });
  }),
  changefirst: (
    [
      ['cat', 'hat', 'mr'],
      ['pan', 'fan', 'ts'],
      ['hen', 'pen', 'db'],
      ['bug', 'rug', 'mt'],
      ['log', 'dog', 'fj'],
      ['mop', 'top', 'hc'],
      ['pin', 'bin', 'fw'],
      ['net', 'jet', 'wp'],
      ['cap', 'map', 'tn'],
      ['hat', 'bat', 'rs'],
      ['can', 'van', 'mt'],
    ] as const
  ).map(([a, b, x]) => build(`Change ${a} to ${b}. Which letter goes first?`, a, gap(b, 0), [b[0]], [...x], { becomes: b, after: `${cap(a)}, ${b}` })),
  changeother: (
    [
      ['bag', 'bat', 2, 'dn'],
      ['bug', 'bus', 2, 'tn'],
      ['cap', 'cup', 1, 'io'],
      ['cat', 'can', 2, 'pb'],
      ['net', 'nut', 1, 'oa'],
      ['hat', 'ham', 2, 'ds'],
      ['pin', 'pen', 1, 'au'],
      ['bag', 'bug', 1, 'ie'],
      ['cap', 'cat', 2, 'nb'],
      ['pan', 'pin', 1, 'eu'],
    ] as const
  ).map(([a, b, at, x]) =>
    build(`Change ${a} to ${b}. Which letter goes ${at === 2 ? 'last' : 'in the middle'}?`, a, gap(b, at), [b[at]], [...x], { becomes: b, after: `${cap(a)}, ${b}` }),
  ),
  readnew: read(['bat', 'web', 'zip', 'fox', 'rug', 'ham', 'jet', 'bib', 'hut', 'mop']),

  // E5 Read short words
  reada: read(SHORT.a),
  reade: read(SHORT.e),
  readi: [...read(SHORT.i), tap('Which word says pig?', 'pig', w('pig'), [w('pin'), w('big')], { after: 'Pig' }), tap('Which word says zip?', 'zip', w('zip'), [w('sip'), w('zap')], { after: 'Zip' })],
  reado: read(SHORT.o),
  readu: read(SHORT.u),
  finish: missing(
    [
      ['The cat is on the bed.', 'cat', 'cat', 'cap', 'can'],
      ['I see a pig.', 'pig.', 'pig', 'pin.', 'big.'],
      ['The sun is hot.', 'sun', 'sun', 'bus', 'nut'],
      ['We go on the bus.', 'bus.', 'bus', 'bug.', 'sun.'],
      ['My dog can run.', 'dog', 'dog', 'log', 'dot'],
      ['The hen has an egg.', 'hen', 'hen', 'pen', 'ten'],
      ['I had a red hat.', 'hat.', 'hat', 'ham.', 'hot.'],
      ['The fox is in a box.', 'fox', 'fox', 'fog', 'six'],
      ['A bug is on the rug.', 'bug', 'bug', 'bag', 'bus'],
    ],
    'Read it. Which word is missing?',
  ),

  // E6 Two letters, one sound
  sh: [
    ...pair([['ship', 0, 'sh'], ['fish', 2, 'sh'], ['shell', 0, 'sh'], ['brush', 3, 'sh']], ['sh', 'ch', 'th']),
    ...hear('S H', ['shoe', 'ship', 'sheep', 'fish'], ['sock', 'sun', 'cheese', 'bath', 'soap', 'chick']),
  ],
  ch: [
    ...pair([['chick', 0, 'ch'], ['bench', 3, 'ch'], ['cheese', 0, 'ch'], ['chair', 0, 'ch']], ['sh', 'ch', 'th']),
    ...hear('C H', ['cheese', 'chair', 'chick', 'bench'], ['shoe', 'car', 'cat', 'ship', 'tooth', 'cake']),
  ],
  th: [
    ...pair([['bath', 2, 'th'], ['three', 0, 'th'], ['tooth', 3, 'th'], ['thumb', 0, 'th']], ['sh', 'ch', 'th']),
    ...hear('T H', ['thumb', 'three', 'bath', 'tooth'], ['tent', 'table', 'fish', 'top', 'fan', 'chair']),
  ],
  double: pair(
    [['duck', 2, 'ck'], ['bell', 2, 'll'], ['dress', 3, 'ss'], ['sock', 2, 'ck'], ['doll', 2, 'll'], ['glass', 3, 'ss'], ['rock', 2, 'ck'], ['shell', 3, 'll'], ['lock', 2, 'ck'], ['ball', 2, 'll']],
    ['ck', 'll', 'ss'],
  ),
  startblend: (
    [['frog', 'fr', 'st', 'pl'], ['star', 'st', 'cr', 'fl'], ['flag', 'fl', 'dr', 'sp'], ['drum', 'dr', 'cl', 'fr'], ['crab', 'cr', 'sn', 'st'], ['spoon', 'sp', 'fl', 'tr'], ['tree', 'tr', 'sn', 'cl'], ['snake', 'sn', 'cr', 'pl'], ['clock', 'cl', 'sp', 'dr'], ['plate', 'pl', 'tr', 'st']] as const
  ).map(([word, two, ...x]) => build(`Finish the word ${word}. Listen to the start.`, word, gap(word, 0, 2), [two], [...x], { after: cap(word) })),
  endblend: (
    [['nest', 'st', 'mp', 'nd'], ['lamp', 'mp', 'st', 'ft'], ['tent', 'nt', 'lk', 'mp'], ['hand', 'nd', 'st', 'lk'], ['gift', 'ft', 'nt', 'mp'], ['milk', 'lk', 'nd', 'st'], ['ant', 'nt', 'ft', 'lk'], ['plant', 'nt', 'st', 'mp'], ['sand', 'nd', 'mp', 'ft']] as const
  ).map(([word, two, ...x]) => build(`Finish the word ${word}. Listen to the end.`, word, gap(word, word.length - 2, 2), [two], [...x], { after: cap(word) })),
  longshort: (
    [
      ['A', 1, 'cake', 'cat', 'map'],
      ['A', 0, 'hat', 'snake', 'gate'],
      ['E', 1, 'bee', 'hen', 'net'],
      ['O', 1, 'bone', 'dog', 'fox'],
      ['E', 0, 'bed', 'tree', 'sheep'],
      ['I', 1, 'kite', 'pig', 'pin'],
      ['O', 0, 'box', 'goat', 'rope'],
      ['A', 1, 'plate', 'bag', 'fan'],
      ['I', 0, 'zip', 'ice', 'kite'],
      ['O', 1, 'phone', 'mop', 'log'],
    ] as const
  ).map(([v, long, yes, ...no]) =>
    tap(`Which one has a ${long ? 'long' : 'short'} ${v}?`, '', yes, [...no], {
      after: long ? `${cap(yes)}. Long ${v} says its name.` : `${cap(yes)} has a short ${v}.`,
    }),
  ),

  // E7 Useful little words
  sight: SIGHT.slice(0, 14).map((word, i) =>
    tap(`Find the word ${word}.`, '', w(word), [...SIGHT].filter((x) => x !== word).sort((a, b) => Math.abs(a.length - word.length) - Math.abs(b.length - word.length)).slice(i % 3, (i % 3) + 2).map(w), { after: cap(word) }),
  ),
  insentence: (
    [
      ['I see the cat.', 'the'],
      ['The dog can run.', 'can'],
      ['We go up the hill.', 'we'],
      ['She has my hat.', 'she'],
      ['You and I can hop.', 'and'],
      ['Look at the big bus.', 'look'],
      ['They like the red kite.', 'like'],
      ['He said yes.', 'said'],
      ['This is my bed.', 'this'],
    ] as const
  ).map(([s, word]) => {
    const all = words(s);
    const hit = all.find((x) => x.toLowerCase().replace('.', '') === word)!;
    return tap(`Tap the word ${word}.`, '', w(hit), all.filter((x) => x !== hit).map(w), { row: all.map(w), after: cap(word) });
  }),
  buildsight: ['the', 'and', 'see', 'you', 'was', 'said', 'my', 'she', 'like', 'they'].map((word) => {
    const extra = [...'omrkt'].find((c) => !word.includes(c))!;
    return build(`Build the word ${word}.`, '', [...word].map(() => null), [...word], [extra], { after: cap(word) });
  }),
  finishsight: missing(
    [
      ['I see a frog.', 'see', 'frog', 'the', 'and'],
      ['The bee is on my hat.', 'is', 'bee', 'my', 'you'],
      ['Look at the moon.', 'Look', 'moon', 'And', 'Is'],
      ['A fish can swim.', 'can', 'fish', 'the', 'my'],
      ['We like the cake.', 'like', 'cake', 'she', 'is'],
      ['The cat and the dog nap.', 'and', 'cat', 'you', 'said'],
      ['I go to bed.', 'to', 'bed', 'the', 'see'],
      ['You are my pal.', 'are', 'happy', 'the', 'and'],
      ['This is a big ship.', 'is', 'ship', 'my', 'we'],
    ],
    'Read it. Which word is missing?',
  ),
  question: yesNo(
    'Read it. Yes or no?',
    [
      ['Can a fish swim?', true, 'Yes, a fish can swim.'],
      ['Is a bus an ant?', false, 'No, a bus is not an ant.'],
      ['Is the sun hot?', true, 'Yes, the sun is hot.'],
      ['Can a cat fly?', false, 'No, a cat cannot fly.'],
      ['Can a frog hop?', true, 'Yes, a frog can hop.'],
      ['Is ice hot?', false, 'No, ice is cold.'],
      ['Is an ant big?', false, 'No, an ant is small.'],
      ['Can you sit on a bench?', true, 'Yes, you can sit on a bench.'],
      ['Can a hen lay an egg?', true, 'Yes, a hen can lay an egg.'],
    ],
    (s) => '@s:' + s,
  ),
  doit: place([
    ['cup', 'on', 'box', 'hat'],
    ['cat', 'in', 'box', 'dog'],
    ['ball', 'under', 'table', 'egg'],
    ['hat', 'on', 'table', 'cup'],
    ['bug', 'by', 'box', 'nut'],
    ['egg', 'in', 'box', 'ball'],
    ['dog', 'under', 'table', 'cat'],
    ['pot', 'on', 'table', 'pan'],
    ['bag', 'by', 'table', 'hat'],
    ['frog', 'on', 'box', 'hen'],
  ]),

  // E8 What words mean
  belong: groupOf([
    ['banana', 'food', 'animals'],
    ['frog', 'animals', 'food'],
    ['dress', 'clothes', 'ride'],
    ['boat', 'ride', 'clothes'],
    ['cheese', 'food', 'clothes'],
    ['sheep', 'animals', 'ride'],
    ['cap', 'clothes', 'food'],
    ['jet', 'ride', 'animals'],
    ['bread', 'food', 'ride'],
    ['shoe', 'clothes', 'animals'],
  ]),
  actions: ['jump', 'sleep', 'swim', 'eat', 'read', 'kick', 'clap'].map((a, i, all) =>
    tap(`Which picture shows ${a}?`, '', a, from(all, i + 1, 2, (x) => x === a), { after: cap(a) }),
  ),
  describe: (
    [
      ['round', 'ball', 'book', 'door'],
      ['soft', 'cloth', 'rock', 'key'],
      ['cold', 'ice', 'fire', 'soup'],
      ['tall', 'tree-big|Tree', 'ant', 'nut'],
      ['sharp', 'pin', 'ball', 'sock'],
      ['wet', 'rain', 'sun', 'chair'],
      ['heavy', 'elephant', 'leaf', 'balloon'],
      ['sweet', 'cake', 'soap', 'log'],
      ['loud', 'drum', 'book', 'flower'],
      ['long', 'snake', 'egg', 'bug'],
    ] as const
  ).map(([word, yes, ...no]) => tap(`Which one is ${word}?`, '', yes, [...no])),
  opposites: (
    [
      ['hot', 'soup|Hot', 'ice-cream|Cold', 'cake|Sweet', 'drum|Loud'],
      ['big', 'elephant|Big', 'ant|Small', 'fire|Hot', 'rain|Wet'],
      ['happy', 'happy', 'sad', 'sleepy', 'angry'],
      ['day', 'sun|Day', 'moon|Night', 'cloud', 'rain'],
      ['open', 'book-page|Open', 'book-front|Shut', 'ball|Round', 'pin|Sharp'],
      ['long', 'pencil-big|Long', 'pencil-small|Short', 'cloth|Soft', 'ice|Cold'],
      ['heavy', 'rock|Heavy', 'balloon|Light', 'fire|Hot', 'cheese'],
      ['cold', 'ice|Cold', 'fire|Hot', 'moon|Night', 'ant|Small'],
      ['small', 'ant|Small', 'elephant|Big', 'sad', 'ball|Round'],
    ] as const
  ).map(([word, subject, answer, ...no]) =>
    tap(`What is the opposite of ${word}?`, subject, answer, [...no], { after: `${cap(word)}, ${(answer.split('|')[1] ?? answer).toLowerCase()}` }),
  ),
  plural: (
    [['cat', 3], ['dog', 1], ['hat', 2], ['bug', 4], ['cup', 1], ['egg', 3], ['pen', 1], ['star', 4], ['frog', 1], ['nut', 3]] as const
  ).map(([word, n]) =>
    tap('Which word matches the picture?', `@many:${word},${n}`, w(n > 1 ? word + 's' : word), [w(n > 1 ? word : word + 's')], {
      after: n > 1 ? `${cap(word)}s. S means more than one.` : `One ${word}.`,
    }),
  ),
  newword: story([
    ['Kitten is drowsy. Kitten wants to go to bed.', 'What does drowsy mean?', 'sleepy', 'angry', 'happy'],
    ['The mouse is tiny. It is as small as a nut.', 'What does tiny mean?', 'ant|Small', 'elephant|Big', 'fire|Hot'],
    ['Lion is furious. Someone took his lunch.', 'What does furious mean?', 'angry', 'sleepy', 'happy'],
    ['The soup is boiling. Steam comes from the bowl.', 'What does boiling mean?', 'fire|Hot', 'ice|Cold', 'cloth|Soft'],
    ['The path is icy. Our toes are freezing.', 'What does freezing mean?', 'ice|Cold', 'sun|Hot', 'cake|Sweet'],
    ['Duck got a gift. Duck is delighted.', 'What does delighted mean?', 'happy', 'sad', 'angry'],
    ['Rabbit got soaked in the rain.', 'What does soaked mean?', 'water|Wet', 'sand|Dry', 'moon|Night'],
    ['The elephant is enormous. It cannot fit in the van.', 'What does enormous mean?', 'elephant|Big', 'ant|Small', 'ball|Round'],
  ]),

  // E9 Make a sentence
  naming: (
    [['dog', 'run', 'big'], ['hat', 'sit', 'red'], ['tree', 'go', 'hot'], ['bus', 'eat', 'wet'], ['egg', 'jump', 'soft'], ['frog', 'nap', 'sad'], ['cup', 'dig', 'tall'], ['ship', 'hop', 'cold'], ['bed', 'swim', 'long']] as const
  ).map(([yes, ...no]) => tap('Which word names a thing?', '', w(yes), no.map(w), { after: `${cap(yes)} is a naming word.` })),
  verbs: (
    [['run', 'dog', 'red'], ['jump', 'hat', 'big'], ['eat', 'cake', 'sweet'], ['swim', 'fish', 'wet'], ['sit', 'bench', 'soft'], ['read', 'book', 'long'], ['dig', 'sand', 'deep'], ['kick', 'ball', 'round'], ['sing', 'bird', 'loud']] as const
  ).map(([yes, ...no]) => tap('Which word is something you can do?', '', w(yes), no.map(w), { after: `${cap(yes)} is an action word.` })),
  order: ['The cat can run.', 'I see a pig.', 'We go to bed.', 'The sun is hot.', 'My dog can dig.', 'A bee sat here.', 'I like red jam.', 'Look at the moon.', 'The frog is wet.'].map((s) =>
    build(`Put the words in order. ${s}`, '', words(s).map(() => null), words(s), [], { after: s }),
  ),
  capital: (
    [['The cat ran.', 'the cat ran.'], ['We like cake.', 'we like cake.'], ['Can you hop?', 'can you hop?'], ['My hat is red.', 'my hat is red.'], ['A bug bit me.', 'a bug bit me.'], ['She has a pen.', 'she has a pen.'], ['Go to bed.', 'go to bed.'], ['It is hot.', 'it is hot.']] as const
  ).map(([yes, no]) => tap('Which sentence starts the right way?', '', '@s:' + yes, ['@s:' + no], { after: 'A sentence starts with a big letter.' })),
  marks: (
    ['Where is the cat?', 'The cat is here.', 'Can you swim?', 'I can swim.', 'Is it hot?', 'We go up.', 'Who has my hat?', 'She has a dog.', 'Do you like jam?', 'I like the red kite.'] as const
  ).map((s) => {
    const mark = s.slice(-1);
    return build('Which mark goes at the end?', '', [...words(s.slice(0, -1)), null], [mark], [mark === '?' ? '.' : '?'], {
      story: s,
      after: mark === '?' ? 'It asks. Use a question mark.' : 'It tells. Use a full stop.',
    });
  }),
  match: (
    [
      ['cup', 'on', 'box', 'in', 'by'],
      ['cat', 'in', 'box', 'on', 'by'],
      ['dog', 'under', 'table', 'on', 'by'],
      ['hat', 'on', 'table', 'under', 'by'],
      ['egg', 'by', 'box', 'in', 'on'],
      ['ball', 'under', 'table', 'by', 'on'],
      ['frog', 'on', 'box', 'by', 'in'],
      ['pot', 'by', 'table', 'on', 'under'],
      ['bag', 'in', 'box', 'on', 'by'],
    ] as const
  ).map(([thing, spot, base, ...no]) =>
    tap('Read it. Which picture is it?', `@s:The ${thing} is ${spot} the ${base}.`, `@p:${thing},${spot},${base}`, no.map((x) => `@p:${thing},${x},${base}`), {
      after: `The ${thing} is ${spot} the ${base}.`,
    }),
  ),

  // E10 First stories
  cover: BOOKS.concat(BOOKS.slice(0, 1)).slice(0, 9).map(([title, picture, writer], i) => {
    const parts = [`@b:title,${title}`, `@b:picture,${picture}`, `@b:writer,${writer}`];
    const at = [0, 2, 1][i % 3];
    return tap(['Tap the title of the book.', 'Tap the picture on the cover.', 'Tap the name of the writer.'][at], '', parts[at], parts.filter((_, k) => k !== at), {
      row: parts,
      after: ['The title is the name of the book.', 'The picture shows what is in the book.', 'The writer made the story.'][at],
    });
  }),
  whowhere: story([
    ['Frog sat by the lake. Frog ate a bug.', 'Where was Frog?', 'lake', 'bed', 'city'],
    ['Duck lost a sock. Duck looked and looked.', 'Who is the story about?', 'duck', 'cat', 'lion'],
    ['Pig went to the farm. Pig dug in the mud.', 'Where did Pig go?', 'farm', 'sea', 'school'],
    ['Lion can not sleep. Bee sings a song for Lion.', 'Who helps Lion?', 'bee', 'pig', 'hen'],
    ['Fox read a book at school.', 'Where was Fox?', 'school', 'sea', 'forest'],
    ['Goat and Hen made a cake. They ate it all.', 'Who made the cake with Goat?', 'hen', 'frog', 'dog'],
    ['Rabbit hid in the forest. Nobody could see Rabbit.', 'Where did Rabbit hide?', 'forest', 'bus', 'lake'],
    ['Cat got on a ship and went to sea.', 'Where did Cat go?', 'sea', 'farm', 'school'],
    ['Penguin gave a gift to Bird.', 'Who got the gift?', 'bird', 'penguin', 'fox'],
  ]),
  next: (
    [
      ['The chick is born.', 'egg', 'egg-cracked|Cracked egg', 'chick'],
      ['Someone ate the apple.', 'apple', 'apple-bitten|Bitten apple', 'apple-core|Apple core'],
      ['The flower grew.', 'flower-small|Small flower', 'flower-middle|Bigger flower', 'flower-big|Tall flower'],
      ['The tree grew.', 'tree-small|Small tree', 'tree-middle|Bigger tree', 'tree-big|Tall tree'],
      ['The chick grew up.', 'egg-cracked|Cracked egg', 'chick', 'hen'],
      ['A seed grew in the soil.', 'soil', 'seedling|Little plant', 'flower'],
      ['We made a tower.', 'stack-1|One block', 'stack-3|Three blocks', 'stack-5|Five blocks'],
      ['The rain came.', 'cloud', 'rain', 'umbrella'],
    ] as const
  ).map(([after, ...three]) => build('Put the story in order. What comes first?', '', [null, null, null], [...three], [], { after })),
  problem: story([
    ['It is raining. Dog is getting wet.', 'What will help Dog?', 'umbrella', 'spoon', 'drum'],
    ['The door is locked. Cat wants to go in.', 'What will help Cat?', 'key', 'egg', 'hat'],
    ['It is dark. Pig can not see.', 'What will help Pig?', 'lamp-on|Lamp', 'sock', 'cake'],
    ['Frog spilled milk on the table.', 'What will help Frog?', 'cloth', 'kite', 'star'],
    ['The kite is stuck up in the tree.', 'What will help us get it?', 'ladder', 'soup', 'pen'],
    ['Hen is very hungry.', 'What will help Hen?', 'bread', 'rock', 'clock'],
    ['Goat is thirsty.', 'What will help Goat?', 'water', 'shoe', 'book'],
    ['Lion is cold in bed.', 'What will help Lion get warm?', 'cloth|Blanket', 'ice', 'fan'],
    ['Rabbit has muddy hands.', 'What will help Rabbit?', 'soap', 'map', 'nut'],
  ]),
  feel: story([
    ['Dog lost his best ball.', 'How does Dog feel?', 'sad', 'happy', 'sleepy'],
    ['It is Cat’s birthday. Everyone sings.', 'How does Cat feel?', 'happy', 'angry', 'sad'],
    ['Duck hears a loud bang in the dark.', 'How does Duck feel?', 'scared', 'sleepy', 'happy'],
    ['Pig played all day. Now it is night.', 'How does Pig feel?', 'sleepy', 'angry', 'scared'],
    ['Fox broke Hen’s toy on purpose.', 'How does Hen feel?', 'angry', 'happy', 'sleepy'],
    ['Goat’s friend moved far away.', 'How does Goat feel?', 'sad', 'happy', 'angry'],
    ['Frog jumped the farthest. Frog won!', 'How does Frog feel?', 'happy', 'sad', 'scared'],
    ['A big spider sat next to Rabbit.', 'How does Rabbit feel?', 'scared', 'sleepy', 'happy'],
  ]),
  real: yesNo('Could this happen in real life?', [
    ['flying-elephant|Flying elephant', false, 'No. That is make-believe.'],
    ['fish', true, 'Yes. That is real.'],
    ['car-with-legs|Car with legs', false, 'No. That is make-believe.'],
    ['farm', true, 'Yes. That is real.'],
    ['singing-apple|Singing apple', false, 'No. That is make-believe.'],
    ['fish-on-a-bike|Fish on a bike', false, 'No. That is make-believe.'],
    ['bus', true, 'Yes. That is real.'],
    ['penguin', true, 'Yes. That is real.'],
  ]),
  about: story([
    ['Bees fly to flowers. Bees make honey. Bees live in a hive.', 'What is it mostly about?', 'bee', 'cake', 'boat'],
    ['A bus takes us to school. A bus has big wheels.', 'What is it mostly about?', 'bus', 'dog', 'hat'],
    ['The moon comes out at night. It looks round. Then it looks thin.', 'What is it mostly about?', 'moon', 'tree', 'fish'],
    ['Rain falls from clouds. Rain helps plants grow.', 'What is it mostly about?', 'rain', 'chair', 'lion'],
    ['Penguins can swim. Penguins can not fly. They like the cold.', 'What is it mostly about?', 'penguin', 'bird', 'sun'],
    ['A frog starts as a tadpole. Then it grows legs.', 'What is it mostly about?', 'frog', 'cat', 'leaf'],
    ['We brush our teeth each day. Clean teeth are strong.', 'What is it mostly about?', 'tooth', 'shoe', 'bed'],
    ['A tree has roots. It has leaves. Birds nest in it.', 'What is it mostly about?', 'tree', 'van', 'sock'],
  ]),
};
