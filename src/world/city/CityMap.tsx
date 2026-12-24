import { Building2, House, MapPin, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { GLASS_CLOSE, glassTile } from "../../skills/kit/world3d/ui/glass";
import { useT } from "../../lib/i18n";
import { HouseIcon } from "../house/HouseIcon";
import { useHouseStyle } from "../house/houseState";
import { DISTRICTS } from "./kodaStreet";
import { placeById, type CityPlaceId } from "./places";
import { usePlaceThumbs } from "./placeThumbs";

/** A picture grows with the screen: small on a phone held sideways, big on a computer. */
const PICTURE = "h-10 sm:h-[clamp(2.5rem,11svh,6rem)] [@media(max-height:480px)]:!h-8";

/**
 * The map of Koda City, the same from the bedroom, the house and the street:
 * the places on their own streets in the order they stand there, each with a
 * picture of its building and what a child does in it. A tap and Koda goes.
 */
export function CityMap({ learner, at, going, leaving = false, footer, onPick, onClose }: {
  learner: string;
  /** Koda is by this place now. */
  at?: CityPlaceId | null;
  /** Koda is on the way there. */
  going?: CityPlaceId | null;
  leaving?: boolean;
  footer?: ReactNode;
  onPick(id: CityPlaceId): void;
  onClose(): void;
}) {
  const { t } = useT();
  const pictures = usePlaceThumbs();
  const [style] = useHouseStyle(learner);
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const tile = (id: CityPlaceId, i: number) => {
    const place = placeById(id);
    const soon = place.opens.kind === "soon";
    const here = at === id;
    const inside = (
      <>
        <span aria-hidden className={`${PICTURE} flex w-full shrink-0 items-center justify-center [&>svg]:h-full [&>svg]:max-w-full ${soon ? "opacity-60 grayscale-[.5]" : ""}`}>
          {id === "home" ? <HouseIcon look={style.look} paint={style.out} size={54} />
            : pictures.has(id) ? <img src={pictures.get(id)} alt="" className="koda-thought size-full object-contain" />
              : <Building2 className="size-8" style={{ color: place.roof }} />}
        </span>
        <span className="text-center text-xs font-black leading-tight text-ink sm:text-[13px] lg:text-[15px]">{t(place.label)}</span>
        <span id={`map-${id}`} className={`text-center text-[10.5px] font-semibold leading-tight sm:text-[11px] lg:text-[13px] ${soon ? "text-slate-500" : "text-slate-700"}`}>{t(soon ? "world.city.soon" : `world.city.does.${id}`)}</span>
        {here && (
          <span className="absolute -top-1.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-black text-white shadow">
            <MapPin className="size-3" aria-hidden />{t("world.city.youAreHere")}
          </span>
        )}
      </>
    );
    const box = `${glassTile(going === id)} relative flex h-full w-full flex-col items-center gap-0.5 px-1 pb-2 pt-1.5`;
    return (
      <li key={id} role="none" className="koda-item-in w-[4.9rem] shrink-0 snap-start sm:w-auto sm:min-w-0" style={{ "--i": i } as React.CSSProperties}>
        {here && id === "home" ? <div className={box}>{inside}</div> : (
          <button type="button" role="menuitem" aria-label={soon ? `${t(place.label)}, ${t("world.city.soon")}` : t(place.label)} aria-describedby={soon ? undefined : `map-${id}`} onClick={() => onPick(id)} className={box}>{inside}</button>
        )}
      </li>
    );
  };
  /** A street: its name, its places, and the road they stand on. */
  const street = (id: keyof typeof DISTRICTS, columns: string, where: string) => (
    <section aria-labelledby={`map-street-${id}`} className={`shrink-0 [scrollbar-width:none] sm:min-w-0 ${where}`}>
      <h3 id={`map-street-${id}`} className="flex items-center gap-1 pl-1 text-xs font-black text-slate-700">
        {id === "home" && <House aria-hidden className="size-3.5" />}{t(`world.city.street.${id}`)}
      </h3>
      {/* On a phone a street is one low row to slide along; the river and its far side lie at the end of Home Street. */}
      <ul role="none" className={`flex gap-1.5 pt-1.5 sm:grid ${columns}`}>{DISTRICTS[id].map(tile)}</ul>
      <span aria-hidden className="mt-1.5 block h-2 w-full rounded-full bg-slate-500/70 bg-[repeating-linear-gradient(90deg,transparent_0_10px,white_10px_20px)] bg-[length:100%_2px] bg-center bg-no-repeat" />
    </section>
  );
  return (
    <div aria-hidden={leaving || undefined} className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-3" style={{ top: "calc(3.5rem + env(safe-area-inset-top))", bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
      <section data-world-hud role="dialog" aria-label={t("world.city.whereTo")} className={`${leaving ? "koda-pop-out" : "koda-thought"} koda-glass pointer-events-auto relative flex max-h-full w-full max-w-md flex-col self-start rounded-[1.75rem] p-3 sm:max-w-3xl lg:max-w-5xl`}>
        <div className="mb-1.5 flex items-center justify-between gap-2 pl-1">
          <h2 className="text-base font-black text-ink">{t("world.city.whereTo")}</h2>
          <button type="button" aria-label={t("world.city.notNow")} onClick={onClose} className={GLASS_CLOSE}><X className="size-5" aria-hidden /></button>
        </div>
        <div role="menu" aria-label={t("world.city.whereTo")} className="-mx-1 min-h-0 overflow-y-auto px-1 pt-2">
          {/* Nearest first on a phone. On a wide screen as it lies: the city behind, home in front, the river to the right. */}
          <div className="grid grid-cols-1 gap-1.5 sm:gap-2.5 sm:grid-cols-[5fr_1rem_2fr]">
            {street("city", "sm:grid-cols-6", "sm:col-span-3 sm:row-start-1 order-last sm:order-none overflow-x-auto sm:overflow-visible")}
            <div className="flex snap-x gap-2 overflow-x-auto [scrollbar-width:none] sm:contents">
            {street("home", "sm:grid-cols-5", "sm:row-start-2")}
            <span aria-hidden className="block w-3 shrink-0 rounded-full bg-gradient-to-b from-sky-300 via-sky-400 to-sky-300 sm:row-start-2 sm:h-full sm:w-4" />
            {street("riverside", "sm:grid-cols-2", "sm:row-start-2")}
            </div>
          </div>
        </div>
        {/* A phone held sideways has little height: up beside the title. */}
        {footer && <div className="mt-2 [@media(max-height:480px)]:absolute [@media(max-height:480px)]:right-14 [@media(max-height:480px)]:top-2.5 [@media(max-height:480px)]:mt-0">{footer}</div>}
      </section>
    </div>
  );
}
