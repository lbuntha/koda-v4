import { PawPrint } from "lucide-react";
import { useT } from "../../lib/i18n";
import { openKodaHome } from "./openKodaHome";
import type { SpotId } from "./spots";

/** The paw button: opens Koda's Home (closing the dialog it sits in first, when there is one). */
export function KodaHomeButton({ spot, iconOnly = false, onLeave }: { spot?: SpotId; iconOnly?: boolean; onLeave?(): void }) {
  const { t } = useT();
  const title = t("world.home.title");
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={() => {
        onLeave?.();
        openKodaHome(spot);
      }}
      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-violet-700 transition-colors hover:bg-violet-100 focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300 dark:hover:bg-violet-500/20"
    >
      <PawPrint className="size-4 shrink-0" aria-hidden="true" />
      {!iconOnly && <span className="sr-only text-xs font-semibold min-[360px]:not-sr-only">{title}</span>}
    </button>
  );
}
