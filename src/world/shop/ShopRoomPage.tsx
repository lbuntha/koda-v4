import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Shirt, Music2, ShoppingBag, Sparkles, Store, UserRound, VolumeX, ZoomIn, ZoomOut } from "lucide-react";
import { KodaStanding } from "../../components/KodaStanding";
import { KodaFullBody } from "../../components/KodaFullBody";
import { TryOnRoom } from "../../components/shop/TryOnRoom";
import { ScooterPicture } from "../../components/shop/ScooterPicture";
import { WearableIcon } from "../../components/shop/WearableIcon";
import { useItemName } from "../../components/shop/itemName";
import { useDressUp, type Piece, type Slot } from "../../components/shop/useDressUp";
import { UIRewardIcon } from "../../components/ui";
import { GlassTopButton } from "../../skills/kit/world3d/ui/GlassTopButton";
import { formatNumber, useT } from "../../lib/i18n";
import { kodaAvatarId } from "../../lib/kodaAvatarIds";
import { World3D } from "../../skills/kit/world3d/World3D";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassDock } from "../../skills/kit/world3d/ui/GlassDock";
import { GlassEmpty } from "../../skills/kit/world3d/ui/GlassEmpty";
import { GlassFlashButton } from "../../skills/kit/world3d/ui/GlassFlashButton";
import { GlassOnlineChip } from "../../skills/kit/world3d/ui/GlassOnlineChip";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { GlassPeekCard, PEEK_ITEM, PEEK_ROW } from "../../skills/kit/world3d/ui/GlassPeekCard";
import { GlassSwitch } from "../../skills/kit/world3d/ui/GlassSwitch";
import { GLASS_TEXT, glassTile } from "../../skills/kit/world3d/ui/glass";
import { usePresence } from "../../skills/kit/world3d/ui/usePresence";
import { takeScooter } from "../../skills/kit/world3d/ui/useRunMode";
import { useOutfit } from "../useOutfit";
import { WorldScreen } from "../WorldScreen";
import { WorldLoading } from "../WorldLoading";
import { STORE_DEFAULTS, STORE_FLOORS, type StoreDepartment, type StoreDesign, type StoreFloor } from "../../lib/storeDesign";
import { useShop } from "../../lib/shop";
import type { OnlinePresenceView } from "../../lib/presence/useOnlinePresence";
import { FriendsHereList } from "../company/FriendsHereList";
import { useFriendsHere } from "../company/friendsHere";
import { useGreeting } from "../company/useGreeting";
import { DEPARTMENT_TINT, standsOf } from "./departments";
import { useShopPosters } from "./useShopPosters";
import { useShopMusic } from "./useShopMusic";
import { buildShopRoom, type ShopRoomHandle, type Stock } from "./shopRoom";

/** A department's little picture: the thing itself, in the sign's colour. */
function DepartmentIcon({ id, colour, className }: { id: Slot; colour: string; className: string }) {
  return <span aria-hidden style={{ color: colour }} className={`block shrink-0 [&_svg]:!bg-transparent ${className}`}>
    {id === "companion" ? <UserRound className="size-full" /> : id === "ride" ? <ScooterPicture tone={colour} /> : <WearableIcon kind={id} color={colour} />}
  </span>;
}

/**
 * Koda's shopping centre in 3D: Koda walks in, goes to a stand, the thing the
 * child taps comes off the shelf and Koda tries it on, and it can be bought
 * there. The same shop as Dress up (useDressUp): same things, prices, coins and
 * checks. Everything that is not worn (frames, banners, gifts) is on the
 * Shop page, one tap away.
 */
