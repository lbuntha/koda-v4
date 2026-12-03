"""The English course "Letters and sounds" for Khmer-speaking children.

Writes server/app/path_seed.json's English course, units and stops from the
table below. Run: python3 scripts/english-path/course.py

Order: the usual phonics order (most useful sounds first, so a child reads real
words from the first unit). Every reading word, spelling word and sentence uses
only sounds taught so far (server/tests/test_english_path.py checks it); the
meet word (the picture a sound is met with) may be any word.

Khmer lines (sayAs, hint, meanings) are drafts: a Khmer reader checks each one
in the Language Studio before the course goes live. Everything is seeded with
OK off.
"""

from __future__ import annotations

import json
from pathlib import Path

SEED = Path(__file__).resolve().parents[2] / "server" / "app" / "path_seed.json"
NOTE = "Drafted by Koda: a Khmer reader checks every Khmer line before it goes live."

# (stop id, sound, kind, Khmer sayAs, Khmer hint, (meet word, Khmer, picture),
#  [reading words (text, Khmer, picture)], [spelling words], (sentence, Khmer) or None)
U = tuple[str, str, str, str, str, tuple[str, str, str | None], list[tuple[str, str, str | None]], list[str], tuple[str, str] | None]

UNITS: list[tuple[str, list[U], list[str], tuple[str, str] | None]] = [
    ("s a t p", [
        ("ens", "s", "consonant", "ស", "ស ក្នុងពាក្យ សួស្ដី", ("sun", "ព្រះអាទិត្យ", "sun"), [], [], None),
        ("ena", "a", "vowel", "អែ", "អែ ខ្លីៗ ក្នុងពាក្យ ant", ("ant", "ស្រមោច", "ant"), [("as", "ដូចជា", None)], [], None),
        ("ent", "t", "consonant", "ត", "ត ក្នុងពាក្យ តា", ("tiger", "ខ្លា", "tiger"), [("at", "នៅ", None), ("sat", "បានអង្គុយ", None)], ["sat"], None),
        ("enp", "p", "consonant", "ព", "ផ ក្នុងពាក្យ ផ្កា", ("pig", "ជ្រូក", "pig"), [("tap", "ប៉ះថ្នមៗ", None), ("pat", "ទះថ្នមៗ", None), ("sap", "ជ័រឈើ", None)], ["tap", "pat"], None),
    ], ["sat", "tap", "pat"], None),
    ("i n m d", [
        ("eni", "i", "vowel", "អិ", "អិ ខ្លីៗ ក្នុងពាក្យ ink", ("ink", "ទឹកខ្មៅ", None), [("it", "វា", None), ("sit", "អង្គុយ", None), ("tip", "ចុង", None), ("pit", "រណ្ដៅ", None)], ["sit", "tip"], None),
        ("enn", "n", "consonant", "ន", "ន ក្នុងពាក្យ នំ", ("nut", "គ្រាប់", "nut"), [("pin", "ម្ជុលខ្ទាស់", "pin"), ("in", "ក្នុង", None), ("tin", "កំប៉ុង", None), ("nap", "ដេកថ្ងៃ", None)], ["pin", "nap"], None),
        ("enm", "m", "consonant", "ម", "ម ក្នុងពាក្យ ម្ដាយ", ("man", "បុរស", "man"), [("map", "ផែនទី", "map"), ("man", "បុរស", "man"), ("mat", "កន្ទេល", None)], ["map", "man"], None),
        ("end", "d", "consonant", "ដ", "ដ ក្នុងពាក្យ ដៃ", ("drum", "ស្គរ", "drum"), [("dad", "ប៉ា", None), ("and", "និង", None), ("dip", "ជ្រលក់", None), ("sad", "ក្រៀមក្រំ", None)], ["dad", "sad"], None),
    ], ["pin", "map", "sit"], ("A man sat.", "បុរសម្នាក់អង្គុយ។")),
    ("g o c k", [
        ("eng", "g", "consonant", "ហ្គ", "ហ្គ ក្នុងពាក្យ ហ្គាស", ("goat", "ពពែ", "goat"), [("pig", "ជ្រូក", "pig"), ("dig", "ជីក", None), ("gap", "ចន្លោះ", None), ("tag", "ស្លាក", None)], ["pig", "dig"], ("A pig is in a pit.", "ជ្រូកនៅក្នុងរណ្ដៅ។")),
        ("eno", "o", "vowel", "អ", "អ ខ្លីៗ ក្នុងពាក្យ dog", ("dog", "ឆ្កែ", "dog"), [("dog", "ឆ្កែ", "dog"), ("pot", "ឆ្នាំង", "pot"), ("on", "លើ", None), ("top", "កំពូល", None)], ["dog", "pot"], ("A dog is on top.", "ឆ្កែនៅខាងលើ។")),
        ("enc", "c", "consonant", "ក", "ក ក្នុងពាក្យ cat", ("cat", "ឆ្មា", "cat"), [("cat", "ឆ្មា", "cat"), ("cap", "មួក", "cap"), ("can", "អាច", None), ("cot", "គ្រែតូច", None)], ["cat", "cap"], ("A cat can nap.", "ឆ្មាអាចដេកថ្ងៃ។")),
        ("enk", "k", "consonant", "ក", "ក ដូច c ដែរ", ("kite", "ខ្លែង", "kite"), [("kid", "ក្មេង", "kid"), ("kit", "ឧបករណ៍មួយឈុត", None), ("skip", "លោត", None)], ["kid", "kit"], ("A kid can skip.", "ក្មេងអាចលោត។")),
    ], ["dog", "cat", "kid"], ("A cat and a dog nap.", "ឆ្មា និងឆ្កែដេកថ្ងៃ។")),
    ("ck e u r", [
        ("enck", "ck", "team", "ក", "ck និយាយ ក ដូច c និង k", ("duck", "ទា", "duck"), [("sock", "ស្រោមជើង", "sock"), ("kick", "ទាត់", None), ("pick", "រើស", None), ("sick", "ឈឺ", None)], ["sock", "kick"], ("A kid can kick.", "ក្មេងអាចទាត់។")),
        ("ene", "e", "vowel", "អេ", "អេ ខ្លីៗ ក្នុងពាក្យ egg", ("egg", "ពងមាន់", "egg"), [("pen", "ប៊ិច", "pen"), ("net", "សំណាញ់", "net"), ("ten", "ដប់", None), ("peg", "ស្នៀត", None)], ["pen", "net"], ("Ten men sat.", "បុរសដប់នាក់អង្គុយ។")),
        ("enu", "u", "vowel", "អា", "អា ខ្លីៗ ក្នុងពាក្យ up", ("umbrella", "ឆ័ត្រ", "umbrella"), [("sun", "ព្រះអាទិត្យ", "sun"), ("cup", "ពែង", "cup"), ("duck", "ទា", "duck"), ("up", "ឡើងលើ", None)], ["cup", "sun"], ("A duck sat in mud.", "ទាអង្គុយក្នុងភក់។")),
        ("enr", "r", "consonant", "រ", "រ ក្នុងពាក្យ red", ("red", "ក្រហម", "red"), [("rug", "កម្រាលព្រំ", "rug"), ("red", "ក្រហម", "red"), ("rat", "កណ្ដុរ", None), ("run", "រត់", None)], ["rug", "run"], ("A rat can run.", "កណ្ដុរអាចរត់។")),
    ], ["duck", "red", "sun"], ("A red duck can run.", "ទាក្រហមអាចរត់។")),
    ("h b f ff l ll ss", [
        ("enh", "h", "consonant", "ហ", "ហ ក្នុងពាក្យ ហា", ("hat", "មួក", "hat"), [("hat", "មួក", "hat"), ("hen", "មេមាន់", "hen"), ("hot", "ក្ដៅ", None), ("hug", "ឱប", None)], ["hat", "hen"], ("Mum can hug a kid.", "ម្ដាយអាចឱបក្មេង។")),
        ("enb", "b", "consonant", "ប", "ប ក្នុងពាក្យ បាល់", ("bus", "ឡានក្រុង", "bus"), [("bed", "គ្រែ", "bed"), ("bag", "កាបូប", "bag"), ("bat", "ប្រចៀវ", "bat"), ("bus", "ឡានក្រុង", "bus")], ["bed", "bag"], ("A bat is in a bag.", "ប្រចៀវនៅក្នុងកាបូប។")),
        ("enf", "f", "consonant", "ហ្វ", "ហ្វ ខាំបបូរមាត់ក្រោមថ្នមៗ", ("fan", "កង្ហារ", "fan"), [("fan", "កង្ហារ", "fan"), ("fun", "សប្បាយ", None), ("fit", "សម", None), ("fig", "ផ្លែល្វា", None)], ["fan", "fun"], ("Dad has a big fan.", "ប៉ាមានកង្ហារធំមួយ។")),
        ("enff", "ff", "team", "ហ្វ", "ff និយាយ ហ្វ ដូច f", ("off", "បិទ", None), [("off", "បិទ", None), ("puff", "ផ្លុំ", None), ("cuff", "ចុងដៃអាវ", None)], ["off", "puff"], ("Huff and puff!", "ដកដង្ហើមខ្លាំងៗ!")),
        ("enl", "l", "consonant", "ល", "ល ក្នុងពាក្យ លា", ("leg", "ជើង", "leg"), [("leg", "ជើង", "leg"), ("lip", "បបូរមាត់", None), ("log", "ដុំឈើ", None), ("lamp", "ចង្កៀង", "lamp")], ["leg", "lip"], ("Let us sit on a log.", "តោះអង្គុយលើដុំឈើ។")),
        ("enll", "ll", "team", "ល", "ll និយាយ ល ដូច l", ("bell", "កណ្ដឹង", "bell"), [("bell", "កណ្ដឹង", "bell"), ("doll", "តុក្កតា", None), ("hill", "ភ្នំតូច", None), ("fill", "បំពេញ", None)], ["bell", "hill"], ("A doll fell off a hill.", "តុក្កតាធ្លាក់ពីលើភ្នំតូច។")),
        ("enss", "ss", "team", "ស", "ss និយាយ ស ដូច s", ("kiss", "ថើប", None), [("kiss", "ថើប", None), ("mess", "រញ៉េរញ៉ៃ", None), ("less", "តិចជាង", None), ("boss", "ចៅហ្វាយ", None)], ["kiss", "mess"], ("Dad and Mum kiss.", "ប៉ា និងម្ដាយថើបគ្នា។")),
    ], ["bell", "fan", "bed"], ("Dad has a big red bag.", "ប៉ាមានកាបូបក្រហមធំមួយ។")),
    ("j v w x", [
        ("enj", "j", "consonant", "ជ", "ជ ក្នុងពាក្យ ជា", ("jam", "ដំណាប់", "jam"), [("jam", "ដំណាប់", "jam"), ("jug", "ក្អម", None), ("jet", "យន្តហោះ", None), ("jog", "រត់ហាត់ប្រាណ", None)], ["jam", "jug"], ("Jim can jog.", "ជីមអាចរត់ហាត់ប្រាណ។")),
        ("env", "v", "consonant", "វ", "វ ខាំបបូរមាត់ក្រោមថ្នមៗ", ("van", "ឡានដឹកទំនិញ", None), [("van", "ឡានដឹកទំនិញ", None), ("vet", "ពេទ្យសត្វ", None), ("vest", "អាវកាក់", None)], ["van", "vet"], ("A vet has a van.", "ពេទ្យសត្វមានឡានមួយ។")),
        ("enw", "w", "consonant", "វ", "វ មូលបបូរមាត់ ក្នុងពាក្យ wet", ("web", "សំណាញ់ពីងពាង", None), [("wet", "សើម", None), ("web", "សំណាញ់ពីងពាង", None), ("wig", "សក់ពាក់", None), ("win", "ឈ្នះ", None)], ["wet", "win"], ("A dog got wet.", "ឆ្កែសើម។")),
        ("enx", "x", "consonant", "ក្ស", "ក្ស ក្នុងពាក្យ box", ("box", "ប្រអប់", "box"), [("box", "ប្រអប់", "box"), ("fox", "កញ្ជ្រោង", "fox"), ("six", "ប្រាំមួយ", None), ("mix", "លាយ", None)], ["box", "fox"], ("A fox is in a box.", "កញ្ជ្រោងនៅក្នុងប្រអប់។")),
    ], ["jam", "box", "van"], ("Jim has six jugs.", "ជីមមានក្អមប្រាំមួយ។")),
    ("y z zz qu", [
        ("eny", "y", "consonant", "យ", "យ ក្នុងពាក្យ yes", ("yes", "បាទ / ចាស", None), [("yes", "បាទ / ចាស", None), ("yet", "នៅឡើយ", None), ("yum", "ឆ្ងាញ់", None), ("yell", "ស្រែក", None)], ["yes", "yum"], ("Yes, it is yum!", "បាទ វាឆ្ងាញ់!")),
        ("enz", "z", "consonant", "ហ្ស", "ហ្ស ដូចសំឡេងឃ្មុំ zzz", ("zebra", "សេះបង្កង់", "zebra"), [("zip", "រ៉ូត", "zip"), ("zap", "បាញ់ភ្លាម", None), ("zigzag", "ក្ងិកក្ងក់", None)], ["zip", "zap"], ("Zip up a bag.", "រ៉ូតកាបូបឡើង។")),
        ("enzz", "zz", "team", "ហ្ស", "zz និយាយ ហ្ស ដូច z", ("buzz", "ហ៊ឹងៗ", None), [("buzz", "ហ៊ឹងៗ", None), ("fizz", "ពពុះ", None), ("jazz", "ចង្វាក់ជែស", None)], ["buzz", "fizz"], ("A bug can buzz.", "សត្វល្អិតអាចហ៊ឹងៗ។")),
        ("enqu", "qu", "team", "ខ្វ", "qu និយាយ ខ្វ ក្នុងពាក្យ queen", ("queen", "ម្ចាស់ក្សត្រី", None), [("quiz", "សំណួរខ្លីៗ", None), ("quit", "ឈប់", None), ("quick", "លឿន", None), ("quack", "ក្វាក់ៗ", None)], ["quiz", "quick"], ("A duck can quack.", "ទាអាចយំក្វាក់ៗ។")),
    ], ["yes", "zip", "quiz"], ("A quick fox can zigzag.", "កញ្ជ្រោងលឿនអាចរត់ក្ងិកក្ងក់។")),
    ("ch sh th ng", [
        ("ench", "ch", "team", "ឆ", "ch និយាយ ឆ ក្នុងពាក្យ chair", ("chick", "កូនមាន់", "chick"), [("chin", "ចង្កា", None), ("chop", "កាប់", None), ("chip", "បន្ទះតូចៗ", None), ("rich", "អ្នកមាន", None)], ["chin", "chop"], ("Chop it up.", "កាប់វាឲ្យល្អិត។")),
        ("ensh", "sh", "team", "ស្ហ", "ស្ហ ពេលប្រាប់គេឲ្យស្ងៀម", ("ship", "កប៉ាល់", "ship"), [("ship", "កប៉ាល់", "ship"), ("shop", "ហាង", "shop"), ("fish", "ត្រី", "fish"), ("shell", "សំបក", "shell")], ["ship", "fish"], ("A fish is in a net.", "ត្រីនៅក្នុងសំណាញ់។")),
        ("enth", "th", "team", "ថ", "ថ អណ្ដាតនៅចន្លោះធ្មេញ", ("thumb", "មេដៃ", "thumb"), [("thin", "ស្គម", None), ("moth", "មេអំបៅ", None), ("bath", "ងូតទឹក", None), ("with", "ជាមួយ", None)], ["thin", "moth"], ("A thin moth sat on a rug.", "មេអំបៅស្គមមួយទុំលើកម្រាលព្រំ។")),
        ("enng", "ng", "team", "ង", "ង ក្នុងពាក្យ ring", ("ring", "ចិញ្ចៀន", "ring"), [("ring", "ចិញ្ចៀន", "ring"), ("king", "ស្ដេច", None), ("sing", "ច្រៀង", None), ("long", "វែង", None)], ["ring", "sing"], ("A king can sing a song.", "ស្ដេចអាចច្រៀងបទមួយ។")),
    ], ["fish", "chin", "ring"], ("A rich king has a ship.", "ស្ដេចអ្នកមានម្នាក់មានកប៉ាល់មួយ។")),
    ("ai ee igh oa", [
        ("enai", "ai", "team", "អេ", "ai និយាយ អេ វែង ក្នុងពាក្យ rain", ("rain", "ភ្លៀង", "rain"), [("rain", "ភ្លៀង", "rain"), ("snail", "ខ្យង", "snail"), ("tail", "កន្ទុយ", None), ("wait", "រង់ចាំ", None)], ["rain", "tail"], ("A snail has a shell.", "ខ្យងមានសំបក។")),
        ("enee", "ee", "team", "អ៊ី", "ee និយាយ អ៊ី វែង ក្នុងពាក្យ tree", ("tree", "ដើមឈើ", "tree"), [("tree", "ដើមឈើ", "tree"), ("bee", "ឃ្មុំ", "bee"), ("sheep", "ចៀម", "sheep"), ("feet", "ជើង", None), ("see", "មើលឃើញ", None)], ["bee", "feet"], ("Sam can see a bee.", "សំអាចមើលឃើញឃ្មុំ។")),
        ("enigh", "igh", "team", "អាយ", "igh និយាយ អាយ ក្នុងពាក្យ night", ("light", "ពន្លឺ", "light"), [("light", "ពន្លឺ", "light"), ("night", "យប់", None), ("high", "ខ្ពស់", None), ("right", "ត្រូវ", None)], ["night", "high"], ("It is night.", "ពេលនេះជាពេលយប់។")),
        ("enoa", "oa", "team", "អូ", "oa និយាយ អូ ក្នុងពាក្យ boat", ("boat", "ទូក", "boat"), [("boat", "ទូក", "boat"), ("goat", "ពពែ", "goat"), ("coat", "អាវធំ", "coat"), ("road", "ផ្លូវ", "road")], ["boat", "coat"], ("A goat is on a boat.", "ពពែនៅលើទូក។")),
    ], ["rain", "tree", "boat"], ("A goat sat in rain at night.", "ពពែអង្គុយក្នុងភ្លៀងពេលយប់។")),
    ("oo ar or ur", [
        ("enoo", "oo", "team", "អ៊ូ", "oo និយាយ អ៊ូ វែង ក្នុងពាក្យ moon", ("moon", "ព្រះចន្ទ", "moon"), [("moon", "ព្រះចន្ទ", "moon"), ("spoon", "ស្លាបព្រា", "spoon"), ("zoo", "សួនសត្វ", None), ("food", "អាហារ", None)], ["moon", "zoo"], ("A moon is up at night.", "ព្រះចន្ទរះនៅពេលយប់។")),
        ("enar", "ar", "team", "អា", "ar និយាយ អា វែង ក្នុងពាក្យ car", ("car", "ឡាន", "car"), [("car", "ឡាន", "car"), ("star", "ផ្កាយ", "star"), ("farm", "កសិដ្ឋាន", None), ("dark", "ងងឹត", None)], ["car", "star"], ("A car is in a dark park.", "ឡាននៅក្នុងសួនច្បារងងឹត។")),
        ("enor", "or", "team", "អ", "or និយាយ អ វែង ក្នុងពាក្យ fork", ("fork", "សម", "fork"), [("fork", "សម", "fork"), ("corn", "ពោត", "corn"), ("sort", "តម្រៀប", None), ("storm", "ព្យុះ", None)], ["fork", "corn"], ("A storm hit a farm.", "ព្យុះបោកបក់កសិដ្ឋាន។")),
        ("enur", "ur", "team", "អឺ", "ur និយាយ អឺ ក្នុងពាក្យ turn", ("fur", "រោមសត្វ", None), [("fur", "រោមសត្វ", None), ("turn", "បត់ / វេន", None), ("burn", "ឆេះ", None), ("hurt", "ឈឺ", None)], ["fur", "turn"], ("Turn left at a shop.", "បត់ឆ្វេងនៅហាង។")),
    ], ["moon", "car", "fork"], ("Look at a star!", "មើលផ្កាយ!")),
    ("ow oi ear air", [
        ("enow", "ow", "team", "អៅ", "ow និយាយ អៅ ក្នុងពាក្យ cow", ("cow", "គោ", "cow"), [("cow", "គោ", "cow"), ("owl", "មៀម", "owl"), ("now", "ឥឡូវ", None), ("town", "ទីក្រុង", None), ("down", "ចុះក្រោម", None)], ["cow", "owl"], ("An owl is in a town.", "មៀមនៅក្នុងទីក្រុង។")),
        ("enoi", "oi", "team", "អយ", "oi និយាយ អយ ក្នុងពាក្យ coin", ("coin", "កាក់", None), [("coin", "កាក់", None), ("oil", "ប្រេង", None), ("soil", "ដី", None), ("boil", "ស្ងោរ", None)], ["coin", "oil"], ("Boil it in a pot.", "ស្ងោរវានៅក្នុងឆ្នាំង។")),
        ("enear", "ear", "team", "អៀ", "ear និយាយ អៀ ក្នុងពាក្យ ear", ("ear", "ត្រចៀក", "ear"), [("ear", "ត្រចៀក", "ear"), ("hear", "ឮ", None), ("near", "ជិត", None), ("beard", "ពុកចង្កា", None)], ["ear", "near"], ("Can a fish hear?", "ត្រីអាចឮទេ?")),
        ("enair", "air", "team", "អែ", "air និយាយ អែ ក្នុងពាក្យ hair", ("chair", "កៅអី", "chair"), [("chair", "កៅអី", "chair"), ("hair", "សក់", "hair"), ("fair", "យុត្តិធម៌", None), ("pair", "មួយគូ", None)], ["hair", "pair"], ("Sit on a chair.", "អង្គុយលើកៅអី។")),
    ], ["cow", "coin", "chair"], ("A cow can hear an owl.", "គោអាចឮសំឡេងមៀម។")),
    ("ure er", [
        ("enure", "ure", "team", "យួ", "ure និយាយ យួ ក្នុងពាក្យ pure", ("pure", "បរិសុទ្ធ", None), [("pure", "បរិសុទ្ធ", None), ("cure", "ព្យាបាល", None)], ["pure", "cure"], ("Can a vet cure a cat?", "ពេទ្យសត្វអាចព្យាបាលឆ្មាបានទេ?")),
        ("ener", "er", "team", "អឺ", "er និយាយ អឺ ខ្លីៗ ក្នុងពាក្យ sister", ("hammer", "ញញួរ", "hammer"), [("hammer", "ញញួរ", "hammer"), ("ladder", "ជណ្ដើរ", "ladder"), ("sister", "បងស្រី / ប្អូនស្រី", None), ("letter", "សំបុត្រ", None)], ["sister", "letter"], ("Get a hammer and a ladder.", "យកញញួរ និងជណ្ដើរមក។")),
    ], ["pure", "sister", "ladder"], ("A sister has a letter for Dad.", "បងស្រីមានសំបុត្រមួយសម្រាប់ប៉ា។")),
]

