import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Shirt, ArrowDown, ArrowUp, Music2, ShoppingBag, Sparkles, Store, UserRound, VolumeX } from "lucide-react";
import { KodaFace } from "../../components/KodaFace";
import { KodaFullBody } from "../../components/KodaFullBody";
import { TryOnRoom } from "../../components/shop/TryOnRoom";
import { WearableIcon } from "../../components/shop/WearableIcon";
import { useItemName } from "../../components/shop/itemName";
import { useDressUp, type Piece, type Slot } from "../../components/shop/useDressUp";
import { UIButton, UIRewardIcon } from "../../components/ui";
import { formatNumber, useT } from "../../lib/i18n";
import { kodaAvatarId } from "../../lib/kodaAvatarIds";
import { World3D } from "../../skills/kit/world3d/World3D";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassEmpty } from "../../skills/kit/world3d/ui/GlassEmpty";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { GLASS_TEXT, glassChip, glassTile } from "../../skills/kit/world3d/ui/glass";
import { usePresence } from "../../skills/kit/world3d/ui/usePresence";
import { useOutfit } from "../useOutfit";
import { WorldScreen } from "../WorldScreen";
import { WorldLoading } from "../WorldLoading";
import { STORE_DEFAULTS, STORE_FLOORS, type StoreDesign, type StoreFloor } from "../../lib/storeDesign";
import { useShop } from "../../lib/shop";
import { DEPARTMENT_TINT, standsOf } from "./departments";
import { useShopMusic } from "./useShopMusic";
import { buildShopRoom, type ShopRoomHandle, type Stock } from "./shopRoom";

/** A department's little picture: the thing itself, in the sign's colour. */
function DepartmentIcon({ id, colour, className }: { id: Slot; colour: string; className: string }) {
  return <span aria-hidden style={{ color: colour }} className={`block shrink-0 [&_svg]:!bg-transparent ${className}`}>
    {id === "companion" ? <UserRound className="size-full" /> : <WearableIcon kind={id} color={colour} />}
  </span>;
}

/**
 * Koda's shopping centre in 3D: Koda walks in, goes to a stand, the thing the
 * child taps comes off the shelf and Koda tries it on, and it can be bought
 * there. The same shop as Dress up (useDressUp): same things, prices, coins and
 * checks. Everything that is not worn (frames, banners, gifts) is on the
 * Shop page, one tap away.
 */
