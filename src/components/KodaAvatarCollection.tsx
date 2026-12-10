import { useEffect, useId, useRef, useState } from "react";
import { PawPrint, X } from "lucide-react";

import { useT } from "../lib/i18n";
import type { KodaAvatarId } from "../lib/kodaAvatarIds";
import type { MascotState } from "../lib/kodaFace";
import { currentLearnerId } from "../lib/learnerProgress";
import { chooseKodaAvatar } from "../lib/useKodaAvatar";
import { playSound } from "../utils/audio";
import { KodaAvatarActivities } from "./KodaAvatarActivities";
import { KodaAvatarChoices, KODA_AVATAR_TINTS } from "./KodaAvatarChoices";
import { KodaVoiceAvatar } from "./KodaVoiceAvatar";
import { UIButton } from "./ui";

const POSES = [
  ["idle", "waiting"],
  ["listening", "listening"],
  ["thinking", "thinking"],
  ["speaking", "speaking"],
  ["celebrating", "celebrating"],
] as const satisfies ReadonlyArray<readonly [MascotState, string]>;

export function KodaAvatarCollectionButton({ avatar, iconOnly = false }: {
  avatar: KodaAvatarId;
  iconOnly?: boolean;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const title = t("app.kodaAvatar.collection");

  return (
    <>
      <button
        type="button"
        title={title}
        aria-label={title}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-violet-700 transition-colors hover:bg-violet-100 focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300 dark:hover:bg-violet-500/20"
      >
        <PawPrint className="size-4 shrink-0" aria-hidden="true" />
        {!iconOnly && (
          <span className="sr-only text-xs font-semibold min-[360px]:not-sr-only">{t("app.kodaAvatar.characters")}</span>
        )}
      </button>
      {open && <KodaAvatarCollection key={currentLearnerId()} avatar={avatar} onClose={() => setOpen(false)} />}
    </>
  );
}

function KodaAvatarCollection({ avatar, onClose }: { avatar: KodaAvatarId; onClose: () => void }) {
  const { t } = useT();
  const [preview, setPreview] = useState(avatar);
  const [pose, setPose] = useState<MascotState>("idle");
  const [showActivities, setShowActivities] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const dismiss = () => {
    dialog.current?.close();
    onClose();
  };

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto overscroll-contain rounded-3xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-slate-950/55"
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="space-y-3 p-3 sm:p-5">
        <header className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="koda-admin-section-title">{t("app.kodaAvatar.collection")}</h2>
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={dismiss}
            className="grid size-9 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>
        <div className={`grid justify-items-center rounded-2xl p-2 ${KODA_AVATAR_TINTS[preview]}`}>
          <KodaVoiceAvatar avatar={preview} state={pose} size={152} />
          <span className="pb-1 text-sm font-semibold">{t(`childSettings.assistantAvatar.${preview}`)}</span>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1">
          {[false, true].map((activities) => (
            <button
              key={String(activities)}
              type="button"
              aria-pressed={showActivities === activities}
              onClick={() => {
                if (showActivities === activities) return;
                setShowActivities(activities);
                setPose("idle");
              }}
              className={`min-h-9 rounded-lg px-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-violet-500 ${showActivities === activities ? "bg-surface text-violet-700 shadow-sm dark:text-violet-300" : "text-muted hover:text-ink"}`}
            >
              {t(activities ? "app.kodaAvatar.activities.title" : "app.kodaAvatar.characters")}
            </button>
          ))}
        </div>
        {showActivities ? (
          <KodaAvatarActivities onPose={setPose} />
        ) : (
          <>
            <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label={t("app.kodaAvatar.previewActions")}>
              {POSES.map(([state, label]) => (
                <button
                  key={state}
                  type="button"
                  aria-pressed={pose === state}
                  onClick={() => setPose(state)}
                  className={`rounded-full px-2.5 py-1.5 text-xs font-medium focus-visible:ring-2 focus-visible:ring-violet-500 ${pose === state ? "bg-violet-600 text-white" : "bg-surface-muted text-muted hover:text-ink"}`}
                >
                  {t(`admin.characterPreview.${label}`)}
                </button>
              ))}
            </div>
            <KodaAvatarChoices value={preview} onChange={setPreview} />
          </>
        )}
        <UIButton
          variant="primary"
          className="w-full"
          onClick={() => {
            if (preview !== avatar) chooseKodaAvatar(preview);
            playSound("pop");
            dismiss();
          }}
        >
          {t("app.kodaAvatar.useCharacter")}
        </UIButton>
      </div>
    </dialog>
  );
}
