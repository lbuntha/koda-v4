/**
 * What Koda City's signs say (SC4-02): short, true facts a child in grades 1–6
 * can read in a few seconds. Each card is content, written in both languages
 * (not translated app labels): the child sees their own language first and the
 * other one beneath it.
 *
 * Starter set written 2026-12-21 for the owner to review. Since SC12a these
 * live in City Studio (server/app/city_card_seed.json holds the same 20); this
 * copy is what a phone shows before it has ever reached the server. Never reuse
 * an id: a child's "discovered" marks are kept by id.
 */
export interface SignCard {
  id: string;
  en: string;
  km: string;
}

export const SIGN_CARDS: readonly SignCard[] = [
  { id: "sun-star", en: "The Sun is a star.", km: "ព្រះអាទិត្យជាផ្កាយមួយ។" },
  { id: "spider-legs", en: "A spider has 8 legs.", km: "សត្វពីងពាងមានជើង 8។" },
  { id: "plants-grow", en: "Plants need water and sunlight to grow.", km: "រុក្ខជាតិត្រូវការទឹក និងពន្លឺថ្ងៃ ដើម្បីលូតលាស់។" },
  { id: "mekong", en: "The Mekong is one of the longest rivers in Asia.", km: "ទន្លេមេគង្គ ជាទន្លេវែងជាងគេមួយនៅអាស៊ី។" },
  { id: "flag-angkor", en: "Angkor Wat is on Cambodia's flag.", km: "ប្រាសាទអង្គរវត្ត មាននៅលើទង់ជាតិកម្ពុជា។" },
  { id: "week-days", en: "A week has 7 days.", km: "មួយសប្តាហ៍មាន 7 ថ្ងៃ។" },
  { id: "bees-honey", en: "Bees make honey.", km: "ឃ្មុំធ្វើទឹកឃ្មុំ។" },
  { id: "cross-road", en: "Look left and right before you cross the road.", km: "មើលឆ្វេង មើលស្តាំ មុនពេលឆ្លងផ្លូវ។" },
  { id: "heart-muscle", en: "Your heart is a muscle.", km: "បេះដូងរបស់យើងជាសាច់ដុំ។" },
  { id: "ice-zero", en: "Water turns to ice at 0 °C.", km: "ទឹកក្លាយជាទឹកកក នៅ 0 អង្សាសេ។" },
  { id: "tonle-sap", en: "Tonle Sap is the biggest lake in Cambodia.", km: "បឹងទន្លេសាប ជាបឹងធំជាងគេនៅកម្ពុជា។" },
  { id: "moon-earth", en: "The Moon goes round the Earth.", km: "ព្រះច័ន្ទវិលជុំវិញផែនដី។" },
  { id: "fish-gills", en: "Fish breathe with gills.", km: "ត្រីដកដង្ហើមតាមស្រកី។" },
  { id: "read-daily", en: "Reading a little every day helps you learn fast.", km: "អានបន្តិចរៀងរាល់ថ្ងៃ ជួយឲ្យរៀនបានលឿន។" },
  { id: "rainbow", en: "A rainbow has 7 colours.", km: "ឥន្ទធនូមាន 7 ពណ៌។" },
  { id: "elephant", en: "Elephants are the biggest animals on land.", km: "ដំរីជាសត្វធំជាងគេនៅលើគោក។" },
  { id: "wash-hands", en: "Wash your hands before you eat.", km: "លាងដៃមុនពេលញ៉ាំបាយ។" },
  { id: "year-months", en: "A year has 12 months.", km: "មួយឆ្នាំមាន 12 ខែ។" },
  { id: "trees-air", en: "Trees help keep the air clean.", km: "ដើមឈើជួយឲ្យខ្យល់បរិសុទ្ធ។" },
  { id: "earth-round", en: "The Earth is round, like a ball.", km: "ផែនដីមានរាងមូល ដូចបាល់។" },
];

/**
 * A card's picture: shared art `sign-<id>` (src/assets/svg/city-signs), so it can be
 * retouched or replaced on the Art page without a release, and still works offline.
 */
export const signArt = (card: Pick<SignCard, "id">) => `sign-${card.id}`;

/** Which card a sign shows today: each sign differs, and they all change each day. */
export function cardFor(sign: number, day: Date = new Date(), cards: readonly SignCard[] = SIGN_CARDS): SignCard {
  const days = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86_400_000);
  return cards[(days * 7 + sign * 5) % cards.length];
}

const KEY = "koda_city_signs_v1";

function read(): Record<string, string[]> {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

/** The cards this learner has read. Private: kept on this device only, never shared or rewarded. */
export function discoveredCards(learner: string): ReadonlySet<string> {
  return new Set(read()[learner] ?? []);
}

/** Mark a card as read. True when it is new for this learner. */
export function discoverCard(learner: string, id: string): boolean {
  const all = read();
  const mine = all[learner] ?? [];
  if (mine.includes(id)) return false;
  all[learner] = [...mine, id];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* Storage full or blocked: reading still works, it just isn't remembered. */
  }
  return true;
}
