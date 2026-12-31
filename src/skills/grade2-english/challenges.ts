import { type Card, mark, order, pick, write, spell } from './cards';

// Separate applications for the eighth question. The child supplies every marked part.
export const challenges: Record<string, Card[]> = {
  e01: [
    ['slip', 'ship', 'sh'],
    ['trip', 'chip', 'ch'],
    ['fit', 'fish', 'sh'],
  ].map(([from, to, team]) => ({
    ...spell(`Change “${from}” to the word you hear. Which two letters make one sound?`, to, to),
    choices: ['sh', 'ch', 'th'],
    answer: [to, team],
  })),
  e02: [
    ['We sail in a boat.', 'ai', 'oa', 'rain'],
    ['A green leaf fell.', 'ee', 'ea', 'sleep'],
    ['The goat likes hay.', 'oa', 'ay', 'road'],
  ].map(([line, a, b, w]) => ({
    ...spell(line + '\nSpell the word you hear. Then mark the two teams in the line.', w, w),
    choices: ['ai', 'oa', 'ee', 'ea', 'ay'],
    answer: [w, a, b],
  })),
  e03: [
    ['coin · toy · cloud · cow', 'join', 'coin', 'toy'],
    ['house · boy · town · oil', 'down', 'house', 'town'],
    ['soil · owl · joy · mouth', 'boil', 'soil', 'joy'],
  ].map(([line, w, a, b]) => ({
    ...spell(line + '\nSpell the word you hear. Mark its two sound partners.', w, w),
    choices: line.split(' · '),
    answer: [w, a, b],
  })),
  e04: [
    ['sun', 'set', 'ta', 'ble'],
    ['pic', 'nic', 'ap', 'ple'],
    ['nap', 'kin', 'can', 'dle'],
  ]
    .map(([a, b, c, d]) => order('Build both words in the order you hear. Put the le ending last.', a, b, c, d))
    .map((q, i) => ({ ...q, listen: ['sunset, table', 'picnic, apple', 'napkin, candle'][i] })),
  e05: [
    ['reread', 'read', 'the story'],
    ['redo', 'do', 'the puzzle'],
    ['recheck', 'check', 'my spelling'],
  ].map(([word, base, object]) =>
    write(
      pick(`Which part of ${word} is the base?`, base, 're', word),
      `Use ${word} in a sentence about ${object}.`,
    ),
  ),
  e06: [
    ['A leaf fell.', 'An ant climbed on.', 'The leaf floated away.'],
    ['A bell rang.', 'We ran outside.', 'We played tag.'],
    ['The sky grew dark.', 'Rain fell.', 'A rainbow appeared.'],
  ].map((lines) => write(order(lines.join(' '), ...lines), 'Retell the story, then order the events.')),
  e07: ['sing', 'dance', 'read'].map((v, i) => {
    const a = `“I am afraid to ${v},” said Jo.`,
      b = `“Let me ${v} first!” Jo called later.`;
    return i % 2
      ? mark('Mark two lines. Unsure → willing', ['Jo had a cap.', a, b, 'The day was warm.'], 1, 2)
      : mark('Mark two lines. Unsure → willing', [a, 'A clock ticked.', 'A dog barked.', b], 0, 3);
  }),
  e08: [
    ['The wind blew.', 'The flag moved.', 'The cloth flapped in the breeze.'],
    ['The rain fell.', 'The path got wet.', 'Drops splashed on the path.'],
    ['The sun came out.', 'The ice melted.', 'Water ran off the warm ice.'],
  ].map(([a, b, c]) => order(`Fix this order, then add the proof.\n${b} ${a}`, a, b, c)),
  e09: [
    ['Otters use tools.', 'An otter can break a shell with a rock.', 'It can use a stone to open a clam.'],
    ['Camels cope with sand.', 'Long lashes help keep out sand.', 'Camels can close their nostrils.'],
    ['Owls hunt in the dark.', 'Large eyes help in dim light.', 'Sharp hearing helps them find prey.'],
  ].map(([idea, a, b], i) =>
    i === 1
      ? mark('Mark two details. ' + idea, ['A camel is a mammal.', a, b, 'It has four feet.'], 1, 2)
      : mark('Mark two details. ' + idea, [a, 'The animal needs water.', 'It has two eyes.', b], 0, 3),
  ),
  e10: [
    ['fish', 'steer', 'fin', 'Fins help it turn.'],
    ['bird', 'eat', 'bill', 'A bill picks up food.'],
    ['cat', 'listen', 'ear', 'Ears pick up sounds.'],
  ].map(([image, action, part, fact], i) => ({
    ...mark(
      `What helps a ${image} ${action}? Pick a branch and a fact.`,
      ['A', 'B', fact, 'The animal needs water.'],
      i % 2,
      2,
    ),
    image,
    branches: i % 2 ? ['tail', part] : [part, 'tail'],
  })),
  e11: [
    ['___ the whistle.', 'Stand ___ by my chair.', 'hear', 'here'],
    ['Sit ___ on this rug.', 'I ___ a drum.', 'here', 'hear'],
    ['Can you ___ the wind?', 'Put your coat ___.', 'hear', 'here'],
  ].map(([a, b, x, y]) =>
    write(order(a + '\n' + b, x, y), 'Give one clue for each blank. Fill the blanks in order.'),
  ),
  e12: ['After lunch', 'Before school', 'In the morning'].map((p) =>
    write(pick(`${p}, the children ___.`, 'play', 'plays'), `Make your own sentence starting with “${p}”.`),
  ),
  e13: [
    ['go', 'went', 'jump', 'jumped'],
    ['eat', 'ate', 'walk', 'walked'],
    ['sing', 'sang', 'clap', 'clapped'],
  ].map(([a, b, c, d]) =>
    write(
      { ...order(`Yesterday I ${a} and ${c}. Fix both verbs in order.`, b, d), choices: [a, b, c, d] },
      'Explain one change.',
    ),
  ),
  e14: ['cup', 'pen', 'box'].map((w) =>
    write(
      pick(`A blue ${w}, a red ${w}, a pink ${w}. Find the red one.`, `Take the red ${w}.`, `Take a ${w}.`),
      'Write a clear instruction for a different one.',
    ),
  ),
  e15: ['Tuesday', 'Monday', 'Friday'].map((day) =>
    spell(
      `Word list · party · picnic · park\nFix the day and spelling. End with a period.\nJoin our picnik on ${day.toLowerCase()}`,
      `Join our picnic on ${day}.`,
    ),
  ),
  e16: [
    ['I packed a bag.', 'I spilled my drink.', 'I dried the bag.'],
    ['I opened a gate.', 'My dog ran out.', 'I brought him home.'],
    ['I drew a map.', 'I lost it.', 'I found it.'],
  ].map((lines) => write(order('Order this example.', ...lines), 'Tell your own three-event story.')),
  e17: [
    ['Wash a cup.', 'Rinse it.', 'A cat sleeps.'],
    ['Mix two paints.', 'Stir them.', 'I ride a bike.'],
    ['Fold a card.', 'Write inside.', 'A dog barks.'],
  ].map(([a, b, c]) =>
    write(pick('Which note should you leave out?', c, a, b), 'Explain the process using the other two notes.'),
  ),
  e18: ['under a tree', 'in the library', 'by a window'].map((place) =>
    write(
      pick(
        `I like reading ${place}. Which reason helps explain my choice?`,
        'There is plenty of light there.',
        'My shoes are new.',
        'I like to read there.',
      ),
      'Tell a classmate where you like to read and why.',
    ),
  ),
};
