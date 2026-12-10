import portrait from "../assets/models/koda-portrait.webp";

export interface KodaFaceProps {
  size?: number;
  className?: string;
}

/** The same character as the 3D avatar, rendered as a portrait for small icons. */
export function KodaFace({ size = 24, className = "" }: KodaFaceProps) {
  return (
    <img
      src={portrait}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={`pointer-events-none shrink-0 object-contain ${className}`}
    />
  );
}
