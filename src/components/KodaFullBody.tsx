import { PlushIcon, plushFrame } from "./shop/PlushIcon";
import { useId } from "react";
import { perAvatar } from "../lib/avatars";
import type { KodaAvatarId } from "../lib/kodaAvatarIds";
import { WEARABLES, type Outfit } from "../lib/wardrobe";

/** Each avatar standing still, found by its file name. */
const files = import.meta.glob<string>("../assets/models/full-body/koda-full-*.webp", { eager: true, import: "default" });
const stills = perAvatar(({ id }) => files[`../assets/models/full-body/koda-full-${id}.webp`]);

/** The idle voice rig rendered at 384px. All models share the same clothing landmarks. */
export function KodaFullBody({ avatar, outfit }: { avatar: KodaAvatarId; outfit: Outfit }) {
  const id = useId();
  const { hat, hair, bag, glasses, top, pants, shoes } = outfit;
  const pet = outfit.pet ? plushFrame("pet", outfit.petStyle) : undefined;
  const fill = (name: keyof Outfit) => `url(#${id}-${name})`;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <img src={stills[avatar]} alt="" draggable={false} width={384} height={384} className="absolute inset-0 size-full object-contain" />
      {pet !== undefined && (
        <span className="absolute bottom-[4%] right-[2%] w-[30%] [&_svg]:bg-transparent">
          <PlushIcon frame={pet} />
        </span>
      )}
      {(hat || hair || bag || glasses || top || pants || shoes) && (
        <svg viewBox="0 0 384 384" className="absolute inset-0 size-full">
          <defs>
            {WEARABLES.map(name => outfit[name] && (
              <radialGradient key={name} id={id + "-" + name} cx="40%" cy="24%" r="85%">
                <stop stopColor={outfit[name]} style={{stopColor: `color-mix(in srgb, ${outfit[name]}, white 22%)`}} />
                <stop offset=".55" stopColor={outfit[name]} />
                <stop offset="1" stopColor={outfit[name]} style={{stopColor: `color-mix(in srgb, ${outfit[name]}, black 32%)`}} />
              </radialGradient>
            ))}
          </defs>
          {pants && <path fill={fill("pants")} d="M142 277Q192 289 242 277L239 332H198L192 297L186 332H145Z" />}
          {[-1, 1].map(side => (
            <g key={side} transform={`translate(192 0) scale(${side} 1)`}>
              {pants && <path fill={fill("pants")} d="M5 291Q30 309 50 278L48 332Q29 338 6 332Z" />}
              {pants && outfit.pantsStyle === "shorts" && <path d="M7 318Q29 324 49 318" fill="none" stroke="black" strokeOpacity=".25" strokeWidth="4" />}
              {pants && outfit.pantsStyle === "track" && <path d="M40 282L38 331" stroke="white" strokeWidth="5" />}
              {pants && outfit.pantsStyle === "cargo" && <rect x="24" y="294" width="28" height="23" rx="4" fill={pants} stroke="black" strokeOpacity=".25" />}
              {shoes && <>
                {outfit.shoesStyle === "boots" && <>
                  <rect x="7" y="312" width="42" height="35" rx="7" fill={fill("shoes")} />
                  <rect x="5" y="310" width="46" height="10" rx="4" fill="#fff2cd" />
                </>}
                <path fill={outfit.shoesStyle === "sandals" ? "#ffebcd" : fill("shoes")} d="M4 348Q2 328 21 328H36Q52 328 52 348C52 365 4 365 4 348Z" />
                {outfit.shoesStyle === "sandals"
                  ? <path d="M9 337H47M6 348H50M13 356H43" stroke={shoes} strokeLinecap="round" strokeWidth="6" />
                  : <path d="M20 333H36M19 338H37" stroke="white" strokeLinecap="round" strokeWidth="3" />}
              </>}
              {top && <path fill={fill("top")} d="M35 219Q61 193 69 225L74 265L48 270Z" />}
            </g>
          ))}
          {top && <>
            <path fill={fill("top")} d="M145 275Q141 223 157 203Q192 197 227 203Q243 223 239 275Q192 291 145 275Z" />
            {outfit.topStyle === "stripes" ? <path d="M146 230Q192 240 238 230M145 255Q192 266 239 255" fill="none" stroke="white" strokeWidth="10" />
              : outfit.topStyle === "hoodie" ? <>
                <path d="M181 212V234M203 212V234" stroke="white" strokeWidth="3" strokeLinecap="round" />
                <path d="M165 270L172 249H212L219 270Q192 276 165 270Z" fill="black" opacity=".2" />
              </> : <>
                <path d="M192 203V281" stroke="#fff4db" strokeWidth="3" />
                <rect x="188" y="219" width="8" height="12" rx="4" fill="#ffc04f" />
                <path d="M156 265L169 246M228 265L215 246" stroke="black" opacity=".22" strokeWidth="4" strokeLinecap="round" />
              </>}
          </>}
          {bag && (outfit.bagStyle === "satchel"
            ? <><path d="M160 203L232 262" stroke={bag} strokeWidth="7" /><rect x="222" y="248" width="38" height="34" rx="8" fill={fill("bag")} /></>
            : <path d="M160 202V252M224 202V252" stroke={bag} strokeWidth="9" strokeLinecap="round" />)}
          {hair && <g fill={fill("hair")}>
            {(outfit.hairStyle ?? "bob") === "bob" && <path d="M126 92Q106 176 128 186Q142 184 136 104ZM258 92Q278 176 256 186Q242 184 248 104Z" />}
            {outfit.hairStyle === "pigtails" && <path d="M124 122Q92 128 98 176Q112 186 124 156ZM260 122Q292 128 286 176Q272 186 260 156Z" />}
            {outfit.hairStyle === "ponytail" && <path d="M222 58Q272 30 276 86Q276 122 262 128Q256 100 242 84Z" />}
            {outfit.hairStyle === "spikes" && <path d="M130 84L124 48L152 58L160 26L192 48L224 26L232 58L260 48L254 84Z" />}
            {outfit.hairStyle === "curls" && [[126, 100], [120, 126], [258, 100], [264, 126], [146, 68], [176, 54], [208, 54], [238, 68]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="19" />)}
            <path d="M122 112Q118 52 192 50T262 112Q246 88 218 86Q186 104 150 90Q130 96 122 112Z" />
          </g>}
          {glasses && <g fill="none" stroke={glasses} strokeWidth="5" strokeLinecap="round">
            {[165, 219].map(x => outfit.glassesStyle === "square" ? <rect key={x} x={x - 22} y="118" width="44" height="38" rx="7" />
              : outfit.glassesStyle === "star" ? <path key={x} strokeLinejoin="round" transform={`translate(${x} 138) scale(1.5)`} strokeWidth="3.4" d="M0 -18L5.3 -7.3L17 -5.5L8.5 2.8L10.5 14.5L0 9L-10.5 14.5L-8.5 2.8L-17 -5.5L-5.3 -7.3Z" />
              : <circle key={x} cx={x} cy="137" r="22" />)}
            <path d="M187 136H197M143 135L113 131M241 135L271 131" />
          </g>}
          {hat && outfit.hatStyle === "crown" && <path fill={fill("hat")} stroke="white" strokeOpacity=".7" strokeWidth="2" d="M142 92L134 46L163 66L192 36L221 66L250 46L242 92Q192 102 142 92Z" />}
          {hat && outfit.hatStyle === "party" && <><path fill={fill("hat")} d="M192 14L232 88Q192 98 152 88Z" /><circle cx="192" cy="16" r="10" fill="white" />
            <circle cx="183" cy="56" r="5" fill="white" /><circle cx="203" cy="72" r="5" fill="white" /></>}
          {hat && outfit.hatStyle === "bow" && <g fill={fill("hat")}><path d="M190 62L146 38Q138 62 146 86ZM194 62L238 38Q246 62 238 86Z" /><circle cx="192" cy="62" r="12" /></g>}
          {hat && !["crown", "party", "bow"].includes(outfit.hatStyle ?? "cap") && <>
            <path fill={fill("hat")} d="M126 91C128 39 256 39 258 91Z" />
            {outfit.hatStyle === "beanie" ? <>
              <rect x="126" y="79" width="132" height="18" rx="9" fill={fill("hat")} />
              <circle cx="192" cy="49" r="13" fill="#fff5dd" />
            </> : <ellipse cx="192" cy="91" rx={outfit.hatStyle === "sunhat" ? 86 : 66} ry="7" fill={fill("hat")} />}
            <circle cx="192" cy="69" r="9" fill="#ffba3a" stroke="#fff5dd" strokeWidth="3" />
          </>}
        </svg>
      )}
    </span>
  );
}
