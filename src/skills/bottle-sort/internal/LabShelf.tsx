import React from "react";
// Inside the bundle on purpose: a webp is not kept for offline play on its own.
import lab from "../lab.webp?inline";

/** The lab behind the bottles: its wall and window only — the shelves are drawn. */
export const labWall: React.CSSProperties = {
  backgroundImage: `linear-gradient(to bottom, #ffffff40, #ffffff14 55%, #0f172a1f), url("${lab}")`,
  backgroundSize: "100% 100%, auto 172%",
  backgroundPosition: "center, center top",
  backgroundColor: "#7fb0b0",
};

/** The piece of wooden shelf under one bottle, with the bottle's number on it. */
export const LabShelf: React.FC<{ n: number; small?: boolean }> = ({ n, small = false }) => (
  <div aria-hidden="true"
    className={`-mx-1.5 flex items-center justify-center self-stretch border-t-2 border-[#e9b98a] bg-gradient-to-b from-[#c98350] to-[#94552c] shadow-[0_8px_10px_-4px_rgb(15_23_42/0.45)] ${small ? "h-3.5" : "h-5"}`}>
    <span className={`rounded bg-white/90 text-center font-bold tabular-nums text-slate-800 ${small ? "min-w-3.5 px-0.5 text-[9px] leading-[11px]" : "min-w-5 px-1 text-xs leading-4"}`}>{n}</span>
  </div>
);
