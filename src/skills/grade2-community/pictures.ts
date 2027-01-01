import { translate } from '../../lib/i18n';
import en from './locales/en.json';
import { t } from './round';

/** The 3D picture for a word in these lessons, by its English. Left out when no picture shows it truly. */
const SHOWS: Record<string, string> = {
  School: 'school', Shop: 'stall', Clinic: 'hospital', Park: 'tree-big', Farm: 'farm', Library: 'shelf', Gate: 'gate', Garden: 'garden', Market: 'basket',
  Drums: 'drum', Lanterns: 'lantern', 'Boat race': 'boat', Songs: 'guitar', 'Family meal': 'soup', Games: 'ball', Flowers: 'flower',
  'Missing books': 'book', 'Fallen tree': 'log', 'Broken streetlamp': 'lamp', 'Leaking pipe': 'tap-on', 'Uncollected rubbish': 'bottle-flat',
  Clay: 'clay', 'Make pots': 'pot', 'Sell pots': 'stall', Logs: 'log', 'Cut planks': 'plank', 'Build tables': 'table',
  Wheat: 'wheat', 'Grind flour': 'flour', 'Bake bread': 'bread', Fruit: 'mango', 'Press juice': 'juice', 'Fill bottles': 'bottle',
  Benches: 'bench', Gates: 'gate', Trees: 'tree-big', Lights: 'lamp-on', Bins: 'bin-blue',
  'Heavy rain': 'rain', 'New books': 'book', 'Hot sun': 'sun',
  lake: 'lake', 'fertile fields': 'plain', clay: 'clay', seawater: 'sea', timber: 'log',
  household: 'house', 'wash our dishes': 'plate', 'tidy our bedroom': 'bed', 'set class times': 'clock', 'lend class books': 'book', 'fix a public road': 'cone-orange', 'repair streetlights': 'lamp',
  'use bins': 'bin-blue', 'whisper in the library': 'shelf', 'walk on wet floors': 'mop', 'return borrowed books': 'book',
  bread: 'bread', 'clay bowl': 'bowl', shirt: 'dress', 'wooden desk': 'table', 'woven mat': 'rug', desk: 'table', book: 'book', 'bus ride': 'bus', 'shoe repair': 'shoe',
  'Cambodian flag': 'cambodia', 'Japanese flag': 'japan', 'Vietnamese flag': 'vietnam',
  'Angkor Wat': 'angkor', 'Angkor Wat at its founding': 'angkor', 'Eiffel Tower': 'eiffel', 'Mount Fuji': 'mountain', 'Bokor mountain': 'mountain',
  'lake fish': 'fish', 'rice fields': 'plain', 'sea salt ponds': 'sea', 'clay deposits': 'clay',
  'mountain height': 'mountain', 'river valleys': 'river', 'bus stops': 'bus', 'house numbers': 'house', 'land elevation': 'hill',
  'banana peel': 'peel', 'apple core': 'apple-core', 'clean paper': 'paper', cardboard: 'box', 'drink can': 'can', 'tin lid': 'can-flat',
  'We moved to start a job.': 'city', 'We moved to study nearby.': 'school', 'We went to live with Grandma.': 'house', 'Our house flooded.': 'rain', 'We needed more rooms.': 'box',
};

const parts = (text: string) => text.split(/[;:>]/);
let shownFor = '';
let shown = new Map<string, string>();

/** Every word in the learner's language, with its picture. Made again only when the language changes. */
function wordsNow() {
  const language = t('places');
  if (language === shownFor) return shown;
  shownFor = language;
  shown = new Map();
  const { lessons: _lessons, cards, about: _about, ...lists } = en as Record<string, unknown>;
  const keys = [
    ...Object.keys(lists).filter((key) => String(lists[key]).includes(';')),
    ...Object.keys(cards as object).map((id) => 'cards.' + id + '.0'),
  ];
  for (const key of keys) {
    const english = parts(translate('skills.grade2-community.' + key, undefined, 'en'));
    parts(t(key)).forEach((word, i) => {
      const name = SHOWS[english[i]];
      if (name) shown.set(word, name);
    });
  }
  return shown;
}

export const pictureOf = (text: string): string | undefined => wordsNow().get(text);

/** Pictures for a row of answers: all of them or none, so no card looks special. */
export function picturesOf(options: string[]): string[] | undefined {
  const found = options.map(pictureOf);
  return found.length > 0 && found.every(Boolean) && new Set(found).size === found.length ? (found as string[]) : undefined;
}
