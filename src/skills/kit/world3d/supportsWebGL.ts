/** True when this browser can draw WebGL2. False on old phones, in jsdom, and with WebGL turned off. */
export function supportsWebGL(): boolean {
  try {
    if (typeof window === "undefined" || typeof window.WebGL2RenderingContext === "undefined") return false;
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}
