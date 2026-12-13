import { useId } from "react";
import bear from "../assets/models/full-body/koda-full-bear.webp";
import bunny from "../assets/models/full-body/koda-full-bunny.webp";
import fox from "../assets/models/full-body/koda-full-fox.webp";
import owl from "../assets/models/full-body/koda-full-owl.webp";
import penguin from "../assets/models/full-body/koda-full-penguin.webp";
import type { KodaAvatarId } from "../lib/kodaAvatarIds";
import type { Outfit } from "../lib/wardrobe";

const stills = { bear, bunny, fox, owl, penguin };

/** The idle voice rig rendered at 384px. All five models share the same clothing landmarks. */
export function KodaFullBody({ avatar, outfit }: { avatar: KodaAvatarId; outfit: Outfit }) {
  const id = useId();
  const { hat, glasses, top, pants, shoes } = outfit;
  const fill = (name: keyof Outfit) => `url(#${id}-${name})`;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <img src={stills[avatar]} alt="" draggable={false} width={384} height={384} className="absolute inset-0 size-full object-contain" />
      {(hat || glasses || top || pants || shoes) && (
        <svg viewBox="0 0 384 384" className="absolute inset-0 size-full">
          <defs>
            {Object.entries(outfit).map(([name, color]) => color && (
              <radialGradient key={name} id={id + "-" + name} cx="40%" cy="24%" r="85%">
                <stop stopColor={color} style={{stopColor: `color-mix(in srgb, ${color}, white 22%)`}} />
                <stop offset=".55" stopColor={color} />
                <stop offset="1" stopColor={color} style={{stopColor: `color-mix(in srgb, ${color}, black 32%)`}} />
              </radialGradient>
            ))}
          </defs>
          {pants && <path fill={fill("pants")} d="M142 277Q192 289 242 277L239 332H198L192 297L186 332H145Z" />}
          {[-1, 1].map(side => (
            <g key={side} transform={`translate(192 0) scale(${side} 1)`}>
              {pants && <path fill={fill("pants")} d="M5 291Q30 309 50 278L48 332Q29 338 6 332Z" />}
              {shoes && <>
                <path fill={fill("shoes")} d="M4 348Q2 328 21 328H36Q52 328 52 348C52 365 4 365 4 348Z" />
                <path d="M20 333H36M19 338H37" stroke="white" strokeLinecap="round" strokeWidth="3" />
              </>}
              {top && <path fill={fill("top")} d="M35 219Q61 193 69 225L74 265L48 270Z" />}
            </g>
          ))}
          {top && <>
            <path fill={fill("top")} d="M145 275Q141 223 157 203Q192 197 227 203Q243 223 239 275Q192 291 145 275Z" />
            <path d="M192 203V281" stroke="#fff4db" strokeWidth="3" />
            <rect x="188" y="219" width="8" height="12" rx="4" fill="#ffc04f" />
            <path d="M156 265L169 246M228 265L215 246" stroke="black" opacity=".22" strokeWidth="4" strokeLinecap="round" />
          </>}
          {glasses && <g fill="none" stroke={glasses} strokeWidth="5" strokeLinecap="round">
            <circle cx="165" cy="137" r="22" /><circle cx="219" cy="137" r="22" />
            <path d="M187 136H197M143 135L113 131M241 135L271 131" />
          </g>}
          {hat && <>
            <path fill={fill("hat")} d="M126 91C128 39 256 39 258 91Z" />
            <ellipse cx="192" cy="91" rx="66" ry="7" fill={fill("hat")} />
            <circle cx="192" cy="69" r="9" fill="#ffba3a" stroke="#fff5dd" strokeWidth="3" />
          </>}
        </svg>
      )}
    </span>
  );
}
