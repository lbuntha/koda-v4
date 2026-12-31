import { type Bank, mark, order, pick } from './cards';

const creatures = [
  ['duck', 'bill', 'pick up food', 'feet'],
  ['bird', 'wing', 'fly', 'eye'],
  ['cat', 'whiskers', 'feel nearby objects', 'paw'],
  ['dog', 'nose', 'smell', 'tail'],
  ['bee', 'wings', 'fly', 'legs'],
  ['fish', 'tail', 'push forward', 'mouth'],
  ['frog', 'legs', 'jump', 'eye'],
  ['rabbit', 'ears', 'hear', 'nose'],
  ['turtle', 'shell', 'protect its body', 'foot'],
  ['snail', 'shell', 'hide inside', 'head'],
  ['butterfly', 'wings', 'fly', 'head'],
  ['kitten', 'ears', 'hear', 'tail'],
];
const definitions = [
  ['habitat', 'a place where an animal lives', 'a sound'],
  ['sprout', 'begin to grow', 'start to sleep'],
  ['nocturnal', 'active at night', 'active only at noon'],
  ['tiny', 'very small', 'very heavy'],
  ['coast', 'land by the sea', 'a deep lake'],
  ['flock', 'a group of birds', 'a single bird'],
  ['nest', 'a home for eggs', 'a kind of tree'],
  ['cub', 'a young bear', 'an old bear'],
  ['pond', 'a small body of water', 'a tall hill'],
  ['hatch', 'come out of an egg', 'build a nest'],
];
const context = [
  ['A bat flew out of the cave.', 'animal', 'stick'],
  ['My bat hit the ball.', 'stick', 'animal'],
  ['The bark was rough on the tree.', 'outer layer', 'dog sound'],
  ['I heard the puppy bark.', 'dog sound', 'tree covering'],
  ['We sat on the river bank.', 'land', 'money office'],
  ['I put money in the bank.', 'money office', 'river edge'],
  ['She can wave her hand.', 'move', 'water'],
  ['A wave hit the boat.', 'water', 'greeting'],
  ['I can park the car.', 'leave a car', 'play area'],
  ['We ran in the park.', 'play area', 'leave a car'],
];
const intensity = [
  ['cool', 'cold', 'freezing'],
  ['warm', 'hot', 'boiling'],
  ['small', 'tiny', 'microscopic'],
  ['big', 'huge', 'gigantic'],
  ['walk', 'jog', 'sprint'],
  ['whisper', 'talk', 'shout'],
  ['drip', 'trickle', 'gush'],
  ['smile', 'laugh', 'roar with laughter'],
  ['like', 'love', 'adore'],
  ['tired', 'very tired', 'exhausted'],
];
const pairsInContext = [
  ['Please sit ___ beside me.', 'here', 'hear'],
  ['I can ___ the bell.', 'hear', 'here'],
  ['The ___ is bright today.', 'sun', 'son'],
  ['We ate a ripe ___.', 'pear', 'pair'],
  ['Tie your ___ shoe.', 'right', 'write'],
  ['Please ___ your name.', 'write', 'right'],
  ['The ___ has big waves.', 'sea', 'see'],
  ['I can ___ a bird.', 'see', 'sea'],
  ['I ate ___ whole apples.', 'two', 'too'],
  ['My team ___ the game.', 'won', 'one'],
  ['The bird ___ away.', 'flew', 'flu'],
  ['I tied a ___ in the rope.', 'knot', 'not'],
];
const synonyms = [
  ['quick', 'fast', 'slow', 'a ___ runner'],
  ['tiny', 'small', 'huge', 'the ___ ant'],
  ['glad', 'happy', 'sad', 'a ___ child'],
  ['quiet', 'silent', 'noisy', 'a ___ room'],
  ['large', 'big', 'little', 'a ___ boat'],
  ['chilly', 'cold', 'hot', 'a ___ day'],
  ['easy', 'simple', 'hard', 'the ___ task'],
  ['pretty', 'lovely', 'ugly', 'a ___ flower'],
  ['neat', 'tidy', 'messy', 'a ___ desk'],
  ['smart', 'clever', 'foolish', 'a ___ plan'],
  ['kind', 'caring', 'cruel', 'a ___ friend'],
  ['little', 'small', 'big', 'a ___ cup'],
];
const groups = [
  'cat dog goat cup',
  'car bus van pear',
  'apple pear mango desk',
  'red blue green cow',
  'hat shirt sock hill',
  'pen pencil crayon fox',
  'rain snow hail coat',
  'oak pine palm cat',
  'rice bread soup chair',
  'eye ear nose bike',
].map((s) => s.split(' '));
export const information: Bank = {
  'e10-01': creatures.map(([animal], i) =>
    pick(
      `${animal} guide\n` + ['Where does it live?', 'What does it eat?', 'How does it move?'][i % 3],
      ['Home', 'Food', 'Movement'][i % 3],
      ...['Home', 'Food', 'Movement'].filter((_, j) => j !== i % 3),
    ),
  ),
  'e10-02': creatures.map(([image, part, use, wrong]) => ({
    ...pick(`A ${image} uses this part to ${use}.`, part, wrong),
    image,
  })),
  'e10-03': creatures.map(([image, part, use, other], i) => {
    const labels = i % 2 ? [part, other] : [other, part];
    const label = labels[0] === part ? 'A' : 'B';
    return {
      ...mark(
        `Which branch helps the ${image} ${use}? Pick its letter and proof.`,
        ['A', 'B', `It uses its ${part} to ${use}.`, `A ${image} needs water.`],
        label === 'A' ? 0 : 1,
        2,
      ),
      branches: labels,
      image,
    };
  }),
  'e10-04': definitions.map(([w, meaning, other], i) =>
    pick(
      `${w} — ${meaning}\n${definitions[(i + 1) % 10][0]} — ${definitions[(i + 1) % 10][1]}\n${w} means …`,
      meaning,
      other,
    ),
  ),
  'e10-05': creatures.map(([animal], i) => {
    const a = i + 1,
      b = 13 - i + (i === 6 ? 1 : 0);
    return {
      ...pick(`More sightings of the ${animal}?`, a > b ? 'Tue' : 'Wed', a > b ? 'Wed' : 'Tue'),
      table: [
        ['Day', 'Count'],
        ['Tue', String(a)],
        ['Wed', String(b)],
      ],
    };
  }),
  'e10-06': creatures.map(([animal, part, use], i) =>
    pick(
      `A · I saw a ${animal} by a tree.\nB · A ${animal} uses its ${part} to ${use}.\nWhich animal appears in both?`,
      `The ${animal}`,
      `The ${creatures[(i + 2) % 12][0]}`,
      `The ${creatures[(i + 1) % 12][0]}`,
    ),
  ),
  'e11-01': groups.map(([a, b, c, d]) => pick(`${a} · ${b} · ___`, c, d)),
  'e11-02': synonyms.map(([w, s, o, frame]) => pick(frame.replace('___', w), s, o)),
  'e11-03': synonyms.map(([w, s, o, frame]) => pick(frame.replace('___', w), o, s)),
  'e11-04': pairsInContext.map(([s, r, w]) => pick(s, r, w)),
  'e11-05': context.map(([s, r, w]) => pick(s, r, w)),
  'e11-06': intensity.map((words) => order('', ...words)),
};
