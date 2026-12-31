import { mark, type Card } from './cards';

// Offsets are zero based. Sentence order belongs to the passage, never shuffle it.
const detail = (claim: string, paragraph: string, a: number, b: number): Card =>
  mark(claim, paragraph.split('|'), a, b);
export const evidence = [
  detail(
    'The team made the path safer.',
    'The class met by the path.|Sam swept away sharp stones.|Kim filled a deep hole.|A bird flew by.',
    1,
    2,
  ),
  detail(
    'The class made reading easier.',
    'On Monday the class opened a small reading corner.|Dara brought cushions so readers could sit comfortably.|Lina put a lamp by the chairs so everyone could see the pages.|A red bus went past the window.',
    1,
    2,
  ),
  detail(
    'The children kept the books dry.',
    'Rain fell.|Mei closed the window to keep books dry.|Tom put the books in a box with a lid.|The bell rang.',
    1,
    2,
  ),
  detail(
    'The children kept the puppies warm.',
    'Two puppies came to school.|Nita wrapped them in a blanket.|The bowl was green.|Bo moved their bed away from the cold wind.',
    1,
    3,
  ),
  detail(
    'Ducks have ways to move on water.',
    'Webbed feet push water back.|Some ducks have green heads.|A duck has a bill.|A duck can use its tail to steer.',
    0,
    3,
  ),
  detail(
    'The garden had two ways to help plants grow.',
    'A shade cloth kept the sun off the seedlings.|The pots were blue.|A drip tube supplied water each morning.|The shed was nearby.',
    0,
    2,
  ),
  detail(
    'The class saved water.',
    'A bucket caught rain for the garden.|The gate was open.|We turned off the tap while we washed our hands with soap.|The sun came out.',
    0,
    2,
  ),
  detail(
    'The hall was ready for a play.',
    'We put up a stage curtain.|A clock ticked.|A bird sang.|We set out chairs for the audience.',
    0,
    3,
  ),
  detail(
    'The class helped a new reader.',
    'Our book club met today.|Ana read a hard word with him.|Sol showed him how to sound out the next word.|A cart rolled past.',
    1,
    2,
  ),
  detail(
    'Some birds use tools.',
    'A crow can pull food out with a stick.|Crows have feathers.|A thrush can crack a shell on a stone.|Birds lay eggs.',
    0,
    2,
  ),
  detail(
    'The friends made their ride safer.',
    'They set off at noon.|Each wore a helmet.|A dog barked.|They checked the brakes before leaving.',
    1,
    3,
  ),
  // Additional teaching contrasts, two delayed checks, a rescue example and print/practice reserves.
  detail(
    'The class reduced waste.',
    'We used both sides of our paper.|We filled our bottles again instead of buying new ones.|Our room has a clock.|The bus arrived.',
    0,
    1,
  ),
  detail(
    'The rabbit noticed danger.',
    'A fox came close.|The rabbit froze.|A cloud passed.|The rabbit raced into its burrow.',
    1,
    3,
  ),
  detail(
    'Beavers change their homes.',
    'Beavers cut down trees.|They have thick fur.|They build dams across streams.|Some swim at night.',
    0,
    2,
  ),
  detail(
    'The class made lunch easier to share.',
    'It was noon.|We cut the fruit into pieces.|We put a plate at every seat.|The door was blue.',
    1,
    2,
  ),
  detail(
    'The family kept their picnic cool.',
    'They packed ice with the food.|They sat under a shady tree.|A kite went up.|The rug was red.',
    0,
    1,
  ),
  detail(
    'The runners prepared for the race.',
    'It was Friday.|They warmed up their legs.|A flag was blue.|They tied their shoes.',
    1,
    3,
  ),
  detail(
    'The class reused paper.',
    'Old posters became book covers.|Lila made a notebook from unused pages.|The desk was small.|A bus stopped outside.',
    0,
    1,
  ),
  detail(
    'The family saved energy.',
    'The dog slept.|Dad switched off an unused lamp.|We turned off the fan when we left.|The floor was clean.',
    1,
    2,
  ),
  detail(
    'The children made a quiet place.',
    'They closed the door to block noise.|A green rug lay on the floor.|They used soft voices.|The clock said ten.',
    0,
    2,
  ),
  detail(
    'The students helped the birds.',
    'A bird flew over the yard.|They filled a birdbath with water.|The yard had a gate.|They put seeds in a feeder.',
    1,
    3,
  ),
  detail(
    'The team made the map easier to use.',
    'They added a key for the symbols.|A pencil fell.|Lunch was late.|They marked the main road clearly.',
    0,
    3,
  ),
  detail(
    'The children organized the books.',
    'They sorted books by topic.|They labeled every shelf.|The window was tall.|Two birds flew by.',
    0,
    1,
  ),
  detail(
    'The group cleaned the playground.',
    'A new slide was blue.|They collected litter.|They swept the path.|The bell rang.',
    1,
    2,
  ),
  detail(
    'The friends looked after a new pupil.',
    'They invited him to lunch.|They showed him the classroom.|A bus went past.|The fence was white.',
    0,
    1,
  ),
  detail(
    'The team protected the soil.',
    'They planted grass to hold the soil.|A bee landed.|The field was large.|They spread leaves to slow the rainwater.',
    0,
    3,
  ),
  detail(
    'The school welcomed visitors.',
    'A sign showed the way in.|The street was busy.|Pupils greeted people at the door.|A cloud passed.',
    0,
    2,
  ),
];