CLASSES = [
    {"id": "consonant", "name": {"en": "Consonants", "km": "ព្យញ្ជនៈ"}},
    {"id": "vowel", "name": {"en": "Vowels", "km": "ស្រៈ"}},
    {"id": "team", "name": {"en": "Letter teams", "km": "ក្រុមអក្សរ"}},
]


def split(text: str, taught: set[str]) -> list[str] | None:
    """A word in the sounds taught so far, longest first ("ship" → sh·i·p), or None if it uses one not yet taught."""
    word = text.lower()
    out: list[str] = []
    i = 0
    while i < len(word):
        for size in (3, 2, 1):
            piece = word[i : i + size]
            if len(piece) == size and piece in taught:
                out.append(piece)
                i += size
                break
        else:
            return None
    return out


def words_of(sentence: str) -> list[str]:
    return ["".join(c for c in w if c.isalpha()) for w in sentence.split() if any(c.isalpha() for c in w)]


def _word(text: str, km: str, picture: str | None, taught: set[str]) -> dict:
    tiles = split(text, taught)
    if tiles is None:
        raise SystemExit(f"{text!r} uses a sound not taught yet")
    return {"text": text, "help": {"km": {"meaning": km}}, "picture": picture, "tiles": tiles, "ok": False}


def _sentence(pair: tuple[str, str] | None, taught: set[str]) -> list[dict]:
    if not pair:
        return []
    text, km = pair
    bad = [w for w in words_of(text) if split(w, taught) is None]
    if bad:
        raise SystemExit(f"{text!r}: {bad} use a sound not taught yet")
    return [{"text": text, "help": {"km": {"meaning": km}}, "question": "", "choices": [], "answer": "", "pictures": [], "ok": False}]


