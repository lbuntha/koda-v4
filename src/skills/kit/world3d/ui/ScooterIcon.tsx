/** A kick scooter, drawn in the same line as the other round buttons. */
export function ScooterIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="5" cy="19" r="2.2" />
      <circle cx="19" cy="19" r="2.2" />
      <path d="M7.2 19h6.3c1.3 0 2-.7 2.3-2l1.4-11.4c.1-.9-.4-1.6-1.4-1.6H13" />
      <path d="M17 7.5 19 16.8" />
    </svg>
  );
}
