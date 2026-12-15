import { describe, expect, it } from "vitest";
import { styled, styleOf, type PieceStyle } from "./style";
import type { PieceDef } from "./furniture";

type Ctx = { add(parent: unknown, geometry: unknown, color: string, x?: number, y?: number, z?: number, opts?: { glow?: string }): string };
const shape: PieceDef<Ctx, { root: never; colours: string[] }> = {
  id: "bed",
  size: "bed",
  role: "bed",
  label: "world.home.piece.bed",
  stand: { x: 1, z: 1 },
  build(ctx) {
    return { root: undefined as never, colours: [ctx.add(null, null, "#C08A55"), ctx.add(null, null, "#ffffff", 0, 0, 0, { glow: "#8b5cf6" })] };
  },
};

describe("a furniture style", () => {
  const seen: string[] = [];
  const ctx: Ctx = { add: (_p, _g, color, _x, _y, _z, opts) => (seen.push(opts?.glow ?? ""), color) };
  const style: PieceStyle<Ctx> = { id: "space", set: "space", colours: { "#c08a55": "#1e1b4b", "#8b5cf6": "#22d3ee" }, trim: (c) => void c.add(null, null, "#cbd5e1") };

  it("is the same shape (fit, role, where Koda stands) under its own id", () => {
    const piece = styled(shape, style);
    expect(piece.id).toBe("bed:space");
    expect(piece.role).toBe("bed");
    expect(piece.stand).toBe(shape.stand);
    expect(styleOf(piece.id)).toEqual({ shape: "bed", style: "space" });
    expect(styleOf("bed")).toEqual({ shape: "bed", style: null });
  });

  it("recolours the parts it names (any case, glows too), keeps the rest, then adds its trim", () => {
    seen.length = 0;
    const calls: string[] = [];
    const counting: Ctx = { add: (...a) => (calls.push(a[2]), ctx.add(...a)) };
    const built = styled(shape, style).build(counting);
    expect(built.colours).toEqual(["#1e1b4b", "#ffffff"]);
    expect(seen[1]).toBe("#22d3ee");
    expect(calls.at(-1)).toBe("#cbd5e1");
  });
});
