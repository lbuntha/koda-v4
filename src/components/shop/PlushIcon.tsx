import goods from "../../../server/app/cute_goods.json";
import sheet from "./plush.webp";

/** One atlas of the actual shelf meshes. Price and visibility edits never change the frame. */
const frames = new Map(goods.map((item, index) => [item.kind + ":" + (item.style ?? item.value), index]));

export function plushFrame(kind: string, style?: string) {
  return frames.get(kind + ":" + (style ?? (kind === "pet" ? "puppy" : "")));
}

export function PlushIcon({ frame }: { frame: number }) {
  const item = goods[frame];
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      data-style={item.style ?? "scooter"}
      className="aspect-square w-full overflow-hidden rounded-xl bg-surface-muted"
    >
      <image href={sheet} x={-(frame % 10) * 100} y={-Math.floor(frame / 10) * 100} width="1000" height="500" />
    </svg>
  );
}
