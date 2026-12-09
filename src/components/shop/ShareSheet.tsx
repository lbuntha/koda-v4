import { useEffect, useState, type ReactNode } from "react";
import { useT } from "../../lib/i18n";
import { LeaderboardAPI, type Buddy } from "../../lib/leaderboardApi";
import { DISCOUNTS, ShopShares, type Discount, type MyShare, type ShareRefusal } from "../../lib/shopShares";
import type { ShopItem } from "../../lib/shop";
import { UIAvatar, UIButton, UIModal } from "../ui";

/**
 * Share a picture the child bought with one buddy: pick the buddy, pick 25 %,
 * 50 % or a gift, send. The buddy then buys their own copy at that price.
 */
export function ShareSheet({
  learner,
  item,
  itemName,
  picture,
  onClose,
}: {
  learner: string;
  item: ShopItem | null;
  itemName: string;
  /** The picture being shared, drawn by the Shop so it looks the same as there. */
  picture?: ReactNode;
  onClose: () => void;
}) {
  const { t } = useT();
  const [buddies, setBuddies] = useState<Buddy[] | "offline" | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [discount, setDiscount] = useState<Discount>(50);
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState<ShareRefusal | null>(null);
  const [mine, setMine] = useState<MyShare[]>([]);

  useEffect(() => {
    if (!item) return;
    let live = true;
    setBuddies(null);
    setTo(null);
    setRefused(null);
    setMine([]);
    LeaderboardAPI.buddies(learner).then(
      (got) => live && setBuddies(got),
      () => live && setBuddies("offline"),
    );
    void ShopShares.load(learner).then((got) => {
      if (live && got !== "offline") setMine(got.mine.filter((m) => m.itemId === item.id));
    });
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
  const buddyName = (rel: string) => list.find((b) => b.relationshipId === rel)?.nickname ?? t("shop.share.aBuddy");
  const stop = async (id: string) => {
    if (await ShopShares.cancel(learner, id)) setMine((m) => m.filter((s) => s.id !== id));
  };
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
        {item && picture ? (
          <div key={item.id} className={`mx-auto ${item.kind === "banner" ? "w-full" : "w-32"}`} data-testid="share-picture" data-item={item.id}>
            {picture}
          </div>
        ) : null}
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
        {mine.length ? (
          <section className="space-y-2 border-t border-line pt-3">
            <h3 className="text-sm font-bold text-ink">{t("shop.share.sharedWith")}</h3>
            <ul className="space-y-2">
              {mine.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface p-2 pl-3" data-testid={`shared-${m.id}`}>
                  <span className="min-w-0 truncate text-sm font-semibold text-ink">
                    {buddyName(m.relationshipId)} · {m.discount === 100 ? t("shop.share.gift") : `${m.discount}%`}
                  </span>
                  <UIButton size="sm" variant="secondary" onClick={() => void stop(m.id)}>
                    {t("shop.share.cancel")}
                  </UIButton>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {refused ? <p className="text-center text-sm font-bold text-rose-600">{t(`shop.share.refused.${refused}`)}</p> : null}
      </div>
    </UIModal>
  );
}
