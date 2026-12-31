import { type Bank, classify, list, mark, order, pairs, pick, spell } from './cards';

const animals = pairs(
  'cat/cats bird/birds mouse/mice child/children duck/ducks fox/foxes goose/geese dog/dogs rabbit/rabbits frog/frogs sheep/sheep horse/horses',
);
const verbs = pairs(
  'run/runs sing/sings hide/hides play/plays swim/swims jump/jumps eat/eats walk/walks hop/hops rest/rests sleep/sleeps drink/drinks',
);
const past = pairs(
  'laugh/laughed play/played walk/walked wait/waited jump/jumped cook/cooked paint/painted look/looked help/helped wash/washed turn/turned ask/asked',
);
const irregular = pairs(
  'go/went eat/ate see/saw run/ran sit/sat come/came give/gave take/took sing/sang make/made write/wrote swim/swam',
);
const pronouns = [
  'my sister/she',
  'my brother/he',
  'my aunt/she',
  'Dara and Kim/they',
  'the book/it',
  'the boys/they',
  'Dad/he',
  'the ball/it',
  'Mom/she',
  'the girls/they',
  'the shoes/they',
  'the cup/it',
];
const adjectives = list('small red quiet happy young quick hungry sleepy soft green white tall');
const adverbs = [
  'run quickly',
  'sing sweetly',
  'hide quietly',
  'play happily',
  'swim slowly',
  'jump safely',
  'eat slowly',
  'walk carefully',
  'hop lightly',
  'rest peacefully',
  'sleep soundly',
  'drink slowly',
];
const places = [
  'under the bench',
  'on the roof',
  'next to the door',
  'behind the box',
  'in the pond',
  'near the tree',
  'by the river',
  'inside the house',
  'beside the path',
  'under the leaf',
  'in the field',
  'near the barn',
];
const names = list('Sok Lina Dara Ava Sam Nita Mia Ben Lily Kai Ana Tin');
const proper = list('Monday Cambodia Lina Tuesday Dara Friday Sunday Sok Thailand Saturday Japan April');
const foods = list('rice beans pears bread soup eggs carrots grapes noodles oranges peas apples');
const endMarks = [
  ['Where is the bus', '?'],
  ['We went home', '.'],
  ['What a surprise', '!'],
  ['Is it cold', '?'],
  ['My book is red', '.'],
  ['What a giant wave', '!'],
  ['Can you hop', '?'],
  ['I have two dogs', '.'],
  ['What a wonderful day', '!'],
  ['Who is at the door', '?'],
  ['They walked to class', '.'],
  ['What a big cat', '!'],
];
export const grammar: Bank = {
  'e12-01': classify(
    'girl/Lina city/Paris country/Cambodia month/July boy/Tom day/Monday river/Mekong',
    'Common',
    'Proper',
  ),
  'e12-02': animals.map(([one, many]) => spell(`One ${one} → two ___`, many)),
  'e12-03': pronouns.map((row) => {
    const [name, key] = row.split('/');
    return pick(`I saw ${name}. Then ___ moved.`, key, ...['he', 'she', 'it', 'they'].filter((x) => x !== key));
  }),
  'e12-04': animals.map(([one, many], i) =>
    pick(`${i % 2 ? 'One' : 'Two'} ${i % 2 ? one : many} ___ .`, verbs[i][i % 2], verbs[i][1 - (i % 2)]),
  ),
  'e12-05': animals.map(([one], i) => order(`The ${one} …`, 'The ' + one, verbs[i][1], places[i] + '.')),
  'e12-06': animals.map(([one], i) => {
    const a = `The ${one} ${verbs[i][1]}`,
      b = `${names[i]} smiles.`;
    return spell(a + ' ' + b, a + '. ' + b);
  }),
  'e13-01': animals.map(([one], i) =>
    mark(
      'Find the verb.',
      i % 2
        ? ['The', one, verbs[i][1], 'outside']
        : ['The', adjectives[i], one, i % 3 === 0 ? 'is' : verbs[i][1], i % 3 === 0 ? 'here' : 'outside'],
      i % 2 ? 2 : 3,
    ),
  ),
  'e13-02': animals.map(([one], i) => pick(`One ${one} ___ every day.`, verbs[i][1], verbs[i][0])),
  'e13-03': animals.map(([, many], i) => pick(`Two ${many} ___ every day.`, verbs[i][0], verbs[i][1])),
  'e13-04': past.map(([base, end], i) => spell(`${base} → Yesterday ${names[i]} ___.`, end)),
  'e13-05': irregular.map(([base, end]) => spell(`Today I ${base}. Yesterday I ___.`, end)),
  'e13-06': past.map(([base, end], i) =>
    pick(`Yesterday ${names[i]} smiled. Then we ___.`, end, base, base + 's'),
  ),
  'e14-01': pairs(
    'ant/an egg/an shoe/a owl/an pear/a apple/an ball/a umbrella/an igloo/an university/a hour/an boat/a',
  ).map(([w, a]) => pick('___ ' + w, a, a === 'a' ? 'an' : 'a')),
  'e14-02': animals.map(([one], i) =>
    mark(
      'Find the describing word.',
      i % 2 ? ['The', one, 'is', adjectives[i] + '.'] : ['The', adjectives[i], one, verbs[i][1] + '.'],
      i % 2 ? 3 : 1,
    ),
  ),
  'e14-03': adverbs.map((row, i) => {
    const [v, adv] = row.split(' ');
    return pick(`They ${v} ___.`, adv, adjectives[i], 'table');
  }),
  'e14-04': animals.map(([one], i) => order(places[i], 'The ' + one, 'is', places[i] + '.')),
  'e14-05': [
    "can't/cannot",
    "I'm/I am",
    "isn't/is not",
    "aren't/are not",
    "we're/we are",
    "they'll/they will",
    "she'll/she will",
    "don't/do not",
    "won't/will not",
    "wasn't/was not",
    "you'll/you will",
    "we've/we have",
  ].map((s) => {
    const [short, long] = s.split('/');
    return spell(short, long);
  }),
  'e14-06': animals.map(([one], i) =>
    order(`The ${one} ${verbs[i][1]}. The ${one} looks up.`, `The ${one}`, verbs[i][1], 'and', 'looks up.'),
  ),
  'e15-01': proper.map((w) => spell(`I wrote ${w.toLowerCase()} on my card.`, w)),
  'e15-02': endMarks.map(([s, end]) => pick(s + ' ___', end, ...['.', '?', '!'].filter((x) => x !== end))),
  'e15-03': foods.map((a, i) => {
    const b = foods[(i + 1) % 12],
      c = foods[(i + 2) % 12];
    return pick(
      `We bought ${a} ${b} and ${c}.`,
      `${a}, ${b} and ${c}`,
      `${a} ${b}, and ${c}`,
      `${a} ${b} and, ${c}`,
    );
  }),
  'e15-04': names.map((n) => spell(`The bag belongs to ${n}.\n___ bag`, n + "'s")),
  'e15-05': list(
    'cat/coat/cup dog/dig/dad map/mop/mix rug/rat/red log/lip/lap bee/bat/bus sock/sun/sit toy/tap/tin fox/fin/fan pan/pet/pin hat/hot/hug van/vet/vote',
  ).map((s) => order('', ...s.split('/').sort())),
  'e15-06': pairs(
    'Mon./Monday Tue./Tuesday Wed./Wednesday Thu./Thursday Fri./Friday Sat./Saturday Sun./Sunday Jan./January Feb./February Apr./April Aug./August Oct./October',
  ).map(([short, long]) => spell(short, long)),
};
