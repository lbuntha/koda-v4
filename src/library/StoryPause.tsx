import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Volume2, X } from "lucide-react";
import { KodaVoiceAvatar } from "../components/KodaVoiceAvatar";
import { UIButton } from "../components/ui";
import { useCoins } from "../lib/coins";
import { useT } from "../lib/i18n";
import { themeSystem } from "../lib/themeSystem";
import { useKodaAvatar } from "../lib/useKodaAvatar";
import { playSound } from "../utils/audio";
import type { ComprehensionQuestion, Language } from "./data/passage";
import { playBookRecording } from "./voice";

const KHMER = "font-['Noto_Sans_Khmer','Khmer_OS','Khmer_MN',sans-serif]";
/** Long enough to see that it was right. */
const RIGHT_MS = 1300;

/**
 * Koda, for a moment, between two pages: a question about the page just read,
 * or a kind word to a child who is only turning pages. Nothing here is locked:
 * there is always a way on with the story.
 */
export function StoryPause({ question, language, canListen, onAnswered, onLook, onRead, onGoOn }: {
  /** The question, or none for "that was quick". */
  question?: ComprehensionQuestion;
  language: Language;
  /** Koda has this page's recording. */
  canListen: boolean;
  /** Found the answer; `first` when it was the first one tried. */
  onAnswered(first: boolean): void;
  /** Back to the page to find the answer. */
  onLook(): void;
  /** Back to the page to read it, with Koda when there is a recording. */
  onRead(): void;
  onGoOn(): void;
}) {
  const { t } = useT();
  const avatar = useKodaAvatar();
  const coins = useCoins().enabled;
  const title = useId();
  const card = useRef<HTMLDivElement>(null);
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const answered = useRef(onAnswered);
  answered.current = onAnswered;
  useEffect(() => {
    const before = document.activeElement;
    card.current?.focus({ preventScroll: true });
    return () => { if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    if (!right) return;
    const timer = window.setTimeout(() => answered.current(wrong.length === 0), RIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [right, wrong.length]);
  const pick = (i: number) => {
    if (right || wrong.includes(i)) return;
    if (i === question!.answer) {
      setRight(true);
      playSound("success");
    } else {
      setWrong([...wrong, i]);
      playSound("pop");
    }
  };
  const km = language === "km" ? KHMER : "";

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/40 p-3 sm:items-center">
      <div ref={card} role="dialog" aria-modal="true" aria-labelledby={title} tabIndex={-1} data-testid={question ? "story-stop" : "story-slow"}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-surface p-4 text-ink shadow-2xl outline-none sm:p-6">
        <div className="flex items-center gap-3">
          <span className="h-16 w-16 shrink-0" aria-hidden="true"><KodaVoiceAvatar avatar={avatar} state={right ? "celebrating" : "waving"} size="100%" /></span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-violet-800 dark:text-violet-300">{t(question ? "reader.pause.think" : "reader.pause.quick")}</p>
            <h2 id={title} lang={question ? language : undefined} className={`text-xl font-extrabold leading-snug ${question ? km : ""}`}>
              {question ? question.prompt : t("reader.pause.together")}
            </h2>
          </div>
          {question?.audio && (
            <UIButton type="button" variant="secondary" size="icon" className="min-h-11 min-w-11 shrink-0" aria-label={t("library.listenQuestion")}
              icon={<Volume2 aria-hidden="true" />} onClick={() => void playBookRecording(question.audio!)} />
          )}
        </div>
        {question && (
          <div className="mt-4 grid gap-2.5">
            {question.options.map((option, i) => {
              const state = right && i === question.answer ? "right" : wrong.includes(i) ? "wrong" : right ? "rest" : "idle";
              return (
                <button key={i} type="button" lang={language} disabled={right || wrong.includes(i)} onClick={() => pick(i)} className={`${themeSystem.quiz.choice(state, false)} ${km}`}
                  aria-label={`${option}${state === "wrong" ? `, ${t("library.notThisOne")}` : state === "right" ? `, ${t("library.right")}` : ""}`}>
                  <span className={themeSystem.quiz.badge(state)} aria-hidden="true">{state === "right" ? <Check strokeWidth={3} /> : state === "wrong" ? <X strokeWidth={3} /> : String.fromCharCode(65 + i)}</span>
                  <span className="min-w-0 flex-1">{option}</span>
                </button>
              );
            })}
          </div>
        )}
        {!question && coins && <p className="mt-3 text-base text-body">{t("reader.pause.coins")}</p>}
        <p aria-live="polite" className={`text-base font-bold text-violet-800 dark:text-violet-300 ${right || wrong.length ? "mt-3" : ""}`}>
          {right ? t("reader.pause.right") : wrong.length ? t("reader.pause.lookAgain") : ""}
        </p>
        <div className="mt-4 grid gap-1.5">
          {!question && <UIButton type="button" variant="primary" size="lg" className="w-full" onClick={onRead}>{t(canListen ? "reader.pause.withKoda" : "reader.pause.readPage")}</UIButton>}
          {question && wrong.length > 0 && !right && <UIButton type="button" variant="primary" size="lg" className="w-full" onClick={onLook}>{t("reader.pause.lookPage")}</UIButton>}
          {!right && <UIButton type="button" variant="ghost" size="lg" className="w-full" onClick={onGoOn}>{t("reader.pause.goOn")}</UIButton>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
