import type { BuiltPiece, PieceDef } from "./furniture";

/**
 * A furniture *style*: one shape (a bed, a desk) in another look. Data, so new
 * styles need no code: `colours` swaps the shape's own colours part by part
 * (keys are the colours the shape is drawn in, `#rrggbb`), and a set (Khmer
 * house, Space) groups styles. `trim` adds a few extra shapes on top (a rocket
 * fin, a carved crest): code, written once and named by any style that wants it.
 *
 * A styled piece fits, stands and is used exactly like its shape; only its
 * id (`shape:style`) and its look differ. Plain `shape` is the starter look.
 */
export interface PieceStyle<Ctx> {
  id: string;
  /** The set it belongs to ("khmer", "space"). */
  set: string;
  colours: Readonly<Record<string, string>>;
  trim?(ctx: Ctx, built: BuiltPiece): void;
}

type ColourCtx = { add(parent: never, geometry: never, color: string, ...rest: never[]): unknown };

/** The shape in the style: same fit and use, its own id and look. */
export function styled<Ctx, Built extends BuiltPiece>(shape: PieceDef<Ctx, Built>, style: PieceStyle<Ctx>): PieceDef<Ctx, Built> {
  const swap = (color: unknown) => (typeof color === "string" ? style.colours[color.toLowerCase()] ?? color : color);
  return {
    ...shape,
    id: `${shape.id}:${style.id}`,
    build(ctx) {
      const base = ctx as unknown as ColourCtx;
      const add = (...args: unknown[]) => {
        const [parent, geometry, color, x, y, z, opts] = args;
        const o = opts && typeof opts === "object" && "glow" in opts ? { ...opts, glow: swap((opts as { glow?: string }).glow) } : opts;
        return (base.add as (...a: unknown[]) => unknown)(parent, geometry, swap(color), x, y, z, o);
      };
      const recoloured = { ...(ctx as object), add } as Ctx;
      const built = shape.build(recoloured);
      /* The trim draws in its own colours: the plain kit. */
      style.trim?.(ctx, built);
      return built;
    },
  };
}

/** A piece id read back: its shape, and its style (null = the starter look). */
export function styleOf(id: string): { shape: string; style: string | null } {
  const at = id.indexOf(":");
  return at < 0 ? { shape: id, style: null } : { shape: id.slice(0, at), style: id.slice(at + 1) };
}
