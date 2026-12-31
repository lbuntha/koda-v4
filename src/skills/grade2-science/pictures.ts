import { translate } from '../../lib/i18n';
import { PICTURES } from '../kit/early/Picture';
import { t } from './round';

/** The 3D picture for a card's English words. Leave a word out when no picture shows it truly. */
const SHOWS: Record<string, string> = {
  '3 leaves': 'leaf', '2 holes': 'leaf-holes', 'wet sand': 'sand', 'red petals': 'flower', '5 ants': 'ant', '6 eggs': 'egg',
  'broken shell': 'egg-cracked', 'hungry ants': 'ant', 'maybe rain': 'rain', 'it will grow': 'seedling', 'perhaps lost': 'map',
  'probably sweet': 'mango',
  'ice cube': 'ice', 'glass bead': 'ball-glass', 'grain of sand': 'sand', 'wood block': 'plank', oil: 'bottle', 'liquid honey': 'jar',
  'ice → water': 'ice', 'water → ice': 'water', 'wax → liquid': 'wax', 'juice → ice pop': 'juice', 'liquid wax → solid': 'wax-melted',
  'unfold paper': 'paper', 'refreeze melted ice': 'ice-half', 'uncoil string': 'rope', 'rejoin blocks': 'stack-3', 'untie knot': 'rope',
  'cool cooked egg': 'egg', 'wet ashes': 'fire', 'cool toast': 'bread', 'stir broken shells': 'egg-cracked',
  'rust on iron': 'iron-nail', 'ash after burning': 'fire', 'rotting fruit': 'apple-core', 'milk turning sour': 'milk',
  'baked dough': 'bread', 'torn cloth': 'cloth', 'cut wood': 'log', 'crushed ice': 'ice-half', 'folded foil': 'sheet',
  'iron nail': 'iron-nail', 'iron key': 'key', 'iron pin': 'pin', 'iron ring': 'iron-ring', 'iron ball': 'iron-ball', 'iron screw': 'bolt',
  wood: 'ball-wood', glass: 'cup-glass', rubber: 'ball', copper: 'penny',
  'growing tree': 'tree-middle', granite: 'rock-grey-spots', pupa: 'chrysalis',
  gills: 'fish', 'webbed feet': 'duck', 'wings of a bee': 'bee', ears: 'ear', 'sharp front teeth': 'mouse',
  fruit: 'mango', sprout: 'seedling', 'young plant': 'plant-young', 'first flower': 'plant-flower',
  'bee between flowers': 'bee', 'butterfly on blossoms': 'butterfly', 'bird drops a pit': 'bird', 'nectar bat visits blossoms': 'bat',
  'eating seeds': 'bird', 'drinking rain': 'rain', 'hiding in a burrow': 'burrow', 'catching insects to eat': 'frog',
  'resting inside a hollow tree': 'owl', 'drinking at a pond': 'pond',
  'huddle in cold': 'penguin', 'many ants lift food': 'ant', 'alarm calls': 'monkey', 'surround young': 'elephant',
  'hollow tree cut': 'log', 'pond drained': 'pond', 'grass mown': 'grass', 'burrow filled': 'burrow', 'nest blown away': 'nest',
  'upper Mekong': 'river', 'Tonlé Sap lake': 'lake', 'open ocean': 'sea', 'Gulf of Thailand': 'sea', 'rain puddle': 'puddle', 'Pacific Ocean': 'sea',
  'wooden chair': 'chair', 'clay pot': 'pot', 'silk cloth': 'cloth',
  Sun: 'sun', 'lit candle': 'candle', 'lit bulb': 'lamp-on', lightning: 'storm', 'glowing firefly': 'firefly', Moon: 'moon',
  'white paper': 'paper', 'shiny spoon': 'spoon',
  rice: 'bowl', oats: 'wheat', carrot: 'carrot-middle',
  'wet hands': 'tap-on', 'apply soap': 'soap', 'scrub 20 seconds': 'hand', rinse: 'water', dry: 'cloth',
  'sea water': 'sea', evaporation: 'sun', 'cloud droplets': 'cloud', 'rain on land': 'rain', 'river runoff': 'river',
};
/** The words that stand for themselves here: elsewhere "orange" could be a colour. */
const PLAIN = new Set(
  ('rock coin water milk juice paper duck rabbit fish spider butterfly turtle frog tadpole froglet caterpillar chick hen duckling eyes ' +
    'roots stem leaf flower seed sea pond desert forest river grass fox mouse owl bird mirror mango banana').split(' '),
);
/** These lessons ask in words on purpose: a picture would answer, or would not be true. */
const WORDS_ONLY = new Set(['s09-03', 's10-06', 's12-01']);

const words = (text: string) => text.split(/[;:>]/);

/** The picture for one card as the child reads it, or nothing. `among` is the whole card set in play. */
export function pictureOf(topic: string, text: string, among: string[] = []): string | undefined {
  if (WORDS_ONLY.has(topic)) return undefined;
  for (const part of [0, 1]) {
    const key = 'cards.' + topic + '.' + part;
    const at = words(t(key)).indexOf(text);
    if (at < 0) continue;
    const english = words(translate('skills.grade2-science.' + key, undefined, 'en'))[at];
    if (english === 'egg') {
      const others = among.map((x) => (x === text ? '' : pictureOf(topic, x)));
      return others.includes('tadpole') ? 'frog-eggs' : others.includes('caterpillar') ? 'leaf-egg' : 'egg';
    }
    const name = SHOWS[english] ?? (PLAIN.has(english) ? english : undefined);
    return name && PICTURES.has(name) ? name : undefined;
  }
  return undefined;
}

/** Pictures for a row of answers: all of them or none, so no card looks special. */
export function picturesOf(topic: string, choices: string[]): string[] | undefined {
  const found = choices.map((c) => pictureOf(topic, c, choices));
  return found.length > 0 && found.every(Boolean) ? (found as string[]) : undefined;
}
