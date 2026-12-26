import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";

import { ApiError, usePermissions } from "../../lib/sync";
import { FamilyPin, PIN_LENGTH, isWellFormed } from "../../lib/familyPin";
import { themeSystem } from "../../lib/themeSystem";
import { playSound } from "../../utils/audio";
import { UIButton, UIDialog, UIArtIcon } from "../ui";
import { useT } from "../../lib/i18n";

/**
 * Setting the four digits that stop a child tapping back into a parent account.
 *
 * Lives on the Children page rather than in Settings because that is where the
 * problem is: "Switch to child" is on the card above this, and the PIN is the
 * other half of that gesture. A parent who has just handed the tablet over is
 * the parent who wants this.
 *
 * It stops a child tapping through a menu, not somebody who knows the device, so
 * the line under the title claims no more than that.
 */
export const FamilyPinCard: React.FC = () => {
  const { t } = useT();
  const { can } = usePermissions();
  const mayChange = can("family:update");
  const [isSet, setIsSet] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    FamilyPin.isSet()
      .then(setIsSet)
      .catch(() => setIsSet(null));
  }, []);

  const save = async () => {
    if (!isWellFormed(pin)) return;
    if (pin !== confirm) {
      setError(t("pin.mismatch"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await FamilyPin.set(pin);
      setIsSet(true);
      setEditing(false);
      setPin("");
      setConfirm("");
      setNotice(t("pin.saved"));
      playSound("pop");
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await FamilyPin.clear();
      setIsSet(false);
      setEditing(false);
      setNotice(t("pin.removed"));
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
      setClearing(false);
    }
  };

  if (!mayChange) return null;

  const field =
    themeSystem.field("lg", "w-32 text-center font-mono !text-xl tracking-[0.4em]");

  return (
    <section aria-label={t("pin.title")} className={themeSystem.card("default", "p-4 space-y-3")}>
      <div className="flex items-center gap-3">
        <UIArtIcon id="kit-shield" className="h-8 w-8 shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-ink">{t("pin.title")}</h3>
          <p className="text-sm text-muted">{t("pin.subtitle")}</p>
        </div>
        {!editing && isSet !== null && (
          <UIButton variant={isSet ? "secondary" : "primary"} size="sm" icon={<Lock />} onClick={() => setEditing(true)}>
            {isSet ? t("pin.change") : t("pin.set")}
          </UIButton>
        )}
      </div>

      {error && <p className={themeSystem.flash("error")}>{error}</p>}
      {notice && <p className={themeSystem.flash("success")}>{notice}</p>}

      {editing && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1">
              <span className="koda-admin-label text-ink">{t("pin.new")}</span>
              <input
                className={field}
                type="password"
                inputMode="numeric"
                maxLength={PIN_LENGTH}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              />
            </label>
            <label className="space-y-1">
              <span className="koda-admin-label text-ink">{t("pin.again")}</span>
              <input
                className={field}
                type="password"
                inputMode="numeric"
                maxLength={PIN_LENGTH}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ""))}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <UIButton
              variant="primary"
              size="sm"
              isLoading={busy}
              disabled={!isWellFormed(pin) || !isWellFormed(confirm)}
              onClick={() => void save()}
            >
              {t("pin.save")}
            </UIButton>
            <UIButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setEditing(false);
                setPin("");
                setConfirm("");
                setError(null);
              }}
            >
              {t("common.cancel")}
            </UIButton>
            {isSet && (
              <UIButton variant="ghost" size="sm" onClick={() => setClearing(true)}>
                {t("pin.remove")}
              </UIButton>
            )}
          </div>
        </div>
      )}

      <UIDialog
        isOpen={clearing}
        onClose={() => setClearing(false)}
        title={t("pin.removeTitle")}
        description={t("pin.removeBody")}
        confirmText={t("pin.removeConfirm")}
        variant="danger"
        onConfirm={() => void remove()}
      />
    </section>
  );
};
