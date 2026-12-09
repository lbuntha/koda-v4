import { useEffect, useState } from "react";
import { useT } from "../../lib/i18n";
import { LeaderboardAPI, type Buddy } from "../../lib/leaderboardApi";
import { DISCOUNTS, ShopShares, type Discount, type ShareRefusal } from "../../lib/shopShares";
import type { ShopItem } from "../../lib/shop";
import { UIAvatar, UIButton, UIModal } from "../ui";

/**
 * Share a picture the child bought with one buddy: pick the buddy, pick 25 %,
 * 50 % or a gift, send. The buddy then buys their own copy at that price.
 */
export function ShareSheet({ learner, item, itemName, onClose }: { learner: string; item: ShopItem | null; itemName: string; onClose: () => void }) {
  const { t } = useT();
  const [buddies, setBuddies] = useState<Buddy[] | "offline" | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [discount, setDiscount] = useState<Discount>(50);
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState<ShareRefusal | null>(null);

  useEffect(() => {
    if (!item) return;
    let live = true;
    setBuddies(null);
    setTo(null);
    setRefused(null);
    LeaderboardAPI.buddies(learner).then(
      (got) => live && setBuddies(got),
      () => live && setBuddies("offline"),
    );
    return () => {
      live = false;
    };
  }, [learner, item]);

  const send = async () => {
    if (!item || !to || sending) return;
    setSending(true);
    const why = await ShopShares.send(learner, to, item.id, discount);
    setSending(false);
    if (why) setRefused(why);
    else onClose();
  };

  const list = Array.isArray(buddies) ? buddies : [];
  return (
    <UIModal
      isOpen={Boolean(item)}
      onClose={onClose}
      title={t("shop.share.title", { name: itemName })}
      maxWidth="max-w-sm"
      tone="plain"
      footer={
        list.length ? (
          <UIButton fullWidth disabled={!to || sending} onClick={() => void send()} data-testid="share-send">
            {t("shop.share.send")}
          </UIButton>
        ) : undefined
      }
    >
      <div className="space-y-4" data-testid="share-sheet">
        {buddies === null ? (
          <p className="text-center text-sm text-muted">{t("shop.share.loading")}</p>
        ) : buddies === "offline" ? (
          <p className="text-center text-sm text-muted">{t("shop.refused.offline")}</p>
        ) : list.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface-muted p-4 text-center text-sm font-semibold text-muted">{t("shop.share.noBuddies")}</p>
        ) : (
          <>
            <ul className="flex flex-wrap justify-center gap-2">
              {list.map((b) => {
                const name = b.nickname ?? t("shop.share.aBuddy");
                const on = to === b.relationshipId;
                return (
                  <li key={b.relationshipId}>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={name}
                      onClick={() => setTo(b.relationshipId)}
                      className={`flex w-20 flex-col items-center gap-1 rounded-2xl border-2 p-2 transition ${on ? "border-violet-500 bg-violet-50 dark:bg-violet-500/10" : "border-line bg-surface"}`}
                    >
                      <UIAvatar name={name} seed={b.avatarSeed ?? b.relationshipId} size="md" decorative />
                      <span className="w-full truncate text-xs font-bold text-ink">{name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("shop.share.howMuch")}>
              {DISCOUNTS.map((d) => (
                <UIButton key={d} size="sm" variant={discount === d ? "primary" : "secondary"} aria-pressed={discount === d} onClick={() => setDiscount(d)}>
                  {d === 100 ? t("shop.share.gift") : `${d}%`}
                </UIButton>
              ))}
            </div>
            <p className="text-center text-xs text-muted">{t("shop.share.note")}</p>
          </>
        )}
        {refused ? <p className="text-center text-sm font-bold text-rose-600">{t(`shop.share.refused.${refused}`)}</p> : null}
      </div>
    </UIModal>
  );
}
