import React, { useEffect, useState } from "react";
import { useT } from "../../lib/i18n";

import { ApiError, useSession } from "../../lib/sync";
import { UIButton, UIModal } from "../ui";
import { kodaPicture, kodaPictureId } from "../../lib/avatar";
import { myPictureChoices } from "../../lib/myPicture";
import { KodaAvatarChoices } from "../KodaAvatarChoices";

interface AvatarPickerModalProps {
  isOpen: boolean;
  currentSeed?: string;
  onClose: () => void;
  onSave: (seed: string) => Promise<void>;
}

/** Pick your profile picture: a 3D character. Shared by adult, student and child accounts. */
export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  isOpen,
  currentSeed,
  onClose,
  onSave,
}) => {
  const [selected, setSelected] = useState(currentSeed ?? "");
  const { t } = useT();
  const choices = myPictureChoices(useSession());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelected(currentSeed ?? "");
    setError(null);
  }, [currentSeed, isOpen]);

  const save = async () => {
    if (!selected || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(selected);
      onClose();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      title={t("avatar.title")}
      footer={(
        <>
          <UIButton variant="secondary" onClick={onClose}>{t("common.cancel")}</UIButton>
          <UIButton variant="primary" isLoading={saving} disabled={!selected} onClick={() => void save()}>
            {t("avatar.use")}
          </UIButton>
        </>
      )}
    >
      <p className="mb-4 text-sm text-body">
        {t("avatar.note")}
      </p>
      <KodaAvatarChoices
        label={t("avatar.title")}
        value={kodaPictureId(selected)}
        choices={choices}
        onChange={(avatar) => setSelected(kodaPicture(avatar))}
      />
      {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
    </UIModal>
  );
};
