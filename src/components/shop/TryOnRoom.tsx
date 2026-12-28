import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Check, CheckCircle2, Grid2X2, RotateCcw, Shirt, ShoppingBag, Sparkles, Store, Undo2, X } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { kodaAvatarId } from "../../lib/kodaAvatarIds";
import { KodaStanding } from "../KodaStanding";
import { UIButton, UIRewardIcon } from "../ui";
import { OutfitPreview, WearableIcon } from "./OutfitPreview";
import { ScooterPicture } from "./ScooterPicture";
import { useItemName } from "./itemName";
import { slots, useDressUp, type ClosetTab, type Piece } from "./useDressUp";
import "./dressUp.css";

function Picture({ item }: { item: Piece }) {
  return item.kind === "companion"
    ? <KodaStanding avatar={kodaAvatarId(item.value)} size={84} className="size-full" />
    : item.kind === "ride" ? <ScooterPicture tone={item.value} />
    : <WearableIcon kind={item.kind} color={item.value} style={item.style} />;
}

function Coins({ amount }: { amount: number }) {
  return <span className="inline-flex items-center gap-1 tabular-nums">
    <UIRewardIcon kind="coins" size={18} />{formatNumber(amount)}
  </span>;
}

interface Props {
  learner: string;
  start?: ClosetTab;
  initialId?: string;
  onClose(): void;
  /** Not enough coins: to today's lessons, where coins are earned. */
  onLearn?(): void;
  onShop?(): void;
}

export function TryOnRoom(props: Props) {
  return <Visit key={props.learner} {...props} />;
}

