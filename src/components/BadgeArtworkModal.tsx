import { useState } from "react";
import { SvgMarkup } from "../assets/svg";
import { achievementBadgeImage } from "../lib/achievementBadgeImage";
import { useT } from "../lib/i18n";
import { saveBadgeImage, type SvgAssetRecord } from "../lib/svgAssetsApi";
import { themeSystem } from "../lib/themeSystem";
import { UIButton, UIModal } from "./ui";

const SIZE = 384;
const ACCEPT = "image/png,image/webp,image/jpeg";

async function prepareImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error();
    const scale = Math.min(SIZE / Math.max(bitmap.width, bitmap.height), 1);
    const width = bitmap.width * scale;
    const height = bitmap.height * scale;
    ctx.drawImage(bitmap, (SIZE - width) / 2, (SIZE - height) / 2, width, height);
    const image = canvas.toDataURL("image/webp", 0.84);
    if (!image.startsWith("data:image/webp;base64,")) throw new Error();
    return image;
  } finally {
    bitmap.close();
  }
}

export function BadgeArtworkModal({ asset, canEdit, onSaved, onClose }: {
  asset: SvgAssetRecord;
  canEdit: boolean;
  onSaved(asset: SvgAssetRecord): void;
  onClose(): void;
}) {
  const { t } = useT();
  const [draft, setDraft] = useState<string>();
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const image = draft ?? achievementBadgeImage(asset.id, asset);

  const prepare = async (file: File) => {
    setPreparing(true);
    setError(undefined);
    setDraft(undefined);
    try {
      setDraft(await prepareImage(file));
    } catch {
      setError(t("admin.svgAssetsPage.badgeImageInvalid"));
    } finally {
      setPreparing(false);
    }
  };

  const save = async (value: string | null) => {
    setSaving(true);
    setError(undefined);
    try {
      onSaved(await saveBadgeImage(asset.id, value));
      setDraft(undefined);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <UIModal
      isOpen
      title={asset.id}
      onClose={saving ? () => undefined : onClose}
      footer={canEdit ? (
        <div className="flex flex-wrap gap-2">
          {asset.badgeImage && (
            <UIButton variant="secondary" disabled={saving || preparing} onClick={() => void save(null)}>
              {t("admin.svgAssetsPage.removeBadgeImage")}
            </UIButton>
          )}
          <UIButton variant="primary" isLoading={saving} disabled={!draft || preparing} onClick={() => {
            if (draft) void save(draft.split(",", 2)[1]);
          }}>
            {t("admin.svgAssetsPage.saveBadgeImage")}
          </UIButton>
        </div>
      ) : undefined}
    >
      <div className="space-y-4">
        <div className="grid min-h-40 place-items-center rounded-2xl border border-line bg-checkerboard p-3">
          {image ? <img src={image} alt={asset.id} width={144} height={144} /> : <SvgMarkup markup={asset.markup} size={144} title={asset.id} />}
        </div>
        {canEdit && (
          <label className="block space-y-1.5">
            <span className="koda-admin-label block text-ink">{t("admin.svgAssetsPage.replaceBadgeImage")}</span>
            <input type="file" accept={ACCEPT} disabled={saving || preparing} className={themeSystem.field("sm", "w-full")} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void prepare(file);
            }} />
            <span className="block text-xs text-muted">{t("admin.svgAssetsPage.badgeImageFormat")}</span>
          </label>
        )}
        {error && <p role="alert" className={themeSystem.flash("error")}>{error}</p>}
      </div>
    </UIModal>
  );
}
