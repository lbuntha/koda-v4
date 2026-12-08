# Starter shop pictures: guide for making them with AI

28 WebP pictures for the four starter collections in Shop Studio. Make them with any AI image tool, name each file exactly as below, then in **Shop Studio → the collection → Add pictures** drop them all in. Each picture appears in the shop as soon as it is saved; the collection page lists the files it is still waiting for.

Source of truth: `server/app/shop_starter.json` (names, prices, prompts). Seed the collections with `python -m app.shop_starter`.

## One style for all 28

Paste this before every prompt so the set looks like it belongs together:

> Cute children's app illustration for Cambodian kids aged 6–12. Soft rounded shapes, gentle soft shading, clean edges, friendly big eyes. Calm palette led by violet, sky blue, rose and emerald with soft cream; avoid large yellow areas. No text, no letters, no numbers, no watermark, no border, no frame.

**Koda** (the Explorers set) is always the same character:

> Koda, a friendly purple bear cub with round ears, a cream muzzle and tummy, big dark shiny eyes and a small smile.

## Sizes and files

| Kind | Size | Layout |
|---|---|---|
| Avatar | **512 × 512**, square | The subject fills the middle 80%; the corners are cut off by a circle. Soft plain or gentle gradient background that differs per picture. |
| Home banner | **1536 × 512** (3 : 1) | A wide scene; keep the main thing in the middle third (phones crop a little at the sides). |

Save as **WebP**, quality about 80, under **256 KB** each (PNG also works: Koda turns it into WebP and shrinks it). File name = the id below + `.webp`, lowercase, exactly.

## Koda Explorers · អ្នករុករក Koda

Avatars, 200 coins each. Image Studio category: `shop-koda-explorers`.

| File | English | Khmer | Prompt (after the style line) |
|---|---|---|---|
| `explorer-reader.webp` | Koda the Reader | Koda អ្នកអាន | Koda reading an open picture book, a small stack of books beside, a bookmark ribbon. |
| `explorer-scientist.webp` | Koda the Scientist | Koda អ្នកវិទ្យាសាស្ត្រ | Koda wearing small round goggles and a lab coat, holding a bubbling flask. |
| `explorer-market-seller.webp` | Koda the Market Seller | Koda អ្នកលក់ដូរ | Koda behind a little market stall with mangoes and bananas, a krama scarf, holding a few riel notes. |
| `explorer-puzzle-solver.webp` | Koda the Puzzle Solver | Koda អ្នកដោះស្រាយល្បែង | Koda holding a big jigsaw piece, a thought bubble with a number grid. |
| `explorer-writer.webp` | Koda the Writer | Koda អ្នកសរសេរ | Koda holding a pencil, writing letters on a small notebook, a few letters floating. |
| `explorer-measurer.webp` | Koda the Measurer | Koda អ្នកវាស់វែង | Koda holding a tape measure and a ruler, measuring a little plant pot. |
| `explorer-stargazer.webp` | Koda the Stargazer | Koda អ្នកមើលផ្កាយ | Koda looking through a small telescope, a crescent moon and stars behind. |
| `explorer-chef.webp` | Koda the Chef | Koda ចុងភៅ | Koda wearing a chef's hat and apron, stirring a pot, a wooden spoon. |

## Animals of Cambodia · សត្វនៅកម្ពុជា

Avatars, 250 coins each. Image Studio category: `shop-animals-of-cambodia`.

| File | English | Khmer | Prompt (after the style line) |
|---|---|---|---|
| `animal-irrawaddy-dolphin.webp` | Irrawaddy Dolphin | ផ្សោត | A smiling Irrawaddy dolphin (round head, no beak) jumping out of a river. |
| `animal-giant-ibis.webp` | Giant Ibis | ត្រយ៉ងយក្ស | A giant ibis, Cambodia's national bird, standing in shallow water. |
| `animal-sun-bear.webp` | Sun Bear | ខ្លាឃ្មុំ | A sun bear cub with the pale chest patch, licking honey. |
| `animal-asian-elephant.webp` | Asian Elephant | ដំរី | A young Asian elephant with small ears, spraying water from its trunk. |
| `animal-kouprey.webp` | Kouprey | គោព្រៃ | A friendly kouprey (wild ox) calf with small curved horns in tall grass. |
| `animal-water-buffalo.webp` | Water Buffalo | ក្របី | A water buffalo calf in a rice field, a tiny bird on its back. |
| `animal-silvered-langur.webp` | Silvered Langur | ស្វា | A silvered langur monkey with a fluffy grey coat sitting on a branch. |
| `animal-siamese-crocodile.webp` | Siamese Crocodile | ក្រពើ | A cute, friendly Siamese crocodile smiling (no sharp teeth showing) by a riverbank. |

## Wonder Lab Friends · មិត្តមន្ទីរពិសោធន៍

Avatars, 150 coins each. Image Studio category: `shop-wonder-lab-friends`.

| File | English | Khmer | Prompt (after the style line) |
|---|---|---|---|
| `lab-rocket.webp` | Rocket | រ៉ុក្កែត | A rocket with big friendly eyes and a smile, taking off with soft clouds. |
| `lab-robot.webp` | Robot | រ៉ូបូត | A small round robot with a screen face showing a smile, waving. |
| `lab-planet.webp` | Little Planet | ភពតូច | A small ringed planet with a happy face, tiny stars around. |
| `lab-magnet.webp` | Magnet | មេដែក | A horseshoe magnet with a face, pulling little paper clips. |
| `lab-microscope.webp` | Microscope | មីក្រូទស្សន៍ | A microscope with a friendly face, a glass slide with a leaf. |
| `lab-seedling.webp` | Seedling | កូនរុក្ខជាតិ | A sprouting seedling in a pot with a happy face, two leaves like arms. |

## Places in Cambodia · ទីកន្លែងនៅកម្ពុជា

Home banners, 400 coins each. Image Studio category: `shop-places-in-cambodia`.

| File | English | Khmer | Prompt (after the style line) |
|---|---|---|---|
| `place-angkor-sunrise.webp` | Angkor Sunrise | ថ្ងៃរះនៅអង្គរវត្ត | Wide landscape scene: Angkor Wat's towers at sunrise reflected in the pond, soft pink and violet sky. |
| `place-mekong-river.webp` | Mekong River | ទន្លេមេគង្គ | Wide landscape scene: the wide Mekong river with a small wooden boat, palm trees and a calm evening sky. |
| `place-rice-fields.webp` | Rice Fields | វាលស្រែ | Wide landscape scene: green terraced rice fields with sugar palm trees and a small stilt house. |
| `place-night-market.webp` | Night Market | ផ្សាររាត្រី | Wide landscape scene: a cheerful night market with lanterns, fruit stalls and stars (Market Day). |
| `place-library-tower.webp` | Library Tower | ប៉មបណ្ណាល័យ | Wide landscape scene: a tall storybook library tower with round windows, books flying like birds. |
| `place-science-lab.webp` | Koda's Science Lab | មន្ទីរពិសោធន៍របស់ Koda | Wide landscape scene: a bright, tidy children's science lab with plants, a telescope and colourful flasks. |

## Checking the Khmer names

Names a child sees can be changed any time in Shop Studio (collection → settings, or a picture's names). Please check `ស្វា` for the silvered langur: it is the general word for monkey, used because the species name is rarely known by children.