function Visit({ learner, start = "shop", initialId, onClose, onLearn, onShop }: Props) {
  const { t, language } = useT();
  const name = useItemName();
  const closet = useDressUp(learner, start, initialId);
  const { selected, reviewing, paying, draft, tab, balance, success } = closet;
  const title = t("shop.tryOn.title");
  const action = (item: Piece, key: string) => `shop.${item.kind === "pet" ? "pet" : "tryOn"}.${key}`;
  const dialog = useRef<HTMLDialogElement>(null);
  const mine = tab === "mine";
  const filters = useRef<HTMLDivElement>(null);
  useEffect(() => {
    filters.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [closet.category, closet.collection, tab]);
  const wearing = selected && closet.wearing(selected);
  const other = [...draft.values()].filter(it => it.id !== selected?.id && !closet.wearing(it));
  const close = () => {
    if (paying) return;
    if (reviewing) closet.cancel();
    else onClose();
  };
  useEffect(() => {
    const node = dialog.current!;
    if (node.showModal) node.showModal();
    else node.open = true;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      node.close?.();
      document.body.style.overflow = previous;
    };
  }, []);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  });

  return createPortal(<dialog ref={dialog} className="dress-room" aria-label={title} aria-modal="true"
    onCancel={event => { event.preventDefault(); close(); }}>
    <div className="dress-layout">
      <header className="flex min-w-0 items-center gap-2">
        <button type="button" aria-label={t("common.close")} className="dress-tool" disabled={paying} onClick={close}><X size={21} /></button>
        <h2 className="min-w-0 flex-1 text-lg font-bold sm:text-2xl">{t("world.home.panel.wardrobe")}</h2>
        {onShop && closet.shopOpen && !reviewing && <button type="button" className="dress-tool" onClick={onShop}
          title={t("world.home.goShop")} aria-label={t("world.home.goShop")}><Store size={19} /></button>}
        <div className="dress-balance"><Coins amount={balance} /></div>
      </header>
      <section className="dress-stage">
        <OutfitPreview learnerId={learner} label={title} outfit={closet.outfit} avatar={closet.avatar}
          pose={success ? "celebrating" : "idle"} onPick={closet.pick} />
        {success && <div className="dress-success" role="status"><Sparkles size={18} />{t(action(success, "won"), { name: name(success) })}</div>}
      </section>
      <section className="dress-tray">
        {reviewing && selected ? (
          <div className="dress-review" aria-live="polite">
            <div className="dress-review-piece"><Picture item={selected} /></div>
            <h3 className="text-xl font-bold">{name(selected)}</h3>
            <p>{selected.price ? t("shop.confirm", { price: formatNumber(selected.price) }) : t("shop.tryOn.free")}</p>
            <p className="text-sm text-muted">{t("shop.after", { count: formatNumber(Math.max(0, balance - selected.price)) })}</p>
            {other.length > 0 && <p className="text-sm font-medium text-violet-800">{t("shop.tryOn.other", { items: other.map(name).join(", ") })}</p>}
          </div>
        ) : <>
          <div className="flex items-center gap-2">
            <div className="dress-switch">
              <button type="button" aria-pressed={mine} onClick={() => closet.browse("mine")}>
                <Shirt size={17} />{t("shop.tryOn.mine")}
              </button>
              {closet.shopOpen && <button type="button" aria-pressed={!mine} onClick={() => closet.browse("shop")}>
                <ShoppingBag size={17} />{t("shop.tabShop")}
              </button>}
            </div>
            <button type="button" className="dress-tool" title={t("shop.tryOn.undo")} aria-label={t("shop.tryOn.undo")}
              disabled={!draft.size} onClick={closet.undo}><Undo2 size={19} /></button>
            {mine && closet.canReset && <button type="button" className="dress-tool" title={t("shop.resetStarter")}
              aria-label={t("shop.resetStarter")} onClick={closet.reset}><RotateCcw size={18} /></button>}
          </div>
          <div ref={filters} className="dress-filters">
            {(["all", ...slots] as const).map(slot => {
              if (slot !== "all" && slot !== closet.category && !closet.items.some(it => it.kind === slot)) return null;
              const active = !closet.collection && closet.category === slot;
              return <button type="button" key={slot} aria-pressed={active} onClick={() => closet.browse(tab, slot)}>
                {slot === "all" && <Grid2X2 size={14} />}
                {t(slot === "all" ? "shop.tryOn.all" : "shop.kinds." + slot)}
              </button>;
            })}
            {closet.groups.map(c => <button type="button" key={c.id} aria-pressed={closet.collection === c}
              onClick={() => closet.browseGroup(c.id)}>{language === "km" ? c.names.km : c.names.en}</button>)}
          </div>
          <div className="dress-grid" key={tab + closet.category}>
            {closet.visible.map(item => {
              const on = closet.wearing(item);
              const trying = draft.get(item.kind)?.id === item.id;
              return <button type="button" key={item.id} className="dress-item" aria-pressed={trying || (on && !draft.has(item.kind))}
                data-focused={selected?.id === item.id} onClick={() => closet.select(item)}>
                <span className="dress-thumb"><Picture item={item} /></span>
                {trying && <CheckCircle2 aria-hidden size={19} className="absolute right-1 top-1 rounded-full bg-white text-violet-700" />}
                <span className="w-full truncate" title={name(item)}>{name(item)}</span>
                <span className="dress-price">{on ? <><Check size={14} />{t(action(item, "wearing"))}</> :
                  mine ? t(action(item, "wear")) : item.price ? <Coins amount={item.price} /> : t("shop.tryOn.free")}</span>
              </button>;
            })}
            {!closet.visible.length && <p className="col-span-full m-auto p-2 text-center text-sm text-muted">
              {t(mine ? "shop.tryOn.noOwned" : "shop.tryOn.noSale")}
            </p>}
          </div>
        </>}
        <footer className="dress-action" aria-live="polite">
          {closet.error && <p role="alert" className="text-sm text-rose-700">{t(`shop.refused.${closet.error}`)}</p>}
          {reviewing && selected ? <>
            {!closet.online && <p>{t("shop.refused.offline")}</p>}
            <div className="flex w-full gap-2">
              <UIButton variant="secondary" onClick={closet.cancel} disabled={paying}>{t("shop.notNow")}</UIButton>
              <UIButton className="flex-1" data-testid="shop-confirm" isLoading={paying} disabled={!closet.online || balance < selected.price}
                onClick={() => void closet.confirm()}>{t(action(selected, selected.price ? "buyWear" : "claim"))}</UIButton>
            </div>
          </> : !selected ? <p className="text-sm text-muted">{t("shop.tryOn.hint")}</p>
          : mine ? <UIButton fullWidth disabled={wearing && selected.kind === "companion"} onClick={() => closet.equip(selected, wearing)}>
            {t(action(selected, wearing ? selected.kind === "companion" ? "wearing" : "remove" : "wear"))}
          </UIButton>
          : !closet.online ? <p className="text-sm">{t("shop.refused.offline")}</p>
          : balance < selected.price ? <div className="flex items-center justify-between gap-3">
            <p className="font-bold">{t("shop.needMore", { count: formatNumber(selected.price - balance) })}</p>
            {onLearn && <UIButton onClick={onLearn}>{t("shop.learnToEarn")}</UIButton>}
          </div>
          : <UIButton fullWidth onClick={closet.review}>{t("shop.tryOn.review", { name: name(selected) })}</UIButton>}
        </footer>
      </section>
    </div>
  </dialog>, document.body);
}
