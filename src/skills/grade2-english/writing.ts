import { type Bank, mark, order, pick, write } from './cards';
import { chains } from './reading';

const story = [
  ['the beach', 'A wave swept away our ball.', 'We found the ball on the sand.'],
  ['the bus stop', 'We missed the bus.', 'The next bus took us home.'],
  ['the lake', 'Our boat had a leak.', 'We fixed the hole on shore.'],
  ['the library', 'I could not reach a book.', 'A librarian got it down.'],
  ['the classroom', 'My last pencil broke.', 'My friend lent me a pencil.'],
  ['the park', 'A kite stuck in a tree.', 'Dad got the kite down.'],
  ['the bakery', 'We had no flour.', 'A new bag of flour arrived.'],
  ['the garden', 'The flowers needed water.', 'Rain soaked the flower bed.'],
  ['the school gate', 'My hat blew away.', 'My friend caught the hat.'],
  ['the kitchen', 'The floor was wet.', 'We dried it with a mop.'],
  ['the shop', 'I dropped a coin.', 'I found the coin by the door.'],
  ['the playground', 'The slide was too hot.', 'We waited until it cooled.'],
];
const topics = [
  ['growing beans', 'Beans grow from seeds.', 'Roots grow down.', 'Shoots grow up.'],
  [
    'making tea',
    'Tea takes time to make.',
    'An adult pours hot water on the leaves.',
    'The leaves sit in the water.',
  ],
  ['feeding a cat', 'A cat needs daily care.', 'Give it cat food.', 'Fill its water bowl.'],
  ['keeping books safe', 'Books need careful handling.', 'Keep pages dry.', 'Turn pages gently.'],
  ['crossing a street', 'Cross with care.', 'Wait with an adult.', 'Look both ways together.'],
  ['brushing teeth', 'Brush every side of each tooth.', 'Brush the front.', 'Brush the back.'],
  ['making a sandwich', 'Make a simple sandwich.', 'Put a filling on bread.', 'Cover it with another slice.'],
  ['saving water', 'We can use less water.', 'Close taps tightly.', 'Collect rain for plants.'],
  ['recycling paper', 'Reuse paper before recycling.', 'Write on both sides.', 'Use scraps for lists.'],
  ['clean hands', 'Keep your hands clean.', 'Wash with soap.', 'Rinse with water.'],
  ['growing rice', 'Rice grows in fields.', 'Farmers plant seedlings.', 'Farmers harvest ripe rice.'],
  ['feeding birds', 'Birds need clean feeders.', 'Remove old seeds.', 'Wash the empty tray.'],
];
const views = [
  ['reading outside', 'fresh air helps me relax', 'A tree gives shade.'],
  ['a class garden', 'we can watch plants grow', 'We could measure the stems.'],
  ['a longer break', 'we need time to move', 'We could play a game.'],
  ['a quiet corner', 'it helps us focus', 'We could read there.'],
  ['a class pet', 'we can learn to care for animals', 'We could help feed it.'],
  ['a walking trip', 'we can see our town', 'We could visit the market.'],
  ['a book swap', 'we can try new stories', 'I could trade my comic.'],
  ['a music club', 'we can learn new songs', 'We could sing together.'],
  ['a picnic', 'we can share food', 'I could bring fruit.'],
  ['a buddy system', 'new children can make friends', 'We could eat lunch together.'],
  ['more trees', 'they give shade', 'We could sit under them.'],
  ['a school play', 'we can practise speaking', 'I could learn a part.'],
];
const sayings = [
  ['The puzzle was a piece of cake. I finished in a minute.', 'easy', 'made of food'],
  ['Dad gave me a hand carrying the box.', 'helped me', 'gave away a body part'],
  ['It was pouring. It was raining cats and dogs.', 'raining hard', 'pets fell'],
  ['Time flies when we play.', 'time seems short', 'clocks have wings'],
  ['I felt under the weather and stayed in bed.', 'sick', 'outside'],
  ['Keep an eye on the soup while it cooks.', 'watch it', 'put something in it'],
  ['The plan was secret. Do not spill the beans.', 'tell the secret', 'drop food'],
  ['I had butterflies in my stomach before my speech.', 'felt nervous', 'ate insects'],
  ['Hold your horses! We are not ready.', 'wait', 'get a horse'],
  ['The bike cost an arm and a leg.', 'was expensive', 'hurt someone'],
];
export const writing: Bank = {
  'e16-01': story.map(([place, p, r]) => order('Plan the story.', `We arrived at ${place}.`, p, r)),
  'e16-02': story.map(([place, p]) =>
    write(
      pick(p, 'At ' + place, 'Last week', 'Very slowly'),
      'Write an opening. Include a character and this place.',
    ),
  ),
  'e16-03': chains.map(([a, b, c]) =>
    pick(
      `First, ${a.toLowerCase()} ___, ${b.toLowerCase()} Finally, ${c.toLowerCase()}`,
      'Next',
      'Never',
      'Because',
    ),
  ),
  'e16-04': story.map(([place, p, r]) =>
    write(pick(`At ${place}\nWhich line shows trouble?`, p, r), 'Describe the problem in your own words.'),
  ),
  'e16-05': story.map(([, p, r], i) =>
    write(pick(p, r, story[(i + 2) % 12][2]), 'Write an ending that solves the problem.'),
  ),
  'e16-06': story.map(([place, p]) =>
    write(
      pick(`I went to to ${place}. ${p}`, 'to', 'went', 'the'),
      'Which word repeats? Read aloud and rewrite the opening.',
    ),
  ),
  'e17-01': topics.map(([topic], i) =>
    pick(`A short report about ${topic}.`, topic, 'Everything in the world', topics[(i + 1) % 12][0]),
  ),
  'e17-02': topics.map(([topic, , a, b], i) => mark(topic, [a, topics[(i + 3) % 12][2], b], 0, 2)),
  'e17-03': topics.map(([, main, a, b], i) =>
    pick(a + ' ' + b, main, topics[(i + 1) % 12][1], topics[(i + 2) % 12][1]),
  ),
  'e17-04': chains.map(([a, b, c]) => order('Teach the steps.', a, b, c)),
  'e17-05': topics.map(([topic, , a, b], i) =>
    write(
      mark(`Explain ${topic}.`, [a, b, topics[(i + 2) % 12][3]], 0, 1),
      'Use two notes to write a short explanation.',
    ),
  ),
  'e17-06': topics.map(([topic, main, a, b], i) =>
    write(pick(a + ' ' + b, main, topics[(i + 3) % 12][1]), `Write a last sentence about ${topic}.`),
  ),
  'e18-01': views.map(([v], i) =>
    pick(
      i % 2 ? `I love ${v}.` : `The class voted on ${v} yesterday.`,
      i % 2 ? 'Opinion' : 'Checkable fact',
      i % 2 ? 'Checkable fact' : 'Opinion',
    ),
  ),
  'e18-02': sayings.map(([p, a, b]) => pick(p, a, b)),
  'e18-03': views.map(([v, r]) => pick(`I vote for ${v}.`, r, 'my socks are blue', 'I vote for it')),
  'e18-04': views.map(([v, r]) => order('', `I like ${v}`, 'because', r + '.')),
  'e18-05': views.map(([v, r, example]) =>
    write(
      pick(`A classmate wants ${v}. Which reason fits?`, r, 'I like it because I like it', 'my desk is brown'),
      `Tell your own view in three sentences. One possible detail is “${example}”`,
    ),
  ),
  'e18-06': views.map(([v, , example], i) =>
    write(
      pick(`Invite a friend to try ${v}.`, example, views[(i + 3) % 12][2]),
      'Rewrite the invitation for your teacher.',
    ),
  ),
};
