import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Play, Square, UserRound } from "lucide-react";
import { SHOP_TUNES, calmPlayer } from "../../../lib/calmSounds";
import { formatNumber, useT } from "../../../lib/i18n";
import { ShopAPI, listed, useShop } from "../../../lib/shop";
import { STAND_COLOURS, STORE_DEFAULTS, STORE_FLOORS, STORE_LOOKS, STORE_MUSIC, type StoreDesign, type StoreMusic, type StoreStand } from "../../../lib/storeDesign";
import { World3D } from "../../../skills/kit/world3d/World3D";
import { LOOKS } from "../../../world/shop/departments";
import { buildShopRoom, type ShopRoomHandle, type Stock } from "../../../world/shop/shopRoom";
import { hasStand } from "../../shop/useDressUp";
import { ScooterPicture } from "../../shop/ScooterPicture";
import { WearableIcon } from "../../shop/WearableIcon";
import { UIButton, UIToggle } from "../../ui";

const card = "space-y-3 rounded-2xl border border-line bg-surface p-4";
const choice = "flex min-h-11 items-center gap-2 rounded-xl border-2 border-line px-3 text-sm font-bold text-ink hover:bg-surface-muted aria-pressed:border-violet-500 aria-pressed:bg-violet-50 dark:aria-pressed:bg-violet-950";

/**
 * Shop Studio → 3D mall: the owner sets out the mall and sees it in 3D before
 * publishing. Only how it looks and sounds, and where each stand is; the things
 * on the stands come from the catalogue.
 */
