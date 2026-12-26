import { useEffect, useMemo, useRef, useState } from "react";

import { useT } from "../../lib/i18n";
import { RIDES } from "../../lib/rideGoods";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
import type { Outfit } from "../../lib/wardrobe";
import { SETTLE } from "../../skills/kit/world3d/chase";
import { World3D, type PlaceBuilder } from "../../skills/kit/world3d/World3D";
import { buildCity, type CityHandle } from "../../world/city/cityScene";
import { tourCity, type TourStop } from "../../world/city/cityTour";

/** On the street by Koda's house, turned to the visitor, the city behind. */
const WELCOME_SPOT = { x: -8, z: 28.8, yaw: 0 };
/** Low and near, so the skyline shows over Koda's head. */
const EYE = { up: 2.6, back: 6.4, at: 1.65 };
const SCOOTER = RIDES[0][1];

const buildWelcome: PlaceBuilder<CityHandle> = (ctx) => {
  /* The view only ever glides along the street with Koda: no turn, no zoom, and never up to a door, where a passer-by would fill it. */
  const view = { ...ctx.view, flyTo: ((target, _zoom, _yaw, how) => ctx.view.flyTo({ x: target.x, y: EYE.at, z: WELCOME_SPOT.z }, 1, 0, how)) as typeof ctx.view.flyTo };
  /* No name labels (`host`): Koda says what each place is for. */
  const city = buildCity({ start: WELCOME_SPOT, phase: "day" })({ ...ctx, host: undefined, view });
  const { x, z } = WELCOME_SPOT;
  const target = { x, y: EYE.at, z };
  ctx.camera.position.set(x, EYE.up, z + EYE.back);
  ctx.camera.lookAt(target.x, target.y, target.z);

  const cars = ["city-bus", "city-car"].flatMap((name) => ctx.scene.getObjectsByProperty("name", name));
  let was = x;
  /** How far ahead of Koda to look, so the scooter does not run out of the picture. */
  let lead = 0;
  const update: CityHandle["update"] = (dt, now) => {
    city.update(dt, now);
    /* The visitor looks from the south street: nothing drives through the picture there. */
    for (const car of cars) car.visible = car.position.z < z;
    const at = city.pose().x;
    if (dt > 0) lead += (((at - was) / dt) * SETTLE - lead) * Math.min(1, dt * 2);
    was = at;
  };
  const follow = () => {
    const koda = city.follow?.();
    return koda ? { x: koda.x + lead, y: EYE.at, z } : null;
  };
  /* Framed to fill a phone held upright. */
  return { ...city, update, frame: 0.8, follow, orbit: { target, yawLimit: 0, minPitch: 0, maxPitch: 0 } };
};

/**
 * Koda City, alive, behind a welcome screen: Koda says hello, then shows the
 * visitor round (`tourCity`), while neighbours walk and cars pass. Only to
 * look at. Loaded by `CityStage`, which shows a still until `onShown` and goes
 * back to it on `onSlow`.
 */
export default function LiveCity({ avatar, outfit, silent, onShown, onSlow }: {
  avatar: KodaAvatarId;
  outfit: Outfit;
  silent: boolean;
  onShown(): void;
  onSlow(): void;
}) {
  const { t } = useT();
  const host = useRef<HTMLDivElement>(null);
  const [city, setCity] = useState<CityHandle | null>(null);
  const [inView, setInView] = useState(true);
  const [line, setLine] = useState<"hello" | TourStop | null>(null);
  const speech = useMemo(() => line && { key: line, tone: "say" as const, text: line === "hello" ? t("meeting.welcome") : t(`landing.tour.${line}`) }, [line, t]);

  useEffect(() => {
    if (!host.current || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    seen.observe(host.current);
    return () => seen.disconnect();
  }, []);

  /* Out of view the city stands still, and Koda with it, half way down a street. */
  useEffect(() => {
    if (!city) return;
    let live = true;
    void tourCity(city, { scooter: SCOOTER, say: setLine, live: () => live });
    return () => {
      live = false;
    };
  }, [city]);

  return (
    <div ref={host} className="absolute inset-0">
      <World3D
        build={buildWelcome}
        previewAvatar={avatar}
        outfit={outfit}
        label={t("landing.city")}
        fallback={null}
        paused={!inView}
        speech={silent ? null : speech}
        onSlow={onSlow}
        onLost={onSlow}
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
