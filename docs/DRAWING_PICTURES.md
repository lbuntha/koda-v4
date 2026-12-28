# Drawing pictures: the file format

One picture = one drawing lesson. Koda builds everything else from it: Watch, Trace,
Practice (help changes with age), Create, painting, coins, saving. Write pictures by hand
or give this page to any AI (Claude, OpenAI, Gemini). `src/trace/art/pictures.json` holds 8 real examples.

## Steps

1. Make a `.json` file: a list of pictures, at most 200 in one file.
2. Trace Studio → Items → **Add pictures from a file**. Koda checks every picture and says what to fix.
3. The good ones become drafts, in collections of up to 40 by age.
4. Look at them, then publish each collection. No picture needs a test drawing.

Adding a file again updates pictures with the same `id`. Publish again to show the change to children.

## One picture

```json
{
  "id": "kite",
  "title": { "en": "Kite", "km": "ខ្លែង" },
  "ages": [4, 6],
  "parts": [
    { "color": "red", "shape": { "points": [[500, 100], [780, 400], [500, 760], [220, 400]] },
      "say": { "en": "Draw the kite.", "km": "គូរខ្លែង។" } },
    { "color": "blue", "shape": { "oval": [500, 400, 80, 80] },
      "say": { "en": "Add a circle in the middle.", "km": "បន្ថែមរង្វង់នៅកណ្ដាល។" } }
  ]
}
```

The paper is 1000 × 1000. `0,0` is the top left. Stay between 20 and 980.

| Shape | Numbers |
|---|---|
| `rect` | left, top, width, height |
| `oval` | centre x, centre y, half width, half height |
| `points` | corners in order, at least 3; the last joins the first |
| `curve` | points `[x, y, inX, inY, outX, outY]`; in/out are curve handles measured from the point |

Colours: red, orange, yellow, lime, green, sky, blue, purple, pink, peach, brown, gray, black.

## Rules for a good lesson

- Parts are in drawing order: big shapes first, details last. A later part covers an earlier one.
- Ages 4–6: 3–5 simple shapes. Ages 7–9: 5–7. Ages 10–12: 6–10, with curves.
- Use exactly `[4, 6]`, `[7, 9]` or `[10, 12]` for `ages`.
- Shapes at least 60 across; for ages 4–6 at least 100.
- `say`: one short sentence a child understands, naming the shape and what it is. Natural Khmer, not word for word.
- Things a child knows: home, market, animals, food, festivals. No brands, weapons or real people.

## Voice

When a part's own words have no recording, Koda plays one of four shared lines
("Draw a round shape.", "… three sides.", "… four sides.", "Look at this shape. Draw it the same.").
Record those four in Voice Studio → Common and every picture can speak.
