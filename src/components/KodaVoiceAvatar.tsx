import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import portrait from "../assets/models/koda-portrait.webp";
import type { MascotState } from "../lib/kodaFace";

interface KodaVoiceAvatarProps {
  state: MascotState;
  energy?: number;
  size: number;
}

export function KodaVoiceAvatar({ state, energy, size }: KodaVoiceAvatarProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const signals = useRef({ state, energy });
  const reducedMotion = useReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    signals.current = { state, energy };
  }, [state, energy]);

  useEffect(() => {
    const target = canvas.current;
    if (reducedMotion || !target) return;

    const controller = new AbortController();
    const showPortrait = (event: Event) => {
      event.preventDefault();
      controller.abort();
      setReady(false);
    };
    target.addEventListener("webglcontextlost", showPortrait);

    void import("./kodaVoiceAvatarScene")
      .then(({ mountKodaVoiceAvatar }) =>
        mountKodaVoiceAvatar(target, signals, controller.signal, () => setReady(true)),
      )
      .catch(() => {
        if (!controller.signal.aborted) setReady(false);
      });

    return () => {
      target.removeEventListener("webglcontextlost", showPortrait);
      controller.abort();
    };
  }, [reducedMotion]);

  return (
    <span aria-hidden="true" className="relative block shrink-0" style={{ width: size, height: size }}>
      <img
        src={portrait}
        alt=""
        draggable={false}
        className="absolute inset-0 size-full object-contain"
        hidden={ready && !reducedMotion}
      />
      <canvas
        ref={canvas}
        className="pointer-events-none absolute inset-0 size-full"
        style={{ visibility: ready && !reducedMotion ? "visible" : "hidden" }}
      />
    </span>
  );
}
