/** Start seeded races at the same point in the lesson on every device. */
export function raceOrder<T>(items: readonly T[], seed?: string): readonly T[] {
  if (!seed || items.length < 2) return items;
  let offset = 0;
  for (let i = 0; i < seed.length; i++) offset = (offset * 31 + seed.charCodeAt(i)) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}
