import type { WorldSoundId } from "../sound/worldSounds";
import { FINDS, type FindKind } from "./finds";
import type { AnyKind } from "./types";

/** What each find sounds like: an animal its own call, a thing what it is made of. */
const SOUNDS: Record<FindKind, WorldSoundId> = {
  ladybug: "buzz", caterpillar: "munch", crab: "click", fish: "splash", duck: "duck", mouse: "mouse", owl: "owl", elephant: "elephant", tiger: "tiger", panda: "panda", hedgehog: "munch",
  mango: "plop", coconut: "knock", dragonfruit: "plop", watermelon: "plop", mangosteen: "plop", rambutan: "plop", pineapple: "plop", papaya: "plop", banana: "plop",
  leaf: "rustle", lotus: "sparkle", pinecone: "knock", egg: "click", nest: "rustle", feather: "swish", shell: "wave",
  hat: "swish", boot: "knock", backpack: "swish", lamp: "ting", compass: "click", binoculars: "click", bottle: "splash", umbrella: "swish", key: "ting", bell: "ding",
  ball: "boing", kite: "swish", teddy: "squeak", drum: "drum", crown: "sparkle", gem: "sparkle", chest: "knock", boat: "wave", balloon: "squeak", rocket: "leap",
};
export const soundOf = (kind: AnyKind): WorldSoundId => (kind in FINDS ? SOUNDS[kind as FindKind] : (kind as WorldSoundId));
