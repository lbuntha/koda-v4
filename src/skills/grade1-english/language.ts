import { choose, sentence, sorts, split, type Row, type Topic } from './rows';

/* Units 9 to 16: listen, find proof, learn words, build sentences, write. */
const T = (kind: Topic['kind'], title: string, goal: string, ask: string, help: string, rows: Row[], more: Partial<Topic> = {}): Topic => ({
  kind, title, goal, ask, help, rows, hear: true, ...more,
});
const quiet = { hear: false };

/** One story serves two units: each lesson listens or looks for something else. A choice is `right/wrong/wrong`. */
interface Story {
  text: string[];
  scene: string;
  who: string;
  where: string;
  order: string;
  problem: string;
  fix: string;
  trait: string;
  why: [ask: string, choices: string];
  speaker: [ask: string, choices: string];
  feel: [ask: string, choices: string];
  /** The line that shows the lesson, by its place in the text. */
  lesson: [ask: string, line: number];
}
export const STORIES: readonly Story[] = [
  {
    text: ['Dara took a kite to the hill.', 'The wind pulled it into a tall tree.', '“Oh no!” said Dara.', 'A farmer came with a ladder.', 'Dara climbed down with the kite and gave a big smile.'],
    scene: 'kite', who: '*boy:Dara/*queen:A queen/*nurse:A nurse', where: '*hill:On a hill/*sea:At sea/*school:At school',
    order: '*kite:Dara flies a kite/*tree-big:The kite is stuck/*ladder-big:A farmer brings a ladder',
    problem: 'The kite was stuck./The kite was wet./The farmer was lost.', fix: 'They used a ladder./They bought a new kite./They cut down the tree.',
    trait: 'The farmer is helpful./The farmer is sleepy./The farmer is angry.', why: ['Why did the kite get stuck?', 'The wind pulled it./The farmer took it./Dara lost it at home.'],
    speaker: ['Who said, “Oh no!”?', '*boy:Dara/*farmer:The farmer'], feel: ['How did Dara feel at the end?', 'happy/angry/scared'], lesson: ['Which line shows someone helping?', 3],
  },
  {
    text: ['Mouse found some corn on the farm.', 'It was too big to carry.', '“Can you help me?” asked Mouse.', 'Goat pushed and Mouse pulled.', 'They ate the corn together.'],
    scene: 'corn', who: '*mouse:Mouse/*cat:Cat/*hen:Hen', where: '*farm:On a farm/*boat:On a boat/*city:In the city',
    order: '*corn:Mouse finds corn/*goat:Goat helps/*bowl:They eat',
    problem: 'The corn was too big./The corn was too hot./The corn was too old.', fix: 'Goat helped Mouse./Mouse went to sleep./Mouse ran away.',
    trait: 'Goat is kind./Goat is mean./Goat is lost.', why: ['Why did Mouse ask for help?', 'The corn was too big to carry./Mouse was asleep./Goat was sad.'],
    speaker: ['Who said, “Can you help me?”', '*mouse:Mouse/*goat:Goat'], feel: ['How did Mouse feel at the end?', 'glad/cross/lonely'], lesson: ['Which line shows that they shared?', 4],
  },
  {
    text: ['Rabbit hid in her burrow.', 'She heard a loud bang in the sky.', '“It is only a storm,” said Turtle.', 'Turtle sat with her until it stopped.', 'Rabbit came out and hugged Turtle.'],
    scene: 'storm', who: '*rabbit:Rabbit/*lion:Lion/*duck:Duck', where: '*burrow:In a burrow/*bus:On a bus/*shelf:On a shelf',
    order: '*storm:There is a loud bang/*turtle:Turtle sits with Rabbit/*rabbit:Rabbit comes out',
    problem: 'Rabbit was scared./Rabbit was hungry./Rabbit was too hot.', fix: 'Turtle stayed with her./Turtle ran away./Rabbit moved house.',
    trait: 'Turtle is calm./Turtle is noisy./Turtle is rude.', why: ['Why did Rabbit hide?', 'She heard a loud bang./She lost her hat./She wanted to nap.'],
    speaker: ['Who said, “It is only a storm”?', '*turtle:Turtle/*rabbit:Rabbit'], feel: ['How did Rabbit feel when she hid?', 'scared/proud/bored'], lesson: ['Which line shows Turtle being a good friend?', 3],
  },
  {
    text: ['Bopha made soup in the kitchen.', 'She put in too much salt.', '“This needs more water,” said Grandpa.', 'Bopha added water and tasted it again.', 'Now the soup was just right.'],
    scene: 'soup', who: '*girl:Bopha/*doctor:A doctor/*driver:A driver', where: '*pot:In the kitchen/*forest:In the forest/*pond:At the pond',
    order: '*soup:Bopha makes soup/*water:She adds water/*bowl:The soup is just right',
    problem: 'The soup was too salty./The soup was too cold./The pot was too small.', fix: 'She added water./She added salt./She made a cake.',
    trait: 'Bopha keeps trying./Bopha gives up./Bopha tells lies.', why: ['Why did the soup taste bad?', 'It had too much salt./It had no pot./Grandpa ate it.'],
    speaker: ['Who said, “This needs more water”?', '*farmer:Grandpa/*girl:Bopha'], feel: ['How did Bopha feel at the end?', 'proud/scared/angry'], lesson: ['Which line shows Bopha trying again?', 3],
  },
  {
    text: ['A small boat was out at sea.', 'The night was very dark.', '“I cannot see the land!” said the sailor.', 'A girl on the hill waved a bright lamp.', 'The boat came safely home.'],
    scene: 'moon', who: '*girl:A girl with a lamp/*teacher:A teacher/*baker:A baker', where: '*sea:At sea/*farm:On a farm/*desert:In a desert',
    order: '*moon:It gets dark/*lamp-on:A girl waves a lamp/*boat:The boat comes home',
    problem: 'It was too dark to see./The boat was too slow./The lamp was too hot.', fix: 'The girl waved a lamp./The girl went to bed./The sailor went to sleep.',
    trait: 'The girl is clever./The girl is lazy./The girl is unkind.', why: ['Why could the sailor not see the land?', 'The night was dark./The sun was bright./He shut his eyes.'],
    speaker: ['Who said, “I cannot see the land!”?', '*boat:The sailor/*girl:The girl'], feel: ['How did the sailor feel in the dark?', 'worried/sleepy/silly'], lesson: ['Which line shows the girl helping?', 3],
  },
  {
    text: ['Monkey had ten bananas in the forest.', 'Elephant had none.', '“I am so hungry,” said Elephant.', 'Monkey gave him five bananas.', 'Then they sat and ate side by side.'],
    scene: 'banana', who: '*monkey:Monkey/*frog:Frog/*bird:Bird', where: '*forest:In a forest/*school:At school/*igloo:In the snow',
    order: '*banana:Monkey has bananas/*elephant:Elephant is hungry/*gift:Monkey gives him some',
    problem: 'Elephant had no food./Elephant had no home./Monkey had no friends.', fix: 'Monkey shared his bananas./Monkey hid his bananas./Elephant took them all.',
    trait: 'Monkey is generous./Monkey is greedy./Monkey is shy.', why: ['Why was Elephant hungry?', 'He had no bananas./He ate too much./He was too tall.'],
    speaker: ['Who said, “I am so hungry”?', '*elephant:Elephant/*monkey:Monkey'], feel: ['How did Elephant feel at the end?', 'thankful/cross/afraid'], lesson: ['Which line shows sharing?', 3],
  },
  {
    text: ['Sok lost his key at the market.', 'He looked under every stall.', '“Did you drop this?” asked a police officer.', 'She held up a small key.', 'Sok thanked her and ran home.'],
    scene: 'key', who: '*boy:Sok/*firefighter:A firefighter/*farmer:A farmer', where: '*stall:At the market/*hospital:At the hospital/*lake:At the lake',
    order: '*key:Sok loses his key/*police:An officer finds it/*home-stilts:Sok goes home',
    problem: 'Sok lost his key./Sok lost his shoe./Sok lost his dog.', fix: 'An officer found it./He made a new one./He broke the door.',
    trait: 'The officer is honest./The officer is careless./The officer is silly.', why: ['Why did Sok look under every stall?', 'He had lost his key./He wanted a snack./He was playing a game.'],
    speaker: ['Who said, “Did you drop this?”', '*police:The officer/*boy:Sok'], feel: ['How did Sok feel when he lost the key?', 'worried/proud/sleepy'], lesson: ['Which line shows good manners?', 4],
  },
  {
    text: ['Snail and Horse had a race by the river.', 'Horse was far in front, so he lay down for a nap.', '“I will not stop,” said Snail.', 'Snail went on and on.', 'She won before Horse woke up.'],
    scene: 'grass', who: '*snail:Snail/*camel:Camel/*pig:Pig', where: '*river:By a river/*bakery:At a bakery/*city:In the city',
    order: '*horse:Horse runs in front/*sleep:Horse has a nap/*snail:Snail wins',
    problem: 'Snail was slow./Snail was lost./Snail was hungry.', fix: 'She did not stop./She took a bus./She asked Horse to wait.',
    trait: 'Snail does not give up./Snail is fast./Snail is unkind.', why: ['Why did Horse lose?', 'He took a nap./He fell in the river./He got lost.'],
    speaker: ['Who said, “I will not stop”?', '*snail:Snail/*horse:Horse'], feel: ['How did Horse feel when he woke up?', 'surprised/hungry/proud'], lesson: ['Which line shows Snail not giving up?', 3],
  },
];
/** Two pictures of a story, or three, from `right/wrong/wrong`. */
const from = (read: (s: Story) => string | [string, string], shown = false): Row[] =>
  STORIES.map((s) => {
    const found = read(s);
    const [ask, choices] = typeof found === 'string' ? [undefined, found] : found;
    const cards = split(choices);
    return { ...(ask ? { ask } : {}), story: s.text, ...(shown ? {} : { scene: '*' + s.scene }), cards, answer: [cards[0]] };
  });

