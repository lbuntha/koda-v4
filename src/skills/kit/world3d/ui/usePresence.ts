import { useEffect, useState } from "react";

/**
 * Keep a pop-up on screen while it animates out. `shown` is what the page
 * wants; `mounted` stays true until the closing animation has played, and
 * `leaving` is true during it (add `koda-pop-out`).
 */
export function usePresence<T>(value: T | null | false | undefined, ms = 200): { mounted: T | null; leaving: boolean } {
  const [mounted, setMounted] = useState<T | null>(value || null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (value) {
      setMounted(value);
      setLeaving(false);
      return;
    }
    if (!mounted) return;
    setLeaving(true);
    const timer = setTimeout(() => {
      setMounted(null);
      setLeaving(false);
    }, ms);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, ms]);
  return { mounted: value || mounted, leaving: !value && leaving };
}
