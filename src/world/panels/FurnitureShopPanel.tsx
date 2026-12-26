import type { BonusGame } from "../../lib/roomRewards";
import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { UIRewardIcon } from "../../components/ui/UIRewardIcon";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GLASS_NOTE, glassTile } from "../../skills/kit/world3d/ui/glass";

export interface ShopPiece {
  id: string;
  itemId?: string;
  bonus?: BonusGame;
  canSave?: boolean;
  /** The set it belongs to (a tab). */
  set: string;
  label: string;
  picture(size: number): ReactNode;
  price: number;
  owned: boolean;
}

/**
 * The furniture Shop inside a room, made for small hands: a tab per set, big
 * picture tiles with their price, then one piece large with "Try it in my
 * room" and Buy. The place gives the pieces and what Try, Buy and Put it in
 * my room do (a room, a shop in the city), so any place can sell things.
 */
export function FurnitureShopPanel({ pieces, sets, startItem, goalId, onGoal, startSet, onSet, balance, onTry, onBuy, onPlace }: {
  pieces: readonly ShopPiece[];
  startItem?: string;
  goalId?: string;
  onGoal?(id: string | null): boolean;
  sets: readonly { id: string; label: string }[];
  /** The tab to open on (the set the child was looking at last). */
  startSet?: string;
  onSet?(set: string): void;
  balance: number;
  /** See it in the room before buying, where the place can show it. */
  onTry?(id: string): void;
  /** Buy it: null when bought, else what to tell the child. */
  onBuy(id: string): Promise<string | null>;
  onPlace(id: string): void;
}) {
  const { t, language } = useT();
  const [set, setSetState] = useState(startSet && sets.some((s) => s.id === startSet) ? startSet : sets[0]?.id ?? "");
  const setSet = (id: string) => {
    setSetState(id);
    onSet?.(id);
  };
  const [chosen, setChosen] = useState<string | null>(() => pieces.find(p => startItem && p.itemId === startItem)?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const coins = (n: number) => (
    <span className="inline-flex items-center gap-1 font-black tabular-nums">
      <UIRewardIcon kind="coins" />
      {formatNumber(n, language)}
    </span>
  );

  const piece = pieces.find((p) => p.id === chosen);
  if (piece) {
    const { itemId } = piece;
    const saving = Boolean(goalId && goalId === itemId);
    const short = !piece.owned && balance < piece.price;
    return (
      <div className="space-y-3 text-center">
        <div className={`${glassTile()} mx-auto grid h-40 w-40 place-items-center`}>{piece.picture(128)}</div>
        <p className="text-lg font-black text-ink">{piece.label}</p>
        {piece.bonus && <p className="text-sm font-bold text-violet-800">
          {t(piece.owned ? "roomGoal.play" : "roomGoal.unlock", { game: t(`world.dance.style.${piece.bonus}`) })}
        </p>}
        {piece.owned ? (
          <p className="flex items-center justify-center gap-1 text-sm font-bold text-emerald-700"><Check className="size-4" aria-hidden />{t("world.home.shop.yours")}</p>
        ) : (
          <p className="text-base text-slate-800">{coins(piece.price)}</p>
        )}
        {note ? <p className={`${GLASS_NOTE} text-rose-700`} role="alert">{note}</p> : null}
        {short ? <p className="text-sm font-semibold text-slate-700">{t("shop.needMore", { count: formatNumber(piece.price - balance, language) })}</p> : null}
        <div className="grid gap-2">
          {piece.owned ? (
            <GlassButton primary big wide onClick={() => onPlace(piece.id)}>{t("world.home.shop.place")}</GlassButton>
          ) : (
            <>
              {piece.canSave && onGoal && itemId && (
                <GlassButton wide disabled={busy} onClick={() => {
                  setNote(onGoal(saving ? null : itemId) ? null : t("roomGoal.failed"));
                }}>
                  {t(saving ? "roomGoal.clear" : goalId ? "roomGoal.replace" : "roomGoal.save")}
                </GlassButton>
              )}
              {onTry && <GlassButton big wide onClick={() => onTry(piece.id)}>{t("world.home.shop.try")}</GlassButton>}
              <GlassButton primary big wide disabled={short || busy} onClick={async () => {
                setBusy(true);
                setNote(null);
                const why = await onBuy(piece.id);
                setBusy(false);
                if (why) setNote(why);
              }}>{t("world.home.shop.buy", { price: formatNumber(piece.price, language) })}</GlassButton>
            </>
          )}
          <GlassButton wide onClick={() => { setChosen(null); setNote(null); }}>{t("world.home.shop.back")}</GlassButton>
        </div>
      </div>
    );
  }

  const shown = pieces.filter((p) => p.set === set);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5" role="tablist">
          {sets.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === set} onClick={() => setSet(s.id)}
              className={`min-h-10 rounded-full px-3.5 text-sm font-bold koda-press ${s.id === set ? "bg-violet-700 text-white shadow-md" : "koda-glass-chip text-slate-800"}`}>
              {s.label}
            </button>
          ))}
        </div>
        <span className="shrink-0 text-sm text-slate-800" aria-label={t("world.home.shop.balance", { count: formatNumber(balance, language) })}>{coins(balance)}</span>
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {shown.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => setChosen(p.id)} className={`${glassTile()} flex w-full flex-col items-center gap-0.5 px-1 pb-1.5 pt-2`}>
              <span className="grid h-16 w-16 place-items-center" aria-hidden="true">{p.picture(64)}</span>
              <span className="line-clamp-2 w-full text-center text-xs font-bold leading-tight text-slate-900">{p.label}</span>
              {goalId && goalId === p.itemId && <span className="text-xs font-bold text-violet-800">{t("roomGoal.goal")}</span>}
              {p.bonus && <span className="text-xs font-semibold text-violet-800">{t(`world.dance.style.${p.bonus}`)}</span>}
              <span className="text-xs text-slate-700">
                {p.owned ? <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700"><Check className="size-3.5" aria-hidden />{t("world.home.shop.yours")}</span> : coins(p.price)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