export function ShopRoomPage({ learner, onBack, onRide, onMore, onLearn, online, onSpot }: {
  learner: string;
  onBack(): void;
  /** Out into the City, on the scooter. */
  onRide(): void;
  /** The Shop page: frames, banners, sharing, rewards. */
  onMore(): void;
  /** Not enough coins: to Home and today's lessons, where coins are earned. */
  onLearn(): void;
  /** Approved buddies who share with this child: the ones in the Shop walk about here too. */
  online?: OnlinePresenceView;
  /** The stand this child is at, for those buddies to see; null: looking around. */
  onSpot?(spot: StoreDepartment | null): void;
}) {
  const { t } = useT();
  const name = useItemName();
  const closet = useDressUp(learner, "shop", undefined, true);
  const { selected, reviewing, paying, success, draft, balance, sale, mine } = closet;
  const worn = useOutfit(learner, closet.avatar);
  const outfit = { ...worn, ...closet.outfit };
  const room = useRef<ShopRoomHandle | null>(null);
  const [at, setAt] = useState<Slot | null>(null);
  const [floor, setFloor] = useState<StoreFloor>(0);
  const [walked, setWalked] = useState(false);
  const [dressing, setDressing] = useState(false);
  const shown = usePresence(at);
  /** The child is looking at both floors at once. */
  const [whole, setWhole] = useState(false);
  const friends = useFriendsHere<StoreDepartment>(online, "shop", t("world.city.friend"));
  const greeting = useGreeting();
  useEffect(() => room.current?.setFriends(friends, greeting), [friends, greeting]);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const friendsShown = usePresence(friendsOpen);
  useEffect(() => {
    onSpot?.(at);
    return () => { onSpot?.(null); };
  }, [at, onSpot]);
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
  /* The street shows the first ones; in here hang the others. */
  const [sign, ...goods] = useShopPosters();
  const posters = useMemo(() => [sign, ...goods.slice(-2)], [JSON.stringify([sign, goods])]);
  useEffect(() => room.current?.setPosters(posters), [posters]);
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
    setFriendsOpen(false);
    if (id) setFloor(stands.find((s) => s.id === id)?.floor ?? 0);
    setAt(id);
  };
  const goFloor = (next: StoreFloor) => {
    if (paying) return;
    if (reviewing) closet.cancel();
    setAt(null);
    setFriendsOpen(false);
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
    else if (friendsOpen) setFriendsOpen(false);
    else if (at) setAt(null);
    else onBack();
  };
  const onPick = (id: string) => {
    if (id.startsWith("friend:")) {
      if (at || paying) return;
      room.current?.greet(id.slice(7));
      return setFriendsOpen(true);
    }
    if (id === "ground") setWalked(true);
    if (id === "escalator" && !at) goFloor(floor ? 0 : 1);
    if (id.startsWith("dept:")) visit(id.slice(5) as Slot);
    const it = id.startsWith("item:") && all.find((x) => x.id === id.slice(5));
    /* From the door a tap goes to the stand first; there, it takes the thing. */
    if (it) at === it.kind ? look(it) : visit(it.kind);
  };

  const others = selected ? [...draft.values()].filter((it) => it.id !== selected.id && !closet.wearing(it)) : [];

  /* Riding has its own words, and starts outside. */
  const word = (it: Piece, key: "buyWear" | "claim" | "won" | "wear" | "wearing" | "remove", vars?: Record<string, string>) =>
    it.kind !== "ride" ? t(`shop.${it.kind === "pet" ? "pet" : "tryOn"}.${key}`, vars)
      : t(`shop.ride.${key === "won" ? "won" : key === "wear" ? "use" : key === "wearing" || key === "remove" ? "using" : "buy"}`, vars);
  const goRiding = () => {
    takeScooter();
    onRide();
  };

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
              onClick={() => void closet.confirm()}>{word(it, it.price ? "buyWear" : "claim")}</GlassButton>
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
                  {x.kind === "companion" ? <KodaStanding avatar={kodaAvatarId(x.value)} size={52} /> : x.kind === "ride" ? <ScooterPicture tone={x.value} /> : <WearableIcon kind={x.kind} color={x.value} style={x.style} />}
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
            <p role="status" className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-100/80 p-3 text-center text-sm font-bold text-emerald-900"><Sparkles aria-hidden className="size-4 shrink-0" />{word(success, "won", { name: name(success) })}</p>
          ) : !it ? <p className={`${GLASS_TEXT} text-center`}>{t(id === "ride" ? "shop.ride.hint" : "shop.tryOn.hint")}</p>
          : it.kind === "ride" && closet.wearing(it) ? <p className={`${GLASS_TEXT} text-center`}>{word(it, "wearing")}</p>
          : has.has(it.id) ? (
            <GlassButton primary big wide disabled={closet.wearing(it) && it.kind === "companion"} onClick={() => closet.equip(it, closet.wearing(it))}>
              {word(it, closet.wearing(it) ? (it.kind === "companion" ? "wearing" : "remove") : "wear")}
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
          {id === "ride" && mine.some((x) => closet.wearing(x) && x.id === (success ?? it)?.id) && (
            <GlassButton primary big wide data-testid="shop-go-ride" onClick={goRiding}>{t("shop.ride.go")}</GlassButton>
          )}
        </div>
      </div>
    );
  };

  return (
    <WorldScreen title={t("shop.room.title")} hideTitle onBack={back} backLabel={t("world.home.back")} tint="#efe9ff" testId="shop-room"
      lead={friends.length > 0 && (
        <span className="pointer-events-auto"><GlassOnlineChip testId="shop-friends" text={t("world.reading.friendsCount", { count: num(friends.length) })} label={t("shop.room.friendsHere")}
          expanded={friendsOpen} onClick={() => { if (paying) return; if (!friendsOpen) visit(null); setFriendsOpen(!friendsOpen); }} /></span>
      )}
      action={<>
        <span data-testid="shop-balance" className="koda-glass flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-black tabular-nums text-ink">
          <UIRewardIcon kind="coins" size={18} />{num(balance)}
        </span>
        {music.has && <GlassTopButton icon={music.on ? <Music2 aria-hidden /> : <VolumeX aria-hidden />} aria-pressed={music.on}
          aria-label={t("shop.room.music")} title={t("shop.room.music")} onClick={music.toggle} />}
        <GlassTopButton icon={<Shirt aria-hidden />} aria-label={t("world.home.do.wardrobe")} title={t("world.home.do.wardrobe")}
          disabled={paying} onClick={() => { visit(null); setDressing(true); }} />
      </>}>
      {() => (
        <>
          <div className="min-h-0 flex-1 [&>*]:h-full">
            <World3D key={designKey} build={build} label={t("shop.room.title")} outfit={outfit} previewAvatar={closet.avatar} paused={dressing} onPick={onPick}
              loading={<WorldLoading />} fallback={<div className="grid h-full place-items-center bg-gradient-to-b from-violet-100 to-violet-50 pb-64 pt-16"><div className="h-full max-h-80 w-40"><KodaFullBody avatar={closet.avatar} outfit={outfit} /></div></div>}
              onReady={(handle) => {
                room.current = handle;
                setWhole(false);
                handle.onWhole = setWhole;
                handle.setFriends(friends, greeting);
                handle.setStock(stock);
                handle.setPosters(posters);
                handle.visit(at);
                handle.show(lifted);
              }} />
          </div>
          {!shown.mounted && !friendsShown.mounted && (
            <GlassDock label={t("shop.room.title")}
              fold={{ id: "shop", icon: <Store className="size-7" />, openLabel: t("world.house.showMenu"), foldLabel: t("world.house.hideMenu") }}
              above={<GlassFlashButton icon={whole ? <ZoomIn /> : <ZoomOut />} label={t(whole ? "world.reading.toKoda" : "shop.room.seeAll")} onClick={() => room.current?.seeAll(!whole)} />}>
              <nav aria-label={t("shop.room.ask")} className="space-y-2.5">
                <div className="flex min-h-11 items-center pr-13">
                  <GlassSwitch label={t("world.reading.floor")} value={floor} onPick={goFloor} items={STORE_FLOORS.map((id) => ({ id, label: t(`shop.room.floors.${id}`) }))} />
                </div>
                <div>
                  <h2 className="mb-1.5 pl-1 text-sm font-black text-ink">{t("shop.room.ask")}</h2>
                  <ul className={PEEK_ROW}>
                    {stands.filter((s) => s.floor === floor).map(({ id, colour }) => (
                      <li key={id} className={PEEK_ITEM}>
                        <GlassPeekCard name={t(`shop.kinds.${id}`)} colour={colour} picture={<DepartmentIcon id={id} colour={colour} className="size-11" />}
                          note={t("shop.room.things", { count: all.filter((it) => it.kind === id).length })} onClick={() => visit(id)} />
                      </li>
                    ))}
                    <li className={PEEK_ITEM}>
                      <GlassPeekCard name={t("shop.room.more")} colour="#7c3aed" picture={<Store className="m-1 size-9 text-violet-700" />} onClick={onMore} />
                    </li>
                  </ul>
                </div>
                {!walked && <p className="text-center text-xs font-bold text-slate-700">{t("shop.room.walk")}</p>}
              </nav>
            </GlassDock>
          )}
          {friendsShown.mounted && (
            <GlassPanel key="friends" title={t("shop.room.friendsHere")} closeLabel={t("common.close")} leaving={friendsShown.leaving} onClose={() => setFriendsOpen(false)}>
              <FriendsHereList friends={friends} looking={t("world.reading.choosing")} empty={t("world.reading.friendsLeft")}
                join={t("shop.room.shopTogether")} joinLabel={(who) => t("shop.room.shopWith", { name: who })} onJoin={(f) => f.place && visit(f.place)}
                where={(spot) => {
                  const its = stands.find((x) => x.id === spot);
                  return its ? `${t(`shop.kinds.${its.id}`)} · ${t(`shop.room.floors.${its.floor}`)}` : null;
                }} />
            </GlassPanel>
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
