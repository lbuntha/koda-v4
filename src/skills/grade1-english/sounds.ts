import { choose, heard, lines, photo, sorts, spell, split, type Row, type Topic } from './rows';

/* Units 1 to 8: hear sounds, spell them, read words, then lines. */
const T = (kind: Topic['kind'], title: string, goal: string, ask: string, help: string, rows: Row[], more: Partial<Topic> = {}): Topic => ({
  kind, title, goal, ask, help, rows, ...more,
});
const ear = { hear: true };
const tiles = { letters: true };
const beats = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const [word, n] = row.split(' ');
    return { see: ['*' + word], say: [word + '.'], cards: ['dot'], answer: Array.from({ length: Number(n) }, () => 'dot') };
  });
/** `cat hen hat cap`: say the first, change it like the second, and get the third. */
const swaps = (where: string, ...rows: string[]): Row[] =>
  rows.map((row) => {
    const [from, like, right, wrong] = row.split(' ');
    const cards = [right, wrong, from].map((x) => '*' + x);
    return { say: [`Say ${from}. Now ${where} it like ${like}.`], cards, answer: [cards[0]] };
  });
const slowly = (...rows: string[]): Row[] =>
  rows.map((row) => {
    const [sounds, ...wrong] = split(row);
    const word = sounds.replaceAll(' ', '');
    const cards = [word, ...wrong].map((x) => '*' + x);
    return { say: [sounds.split(' ').join('... ') + '.'], cards, answer: [cards[0]] };
  });
const quietE = (...words: string[]): Row[] =>
  words.map((word) => ({ see: [word.slice(0, -1)], say: [word + '.'], cards: [...new Set([...word, 'a', 'i', 'o', 's'])].slice(0, 8), answer: [...word] }));
const findWord = 'Find the word you hear.';
const readWord = 'Read the word. Find its picture.';
const spellIt = 'Listen. Build the word.';
const readLine = 'Read it. Find the picture that matches.';

