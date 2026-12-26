import { useEffect, useState, type RefObject } from "react";

const IDLE_MS = 20_000;
const edges = ["left", "right", "top", "bottom"] as const;
type Peek = { edge: typeof edges[number]; position: string };

/** Keep the temporary edge position separate from the child's saved drag offset. */
export function useBuddyIdle(button: RefObject<HTMLButtonElement | null>, enabled: boolean) {
  const [peek, setPeek] = useState<Peek | null>(null);

  useEffect(() => {
    if (!enabled) {
      setPeek(null);
      return;
    }
    const target = button.current;
    if (!target || peek) return;

    let timer: number;
    let pressed = false;
    let keyboardFocus = document.activeElement === target;
    const pause = () => window.clearTimeout(timer);
    const restart = () => {
      pause();
      if (pressed || keyboardFocus) return;
      timer = window.setTimeout(() => {
        setPeek({
          edge: edges[Math.floor(Math.random() * edges.length)],
          position: `${20 + Math.random() * 60}%`,
        });
      }, IDLE_MS);
    };
    const focus = () => {
      keyboardFocus = !pressed;
      restart();
    };
    const blur = () => {
      keyboardFocus = false;
      restart();
    };
    const press = () => {
      keyboardFocus = false;
      pressed = true;
      pause();
    };
    const release = () => {
      if (!pressed) return;
      pressed = false;
      restart();
    };

    const events = new AbortController();
    const options = { signal: events.signal };
    restart();
    target.addEventListener("pointerdown", press, options);
    target.addEventListener("pointermove", restart, options);
    target.addEventListener("focus", focus, options);
    target.addEventListener("blur", blur, options);
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", release, options);
    window.addEventListener("blur", release, options);
    return () => {
      pause();
      events.abort();
    };
  }, [button, enabled, peek]);

  return { peek: enabled ? peek : null, restore: () => setPeek(null) };
}