/** A page of facts. */
interface Page {
  picture: string;
  heading: string;
  text: string[];
  topic: string;
  main: string;
  detail: [ask: string, choices: string];
  proof: [ask: string, line: number];
  caption: string;
}
export const PAGES: readonly Page[] = [
  {
    picture: 'bee', heading: 'Busy Bees', text: ['Bees are helpful insects.', 'They drink from flowers.', 'They carry yellow dust to other flowers.', 'This helps new seeds grow.'],
    topic: 'bees/boats/shoes', main: 'Bees help plants./Bees are yellow./Flowers smell nice.', detail: ['What do bees drink from?', '*flower:Flowers/*cup:Cups/*river:Rivers'],
    proof: ['Which line tells how seeds get help?', 3], caption: 'A bee looks for food./A bird sits on eggs./A cat drinks milk.',
  },
  {
    picture: 'frog', heading: 'How Frogs Grow', text: ['A frog changes as it grows.', 'First it is an egg in a pond.', 'Next it is a tadpole with a tail.', 'Then it grows legs and hops on land.'],
    topic: 'frogs/buses/trees', main: 'A frog changes as it grows./Ponds are wet./Tails are long.', detail: ['What does a tadpole have?', 'a tail/a hat/two wings'],
    proof: ['Which line tells where the egg is?', 1], caption: 'A frog can hop on land./A fish swims in a bowl./A hen sits in a nest.',
  },
  {
    picture: 'camel', heading: 'Life in the Desert', text: ['Camels live in hot, dry places.', 'They can go many days without water.', 'Wide feet stop them sinking in the sand.', 'Long lashes keep sand out of their eyes.'],
    topic: 'camels/snow/kitchens', main: 'A camel’s body fits the desert./Sand is yellow./Camels are brown.', detail: ['What stops a camel sinking?', 'its wide feet/its long tail/its small ears'],
    proof: ['Which line is about eyes?', 3], caption: 'A camel walks on sand./A camel swims at sea./A cow eats grass.',
  },
  {
    picture: 'firefighter', heading: 'Firefighters at Work', text: ['Firefighters keep people safe.', 'They put out fires with water.', 'They wear thick coats and hard hats.', 'They also teach us how to stay safe.'],
    topic: 'firefighters/farmers/fish', main: 'Firefighters keep people safe./Hats are hard./Water is wet.', detail: ['What do firefighters wear?', 'thick coats/thin dresses/soft slippers'],
    proof: ['Which line tells how they stop a fire?', 1], caption: 'A firefighter wears a hard hat./A baker holds bread./A doctor helps a child.',
  },
  {
    picture: 'moon', heading: 'Our Moon', text: ['The Moon goes around the Earth.', 'It has no air and no rain.', 'It does not make its own light.', 'It shines because the Sun lights it up.'],
    topic: 'the Moon/a mango/the market', main: 'The Moon is not like the Earth./Rain is wet./Night is long.', detail: ['What does the Moon go around?', 'the Earth/a star/a tree'],
    proof: ['Which line tells why the Moon shines?', 3], caption: 'The Moon shines at night./The Sun is hot./A star is on a flag.',
  },
  {
    picture: 'mango', heading: 'From Flower to Mango', text: ['Mangoes grow on big trees.', 'First the tree has tiny flowers.', 'Then small green mangoes grow.', 'They turn soft and sweet in the hot season.'],
    topic: 'mangoes/clocks/trains', main: 'A mango grows bit by bit./Trees are big./Green is a colour.', detail: ['What comes before the mango?', '*flower:A flower/*rock:A rock/*egg:An egg'],
    proof: ['Which line tells when mangoes are sweet?', 3], caption: 'This mango is ready to eat./This carrot is orange./This nut is hard.',
  },
  {
    picture: 'elephant', heading: 'An Elephant’s Trunk', text: ['An elephant uses its trunk for many jobs.', 'It smells and breathes with it.', 'It picks up food with the tip.', 'It can spray water to keep cool.'],
    topic: 'an elephant’s trunk/a tree’s leaves/a car’s wheels', main: 'A trunk does many jobs./Elephants are grey./Water is cool.', detail: ['How does an elephant keep cool?', 'It sprays water./It wears a hat./It eats ice.'],
    proof: ['Which line tells how it eats?', 2], caption: 'An elephant has a long trunk./A mouse has a thin tail./A bird has two wings.',
  },
  {
    picture: 'angkor', heading: 'Angkor Wat', text: ['Angkor Wat is a very big temple in Cambodia.', 'It was built about nine hundred years ago.', 'It is made of stone.', 'People come from many places to see it.'],
    topic: 'a temple/a school/a boat', main: 'Angkor Wat is a famous old temple./Stone is hard./Many people ride buses.', detail: ['What is Angkor Wat made of?', 'stone/glass/paper'],
    proof: ['Which line tells how old it is?', 1], caption: 'This old temple is made of stone./This new house is made of wood./This boat is made of paper.',
  },
];
const pages = (read: (p: Page) => Partial<Row> & { choices: string }): Row[] =>
  PAGES.map((p) => {
    const { choices, ...row } = read(p);
    const cards = split(choices);
    return { cards, answer: [cards[0]], ...row };
  });
