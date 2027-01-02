/**
 * The 3D picture on each unit of a learning path, by unit id: a name from
 * `skills/kit/early/pictures`. A child who cannot read yet finds a unit by it.
 * A unit left out shows its lessons' own art instead (`UIUnitPicture`).
 */
export const UNIT_PICTURES: Readonly<Record<string, string>> = {
  // Addition
  u5: "basket", u6: "number-0", u7: "dice", u8: "cube-blue", u9: "sock", u10: "number-10", u11: "lamp-on",
  u12: "stack-5", u13: "pencil-big", u14: "gift", u15: "ring", u16: "seesaw", u17: "book",
  // Subtraction
  u22: "apple-bitten", u23: "number-0", u24: "number-1", u25: "river", u26: "key", u27: "number-10", u28: "seesaw",
  u29: "stack-5", u30: "pencil-big", u31: "quarter", u32: "magnet", u33: "book", u34: "ladder-big",
  // Observation and Bottle Sort
  u38: "carrot-big", u40: "jar", u42: "glass", u44: "gift", u45: "cylinder-green", u46: "star",
  // Multiplication
  u48: "basket", u49: "number-1", u50: "square-orange", u51: "frog", u52: "number-5", u53: "square-blue", u54: "sock",
  u55: "key", u56: "puppy", u57: "number-10", u58: "rug", u59: "pencil-big", u60: "book", u61: "seesaw",
  // Color Sweeper
  u65: "home-stilts", u66: "circle-green", u67: "square-purple", u68: "lock", u69: "map", u70: "ring", u71: "triangle-red", u72: "sheet",
  // Division
  u76: "pizza", u77: "number-1", u78: "stack-3", u79: "lamp-on", u80: "cup", u81: "tower-big", u82: "log", u83: "pencil-big",
  u84: "key", u85: "seesaw", u86: "book", u217: "rectangle-blue",
  // Fractions
  u91: "cake", u92: "cube-orange", u93: "ladder-middle", u94: "pizza", u95: "seesaw", u96: "orange", u97: "stack-2",
  u98: "bread", u99: "cheese", u100: "cup", u101: "number-3", u102: "clock", u103: "book",
  // Cross Math and Dot Connect
  u108: "number-1", u109: "number-2", u110: "lock", u111: "number-3", u112: "pizza", u113: "tower-big",
  u116: "circle-blue", u118: "map", u120: "star",
  // Reverse Math, Tile Match, Tangram, 3D
  u172: "key", u174: "ladder-middle", u176: "basket", u178: "lock", u180: "book", u182: "magnet",
  u192: "number-2", u194: "stack-5", u196: "pizza", u198: "dice", u200: "quarter", u202: "seesaw",
  u204: "triangle-green", u206: "square-orange", u208: "boat", u210: "home-stilts", u212: "fox", u214: "star",
  u216: "duck", u218: "cube-red", u220: "cube-green", u222: "cube-purple",
  // Pre-K
  u224: "sock", u226: "circle-red", u228: "cat", u230: "tree-big", u232: "number-3", u234: "star", u236: "clock",
  u238: "number-10", u240: "home-stilts", u242: "cube-green", u244: "carrot-big", u246: "duckling", u248: "note-1000",
  u250: "ball", u252: "happy", u254: "drum", u256: "letter-big-a", u258: "bee", u260: "read",
  u262: "balloon", u264: "snake-middle", u266: "car", u268: "kite", u270: "pencil-big",
  // Kindergarten
  u272: "dice", u274: "seesaw", u276: "number-10", u278: "number-13", u280: "ladder-big", u282: "basket", u284: "apple-bitten",
  u286: "cone-orange", u288: "star", u290: "stall",
  u292: "firefighter", u294: "ball", u296: "map", u298: "mountain", u300: "mango", u302: "clock", u304: "eiffel", u306: "book",
  u308: "rock", u310: "ice", u312: "magnet", u314: "lamp-on", u316: "flower", u318: "nest", u320: "mountain", u322: "umbrella",
  u324: "letter-big-a", u326: "drum", u328: "bee", u330: "cat", u332: "read", u334: "ship", u336: "book", u338: "happy", u340: "pencil-big", u342: "queen",
  // Grade 1
  u344: "ladder-big", u346: "tower-big", u348: "seesaw", u350: "basket", u352: "apple-bitten", u354: "number-20", u356: "frog",
  u358: "lock", u360: "book", u362: "number-12", u364: "pencil-big", u366: "clock", u368: "note-1000", u370: "cone-orange",
  u372: "pizza", u374: "star", u376: "fish", u378: "key", u380: "letter-big-a", u382: "magnet",
  // World Explorers
  u384: "map", u386: "mountain", u388: "firefighter", u390: "bus", u392: "hand", u394: "stall",
  u396: "note-1000", u398: "clock", u400: "phone", u402: "angkor", u404: "read",
  // Science Explorers
  u406: "sponge", u408: "ice", u410: "torch", u412: "drum", u414: "tree-flower", u416: "butterfly",
  u418: "burrow", u420: "rock-purple-crystal", u422: "rain", u424: "moon", u426: "tower-big",
  // Grade 1 English Builders
  u428: "ear", u430: "cat", u432: "ship", u434: "cake", u436: "goat", u438: "cow", u440: "butterfly", u442: "read",
  u444: "owl", u446: "key", u448: "whale", u450: "lamp-on", u452: "train", u454: "pencil-big", u456: "pen", u458: "letter",
  // Grade 2 English
  u462: "ear",
  u464: "kite",
  u466: "moon",
  u468: "drum",
  u470: "sun",
  u472: "read",
  u474: "fox",
  u476: "boat",
  u478: "book",
  u480: "owl",
  u482: "key",
  u484: "pencil-big",
  u486: "clock",
  u488: "pen",
  u490: "letter",
  u492: "kite",
  u494: "lamp",
  u496: "heart",
  // Grade 2 Math
  u498: "ladder-big", u500: "box", u502: "magnet", u504: "egg", u506: "apple-bitten", u508: "note-1000", u510: "seesaw", u460: "basket",
  u512: "frog", u514: "book", u516: "balloon", u518: "car", u520: "kite", u522: "home-stilts", u524: "home-float", u526: "plate",
  u528: "pizza", u530: "pencil-big", u532: "bucket", u534: "clock", u536: "cube-green", u538: "flag", u540: "home-tent",
  // Grade 3 English
  u644: "letter-big-a",
  u646: "box",
  u648: "pencil-big",
  u650: "read",
  u652: "kite",
  u654: "fox",
  u656: "drum",
  u658: "book",
  u660: "map",
  u662: "key",
  u664: "train",
  u666: "clock",
  u668: "pen",
  u670: "gift",
  u672: "seedling",
  u674: "chair",
  // Grade 3 World Explorers
  u676: "map",
  u678: "river",
  u680: "ship",
  u682: "city",
  u684: "hospital",
  u686: "hand",
  u688: "van",
  u690: "note-1000",
  u692: "angkor",
  u694: "clock",
  u696: "book",
  u698: "phone",
  // Grade 3 Science
  u620: "seesaw",
  u622: "car",
  u624: "magnet",
  u626: "cup-glass",
  u628: "lamp-on",
  u630: "butterfly",
  u632: "seedling",
  u634: "pond",
  u636: "rock",
  u638: "river",
  u640: "rain",
  u642: "book",
  // Grade 3 Math
  u564: "box", u566: "ladder-big", u568: "basket", u570: "egg", u572: "note-1000", u562: "van",
  u574: "seedling", u576: "spider", u578: "tray", u580: "jar", u582: "box-front", u584: "letter", u586: "book", u588: "pizza", u590: "orange", u592: "rope", u594: "bottle", u596: "clock", u598: "triangle-blue", u600: "garden", u602: "dice", u604: "kite",
  // Category Sort
  u700: "basket", u701: "box", u702: "tree-big", u703: "star",
};
