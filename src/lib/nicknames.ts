/**
 * Picked names: what other children see instead of a typed nickname.
 *
 * One adjective and one animal ("SunnyOtter"). A typed name can be a real
 * name or a phone number; a picked one cannot. The server keeps the same two
 * lists (server/app/services/sharing.py) and refuses anything else on the
 * public board — a test keeps the lists equal.
 */

export const ADJECTIVES = [
  "Sunny", "Brave", "Happy", "Swift", "Bright", "Lucky", "Clever", "Jolly",
  "Mighty", "Gentle", "Bouncy", "Cosmic", "Starry", "Breezy", "Sparkly", "Cheerful",
  "Speedy", "Curious", "Cozy", "Bold",
] as const;

export const ANIMALS = [
  "Fox", "Tiger", "Panda", "Otter", "Penguin", "Owl", "Bear", "Dolphin",
  "Koala", "Rabbit", "Turtle", "Eagle", "Lion", "Seal", "Frog", "Elephant",
  "Gecko", "Parrot", "Whale", "Kitten",
] as const;

export const isPicked = (name: string | null | undefined): boolean =>
  typeof name === "string" && ADJECTIVES.some((adjective) => name.startsWith(adjective) && (ANIMALS as readonly string[]).includes(name.slice(adjective.length)));

/** `count` different picked names, each animal at most once so the choices look different. */
export function nicknameChoices(count: number, random: () => number = Math.random): string[] {
  const animals = [...ANIMALS].sort(() => random() - 0.5).slice(0, count);
  return animals.map((animal) => ADJECTIVES[Math.floor(random() * ADJECTIVES.length)] + animal);
}

/** Three digits in a row look like a phone number or a year; the server refuses them too. */
export const hasDigitRun = (name: string): boolean => /\d{3}/.test(name);
