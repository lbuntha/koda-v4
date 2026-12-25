import { useCallback, useState } from "react";

const keyOf = (id: string) => `koda.dock.${id}`;

/** Whether the child has folded this part of a place away (a menu, a board). Kept on this device under `id`; without one it is never folded. */
export function useFolded(id: string | undefined): [boolean, (folded: boolean) => void] {
  const [folded, setFolded] = useState(() => {
    try {
      return Boolean(id && localStorage.getItem(keyOf(id)) === "folded");
    } catch {
      return false;
    }
  });
  const change = useCallback((next: boolean) => {
    setFolded(next);
    if (!id) return;
    try {
      localStorage.setItem(keyOf(id), next ? "folded" : "open");
    } catch {
      /* Not kept: it still folds now. */
    }
  }, [id]);
  return [folded, change];
}
