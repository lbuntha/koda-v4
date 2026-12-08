import firstSteps from "./achievements/badge-first-steps.webp";
import brightSpark from "./achievements/badge-bright-spark.webp";
import threeInARow from "./achievements/badge-three-in-a-row.webp";
import weekWarrior from "./achievements/badge-week-warrior.webp";
import starCollector from "./achievements/badge-star-collector.webp";
import starChampion from "./achievements/badge-star-champion.webp";
import trailBunny from "./achievements/critter-bun-trail-bunny.webp";
import starFrog from "./achievements/critter-dew-star-frog.webp";
import trailTurtle from "./achievements/critter-tula-trail-turtle.webp";
import firefly from "./achievements/critter-watt-firefly.webp";
import notebook from "./achievements/critter-nori-notebook.webp";
import moonMoth from "./achievements/critter-luna-moon-moth.webp";
import detective from "./achievements/quest-dew-detective.webp";
import chef from "./achievements/quest-momo-chef.webp";
import scholar from "./achievements/quest-nori-scholar.webp";
import guardian from "./achievements/quest-tula-trail-guardian.webp";

export const achievementBadges = new Map([
  ["badge-first-steps", { src: firstSteps, character: "Pip" }],
  ["badge-bright-spark", { src: brightSpark, character: "Zip" }],
  ["badge-three-in-a-row", { src: threeInARow, character: "Poppy" }],
  ["badge-week-warrior", { src: weekWarrior, character: "Ember" }],
  ["badge-star-collector", { src: starCollector, character: "Nova" }],
  ["badge-star-champion", { src: starChampion, character: "Leo" }],
  ["critter-bun-trail-bunny", { src: trailBunny, character: "Bun" }],
  ["critter-dew-star-frog", { src: starFrog, character: "Dew" }],
  ["critter-tula-trail-turtle", { src: trailTurtle, character: "Tula" }],
  ["critter-watt-firefly", { src: firefly, character: "Watt" }],
  ["critter-nori-notebook", { src: notebook, character: "Nori" }],
  ["critter-luna-moon-moth", { src: moonMoth, character: "Luna" }],
  ["quest-dew-detective", { src: detective, character: "Detective Dew" }],
  ["quest-momo-chef", { src: chef, character: "Chef Momo" }],
  ["quest-nori-scholar", { src: scholar, character: "Scholar Nori" }],
  ["quest-tula-trail-guardian", { src: guardian, character: "Guardian Tula" }],
]);
