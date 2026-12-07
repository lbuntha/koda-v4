import type React from "react";

/**
 * A coloured ring round a child's avatar: a frame bought in the coin shop.
 * No yellow (hard to read); "rainbow" is the special one.
 */
export type UIFrameColour = "violet" | "sky" | "rose" | "emerald" | "indigo" | "rainbow";

const RING: Record<UIFrameColour, string> = {
  violet: "linear-gradient(135deg,#a78bfa,#6d28d9)",
  sky: "linear-gradient(135deg,#7dd3fc,#0369a1)",
  rose: "linear-gradient(135deg,#fda4af,#be123c)",
  emerald: "linear-gradient(135deg,#6ee7b7,#047857)",
  indigo: "linear-gradient(135deg,#a5b4fc,#3730a3)",
  rainbow: "conic-gradient(from 0deg,#f43f5e,#a855f7,#3b82f6,#10b981,#f43f5e)",
};

export function UIAvatarFrame({ colour, children, className = "" }: { colour?: string; children: React.ReactNode; className?: string }) {
  const ring = colour && colour in RING ? RING[colour as UIFrameColour] : undefined;
  if (!ring) return <>{children}</>;
  return (
    <span className={`inline-flex rounded-full p-[3px] ${className}`} style={{ background: ring }} data-frame={colour}>
      <span className="inline-flex h-full w-full rounded-full bg-surface p-[1px]">{children}</span>
    </span>
  );
}
