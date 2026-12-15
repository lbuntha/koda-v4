import { Rabbit } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useT } from "../../../../lib/i18n";

/** Keep the selected pace while panels open or the character changes. */
export function useRunMode() {
  const { t } = useT();
  const [running, setRunning] = useState(false);
  const active = useRef(false);
  const scene = useRef<{ setRunning(on: boolean): void } | null>(null);
  const bindRun = useCallback((handle: { setRunning(on: boolean): void }) => {
    scene.current = handle;
    if (active.current) handle.setRunning(true);
  }, []);
  const runButton = (
    <button type="button" aria-pressed={running}
      onClick={() => {
        active.current = !active.current;
        scene.current?.setRunning(active.current);
        setRunning(active.current);
      }}
      className={`koda-press flex min-h-11 items-center justify-center gap-1 rounded-full px-3 text-sm font-bold motion-reduce:hidden ${running ? "bg-violet-700 text-white shadow-md" : "koda-glass text-violet-800"}`}>
      <Rabbit className="size-5" aria-hidden />{t("app.kodaAvatar.activities.run")}
    </button>
  );
  return { bindRun, runButton };
}