const linesOf = (text: string[], at: number) => ({ cards: text, answer: [text[at]] });
/** Which picture comes at a place in a chain: `ask / seed>seedling>flower / right / wrong / wrong`. */
const charts = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const [ask, chain, ...cards] = split(row);
    return { ask, see: ['*' + chain], cards, answer: [cards[0]] };
  });
/** A line with a gap: the child hears it, then fills it. `The hen ___ on a log. / sat / sun / sock`. */
const gaps = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const [see, ...cards] = split(row);
    return { see: [see], cards, answer: [cards[0]] };
  });
const order = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const answer = split(row);
    return { cards: answer, answer };
  });
const dictated = (...rows: string[]): Row[] => sentence(...rows).map((r) => ({ ...r, say: [r.answer.join(' ')] }));
/** `head: a, b, c | head: ...` */
const makes = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const parts = split(row, '|').map((p) => split(p.replace(': ', '\n'), '\n'));
    const choices = parts.map(([, list]) => split(list, ','));
    return { cards: [], heads: parts.map(([head]) => head), parts: choices, answer: choices.map((c) => c[0]) };
  });
const fill = 'Which word fits the line?';
const build = 'Put the words in order.';

export const language: Record<string, readonly [string, Record<string, Topic>]> = {
  listen: ['Listen and Tell', {
    who: T('pick', 'Listen for Who', 'Hear a story and tell who it is about.', 'Who is in the story?', 'Listen for a name at the start of the story.', from((s) => s.who)),
    where: T('pick', 'Listen for Where', 'Hear a story and tell where it happens.', 'Where does it happen?', 'Listen for a place. It often comes near the start.', from((s) => s.where)),
    steps: T('build', 'Do Two Things', 'Follow two spoken steps in order.', 'Listen. Then do both steps in order.', 'Say both steps to yourself. Which one was first?',
      ['cup hat', 'ball book', 'key sock', 'apple drum', 'fish star', 'bell shoe', 'car leaf', 'duck lamp', 'box pen'].map((r, i, all) => {
        const [a, b] = r.split(' ');
        const others = all[(i + 3) % all.length].split(' ');
        const say = i % 2 ? `Before you pick the ${b}, pick the ${a}.` : `First pick the ${a}. Then pick the ${b}.`;
        return { say: [say], cards: [a, b, ...others].map((x) => '*' + x), answer: ['*' + a, '*' + b] };
      }), quiet),
    order: T('build', 'What Happened First?', 'Put three parts of a story in order.', 'Put the story in order.', 'What happened at the start? Put that first.', STORIES.map((s) => ({ story: s.text, scene: '*' + s.scene, cards: split(s.order), answer: split(s.order) }))),
    problem: T('pick', 'What Went Wrong?', 'Tell the problem in a story.', 'What was the problem?', 'Something went wrong near the start. What was it?', from((s) => s.problem)),
    fix: T('pick', 'How Was It Fixed?', 'Tell how a problem was solved.', 'How did they fix it?', 'Listen to the end again. What did someone do?', from((s) => s.fix)),
    fact: T('pick', 'Listen for a Fact', 'Remember one fact from a talk.', 'What does it say?', 'Listen for the words in the question.', pages((p) => ({ ask: p.detail[0], story: p.text, scene: '*' + p.picture, choices: p.detail[1] }))),
  }],
  story: ['Story Detectives', {
    real: T('sort', 'Real or Make-Believe?', 'Tell what could happen from what could not.', 'Could it really happen?', 'Have you seen it, or could you see it one day?',
      sorts('Real/Make-believe', true, 'A fish swims.=Real, A pig reads a book.=Make-believe', 'A cat sleeps.=Real, A cup sings.=Make-believe', 'A tree walks to school.=Make-believe, Rain falls.=Real', 'A bird builds a nest.=Real, A frog drives a bus.=Make-believe', 'The moon eats cake.=Make-believe, A boy flies a kite.=Real', 'A dog digs.=Real, A shoe is asleep.=Make-believe', 'A girl plants a seed.=Real, An egg tells a joke.=Make-believe', 'A bear bakes bread.=Make-believe, A bee finds a flower.=Real', 'A goat eats grass.=Real, A car is sad.=Make-believe')),
    like: T('pick', 'What Are They Like?', 'Describe someone by what they do.', 'What does the story show?', 'Look at what they do. What kind of person does that?', from((s) => s.trait, true)),
    setting: T('pick', 'Find the Place', 'Use the words to find where a story happens.', 'Where does the story happen?', 'Find the words that name a place.', from((s) => s.where, true)),
    why: T('pick', 'Why Did It Happen?', 'Link something that happens to its cause.', 'Why did it happen?', 'Find the line. What happened just before it?', from((s) => s.why, true)),
    speaker: T('pick', 'Who Said It?', 'Tell who is speaking.', 'Who said it?', 'Find the talking marks. Read the words right after them.', from((s) => s.speaker, true)),
    feel: T('pick', 'How Do They Feel?', 'Work out a feeling from what happens.', 'How do they feel?', 'Think how you would feel if that happened to you.', from((s) => s.feel, true)),
    proof: T('pick', 'Find the Line', 'Choose the line that shows an idea.', 'Which line shows it?', 'Read each line. Ask, does this one show it?', STORIES.map((s) => ({ ask: s.lesson[0], ...linesOf(s.text, s.lesson[1]) }))),
  }],
  facts: ['Read to Find Out', {
    heading: T('pick', 'Use a Heading', 'Use a heading to find a page.', 'Which page would tell you?', 'A heading tells what the page is about. Find a word that matches.',
      choose('What do frogs eat?/Food for Frogs/Where Frogs Live/Baby Frogs', 'How do I make soup?/Let’s Cook/Let’s Swim/Let’s Sing', 'Where do bees live?/A Bee’s Home/A Bee’s Food/How Bees Fly', 'What is the weather today?/Sun and Rain/Trees and Leaves/Cats and Dogs', 'How big is a whale?/The Size of a Whale/What Whales Eat/Whale Songs', 'What does a baker do?/A Day at the Bakery/A Day at the Farm/A Day at Sea', 'How do seeds grow?/From Seed to Plant/From Egg to Chick/From Milk to Cheese', 'Who puts out fires?/Meet the Firefighters/Meet the Farmers/Meet the Teachers', 'Why do we brush our teeth?/Clean, Strong Teeth/Warm, Dry Feet/Long, Soft Hair')),
    caption: T('pick', 'Match the Caption', 'Match words to a picture of a fact.', 'Which words go with the picture?', 'What do you see? Find the words that say it.', pages((p) => ({ see: ['*' + p.picture], choices: p.caption }))),
    diagram: T('pick', 'Read a Diagram', 'Follow steps in a picture with numbers.', 'What does the picture show?', 'Start at one. Follow the arrows.',
      charts('What comes just after the seed?/seed>seedling>flower/*seedling:A small plant/*flower:A flower/*seed:A seed', 'What comes last?/frog-eggs>tadpole>frog/*frog:A frog/*tadpole:A tadpole/*frog-eggs:Eggs', 'What comes first?/egg>chick>hen/*egg:An egg/*chick:A chick/*hen:A hen', 'What does the wheat turn into first?/wheat>flour>bread/*flour:Flour/*bread:Bread/*cake:A cake', 'What comes just before the butterfly?/caterpillar>chrysalis>butterfly/*chrysalis:A chrysalis/*caterpillar:A caterpillar/*bee:A bee', 'What comes last?/cow>milk>cheese/*cheese:Cheese/*milk:Milk/*cow:A cow', 'What comes just after the lamb?/lamb>sheep>wool/*sheep:A sheep/*wool:Wool/*lamb:A lamb', 'What do we need first?/tree-big>log>plank/*tree-big:A tree/*plank:A plank/*log:A log', 'What comes just after the cloud?/cloud>rain>puddle/*rain:Rain/*puddle:A puddle/*sun:The sun')),
    topic: T('pick', 'What Is It About?', 'Name the topic of a page.', 'What is this page about?', 'Which word comes up again and again?', pages((p) => ({ story: p.text, choices: p.topic }))),
    main: T('pick', 'The Big Idea', 'Choose the sentence that covers the whole page.', 'What is the big idea?', 'Does it match every line, or just one?', pages((p) => ({ story: p.text, choices: p.main }))),
    proof: T('pick', 'Prove It', 'Find the sentence that answers a question.', 'Which line tells you?', 'Look for words from the question.', PAGES.map((p) => ({ ask: p.proof[0], ...linesOf(p.text, p.proof[1]) }))),
    purpose: T('pick', 'Why Was It Written?', 'Tell if words teach, make us laugh or ask us to act.', 'Why did someone write this?', 'Does it give facts, tell a joke or ask for something?',
      choose('Ants have six legs./to teach us/to make us laugh/to ask us to do something', 'Please shut the gate./to ask us to do something/to teach us/to make us laugh', 'The cow wore my socks to bed!/to make us laugh/to teach us/to ask us to do something', 'The Sun is a star./to teach us/to make us laugh/to ask us to do something', 'Please keep the pond clean./to ask us to do something/to teach us/to make us laugh', 'My soup sneezed at me!/to make us laugh/to teach us/to ask us to do something', 'Whales breathe air./to teach us/to make us laugh/to ask us to do something', 'Come and plant a tree with us./to ask us to do something/to teach us/to make us laugh', 'A duck drove the bus and beeped at a cloud!/to make us laugh/to teach us/to ask us to do something')),
  }],
  power: ['Word Power', {
    group: T('sort', 'Words That Belong', 'Group words by what they mean.', 'Which group does it belong to?', 'What do you do with it? Find the group that does the same.',
      [['Food/Clothes', 'apple=Food, sock=Clothes'], ['Animals/Food', 'goat=Animals, cheese=Food, bread=Food'], ['Clothes/Food', 'hat=Clothes, cake=Food, dress=Clothes'], ['People/Animals', 'nurse=People, horse=Animals, farmer=People'], ['On land/On water', 'bus=On land, boat=On water, train=On land'], ['Hot/Cold', 'ice=Cold, fire=Hot, snow=Cold'], ['Home/School', 'bed=Home, teacher=School, sofa=Home'], ['Big/Small', 'elephant=Big, ant=Small, whale=Big'], ['Fruit/Animals', 'mango=Fruit, owl=Animals, banana=Fruit']].flatMap(([places, row]) => sorts(places, true, row))),
    exact: T('pick', 'The Best Name', 'Choose the exact name for something.', 'Which is the best name for it?', 'Which word tells you the most?',
      choose('*kitten/kitten/animal/thing', '*bus/bus/thing/wheels', '*puppy/puppy/pet/animal', '*carrot-big/carrot/food/plant', '*guitar/guitar/toy/wood', '*nurse/nurse/person/girl', '*mango/mango/food/thing', '*owl/owl/bird/animal', '*hospital/hospital/building/place', '*teapot/teapot/pot/thing')),
    same: T('pick', 'Same Meaning', 'Find a word that means nearly the same.', 'Which word means nearly the same?', 'Put the new word in its place. Does it still make sense?',
      choose('big/large/small/wet', 'happy/glad/sad/loud', 'fast/quick/slow/soft', 'little/small/tall/hot', 'shut/close/open/sing', 'start/begin/end/eat', 'scared/afraid/brave/tired', 'sick/ill/well/funny', 'shout/yell/whisper/walk', 'nice/kind/mean/round')),
    opposite: T('pick', 'Opposites', 'Find a word that means the opposite.', 'Which word is the opposite?', 'Think of the word with not in front. What would it be?',
      choose('full/empty/round/heavy', 'day/night/week/sun', 'wet/dry/cold/rain', 'early/late/first/fast', 'open/shut/wide/door', 'hard/soft/rock/thick', 'push/pull/kick/hold', 'noisy/quiet/angry/happy', 'above/below/beside/near', 'win/lose/play/run')),
    strong: T('build', 'Weak to Strong', 'Put words in order of strength.', 'Put the words in order. Start with the least.', 'Which word is the smallest or weakest? Put it first.',
      order('warm/hot/boiling', 'cool/cold/freezing', 'walk/jog/sprint', 'big/huge/gigantic', 'like/love/adore', 'damp/wet/soaked', 'whisper/talk/shout', 'good/great/amazing', 'small/tiny/teeny-tiny')),
    twice: T('pick', 'One Word, Two Meanings', 'Use the sentence to choose a meaning.', 'Which picture does the line mean?', 'Look at the words near it. What is going on?',
      choose('The bat sleeps upside down./*bat:An animal/*stick:Something to hit with', 'Ring the bell now./*bell:Make a sound/*ring:Something to wear', 'I wear a ring on my hand./*ring:Something to wear/*bell:Make a sound', 'The bark of the tree is rough./*tree-big:The outside of a tree/*dog:The sound of a dog', 'I heard a dog bark./*dog:The sound of a dog/*tree-big:The outside of a tree', 'The wave got my feet wet./*sea:Water that moves/*hand:Move your hand', 'Wave to your friend./*hand:Move your hand/*sea:Water that moves', 'A fly sat on the cake./*bee:A small insect/*jet:Move in the air', 'Planes fly over my house./*jet:Move in the air/*bee:A small insect', 'I need a new light for my room./*lamp-on:Something that shines/*balloon:Not heavy', 'The balloon is very light./*balloon:Not heavy/*lamp-on:Something that shines')),
    abc: T('pick', 'A B C Order', 'Use the first letter to find a word in a list.', 'Which word comes first in A B C order?', 'Look at the first letter of each word. Sing the alphabet.',
      ['apple/map/sun', 'bee/dog/fish', 'cat/hen/zip', 'duck/goat/kite', 'egg/lamp/tree', 'fan/jar/nest', 'hat/key/rope', 'king/moon/pig', 'nut/queen/van', 'red/toy/web'].map((r) => ({ cards: split(r), answer: [split(r)[0]] }))),
  }],
  sentences: ['Build a Sentence', {
    whole: T('build', 'Finish the Thought', 'Put words in order to make a whole sentence.', build, 'Who is it about? Start with the big letter.', sentence('The dog can run.', 'My cat sat down.', 'A frog can hop.', 'We like hot soup.', 'She has a kite.', 'The bird sang to me.', 'I see the big moon.', 'He got a red bus.', 'They play in the sand.')),
    many: T('pick', 'One and Many', 'Use the right word for more than one.', fill, 'Is it one, or more than one?',
      gaps('I see two ___./cats/cat', 'One ___ is in the nest./egg/eggs', 'We have three ___./boxes/box', 'A ___ is on the leaf./bug/bugs', 'Five ___ swim by./ducks/duck', 'I ate one ___./mango/mangoes', 'She has two ___./dishes/dish', 'Look at all the ___!/stars/star', 'This ___ is mine./book/books')),
    pronoun: T('pick', 'He, She, It, They', 'Use a short word in place of a name.', 'Which short word can start the next line?', 'Who or what is it about? Is it one or more?',
      gaps('Dad is here. ___ has a bag./He/She/They', 'The girls run. ___ are fast./They/He/It', 'My kite is up. ___ is red./It/They/She', 'Mum sings. ___ is happy./She/He/They', 'Sok and I play. ___ are friends./We/He/It', 'The boy fell. ___ got up./He/She/They', 'The cups are hot. ___ are on the table./They/It/He', 'The bus is late. ___ is full./It/They/She', 'My sister reads. ___ likes books./She/He/It')),
    action: T('pick', 'Doing Words', 'Choose the word that tells what someone does.', 'Which word tells what they do?', 'What could you act out?',
      gaps('The frog ___ on a leaf./sits/green/pond', 'Birds ___ in the sky./fly/blue/wings', 'We ___ the soup./eat/hot/bowl', 'The baby ___ all night./sleeps/small/bed', 'I ___ a letter./write/long/paper', 'The fish ___ away./swims/wet/tail', 'She ___ the ball./kicks/round/foot', 'They ___ a song./sing/loud/music', 'He ___ his teeth./brushes/white/mouth')),
    article: T('pick', 'A or An?', 'Choose a or an by the next sound.', fill, 'Say the next word. Does it start with a vowel sound?',
      gaps('I have ___ egg./an/a', 'I see ___ cat./a/an', 'She ate ___ apple./an/a', 'He has ___ kite./a/an', 'Look at ___ owl./an/a', 'It is ___ big ant./a/an', 'I need ___ umbrella./an/a', 'We rode ___ bus./a/an', 'It is ___ old hat./an/a')),
    describe: T('pick', 'Say What It Is Like', 'Add a describing word that makes sense.', 'Which word tells more about it?', 'Which word tells how it looks, feels or tastes?',
      gaps('I drink ___ water./cold/run/chair', 'The ___ rabbit hops./white/jump/very', 'She has a ___ dress./pretty/walk/under', 'We sat on the ___ rock./hard/sing/fish', 'He ate a ___ mango./sweet/sleep/into', 'It is a ___ snake./long/eat/tree', 'I hear a ___ drum./loud/tap/soon', 'My bag is too ___./heavy/carry/lunch', 'The ___ kitten slept./tiny/play/from')),
    place: T('build', 'Say Where', 'Add words that tell where.', 'Put the words in order. End with where.', 'Who comes first, then what they do, then where.',
      sentence('The hen sat on a log.', 'A fish swims in the pond.', 'We play at school.', 'The cat hid under the bed.', 'My kite is in the tree.', 'She ran to the bus.', 'A bug is on my hand.', 'The boat went over the sea.', 'He put it by the door.')),
  }],
  grammar: ['Fix the Sentence', {
    match: T('pick', 'One Frog Jumps', 'Match the doing word to one or many.', fill, 'Is it one or more than one? Say the line out loud.',
      gaps('The frog ___./jumps/jump', 'The frogs ___./jump/jumps', 'My cat ___ milk./drinks/drink', 'Birds ___ nests./make/makes', 'She ___ to school./walks/walk', 'They ___ hats./wear/wears', 'The sun ___./shines/shine', 'We ___ rice./cook/cooks', 'Dad ___ a song./sings/sing')),
    now: T('pick', 'Yesterday and Today', 'Choose words for now or before.', fill, 'Find the word that tells when.',
      gaps('Yesterday I ___ a cake./baked/bake', 'Right now I ___ hungry./am/was', 'Last night it ___./rained/rains', 'Yesterday we ___ a game./played/play', 'Right now the dog ___ asleep./is/was', 'Last week he ___ a hill./climbed/climbs', 'Right now we ___ at school./are/were', 'Yesterday Mum ___ soup./cooked/cooks', 'Now the birds ___./sing/sang')),
    will: T('pick', 'Talk About Tomorrow', 'Use will for what has not happened yet.', fill, 'Has it happened yet? Find the word that tells when.',
      gaps('Tomorrow I ___ the farm./will visit/visited', 'Last week we ___ the lake./visited/will visit', 'Soon the egg ___./will hatch/hatched', 'Tomorrow she ___ her bike./will ride/rode', 'Yesterday he ___ a tree./planted/will plant', 'Next week they ___ home./will go/went', 'Tonight I ___ the moon./will watch/watched', 'Last night we ___ rice./ate/will eat', 'Soon it ___ dark./will be/was')),
    join: T('pick', 'And, But, Because, So', 'Join two ideas with the right word.', 'Which word joins the two ideas?', 'Read the whole line with each word. Which one makes sense?',
      gaps('I am wet ___ it rained./because/or/so', 'I like soup ___ not when it is cold./but/because/so', 'It was hot, ___ we had a swim./so/because/or', 'I have a cat ___ a dog./and/because/so', 'He is sad ___ he lost his toy./because/so/or', 'The bus came, ___ we got on./so/because/or', 'She is small ___ very strong./but/because/so', 'We need a lamp ___ it is dark./because/but/so', 'I have a pen ___ a book./and/because/so')),
    short: T('build', 'Make It Shorter', 'Join two words into a contraction.', 'Make the short way to say it.', 'Some letters go away. A small mark takes their place.',
      ['I am/I ’m/’s not', 'it is/it ’s/’m ’re', 'we are/we ’re/’s ’m', 'she is/she ’s/’re n’t', 'do not/do n’t/’s ’m', 'I will/I ’ll/’s n’t', 'they are/they ’re/’s ’ll', 'is not/is n’t/’m ’re', 'you are/you ’re/’m ’s'].map((r) => {
        const [see, parts, extra] = split(r);
        const answer = parts.split(' ');
        return { see: [see], say: [answer.join('') + '.'], cards: [...answer, ...extra.split(' ')], answer };
      }), quiet),
    capital: T('pick', 'Big Letters', 'Start sentences, names and days with a capital.', 'Which one is written the right way?', 'Look at the first word, any name, and the word I.',
      ['My dog is Max./my dog is Max./My dog is max.', 'I live in Cambodia./I live in cambodia./i live in Cambodia.', 'We swim on Sunday./We swim on sunday./we swim on Sunday.', 'Dara and I ran./Dara and i ran./dara and I ran.', 'It is May./It is may./it is May.', 'Can I see Maly?/Can i see Maly?/Can I see maly?', 'The cat is Tom./the cat is Tom./The cat is tom.', 'On Friday I rest./On friday I rest./On Friday i rest.', 'She is Miss Lim./She is miss lim./she is Miss Lim.'].map((r) => ({ cards: split(r), answer: [split(r)[0]] })), quiet),
    marks: T('pick', 'Choose the End Mark', 'End a sentence with the right mark.', 'Which mark goes at the end?', 'Is it asking, telling, or full of joy or fright?',
      ['Where is my hat=?', 'The hen is red=.', 'Watch out=!', 'Can you see it=?', 'We go to bed at eight=.', 'What a big wave=!', 'Who is that=?', 'I had rice for lunch=.', 'Hooray, we won=!', 'How old are you=?'].map((r) => {
        const [see, mark] = r.split('=');
        return { see: [see + ' ___'], cards: mark === '.' ? ['.', '?'] : mark === '!' ? ['!', '?'] : ['?', '.', '!'], answer: [mark] };
      }), quiet),
  }],
  spelling: ['Hear It, Write It', {
    sit: T('sort', 'Where Letters Sit', 'Know tall letters, small letters and letters with tails.', 'Is the letter tall, small, or does it have a tail?', 'Picture the letter on a line. Does it go up, stay low, or hang down?',
      sorts('tall/small/tail', false, 'b=tall, a=small', 'g=tail, h=tall, c=small', 'p=tail, l=tall, o=small', 'd=tall, y=tail, s=small', 'm=small, k=tall, j=tail', 'q=tail, e=small, f=tall', 'n=small, h=tall, g=tail', 'y=tail, b=tall, x=small', 'u=small, p=tail, d=tall'), quiet),
    cvc: T('build', 'Hear It, Spell It', 'Spell a short word from its sound only.', 'Listen. Spell the word.', 'Say it slowly. Write the first, middle and last sound.', spellAll('m u d:a t', 'r u n:i m', 'l i p:e b', 't a p:i b', 's i t:a d', 'h u g:a k', 'd i g:u k', 'r a t:u d', 'k i d:a t', 'm e n:a m', 'f i t:a d'), { ...quiet, letters: true }),
    digraph: T('build', 'Hear Two Letters', 'Spell a word with sh, ch, th or ck.', 'Listen. Spell the word.', 'Is there a sound that two letters make together?', spellAll('w i sh:ch s i', 'ch i p:sh c e', 'b a th:t sh e', 'n e ck:c k a', 'th i n:t sh e', 'm a sh:s ch e', 'p a th:t f o', 'r i ch:sh c e', 'd i sh:ch s e', 's i ck:c k a', 'sh o t:ch s a'), { ...quiet, letters: true }),
    long: T('build', 'Hear a Long Vowel', 'Spell a word with a long vowel.', 'Listen. Spell the word.', 'Which letters say the long sound? Picture the word.', spellAll('g a m e:ai i', 'r ai n:ay e', 'b i k e:a igh', 'h o m e:oa a', 'f ee t:ea i', 'd ay:ai e', 'r oa d:ow e', 'n i n e:igh a', 's l ow:oa e', 'm a k e:ai i', 't r ee:ea y'), { ...quiet, letters: true }),
    space: T('pick', 'Leave a Space', 'Leave a space between words.', 'Which one has its spaces in the right place?', 'Read it aloud. Each word stands on its own.',
      ['The cat sat./Thecat sat./The c atsat.', 'I can hop./Ican hop./I c anhop.', 'We see a bug./Wesee abug./We se ea bug.', 'My hat is red./Myhat isred./My ha tis red.', 'It is a big dog./Itis abig dog./It i sa big dog.', 'She has a pen./Shehas apen./She ha sa pen.', 'The sun is hot./Thesun ishot./Th esun is hot.', 'He got a fish./Hegot afish./He go ta fish.', 'You can sit here./Youcan sithere./You ca nsit here.'].map((r) => ({ cards: split(r), answer: [split(r)[0]] })), quiet),
    dictate: T('build', 'Write What You Hear', 'Hear a sentence and build all of it.', 'Listen. Build the whole sentence.', 'Say it again quietly. How many words did you hear?',
      dictated('The hen is wet.: when', 'I can see a ship.: sheep', 'We got on the bus.: no', 'My dog has a bone.: bun', 'She will go home.: ham', 'The rain is cold.: run', 'He was in the tree.: saw', 'They play all day.: ply', 'You have a red kite.: kit'), quiet),
    check: T('pick', 'Check Your Words', 'Reread and find the word that is spelled wrong.', 'One word is spelled wrong. Which one?', 'Point to each word. Does every sound have its letters?',
      ['The shp is big./shp/The/big', 'I hav a cat./hav/I/cat', 'We went hom./hom/We/went', 'She sed yes./sed/She/yes', 'The duk can swim./duk/can/swim', 'Tha sun is up./Tha/sun/up', 'He is in bedd./bedd/He/in', 'I like to plai./plai/like/to', 'My gote is white./gote/My/white', 'They wur late./wur/They/late'].map((r) => {
        const [see, ...cards] = split(r);
        return { see: [see], cards, answer: [cards[0]] };
      }), quiet),
  }],
  write: ['Write for a Reader', {
    plan: T('make', 'Plan a Story', 'Plan who, where and what happens.', 'Make your own story plan.', 'Any plan is good. Pick what you want to tell.',
      makes('Who?: *girl:A girl, *frog:A frog, *owl:An owl | Where?: *sea:At sea, *farm:On a farm, *forest:In a forest | What happens?: *gift:Finds a gift, *storm:A storm comes, *key:Loses a key', 'Who?: *boy:A boy, *mouse:A mouse, *lion:A lion | Where?: *school:At school, *hill:On a hill, *lake:By a lake | What happens?: *kite:Flies a kite, *map:Finds a map, *rain:It rains', 'Who?: *queen:A queen, *cat:A cat, *whale:A whale | Where?: *city:In a city, *desert:In a desert, *igloo:In the snow | What happens?: *cake:Bakes a cake, *star:Sees a star, *shoe:Loses a shoe', 'Who?: *farmer:A farmer, *goat:A goat, *crab:A crab | Where?: *pond:At a pond, *stall:At a market, *mountain:On a mountain | What happens?: *egg:Finds an egg, *drum:Hears a drum, *boat:Sees a boat', 'Who?: *horse:A horse, *penguin:A penguin, *nurse:A nurse | Where?: *train:On a train, *river:By a river, *house:In a house | What happens?: *letter:Gets a letter, *balloon:Holds a balloon, *bell:Rings a bell', 'Who?: *rabbit:A rabbit, *driver:A driver, *bird:A bird | Where?: *bus:On a bus, *garden:In a garden, *angkor:At a temple | What happens?: *banana:Shares a banana, *puddle:Jumps in a puddle, *book:Reads a book', 'Who?: *monkey:A monkey, *teacher:A teacher, *snail:A snail | Where?: *shelf:On a shelf, *hospital:At a hospital, *tree-big:Up a tree | What happens?: *hat:Finds a hat, *moon:Sees the moon, *soup:Makes soup')),
    two: T('make', 'First and Then', 'Tell two things that happened in order.', 'Tell what happened first and then.', 'Think of a day. What came first, and what came next?',
      makes('First: I got up., I went out., I saw a bird. | Then: I ate rice., it rained., it flew away.', 'First: we made a kite., we found a shell., we planted a seed. | Then: we showed Dad., we ran home., we had a drink.', 'First: the cat hid., the dog dug a hole., the hen ran. | Then: I found it., it had a nap., we all laughed.', 'First: Mum cooked soup., Dad cut a mango., I set the table. | Then: we all ate., I said thank you., we washed up.', 'First: we got on a bus., we walked up a hill., we rode a boat. | Then: we saw the sea., we sat down., it got dark.', 'First: I read a book., I drew a cat., I sang a song. | Then: I went to bed., I showed a friend., I did it again.', 'First: the wind blew., the sun came out., it got cold. | Then: my hat fell off., we went to play., I put on a coat.')),
    fact: T('pick', 'Write a Fact', 'Choose a line that is a fact.', 'Which line is a fact?', 'A fact is true for everyone. You can check it.',
      choose('*frog/A frog can swim./Frogs are the best./I want a frog.', '*sun/The Sun is hot./The Sun is pretty./I miss the Sun.', '*cow/A cow eats grass./Cows are funny./I like cows a lot.', '*mango/Mangoes grow on trees./Mangoes taste the best./Please pass a mango.', '*snail/A snail has a shell./Snails are boring./I want to be a snail.', '*boat/A boat floats on water./Boats are more fun than buses./I wish I had a boat.', '*bee/A bee has wings./Bees are scary./I hope a bee comes.', '*moon/We can see the Moon at night./The Moon is lovely./I love the Moon.', '*horse/A horse has four legs./Horses are the nicest pets./I want to ride.')),
    opinion: T('make', 'Say What You Think', 'Share an opinion.', 'What do you think? Make your own line.', 'This is your idea. There is no wrong answer.',
      makes('The best fruit is: *mango:mango, *banana:banana, *apple:apple | It is: sweet., juicy., good to share.', 'The best pet is: *cat:a cat, *dog:a dog, *fish:a fish | It is: cute., fun., quiet.', 'The best place is: *sea:the sea, *forest:the forest, *home-stilts:home | It is: calm., pretty., fun.', 'The best toy is: *ball:a ball, *kite:a kite, *yo-yo:a yo-yo | It is: fast., fun to share., easy to use.', 'The best ride is: *bus:a bus, *train:a train, *boat:a boat | It is: quick., slow and calm., exciting.', 'The best weather is: *sun:sun, *rain:rain, *snow:snow | It is: bright., cool., fun to play in.', 'The best job is: *teacher:a teacher, *farmer:a farmer, *doctor:a doctor | It is: helpful., important., hard but good.')),
    reason: T('pick', 'Give a Reason', 'Add a reason that fits an opinion.', 'Which reason fits?', 'Ask why. Which one answers?',
      choose('I like kites because…/they fly up high./I have a sister./it is Monday.', 'I love rain because…/I can jump in puddles./my bag is blue./cats have tails.', 'We need trees because…/they give us shade./I ate lunch./buses are big.', 'I like books because…/they tell good stories./shoes are for feet./it is hot.', 'Dogs are good pets because…/they play with you./rice is white./the door is open.', 'Bikes are great because…/you can go fast./the moon is round./eggs can break.', 'I like the market because…/there is a lot to see./my tooth is loose./fish have fins.', 'I want a hat because…/the sun is hot./I can read./two and two is four.', 'We should walk because…/it is good for us./my cup is full./goats eat grass.')),
    clear: T('pick', 'Make It Clear', 'Choose words a reader can follow.', 'Which line is easy to follow?', 'Would a friend know what to do, with no one to ask?',
      ['Put the seed in the soil./Put it there./Do the thing.', 'Meet me at the school gate./Meet me there./Meet me.', 'Wash your hands with soap./Do it with that./Use the stuff.', 'My red bag is on the bus./It is on it./My thing is gone.', 'Cut the mango in half./Cut that./Make it small.', 'Give the dog some water./Give it some./Do that for him.', 'Turn left at the big tree./Go that way./Turn when you see it.', 'The party is on Friday./The party is soon./It is on then.', 'Close the gate so the goat stays in./Close it so it does not./Do not let it.'].map((r) => ({ cards: split(r), answer: [split(r)[0]] }))),
    send: T('make', 'Send a Message', 'Put a short message together for someone.', 'Make a message for someone.', 'Who will read it? What do you want to tell them?',
      makes('Dear: Mum, Grandpa, friend | Message: thank you for lunch., I miss you., I had fun today. | From: your child, me, your friend', 'Dear: Dad, teacher, Grandma | Message: I learned to swim., I read a whole book., I can ride a bike. | From: your star, me, your helper', 'Dear: neighbour, driver, nurse | Message: thank you for helping., you are very kind., have a good day. | From: a friend, me, all of us', 'Dear: sister, brother, friend | Message: let us play today., I saved you some cake., come to my house. | From: me, your friend, your pal', 'Dear: Mum, Dad, Grandpa | Message: I will be home soon., I fed the cat., the soup is ready. | From: me, your helper, your child', 'Dear: teacher, class, friend | Message: I liked the story., I found your pen., see you tomorrow. | From: me, your friend, a reader', 'Dear: farmer, baker, doctor | Message: the food was great., you work so hard., thank you for your help. | From: me, a big fan, all of us')),
  }],
};
function spellAll(...rows: string[]): Row[] {
  return rows.map((row) => {
    const [tiles, extra] = split(row, ':');
    const answer = tiles.split(' ');
    return { say: [answer.join('') + '.'], cards: [...new Set([...answer, ...extra.split(' ')])], answer };
  });
}
