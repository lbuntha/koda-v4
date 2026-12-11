import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronRight, Lock, Maximize2, Minimize2, Volume2, X } from "lucide-react";
import { useT } from "../../../../lib/i18n";
import { currentLearnerId } from "../../../../lib/learnerProgress";
import { useInstalledSkills } from "../../../../lib/skillStore";
import { useKodaAvatar } from "../../../../lib/useKodaAvatar";
import { KODA_PORTRAITS } from "../../../../assets/models/kodaAvatars";
import { playSound } from "../../../../utils/audio";
import { numberWord } from "../guide/countGuide";
import { answerChoices, buildMaze, directions, stepIn, stops, things, type Direction } from "./adventure";
import type { mountWorldScene } from "./worldScene";
import "./adventure.css";

const movement = { up: ArrowUp, left: ArrowLeft, down: ArrowDown, right: ArrowRight };
const keys: Record<string, Direction> = { ArrowUp: "up", ArrowLeft: "left", ArrowDown: "down", ArrowRight: "right" };
function readProgress(key: string) {
  try {
    const saved = Number(localStorage.getItem(key));
    return Number.isInteger(saved) ? Math.max(0, Math.min(stops.length, saved)) : 0;
  } catch {
    return 0;
  }
}

function MazeLevel({
  index, done, preview, fullscreen, onToggleFullscreen, onChoose, onClear, onExit,
}: {
  index: number;
  done: number;
  preview: boolean;
  fullscreen: boolean;
  onToggleFullscreen?: () => void;
  onChoose(level: number): void;
  onClear(): void;
  onExit(): void;
}) {
  const { t, language } = useT();
  const translate = (key: string, vars?: Record<string, string | number>) => t(`skills.counting.adventure.${key}`, vars);
  const stop = stops[index];
  const thing = things[stop.thing];
  const name = translate(`things.${stop.thing}`);
  const instruction = translate("instruction", { things: name });
  const question = translate("question", { things: name });
  const settings = useInstalledSkills().find(({ id }) => id === "counting");
  const voiceEnabled = settings?.features.find(({ id }) => id === "audio_speech")?.isEnabled ?? true;
  const speechRate = settings?.settings?.speechRate;
  const speaking = useRef(false);
  const avatar = useKodaAvatar();
  const [maze] = useState(() => buildMaze(stop));
  const [answers] = useState(() => answerChoices(maze.findables.length));
  const [position, setPosition] = useState(maze.start);
  const positionRef = useRef(maze.start);
  const found = useRef(new Map<number, number>());
  const [count, setCount] = useState(0);
  const [notice, setNotice] = useState<"explore" | "retry" | "blocked">();
  const [won, setWon] = useState(false);
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof mountWorldScene> | undefined>(undefined);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const noticeText = notice && translate(notice);

  const say = useCallback((text: string, interrupt = false) => {
    if (!voiceEnabled || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    try {
      const khmerVoice = language === "km"
        ? window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith("km"))
        : undefined;
      if (language === "km" && !khmerVoice) return;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = khmerVoice?.lang ?? language;
      if (khmerVoice) utterance.voice = khmerVoice;
      utterance.rate = typeof speechRate === "number" ? Math.max(0.6, Math.min(1.6, speechRate)) : 1;
      if (interrupt) window.speechSynthesis.cancel();
      speaking.current = true;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Browser speech can be unavailable while the question remains playable.
    }
  }, [language, speechRate, voiceEnabled]);

  const intro = `${question} ${instruction}`;
  useEffect(() => {
    say(intro, true);
    return () => {
      if (speaking.current) window.speechSynthesis.cancel();
      speaking.current = false;
    };
  }, [intro, say]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !window.WebGL2RenderingContext || !window.ResizeObserver) return;
    const controller = new AbortController();
    const fallback = () => {
      controller.abort();
      scene.current = undefined;
      setReady(false);
    };
    element.addEventListener("webglcontextlost", fallback);
    void import("./worldScene").then(({ mountWorldScene: mount }) => {
      if (controller.signal.aborted) return;
      const view = mount(element, stop, maze, avatar, controller.signal);
      scene.current = view;
      view.setPosition(positionRef.current, found.current);
      setReady(true);
    }).catch(fallback);
    return () => {
      element.removeEventListener("webglcontextlost", fallback);
      controller.abort();
      scene.current = undefined;
    };
  }, [avatar, maze, stop]);

  const move = (direction: Direction) => {
    if (won) return;
    const current = positionRef.current;
    const next = stepIn(maze, current, direction);
    if (current === next) {
      scene.current?.bump(direction);
      setNotice("blocked");
      return;
    }
    positionRef.current = next;
    setPosition(next);
    setNotice(undefined);
    const discovery = maze.findables.find(({ x, z, id }) => x === next.x && z === next.z && !found.current.has(id));
    if (discovery) {
      const nextCount = found.current.size + 1;
      found.current.set(discovery.id, nextCount);
      setCount(nextCount);
      playSound("pop");
      say(numberWord(nextCount, language));
    }
    scene.current?.setPosition(next, found.current, discovery?.id);
  };
  const moveRef = useRef(move);
  moveRef.current = move;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!Object.hasOwn(keys, event.key) || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      moveRef.current(keys[event.key]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const swipeEnd = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (Math.max(Math.abs(x), Math.abs(y)) < 22) {
      const direction = scene.current?.hitDirection(event.clientX, event.clientY, positionRef.current);
      if (direction) move(direction);
      return;
    }
    move(Math.abs(x) > Math.abs(y) ? x < 0 ? "left" : "right" : y < 0 ? "up" : "down");
  };

  const answer = (value: number) => {
    if (found.current.size < maze.findables.length) {
      setNotice("explore");
    } else if (value !== maze.findables.length) {
      setNotice("retry");
      playSound("error");
    } else {
      setNotice(undefined);
      setWon(true);
      playSound("success");
      onClear();
    }
  };

  return (
    <div className="counting-adventure">
      <header className="counting-adventure__header">
        <button type="button" className="counting-adventure__icon" onClick={onExit} aria-label={translate("exit")}><X size={22} /></button>
        <div>
          <p>{translate("title")}</p>
          <h1>{translate(`stops.${stop.id}`)}</h1>
        </div>
        <span className="counting-adventure__level">{index + 1} / {stops.length}</span>
        {onToggleFullscreen && (
          <button
            type="button"
            className="counting-adventure__icon"
            onClick={onToggleFullscreen}
            aria-label={t(fullscreen ? "round.exitFullscreen" : "round.fullscreen")}
          >
            {fullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
          </button>
        )}
      </header>

      <nav className="counting-adventure__path" aria-label={translate("levels")}>
        {stops.map((entry, level) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => onChoose(level)}
            disabled={!preview && level > done}
            aria-current={index === level ? "step" : undefined}
            aria-label={translate(`stops.${entry.id}`)}
          >
            {level + 1}{level < done ? <Check size={13} aria-hidden="true" /> : !preview && level > done ? <Lock size={11} aria-hidden="true" /> : null}
          </button>
        ))}
      </nav>

      <section className="counting-adventure__board" data-renderer={ready ? "3d" : "fallback"}>
        <div
          className="counting-adventure__world"
          onPointerDown={(event) => {
            swipe.current = { x: event.clientX, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={swipeEnd}
          onPointerCancel={() => { swipe.current = null; }}
        >
          <canvas ref={canvas} aria-hidden="true" style={{ visibility: ready ? "visible" : "hidden" }} />
          {!ready && (
            <div className="counting-adventure__fallback" aria-hidden="true" style={{ "--maze-size": maze.grid.length, "--maze-wall": stop.theme } as CSSProperties}>
              {maze.grid.flatMap((row, z) => row.map((open, x) => {
                const atAvatar = x === position.x && z === position.z;
                const canSee = Math.abs(x - position.x) + Math.abs(z - position.z) <= 4;
                const item = canSee && maze.findables.find((entry) => entry.x === x && entry.z === z);
                const number = item && found.current.get(item.id);
                return (
                  <div key={`${x},${z}`} data-wall={!open}>
                    {atAvatar ? <img src={KODA_PORTRAITS[avatar]} alt="" /> : item && !number ? thing.symbol : null}
                    {number && <span className="counting-adventure__fallback-number">{number}</span>}
                  </div>
                );
              }))}
            </div>
          )}
        </div>

        <div className="counting-adventure__hud">
          <div className="counting-adventure__question">
            <span className="counting-adventure__target" aria-hidden="true">{thing.symbol}</span>
            <div>
              <h2>{question}</h2>
              <p>{instruction}</p>
            </div>
            {voiceEnabled && (
              <button type="button" className="counting-adventure__icon" aria-label={translate("read")} onClick={() => say(intro, true)}><Volume2 size={21} /></button>
            )}
          </div>
          <div className="counting-adventure__tally" role="status" aria-atomic="true">
            <span className="sr-only">{translate("countAnnouncement", { count })}</span>
            <span className="counting-adventure__tally-number" aria-hidden="true" key={count}>{count}</span>
            <span aria-hidden="true">{translate("foundCount")}</span>
          </div>
        </div>

        <div className="counting-adventure__dock">
          {noticeText && <p className="counting-adventure__notice" role="status">{noticeText}</p>}
          {won ? (
            <div className="counting-adventure__win" role="status">
              <span>{translate("correct", { total: maze.findables.length, things: name })}</span>
              <button type="button" onClick={index + 1 < stops.length ? () => onChoose(index + 1) : onExit}>
                {translate(index + 1 < stops.length ? "next" : "finish")} <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <div className="counting-adventure__directions" aria-label={translate("move")} role="group">
                {(Object.keys(directions) as Direction[]).map((direction) => {
                  const Icon = movement[direction];
                  const blocked = stepIn(maze, position, direction) === position;
                  return <button key={direction} type="button" data-direction={direction} disabled={blocked} aria-label={translate(direction)} onClick={() => move(direction)}><Icon size={22} /></button>;
                })}
              </div>
              <div className="counting-adventure__answers" aria-label={translate("answers")} role="group">
                {answers.map((value) => <button key={value} type="button" onClick={() => answer(value)}>{value}</button>)}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default function CountingAdventure({ onExit, preview = false }: { onExit(): void; preview?: boolean }) {
  const { t } = useT();
  const [storageKey] = useState(() => preview ? undefined : `koda_counting_adventure_v1_${currentLearnerId()}`);
  const [done, setDone] = useState(() => storageKey ? readProgress(storageKey) : 0);
  const [level, setLevel] = useState(() => Math.min(done, stops.length - 1));
  const [fullscreen, setFullscreen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const ownsFullscreen = useRef(false);

  useEffect(() => {
    const surface = dialog.current;
    if (!surface) return;
    surface.showModal();
    const syncFullscreen = () => {
      setFullscreen(Boolean(document.fullscreenElement));
      if (!document.fullscreenElement) ownsFullscreen.current = false;
    };
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      surface.close();
      if (ownsFullscreen.current && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      ownsFullscreen.current = true;
      void document.documentElement.requestFullscreen().catch(() => { ownsFullscreen.current = false; });
    }
  };

  const clear = () => {
    if (!storageKey) return;
    const next = Math.max(done, level + 1);
    setDone(next);
    try {
      localStorage.setItem(storageKey, String(Math.max(next, readProgress(storageKey))));
    } catch {
      // The next maze stays open while this adventure is mounted.
    }
  };
  return (
    <dialog
      ref={dialog}
      className="counting-adventure-fullscreen"
      aria-label={t(preview ? "skills.counting.adventure.preview" : "skills.counting.adventure.title")}
      onCancel={(event) => {
        event.preventDefault();
        onExit();
      }}
    >
      <MazeLevel
        key={level}
        index={level}
        done={done}
        preview={preview}
        fullscreen={fullscreen}
        onToggleFullscreen={document.fullscreenEnabled ? toggleFullscreen : undefined}
        onChoose={setLevel}
        onClear={clear}
        onExit={onExit}
      />
    </dialog>
  );
}
