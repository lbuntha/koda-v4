import { KodaLoading } from "../components/ui/UISpinner";

/** Keep the same loader while the page code arrives and the scene is built. */
export function WorldLoading({ screen = false }: { screen?: boolean }) {
  return (
    <div data-testid="world-loading"
      className={`${screen ? "fixed inset-0 z-[45] h-[100dvh]" : "h-full"} grid w-full place-items-center bg-gradient-to-b from-sky-100 to-violet-100 dark:from-slate-950 dark:to-violet-950`}>
      <KodaLoading />
    </div>
  );
}
