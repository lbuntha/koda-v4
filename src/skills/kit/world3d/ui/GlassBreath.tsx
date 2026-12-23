import { useEffect, useRef } from "react";
import { prefersMotion } from "../World3D";

/**
 * A soft circle that grows and shrinks with a breath. `fullness` (0 empty … 1
 * full) is asked for every frame, so it can share one breath with a 3D scene.
 * For the eye only: the words beside it say what to do. Still for reduced motion.
 */
export function GlassBreath({ fullness, size = 88 }: { fullness(): number; size?: number }) {
  const ball = useRef<HTMLSpanElement>(null);
  const ask = useRef(fullness);
  ask.current = fullness;
  useEffect(() => {
    if (!prefersMotion()) return;
    let frame = 0;
    const draw = () => {
      if (ball.current) ball.current.style.transform = `scale(${0.5 + 0.5 * ask.current()})`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <span aria-hidden className="relative grid shrink-0 place-items-center rounded-full bg-white/50 ring-2 ring-violet-300/70" style={{ width: size, height: size }}>
      <span ref={ball} className="block rounded-full bg-gradient-to-br from-violet-400 to-indigo-600 shadow-[0_4px_18px_rgba(109,40,217,0.35)]"
        style={{ width: size - 12, height: size - 12, transform: "scale(0.75)" }} />
    </span>
  );
}