export function StoreStudio() {
  const { t } = useT();
  const w = (key: string, vars?: Record<string, string>) => t(`admin.shop.store.${key}`, vars);
  const shop = useShop();
  const saved = shop.store ?? STORE_DEFAULTS;
  const [draft, setDraft] = useState<StoreDesign>();
  const design = draft ?? saved;
  const [state, setState] = useState<"" | "saving" | "published" | "error">("");
  const change = (next: Partial<StoreDesign>) => {
    setDraft({ ...design, ...next });
    setState("");
  };
  const stand = (id: string, next: Partial<StoreStand>) => change({ stands: design.stands.map((s) => (s.id === id ? { ...s, ...next } : s)) });
  const move = (from: number, to: number) => {
    const stands = [...design.stands];
    stands.splice(to, 0, ...stands.splice(from, 1));
    change({ stands });
  };
  const open = design.stands.some((s) => !s.hidden);

  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || design.music === "off") return;
    calmPlayer.setVolume(0.35);
    calmPlayer.play(design.music);
    return () => calmPlayer.stop();
  }, [playing, design.music]);

  async function publish() {
    setState("saving");
    try {
      await ShopAPI.saveWardrobe(shop.items, shop.wardrobeCoins, { store: design });
      setDraft(undefined);
      setState("published");
    } catch {
      setState("error");
    }
  }

  /* The mall itself, filled with what is for sale now. */
  const room = useRef<ShopRoomHandle | null>(null);
  const key = JSON.stringify([design.look, design.stands]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const build = useMemo(() => buildShopRoom(design), [key]);
  const stock = useMemo<Stock[]>(
    () => shop.items.filter(hasStand).filter((it) => listed(it, shop.wardrobeCollections))
      .map((it) => ({ id: it.id, kind: it.kind, value: it.value, style: it.style, tag: it.price ? formatNumber(it.price) : t("shop.tryOn.free"), owned: false })),
    [shop.items, shop.wardrobeCollections, t],
  );
  useEffect(() => room.current?.setStock(stock), [stock]);

  return (
    <div className="space-y-4" data-testid="store-studio">
      <p className="text-sm text-muted">{w("help")}</p>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <fieldset disabled={state === "saving"} className="min-w-0 space-y-4">
          <section className={card}>
            <h3 className="koda-admin-section-title">{w("look")}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STORE_LOOKS.map((id) => (
                <button key={id} type="button" aria-pressed={design.look === id} className={choice} onClick={() => change({ look: id })}>
                  <span aria-hidden className="size-6 shrink-0 rounded-full border border-line" style={{ background: `linear-gradient(135deg, ${LOOKS[id].floor[1]} 50%, ${LOOKS[id].trim} 50%)` }} />
                  {w(`looks.${id}`)}
                </button>
              ))}
            </div>
            <h3 className="koda-admin-section-title">{w("music")}</h3>
            <div className="flex flex-wrap gap-2">
              {STORE_MUSIC.map((id: StoreMusic) => (
                <button key={id} type="button" aria-pressed={design.music === id} className={choice} onClick={() => change({ music: id })}>{w(`tunes.${id}`)}</button>
              ))}
              {design.music in SHOP_TUNES && (
                <UIButton variant="secondary" icon={playing ? <Square aria-hidden /> : <Play aria-hidden />} onClick={() => setPlaying(!playing)}>{w(playing ? "stop" : "listen")}</UIButton>
              )}
            </div>
          </section>
          <section className={card}>
            <h3 className="koda-admin-section-title">{w("stands")}</h3>
            <ul className="space-y-2">
              {design.stands.map((s, i) => {
                const name = t(`shop.kinds.${s.id}`);
                return (
                  <li key={s.id} data-testid={`store-stand-${s.id}`} className={`space-y-2 rounded-2xl border border-line p-3 ${s.hidden ? "opacity-60" : ""}`}>
                    <div className="flex items-center gap-2">
                      <span aria-hidden className="grid size-10 shrink-0 place-items-center" style={{ color: s.colour }}>
                        {s.id === "companion" ? <UserRound className="size-7" /> : s.id === "ride" ? <ScooterPicture tone={s.colour} /> : <WearableIcon kind={s.id} color={s.colour} />}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-bold text-ink">{name}</span>
                      <UIButton size="icon" variant="ghost" icon={<ArrowUp aria-hidden />} aria-label={w("up", { name })} disabled={i === 0} onClick={() => move(i, i - 1)} />
                      <UIButton size="icon" variant="ghost" icon={<ArrowDown aria-hidden />} aria-label={w("down", { name })} disabled={i === design.stands.length - 1} onClick={() => move(i, i + 1)} />
                      <UIToggle checked={!s.hidden} onChange={() => stand(s.id, { hidden: s.hidden ? undefined : true })} label={w("show", { name })} tone="emerald" />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <div role="group" aria-label={w("floor")} className="flex gap-1.5">
                        {STORE_FLOORS.map((f) => (
                          <button key={f} type="button" aria-pressed={s.floor === f} className={choice} onClick={() => stand(s.id, { floor: f })}>{t(`shop.room.floors.${f}`)}</button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {STAND_COLOURS.map((c, n) => (
                          <button key={c} type="button" aria-pressed={s.colour === c} aria-label={w("colour", { n: formatNumber(n + 1) })} onClick={() => stand(s.id, { colour: c })}
                            className="grid size-9 place-items-center rounded-full border-2 border-transparent aria-pressed:border-violet-500"><span className="size-6 rounded-full" style={{ background: c }} /></button>
                        ))}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {!open && <p role="alert" className="text-sm font-bold text-rose-700">{w("one")}</p>}
          </section>
        </fieldset>
        <section className={`${card} self-start lg:sticky lg:top-4`}>
          <h3 className="koda-admin-section-title">{w("preview")}</h3>
          <div className="h-[30rem] overflow-hidden rounded-2xl bg-violet-50">
            <World3D key={key} build={build} label={w("preview")} fallback={<div className="h-full" />}
              onPick={(id) => {
                if (id.startsWith("dept:")) room.current?.visit(design.stands.find((s) => `dept:${s.id}` === id)?.id ?? null);
                if (id === "escalator") room.current?.goFloor((room.current.floorHeight?.() ?? 0) > 0 ? 0 : 1);
              }}
              onReady={(handle) => {
                room.current = handle;
                handle.setStock(stock);
              }} />
          </div>
          <div className="flex gap-2">
            {STORE_FLOORS.map((f) => <UIButton key={f} size="sm" variant="secondary" fullWidth onClick={() => room.current?.goFloor(f)}>{t(`shop.room.floors.${f}`)}</UIButton>)}
          </div>
          <p className="text-xs text-muted">{w("previewHelp")}</p>
        </section>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <UIButton isLoading={state === "saving"} disabled={!draft || !open} onClick={() => void publish()}>{w("publish")}</UIButton>
        {draft && <UIButton variant="ghost" disabled={state === "saving"} onClick={() => { setDraft(undefined); setState(""); }}>{w("undo")}</UIButton>}
        {(state === "published" || state === "error") && <p role={state === "error" ? "alert" : "status"} className="text-sm font-bold text-ink">{w(state)}</p>}
      </div>
    </div>
  );
}
