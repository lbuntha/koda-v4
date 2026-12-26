import { useEffect, useRef, useState } from "react";

import { useT } from "../../lib/i18n";
import { World3D, type PlaceBuilder } from "../../skills/kit/world3d/World3D";
import { buildCity, type CityHandle } from "../../world/city/cityScene";

/** On the path by Koda's house, turned to the visitor, the city behind. */
const WELCOME_SPOT = { x: -8, z: 21, yaw: 0 };
/** Koda waves again this often. */
const WAVE_EVERY_MS = 7000;

const buildWelcome: PlaceBuilder<CityHandle> = (ctx) => {
  const city = buildCity({ start: WELCOME_SPOT, phase: "day" })(ctx);
  const { x, z } = WELCOME_SPOT;
  const target = { x, y: 1.65, z };
  ctx.camera.position.set(x, 2.6, z + 6.4);
  /* Low and near, so the skyline shows over Koda's head. */
  ctx.camera.lookAt(target.x, target.y, target.z);
  /* The view stays put, framed to fill a phone held upright. */
  return { ...city, frame: 0.8, follow: () => null, orbit: { target, yawLimit: 0, minPitch: 0, maxPitch: 0 } };
};

/**
 * Koda City, alive, behind a welcome screen: Koda waves, neighbours walk, cars
 * pass. Only to look at. Loaded by `CityStage`, which shows a still until
 * `onShown`.
 */
export default function LiveCity({ onShown }: { onShown(): void }) {
  const { t } = useT();
  const host = useRef<HTMLDivElement>(null);
  const [city, setCity] = useState<CityHandle | null>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    if (!host.current || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    seen.observe(host.current);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    if (!city || !inView) return;
    city.act("wave");
    const again = setInterval(() => city.act("wave"), WAVE_EVERY_MS);
    return () => clearInterval(again);
  }, [city, inView]);

  return (
    <div ref={host} className="absolute inset-0">
      <World3D
        build={buildWelcome}
        previewAvatar="bear"
        label={t("landing.city")}
        fallback={null}
        paused={!inView}
        onReady={(handle) => {
          /* Stay here, turned to the visitor: a new arrival would stroll off down the street. */
          handle.put(WELCOME_SPOT, false);
          handle.turnKoda?.(0);
          setCity(handle);
          onShown();
        }}
      />
    </div>
  );
}
