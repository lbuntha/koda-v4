import { useEffect, useRef, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import type { Vec3 } from "../physics";
import { placePin, wayWord, type WaySource, type WayWord } from "./way";

/** Koda's steps are looked at this often, over this many looks: long enough to be a turn, short enough to be now. */
const LOOK_MS = 120;
const LOOKS = 5;
/** One word at a time, and how long it stays. */
const WORD_GAP_MS = 1100;
const WORD_MS = 2200;
const ARROW: Readonly<Record<WayWord, number>> = { left: -90, right: 90, straight: 0, up: 0, down: 180 };

/**
 * The way to where Koda is going, over the 3D stage: the destination's picture
 * bounces above its door, or waits at the edge of the screen with an arrow while
 * the door is out of view. At a turn one word shows on the side it means, and
 * that side of the screen lights up. Drawn straight onto the elements each
 * frame, and only while Koda is on the way.
 */
export function WayPin({ source, to, picture, label, onTap, words, sides = true, covered = 0, onWord, motion }: {
  source(): WaySource | null | undefined;
  /** The destination's id in the source. */
  to: string;
  picture: ReactNode;
  label: string;
  onTap?(): void;
  /** The words to show at a turn; null = none (an older child). */
  words: Readonly<Record<WayWord, string>> | null;
  /** False indoors, seen from the front: only the stairs have words. */
  sides?: boolean;
  /** 0..1 of the screen's foot under a card: the picture stays above it. */
  covered?: number;
  /** A word just showed: the page says it. */
  onWord?(word: WayWord): void;
  /** False: nothing bounces. */
  motion: boolean;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const word = useRef<HTMLParagraphElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const live = useRef({ source, words, sides, covered, onWord });
  live.current = { source, words, sides, covered, onWord };

  useEffect(() => {
    let frame = 0;
    /* Measured when it changes, never while drawing: reading it each frame would make the browser lay the page out again. */
    const size = { width: 0, height: 0 };
    const measure = () => {
      size.width = layer.current?.clientWidth ?? 0;
      size.height = layer.current?.clientHeight ?? 0;
    };
    measure();
    const watch = new ResizeObserver(measure);
    if (layer.current) watch.observe(layer.current);
    let steps: Vec3[] = [];
    let looked = 0;
    let shown: WayWord | null = null;
    let since = -Infinity;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const box = layer.current, eye = live.current.source();
      const at = eye?.spot(to);
      if (!box || !eye || !at || !pin.current || !word.current) return;
      if (!size.width || !size.height) return;
      const koda = eye.koda();
      const head = eye.see({ x: koda.x, y: koda.y + 2.1, z: koda.z });
      const p = placePin(eye.see(at), head, size, live.current.covered);
      const bounce = p.angle === null && motion ? Math.sin(now / 260) * 8 : 0;
      pin.current.style.visibility = "visible";
      pin.current.style.transform = `translate(${p.x}px, ${p.y + bounce}px) translate(-50%, -50%)`;
      tip.current!.style.transform = `rotate(${p.angle ?? Math.PI / 2}rad)`;

      if (now - looked >= LOOK_MS) {
        looked = now;
        steps = [...steps.slice(1 - LOOKS), koda];
        const { words: say, sides: both } = live.current;
        const next = say && steps.length === LOOKS ? wayWord(eye, steps[0], koda, both) : null;
        if (say && next && next !== shown && now - since > WORD_GAP_MS) {
          shown = next;
          since = now;
          text.current!.textContent = say[next];
          word.current.dataset.way = box.dataset.way = next;
          (word.current.firstElementChild as SVGElement).style.rotate = `${ARROW[next]}deg`;
          live.current.onWord?.(next);
        }
      }
      const on = now - since < WORD_MS;
      word.current.style.opacity = on ? "1" : "0";
      if (!on) delete box.dataset.way;
      /* Left and right stand on their own side (CSS); the others over Koda's head. */
      const side = shown === "left" || shown === "right";
      word.current.style.transform = side || !on ? "" : `translate(${Math.min(size.width - 90, Math.max(90, head.x * size.width))}px, ${Math.max(150, head.y * size.height)}px) translate(-50%, -100%)`;
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [to, motion]);

  return (
    <div ref={layer} data-testid="way" className="koda-way pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <button ref={pin} type="button" aria-label={label} onClick={onTap} style={{ visibility: "hidden" }}
        className="koda-way-pin pointer-events-auto absolute left-0 top-0 grid size-16 place-items-center rounded-full border-4 border-violet-600 bg-white shadow-[0_6px_18px_rgba(76,29,149,0.35)] [&_img]:size-12 [&_img]:object-contain [&_svg]:size-9">
        <span ref={tip} aria-hidden className="koda-way-tip pointer-events-none absolute -inset-1" />
        {picture}
      </button>
      <p ref={word} aria-hidden style={{ opacity: 0 }} className="koda-way-word">
        <ArrowUp strokeWidth={3.5} /><span ref={text} />
      </p>
    </div>
  );
}
