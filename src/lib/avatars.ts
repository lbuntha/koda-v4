/**
 * Every avatar a child can be, one row each. This is the only list: the picker,
 * the Shop, the City, the library and the server all follow it.
 *
 * To add one:
 *  1. Put its files in `src/assets/models`: `koda-<id>.glb`,
 *     `koda-<id>-portrait.webp` and `full-body/koda-full-<id>.webp`.
 *  2. Add a row here.
 *  3. Run `npm run avatars` (tells the server the new id).
 *
 * An id is saved with the child who chose it: never rename one, never reuse one.
 */
interface AvatarRow {
  id: string;
  /** Where a person comes from (ISO code). Animals and robots have none: they are Koda friends. */
  country?: string;
  /** A robot body: magnetic gloves and a display for a face. */
  robot?: true;
  /** A common name from its country. */
  name: { en: string; km: string };
  /** One or two short sentences, shown when a child picks it. */
  story: { en: string; km: string };
  /** The soft colour behind its picture. */
  tint: string;
  /** Its own legs, shoes and soles, under whatever the child wears. */
  clothes: { suit: string; shoe: string; sole: string };
}

export const AVATARS = [
  {
    id: "bear",
    name: { en: "Bear", km: "ខ្លាឃ្មុំ" },
    story: { en: "Bear gives big hugs and never gives up on a hard question.", km: "ខ្លាឃ្មុំចូលចិត្តឱបមិត្តៗ ហើយមិនដែលបោះបង់ពេលជួបសំណួរពិបាកទេ។" },
    tint: "bg-violet-100 dark:bg-violet-500/20",
    clothes: { suit: "#8d55d4", shoe: "#6836a7", sole: "#d7b2fb" },
  },
  {
    id: "bunny",
    name: { en: "Bunny", km: "ទន្សាយ" },
    story: { en: "Bunny hops everywhere and loves counting carrots.", km: "ទន្សាយលោតលេងគ្រប់ទីកន្លែង ហើយចូលចិត្តរាប់ការ៉ុត។" },
    tint: "bg-pink-100 dark:bg-pink-500/20",
    clothes: { suit: "#38aa9e", shoe: "#24897f", sole: "#f8d4e4" },
  },
  {
    id: "fox",
    name: { en: "Fox", km: "កញ្ជ្រោង" },
    story: { en: "Fox is curious and always asks why.", km: "កញ្ជ្រោងចង់ដឹងចង់ឃើញ ហើយតែងតែសួរថា «ហេតុអ្វី?»" },
    tint: "bg-orange-100 dark:bg-orange-500/20",
    clothes: { suit: "#d76e31", shoe: "#72362a", sole: "#f6c57f" },
  },
  {
    id: "penguin",
    name: { en: "Penguin", km: "ភេនឃ្វីន" },
    story: { en: "Penguin loves swimming, and sliding on the ice with friends.", km: "ភេនឃ្វីនចូលចិត្តហែលទឹក និងរអិលលេងលើទឹកកកជាមួយមិត្តៗ។" },
    tint: "bg-sky-100 dark:bg-sky-500/20",
    clothes: { suit: "#253260", shoe: "#e09746", sole: "#ffd497" },
  },
  {
    id: "owl",
    name: { en: "Owl", km: "ទីទុយ" },
    story: { en: "Owl reads a story every night before bed.", km: "ទីទុយអានរឿងមួយរាល់យប់ មុនពេលចូលគេង។" },
    tint: "bg-teal-100 dark:bg-teal-500/20",
    clothes: { suit: "#8c52b9", shoe: "#ed9e30", sole: "#e3b680" },
  },
  {
    id: "piko",
    robot: true,
    name: { en: "PIKO", km: "ពីកូ" },
    story: { en: "PIKO is a little robot who loves puzzles.", km: "ពីកូជាមនុស្សយន្តតូចមួយដែលចូលចិត្តល្បែងផ្គុំរូប។" },
    tint: "bg-amber-100 dark:bg-amber-500/20",
    clothes: { suit: "#1d3150", shoe: "#ffbc19", sole: "#46ffdc" },
  },
  {
    id: "lime",
    robot: true,
    name: { en: "Lime", km: "ឡាយម៍" },
    story: { en: "Lime is a cheerful robot who loves to dance.", km: "ឡាយម៍ជាមនុស្សយន្តរួសរាយដែលចូលចិត្តរាំ។" },
    tint: "bg-lime-100 dark:bg-lime-500/20",
    clothes: { suit: "#1d3150", shoe: "#99d628", sole: "#bbfa34" },
  },
  {
    id: "violet",
    robot: true,
    name: { en: "Violet", km: "វីយ៉ូឡែត" },
    story: { en: "Violet is a quiet robot who loves drawing.", km: "វីយ៉ូឡែតជាមនុស្សយន្តស្ងប់ស្ងាត់ដែលចូលចិត្តគូររូប។" },
    tint: "bg-indigo-100 dark:bg-indigo-500/20",
    clothes: { suit: "#1d3150", shoe: "#8581ed", sole: "#aa9aff" },
  },
  {
    id: "srey",
    country: "KH",
    name: { en: "Thana", km: "ថាណា" },
    story: { en: "Thana lives in Cambodia. She loves reading stories to her little brother.", km: "ថាណារស់នៅប្រទេសកម្ពុជា។ នាងចូលចិត្តអានរឿងឱ្យប្អូនប្រុសស្ដាប់។" },
    tint: "bg-rose-100 dark:bg-rose-500/20",
    clothes: { suit: "#1d3150", shoe: "#202841", sole: "#f9f7ef" },
  },
  {
    id: "dara",
    country: "KH",
    name: { en: "Dara", km: "ដារ៉ា" },
    story: { en: "Dara lives in Cambodia. He plays football after school and is quick with numbers.", km: "ដារ៉ារស់នៅប្រទេសកម្ពុជា។ គាត់លេងបាល់ទាត់ក្រោយម៉ោងរៀន ហើយពូកែគិតលេខ។" },
    tint: "bg-cyan-100 dark:bg-cyan-500/20",
    clothes: { suit: "#1d3150", shoe: "#172039", sole: "#f9f7ef" },
  },
  {
    id: "maya",
    country: "US",
    name: { en: "Sarita", km: "សារីតា" },
    story: { en: "Sarita lives in the United States. She loves music, bright colours and science.", km: "សារីតារស់នៅសហរដ្ឋអាមេរិក។ នាងចូលចិត្តតន្ត្រី ពណ៌ស្រស់ៗ និងវិទ្យាសាស្ត្រ។" },
    tint: "bg-fuchsia-100 dark:bg-fuchsia-500/20",
    clothes: { suit: "#384774", shoe: "#ba3978", sole: "#f9f7ef" },
  },
  {
    id: "ethan",
    country: "US",
    name: { en: "Kaydan", km: "ខេដិន" },
    story: { en: "Kaydan lives in the United States. He builds model rockets and loves space.", km: "ខេដិនរស់នៅសហរដ្ឋអាមេរិក។ គាត់ចូលចិត្តធ្វើរ៉ុក្កែតគំរូ និងរៀនអំពីលំហអាកាស។" },
    tint: "bg-blue-100 dark:bg-blue-500/20",
    clothes: { suit: "#354967", shoe: "#116e9f", sole: "#f9f7ef" },
  },
  {
    id: "julliana",
    country: "US",
    name: { en: "Julliana", km: "ជូលីយ៉ាណា" },
    story: { en: "Julliana lives in the United States with her Khmer parents.", km: "ជូលីយ៉ាណារស់នៅសហរដ្ឋអាមេរិកជាមួយឪពុកម្តាយរបស់នាងដែលជាជនជាតិខ្មែរ។" },
    tint: "bg-teal-100 dark:bg-teal-500/20",
    clothes: { suit: "#344469", shoe: "#df5d72", sole: "#f9f7ef" },
  },
  {
    id: "jutta",
    country: "DE",
    name: { en: "Jutta", km: "ជុតតា" },
    story: { en: "Jutta is 12 and lives in Germany. She spots patterns in tricky puzzles and loves showing friends how she solved them.", km: "ជុតតាមានអាយុ ១២ ឆ្នាំ រស់នៅប្រទេសអាល្លឺម៉ង់។ នាងពូកែរកឃើញលំនាំក្នុងល្បែងផ្គុំរូបពិបាកៗ ហើយចូលចិត្តបង្ហាញមិត្តភក្តិពីរបៀបដែលនាងដោះស្រាយ។" },
    tint: "bg-purple-100 dark:bg-purple-500/20",
    clothes: { suit: "#293452", shoe: "#6951bf", sole: "#f9f7ef" },
  },
  {
    id: "rith",
    country: "KH",
    name: { en: "Rith", km: "រិទ្ធ" },
    story: { en: "Rith builds kites and races them with his friends.", km: "រិទ្ធចូលចិត្តធ្វើខ្លែង និងបង្ហោះខ្លែងជាមួយមិត្តភក្តិ។" },
    tint: "bg-orange-100 dark:bg-orange-500/20",
    clothes: { suit: "#283652", shoe: "#d75d22", sole: "#f9f7ef" },
  },
  {
    id: "bopha",
    country: "KH",
    name: { en: "Bopha", km: "បុប្ផា" },
    story: { en: "Bopha draws the flowers in her garden.", km: "បុប្ផាចូលចិត្តគូររូបផ្កាក្នុងសួនរបស់នាង។" },
    tint: "bg-pink-100 dark:bg-pink-500/20",
    clothes: { suit: "#283652", shoe: "#c43268", sole: "#f9f7ef" },
  },
  {
    id: "sokha",
    country: "KH",
    name: { en: "Sokha", km: "សុខា" },
    story: { en: "Sokha counts the stars with her grandmother.", km: "សុខាចូលចិត្តរាប់ផ្កាយជាមួយជីដូនរបស់នាង។" },
    tint: "bg-emerald-100 dark:bg-emerald-500/20",
    clothes: { suit: "#283652", shoe: "#06776f", sole: "#f9f7ef" },
  },
] as const satisfies readonly AvatarRow[];

