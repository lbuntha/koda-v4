import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { PlaceHandle, World3DProps } from "../../skills/kit/world3d/World3D";
import { World3D } from "../../skills/kit/world3d/World3D";
import type { Speech3D } from "../../skills/kit/world3d/effects/speech";
import { lowMemoryDevice } from "../../skills/kit/world3d/perf";
import { supportsWebGL } from "../../skills/kit/world3d/supportsWebGL";
import type { DayPhase } from "../../skills/kit/world3d/time/clock";
import type { CityPlaceId } from "../city/places";
import type { TownHandle } from "./townScene";

const TownWorld = lazy(() => import("./TownWorld").then((m) => ({ default: m.TownWorld })));

/** What the page that is up now wants from the world. */
export interface OutdoorClaim {
  place: "house" | "city";
  onReady?(handle: PlaceHandle): void;
  onPick?(id: string): void;
  onLost?(): void;
  onSlow?(): void;
  onNear?(id: CityPlaceId | null): void;
  onPhase?(phase: DayPhase): void;
}
export type WorldState = "loading" | "3d" | "flat";

interface Outdoors {
  state: WorldState;
  /** Put the world's picture in this element, for this page. Returns how to let go. */
  claim(into: HTMLElement, page: { current: OutdoorClaim }): () => void;
  say(speech: Speech3D | null): void;
}
const Context = createContext<Outdoors | null>(null);
/** The one world My house and Koda City share; null where each draws its own (the house is off, a test). */
export const useOutdoors = () => useContext(Context);

/**
 * Keeps one 3D world alive while the child is at the house, in its bedroom or
 * in Koda City. The pages change over it; the picture, the camera and Koda stay.
 */
export function OutdoorsProvider({ on, learner, from, children }: {
  on: boolean;
  learner: string;
  /** Where Koda is when the world is first drawn: at the house, or coming out of this place. */
  from?: CityPlaceId;
  children: ReactNode;
}) {
  const [frame] = useState(() => {
    if (typeof document === "undefined") return null;
    const div = document.createElement("div");
    div.style.cssText = "position:absolute;inset:0";
    return div;
  });
  const [state, setState] = useState<WorldState>(() => (supportsWebGL() ? "loading" : "flat"));
  const [held, setHeld] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [speech, say] = useState<Speech3D | null>(null);
  const page = useRef<{ current: OutdoorClaim } | null>(null);
  const town = useRef<TownHandle | null>(null);
  const phase = useRef<DayPhase | null>(null);

  /** The page already told that the world is there: React may attach the same page twice. */
  const greeted = useRef<{ page: { current: OutdoorClaim }; town: TownHandle } | null>(null);
  const greet = useCallback(() => {
    const to = page.current?.current;
    if (!to || !town.current) return;
    if (greeted.current?.page === page.current && greeted.current?.town === town.current) return;
    greeted.current = { page: page.current!, town: town.current };
    town.current.look(to.place);
    if (phase.current) to.onPhase?.(phase.current);
    to.onReady?.(town.current[to.place]);
  }, []);
  const claim = useCallback((into: HTMLElement, by: { current: OutdoorClaim }) => {
    page.current = by;
    if (frame) into.appendChild(frame);
    setHeld(true);
    setWanted(true);
    greet();
    return () => {
      if (page.current !== by) return;
      page.current = null;
      setHeld(false);
      say(null);
    };
  }, [frame, greet]);
  /* Away for good, or in the bedroom on a phone too small to hold two 3D places: drawn again when needed. */
  const drop = !on || (!held && lowMemoryDevice());
  useEffect(() => {
    if (!drop) return;
    town.current = null;
    setWanted(false);
    setState(supportsWebGL() ? "loading" : "flat");
  }, [drop]);

  const value = useMemo<Outdoors | null>(() => (on ? { state, claim, say } : null), [on, state, claim]);
  return (
    <Context.Provider value={value}>
      {children}
      {on && wanted && state !== "flat" && frame && createPortal(
        <Suspense fallback={null}>
          <TownWorld key={learner} learner={learner} from={from} page={page} speech={speech} paused={!held}
            onPhase={(p) => { phase.current = p; page.current?.current.onPhase?.(p); }}
            onReady={(handle) => { town.current = handle; setState("3d"); greet(); }}
            onLost={() => { town.current = null; setState("flat"); page.current?.current.onLost?.(); }} />
        </Suspense>, frame)}
    </Context.Provider>
  );
}

/**
 * The 3D stage of My house and of Koda City. Inside OutdoorsProvider it is a
 * window onto the one shared world; elsewhere it draws the page's own `build`.
 */
export function OutdoorView<H extends PlaceHandle>({ place, onNear, onPhase, ...own }: World3DProps<H> & {
  place: "house" | "city";
  onNear?(id: CityPlaceId | null): void;
  onPhase?(phase: DayPhase): void;
}) {
  const shared = useOutdoors();
  if (!shared) return <World3D {...own} />;
  return <SharedView shared={shared} place={place} onNear={onNear} onPhase={onPhase} own={own as unknown as World3DProps<PlaceHandle>} />;
}

function SharedView({ shared, place, own, onNear, onPhase }: {
  shared: Outdoors;
  place: "house" | "city";
  own: World3DProps<PlaceHandle>;
  onNear?(id: CityPlaceId | null): void;
  onPhase?(phase: DayPhase): void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<OutdoorClaim>({ place });
  page.current = { place, onNear, onPhase, onReady: own.onReady, onPick: own.onPick, onLost: own.onLost, onSlow: own.onSlow };
  const { claim, say, state } = shared;
  /* Before the browser paints: the picture never leaves the screen. */
  useLayoutEffect(() => claim(box.current!, page), [claim]);
  const words = own.speech ?? null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => say(words), [words?.key, say]);
  return (
    <div className="relative size-full">
      <div ref={box} className="absolute inset-0" />
      {state !== "3d" && <div className="absolute inset-0">{state === "flat" ? own.fallback : own.loading ?? own.fallback}</div>}
    </div>
  );
}
