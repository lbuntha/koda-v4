import { type Bank, mark, order, pick, write } from './cards';
import { evidence } from './evidence';

// Each chain has a necessary order. Reserve the last two for mixed practice.
export const chains = [
  ['Fold a paper boat.', 'Put it on the pond.', 'Watch it sail away.'],
  ['Dig a hole.', 'Put a seed in it.', 'Cover the seed.'],
  ['Write a note.', 'Put it in an envelope.', 'Seal the envelope.'],
  ['Wash a mango.', 'Cut it into pieces.', 'Eat the pieces.'],
  ['Mix the paint.', 'Dip the brush in it.', 'Paint a line.'],
  ['Make a kite.', 'Take it outside.', 'Fly it.'],
  ['Pick a book.', 'Open it.', 'Read the first page.'],
  ['Build a tower.', 'Knock it down.', 'Put the blocks away.'],
  ['Fill the tray with water.', 'Freeze it.', 'Take out the ice cubes.'],
  ['Find a key.', 'Unlock the box.', 'Look inside.'],
  ['Thread a needle.', 'Sew a button on.', 'Cut the thread.'],
  ['Draw a flower.', 'Cut it out.', 'Glue it to a card.'],
];
const scenes = [
  [
    'Nita',
    'the beach',
    'a sandcastle',
    'A wave washed it away.',
    'She built another farther from the water.',
    'The new castle stayed up.',
  ],
  ['Dara', 'the garden', 'a bed of beans', 'The soil was dry.', 'He watered it.', 'The soil was damp again.'],
  [
    'Mei',
    'the classroom',
    'a poster',
    'The poster fell off the wall.',
    'She taped it back up.',
    'The poster stayed on the wall.',
  ],
  ['Bo', 'the park', 'a kite', 'A string broke.', 'He tied on a new string.', 'The kite flew again.'],
  [
    'Kim',
    'the kitchen',
    'a cake',
    'The kitchen was too dark to see.',
    'Kim switched on the lamp.',
    'The room was bright again.',
  ],
  [
    'Ana',
    'the library',
    'a book display',
    'The shelf was too high to reach.',
    'She asked an adult to reach it.',
    'The books came down safely.',
  ],
  [
    'Lee',
    'the art room',
    'a picture',
    'The pencil broke.',
    'Lee sharpened it.',
    'The pencil made a line again.',
  ],
  ['Mia', 'the farm', 'a fence', 'A gate swung open.', 'She latched the gate.', 'The gate stayed shut.'],
  ['Tom', 'the yard', 'a birdhouse', 'The roof leaked.', 'He patched the hole.', 'The inside stayed dry.'],
  ['Lina', 'the hall', 'a stage', 'A curtain got stuck.', 'She untied a knot.', 'The curtain moved again.'],
  ['Sok', 'the workshop', 'a toy car', 'A wheel fell off.', 'He put the wheel back.', 'The car rolled again.'],
  [
    'Sam',
    'the music room',
    'a drum',
    'The drum had a hole.',
    'Sam covered it with new skin.',
    'The drum sounded clear again.',
  ],
];
const names = scenes.map((s) => s[0]);
const change = [
  ['sing', 'sang a whole song'],
  ['read aloud', 'read a whole page'],
  ['dance', 'danced on stage'],
  ['swim', 'swam a lap with a coach'],
  ['speak', 'gave a talk'],
  ['paint', 'painted a picture'],
  ['skate', 'skated a full circle'],
  ['join in', 'joined the game'],
  ['act', 'acted in a play'],
  ['ride', 'rode a bike'],
  ['write', 'wrote a poem'],
  ['cook', 'made soup with Dad'],
];
const clues = [
  ['The sun rose as we ate breakfast.', 'Morning'],
  ['Stars shone over our beds.', 'Night'],
  ['The midday bell rang.', 'Noon'],
  ['The first light of dawn filled the room.', 'Morning'],
  ['The sun set behind our house.', 'Evening'],
  ['It was dark and nearly midnight.', 'Night'],
  ['We ate lunch at twelve.', 'Noon'],
  ['I woke up at sunrise.', 'Morning'],
  ['We watched the sky turn pink at sunset.', 'Evening'],
  ['It was just before dawn.', 'Early morning'],
  ['We saw the sun go down.', 'Evening'],
  ['The clock struck midnight.', 'Night'],
];
const feelings = [
  ['hid behind the door when thunder crashed', 'afraid', 'proud'],
  ['jumped for joy after winning', 'happy', 'sad'],
  ['cried over a lost toy', 'sad', 'excited'],
  ['yawned and rubbed both eyes', 'sleepy', 'angry'],
  ['stamped a foot and frowned', 'angry', 'calm'],
  ['clapped and cheered at the show', 'excited', 'bored'],
  ['trembled at a loud roar', 'scared', 'relaxed'],
  ['smiled and hugged the puppy', 'happy', 'angry'],
  ['sighed with relief when the key turned up', 'relieved', 'worried'],
  ['held a medal up with a big grin', 'proud', 'sad'],
  ['pulled the blanket up in fear', 'afraid', 'joyful'],
  ['wept when the friend left', 'sad', 'proud'],
];
const facts = [
  [
    'Ducks',
    'Ducks can swim well.',
    'Their webbed feet push water.',
    'Their feathers help keep them dry.',
    'pond',
  ],
  [
    'Cats',
    'Cats can hunt in dim light.',
    'Their eyes let in lots of light.',
    'Their whiskers help them feel what is near.',
    'garden',
  ],
  [
    'Rabbits',
    'Rabbits can escape danger.',
    'Their ears hear quiet sounds.',
    'Strong legs help them run away.',
    'field',
  ],
  [
    'Bees',
    'Bees help flowers make seeds.',
    'Pollen sticks to their bodies.',
    'They carry it to other flowers.',
    'garden',
  ],
  [
    'Trees',
    'Trees shelter animals.',
    'Birds build nests in branches.',
    'Holes in trunks can house owls.',
    'forest',
  ],
  [
    'Fish',
    'Fish have ways to move in water.',
    'Their tails push them along.',
    'Their fins help them steer.',
    'lake',
  ],
  ['Birds', 'Birds care for their eggs.', 'Many build nests.', 'Many sit on eggs to keep them warm.', 'tree'],
  ['Seeds', 'Seeds can travel.', 'Some float on water.', 'Some stick to fur.', 'farm'],
  [
    'Snails',
    'Snails can protect themselves.',
    'Many have hard shells.',
    'They pull inside when danger comes.',
    'path',
  ],
  [
    'Turtles',
    'Turtles have protective shells.',
    'A hard top covers the back.',
    'Another part covers the belly.',
    'pond',
  ],
  [
    'Elephants',
    'Elephants use their trunks in many ways.',
    'They pick up food.',
    'They spray water.',
    'forest',
  ],
  [
    'Frogs',
    'Frogs can move on land and in water.',
    'Strong legs help them jump.',
    'Many use webbed feet to swim.',
    'stream',
  ],
];
const distractor = (i: number) => facts[(i + 3) % facts.length];
const events = [
  ['A fox', 'a box', 'opens'],
  ['A dog', 'a ball', 'chases'],
  ['The girl', 'a leaf', 'holds'],
  ['A boy', 'a kite', 'flies'],
  ['The cat', 'a mouse', 'follows'],
  ['A cook', 'a pot', 'cleans'],
  ['The duck', 'a fish', 'sees'],
  ['A child', 'a book', 'reads'],
  ['A bird', 'a nest', 'builds'],
  ['My dad', 'a bike', 'rides'],
  ['The farmer', 'a seed', 'plants'],
  ['A frog', 'a bug', 'catches'],
];
const retell = [
  'A fox lifts the lid.',
  'A dog runs after a ball.',
  'A girl has a leaf in her hand.',
  'A boy sends a kite into the air.',
  'A cat goes after a mouse.',
  'A cook washes a pot.',
  'A duck spots a fish.',
  'A child looks at the words in a book.',
  'A bird makes a home.',
  'Dad goes by bike.',
  'A farmer puts a seed in the ground.',
  'A frog gets a bug.',
];
const types = ['Morning', 'Noon', 'Evening', 'Night'];
export const reading: Bank = {
  'e06-01': [
    ['We ___ three kites.', 'have', 'said'],
    ['She ___ my friend.', 'is', 'were'],
    ['I ___ a duck yesterday.', 'saw', 'see'],
    ['They ___ home yesterday.', 'went', 'go'],
    ['He ___ a new hat.', 'has', 'have'],
    ['She ___ yes.', 'said', 'come'],
    ['I ___ hungry.', 'am', 'are'],
    ['Where ___ you now?', 'are', 'was'],
    ['They ___ late yesterday.', 'were', 'is'],
    ['I ___ a note yesterday.', 'wrote', 'write'],
  ].map(([s, r, w]) => pick(s, r, w)),
  'e06-02': events.map(([who, what, v]) =>
    pick(`${who}\n${v} ${what}.\nAfter “${who.split(' ')[1]}” …`, v, what.split(' ')[1], who.split(' ')[0]),
  ),
  'e06-03': events.map(([who, what, v], i) =>
    pick(`${who} ${v} ${what}.`, retell[i], retell[(i + 2) % 12], retell[(i + 1) % 12]),
  ),
  'e06-04': events.map(([who, what, v]) =>
    order(`${who} ${v} ${what} by the tree.`, who, `${v} ${what}`, 'by the tree'),
  ),
  'e06-05': names.map((name, i) =>
    write(
      pick(
        i % 2 ? `Where is ${name}?` : `Look at ${name}!`,
        i % 2 ? 'A question' : 'An excited call',
        i % 2 ? 'An excited call' : 'A question',
      ),
      'Read it aloud. What does your voice show?',
    ),
  ),
  'e06-06': scenes.map(([name, place, , p, a, r]) =>
    write(
      order(`${name} was at ${place}. ${p} ${a} ${r}`, p, a, r),
      'Retell this in your own words. Then order the events.',
    ),
  ),
  'e07-01': names.map((name, i) => {
    const other = names[(i + 1) % 12];
    return pick(
      i % 2
        ? `“Wait for me!” said ${name}. ${other} stopped.`
        : `${other} stood up. “Wait for me!” said ${name}.`,
      name,
      other,
    );
  }),
  'e07-02': scenes.map(([name, place, thing], i) =>
    i % 2
      ? mark('Where?', ['At ' + place + ',', name, 'worked on', thing + '.'], 0)
      : mark('Where?', [name, 'worked on', thing, 'at ' + place + '.'], 3),
  ),
  'e07-03': clues.map(([s, time]) =>
    pick(s, time, ...types.filter((v) => v !== time && !(time === 'Early morning' && v === 'Morning'))),
  ),
  'e07-04': feelings.map(([act, right, wrong], i) => pick(names[i] + ' ' + act + '.', right, wrong)),
  'e07-05': change.map(([v, a], i) =>
    i % 2
      ? pick(
          `${names[i]} wanted to ${v}. Just before the show, ${names[i]} felt too shy to try.`,
          'Willing → unsure',
          'Unsure → willing',
          'Still willing',
        )
      : pick(
          `At first ${names[i]} was afraid to ${v}. After practice, ${names[i]} ${a}.`,
          'Unsure → willing',
          'Willing → unsure',
          'Unsure → still afraid',
        ),
  ),
  'e07-06': change.map(([v, a], i) =>
    write(
      mark(
        'What shows new confidence?',
        [
          `“I cannot ${v},” said ${names[i]}.`,
          ...(i % 2 ? ['A friend offered to help.'] : []),
          `Later, ${names[i]} ${a}.`,
          'A bell rang.',
        ],
        1 + (i % 2),
      ),
      'Explain the change. Mark your proof.',
    ),
  ),
  'e08-01': chains.map((steps) => order('', ...steps)),
  'e08-02': scenes.map(([name, place, thing, p, a], i) =>
    mark(
      'What went wrong?',
      [`${name} worked on ${thing} at ${place}.`, ...(i % 2 ? ['The sun was out.'] : []), p, a],
      1 + (i % 2),
    ),
  ),
  'e08-03': scenes.map(([, , , p, a, r], i) => pick(p + ' ' + a, r, scenes[(i + 1) % 12][5])),
  'e08-04': scenes.map(([name, , , p, a, r], i) =>
    mark(
      `Why? ${r}`,
      i % 2 ? [p, name + ' heard a bell.', a, r] : [p, a, name + ' heard a bell.', r],
      1 + (i % 2),
    ),
  ),
  'e08-05': scenes.map(([, , , p, a, r], i) =>
    mark(
      'Which line shows the problem is gone?',
      [p, ...(i % 2 ? ['Time passed.'] : []), a, r, 'It was nearly noon.'],
      2 + (i % 2),
    ),
  ),
  'e08-06': change.map(([v, a], i) =>
    mark(
      'Find the lesson and its proof.',
      [
        `${names[i]} tried to ${v} every day and finally ${a}.`,
        'A friend wore a hat.',
        'Practice helps.',
        'Hats make you brave.',
      ],
      0,
      2,
    ),
  ),
  'e09-01': facts.map(([topic, , a, b], i) =>
    pick(`We studied ${topic.toLowerCase()}. ${a} ${b}`, topic, distractor(i)[0], 'The weather'),
  ),
  'e09-02': facts.map(([topic, main, a, b], i) => pick(`${topic}\n${a} ${b}`, main, a, distractor(i)[1])),
  'e09-03': evidence,
  'e09-04': facts.map(([, main, a, b], i) => {
    const lines = [main, a, b];
    lines.splice(i % 4, 0, ['A bell rang.', 'A plane flew by.', 'A car stopped.', 'The sky was gray.'][i % 4]);
    return mark('Which line does not belong?', lines, i % 4);
  }),
  'e09-05': facts.map(([topic, main], i) => {
    const s = i % 3;
    return pick(
      [main, `Please help us protect ${topic.toLowerCase()}!`, `How many ${topic.toLowerCase()} did you see?`][
        s
      ],
      ['Tell', 'Persuade', 'Ask'][s],
      ...['Tell', 'Persuade', 'Ask'].filter((_, j) => j !== s),
    );
  }),
  'e09-06': facts.map(([topic, main, a, b], i) =>
    write(
      pick(`${topic}\n${a} ${b}`, main, distractor(i)[1], b),
      'Say the main idea in one sentence. Pick the best match.',
    ),
  ),
};
