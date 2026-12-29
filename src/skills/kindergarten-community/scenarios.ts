// English teaching examples. The first example is reserved for Koda's demonstration.
// A card pairs one or more shared pictures with an optional spoken caption.
export interface Card {
  pictures: string[];
  label: string;
  /** A square of road on a route: it is walked on, never read aloud. */
  road?: boolean;
}
export interface Scene {
  prompt: string;
  model: Card;
  choices: Card[];
  // Indexes in the authored choices, translated to screen positions after shuffling.
  path: number[];
  /** The whole week or year in order, on show while the child learns it. */
  strip?: Card[];
  key?: Card[];
}
const names: Record<string, string> = {
  'pencil-middle': 'Pencil',
  'carrot-middle': 'Carrot',
  'carrot-big': 'Big carrot',
  'carrot-small': 'Small carrot',
  'tree-small': 'Small tree',
  'tree-big': 'Big tree',
  'flower-small': 'Small flower',
  'flower-middle': 'Medium flower',
  'flower-big': 'Big flower',
  'triangle-green': 'Green triangle',
  'circle-red': 'Red circle',
  'square-blue': 'Blue square',
  'egg-cracked': 'Cracked egg',
  'apple-bitten': 'Bitten apple',
  counter: 'Coin',
  police: 'Police officer',
  'fire-station': 'Fire station',
  'home-float': 'Floating home',
  'home-stilts': 'House on stilts',
  'home-tent': 'Tent',
  'red-envelope': 'Red envelope',
  stall: 'Fruit stall',
  bakery: 'Bakery',
  school: 'School',
  'tree-middle': 'Tree',
  'bin-green': 'Bin',
  'kit-calendar': 'Calendar',
  'kit-camera': 'Camera',
  'kit-globe': 'Globe',
  'note-100': '100 riels',
  'note-500': '500 riels',
  'note-1000': '1,000 riels',
  angkor: 'Angkor Wat',
  eiffel: 'Eiffel Tower',
  pyramid: 'Pyramid',
  cambodia: 'Cambodia',
  vietnam: 'Vietnam',
  japan: 'Japan',
};
export function card(value: string): Card {
  const [art, caption] = value.split('|');
  const pictures = art ? art.split('+') : [];
  const label =
    caption ?? pictures.map((p) => names[p] ?? p.replace('-above', ' from above').replaceAll('-', ' ')).join(' and ');
  return { pictures, label: label.charAt(0).toUpperCase() + label.slice(1) };
}
function ask(prompt: string, model: string, right: string, ...others: string[]): Scene {
  return { prompt, model: card(model), choices: [right, ...others].map(card), path: [0] };
}
const order = (prompt: string, ...items: string[]) => ({
  prompt,
  model: card(''),
  choices: items.map(card),
  path: items.map((_, i) => i),
});
const spot = (prompt: string, items: string[], ...path: number[]): Scene => ({
  prompt,
  model: card(''),
  choices: items.map(card),
  path,
});
/**
 * A walk along the road on a 3 by 3 map, one square at a time. `#` is a road square.
 * The map is never shuffled: the road has to join up.
 */
const walk = (prompt: string, cells: string[], ...path: number[]): Scene => ({
  prompt,
  model: card(''),
  choices: cards(cells),
  path,
});
const cards = (cells: string[]): Card[] =>
  cells.map((cell, i) => (cell === '#' ? { pictures: [], label: 'Road ' + (i + 1), road: true } : { ...card(cell) }));
const buildings = ['stall', 'bakery', 'school'];
const keys = ['circle-red', 'square-blue', 'triangle-green'];
function mapKey(destination: number, symbols: string[]): Scene {
  const places = buildings.map(card);
  return {
    ...spot(
      ['Find the fruit stall on the map.', 'Find the bakery on the map.', 'Find the school on the map.'][destination],
      symbols,
      destination,
    ),
    key: places,
  };
}
const above = (items: string[], prompt: string) =>
  items.map((item) =>
    ask(
      prompt,
      item,
      ...([item, ...items.filter((x) => x !== item).slice(0, 2)].map((p) => p + '-above') as [string, ...string[]]),
    ),
  );
