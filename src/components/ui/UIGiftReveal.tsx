import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useReducedMotion } from "motion/react";
import { formatNumber, translate } from "../../lib/i18n";
import { UIButton } from "./ThemeUI";
import { UIRewardIcon } from "./UIRewardIcon";

export interface UIGiftRevealProps {
  isOpen: boolean;
  /** Coins the gift paid. */
  coins: number;
  /** The collection's name. */
  title: string;
  /** The set's pictures, already drawn small; they fan out under the coins. */
  pictures: React.ReactNode[];
  /** Pictures in the set, when more than are drawn. */
  total?: number;
  /** Pictures the child has, when the gift came before the whole set (e.g. 6 of 8). */
  done?: number;
  onDone(): void;
}

const TAPS = 3;
const HINTS = ["gift.hint0", "gift.hint1", "gift.hint2"] as const;
const SPARK_COLOURS = ["#EC4899", "#805AD5", "#0EA5E9", "#10B981", "#F9A8D4", "#D0C3F6"];

/**
 * A finished collection's surprise: a box the child taps three times. Each tap
 * shakes it harder; the third throws the lid off, light rays spin, the coins
 * count up and the set's pictures fan out. Light page, Koda violet box, pink
 * ribbon. With reduced motion it is a still card with the same words.
 */