export function ShopRoomPage({ learner, onBack, onMore, onLearn }: {
  learner: string;
  onBack(): void;
  /** The Shop page: frames, banners, sharing, rewards. */
  onMore(): void;
  /** Not enough coins: to Home and today's lessons, where coins are earned. */
  onLearn(): void;
}) {
  const { t } = useT();
  const name = useItemName();
  const closet = useDressUp(learner, "shop");
  const { selected, reviewing, paying, success, draft, balance, sale, mine } = closet;
  const worn = useOutfit(learner, closet.avatar);
  const outfit = { ...worn, ...closet.outfit };
  const room = useRef<ShopRoomHandle | null>(null);
  const [at, setAt] = useState<Slot | null>(null);
  const [floor, setFloor] = useState<StoreFloor>(0);
  const [walked, setWalked] = useState(false);
  const [dressing, setDressing] = useState(false);
  const shown = usePresence(at);
  const design: StoreDesign = useShop().store ?? STORE_DEFAULTS;
  /* The music is no part of the building: changing it must not build the shop again. */
  const designKey = JSON.stringify([design.look, design.stands]);
  const stands = standsOf(design);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const build = useMemo(() => buildShopRoom(design), [designKey]);
  const music = useShopMusic(design.music);
  const num = (n: number) => formatNumber(n);

  /* What the stands hold: for sale first, then what the child has. */
  const all = [...sale, ...mine];
  const has = new Set(mine.map((it) => it.id));
  const tag = (it: Piece) => (it.price ? num(it.price) : t("shop.tryOn.free"));
  const stockKey = all.map((it) => [it.id, it.value, it.style, tag(it), has.has(it.id)].join("|")).join("\n");
  const stock = useMemo<Stock[]>(
    () => all.map((it) => ({ id: it.id, kind: it.kind, value: it.value, style: it.style, tag: tag(it), owned: has.has(it.id) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stockKey],
  );
  useEffect(() => room.current?.setStock(stock), [stock]);
  useEffect(() => room.current?.visit(at), [at]);
  const lifted = at && selected?.kind === at ? selected.id : null;
  useEffect(() => room.current?.show(lifted), [lifted]);
  useEffect(() => { if (success) room.current?.cheer(); }, [success]);

  const tiles = useRef<HTMLUListElement>(null);
  useEffect(() => {
    tiles.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: "nearest", inline: "center" });
  }, [lifted]);

  const visit = (id: Slot | null) => {
    if (paying) return;
    if (reviewing) closet.cancel();
    if (id) setFloor(stands.find((s) => s.id === id)?.floor ?? 0);
    setAt(id);
  };
  const goFloor = (next: StoreFloor) => {
    if (paying) return;
    if (reviewing) closet.cancel();
    setAt(null);
    setFloor(next);
    room.current?.goFloor(next);
  };
  const look = (it: Piece) => {
    if (paying || reviewing) return;
    setAt(it.kind);
    closet.choose(it);
  };
  const back = () => {
    if (paying) return;
    if (reviewing) closet.cancel();
    else if (at) setAt(null);
    else onBack();
  };
  const onPick = (id: string) => {
    if (id === "ground") setWalked(true);
    if (id === "escalator" && !at) goFloor(floor ? 0 : 1);
    if (id.startsWith("dept:")) visit(id.slice(5) as Slot);
    const it = id.startsWith("item:") && all.find((x) => x.id === id.slice(5));
    /* From the door a tap goes to the stand first; there, it takes the thing. */
    if (it) at === it.kind ? look(it) : visit(it.kind);
  };

  const others = selected ? [...draft.values()].filter((it) => it.id !== selected.id && !closet.wearing(it)) : [];

  const panel = (id: Slot) => {
    const things = all.filter((it) => it.kind === id);
    const it = selected?.kind === id ? selected : undefined;
    if (!things.length) return <GlassEmpty icon={<ShoppingBag />} tint={DEPARTMENT_TINT[id]} text={t("shop.room.empty")} />;
    if (it && reviewing) {
      return (
        <div className="space-y-3" aria-live="polite">
          <p className="text-base font-black text-ink">{name(it)}</p>
          <p className={GLASS_TEXT}>{it.price ? t("shop.confirm", { price: num(it.price) }) : t("shop.tryOn.free")}</p>
          <p className={GLASS_TEXT}>{t("shop.after", { count: num(Math.max(0, balance - it.price)) })}</p>
          {others.length > 0 && <p className="text-sm font-semibold text-violet-800">{t("shop.tryOn.other", { items: others.map(name).join(", ") })}</p>}
          {!closet.online && <p className={GLASS_TEXT}>{t("shop.refused.offline")}</p>}
          <div className="flex gap-2">
            <GlassButton big className="flex-1" disabled={paying} onClick={closet.cancel}>{t("shop.notNow")}</GlassButton>
            <GlassButton primary big className="flex-[2]" data-testid="shop-confirm" aria-busy={paying} disabled={paying || !closet.online || balance < it.price}
              onClick={() => void closet.confirm()}>{t(it.price ? "shop.tryOn.buyWear" : "shop.tryOn.claim")}</GlassButton>
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        <ul ref={tiles} className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
          {things.map((x) => (
            <li key={x.id} className="w-[5.25rem] shrink-0 snap-start">
              <button type="button" aria-pressed={it?.id === x.id} onClick={() => look(x)} aria-label={`${name(x)}, ${has.has(x.id) ? t("shop.room.yours") : tag(x)}`}
                className={`${glassTile(it?.id === x.id)} flex w-full flex-col items-center gap-1 px-2 pb-2 pt-1.5`}>
                <span className="grid size-14 place-items-center [&_svg]:!bg-transparent">
                  {x.kind === "companion" ? <KodaFace avatar={kodaAvatarId(x.value)} size={52} /> : <WearableIcon kind={x.kind} color={x.value} style={x.style} />}
                </span>
                <span className={`flex items-center gap-1 text-xs font-black tabular-nums ${has.has(x.id) ? "text-emerald-800" : "text-ink"}`}>
                  {has.has(x.id) ? t("shop.room.yours") : x.price ? <><UIRewardIcon kind="coins" size={14} />{num(x.price)}</> : t("shop.tryOn.free")}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div aria-live="polite" className="space-y-2">
          {closet.error && <p role="alert" className="text-sm font-bold text-rose-700">{t(`shop.refused.${closet.error}`)}</p>}
          {success ? (
            <p role="status" className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-100/80 p-3 text-center text-sm font-bold text-emerald-900"><Sparkles aria-hidden className="size-4 shrink-0" />{t("shop.tryOn.won", { name: name(success) })}</p>
          ) : !it ? <p className={`${GLASS_TEXT} text-center`}>{t("shop.tryOn.hint")}</p>
          : has.has(it.id) ? (
            <GlassButton primary big wide disabled={closet.wearing(it) && it.kind === "companion"} onClick={() => closet.equip(it, closet.wearing(it))}>
              {t(closet.wearing(it) ? (it.kind === "companion" ? "shop.tryOn.wearing" : "shop.tryOn.remove") : "shop.tryOn.wear")}
            </GlassButton>
          ) : !closet.online ? <p className={`${GLASS_TEXT} text-center`}>{t("shop.refused.offline")}</p>
          : (
            <div className="flex items-center gap-3">
              <p className="min-w-0 flex-1 text-[15px] font-black leading-snug text-ink">{name(it)}</p>
              {balance < it.price
                ? <div className="flex shrink-0 flex-col items-center gap-1">
                    <p className="text-sm font-bold text-slate-700">{t("shop.needMore", { count: num(it.price - balance) })}</p>
                    <GlassButton primary big icon={<BookOpen />} onClick={onLearn}>{t("shop.learnToEarn")}</GlassButton>
                  </div>
                : <GlassButton primary big icon={<ShoppingBag />} onClick={closet.review}>{t(it.price ? "shop.buy" : "shop.tryOn.claim")}</GlassButton>}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <WorldScreen title={t("shop.room.title")} hideTitle onBack={back} backLabel={t("world.home.back")} tint="#efe9ff" testId="shop-room"
      action={<>
        <span data-testid="shop-balance" className="koda-glass flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-black tabular-nums text-ink">
          <UIRewardIcon kind="coins" size={18} />{num(balance)}
        </span>
        {music.has && <UIButton variant="secondary" size="icon" icon={music.on ? <Music2 aria-hidden /> : <VolumeX aria-hidden />} aria-pressed={music.on}
          aria-label={t("shop.room.music")} title={t("shop.room.music")} className="koda-glass rounded-full" onClick={music.toggle} />}
        <UIButton variant="secondary" size="icon" icon={<Shirt aria-hidden />} aria-label={t("world.home.do.wardrobe")} title={t("world.home.do.wardrobe")}
          disabled={paying} className="koda-glass rounded-full" onClick={() => { visit(null); setDressing(true); }} />
      </>}>
      {() => (
        <>
          <div className="min-h-0 flex-1 [&>*]:h-full">
            <World3D key={designKey} build={build} label={t("shop.room.title")} outfit={outfit} previewAvatar={closet.avatar} paused={dressing} onPick={onPick}
              loading={<WorldLoading />} fallback={<div className="grid h-full place-items-center bg-gradient-to-b from-violet-100 to-violet-50 pb-64 pt-16"><div className="h-full max-h-80 w-40"><KodaFullBody avatar={closet.avatar} outfit={outfit} /></div></div>}
              onReady={(handle) => {
                room.current = handle;
                handle.setStock(stock);
                handle.visit(at);
                handle.show(lifted);
              }} />
          </div>
          {!shown.mounted && (
            <nav data-world-hud aria-label={t("shop.room.ask")} className="koda-thought koda-glass-strong absolute inset-x-3 z-10 mx-auto max-w-md space-y-2 rounded-[1.75rem] p-3" style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
              <div className="flex items-center gap-1.5">
                {STORE_FLOORS.map((f) => (
                  <button key={f} type="button" aria-pressed={floor === f} onClick={() => floor !== f && goFloor(f)} className={`${glassChip(floor === f)} flex-1 justify-center`}>
                    {f ? <ArrowUp aria-hidden className="size-4" /> : <ArrowDown aria-hidden className="size-4" />}{t(`shop.room.floors.${f}`)}
                  </button>
                ))}
              </div>
              <ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                {stands.filter((s) => s.floor === floor).map(({ id, colour }) => (
                  <li key={id} className="min-w-[4.75rem] flex-1 snap-start">
                    <button type="button" onClick={() => visit(id)} className={`${glassTile()} flex min-h-20 w-full flex-col items-center justify-center gap-1 px-1 py-2`}>
                      <DepartmentIcon id={id} colour={colour} className="size-9" />
                      <span className="text-[13px] font-bold leading-tight text-ink">{t(`shop.kinds.${id}`)}</span>
                    </button>
                  </li>
                ))}
                <li className="min-w-[4.75rem] flex-1 snap-start">
                  <button type="button" onClick={onMore} className={`${glassTile()} flex min-h-20 w-full flex-col items-center justify-center gap-1 px-1 py-2`}>
                    <Store aria-hidden className="size-8 text-violet-700" />
                    <span className="text-center text-[13px] font-bold leading-tight text-ink">{t("shop.room.more")}</span>
                  </button>
                </li>
              </ul>
              {!walked && <p className="text-center text-xs font-bold text-slate-700">{t("shop.room.walk")}</p>}
            </nav>
          )}
          {shown.mounted && (
            <GlassPanel key={shown.mounted} title={t(`shop.kinds.${shown.mounted}`)} closeLabel={t("common.close")} leaving={shown.leaving} onClose={back}
              badge={{ icon: <DepartmentIcon id={shown.mounted} colour={stands.find((s) => s.id === shown.mounted)?.colour ?? "#7c3aed"} className="size-8" />, tint: DEPARTMENT_TINT[shown.mounted] }}>
              {panel(shown.mounted)}
            </GlassPanel>
          )}
          {dressing && <TryOnRoom learner={learner} start="mine" onLearn={onLearn} onClose={() => setDressing(false)} />}
        </>
      )}
    </WorldScreen>
  );
}
