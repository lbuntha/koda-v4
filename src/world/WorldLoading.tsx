import { KodaFace } from "../components/KodaFace";
import { useT } from "../lib/i18n";

/**
 * The wait before a 3D place appears: Koda on a soft sky, no words and no flat
 * picture first. `screen`: over the whole app, while the place's code arrives;
 * otherwise it fills the place's own stage, while the scene is built. Both look
 * the same, so a child sees one short wait. Used by every Koda World page.
 */
export function WorldLoading({ screen = false }: { screen?: boolean }) {
  const { t } = useT();
  return (
    <div role="status" aria-label={t("world.loading")} data-testid="world-loading"
      className={`${screen ? "fixed inset-0 z-[45] h-[100dvh]" : "h-full"} grid w-full place-items-center bg-gradient-to-b from-sky-100 to-violet-100`}>
      <div aria-hidden className="flex flex-col items-center gap-5">
        <div className="motion-safe:animate-bounce"><KodaFace size={96} /></div>
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => <span key={i} className="size-3 rounded-full bg-violet-500 motion-safe:animate-pulse" style={{ animationDelay: `${i * 200}ms` }} />)}
        </div>
      </div>
    </div>
  );
}