def build() -> tuple[list[dict], list[dict]]:
    taught: set[str] = set()
    units: list[dict] = []
    stops: list[dict] = []
    meanings: dict[str, tuple[str, str | None]] = {}
    for n, (title, unit_stops, check_words, check_sentence) in enumerate(UNITS, start=1):
        ids: list[str] = []
        for sid, sound, kind, say_as, hint, (meet, meet_km, meet_pic), words, spell, sentence in unit_stops:
            taught.add(sound)
            for text, km, pic in words:
                meanings[text] = (km, pic)
            steps = ["meet", "find", "write"] + (["read"] if words else []) + (["spell"] if spell else []) + (["sentence"] if sentence else [])
            stops.append({"id": sid, "draft": {
                "title": {"en": sound}, "symbol": sound, "kind": kind, "steps": steps,
                "meet": {"ok": False, "help": {"km": {"sayAs": say_as, "hint": hint}},
                         "word": {"text": meet, "help": {"km": {"meaning": meet_km}}, "picture": meet_pic, "tiles": [], "ok": False}},
                "sounds": [], "soundsOk": False,
                "words": [_word(t, km, pic, taught) for t, km, pic in words],
                "build": [_word(t, *meanings[t], taught) for t in spell],
                "sentences": _sentence(sentence, taught),
                "note": NOTE,
            }})
            ids.append(sid)
        check = f"check-{n}"
        stops.append({"id": check, "draft": {
            "title": {"en": "Unit check", "km": "ពិនិត្យ"}, "symbol": "", "kind": "",
            "steps": ["find"] + (["sentence"] if check_sentence else []) + ["spell"], "meet": None,
            "sounds": [], "soundsOk": False, "words": [],
            "build": [_word(t, *meanings[t], taught) for t in check_words],
            "sentences": _sentence(check_sentence, taught), "note": NOTE,
        }})
        ids.append(check)
        units.append({"id": f"en-u{n}", "order": n, "title": {"en": title, "km": title}, "stops": ids, "tags": [], "published": False})
    return units, stops


# Lower-case letters children mix up: "find the same" and spelling offer these as wrong answers.
LOOKALIKES = [["b", "d", "p", "q"], ["m", "n", "u"], ["i", "j", "l"], ["h", "n"], ["f", "t"], ["v", "w", "y"], ["a", "e", "o"]]


def main() -> None:
    seed = json.loads(SEED.read_text())
    units, stops = build()
    # Every sound written with more than one letter (sh, igh) stays one tile when the Studio splits a word.
    teams = sorted({s["draft"]["symbol"] for s in stops if len(s["draft"].get("symbol") or "") > 1}, key=lambda t: (-len(t), t))
    for course in seed["courses"]:
        if course["id"] == "en":
            course["classes"] = CLASSES
            course["lookalikes"] = LOOKALIKES
            course["teams"] = teams
    seed["units"]["en"] = units
    seed["stops"]["en"] = stops
    SEED.write_text(json.dumps(seed, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(units)} units, {len(stops)} stops, {sum(1 for s in stops if s['draft']['symbol'])} sounds")


if __name__ == "__main__":
    main()
