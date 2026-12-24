import { lazy, useState, type ComponentType } from "react";

/**
 * A page fetched when it is needed, like `lazy`, that shows at once (no wait
 * screen, not even for one frame) when its code is already here. Call
 * `preload()` when the child may go there next.
 */
export function lazyNow<P extends object>(load: () => Promise<ComponentType<P>>) {
  let here: ComponentType<P> | undefined;
  const fetch = () => load().then((page) => {
    here = page;
    return { default: page };
  });
  const Waiting = lazy(fetch) as unknown as ComponentType<P>;
  /** Pinned for as long as the page is up: it never starts again when the code lands. */
  function Page(props: P) {
    const [Shown] = useState<ComponentType<P>>(() => here ?? Waiting);
    return <Shown {...props} />;
  }
  return Object.assign(Page, { preload: () => void fetch().catch(() => {}) });
}
