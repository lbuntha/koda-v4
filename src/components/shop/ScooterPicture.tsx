import { PlushIcon, plushFrame } from "./PlushIcon";
/** A kick scooter in its own colour, for shop cards and lists. */
export function ScooterPicture({ tone }: { tone: string }) {
  const frame = plushFrame("ride", tone.toLowerCase());
  if (frame !== undefined) return <PlushIcon frame={frame} />;
  return (
    <svg viewBox="0 0 80 80" className="aspect-square w-full rounded-xl bg-surface-muted" aria-hidden="true" data-style="scooter">
      <ellipse cx="40" cy="70" rx="30" ry="3.5" fill="currentColor" opacity=".08" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M56 13L63 58" stroke="#aeb8c9" strokeWidth="4.5" />
        <path d="M20 56H46Q52 56 54.5 50L60 38" stroke={tone} strokeWidth="7" />
        <path d="M22 52.5H45" stroke="#2f3040" strokeWidth="2.5" />
        <path d="M46 13H62" stroke="#aeb8c9" strokeWidth="4" />
        <path d="M43 13H50" stroke="#3b3c4d" strokeWidth="6.5" />
        <path d="M58.5 30L61 45" stroke={tone} strokeWidth="6" />
      </g>
      {[16, 64].map((x) => (
        <g key={x}>
          <circle cx={x} cy="60" r="9" fill="#27272f" />
          <circle cx={x} cy="60" r="5.5" fill="#eef1f7" stroke={tone} strokeWidth="2" />
          <circle cx={x} cy="60" r="1.6" fill="#27272f" />
        </g>
      ))}
    </svg>
  );
}
