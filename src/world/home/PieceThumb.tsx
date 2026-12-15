import { usePieceThumb } from "./pieceThumbs";

/** A room piece's picture: a soft placeholder while it is drawn. */
export function PieceThumb({ id, size = 44 }: { id: string; size?: number }) {
  const src = usePieceThumb(id);
  return src ? (
    <img src={src} alt="" width={size} height={size} draggable={false} className="pointer-events-none select-none" style={{ width: size, height: size }} />
  ) : (
    <span className="block rounded-xl bg-white/50" style={{ width: size * 0.8, height: size * 0.8 }} />
  );
}
