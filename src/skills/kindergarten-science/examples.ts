// Seven or more scenes per topic. The first is a worked example.
// A card is a shared picture or diagram, optionally followed by a spoken name.
export type Example = { prompt: string; subject: string; answer: string; others: string[] };
const ask = (prompt: string, subject: string, answer: string, ...others: string[]): Example => ({
  prompt,
  subject,
  answer,
  others,
});
const pick = (prompt: string, rows: [string, string, string, string?][]) =>
  rows.map(([subject, answer, b, c]) => ask(prompt, subject, answer, ...(c ? [b, c] : [b])));
const binary = (prompt: string, a: string, b: string, rows: [string, boolean, string?][]) =>
  rows.map(([subject, yes, line]) => ask(line ?? prompt, subject, yes ? a : b, yes ? b : a));
const either = (pairs: [string, string][], a: string, b: string) =>
  pairs.map(([first, second], i) =>
    ask(i % 2 ? b : a, '', ...(i % 2 ? ([second, first] as const) : ([first, second] as const))),
  );
const plastic = 'sheet|Plastic sheet',
  cotton = 'cloth|Cotton cloth',
  wood = 'plank|Wooden board',
  pane = 'glass|Clear glass',
  steel = 'bolt|Steel screw',
  paper = 'paper',
  metal = 'pan|Iron pan',
  stone = 'rock|Stone',
  sponge = 'sponge|Sponge';
const cover = [
  'umbrella|Rain umbrella',
  plastic,
  'sheet|Rubber sheet',
  'umbrella|Rain umbrella',
  'sheet|Plastic cover',
  plastic,
  'umbrella|Rain umbrella',
];
const cars = ['car', 'bus', 'van', 'car', 'van', 'bus', 'bus', 'van'];
function race(big: boolean) {
  return cars.map((name, i) => {
    const far = i < 3 || i === 7;
    const goal = big
      ? far
        ? 'Which push sends the toy farther?'
        : 'Which push makes the toy stop sooner?'
      : far
        ? 'Which track lets the toy roll farther?'
        : 'Which track slows the toy sooner?';
    const a = big ? '@strong|Big push' : '@smooth|Smooth track',
      b = big ? '@weak|Small push' : '@bumpy|Bumpy track';
    return ask(
      i >= 6
        ? big
          ? far
            ? 'Which push takes the toy far from the start?'
            : 'Which push keeps the toy near the start?'
          : far
            ? 'Which road helps the toy go a long way?'
            : 'Which road stops the toy near the start?'
        : goal,
      name + '|Toy ' + name,
      far ? a : b,
      far ? b : a,
    );
  });
}
const beam = [
  pane,
  wood,
  'glass|Clear window',
  metal,
  'glass|Clear glass tile',
  stone,
  'glass|Clear glass door',
  'book|Closed book',
];
const plants = [
  'flower',
  'seedling',
  'tree-small|Young tree',
  'flower-middle|Garden flower',
  'seedling',
  'tree-small|Young tree',
  'flower',
];
const wet = 'water|Water',
  light = 'sun|Sunlight';
const cloudy = 'cloud|Cloudy',
  rainy = 'rain|Rainy',
  stormy = 'storm|Lightning storm',
  snowy = 'snow|Snowy',
  sunny = 'sun|Sunny';
const week = [rainy, sunny, cloudy, snowy, stormy, sunny, rainy, cloudy];
const polar = 'ice|Icy land',
  ocean = 'sea|Ocean',
  woods = 'forest|Forest';

const hot = '@hot|Hot',
  cold = '@cold|Cold';
