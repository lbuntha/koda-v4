import { lazy, Suspense, useEffect, useMemo, useState } from "react";

import emptyLandscape from "../../assets/welcome/city-empty-landscape.webp";
import emptyPortrait from "../../assets/welcome/city-empty-portrait.webp";
import { KodaFullBody } from "../KodaFullBody";
import { kodaAvatarId } from "../../lib/kodaAvatarIds";
import { startingItems, useShop } from "../../lib/shop";
import { outfitFromItems } from "../../lib/wardrobe";
import { prefersMotion } from "../../skills/kit/world3d/World3D";
import { supportsWebGL } from "../../skills/kit/world3d/supportsWebGL";

const LiveCity = lazy(() => import("./LiveCity"));

/** The page's own words and buttons come first; the live city waits this long. */
const LIVE_AFTER_MS = 1200;

interface DeviceHints {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

/** Whether this phone and its internet are strong enough for the live city. Unknown counts as yes. */
export const canRunLiveCity = (device: DeviceHints = navigator as DeviceHints): boolean => {
  const { deviceMemory = 8, connection } = device;
  if (deviceMemory < 4 || connection?.saveData) return false;
  if (connection?.effectiveType && connection.effectiveType !== "4g") return false;
  return prefersMotion() && supportsWebGL();
};

/**
 * Koda City as the backdrop of a welcome screen: a light still at once and,
 * with `live`, the real 3D city over it once that has loaded. Fills its
 * nearest positioned parent and never takes a touch, so the page still scrolls.
 */
export function CityStage({ live = false, silent = false, empty = false, panel = false, className = "" }: {
  live?: boolean;
  /** Keep the account form free of tour dialogue. */
  silent?: boolean;
  /** Without Koda in the picture: the screen shows its own. */
  empty?: boolean;
  /** A panel lies over the bottom of a phone and tablet, or the left of a screen that is wider than tall: Koda stands clear of it. */
  panel?: boolean;
  className?: string;
}) {
  const shop = useShop();
  const { avatar, outfit } = useMemo(() => {
    const items = startingItems(shop);
    return {
      avatar: kodaAvatarId(items.find(item => item.kind === "companion")?.value),
      outfit: outfitFromItems(items),
    };
  }, [shop]);
  const [running, setRunning] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!live) {
      setRunning(false);
      setShown(false);
      return;
    }
    const timer = setTimeout(() => setRunning(canRunLiveCity()), LIVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [live]);

  return (
    <div aria-hidden inert className={`pointer-events-none absolute inset-0 overflow-hidden bg-[#bde4fb] ${panel ? "!-top-1/4 squat:!-top-[45%] beside:!top-0 beside:!-right-[36%]" : ""} ${className}`}>
      <picture>
        <source media="(orientation: landscape)" srcSet={emptyLandscape} />
        <img src={emptyPortrait} alt="" className="absolute inset-0 size-full object-cover" />
      </picture>
      {!empty && !shown && (
        <div className="absolute left-1/2 top-[56%] aspect-square h-[34%] -translate-x-1/2 -translate-y-1/2 landscape:top-[62%] landscape:h-[38%]">
          <KodaFullBody avatar={avatar} outfit={outfit} />
        </div>
      )}
      {live && running && (
        <div className={`absolute inset-0 ${shown ? "visible" : "invisible"}`}>
          <Suspense fallback={null}>
            <LiveCity
              avatar={avatar}
              outfit={outfit}
              silent={silent}
              onShown={() => setShown(true)}
              onSlow={() => {
                setShown(false);
                setRunning(false);
              }}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}