export type KodaAvatarId = (typeof AVATARS)[number]["id"];
export type Avatar = Omit<AvatarRow, "id"> & { id: KodaAvatarId };

const BY_ID = new Map<string, Avatar>(AVATARS.map((a) => [a.id, a]));
export const avatarOf = (id: KodaAvatarId): Avatar => BY_ID.get(id)!;

/** One value per avatar, taken from its row. */
export const perAvatar = <T>(of: (avatar: Avatar) => T) =>
  Object.fromEntries(AVATARS.map((a) => [a.id, of(a)])) as Record<KodaAvatarId, T>;

const say = (words: { en: string; km: string }, language: string) => (language === "km" ? words.km : words.en);
export const avatarName = (id: KodaAvatarId, language: string) => say(avatarOf(id).name, language);
export const avatarStory = (id: KodaAvatarId, language: string) => say(avatarOf(id).story, language);

/** A row of the picker: one country's avatars, or (no country) the Koda friends. */
export interface AvatarGroup { country?: string; avatars: KodaAvatarId[] }

/** The avatars by country: the child's own country, then the Koda friends, then the other countries. */
export function avatarGroups(ids: readonly KodaAvatarId[], own?: string | null): AvatarGroup[] {
  const groups = new Map<string, KodaAvatarId[]>();
  for (const id of ids) {
    const key = avatarOf(id).country ?? "";
    groups.set(key, [...(groups.get(key) ?? []), id]);
  }
  const rank = (country: string) => (country && country === own ? 0 : country ? 2 : 1);
  return [...groups].sort(([a], [b]) => rank(a) - rank(b)).map(([country, avatars]) => ({ ...(country && { country }), avatars }));
}
