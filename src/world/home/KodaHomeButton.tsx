import { House } from "lucide-react";
import { useT } from "../../lib/i18n";
import { openKodaHome } from "./openKodaHome";
import type { SpotId } from "./spots";

/**
 * The "Koda's room" button: opens Koda's room (closing the dialog it sits in
 * first, when there is one). Given `onOpen`, that opens it instead: Home turns
 * into the room when the room view is on.
 */
export function KodaHomeButton({ spot, iconOnly = false, onLeave, onOpen }: { spot?: SpotId; iconOnly?: boolean; onLeave?(): void; onOpen?(): void }) {
  const { t } = useT();
  const title = t("world.home.kodaRoom");
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={() => {
        onLeave?.();
        if (onOpen) onOpen();
        else openKodaHome(spot);
      }}
      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-violet-700 transition-colors hover:bg-violet-100 focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300 dark:hover:bg-violet-500/20"
    >
      <House className="size-4 shrink-0" aria-hidden="true" />
      {!iconOnly && <span className="sr-only text-xs font-semibold min-[360px]:not-sr-only">{title}</span>}
    </button>
  );
}
