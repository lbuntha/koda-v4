import type { ReactNode } from "react";

const bands = (colours: readonly string[], upright = false): ReactNode => colours.map((fill, i) => {
  const size = (upright ? 24 : 16) / colours.length;
  return <rect key={i} fill={fill} {...(upright ? { x: i * size, width: size, height: 16 } : { y: i * size, width: 24, height: size })} />;
});
const star = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.4 : r;
    return `${i ? "L" : "M"}${(x + Math.cos(a) * q).toFixed(2)} ${(y + Math.sin(a) * q).toFixed(2)}`;
  }).join("") + "Z";

/** Small flags, simple enough to read at 24 × 16. A country without one shows its name alone. */
const FLAGS: Record<string, ReactNode> = {
  KH: <><rect width="24" height="16" fill="#032ea1" /><rect y="4" width="24" height="8" fill="#e00025" /><path fill="#fff" d="M6.5 11V10H7.5V8.2H8.2L8.8 6.6L9.4 8.2H10.6V7.4L12 5L13.4 7.4V8.2H14.6L15.2 6.6L15.8 8.2H16.5V10H17.5V11Z" /></>,
  TH: <><rect width="24" height="16" fill="#a51931" /><rect y="2.67" width="24" height="10.66" fill="#f4f5f8" /><rect y="5.33" width="24" height="5.34" fill="#2d2a4a" /></>,
  VN: <><rect width="24" height="16" fill="#da251d" /><path fill="#ff0" d={star(12, 8.3, 4.8)} /></>,
  LA: <><rect width="24" height="16" fill="#ce1126" /><rect y="4" width="24" height="8" fill="#002868" /><circle cx="12" cy="8" r="3.2" fill="#fff" /></>,
  IN: <>{bands(["#ff9933", "#ffffff", "#138808"])}<circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth=".7" /><circle cx="12" cy="8" r=".5" fill="#000080" /></>,
  DE: bands(["#000000", "#dd0000", "#ffce00"]),
  FR: bands(["#0055a4", "#ffffff", "#ef4135"], true),
  JP: <><rect width="24" height="16" fill="#fff" /><circle cx="12" cy="8" r="4.6" fill="#bc002d" /></>,
  GB: <><rect width="24" height="16" fill="#012169" /><path d="M0 0L24 16M24 0L0 16" stroke="#fff" strokeWidth="3.2" /><path d="M0 0L24 16M24 0L0 16" stroke="#c8102e" strokeWidth="1.2" /><path d="M12 0V16M0 8H24" stroke="#fff" strokeWidth="5" /><path d="M12 0V16M0 8H24" stroke="#c8102e" strokeWidth="3" /></>,
  US: <>{bands(["#b22234", "#fff", "#b22234", "#fff", "#b22234", "#fff", "#b22234"])}<rect width="10.5" height="9.15" fill="#3c3b6e" />{[2, 5.2, 8.4].flatMap((x) => [2, 4.6, 7.2].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r=".65" fill="#fff" />))}</>,
};

/** A small flag picture beside a country's name (the name says it; the flag is decoration). */
export function CountryFlag({ country, className = "" }: { country: string; className?: string }) {
  const flag = FLAGS[country];
  return flag ? <svg viewBox="0 0 24 16" aria-hidden="true" className={`h-4 w-6 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10 ${className}`}>{flag}</svg> : null;
}
