import type { ReactNode } from "react";
import { GLASS_TEXT, GLASS_TINT, type GlassTint } from "./glass";

/**
 * Nothing here yet: a soft picture, one line that says how it fills up, and
 * (as children) what the child can do now. For a clear GlassPanel (`badge`).
 */
export function GlassEmpty({ icon, tint = "violet", text, children }: { icon: ReactNode; tint?: GlassTint; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 pt-1 text-center">
      <span aria-hidden className={`grid size-20 place-items-center rounded-full [&>svg]:size-9 ${GLASS_TINT[tint]}`}>{icon}</span>
      <p className={`max-w-72 ${GLASS_TEXT}`}>{text}</p>
      {children}
    </div>
  );
}
