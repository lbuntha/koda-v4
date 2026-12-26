import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { SvgAssetId } from "../../assets/svg";
import type { Buddy } from "../../lib/leaderboardApi";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { playSound } from "../../utils/audio";
import { UIArtIcon, UIAvatar, UIButton } from "../ui";

/** A page inside Friends: a way back, its name, and one narrow column. */
export function FriendsSubPage({ title, onBack, children }: { title: string; onBack(): void; children: ReactNode }) {
  const { t } = useT();
  return (
    <section aria-label={title} className="mx-auto w-full max-w-xl animate-fadeIn space-y-4 pb-6">
      <div className="flex items-center gap-2">
        <UIButton variant="ghost" size="icon" icon={<ChevronLeft />} aria-label={t("friends.back")} onClick={onBack} />
        <h1 className="min-w-0 text-xl font-bold leading-tight text-ink">{title}</h1>
      </div>
      {children}
    </section>
  );
}

/** A big row that opens something. */
export function FriendsDoor({ art, title, note, onOpen }: { art: SvgAssetId; title: string; note: string; onOpen(): void }) {
  return (
    <button
      type="button"
      onClick={() => {
        playSound("pop");
        onOpen();
      }}
      className={`${themeSystem.card("default", "p-4")} flex w-full items-center gap-4 text-left transition hover:-translate-y-0.5 hover:border-violet-300 motion-reduce:transition-none`}
    >
      <UIArtIcon id={art} className="size-14" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold text-ink">{title}</span>
        <span className="block text-sm text-muted">{note}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
    </button>
  );
}

/** A friend's face with their name under it. */
export function FriendFace({ friend, note, onOpen }: { friend: Buddy; note?: string; onOpen?(): void }) {
  const { t } = useT();
  const name = friend.nickname ?? t("friends.aFriend");
  const face = (
    <>
      <UIAvatar name={name} seed={friend.avatarSeed ?? undefined} size="lg" decorative className={friend.status === "waiting" ? "opacity-60" : ""} />
      <span className="mt-1.5 block w-full break-words text-sm font-bold leading-tight text-ink">{name}</span>
      {note && <span className="block text-xs text-muted">{note}</span>}
    </>
  );
  const box = "flex w-full flex-col items-center rounded-2xl p-1.5 text-center";
  return onOpen ? (
    <button type="button" onClick={onOpen} className={`${box} transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400`}>{face}</button>
  ) : (
    <div className={box}>{face}</div>
  );
}
