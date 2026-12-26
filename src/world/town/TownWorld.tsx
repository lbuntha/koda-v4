import { useCallback, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { useWornItem } from "../../lib/shop";
import { localDayOf } from "../../lib/learning/learningLog";
import { useSession } from "../../lib/sync";
import { useT } from "../../lib/i18n";
import { World3D } from "../../skills/kit/world3d/World3D";
import type { Speech3D } from "../../skills/kit/world3d/effects/speech";
import { objectSounds } from "../../skills/kit/world3d/sound/objectSounds";
import { dayPhase, type DayPhase } from "../../skills/kit/world3d/time/clock";
import { eventsOn } from "../../skills/kit/world3d/time/events";
import { openNow } from "../../skills/kit/world3d/time/hours";
import { placeById, type CityPlaceId } from "../city/places";
import { newDay } from "../city/residents";
import { useCityEvents } from "../city/useCityEvents";
import { useCityTime } from "../city/useCityTime";
import { ownHouseOf } from "../house/ownHouse";
import { loadHouseStyle } from "../house/houseState";
import { useLibraryPosters } from "../reading/useLibraryPosters";
import { useShopPosters } from "../shop/useShopPosters";
import { useOutfit } from "../useOutfit";
import type { OutdoorClaim } from "./Outdoors";
import { buildTown, type TownHandle } from "./townScene";

/** Where each child left the scooter, through a visit to the library or a shop, until the app is opened again. */
const scooterPlaces = new Map<string, CityPlaceId>();

/** The one shared 3D world itself (its own download). The page that is up now hears about taps and doors. */
export function TownWorld({ learner, from, page, speech, paused, onReady, onPhase, onLost }: {
  learner: string;
  from?: CityPlaceId;
  page: MutableRefObject<{ current: OutdoorClaim } | null>;
  speech: Speech3D | null;
  paused: boolean;
  onReady(handle: TownHandle): void;
  onPhase(phase: DayPhase): void;
  onLost(): void;
}) {
  const { t } = useT();
  const avatar = useKodaAvatar();
  const outfit = useOutfit(learner, avatar);
  const { rules, funHours } = useCityTime();
  const country = useSession()?.country;
  const table = useCityEvents();
  const live = useRef({ funHours, onPhase });
  live.current = { funHours, onPhase };
  /* Read once, when the world is drawn. */
  const now = useRef({ from, rules, avatar, events: eventsOn(localDayOf(new Date()), country, table) });
  const build = useMemo(() => {
    const { from: start, rules: hours, avatar: avatarId, events } = now.current;
    const own = ownHouseOf(learner);
    const inCity = () => page.current?.current.place === "city";
    return buildTown({
      from: start, rules: hours,
      /* Drawn anew at the house: Koda came home, and so did the scooter. */
      scooterAt: start === "home" ? "home" : scooterPlaces.get(learner),
      onScooterAt: (id) => void scooterPlaces.set(learner, id),
      events, avatarId, ownHouse: own, residentSeed: newDay(),
      /* The City is heard only while the child is out in it; at the house the front door has its own sound. */
      sounds: { ...objectSounds, play: (id, at) => inCity() && objectSounds.play(id, at) },
      onNear: (id) => page.current?.current.onNear?.(id),
      onPhase: (p) => live.current.onPhase(p),
      isOpen: (place) => !placeById(place)?.hours || openNow(live.current.funHours, new Date()),
      view: { built: own?.rooms ?? ["bedroom"], style: loadHouseStyle(learner), have: new Set(), sign: { lines: ["", "", ""] } },
      cover: 0.32,
      phaseNow: dayPhase(new Date(), hours),
    });
  }, [learner, page]);
  /* The child's own scooter waits where it was left; the library shows what it has to read. */
  const scooter = useWornItem(learner, "ride")?.value ?? null;
  const town = useRef<TownHandle | null>(null);
  const books = useLibraryPosters(), goods = useShopPosters();
  const things = useRef({ scooter, books, goods });
  things.current = { scooter, books, goods };
  useEffect(() => town.current?.city.setScooter(scooter), [scooter]);
  useEffect(() => town.current?.city.setPosters("library", books), [books]);
  useEffect(() => town.current?.city.setPosters("shop", goods), [goods]);
  const ready = useCallback((handle: TownHandle) => {
    town.current = handle;
    handle.city.setScooter(things.current.scooter);
    handle.city.setPosters("library", things.current.books);
    handle.city.setPosters("shop", things.current.goods);
    onReady(handle);
  }, [onReady]);
  return (
    <World3D build={build} label={t("world.city.title")} outfit={outfit} fallback={null} loading={null} speech={speech} paused={paused}
      onPick={(id) => page.current?.current.onPick?.(id)} onSlow={() => page.current?.current.onSlow?.()} onReady={ready} onLost={onLost} />
  );
}