export const UIGiftReveal: React.FC<UIGiftRevealProps> = ({ isOpen, coins, title, pictures, total, done, onDone }) => {
  /** The gift came before the whole set (the owner's percent): don't say it is complete. */
  const part = done !== undefined && total !== undefined && done < total;
  const reduce = useReducedMotion() ?? false;
  const [taps, setTaps] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [shown, setShown] = useState(0);
  const timers = useRef<number[]>([]);
  const opened = reduce || taps >= TAPS;

  useEffect(() => {
    if (!isOpen) return;
    setTaps(0);
    setShown(reduce ? coins : 0);
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
  }, [isOpen, coins, reduce]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const countUp = () => {
    const step = Math.max(1, Math.ceil(coins / 24));
    let n = 0;
    const tick = () => {
      n = Math.min(coins, n + step);
      setShown(n);
      if (n < coins) later(tick, 45);
    };
    tick();
  };

  const tap = () => {
    if (opened) return;
    const next = taps + 1;
    setTaps(next);
    setShaking(true);
    later(() => setShaking(false), 460);
    if (next >= TAPS) later(countUp, 650);
  };

  if (!isOpen || typeof document === "undefined") return null;

  const boxClass = opened ? "gift-open" : shaking ? "gift-wob" : "gift-idle";
  return createPortal(
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-canvas" role="dialog" aria-modal="true" aria-labelledby="gift-title" data-testid="gift-reveal">
      <style>{GIFT_CSS}</style>
      <div className="mx-auto flex min-h-full max-w-sm flex-col items-center gap-3 px-6 pb-8 pt-12 text-center">
        <p className="text-[13px] font-extrabold uppercase tracking-[0.14em] text-violet-600 dark:text-violet-300">{translate(part ? "gift.tagPart" : "gift.tag")}</p>
        <h1 id="gift-title" className="text-[28px] font-black leading-tight tracking-tight text-ink">
          {title}
        </h1>
        <p className="min-h-[22px] text-[15px] font-semibold text-body" aria-live="polite">
          {translate(opened ? "gift.hint3" : HINTS[Math.min(taps, 2)])}
        </p>

        <div className="relative mt-2 flex h-[360px] w-[320px] items-center justify-center">
          {opened && !reduce ? (
            <>
              <svg className="gift-rays absolute left-[-10px] top-[10px]" aria-hidden="true" width="340" height="340" viewBox="0 0 340 340">
                <g className="fill-violet-200 dark:fill-violet-500/40" opacity=".55">
                  <path d="M170 170 L160 0 L180 0Z" /><path d="M170 170 L160 340 L180 340Z" /><path d="M170 170 L0 160 L0 180Z" /><path d="M170 170 L340 160 L340 180Z" />
                  <path d="M170 170 L45 35 L60 25Z" /><path d="M170 170 L295 305 L280 315Z" /><path d="M170 170 L305 45 L295 30Z" /><path d="M170 170 L35 295 L45 310Z" />
                </g>
                <circle cx="170" cy="170" r="84" className="fill-violet-50 dark:fill-violet-950/60" />
              </svg>
              {SPARK_COLOURS.concat(SPARK_COLOURS).map((colour, i) => {
                const a = (i / 12) * Math.PI * 2;
                return (
                  <span
                    key={i}
                    aria-hidden="true"
                    className="gift-spark absolute left-[150px] top-[160px] h-3.5 w-3.5 rounded"
                    style={{ background: colour, ["--dx" as string]: `${Math.round(Math.cos(a) * 150)}px`, ["--dy" as string]: `${Math.round(Math.sin(a) * 150)}px` }}
                  />
                );
              })}
            </>
          ) : null}

          {reduce ? null : (
            <button type="button" aria-label={translate("gift.open")} onClick={tap} className={`relative h-[230px] w-[220px] cursor-pointer border-0 bg-transparent p-0 ${boxClass}`}>
              <svg width="220" height="230" viewBox="0 0 220 230" aria-hidden="true" className="overflow-visible">
                <defs>
                  <linearGradient id="gift-box" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#805AD5" /><stop offset="1" stopColor="#553C9A" /></linearGradient>
                  <linearGradient id="gift-lid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#D0C3F6" /><stop offset="1" stopColor="#6B46C1" /></linearGradient>
                  <linearGradient id="gift-ribbon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f9a8d4" /><stop offset="1" stopColor="#db2777" /></linearGradient>
                </defs>
                <g className="gift-base">
                  <rect x="22" y="96" width="176" height="128" rx="16" fill="url(#gift-box)" />
                  <rect x="96" y="96" width="28" height="128" fill="url(#gift-ribbon)" />
                  <rect x="22" y="96" width="176" height="14" fill="#322659" opacity=".25" />
                </g>
                <g className="gift-lid">
                  <rect x="10" y="64" width="200" height="40" rx="12" fill="url(#gift-lid)" />
                  <rect x="96" y="64" width="28" height="40" fill="url(#gift-ribbon)" />
                  <path d="M110 64 C 80 20, 40 40, 70 62 Z" fill="#ec4899" />
                  <path d="M110 64 C 140 20, 180 40, 150 62 Z" fill="#db2777" />
                  <circle cx="110" cy="62" r="11" fill="#f9a8d4" />
                </g>
              </svg>
            </button>
          )}

          {opened ? (
            <div className="gift-pop absolute inset-x-0 top-[70px] flex flex-col items-center gap-1.5" style={{ animationDelay: reduce ? undefined : ".45s" }}>
              <UIRewardIcon kind="coins" size={96} />
              <p className="text-[56px] font-black leading-none tabular-nums text-ink">+{formatNumber(shown)}</p>
              <p className="text-base font-bold text-body">{translate(part ? "gift.coinsNotePart" : "gift.coinsNote")}</p>
            </div>
          ) : null}
        </div>

        {opened ? (
          <>
            <div className="flex flex-wrap justify-center gap-2">
              {pictures.map((pic, i) => (
                <span key={i} className="gift-fan h-9 w-9 overflow-hidden rounded-full border-2 border-surface shadow-[0_0_0_1px_var(--koda-line,#E2E8F0)]" style={{ animationDelay: `${(0.9 + i * 0.07).toFixed(2)}s` }}>
                  {pic}
                </span>
              ))}
            </div>
            <p className="text-sm font-bold text-violet-600 dark:text-violet-300">
              {translate("gift.collected", { done: formatNumber(done ?? total ?? pictures.length), total: formatNumber(total ?? pictures.length) })}
            </p>
            <div className="flex-1" />
            <UIButton fullWidth size="lg" onClick={onDone}>
              {translate("gift.great")}
            </UIButton>
          </>
        ) : (
          <>
            <div className="flex-1" />
            <p className="text-[13px] text-muted">{translate("gift.howTo")}</p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
};

const GIFT_CSS = `
@keyframes gift-wob{0%,100%{transform:rotate(0) scale(1)}20%{transform:rotate(-9deg) scale(1.05)}45%{transform:rotate(8deg) scale(1.08)}70%{transform:rotate(-5deg) scale(1.04)}}
@keyframes gift-idle{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes gift-lid{0%{transform:translate(0,0) rotate(0)}100%{transform:translate(70px,-260px) rotate(38deg);opacity:0}}
@keyframes gift-drop{0%{transform:scale(1)}100%{transform:translateY(160px) scale(.6);opacity:0}}
@keyframes gift-rays{0%{transform:scale(.2) rotate(0);opacity:0}30%{opacity:1}100%{transform:scale(1.25) rotate(40deg);opacity:.85}}
@keyframes gift-pop{0%{transform:scale(.2);opacity:0}70%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}}
@keyframes gift-fan{0%{transform:translateY(40px) scale(.4);opacity:0}100%{transform:translateY(0) scale(1);opacity:1}}
@keyframes gift-spark{0%{transform:translate(0,0) scale(.4);opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(1);opacity:0}}
.gift-idle{animation:gift-idle 2.2s ease-in-out infinite}
.gift-wob{animation:gift-wob .45s ease-in-out}
.gift-open .gift-lid{transform-box:fill-box;animation:gift-lid .7s cubic-bezier(.3,.7,.4,1) forwards}
.gift-open .gift-base{transform-box:fill-box;transform-origin:center;animation:gift-drop .6s .35s ease-in forwards}
.gift-rays{animation:gift-rays 1.4s ease-out forwards}
.gift-pop{animation:gift-pop .55s cubic-bezier(.3,1.4,.5,1) both}
.gift-fan{animation:gift-fan .5s cubic-bezier(.3,1.3,.5,1) both}
.gift-spark{animation:gift-spark .9s ease-out forwards}
@media (prefers-reduced-motion: reduce){.gift-idle,.gift-wob,.gift-open .gift-lid,.gift-open .gift-base,.gift-rays,.gift-pop,.gift-fan,.gift-spark{animation:none}}
`;
