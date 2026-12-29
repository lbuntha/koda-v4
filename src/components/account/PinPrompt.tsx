import React, { useState } from "react";

import { ApiError } from "../../lib/sync";
import { isWellFormed } from "../../lib/familyPin";
import { useT } from "../../lib/i18n";
import { PinPad } from "../PinPad";
import { UIModal } from "../ui";

export interface PinPromptProps {
  isOpen: boolean;
  /** Whose account is being opened, so the ask names a person. */
  accountName?: string;
  onClose(): void;
  onSubmit(pin: string): Promise<void>;
}

/**
 * "Ask a grown-up." — the four digits between a child and their parent's account.
 *
 * Koda's own number keys, never the phone's keyboard: that keyboard used to
 * cover the boxes and the button. The fourth digit opens the account, so there
 * is no button to reach for either.
 *
 * Read by a child, so the sentence is short and the tone is a door rather than
 * an accusation. There is no "forgot it" link here: the person who set the PIN is
 * standing in the same house, and a self-serve bypass reachable from a child's
 * session would be the whole control undone.
 */
export const PinPrompt: React.FC<PinPromptProps> = ({ isOpen, accountName, onClose, onSubmit }) => {
  const { t, tNodes } = useT();
  return (
    // The title's hyphen does not break: "grown-up" is one word, and a plain
    // hyphen lets a narrow dialog split it across two lines.
    <UIModal isOpen={isOpen} onClose={onClose} title={t("pin.askGrownUp")} maxWidth="max-w-md" tone="plain">
      <div className="space-y-5 pb-2 text-center">
        <p className="break-words text-base text-body">
          {accountName ? tNodes("pin.opening", { name: <strong className="text-ink">{accountName}</strong> }) : t("pin.thisAccount")}
        </p>
        {/* Mounted with the prompt, so a wrong PIN is never left in the boxes for the next person. */}
        {isOpen && <PinEntry onSubmit={onSubmit} />}
      </div>
    </UIModal>
  );
};

/** The keys and what went wrong. The fourth digit sends it. */
export function PinEntry({ onSubmit }: { onSubmit(pin: string): Promise<void> }) {
  const { t } = useT();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enter = async (next: string) => {
    if (busy) return;
    setPin(next);
    setError(null);
    if (!isWellFormed(next)) return;
    setBusy(true);
    try {
      await onSubmit(next);
    } catch (err) {
      const problem = err as ApiError;
      setError(problem.isOffline ? t("pin.offline") : problem.code === "pin_invalid" ? t("pin.wrong") : problem.message);
      setPin("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <PinPad value={pin} onChange={(next) => void enter(next)} disabled={busy} secret wrong={Boolean(error)} />
      {/* Room is kept for it, so the keys never jump under a finger. */}
      <p role="alert" className="min-h-6 text-base font-semibold text-rose-600 dark:text-rose-300">
        {error}
      </p>
    </div>
  );
}
