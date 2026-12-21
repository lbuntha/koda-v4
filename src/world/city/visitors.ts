/**
 * Other Koda users in the city. For now the city fills itself with friendly
 * neighbours (no real people, no names); later the same list carries real Koda
 * users a parent allowed (friends), with their own Koda's colour and nickname.
 */
export interface CityVisitor {
  id: string;
  /** Body colour of their Koda. */
  tone: string;
  /** A nickname to show over their head (real friends only; neighbours have none). */
  name?: string;
}

const TONES = ["#38bdf8", "#f472b6", "#34d399", "#a78bfa", "#fb923c", "#22d3ee", "#e879f9"];

/** The city's own neighbours: walking about so the city never feels empty. */
export function neighbours(count = 7, paletteOffset = 0): CityVisitor[] {
  return Array.from({ length: count }, (_, i) => ({ id: `neighbour-${i}`, tone: TONES[(i + paletteOffset) % TONES.length] }));
}
