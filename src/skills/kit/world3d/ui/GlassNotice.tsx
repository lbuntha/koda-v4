import type { ReactNode } from "react";

/**
 * A quiet glass line over a 3D place: a time-of-day word ("Time to rest
 * soon"), a festival name, anything the child may read but never has to
 * answer. No buttons, never in the way of a tap. A kit part, so every place
 * shows such lines the same way (SC10).
 */
export function GlassNotice({ children, side = "right", icon, placed = true }: {
  children: ReactNode;
  /** false: sit in a container the page places (a corner stack), not at the top corner itself. */
  placed?: boolean;
  /** Which top corner, under the place's header. */
  side?: "left" | "right";
  icon?: ReactNode;
}) {
  return (
    <p role="status"
      className={`koda-thought koda-glass pointer-events-none flex items-center gap-1.5 rounded-2xl px-3 py-2 text-sm font-semibold text-slate-800 [overflow-wrap:anywhere] ${placed ? `absolute z-10 max-w-[55%] ${side === "right" ? "right-3" : "left-3"}` : ""}`}
      style={placed ? { top: "calc(4rem + env(safe-area-inset-top))" } : undefined}>
      {icon && <span aria-hidden className="grid shrink-0 place-items-center text-violet-700 [&>svg]:size-4">{icon}</span>}
      <span className="min-w-0">{children}</span>
    </p>
  );
}