const days = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
const months = 'January February March April May June July August September October November December'.split(' ');
// One picture for each day and month, so a child who cannot read yet still knows which is which.
const weekArt = 'book drum kite swim cake stall sleep'.split(' ');
const yearArt = 'party-hat lantern kite bucket umbrella frog mango fish bag pencil-middle boat gift'.split(' ');
const calendar = (list: string[], art: string[]) => list.map((name, i) => card(art[i] + '|' + name));
const week = calendar(days, weekArt);
const year = calendar(months, yearArt);
const roles = ['pan+spoon|Maker', 'bag+counter|Buyer'];
const kind = ['kit-camera|Fact', 'happy|Opinion'];
const needs = ['heart|Need', 'star|Want'];
const deals = ['gift|Goods', 'clap|Service'];
const sort = (labels: string[], rows: [string, string, number][]) =>
  rows.map(([prompt, pic, n]) => ask(prompt, pic, labels[n], labels[1 - n]));
const saving = ['jar|Save', 'bag|Spend'];
const nature = ['tree-middle|Nature', 'driver|People'];
const water = ['river', 'lake', 'sea'];
export const examples: Record<string, Scene[]> = {
  helpers: [
    ask('Who bakes bread?', 'bread', 'baker', 'teacher', 'driver'),
    ask('Who teaches a class?', 'school', 'teacher', 'farmer', 'firefighter'),
    ask('Who drives the bus?', 'bus', 'driver', 'doctor', 'baker'),
    ask('Who grows mangoes?', 'mango', 'farmer', 'police', 'teacher'),
    ask('Who helps us when we are sick?', 'bed', 'doctor', 'driver', 'farmer'),
    ask('Who puts out a fire?', 'fire', 'firefighter', 'baker', 'teacher'),
    ask('Who keeps the road safe?', 'car', 'police', 'baker', 'doctor'),
  ],
  tools: [
    ask('Give the driver a vehicle for the class.', 'driver', 'bus', 'pan', 'book'),
    ask('Give the baker a tool for baking cake.', 'baker', 'pan', 'bus', 'net'),
    ask('Give the teacher something to write with.', 'teacher', 'pencil-middle', 'bucket', 'pan'),
    ask('Give the farmer a tool to carry water.', 'farmer', 'bucket', 'pencil-middle', 'book'),
    ask('Give the firefighter a tool to climb up high.', 'firefighter', 'ladder-middle|Ladder', 'pencil-middle', 'pan'),
    ask('Give the teacher a story to read.', 'teacher', 'book', 'net', 'ladder-middle|Ladder'),
  ],
  places: [
    ask('Find the fruit stall.', 'mango', 'stall', 'bakery', 'school'),
    ask('Find the bakery.', 'bread', 'bakery', 'stall', 'hospital'),
    ask('Find the school.', 'teacher', 'school', 'bakery', 'fire-station'),
    ask('Find the hospital.', 'doctor', 'hospital', 'school', 'stall'),
    ask('Find the fire station.', 'firefighter', 'fire-station', 'hospital', 'bakery'),
  ],
  town: [
    ask('Put the tall buildings in the city.', 'city', 'city+bus|City', 'farm+goat|Countryside'),
    ask('Where do these field crops belong?', 'carrot-big+carrot-small', 'farm|Farm fields', 'city|City towers'),
    ask('Match the bus to the busy city.', 'bus', 'city|City towers', 'farm|Farm fields'),
    ask('Find a field for the goats.', 'goat+goat', 'farm|Farm fields', 'city|City towers'),
    ask('Where do many cars drive?', 'car+van', 'city|City towers', 'farm|Farm fields'),
  ],
  destination: [
    ask('Where can we buy a mango?', 'mango', 'stall', 'school', 'hospital'),
    ask('Where can we buy fresh bread?', 'bread', 'bakery', 'fire-station', 'school'),
    ask('Where do we go for class?', 'bag', 'school', 'stall', 'bakery'),
    ask('Where do we go when we are very sick?', 'bed', 'hospital', 'bakery', 'stall'),
    ask('Where can we buy fresh oranges?', 'orange', 'stall', 'hospital', 'fire-station'),
    ask('Where do firefighters keep their truck?', 'firefighter', 'fire-station', 'bakery', 'stall'),
  ],
  help: [
    ask('I feel sick. Who can help me?', 'sad', 'doctor', 'driver', 'baker'),
    ask('I see a fire. Who can help me?', 'fire', 'firefighter', 'farmer', 'baker'),
    ask('I am lost in the street. Who can help me?', 'scared', 'police', 'baker', 'farmer'),
    ask('I want to learn to read. Who can help me?', 'book', 'teacher', 'driver', 'firefighter'),
    ask('I need a ride to school. Who can help me?', 'school', 'driver', 'farmer', 'baker'),
    ask('I want to grow carrots. Who can help me?', 'carrot-middle', 'farmer', 'driver', 'police'),
  ],
  turns: [
    ['fox', 'rabbit', 'frog'],
    ['cat', 'duck', 'fox'],
    ['dog', 'cat', 'rabbit'],
    ['frog', 'duck', 'dog'],
    ['rabbit', 'goat', 'cat'],
    ['duck', 'fox', 'goat'],
  ].map(([a, b, c]) => ask('Who still needs a turn?', a + '+' + b, c, a, b)),
  rules: [
    ask('What happens if everyone talks at once?', 'teacher', 'drum+drum+drum|Too loud to hear', 'read|Everyone can hear'),
    ask('What happens if nobody puts toys away?', 'ball+kite', 'ball+kite+drum|Toys on the floor', 'shelf|A tidy shelf'),
    ask('What happens if nobody waters the plant?', 'flower-big', 'flower-wilted|It wilts', 'flower-big|It blooms'),
    ask('What happens when we listen one at a time?', 'teacher', 'read|Everyone can hear', 'drum+drum+drum|Too loud to hear'),
    ask('What happens when we put toys away?', 'ball+kite+drum', 'shelf|A tidy shelf', 'ball+kite+drum|Toys on the floor'),
    ask('What happens when we water the plant?', 'bucket', 'flower-big|It blooms', 'flower-wilted|It wilts'),
  ],
  leader: [
    ask('Who is in charge of the bakery?', 'bakery', 'baker', 'teacher', 'driver'),
    ask('Who is in charge of our class?', 'school', 'teacher', 'baker', 'police'),
    ask('Who is in charge on the bus?', 'bus', 'driver', 'farmer', 'doctor'),
    ask('Who is in charge on the farm?', 'farm', 'farmer', 'firefighter', 'teacher'),
    ask('Who is in charge when there is a fire?', 'fire', 'firefighter', 'baker', 'driver'),
  ],
  care: [
    ask('Put the storybook back.', 'book', 'shelf', 'bin-green', 'pan'),
    ask('Put the apple core in the food bin.', 'apple-core', 'bin-green', 'shelf', 'bed'),
    ask('Put the soup spoon back with the dishes.', 'spoon', 'plate', 'bed', 'book'),
    ask('Put the pencil back in the bag.', 'pencil-middle', 'bag', 'bin-green', 'plate'),
    ask('Put the banana peel in the food bin.', 'banana|Banana peel', 'bin-green', 'shelf', 'bag'),
  ],
  vote: [
    ['ball', 'kite', 'abbaa'],
    ['drum', 'book', 'baaba'],
    ['kite', 'drum', 'aabab'],
    ['book', 'ball', 'baaab'],
    ['mango', 'apple', 'ababa'],
    ['cat', 'dog', 'bbaaa'],
    ['banana', 'orange', 'aabba'],
  ].map(([a, b, votes]) =>
    ask(
      'Which choice got more votes?',
      [...votes].map((v) => (v === 'a' ? a : b)).join('+') + '|Class votes',
      a,
      b,
    ),
  ),
  fair: [
    ask('How can two friends share one ball?', 'ball', 'clock|Take turns', 'shelf|Put it away'),
    ask('How can two friends share two mangoes equally?', 'mango+mango', 'mango|One each', 'mango+mango|Both for one'),
    ask('Two friends want different games. How can they both play?', 'kite+ball', 'clock|Play each in turn', 'bed|Play nothing'),
    ask('How can everyone help pick our class song?', 'drum', 'clap|Each gets a vote', 'key|One friend decides'),
    ask('Two friends want the last bread. What is fair?', 'bread', 'plate+plate|Cut it for both', 'bag|One takes it home'),
    ask('Two friends want to go first. What is fair?', 'seesaw', 'dice|Roll to see who starts', 'drum|The loudest goes first'),
  ],
  position: [
    spot('Tap the friend between the others.', ['fox', 'rabbit', 'frog'], 1),
    spot('Tap the friend on the left.', ['duck', 'frog', 'cat'], 0),
    spot('Tap the friend on the right.', ['fox', 'dog', 'duck'], 2),
    spot('Tap the friend next to the rabbit.', ['rabbit', 'cat', 'frog'], 1),
    spot('Tap the friend between the others.', ['dog', 'fox', 'cat'], 1),
    spot('Tap the friend on the left.', ['goat', 'cat', 'dog'], 0),
    spot('Tap the friend on the right.', ['frog', 'duck', 'rabbit'], 2),
    spot('Tap the friend next to the rabbit.', ['duck', 'fox', 'rabbit'], 1),
  ],
  above: above([...buildings, 'lake', 'mountain'], 'Which view shows this place from above?'),
  key: [
    mapKey(1, keys),
    mapKey(0, [keys[1], keys[2], keys[0]]),
    mapKey(2, [keys[2], keys[0], keys[1]]),
    mapKey(1, [keys[2], keys[1], keys[0]]),
    mapKey(2, [keys[0], keys[1], keys[2]]),
    mapKey(0, [keys[2], keys[0], keys[1]]),
  ],
  route: [
    walk('Follow the road from the school to the bakery.', ['school', '#', 'stall', 'tree-middle', '#', 'lake', 'hill', '#', 'bakery'], 0, 1, 4, 7, 8),
    walk('Follow the road from the bakery to the fruit stall.', ['tree-middle', '#', 'stall', 'lake', '#', 'hill', 'bakery', '#', 'school'], 6, 7, 4, 1, 2),
    walk('Follow the road from the fruit stall to the school.', ['stall', 'tree-middle', 'bakery', '#', '#', '#', 'lake', 'hill', 'school'], 0, 3, 4, 5, 8),
    walk('Follow the road from the school to the fruit stall.', ['hill', 'lake', 'stall', '#', '#', '#', 'school', 'tree-middle', 'bakery'], 6, 3, 4, 5, 2),
    walk('Follow the road from the bakery to the school.', ['school', 'lake', 'bakery', '#', 'tree-middle', '#', '#', '#', '#'], 2, 5, 8, 7, 6, 3, 0),
  ],
  compass: ['north', 'south', 'east', 'west', 'north'].map((d, i) =>
    spot(
      'Go ' + d + ' from the mango.',
      ['tree-middle', 'bakery', 'school', 'bus'].map((_, j) => ['tree-middle', 'bakery', 'school', 'bus'][(i + j) % 4]),
      [0, 3, 2, 1, 0][i],
    ),
  ),
  draw: [
    spot('Join the tree, school and bakery in order.', ['tree-middle', 'school', 'bakery', 'stall'], 0, 1, 2),
    spot('Join the bakery, tree and fruit stall in order.', ['bakery', 'tree-middle', 'stall', 'school'], 0, 1, 2),
    spot('Join the school, fruit stall and tree in order.', ['school', 'stall', 'tree-middle', 'bakery'], 0, 1, 2),
    spot('Join the fruit stall, bakery and school in order.', ['stall', 'bakery', 'school', 'tree-middle'], 0, 1, 2),
    spot('Join the hospital, school and tree in order.', ['hospital', 'school', 'tree-middle', 'bakery'], 0, 1, 2),
  ],
  land: [
    ask('Which is a tall mountain?', '', 'mountain', 'hill', 'plain'),
    ask('Find the low round hill.', '', 'hill', 'mountain', 'plain'),
    ask('Find the flat plain.', '', 'plain', 'hill', 'mountain'),
    ask('Which peak rises highest?', '', 'mountain', 'hill', 'plain'),
    ask('Which land has no high part?', '', 'plain', 'mountain', 'hill'),
  ],
  water: [
    ask('Find the river flowing through land.', '', 'river', 'lake', 'sea'),
    ask('Which water has land all around it?', '', 'lake', 'river', 'sea'),
    ask('Find the wide open sea.', '', 'sea', 'river', 'lake'),
    ask('Which is a long narrow river?', '', 'river', 'sea', 'lake'),
    ask('Find the round lake.', '', 'lake', 'sea', 'river'),
  ],
  nature: sort(nature, [
    ['Who made the bus?', 'bus', 1],
    ['Where does this rock come from?', 'rock', 0],
    ['Who built the school?', 'school', 1],
    ['Where does this mountain come from?', 'mountain', 0],
    ['Who made this chair?', 'chair', 1],
    ['Where does this river come from?', 'river', 0],
  ]),
  terrain: above([...water, 'hill', 'mountain'], 'Match the picture to its map.'),
  home: [
    ask('Which home floats on the lake?', 'lake', 'home-float', 'home-stilts', 'home-tent'),
    ask('Which home stands high above the wet ground?', 'river', 'home-stilts', 'farm|Farmhouse', 'home-tent'),
    ask('Which home fits many families in a busy city?', 'bus', 'city|Tall apartments', 'home-tent', 'farm|Farmhouse'),
    ask('Which home can we fold up and carry?', 'bag', 'home-tent', 'home-stilts', 'city|Tall apartments'),
    ask('Which home is next to the crops?', 'carrot-middle', 'farm|Farmhouse', 'city|Tall apartments', 'home-float'),
    ask('Which home is built from snow?', '', 'igloo', 'home-tent', 'home-stilts'),
  ],
  needs: sort(needs, [
    ['Is drinking water a need or a want?', 'cup|Drinking water', 0],
    ['Is a new toy a need or a want?', 'yo-yo', 1],
    ['Is food a need or a want?', 'bread', 0],
    ['Is a party hat a need or a want?', 'party-hat', 1],
    ['Is sleep a need or a want?', 'sleep', 0],
    ['Is an ice cream a need or a want?', 'ice-cream', 1],
  ]),
  enough: [
    ['rabbit', 'apple', 2, 1],
    ['duck', 'fish', 3, 2],
    ['dog', 'ball', 3, 1],
    ['fox', 'mango', 2, 2],
    ['cat', 'fish', 3, 2],
    ['rabbit', 'carrot-middle', 3, 1],
  ].map(([friend, item, n, m]) => {
    const missing = Number(n) - Number(m);
    return ask(
      'How many more for one each?',
      [...Array(n).fill(friend), ...Array(m).fill(item)].join('+') + '|One each',
      ...([missing, ...[0, 1, 2].filter((x) => x !== missing)].map((x) => 'number-' + x) as [string, ...string[]]),
    );
  }),
  goods: sort(deals, [
    ['We buy a loaf of bread.', 'bread', 0],
    ['We pay for a bus ride.', 'bus', 1],
    ['We buy a hat.', 'hat', 0],
    ['We pay for a music lesson.', 'teacher+drum', 1],
    ['We buy a kite.', 'kite', 0],
    ['We pay the doctor for a check-up.', 'doctor', 1],
  ]),
  roles: sort(roles, [
    ['The baker makes a cake.', 'baker+cake', 0],
    ['The teacher pays for bread.', 'teacher+bread', 1],
    ['The farmer grows carrots.', 'farmer+carrot-middle', 0],
    ['The driver buys a mango.', 'driver+mango', 1],
    ['The baker bakes bread.', 'baker+bread', 0],
    ['The doctor buys a cake.', 'doctor+cake', 1],
  ]),
  trade: [
    ask('Trade the mango for a book.', 'mango', 'book', 'note-100', 'ball'),
    ask('Pay exactly five hundred riels.', 'mango|500 riels', 'note-500', 'note-100', 'note-1000'),
    ask('Trade the ball for a kite.', 'ball', 'kite', 'book', 'note-100'),
    ask('Pay exactly one thousand riels.', 'bread|1,000 riels', 'note-1000', 'note-100', 'note-500'),
    ask('Pay exactly one hundred riels.', 'carrot-middle|100 riels', 'note-100', 'note-500', 'note-1000'),
    ask('Trade the hat for a drum.', 'hat', 'drum', 'kite', 'note-500'),
  ],
  save: sort(saving, [
    ['Keep a coin for a kite next week.', 'counter+kite', 0],
    ['Buy a mango now.', 'counter+mango', 1],
    ['Keep two coins for a book later.', 'counter+counter+book', 0],
    ['Pay for bread today.', 'counter+bread', 1],
    ['Keep a coin for a ball next month.', 'counter+ball', 0],
    ['Buy an ice cream now.', 'counter+ice-cream', 1],
  ]),
  jobs: [
    ask('Whose job uses an oven?', 'cake', 'baker', 'driver', 'doctor'),
    ask('Whose job includes reading to a class?', 'book', 'teacher', 'farmer', 'baker'),
    ask('Whose job is taking passengers to town?', 'bus', 'driver', 'teacher', 'doctor'),
    ask('Whose job includes harvesting fruit?', 'stall', 'farmer', 'driver', 'police'),
    ask('Whose job is listening to your heart?', 'heart', 'doctor', 'baker', 'farmer'),
    ask('Whose job is putting out fires?', 'fire', 'firefighter', 'teacher', 'driver'),
  ],
  days: days.map((day, i) => ({
    prompt: 'Start with ' + day + ' and put the days in order.',
    model: card(''),
    choices: [0, 1, 2].map((j) => week[(i + j) % 7]),
    path: [0, 1, 2],
    strip: week,
  })),
  months: months.map((month, i) => ({
    prompt: 'Which month comes after ' + month + '?',
    model: year[i],
    choices: [1, 2, 11].map((j) => year[(i + j) % 12]),
    path: [0],
    strip: year,
  })),
  before: [
    order('Show how an apple gets eaten.', 'apple', 'apple-bitten', 'apple-core'),
    order('Show how the flower grows.', 'flower-small', 'flower-middle', 'flower-big'),
    order('Show how the chick hatches.', 'egg', 'egg-cracked', 'chick'),
    order('Show how the tree grows.', 'tree-small', 'tree-middle', 'tree-big'),
    order('Build the tower up.', 'stack-1|One block', 'stack-2|Two blocks', 'stack-3|Three blocks'),
  ],
  homeTime: [
    ask('Which light uses electricity?', 'bed', 'lamp|Electric lamp', 'lantern|Candle lantern'),
    ask('Which can show a school video?', 'teacher', 'phone', 'book'),
    ask('Which could light a home before electricity?', 'bed', 'lantern|Candle lantern', 'lamp|Electric lamp'),
    ask('What could we read before phones existed?', 'school', 'book', 'phone'),
    ask('What could carry water before taps?', 'river', 'bucket', 'lamp|Electric lamp'),
  ],
  travelTime: [
    ask('Which could send news before phones?', 'letter+phone', 'letter', 'phone'),
    ask('Which can make a video call today?', 'teacher', 'phone', 'letter'),
    ask('Which did people use before motors?', 'river', 'boat|Rowboat', 'bus|Motor bus'),
    ask('Which uses a motor to move on a road?', 'city', 'car', 'boat|Rowboat'),
    ask('Which can we use to talk to a friend far away right now?', 'kit-globe', 'phone', 'letter'),
  ],
  timeline: [
    order('Show our day from morning to night.', 'sun|Wake up', 'school|Go to class', 'moon|Go to bed'),
    order('Bake a cake from start to finish.', 'egg|Get eggs', 'egg-cracked|Crack eggs', 'cake|Bake the cake'),
    order('Take the mango from farm to meal.', 'farm|Grow', 'stall|Sell', 'eat|Eat'),
    order('Put the trip in order.', 'bag|Pack', 'bus|Ride', 'school|Arrive'),
    order('Send a letter from start to finish.', 'pencil-middle|Write', 'letter|Send', 'read|Read'),
  ],
  flags: [
    ask('Which flag shows Angkor Wat?', 'angkor', 'cambodia', 'japan', 'vietnam'),
    ask('Which flag shows a red sun?', 'circle-red', 'japan', 'cambodia', 'vietnam'),
    ask('Which flag has one yellow star?', 'star', 'vietnam', 'japan', 'cambodia'),
    ask('Find the flag of Cambodia.', '', 'cambodia', 'vietnam', 'japan'),
    ask('Find the flag of Japan.', '', 'japan', 'vietnam', 'cambodia'),
  ],
  famous: [
    ask('Find Angkor Wat in Cambodia.', 'cambodia', 'angkor', 'pyramid', 'eiffel'),
    ask('Find a pyramid in Egypt.', 'kit-globe', 'pyramid', 'angkor', 'eiffel'),
    ask('Find the Eiffel Tower in France.', 'kit-globe', 'eiffel', 'angkor', 'pyramid'),
    ask('Which place was built from iron?', '', 'eiffel', 'pyramid', 'angkor'),
    ask('Which place is on the flag of Cambodia?', 'cambodia', 'angkor', 'eiffel', 'pyramid'),
    ask('Which place stands in the desert?', 'sun', 'pyramid', 'eiffel', 'angkor'),
  ],
  newYear: [
    ask('What can we splash at Khmer New Year?', 'cambodia', 'bucket|Water', 'book', 'bed'),
    ask('Find an envelope for a Lunar New Year gift.', 'lantern', 'red-envelope', 'kite', 'pan'),
    ask('What helps us count down to midnight?', 'moon', 'clock', 'book', 'umbrella'),
    ask('Find a temple to visit for Khmer New Year.', 'cambodia', 'angkor', 'city', 'school'),
    ask('What can we wear to a New Year party?', 'balloon', 'party-hat', 'pan', 'bucket'),
  ],
  festivals: [
    ask('What shines at a lantern festival?', 'moon', 'lantern', 'mango', 'ball'),
    ask('What could a farmer share at harvest?', 'farm', 'carrot-middle', 'bed', 'bus'),
    ask('What floats in a Cambodian Water Festival race?', 'river', 'boat', 'car', 'kite'),
    ask('Which light can we carry in the dark?', 'moon', 'lantern', 'kite', 'mango'),
    ask('Which pair shows food for a family meal?', 'kit-globe', 'soup+bread|Soup and bread', 'drum+ball|Music and games'),
  ],
  culture: [
    ask('Which can we wear in the sun?', 'sun', 'hat', 'soup', 'bread'),
    ask('Which food can we share in bowls?', 'bowl', 'soup', 'hat', 'sock'),
    ask('Which two things are both clothing?', 'bag', 'hat+sock', 'mango+hat', 'bread+mango'),
    ask('Which two foods grow on trees?', 'tree-middle', 'mango+apple', 'hat+apple', 'soup+sock'),
    ask('What can we wear on our feet?', '', 'shoe', 'hat', 'bread'),
  ],
  people: [
    ask('Wangari Maathai planted many trees. What can birds make there?', 'tree-big', 'nest|A home', 'boat', 'cake'),
    ask('Louis Braille made books with raised dots. How do we read them?', 'book', 'clap|With our hands', 'drum|With our ears'),
    ask('Malala helps girls go to school. What can they do there?', 'school', 'read|Learn to read', 'sleep|Go to sleep'),
    ask('Jane Goodall learned about chimps. How did she do it?', 'tree-big', 'kit-camera|She watched them', 'net|She caught them'),
    ask('Vann Molyvann planned new places in Cambodia. What did he plan?', 'cambodia', 'city|Buildings', 'cake', 'boat'),
    ask('Katherine Johnson did the math for a trip into space. Where did people land?', 'star', 'moon', 'sea', 'farm'),
  ],
  photo: [
    ask('What is the cat beside?', 'cat+ball', 'ball', 'kite', 'cup'),
    ask('What fruit can you see?', 'stall+mango', 'mango', 'apple', 'banana'),
    ask('What is next to the bus?', 'bus+school', 'school', 'bakery', 'tree-middle'),
    ask('How many birds can you see?', 'bird+bird', 'number-2', 'number-1', 'number-3'),
    ask('What is the dog beside?', 'dog+kite', 'kite', 'ball', 'drum'),
    ask('How many birds can you see?', 'bird+bird+bird', 'number-3', 'number-2', 'number-1'),
  ],
  fact: sort(kind, [
    ['There are two apples.', 'apple+apple', 0],
    ['Mangoes are the tastiest fruit.', 'mango', 1],
    ['The bus has wheels.', 'bus', 0],
    ['Kites are the most fun.', 'kite', 1],
    ['The book is blue.', 'book', 0],
  ]),
  source: [
    ask('Which helps us check the date?', 'school', 'kit-calendar', 'clock', 'cup'),
    ask('Which helps us check the time?', 'bus', 'clock', 'kit-globe', 'kit-calendar'),
    ask('Which helps us find a country?', 'cambodia', 'kit-globe', 'clock', 'kit-camera'),
    ask('Who could tell us how this bread was made?', 'bread', 'baker', 'driver', 'teacher'),
    ask('Who could tell us how mangoes grow?', 'mango', 'farmer', 'police', 'driver'),
    ask('Which helps us see what a place looked like?', 'city', 'kit-camera', 'clock', 'cup'),
  ],
  ask: [
    ask('Ask about the number of birds.', 'bird+bird', 'number-2|How many?', 'clock|What time?'),
    ask('Ask about the bus departure time.', 'bus', 'clock|What time?', 'counter|How much?'),
    ask('Ask about the price of a mango.', 'mango', 'counter|How much?', 'kit-globe|Where?'),
    ask('Ask about the school location.', 'school', 'kit-globe|Where?', 'clock|What time?'),
    ask('Ask about the price of a kite.', 'kite', 'counter|How much?', 'clock|What time?'),
    ask('Ask about the number of apples.', 'apple+apple+apple', 'number-2|How many?', 'kit-globe|Where?'),
  ],
  check: [
    ['book', 'bus', 'apple'],
    ['bird', 'tree-middle', 'flower-big'],
    ['kite', 'ball', 'drum'],
    ['mango', 'cup', 'banana'],
    ['cat', 'fish', 'dog'],
    ['hat', 'book', 'shoe'],
  ].map(([a, b, c]) =>
    ask(
      'What appears in both pictures?',
      (b === 'bus' || b === 'ball' ? [a, b, b, c] : [b, a, c, b]).join('+') + '|Two pictures',
      b,
      a,
      c,
    ),
  ),
};
