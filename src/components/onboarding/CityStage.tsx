import { lazy, Suspense, useEffect, useState } from "react";

import emptyLandscape from "../../assets/welcome/city-empty-landscape.webp";
import emptyPortrait from "../../assets/welcome/city-empty-portrait.webp";
import kodaLandscape from "../../assets/welcome/city-koda-landscape.webp";
import kodaPortrait from "../../assets/welcome/city-koda-portrait.webp";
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
export function CityStage({ live = false, empty = false, panel = false, className = "" }: {
  live?: boolean;
  /** Without Koda in the picture: the screen shows its own. */
  empty?: boolean;
  /** A panel lies over the bottom of a phone and tablet, or the left of a screen that is wider than tall: Koda stands clear of it. */
  panel?: boolean;
  className?: string;
}) {
  const [running, setRunning] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!live) return;
    const timer = setTimeout(() => setRunning(canRunLiveCity()), LIVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [live]);

  return (
    <div aria-hidden inert className={`pointer-events-none absolute inset-0 overflow-hidden bg-[#bde4fb] ${panel ? "!-top-1/4 squat:!-top-[45%] beside:!top-0 beside:!-right-[36%]" : ""} ${className}`}>
      <picture>
        <source media="(orientation: landscape)" srcSet={empty ? emptyLandscape : kodaLandscape} />
        <img src={empty ? emptyPortrait : kodaPortrait} alt="" className="absolute inset-0 size-full object-cover" />
      </picture>
      {running && (
        <div className={`absolute inset-0 transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}`}>
          <Suspense fallback={null}>
            <LiveCity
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