export const bank: Record<string, Example[]> = {
  texture: either(
    [
      [sponge, pane],
      ['sand', 'ball'],
      ['soil', 'spoon'],
      ['sand', 'glass'],
      ['sponge', 'ice'],
      ['soil', 'plate'],
      ['sand', 'ring'],
    ],
    'Which surface feels rough?',
    'Which surface feels smooth?',
  ),
  material: pick('Which material matches this object?', [
    ['book|Book pages', paper, wood, metal],
    ['sock', 'cloth|Fabric', metal, wood],
    ['table|Table', wood, pane, cotton],
    ['spoon', 'bolt|Metal', wood, paper],
    ['jar|Jar', pane, cotton, paper],
    ['chair', wood, cotton, pane],
    ['can', 'bolt|Metal', wood, cotton],
    ['bag', 'cloth|Fabric', pane, wood],
  ]),
  bend: binary('Will it bend easily in your hands?', '@bend|Bends easily', '@straight|Stays stiff', [
    [paper, true],
    [wood, false],
    [cotton, true],
    [steel, false],
    ['sock', true],
    [stone, false],
    ['leaf', true],
    ['cube-red|Solid wooden block', false],
  ]),
  absorb: binary('Will it soak up a drop of water?', '@soak|Soaks it up', '@bead|Drop stays on top', [
    [sponge, true],
    [plastic, false],
    [cotton, true],
    [pane, false],
    ['sock|Cotton sock', true],
    [metal, false],
    ['paper-towel', true],
    ['plate|Glazed plate', false],
  ]),
  cover: cover.map((right, i) =>
    ask(
      'Which cover will keep the basket dry in heavy rain?',
      ['mango', 'book', 'apple', 'bread', 'egg', 'banana', 'gift'][i],
      right,
      [cotton, paper, 'net', 'sponge', 'cloth|Thin towel', 'net', cotton][i],
      ['net', 'sponge', paper, cotton, 'net', 'paper-towel', paper][i],
    ),
  ),
  describe: [
    ask('Which object is round and rolls?', '', 'ball', 'book', 'chair'),
    ask('Which has a handle and is made for drinking?', '', 'cup', 'pan', 'pencil-middle'),
    ask('Which is soft and fits a foot?', '', 'sock', 'book', 'spoon'),
    ask('Which is long and has a writing point?', '', 'pencil-middle', 'spoon', 'book'),
    ask('Which is round and has a peel?', '', 'orange', 'banana', 'ball'),
    ask('Which has wheels and carries a whole class?', '', 'bus', 'boat', 'ball'),
    ask('Which is flat and holds food?', '', 'plate', 'cup', 'bucket'),
  ],
  temperature: binary('Is this hot or cold?', hot, cold, [
    ['fire', true],
    ['ice', false],
    ['soup', true, 'Is soup fresh from a boiling pot hot or cold?'],
    ['snow', false],
    ['sun', true],
    ['ice-cream', false],
    ['pan', true, 'Is a pan on a hot stove hot or cold?'],
    ['milk', false, 'Is milk from the fridge hot or cold?'],
  ]),
  state: binary('Is this a solid or a liquid?', '@solid|Solid', '@liquid|Liquid', [
    ['ice', true],
    ['water', false],
    [wood, true],
    ['milk', false],
    [stone, true],
    ['soup', false, 'Is the broth in this soup a solid or a liquid?'],
    ['spoon', true],
    ['river', false, 'Is flowing river water a solid or a liquid?'],
  ]),
  melt: binary('What happens to the ice?', '@puddle|It melts', '@frozen|It stays frozen', [
    ['ice+sun', true, 'What happens to ice left in warm sunshine?'],
    ['ice+@freezer', false, 'What happens to ice in a cold freezer?'],
    ['ice+bowl+@hot', true, 'What happens to ice left in a warm bowl?'],
    ['ice+bowl+@cold', false, 'What happens to a bowl of ice kept very cold?'],
    ['ice+cup+@hot', true, 'What happens to ice in warm water?'],
    ['ice+cup+@cold', false, 'What happens to a cup of ice kept very cold?'],
    ['ice+plate+@hot', true, 'What happens to ice left on a warm plate?'],
    ['ice+plate+@cold', false, 'What happens to a plate of ice kept very cold?'],
  ]),
  speed: cars.map((name, i) => {
    const fast = i % 3 === 0 || i === 5;
    const carsOnRoad = [name, ['bus', 'van', 'car', 'van', 'bus', 'car', 'ball', 'ball'][i]];
    return ask(
      fast ? 'Which toy went faster in the same time?' : 'Which toy went slower in the same time?',
      carsOnRoad.join('+') + '|Same starting time',
      carsOnRoad[fast ? 0 : 1],
      carsOnRoad[fast ? 1 : 0],
    );
  }),
  float: binary('What happens when we put it in water?', '@float|Floats', '@sink|Sinks', [
    ['boat', true],
    [steel, false],
    ['apple', true],
    [stone, false],
    ['ball|Air filled ball', true],
    ['spoon|Steel spoon', false],
    ['ice', true],
    ['key|Solid brass key', false],
  ]),
  push: binary('Is it a push or a pull?', '@push|Push', '@pull|Pull', [
    ['ball', true, 'You move a ball away with your hands.'],
    ['door', false, 'You bring the door toward you.'],
    ['chair', true, 'You move the chair away from you.'],
    ['bucket', false, 'You tug a bucket toward you.'],
    ['car', true, 'You send the toy car away with your hand.'],
    ['bag', false, 'You tug your bag closer.'],
    ['bus', true, 'You press the toy bus away from you.'],
    ['kite', false, 'You tug the kite string toward you.'],
  ]),
  force: race(true),
  road: race(false),
  magnetic: binary('Will a magnet pull this?', '@attract|Pulls it', '@still|Leaves it still', [
    [steel, true],
    [wood, false],
    ['can|Steel can', true, 'Will a magnet pull a steel can?'],
    [cotton, false],
    [metal, true, 'Will a magnet pull an iron pan?'],
    ['glass', false],
    ['key|Iron key', true, 'Will a magnet pull an iron key?'],
    [paper, false],
  ]),
  poles: ['RB-BR', 'BR-BR', 'BR-RB', 'RB-RB', 'RB-BR', 'RB-RB', 'BR-RB', 'BR-BR'].map((ends, i) => {
    const same = ends[1] === ends[3];
    const apart = '@apart|Push apart',
      together = '@together|Pull together';
    return ask(
      [
        'What will these magnets do?',
        'Will the facing ends pull together or push apart?',
        'What happens when these ends get close?',
        'Which way will the magnets move?',
      ][Math.floor(i / 2)],
      '@poles' + ends + (i > 3 ? 'V' : '') + '|Two magnets',
      same ? apart : together,
      same ? together : apart,
    );
  }),
  track: cars.map((name, i) =>
    ask(
      'Fit the missing road so the toy can reach the flag.',
      name + '+@gap' + i + '|Road with a gap',
      ['@across|Across', '@down|Down', '@corner|Turn'][i % 3],
      ['@across|Across', '@down|Down', '@corner|Turn'][(i + 1) % 3],
      ['@across|Across', '@down|Down', '@corner|Turn'][(i + 2) % 3],
    ),
  ),
  glow: either(
    [
      ['sun', 'moon'],
      ['fire', 'rock'],
      ['lamp-on|Lamp switched on', 'book'],
      ['lamp-on|Lamp switched on', 'jar'],
      ['sun', 'cloud'],
      ['fire', 'tree-middle'],
      ['lantern|Lit lantern', 'jar'],
      ['lantern|Lit lantern', 'ball'],
    ],
    'Which makes its own light?',
    'Which needs light shining on it to be seen?',
  ),
  shadow: beam.map((_, i) =>
    ask('Which makes a dark shadow?', 'lamp', ['book', wood, 'cup', metal, 'apple', stone, 'cube-blue', 'ball'][i], pane),
  ),
  lamp: ['ball', 'cube-red', 'apple', 'orange', 'cube-blue', 'cube-green', 'cube-purple', 'mango'].map((p, i) =>
    ask(
      i % 2 ? 'Move the lamp to make a smaller shadow.' : 'Move the lamp to make a bigger shadow.',
      p,
      i % 2 ? '@far|Farther away' : '@near|Closer',
      i % 2 ? '@near|Closer' : '@far|Farther away',
    ),
  ),
  through: binary(
    'Will you see the toy clearly through this?',
    '@visible|Clear view',
    '@blocked|View blocked',
    beam.map((p, i) => [
      p,
      i % 2 === 0,
      [
        'Can you see a toy car clearly through this?',
        'Can you see a toy bus clearly through this?',
        'Can you see a ball clearly through this?',
        'Can you see a duck clearly through this?',
        'Can you see a toy van clearly through this?',
        'Can you see a toy car clearly through this?',
        'Can you see a toy bus clearly through this?',
        'Can you see a ball clearly through this?',
      ][i],
    ]),
  ),
  vibrate: binary('Will the drum skin shake?', '@shake|Shakes', '@still|Stays still', [
    ['drum', true, 'What does the drum skin do when you tap it?'],
    ['drum', false, 'What if nobody touches the quiet drum?'],
    ['kit-bell', true, 'What happens to a bell when it rings?'],
    ['kit-bell', false, 'What does a bell do when nobody rings it?'],
    ['kit-bell', true, 'What happens to a bell when you tap it?'],
    ['@speaker|Speaker', false, 'What does a speaker do when the music is off?'],
    ['@speaker|Speaker', true, 'What does a speaker do when music plays?'],
    ['drum', true, 'What does the drum skin do when you beat it?'],
  ]),
  signal: binary('Which signal works?', 'kit-bell|Ring a bell', 'lamp-on|Flash a light', [
    ['tree-big', true, 'Which signal can a nearby friend behind a tree hear?'],
    ['boat', false, 'A friend across the lake can see you but cannot hear you.'],
    ['door', true, 'Send a signal through a closed wooden door.'],
    ['bus', false, 'A friend can see you through the window but cannot hear you.'],
    ['bed', true, 'Which signal can a friend hear with eyes closed?'],
    ['drum', false, 'The drums are very loud. Which signal can a friend see?'],
    ['book', true, 'Which signal can reach a friend looking away?'],
    ['school', false, 'Which signal can a friend see from a faraway school?'],
  ]),
  living: binary('Is this alive?', '@living|Living', '@nonliving|Not living', [
    ['frog', true],
    ['rock', false],
    ['tree-middle', true],
    ['cloud', false],
    ['ant', true],
    ['bus', false],
    ['seedling', true],
    ['ball', false],
    ['fish', true],
    ['drum', false],
  ]),
  animals: [
    ask('What can a thirsty dog drink?', 'dog', 'water', 'sand', 'rock'),
    ask('What can a rabbit eat?', 'rabbit', 'carrot-middle', 'spoon', 'clay'),
    ask('Where can a sea fish breathe?', 'fish', 'sea', 'desert', 'bed'),
    ask('What can a goat eat?', 'goat', 'leaf', 'glass', 'rock'),
    ask('Which animal can keep this chick warm under her wings?', 'chick', 'hen', 'frog', 'goat'),
    ask('What can a thirsty hen drink?', 'hen', 'water', 'soil', 'net'),
    ask('Where can a bird keep its eggs?', 'bird', 'nest', 'lake', 'fire'),
  ],
  plants: plants.map((p, i) =>
    ask(
      [
        'What does a thirsty flower need?',
        'This little plant has water but sits in a dark box. What does it need?',
        'What does a tree in dry soil need after weeks without rain?',
        'This flower has water but the room is dark. What does it need?',
        'This little plant has light but its soil is dry. What does it need?',
        'This tree has water but it is always dark. What does it need?',
        'What does a sunny garden need after weeks without rain?',
      ][i],
      p,
      i % 2 ? light : wet,
      i % 2 ? wet : light,
      'rock',
    ),
  ),
  parts: [
    ask('Which part takes up water from soil?', '', 'roots', 'leaf', 'stem'),
    ask('Which part connects the roots to a flower?', '', 'stem', 'roots', 'leaf'),
    ask('Which part is broad and catches sunlight?', '', 'leaf', 'stem', 'roots'),
    ask('Which part holds the plant in the soil?', 'tree-middle', 'roots', 'leaf', 'flower'),
    ask('Which part carries water from roots to leaves?', '', 'stem', 'flower', 'leaf'),
    ask('Where might a bee find nectar?', 'bee', 'flower', 'stem', 'roots'),
    ask('Which green part is usually flat and wide?', 'tree-middle', 'leaf', 'roots', 'stem'),
  ],
  bodies: [
    ask('What does a bird spread to fly?', '', '@wing|Wing', '@fin|Fin', '@paw|Paw'),
    ask('What does a fish use to steer?', '', '@fin|Fin', '@wing|Wing', '@paw|Paw'),
    ask('Which part helps a cat walk?', 'cat', '@paw|Paw', '@wing|Wing', '@fin|Fin'),
    ask('What helps a duck paddle?', 'duck', '@webbed|Webbed foot', '@wing|Wing', '@ear|Ear'),
    ask('Which part helps a rabbit hear?', 'rabbit', '@ear|Ear', '@paw|Paw', '@eye|Eye'),
    ask('What does a dog sniff with?', 'dog', '@nose|Nose', '@ear|Ear', '@paw|Paw'),
    ask('What helps a frog see?', 'frog', '@eye|Eye', '@fin|Fin', '@wing|Wing'),
  ],
  babies: [
    ...pick('Which animal will this baby grow into?', [
      ['kitten', 'cat', 'dog', 'duck'],
      ['puppy', 'dog', 'cat', 'hen'],
      ['chick', 'hen', 'duck', 'cat'],
      ['duckling', 'duck', 'hen', 'frog'],
      ['tadpole', 'frog', 'fish', 'duck'],
    ]),
    ask('Find the baby of this cat.', 'cat', 'kitten', 'puppy', 'chick'),
    ask('Which baby will grow into a frog?', 'frog', 'tadpole', 'duckling', 'chick'),
    ask('Which baby belongs with this duck?', 'duck', 'duckling', 'tadpole', 'kitten'),
  ],
  senses: [
    ask('What helps you hear a drum?', 'drum', '@ear|Ear', '@eye|Eye', '@nose|Nose'),
    ask('What helps you smell a flower?', 'flower', '@nose|Nose', '@ear|Ear', 'kit-hand|Hand'),
    ask('What helps you see the colors?', 'kite', '@eye|Eye', '@ear|Ear', '@tongue|Tongue'),
    ask('What helps you taste a mango?', 'mango', '@tongue|Tongue', 'kit-hand|Hand', '@ear|Ear'),
    ask('What helps you feel soft cloth?', 'cloth', 'kit-hand|Hand', '@eye|Eye', '@nose|Nose'),
    ask('What helps you hear a bird sing?', 'bird', '@ear|Ear', '@tongue|Tongue', 'kit-hand|Hand'),
    ask('What helps you smell fresh bread?', 'bread', '@nose|Nose', '@eye|Eye', '@ear|Ear'),
  ],
  habitat: pick('Which home suits it best?', [
    ['penguin|Emperor penguin', polar, 'desert', 'lake'],
    ['frog', 'lake', polar, 'desert'],
    ['cactus', 'sand|Dry sandy land', polar, 'sea'],
    ['octopus', ocean, 'desert', 'hill'],
    ['fish', ocean, 'desert', woods],
    ['tadpole', 'lake', 'desert', polar],
    ['duck', 'lake', polar, 'desert'],
  ]),
  biomes: binary('Where does this animal live?', woods, ocean, [
    ['fox', true],
    ['octopus', false],
    ['rabbit', true],
    ['fish', false],
    ['ant', true],
    ['fish', false, 'Where would a clownfish find coral?'],
    ['bird', true, 'Where could a bird nest in a tall tree?'],
  ]),
  dry: [
    ask('Where does this cactus grow best?', 'cactus', 'sand|Dry sandy land', 'lake', 'sea'),
    ask('Which plant can store water in its thick stem?', '', 'cactus', 'tree-middle', 'flower'),
    ask('Where can a floating pond plant grow?', '', 'lake', 'desert', 'ice'),
    ask('Which plant has spines for a dry home?', '', 'cactus', 'seedling', 'tree-middle'),
    ask('Where could a water lily float?', '', 'lake', 'desert', 'hill'),
    ask('Where can a swamp plant find plenty of water?', '', 'river', 'desert', 'ice'),
    ask('Which place is too dry for floating plants?', '', 'desert', 'lake', 'river'),
  ],
  shelter: [
    ask('Find a place for the bird to lay eggs.', 'bird', 'nest', 'lake', 'sand'),
    ask('Find food for the rabbit.', 'rabbit', 'carrot-small', 'rock', 'nest'),
    ask('Find food for the goat.', 'goat', 'leaf', 'clay', 'ice'),
    ask('Find a place for a forest bird to hide.', 'bird', 'tree-big', 'sea', 'fire'),
    ask('Find nectar for the bee.', 'bee', 'flower', 'rock', 'ice'),
    ask('Where could a fish hide underwater?', 'fish', 'rock', 'cloud', 'sun'),
    ask('Where could a kitten curl up indoors?', 'kitten', 'bed', 'sea', 'river'),
  ],
  builders: [
    ask('What can a bird build with twigs?', 'bird', 'nest', 'web', 'lake'),
    ask('What can a spider spin between branches?', 'tree-middle', 'web', 'nest', 'river'),
    ask('What do digging rabbits make underground?', 'rabbit', '@burrow|Burrow', 'web', 'nest'),
    ask('Which animal can build a nest high in a tree?', 'tree-big', 'bird', 'fish', 'goat'),
    ask('What can ants dig in the soil?', 'ant', '@burrow|Tunnels', 'web', 'lake'),
    ask('Which animal can dig a home under the ground?', 'soil', 'rabbit', 'duck', 'hen'),
    ask('What might a bird add to a tree for its eggs?', 'egg', 'nest', 'web', 'rock'),
  ],
  earth: [
    ask('Which can trickle down a hill as a liquid?', '', 'water', 'rock', 'ice'),
    ask('Which hard piece could be a pebble?', '', 'rock', 'water', 'soil'),
    ask('Where can a garden seed put down roots?', '', 'soil', 'glass', 'pan'),
    ask('What fills a river after rain?', 'river', 'water', 'fire', 'rock'),
    ask('What is a hard cliff made of?', 'mountain', 'rock', 'water', 'cloud'),
    ask('What can a gardener dig into?', 'flower', 'soil', 'glass', 'spoon'),
    ask('Which can you pour into a glass to drink?', 'cup', 'water', 'sand', 'soil'),
  ],
  drainage: binary('How quickly will water drain through this sample?', '@quick|Quickly', '@slow|Slowly', [
    ['sand', true, 'How fast does water drain through loose sand?'],
    ['clay', false, 'How fast does water drain through packed clay?'],
    ['sand', true, 'How fast does rain drain through loose sand?'],
    ['clay', false, 'How fast does rain drain through packed clay?'],
    ['rock+rock+rock|Loose gravel', true, 'How fast does water drain through loose gravel?'],
    ['soil|Packed clay soil', false, 'How fast does water drain through tightly packed clay soil?'],
    ['soil+sand|Loose sandy soil', true, 'How fast does water drain through loose sandy soil?'],
    ['soil+clay|Soil over clay', false, 'How fast does water drain when hard clay is underneath?'],
  ]),
  resources: [
    ask('Where does wood for a chair come from?', 'chair', 'tree-big', 'river', 'rock'),
    ask('What could we cut to make a wooden table?', 'table', 'log', 'water', 'sand'),
    ask('Which can be made from trees?', 'forest', 'book', 'glass', 'bolt'),
    ask('Where can we collect fresh water in nature?', 'bucket', 'river', 'desert', 'sea'),
    ask('What soft earth can we shape into a pot?', '', 'clay', 'cloth', 'paper'),
    ask('Which natural material can make glass?', 'glass', 'sand', 'leaf', 'water'),
    ask('What grows on a tree?', 'tree-big', 'mango', 'carrot-middle', 'egg'),
  ],
  conserve: binary('Which way saves water?', '@off|Turn off the tap', '@on|Turn on the tap', [
    ['toothbrush', true, 'What should the tap do while you brush?'],
    ['cup', false, 'What should the tap do to fill an empty cup?'],
    ['bucket', true, 'You finished filling the bucket. What should the tap do?'],
    ['soap', true, 'What should the tap do while you rub in soap?'],
    ['bowl', false, 'What should the tap do to fill the dog’s empty bowl?'],
    ['cup', true, 'You finished filling a cup. What should the tap do?'],
    ['flower', false, 'Fill a watering can for a thirsty flower.'],
    ['spoon', true, 'What should the tap do after you rinse the spoon?'],
  ]),
  reuse: [
    ask('Which can we reuse to carry groceries?', 'mango', 'bag', 'apple-core', 'egg-cracked'),
    ask('Where can a clean can go for recycling?', 'can', 'bin-blue|Recycling bin', 'lake', 'tree-big'),
    ask('What can hold pencils again?', 'pencil-middle', 'jar', 'apple-core', 'leaf'),
    ask('Which can we wash and use for another drink?', 'water', 'cup', 'paper', 'sock'),
    ask('How can we use less paper?', 'pencil-middle', 'paper|Draw on the other side', '@pages|Take two new sheets'),
    ask('What could become a cloth for cleaning?', 'table', 'sock|Old cotton sock', 'glass', 'rock'),
    ask('Which scraps can turn into garden compost?', 'soil', 'apple-core', 'can', 'glass'),
  ],
  weather: week.map((w, i) =>
    ask(
      [
        'Which weather brings drops of water?',
        'Which sky has bright sunshine?',
        'Which sky shows just clouds?',
        'Which weather brings icy flakes?',
        'Which sky has flashes of lightning?',
        'Which weather gives a clear bright day?',
        'Which weather fills puddles with falling drops?',
        'Which sky shows only clouds?',
      ][i],
      '',
      w,
      ...week
        .slice(0, 5)
        .filter((x) => x !== w)
        .slice(i % 3, (i % 3) + 2),
    ),
  ),
  chart: week.map((w, i) =>
    ask(
      [
        'Put it on the chart: a rainy morning.',
        'Put it on the chart: a sunny afternoon.',
        'Put it on the chart: a cloudy morning.',
        'Put it on the chart: a snowy day.',
        'Put it on the chart: a storm with lightning.',
        'Put it on the chart: a sunny morning.',
        'Put it on the chart: a rainy afternoon.',
        'Put it on the chart: a cloudy afternoon.',
      ][i],
      '',
      w,
      ...week
        .slice(0, 5)
        .filter((x) => x !== w)
        .slice(i % 3, (i % 3) + 2),
    ),
  ),
  wear: [
    ask('What can keep rain off your head?', 'rain', 'umbrella', 'sock', 'fan'),
    ask('What shades your face on a sunny walk?', 'sun', 'hat', 'shoe', 'sock'),
    ask('What can keep your feet warm indoors?', 'snow', 'sock', 'hat', 'umbrella'),
    ask('Which protects your feet on a hot path?', 'sun', 'shoe', 'hat', 'bag'),
    ask('What can cover your school bag in the rain?', 'rain', 'umbrella', 'sock', 'shoe'),
    ask('Which goes on your head to shade your eyes?', 'sun', 'hat', 'shoe', 'sock'),
    ask('What can you wear on your feet before shoes?', 'snow', 'sock', 'umbrella', 'hat'),
  ],
  safe: [
    ask('Thunder starts outside. Where should we go?', 'storm', 'school|Inside school', 'tree-big', 'lake'),
    ask('Where can we wait safely during lightning?', 'storm', 'school|Inside school', 'umbrella', 'boat'),
    ask('Which sky warns us to go inside right away?', '', 'storm', 'sun', 'cloud'),
    ask('We hear thunder at the park. Where do we go?', 'tree-middle', 'school|Inside school', 'lake', 'home-tent|Tent'),
    ask('Which place should we leave when we hear thunder?', 'storm', 'lake', 'school|Inside school'),
    ask(
      'Choose a safe activity indoors during a thunderstorm.',
      'storm',
      'book|Read inside',
      'kite|Fly a kite',
      'swim|Go swimming',
    ),
    ask('What can keep you dry in light rain with no thunder?', 'rain', 'umbrella', 'net', 'sock'),
  ],
  sky: [
    ask('What lights Earth during the day?', '', 'sun', 'moon', 'star'),
    ask('Which can we see at night and sometimes by day?', '', 'moon', 'sun'),
    ask('Which sky lets us see lots of stars?', '', '@night|Clear night', '@day|Bright day'),
    ask('When can sunlight make a tree shadow?', 'tree-middle', '@day|Day', '@night|Night'),
    ask('What looks like a tiny bright point in the night sky?', '', 'star', 'moon', 'cloud'),
    ask('Which light in the sky gives us daytime?', '', 'sun', 'moon', 'cloud'),
    ask('Which sky comes after sunset and dusk?', '', '@night|Night', '@day|Day'),
  ],
  daylight: [
    [4, 8],
    [7, 3],
    [3, 6],
    [5, 8],
    [9, 4],
    [4, 6],
    [8, 5],
    [6, 9],
  ].map(([a, b], i) => {
    const longer = i % 2 === 0;
    const pair = [a, b].sort((x, y) => (longer ? y - x : x - y));
    return ask(
      longer ? 'Which day has more daylight?' : 'Which day has less daylight?',
      '',
      '@day' + pair[0] + '|' + pair[0] + ' blocks of light',
      '@day' + pair[1] + '|' + pair[1] + ' blocks of light',
    );
  }),
  shade: ['rabbit', 'frog', 'dog', 'cat', 'duck', 'chick', 'fox', 'kitten'].map((p, i) =>
    ask(
      'Where should the roof go to shade the animal?',
      p + '+@sun' + (i % 3) + '|Sunny playground',
      ['@left|Left', '@middle|Middle', '@right|Right'][i % 3],
      ['@left|Left', '@middle|Middle', '@right|Right'][(i + 1) % 3],
      ['@left|Left', '@middle|Middle', '@right|Right'][(i + 2) % 3],
    ),
  ),
};
