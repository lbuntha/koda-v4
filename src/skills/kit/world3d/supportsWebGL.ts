let known = false;

/**
 * True when this browser can draw WebGL2. False on old phones, in jsdom, and
 * with WebGL turned off. A browser keeps only about 16 drawings alive and then
 * drops the oldest, so a yes is remembered and the one used to ask is let go.
 */
export function supportsWebGL(): boolean {
  if (known) return true;
  try {
    if (typeof window === "undefined" || typeof window.WebGL2RenderingContext === "undefined") return false;
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension?.("WEBGL_lose_context")?.loseContext();
    return (known = Boolean(context));
  } catch {
    return false;
  }
}
