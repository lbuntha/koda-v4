import { useCallback, useState, useSyncExternalStore } from "react";
import { CoinLedger } from "../../lib/coinLedger";
import { formatNumber, useT } from "../../lib/i18n";
import { useSession } from "../../lib/sync";
import { UIButton, UIModal, UIRewardIcon } from "../ui";

const SEEN = "koda_picture_refund_seen__";

const wasSeen = (learner: string): boolean => {
  try {
    return localStorage.getItem(SEEN + learner) !== null;
  } catch {
    return false;
  }
};

/**
 * Tells a child, once on each device, that the coins they paid for Shop pictures are back.
 * The server gives them (`services/picture_refund.py`); the row it leaves in the coin
 * history says how many.
 */
export function PictureRefundNotice({ onOpenShop }: { onOpenShop(): void }) {
  const { t } = useT();
  const learner = useSession()?.learnerId ?? "";
  const read = useCallback(
    () => (learner ? (CoinLedger.history(learner).find((e) => e.why === "pictureRefund")?.coins ?? 0) : 0),
    [learner],
  );
  const coins = useSyncExternalStore(CoinLedger.subscribe, read, () => 0);
  const [closedFor, setClosedFor] = useState("");
  if (!coins || closedFor === learner || wasSeen(learner)) return null;

  const close = () => {
    setClosedFor(learner);
    try {
      localStorage.setItem(SEEN + learner, "1");
    } catch {
      /* Blocked storage: closed for this visit only. */
    }
  };
  const openShop = () => {
    close();
    onOpenShop();
  };
  return (
    <UIModal
      isOpen
      onClose={close}
      title={t("shop.refund.title")}
      maxWidth="max-w-sm"
      tone="plain"
      footer={
        <div className="flex w-full gap-2">
          <UIButton variant="secondary" fullWidth onClick={close}>{t("common.close")}</UIButton>
          <UIButton fullWidth onClick={openShop}>{t("shop.refund.open")}</UIButton>
        </div>
      }
    >
      <div className="space-y-2 text-center" data-testid="picture-refund">
        <p className="flex items-center justify-center gap-2 text-4xl font-black tabular-nums text-ink">
          <UIRewardIcon kind="coins" size={44} />+{formatNumber(coins)}
        </p>
        <p className="text-base text-body">{t("shop.refund.body")}</p>
      </div>
    </UIModal>
  );
}
