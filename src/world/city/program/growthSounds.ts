import type { ObjectSounds } from "../../../skills/kit/world3d/sound/objectSounds";
import type { WorldSoundId } from "../../../skills/kit/world3d/sound/worldSounds";
import type { CityProgram } from "./useCityProgram";

/** What this child already heard, so each moment sounds once and not on every visit to the City. */
export interface Heard {
  /** The night whose growth was already chimed. */
  morning?: string;
  /** The day each place's "grows tonight" was already heard. */
  tonight?: Record<string, string>;
  /** Places last seen thirsty. */
  dry?: string[];
  /** The day each visitor was already welcomed. */
  visitor?: Record<string, string>;
}

type Now = Pick<CityProgram, "growth" | "visits" | "today" | "reveal" | "recent" | "met">;

/** SC13-08b · The sounds to play now, and what to remember. */
export function growthMoments(city: Now, heard: Heard): { play: WorldSoundId[]; heard: Heard } {
  const { today } = city;
  const play: WorldSoundId[] = [];
  const next: Heard = { ...heard, tonight: { ...heard.tonight }, visitor: { ...heard.visitor } };

  const night = city.reveal ? city.recent.map((g) => g.lastNight ?? "").sort().at(-1) : undefined;
  if (night && night > (heard.morning ?? "")) {
    play.push("morning");
    next.morning = night;
  }

  const fresh = city.growth.filter((g) => g.growingTonight && heard.tonight?.[g.id] !== today);
  /* A place that perks up has its own happy sound: it does not need the sparkle too. */
  const perked = fresh.filter((g) => heard.dry?.includes(g.id));
  if (perked.length) play.push("perk");
  if (fresh.length > perked.length) play.push("tonight");
  for (const g of fresh) next.tonight![g.id] = today;
  next.dry = city.growth.filter((g) => g.thirsty).map((g) => g.id);

  const guest = city.visits.find((v) => v.active && city.met[v.visit.id] !== today);
  if (guest && heard.visitor?.[guest.visit.id] !== today) {
    play.push("visitor");
    next.visitor = { ...next.visitor, [guest.visit.id]: today };
  }
  return { play, heard: next };
}

const keyFor = (learner: string) => "koda_city_heard_v1__" + learner;

/** Plays the growing city's moments, each once. Called when the City is on screen, and whenever something in it changes. */
export function playGrowth(learner: string, city: Now, sounds: ObjectSounds) {
  let was: Heard = {};
  try {
    was = JSON.parse(localStorage.getItem(keyFor(learner)) ?? "{}") ?? {};
  } catch { /* private browsing */ }
  const { play, heard } = growthMoments(city, was);
  const text = JSON.stringify(heard);
  if (text === JSON.stringify(was)) return;
  try {
    localStorage.setItem(keyFor(learner), text);
  } catch {
    return; // cannot remember it: silence beats the same chime every minute
  }
  play.forEach(sounds.moment);
}
