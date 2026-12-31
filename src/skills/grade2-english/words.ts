import { blanks, classify, hear, list, mark, order, pairs, pick, spell, type Bank } from './cards';

const chunks = (s: string) => pairs(s).map((parts) => hear(order('', ...parts), parts.join('')));
const dictate = (s: string) => list(s).map((word) => spell('', word, word));
const teams = (s: string, options: string[]) =>
  list(s).map((word) => {
    const sound = options.find((part) => word.includes(part))!;
    return pick(word, sound, ...options.filter((part) => part !== sound));
  });
export const words: Bank = {
  'e01-01': pairs(
    'cat/hat/cup bell/shell/ball red/bed/rod duck/truck/dog frog/log/fan rain/train/ring fish/dish/fox boat/goat/boot light/kite/leaf tree/bee/toy sock/rock/sun cake/snake/coat',
  ).map(([sound, rhyme, other]) => hear(pick('', rhyme, other), sound)),
  'e01-02': pairs(
    'seat/eat/set farm/arm/far rice/ice/rise stop/top/shop play/lay/pay slip/lip/sip spin/pin/sin train/rain/tin meat/eat/met smile/mile/smell park/ark/part heat/eat/hit',
  ).map(([word, part, other]) => hear(pick('', part, other), word)),
  'e01-03': pairs(
    'cat/cap/pig fan/fat/top bag/bat/toy run/rug/goat bed/bell/lamp sit/sip/pen dot/dog/gum map/mat/tree fin/fit/toad cup/cut/tap pin/pig/gate mud/mug/gate',
  ).map(([word, to, cue]) =>
    hear(spell(`${word} → ___`, to), `Change the last sound in ${word} to the first sound in ${cue}.`),
  ),
  'e01-04': dictate('map red fin log sun cup pat hen sit box mud bug van jet'),
  'e01-05': classify(
    'sl·ip/sh·ip br·ush/ch·op cl·ap/th·in st·ar/ch·ip fr·og/sh·op pl·ay/ch·at fl·ag/th·ick bl·ue/sh·ell',
    'Two sounds',
    'One sound',
  ),
  'e01-06': dictate('lamp nest hand milk tent gift jump belt desk pond mask sand fast wind'),
  'e02-01': pairs('cap/cape kit/kite pin/pine tap/tape cub/cube hop/hope mad/made fin/fine').flatMap(
    ([a, b]) => [hear(pick('', a, b), a), hear(pick('', b, a), b)],
  ),
  'e02-02': pairs('hat/hate hop/hope hid/hide tub/tube bit/bite kit/kite cap/cape tap/tape').flatMap(
    ([a, b]) => [spell(a + ' → ___', b, b), spell(a + ' → ___', a, a)],
  ),
  'e02-03': blanks('tail day sail clay rain play train hay paint tray mail stay', 'ai', 'ay'),
  'e02-04': blanks('coat snow boat grow road low soap show goat row toast glow', 'oa', 'ow'),
  'e02-05': dictate('feet team green leaf seed eat meet peach beach sheep clean wheel'),
  'e02-06': [
    'We sail home.',
    'A boat sank.',
    'Rest both feet.',
    'Rain fell fast.',
    'I see stars.',
    'Pat the goat.',
    'We play ball.',
    'The leaf fell.',
    'A bee buzzed.',
    'My team won.',
    'Road signs help.',
    'I need help.',
  ].map((s, i) => mark(s, s.slice(0, -1).split(' '), [1, 1, 2, 0, 1, 2, 1, 1, 1, 1, 0, 1][i])),
  'e03-01': blanks('farm fork park storm dark corn card horn star short car port', 'ar', 'or'),
  'e03-02': teams('her bird turn fern first burn term shirt curl germ dirt hurt', ['er', 'ir', 'ur']),
  'e03-03': blanks('soil toy coin boy point joy join enjoy oil royal boil voice', 'oi', 'oy'),
  'e03-04': blanks('sound cow cloud brown house now mouth down round town loud owl', 'ou', 'ow'),
  'e03-05': classify(
    'look/food foot/room cook/spoon wood/pool good/tooth stood/soon',
    'Like book',
    'Like moon',
  ),
  'e03-06': classify('cat/city gum/gem coat/cent game/giant cup/circle goat/gym', 'Hard', 'Soft'),
  'e04-01': pairs(
    'apple/2 hat/1 banana/3 sun/1 rabbit/2 potato/3 fish/1 picnic/2 elephant/3 pencil/2 monkey/2 tomato/3',
  ).map(([word, count]) => hear(pick('', count, ...['1', '2', '3'].filter((s) => s !== count)), word)),
  'e04-02': chunks(
    'rab/bit nap/kin bas/ket muf/fin mag/net pic/nic pup/pet kit/ten ten/nis vel/vet hel/met cat/nip',
  ),
  'e04-03': classify(
    'ro·bot/rab·bit ti·ger/nap·kin mu·sic/bas·ket pa·per/mag·net ba·by/kit·ten ze·ro/hel·met',
    'Open',
    'Closed',
  ),
  'e04-04': chunks(
    'ap/ple bot/tle ta/ble lit/tle can/dle puz/zle jun/gle bub/ble tur/tle nee/dle sad/dle sim/ple',
  ),
  'e04-05': pairs(
    'kneel/k wring/w lamb/b knot/k wrist/w comb/b knelt/k wrong/w thumb/b know/k wrap/w climb/b',
  ).map(([w, l]) => pick(w, l, ...[...new Set(w)].filter((x) => x !== l))),
  'e04-06': chunks(
    'po/ta/to pic/nic bas/ket/ball di/no/saur but/ter/fly fan/tas/tic el/e/phant cal/en/dar vol/ca/no pen/cil un/der/stand yes/ter/day',
  ),
  'e05-01': pairs(
    'sun/flower play/ground rain/coat tooth/brush foot/ball sea/shell bath/tub bed/room pan/cake snow/man book/shelf star/fish',
  ).map(([a, b]) => spell(a + b, a + ' ' + b)),
  'e05-02': pairs(
    'un/tie re/play un/pack re/write un/happy re/paint un/zip re/fill un/lock re/build un/kind re/open',
  ).map(([prefix, base]) => spell(prefix + base, base)),
  'e05-03': pairs(
    'care/ful hope/less joy/ful help/less use/ful fear/less pain/ful end/less thank/ful home/less wish/ful harm/less',
  ).map(([a, b]) => spell((b === 'ful' ? 'Full of ' : 'Without ') + a, a + b)),
  'e05-04': pairs(
    'hop/ped run/ning bake/ing stop/ped make/ing drop/ped smile/ing tap/ped sit/ting dance/ing clap/ped swim/ming',
  ).map(([w, e]) => spell(w + ' + ' + (e.endsWith('ed') ? 'ed' : 'ing'), w.replace(/e$/, '') + e)),
  'e05-05': dictate('said could were people friend some does come again have because once'),
  'e05-06': [
    ['She sed yes.', 'said'],
    ['My frend came.', 'friend'],
    ['We hav pets.', 'have'],
    ['They wer here.', 'were'],
    ['Please kome in.', 'come'],
    ['He coud swim.', 'could'],
    ['I want sum.', 'some'],
    ['Do it agen.', 'again'],
    ['Two peple sat.', 'people'],
    ['I saw it wuns.', 'once'],
  ].map(([s, w]) => spell(s, w)),
};