export const sounds: Record<string, readonly [string, Record<string, Topic>]> = {
  hear: ['Hear the Sounds', {
    rhyme: T('pick', 'Find the Rhyme', 'Hear which words end the same way.', 'Which one rhymes?', 'Say both words. Do they end the same way?',
      ['snake cake snow', 'goat boat gate', 'bee tree bed', 'star car ship', 'clock sock cloud', 'shell bell shoe', 'moon spoon mop', 'jet net jar', 'frog log fish', 'phone bone fan', 'fox box fish'].map((r) => {
        const [word, ...cards] = r.split(' ');
        return { see: ['*' + word], say: [word + '.'], cards: cards.map((c) => '*' + c), answer: ['*' + cards[0]] };
      }), ear),
    beats: T('count', 'Clap the Beats', 'Count the beats in longer words.', 'Clap the word. Add one dot for each clap.', 'Say the word slowly. Clap each part, then count your claps.',
      beats('turtle 2', 'banana 3', 'spider 2', 'elephant 3', 'caterpillar 4', 'goat 1', 'monkey 2', 'butterfly 3', 'umbrella 3', 'rabbit 2', 'octopus 3')),
    parts: T('pick', 'Push Two Parts Together', 'Join the start and the end of a word.', 'Push the parts together. What is it?', 'Say the two parts again, a little faster each time.',
      slowly('sh ip/shell/zip', 'f ish/fan/ship', 'm oon/mop/spoon', 'g oat/gate/boat', 'd uck/dog/sock', 'l ock/log/rock', 'b ell/bee/shell', 'c ake/cat/snake', 'n est/net/nut', 'r ing/rug/rock', 'b oat/bat/goat')),
    push: T('pick', 'Push the Sounds Together', 'Join three or four sounds into a word.', 'Push the sounds together. What is it?', 'Say the sounds again, a little faster each time.',
      slowly('s u n/sock/fan', 'n e t/nut/jet', 'd u ck/dog/sock', 'f r o g/log/fish', 'm i l k/map/mop', 'l a m p/log/map', 'd r u m/duck/dog', 'ch i ck/cheese/duck', 'b u g/bag/rug', 'f l a g/fan/bag', 'n e s t/net/nut')),
    dots: T('count', 'A Dot for Each Sound', 'Hear every sound in a word.', 'Add one dot for each sound you hear.', 'Stretch the word out. Some sounds are made by two letters.',
      beats('ship 3', 'frog 4', 'bee 2', 'nest 4', 'duck 3', 'milk 4', 'shoe 2', 'drum 4', 'fish 3', 'lamp 4', 'key 2')),
    first: T('pick', 'Swap the First Sound', 'Change the start of a word to make a new one.', 'What is the new word?', 'Keep the end of the word. Change only the first sound.',
      swaps('start', 'cat hen hat cap', 'dog lion log lock', 'jet nose net nest', 'pan fish fan fox', 'bug rain rug ring', 'sock ring rock rug', 'boat gift goat gate', 'bell shoe shell ship', 'car jump jar jet', 'pen hand hen hat', 'map cup cap cat')),
    last: T('pick', 'Swap the Last Sound', 'Change the end of a word to make a new one.', 'What is the new word?', 'Keep the start of the word. Change only the last sound.',
      swaps('end', 'cat moon can cap', 'pig sun pin pan', 'cat ship cap can', 'bag net bat ball', 'cap goat cat cup', 'bat dog bag bug', 'pin bug pig pan', 'can soap cap cat', 'ham nut hat hen', 'hat drum ham hen', 'cub mop cup cap')),
  }],
  short: ['Letters to Words', {
    letter: T('pick', 'First Letter', 'Choose the letter for a first sound.', 'Which letter does it start with?', 'Say the word. Hold on to the first sound.',
      choose('*dog/d/b/p', '*bat/b/d/p', '*goat/g/j/c', '*jar/j/g/y', '*van/v/f/w', '*fan/f/v/p', '*web/w/v/m', '*nest/n/m/h', '*moon/m/n/w', '*pig/p/b/q', '*lion/l/i/t').map((r) => ({ ...r, say: [r.see![0].slice(1) + '.'] })), tiles),
    reada: T('pick', 'Read Short A', 'Read words with a in the middle.', readWord, 'Say each sound, then push them together.',
      photo('cat can cap', 'map mop cap', 'van fan pan', 'bag bat bug', 'ham hat hen', 'pan pen pin', 'cap cup cat', 'fan van fish', 'bat bag cat', 'hat ham hen', 'can cat cup')),
    readi: T('pick', 'Read Short I', 'Read words with i in the middle.', readWord, 'Look at the middle letter. Say its sound first.',
      photo('pig pin bag', 'pin pan pig', 'ship shell fish', 'zip ship web', 'fish fan ship', 'bib bat web', 'milk map mop', 'chick duck ship', 'kick duck sock', 'swim ship drum')),
    hearo: T('pick', 'Hear Short O', 'Hear o in the middle and find the word.', findWord, 'Listen for the middle sound. Then check the middle letter.',
      heard('hop hip hat', 'pot pat pet', 'log leg lag', 'dot dig dad', 'top tap tip', 'cot cat cut', 'fox fix fan', 'job jab jam', 'rod red rid', 'not net nut', 'mop map men')),
    spelle: T('build', 'Spell Short E', 'Spell words with e in the middle.', spellIt, 'Say the word slowly. Put the sounds in order.',
      spell('hen net bed pen jet web', 'h e n:a i m', 'n e t:u i m', 'b e d:a i p', 'p e n:i a b', 'j e t:a u g', 'w e b:i a d', 'r e d:i o b', 'l e g:o a k', 't e n:i a m', 'g e t:o i j', 'w e t:i a d'), tiles),
    readu: T('pick', 'Read Short U', 'Read words with u in the middle.', readWord, 'Look at the middle letter. Say its sound first.',
      photo('bug bag bus', 'cup cap cub', 'rug bug bag', 'nut net sun', 'bus bug box', 'cub cup cap', 'sun nut fan', 'duck sock dog', 'drum duck mop', 'jump cup lamp')),
    middle: T('pick', 'Which Middle Sound?', 'Tell short vowels apart.', findWord, 'Stretch the middle sound. Then check each middle letter.',
      heard('pin pan pen', 'bag bug big', 'cut cat cot', 'hot hat hut', 'ten tin tan', 'bed bad bud', 'pot pat pet', 'sit sat set', 'fun fan fin', 'leg log lug', 'nut net not')),
  }],
  pairs: ['Letters That Team Up', {
    starts: T('build', 'Two Sounds at the Start', 'Keep both sounds at the start of a word.', spellIt, 'There are two sounds before the vowel. Keep them both.',
      spell('frog drum flag crab swim clap stem', 'f r o g:l a p', 'd r u m:t a n', 'f l a g:r o k', 'c r a b:l o d', 's t e m:p a n', 's w i m:l a n', 's t o p:p a b', 'c l a p:r o b', 's n a p:m o b', 'f l a t:r e d', 't r i p:d a b'), tiles),
    ends: T('build', 'Two Sounds at the End', 'Keep both sounds at the end of a word.', spellIt, 'There are two sounds after the vowel. Keep them both.',
      spell('nest lamp milk hand sand jump pond', 'n e s t:a m d', 'l a m p:o n b', 'm i l k:e n t', 'h a n d:e m t', 't e n t:i m d', 's a n d:e m t', 'j u m p:o n b', 'p o n d:a m t', 'b e l t:a k d', 'v e s t:f a d', 'l e f t:a d s'), tiles),
    sh: T('build', 'S and H Together', 'Spell the one sound that sh makes.', spellIt, 'Listen for the quiet sound. S and h make it together.',
      spell('ship fish', 'sh i p:s h ch', 'f i sh:s h ch', 'sh o p:s ch a', 'd i sh:s ch e', 'w i sh:s ch a', 'c a sh:s ch u', 'sh e d:s ch i', 'r u sh:s ch a', 'sh u t:s ch o', 'b r u sh:s ch a'), tiles),
    ch: T('build', 'C and H Together', 'Spell the one sound that ch makes.', spellIt, 'It starts like chair. C and h make that sound together.',
      spell('chick bench', 'ch i ck:sh c k', 'ch i p:sh c a', 'ch i n:sh c a', 'ch o p:sh c a', 'm u ch:sh c a', 'r i ch:sh c a', 'ch a t:sh c o', 'l u n ch:sh c a', 'b e n ch:sh c a', 'ch e ck:sh c i'), tiles),
    th: T('sort', 'Thin or This?', 'Hear the two sounds of th.', 'Is the th like thin, or like this?', 'Hold your neck and say it. Does it buzz, like this?',
      sorts('thin/this', true, 'thumb=thin, then=this', 'that=this, bath=thin, three=thin', 'thick=thin, them=this, the=this', 'tooth=thin, those=this, thing=thin', 'they=this, think=thin, there=this', 'path=thin, these=this, moth=thin', 'than=this, third=thin, that=this', 'mouth=thin, then=this, thumb=thin'), ear),
    ck: T('build', 'C and K at the End', 'Spell ck after a short vowel.', spellIt, 'A short word can end with c and k together. They make one sound.',
      spell('duck sock rock lock kick', 'd u ck:c k a', 's o ck:c k a', 'r o ck:c k a', 'l o ck:c k u', 'k i ck:c e g', 'b a ck:c k e', 'n e ck:c k a', 's i ck:c k a', 'p a ck:c k i', 'l u ck:c k a'), tiles),
    caption: T('pick', 'Read a Caption', 'Read a few words and match a picture.', readLine, 'Read every word. Check the last one too.',
      lines('A duck and a sock/duck+sock/duck+rock/dog+sock', 'A chick and a shell/chick+shell/chick+bell/duck+shell', 'A fish and a ship/fish+ship/fish+chick/frog+ship', 'A frog and a rock/frog+rock/frog+lock/fox+rock', 'A crab and a flag/crab+flag/crab+fan/cat+flag', 'A drum and a lamp/drum+lamp/drum+map/duck+lamp', 'A nest and a hen/nest+hen/net+hen/nest+pen', 'A lock and a bench/lock+bench/sock+bench/lock+box', 'A hand and a brush/hand+toothbrush/hand+bus/hat+toothbrush')),
  }],
  magic: ['The Quiet E', {
    name: T('sort', 'Does the Vowel Say Its Name?', 'Tell short and long vowels apart.', 'Does the vowel say its own name?', 'Say the word slowly. Do you hear the letter’s name inside it?',
      sorts('Yes/No', true, 'cap=No, cape=Yes', 'kite=Yes, pin=No, rope=Yes', 'mop=No, cube=Yes, cake=Yes', 'cub=No, bone=Yes, hat=No', 'gate=Yes, log=No, bike=Yes', 'home=Yes, can=No, bib=No', 'game=Yes, time=Yes, bus=No', 'fox=No, nose=Yes, ham=No'), ear),
    cape: T('build', 'Cap to Cape', 'Add a quiet e so that a says its name.', 'Listen. Make this new word.', 'Keep every letter. What can go at the end without a sound?', quietE('cape', 'tape', 'made', 'cane', 'plane', 'hate', 'rate', 'fade', 'mate', 'scrape'), tiles),
    kite: T('build', 'Kit to Kite', 'Add a quiet e so that i says its name.', 'Listen. Make this new word.', 'Keep every letter. What can go at the end without a sound?', quietE('kite', 'bite', 'pine', 'hide', 'ride', 'fine', 'ripe', 'slide', 'dime', 'shine'), tiles),
    longo: T('pick', 'O and a Quiet E', 'Read words like bone and hope.', findWord, 'Is there a quiet e at the end? Then o says its name.',
      heard('hope hop hip', 'note not net', 'rode rod red', 'home ham hum', 'joke jog job', 'rope rip rap', 'bone bin bun', 'nose nod nut', 'stone stop step', 'robe rob rub')),
    longu: T('pick', 'U and a Quiet E', 'Read words like cube and tune.', findWord, 'Is there a quiet e at the end? Then u has its long sound.',
      heard('cube cub cab', 'cute cut cot', 'tube tub tab', 'huge hug hog', 'use us as', 'mule mud men', 'tune ten tan', 'rule rug rub', 'flute flat flip', 'rude red rid')),
    sort: T('sort', 'Sort the Long Vowels', 'Read new words by their long vowel.', 'Read each word. Which one does it sound like?', 'Look at the letter before the last sound. Say its name.',
      sorts('cake/kite/bone', false, 'lake=cake, hive=kite', 'game=cake, time=kite, home=bone', 'rope=bone, bike=kite, gate=cake', 'five=kite, made=cake, hole=bone', 'wave=cake, nose=bone, line=kite', 'joke=bone, face=cake, slide=kite', 'smile=kite, stone=bone, plane=cake', 'shape=cake, nine=kite, globe=bone')),
    fresh: T('pick', 'Read a New Line', 'Read a whole line on your own.', readLine, 'Read every word. Look for a quiet e.',
      lines('The cat has a cake./cat+cake/cat+cap/can+cake', 'The dog has a bone./dog+bone/dog+box/doll+bone', 'The kite is on the gate./kite+gate/kitten+gate/kite+goat', 'The hen got the rope./hen+rope/hen+rock/pen+rope', 'The pig has five nuts./pig+nut+nut+nut+nut+nut/pig+nut+nut/pin+nut+nut+nut+nut+nut', 'The fox hid the cone./fox+cone-orange/fox+can/box+cone-orange', 'The duck is at home./duck+home-stilts/duck+ham/sock+home-stilts', 'The bug is on the cube./bug+cube-blue/bug+cub/bag+cube-blue', 'I ride to the lake./bus+lake/bus+log/bug+lake')),
  }],
  teams: ['Vowel Teams', {
    ai: T('pick', 'Rain and Play', 'Read words with ai and ay.', findWord, 'Find the two letters that say the name of a.',
      heard('rain ran run', 'play plan plum', 'tail tall tell', 'day dad did', 'wait wet wag', 'say sad sat', 'mail mall mill', 'pay pad pat', 'train trap trip', 'way wag wig', 'paint pant pond')),
    ee: T('pick', 'Bee and Leaf', 'Read words with ee and ea.', readWord, 'Find the two letters that say the name of e.',
      photo('bee bed bell', 'leaf log lamp', 'sheep ship shell', 'tree tray drum', 'seed sand sun', 'sea sun sand', 'cheese chick chair', 'queen bee doctor', 'eat ant egg', 'sleep ship lamp')),
    oa: T('pick', 'Boat and Snow', 'Read words with oa and ow.', findWord, 'Find the two letters that say the name of o.',
      heard('boat bat bit', 'coat cat cot', 'snow snap spin', 'road rod red', 'grow grab grub', 'soap sap sip', 'slow slap slip', 'low lap lip', 'toast test tusk', 'show shop ship', 'float flat flop')),
    igh: T('pick', 'Light and Fly', 'Read words with igh and a final y.', findWord, 'Look for i, g, h together, or y at the end.',
      heard('night net nut', 'light lit let', 'fly flat flip', 'my me mad', 'high hid had', 'sky skip skin', 'right rat rot', 'cry crab crib', 'fight fit fat', 'dry drip drum', 'bright brat brag')),
    which: T('pick', 'Which Spelling Is Right?', 'Choose the right spelling of a long vowel.', 'Which spelling is right?', 'Think of a word you know with the same sound.',
      choose('*rain/rain/rane/rayn', '*goat/goat/gote/gowt', '*tree/tree/trea/trey', '*leaf/leaf/leef/lefe', '*snow/snow/snoa/snoe', '*boat/boat/bote/bowt', '*sheep/sheep/sheap/shepe', '*soap/soap/sope/sowp', '*cake/cake/caik/cayk', '*kite/kite/kight/kiet', '*seed/seed/sead/sede')),
    spell: T('build', 'Spell with a Team', 'Spell words where two letters work together.', spellIt, 'Say the word slowly. Which team makes the long sound?',
      spell('rain goat tree boat snow soap', 'r ai n:ay a ea', 'g oa t:ow o ai', 't r ee:ea e ay', 'p l ay:ai a ee', 's ea t:ai e oa', 'b oa t:ow o ea', 's n ow:oa o ee', 'l igh t:i ai ee', 'd ay:ai a ee', 'f ee t:ay e oa', 's oa p:ow o ai'), tiles),
    line: T('pick', 'Read a Long Vowel Line', 'Read a new line with vowel teams.', readLine, 'Find the teams first. Then read the whole line.',
      lines('The goat can eat the leaf./goat+leaf/goat+seed/sheep+leaf', 'The sheep is on the boat./sheep+boat/ship+boat/sheep+bat', 'I see a bee in the tree./bee+tree/bell+tree/bee+tray', 'The queen has the soap./queen+soap/queen+soup/duck+soap', 'It may rain on the goat./rain+goat/ring+goat/rain+gate', 'The seed is in the snow./seed+snow/seed+sun/sand+snow', 'I can see the light at sea./lamp-on+sea/leaf+sea/lamp-on+seed', 'The train is by the tree./train+tree/tray+tree/train+tray', 'We feed the sheep at night./sheep+moon/ship+moon/sheep+sun')),
  }],
  sounds: ['More Vowel Sounds', {
    ar: T('pick', 'Car and Star', 'Read words with ar.', findWord, 'Look for a and r side by side.',
      heard('car cat can', 'farm fan fat', 'park pack pick', 'star stay sat', 'jar jam jet', 'dark duck deck', 'arm am aim', 'shark shack shake', 'hard had hid', 'yard yam yes', 'barn ban bone')),
    or: T('pick', 'Fork and Corn', 'Read words with or.', findWord, 'Look for o and r side by side.',
      heard('fork fox fog', 'corn can cone', 'storm stem stone', 'short shot shut', 'horn hen hop', 'born bin bone', 'sport spot spit', 'for far fun', 'north nut net', 'horse house hose', 'torn ten tone')),
    er: T('sort', 'Her, Bird and Turn', 'Find er, ir and ur: three spellings, one sound.', 'They all sound the same. Which letters make the sound?', 'Look for the letter just before r.',
      sorts('er/ir/ur', true, 'bird=ir, her=er', 'nurse=ur, girl=ir, sister=er', 'shirt=ir, turtle=ur, winter=er', 'river=er, burn=ur, first=ir', 'turn=ur, fern=er, dirt=ir', 'skirt=ir, hurt=ur, teacher=er', 'farmer=er, third=ir, purse=ur', 'curl=ur, tiger=er, bird=ir')),
    oi: T('pick', 'Coin and Boy', 'Read words with oi and oy.', findWord, 'Look for o with i, or o with y.',
      heard('boy bee bay', 'coin corn cone', 'toy tie tea', 'oil eel all', 'soil sail sell', 'point paint pant', 'joy jay jam', 'boil bowl ball', 'noise nose nurse', 'join jam jean', 'voice vase vest')),
    ou: T('pick', 'Cow and House', 'Read words with ou and ow.', findWord, 'Your mouth opens wide, then goes small. Which letters say that?',
      heard('cow key coat', 'house horse hose', 'cloud clay clap', 'mouse moss moose', 'out oat eat', 'town tone ten', 'loud load led', 'brown brain bran', 'sound sand send', 'shout shoot sheet', 'down den dune')),
    ow: T('sort', 'Snow or Cow?', 'Hear the two sounds of ow.', 'Is the ow like snow, or like cow?', 'Say the word, then say snow and cow. Which one matches?',
      sorts('snow/cow', true, 'low=snow, now=cow', 'grow=snow, down=cow, show=snow', 'town=cow, slow=snow, how=cow', 'blow=snow, brown=cow, crow=snow', 'owl=cow, grow=snow, crown=cow', 'crown=cow, low=snow, now=cow', 'yellow=snow, clown=cow, window=snow', 'flower=cow, throw=snow, town=cow'), ear),
    passage: T('pick', 'Read Two Lines', 'Read a short text on your own.', readLine, 'Read both lines. The picture must match them both.',
      lines('The girl is on the farm.|She has corn./girl+corn/girl+fork/boy+corn', 'The cow is loud.|It is by the house./cow+house/cow+horse/cat+house', 'The boy has a toy.|It is a car./boy+car/boy+cat/girl+car', 'The bird is in the storm.|It is on a barn./bird+storm+farm/bird+sun+farm/bug+storm+farm', 'The nurse has a coin.|She got a fork./nurse+coin+fork/nurse+corn+fork/queen+coin+fork', 'An owl is in the dark.|I see a star./owl+star/owl+car/cow+star', 'The mouse is in the house.|It has corn./mouse+house+corn/mouse+horse+corn/moon+house+corn', 'The horse is in the yard.|It has a crown./horse+crown/house+crown/horse+cow', 'The girl has a jar.|A bird sits by it./girl+jar+bird/girl+car+bird/boy+jar+bird')),
  }],
  longer: ['Longer Words', {
    two: T('pick', 'Find Two Beats', 'Find words with two beats.', 'Which one has two beats?', 'Clap each name. Count your claps.',
      ['rabbit dog elephant', 'monkey cat butterfly', 'spider frog banana', 'turtle fish octopus', 'kitten bee umbrella', 'lion goat caterpillar', 'puppy sheep elephant', 'apple cake banana', 'camel duck butterfly', 'magnet key umbrella'].map((r) => {
        const cards = r.split(' ').map((x) => '*' + x);
        return { cards, answer: [cards[0]] };
      }), ear),
    join: T('build', 'Join Two Words', 'Make one long word from two short ones.', 'Listen. Join two words to make it.', 'Clap the long word. What is the first little word?',
      ['sun set:moon hat', 'rain bow:snow cup', 'cup cake:pan bee', 'snow man:sun hat', 'star fish:car dog', 'foot ball:hand hat', 'tooth brush:foot comb', 'bed room:bus sun', 'sea shell:bee ball', 'snow flake:rain cake', 'ant hill:cat house'].map((r) => {
        const [parts, extra] = split(r, ':');
        const answer = parts.split(' ');
        return { say: [answer.join('') + '.'], cards: [...answer, ...extra.split(' ')], answer };
      })),
    split: T('pick', 'Split the Word', 'Find where a long word splits into beats.', 'Where does the word split?', 'Say it slowly. Each part needs its own vowel.',
      choose('rabbit/rab·bit/ra·bbit/rabbi·t', 'kitten/kit·ten/ki·tten/kitte·n', 'picnic/pic·nic/pi·cnic/picni·c', 'napkin/nap·kin/na·pkin/napki·n', 'basket/bas·ket/b·asket/baske·t', 'pencil/pen·cil/p·encil/penci·l', 'magnet/mag·net/m·agnet/magne·t', 'insect/in·sect/i·nsect/insec·t', 'puppet/pup·pet/p·uppet/puppe·t', 'sunset/sun·set/su·nset/sunse·t').map((r) => ({ ...r, say: [r.see![0] + '.'] }))),
    both: T('pick', 'Read Both Parts', 'Read a two-beat word one part at a time.', readWord, 'Cover the end. Read the first part, then the next.',
      photo('rabbit basket carrot', 'kitten lion mango', 'basket rabbit bucket', 'magnet monkey mango', 'spider lion turtle', 'puppy penny bucket', 'monkey mango magnet', 'turtle table spider', 'carrot camel cactus', 'pencil penguin puppy', 'lion ladder kitten')),
    un: T('build', 'Un Means Not', 'Add un to change what a word means.', 'Build one word that means this.', 'Un at the start of a word means not.',
      ['not happy/un happy/ing sad', 'not kind/un kind/ed mean', 'not safe/un safe/ing home', 'not well/un well/ed sick', 'not locked/un locked/ing open', 'not fair/un fair/s right', 'not lucky/un lucky/ing sad', 'not hurt/un hurt/s sad', 'not true/un true/ed real'].map((r) => {
        const [see, parts, extra] = split(r);
        const answer = parts.split(' ');
        return { see: [see], say: [see + '.'], cards: [...answer, ...extra.split(' ')], answer };
      })),
    ing: T('build', 'Add ing', 'Add ing to say what is happening now.', 'What is happening now? Build the word.', 'Start with the doing word. Then add the ending that means now.',
      ['jump+ing:ed s', 'sleep+ing:s er', 'eat+ing:s en', 'read+ing:s er', 'kick+ing:ed s', 'rain+ing:ed s', 'play+ing:ed s', 'help+ing:ed s', 'sing+ing:s er', 'cook+ing:ed s', 'fish+ing:ed s'].map((r) => {
        const [parts, extra] = split(r, ':');
        const answer = parts.split('+');
        const pic = ['jump', 'sleep', 'eat', 'read', 'kick', 'rain'].includes(answer[0]);
        return { say: [answer.join('') + '.'], ...(pic ? { see: ['*' + answer[0]] } : {}), cards: [...answer, ...extra.split(' ')], answer };
      })),
    mean: T('pick', 'Work Out a New Word', 'Use the words around it to work out a new word.', 'What does the word mean?', 'Listen to the other line again. It gives you a clue.',
      ['tiny/The chick is tiny. It fits in my hand./very small/very loud/very old', 'soaked/The dog is soaked. It ran in the rain./very wet/very fast/very sad', 'weary/Grandpa is weary. He needs to sleep./very tired/very hungry/very happy', 'gigantic/The elephant is gigantic. It is taller than the bus./very big/very quiet/very thin', 'silent/The night is silent. I can hear nothing./very quiet/very cold/very long', 'swift/The horse is swift. It wins every race./very fast/very soft/very small', 'delighted/Maly is delighted. She smiles and jumps./very happy/very sleepy/very lost', 'ancient/The temple is ancient. It was made long, long ago./very old/very new/very near', 'chilly/The water is chilly. I want my warm coat./a little cold/very deep/very clean'].map((r) => {
        const [word, text, ...cards] = split(r);
        return { see: [word], story: text.match(/[^.]+\./g)!.map((s) => s.trim()), cards, answer: [cards[0]] };
      }), ear),
  }],
  fluent: ['Read Like You Talk', {
    regular: T('build', 'Little Words You Can Spell', 'Spell common words that sound as they look.', spellIt, 'Every sound has its own letter. Say them in order.',
      spell('', 'a n d:e m t', 'g e t:a i d', 'n o t:u a m', 'c a n:o u m', 'h i m:e a n', 'y e s:a i z', 'b i g:a e p', 'd i d:e a b', 'j u s t:a o d', 'h e l p:a i b', 'w e n t:a i d'), tiles),
    odd: T('pick', 'The Tricky Part', 'Find the part of a word that does not sound as it looks.', 'Which part does not sound the way it looks?', 'Say the word slowly. Point to each letter as you go.',
      ['said ai s d', 'they ey th', 'you ou y', 'what a t wh', 'come o c m', 'some o s m', 'put u p t', 'many a m n', 'two w t', 'from o f m', 'any a n'].map((r) => {
        const [word, ...cards] = r.split(' ');
        return { see: [word], say: [word + '.'], cards, answer: [cards[0]] };
      })),
    tricky: T('build', 'Spell a Tricky Word', 'Remember how common tricky words are spelled.', spellIt, 'One part does not sound as it looks. Picture the word in your head.',
      spell('', 's a i d:e t', 't h e y:a i', 'w a s:o z u', 'y o u:e w', 'h a v e:i f', 'c o m e:u k', 's o m e:u n', 'w h a t:o u', 't h e:u a', 'o n e:w u', 'w a n t:o u'), tiles),
    phrase: T('pick', 'Read It in One Go', 'Read a few words together, smoothly.', readLine, 'Read the words together, as if you were talking.',
      lines('a cat and two dogs/cat+dog+dog/cat+cat+dog/cat+dog', 'two ducks and a hen/duck+duck+hen/duck+hen+hen/duck+hen', 'three red apples/apple+apple+apple/apple+apple/banana+banana+banana', 'a pig, a hat and a cup/pig+hat+cup/pig+bat+cup/pig+hat+cap', 'two boats and the sun/boat+boat+sun/boat+sun+sun/boat+boat+moon', 'one bee and three nuts/bee+nut+nut+nut/bee+bee+nut/bee+nut+nut', 'the sun, not the moon/sun/moon/sun+moon', 'two bells but no drum/bell+bell/bell+drum/bell+bell+drum', 'a frog and one more frog/frog+frog/frog/frog+frog+frog')),
    pause: T('pick', 'Stop at the Dot', 'Stop where a sentence ends.', 'Where do I stop for a breath?', 'Look for the little dot, not the end of the row.',
      choose('The dog ran. It was fast./after ran/after dog/after was', 'I see a cat. It can jump./after cat/after see/after can', 'Come here. I need help./after here/after come/after need', 'It is hot. We can swim./after hot/after is/after can', 'Mum is home. She has a gift./after home/after mum/after has', 'The sun is up. Birds sing./after up/after sun/after birds', 'He fell down. I ran to him./after down/after he/after ran', 'My kite is red. Yours is blue./after red/after kite/after yours', 'Look up! The bird is here./after up/after look/after bird')),
    voice: T('pick', 'Use the Right Voice', 'Read a line so that it sounds right.', 'How do I say this line?', 'Look at the mark at the end of the line.',
      ['Can you swim?=I ask', 'I won!=I am excited', 'The cat is on the mat.=I tell', 'Where is my shoe?=I ask', 'Look out!=I am excited', 'My bag is blue.=I tell', 'Do you like mango?=I ask', 'What a big fish!=I am excited', 'We walk to school.=I tell', 'Who has the ball?=I ask'].map((r) => {
        const [see, right] = r.split('=');
        return { see: [see], cards: ['I ask', 'I am excited', 'I tell'], answer: [right] };
      })),
    page: T('pick', 'Read a New Page', 'Read a page and answer about it.', 'Read the page. Answer the question.', 'Go back to the page. Find the line that tells you.',
      ['The hen had a nap.|A fox sat on a rock.|The hen woke up./Who sat on a rock?/fox/hen/duck', 'Sam had a red kite.|The wind took it.|It was up in a tree./Where was the kite?/tree/house/boat', 'The goat ate a leaf.|Then it ate my hat!|Bad goat./What did the goat eat last?/hat/leaf/cake', 'It was a hot day.|The dog got in the lake.|The cat did not./Who got wet?/dog/cat/hen', 'Dad made soup.|It was too hot.|We ate a mango first./What did we eat first?/mango/soup/fish', 'I lost my sock.|It was not in the box.|It was on the dog!/Who had the sock?/dog/box/cat', 'The moon came up.|An owl sat on the gate.|A mouse hid./Who hid?/mouse/owl/moon', 'We rode a bus.|We got to the sea.|I found a shell./What did I find?/shell/bus/sea', 'A bug sat on a cup.|I got a book.|The bug went away./Where did the bug sit?/cup/book/bag'].map((r) => {
        const [text, ask, ...cards] = split(r);
        const shown = cards.map((c) => '*' + c);
        return { see: split(text, '|'), ask, cards: shown, answer: [shown[0]] };
      })),
  }],
};
