import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Mic, Send, X } from "lucide-react";

import { KodaFace } from "./KodaFace";
import { KodaLeftChip, KodaLimitCard, type KodaLimitMoment } from "./KodaLimitCard";
import { KodaAvatarCollectionButton } from "./KodaAvatarCollection";
import { KodaVoiceAvatar } from "./KodaVoiceAvatar";
import { askKodaInWriting, type KodaContext, type KodaTurn } from "../lib/tutorApi";
import { KodaConversation } from "../lib/koda/conversationLog";
import { Billing } from "../lib/billing";
import { useKodaUsage } from "../lib/kodaUsage";
import { currentPersonaId } from "../lib/personas";
import { themeSystem } from "../lib/themeSystem";
import { useKoda } from "../lib/useKoda";
import { useKodaAvatar } from "../lib/useKodaAvatar";
import { usePersona } from "../lib/usePersona";
import { playSound } from "../utils/audio";
import { UIButton } from "./ui";

import { translate } from "../lib/i18n";
/**
 * Ask Koda in writing, and the door back to talking.
 *
 * Koda is a coach a child *talks* to, so a tap opens the spoken session
 * wherever this deployment runs it — see `preferredKodaMode`. This is the other
 * half, and it is reached two ways: deliberately, from the keyboard button
 * inside the voice coach, or straight away where an operator has switched the
 * voice coach off. Before it existed, that second case meant no Koda at all.
 *
 * Which halves exist is the operator's decision — `ai.chat` and `ai.liveVoice`
 * on the Ask Koda page — so the way back to voice is drawn only when there is
 * one to go back to.
 */
export const KodaAskModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  /** Hands over to the live voice coach, which is its own full-screen surface. */
  onStartVoice: () => void;
  /** What the learner is looking at, so a question has somewhere to land. */
  context?: KodaContext;
}> = ({ isOpen, onClose, onStartVoice, context }) => {
  const koda = useKoda();
  // The teacher this child was given. Named on the panel because a character
  // nobody can see the name of is not a character.
  const character = usePersona();
  const avatar = useKodaAvatar();
  const canWrite = koda.access("chat").offered;
  const canTalk = koda.access("voice").offered;

  /** A turn, plus whether Koda actually said it — see `KodaReply.degraded`. */
  const [turns, setTurns] = useState<(KodaTurn & { standIn?: boolean })[]>([]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // Today's questions: a note while some are left, the limit card once none are.
  const usage = useKodaUsage(isOpen);
  const [limit, setLimit] = useState<KodaLimitMoment | null>(null);
  // Writing not in the plan: offer talking where the plan has it, rather than
  // "Koda comes with a paid plan" to a child whose plan includes Koda.
  const talkInPlan = usage.today ? usage.today.talkInPlan : Billing.kodaLimit("talk") !== 0;
  const notInPlan: KodaLimitMoment = canTalk && talkInPlan ? "writing_not_in_plan" : "koda_not_in_plan";
  const endRef = useRef<HTMLDivElement>(null);
  /**
   * What this conversation is recording.
   *
   * Opened on the first question rather than on mount: a panel opened and shut
   * without a word is not a conversation, and should not become a row.
   */
  const conversationRef = useRef<KodaConversation | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Escape closes, as it did when this was a dialog. A panel a child cannot
  // dismiss from the keyboard is one they have to hunt for the mouse to shut.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
    // Closing the panel ends the conversation, which is when it is written.
    if (!isOpen) {
      conversationRef.current?.end();
      conversationRef.current = null;
      setLimit(null);
    }
  }, [isOpen]);

  // And when the panel goes away entirely, mid-sentence or not.
  useEffect(
    () => () => {
      conversationRef.current?.end();
      conversationRef.current = null;
    },
    [],
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, thinking]);

  if (!isOpen) return null;

  // Known from the server's answer to a question, or from today's count when
  // the panel opened with nothing left.
  const today = usage.today;
  const usedUp: KodaLimitMoment | null =
    limit ?? (today && today.writingLeft === 0 ? (today.writingInPlan ? "writing_used_up" : notInPlan) : null);
  const asked = today?.writingUsed ?? Billing.kodaLimit("writing") ?? 0;
  const talkInstead = () => {
    playSound("pop");
    onClose();
    onStartVoice();
  };

  const send = async (question: string) => {
    if (!question.trim() || thinking) return;
    playSound("pop");
    conversationRef.current ??= new KodaConversation({
      mode: "chat",
      personaId: currentPersonaId(),
      conceptKey: context?.topic,
    });
    // The child's own words. Koda's replies are deliberately not recorded.
    conversationRef.current.said(question);
    const asked = [...turns, { sender: "student" as const, text: question.trim() }];
    setTurns(asked);
    setDraft("");
    setFailure(null);
    setThinking(true);

    const reply = await askKodaInWriting({
      question: question.trim(),
      context,
      history: asked,
    });
    setThinking(false);

    if (reply.text) {
      setTurns([...asked, { sender: "koda", text: reply.text, standIn: reply.degraded }]);
      usage.refresh();
      return;
    }
    if (reply.error === "limit") {
      setLimit(reply.limit === "not_in_plan" ? notInPlan : "writing_used_up");
      // The count on the card is today's real one, not the plan's limit.
      usage.refresh();
      return;
    }
    // Said plainly rather than as a bubble from Koda: a child should never be
    // shown an apology in the coach's own voice for something the coach did not
    // do. See `askKodaInWriting` for what each of these means.
    setFailure(
      reply.error === "plan"
        ? "Koda's written help is part of a paid plan. Ask whoever runs your Koda."
        : reply.error === "off"
          ? "Written help is switched off on this Koda right now."
          : "Koda could not be reached. Try again in a moment.",
    );
  };

  /** Openers, so a blank panel is not a blank page. Rotated, never random. */
  const starters = [
    "I'm stuck — can you give me a hint?",
    "Can you explain this a different way?",
    "How do I get started?",
  ];

  return (
    /*
     * A chatbox, not a dialog.
     *
     * This was a centred modal over a dimmed page, which is the wrong shape for
     * what it does: a child asks Koda about the question they are looking at,
     * and the panel was covering the question. They had to close Koda to read
     * the thing they were asking about, then reopen it to read the answer.
     *
     * Docked bottom-right on a screen with room, so the work stays visible and
     * the page stays usable behind it — no backdrop, nothing to dismiss. On a
     * phone there is no "beside", so it becomes a bottom sheet and takes the
     * width, which is the most of the screen it can leave alone.
     *
     * Below the voice coach's z-index and above the page: the two are never
     * open together, but if they ever are, the one holding a microphone wins.
     */
    <div
      role="dialog"
      aria-label={translate("app.kodaAskModal.askName", { name: character.name })}
      className="koda-ask-glass fixed z-[90] flex flex-col overflow-hidden rounded-3xl border
                 inset-x-3 bottom-3 max-h-[80dvh]
                 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[380px] sm:max-h-[min(560px,78dvh)]"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-violet-900/10 px-3 py-2.5 dark:border-white/10 sm:px-4">
        <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-white/70 bg-violet-200/45 dark:border-white/15 dark:bg-violet-300/15">
            <KodaVoiceAvatar avatar={avatar} size={38} state={thinking ? "thinking" : "idle"} />
          </span>
          <span className="truncate">{translate("app.kodaAskModal.askName", { name: character.name })}</span>
        </h3>
        <div className="flex shrink-0 items-center gap-0.5">
          <KodaAvatarCollectionButton avatar={avatar} />
          {/*
            * The way back to talking, as an icon.
            *
            * It was a full-width card explaining that Koda can speak — a third
            * of a 380px panel spent on a thing a child either wants or does
            * not, and if they do want it they are one tap from it either way.
            * The label lives in the tooltip and the accessible name, where an
            * explanation costs nothing.
            */}
          {canTalk && canWrite && (
            <button
              onClick={() => {
                playSound("pop");
                onClose();
                onStartVoice();
              }}
              title={translate("app.kodaAskModal.talkToNameOutLoud", { name: character.name })}
              aria-label={translate("app.kodaAskModal.talkToNameOutLoudInstead", { name: character.name })}
              className="grid size-9 place-items-center rounded-full text-ink/75 transition-colors hover:bg-violet-400/15 focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <Mic className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={onClose}
            aria-label={translate("app.kodaAskModal.close")}
            className="grid size-9 place-items-center rounded-full text-ink/75 transition-colors hover:bg-violet-400/15 focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {canWrite ? (
          <>
            <div
              /* The only scroller. Its height comes from the panel rather than
                 a viewport fraction — a `45vh` cap inside a panel that is
                 already capped fights it, and on a phone produced a transcript
                 taller than the sheet holding it. */
              className="min-h-[8rem] flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 sm:p-4"
              aria-live="polite"
            >
              {turns.length === 0 && !thinking && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-ink">
                    {/* Koda introducing itself, so it is the same face its answers carry. */}
                    <KodaFace avatar={avatar} size={28} />
                    <p className="koda-ask-frost rounded-2xl rounded-bl-md border px-3.5 py-2.5">
                      {translate("app.kodaAskModal.iMNameAskMeAnything", { name: character.name })}
                    </p>
                  </div>
                  {/* Used up: the card is the only thing left to tap. */}
                  {!usedUp && (
                  <div className="flex flex-wrap gap-2">
                    {starters.map((starter) => (
                      <button
                        key={starter}
                        onClick={() => void send(starter)}
                        className="koda-ask-frost min-h-8 rounded-full border px-3 py-1.5 text-left text-xs text-ink transition-colors hover:border-violet-500 focus-visible:ring-2 focus-visible:ring-violet-500"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                  )}
                </div>
              )}

              {turns.map((turn, index) => (
                <div
                  key={`${index}-${turn.sender}`}
                  className={
                    turn.sender === "student"
                      ? "flex justify-end"
                      : "flex items-end justify-start gap-2"
                  }
                >
                  {/*
                    * Koda's face beside Koda's words.
                    *
                    * Only on Koda's side, and only on the last of a run: a
                    * column of identical avatars down a conversation is noise,
                    * and the child already knows which side they are. The
                    * child's own turns carry no avatar at all — they know who
                    * they are, and a chat that labels both sides reads as a
                    * transcript rather than a conversation.
                    */}
                  {turn.sender !== "student" && (
                    <span className="mb-0.5 shrink-0" aria-hidden="true">
                      {turns[index + 1]?.sender === "koda" ? (
                        <span className="block h-7 w-7" />
                      ) : (
                        <KodaFace avatar={avatar} size={28} />
                      )}
                    </span>
                  )}
                  <div className="max-w-[85%] space-y-1">
                    <p
                      className={[
                        "whitespace-pre-wrap break-words rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed",
                        turn.sender === "student"
                          ? "rounded-br-md border-white/20 bg-linear-to-br from-violet-700 to-indigo-700 text-white shadow-sm"
                          : turn.standIn
                            ? "rounded-bl-md border-dashed border-rose-400/70 bg-rose-50/90 text-ink dark:bg-rose-950/75"
                            : "koda-ask-frost rounded-bl-md text-ink",
                      ].join(" ")}
                    >
                      {turn.text}
                    </p>
                    {/* Not Koda, and said so. An operator seeing this knows to
                        check the key and the model id on the Ask Koda page;
                        without it, a deployment answering with canned nudges
                        looks like a coach that has simply gone vague. */}
                    {turn.standIn && (
                      <p className="flex items-center gap-1 text-[11px] text-rose-700 dark:text-rose-400">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        {translate("app.kodaAskModal.kodaCouldNotBeReachedThis")}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {/*
                * Thinking, in the shape a reply will arrive in.
                *
                * The dots sit in a bubble on Koda's side with Koda's face
                * beside them, so the wait occupies the space the answer will
                * fill rather than a line of grey text somewhere else — the
                * layout does not jump when the answer lands.
                */}
              {thinking && (
                <div className="flex items-end justify-start gap-2">
                  <span className="mb-0.5 shrink-0" aria-hidden="true">
                    <KodaFace avatar={avatar} size={28} />
                  </span>
                  <span
                    className="koda-ask-frost flex items-center gap-1 rounded-2xl rounded-bl-md border px-3.5 py-3"
                    role="status"
                    aria-label={translate("app.kodaAskModal.nameIsThinking", { name: character.name })}
                  >
                    {[0, 1, 2].map((dot) => (
                      <span
                        key={dot}
                        className="h-1.5 w-1.5 rounded-full bg-violet-500 motion-safe:animate-bounce"
                        style={{ animationDelay: `${dot * 140}ms` }}
                      />
                    ))}
                  </span>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {failure && <p className={`${themeSystem.flash("warning")} mx-3 mb-2 sm:mx-4`}>{failure}</p>}

            {usedUp ? (
              <div className="mx-3 mb-3 shrink-0 sm:mx-4 sm:mb-4">
                <KodaLimitCard
                  moment={usedUp}
                  asked={asked}
                  onTalkInstead={usedUp === "writing_not_in_plan" ? talkInstead : undefined}
                  onClose={onClose}
                />
              </div>
            ) : (
              <>
            {today && (
              <div className="mx-3 mb-1.5 shrink-0 sm:mx-4">
                <KodaLeftChip writingLeft={today.writingLeft} />
              </div>
            )}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void send(draft);
              }}
              className="koda-ask-frost mx-3 mb-3 flex shrink-0 items-center gap-2 rounded-2xl border p-1.5 focus-within:ring-2 focus-within:ring-violet-500 sm:mx-4 sm:mb-4"
            >
              <input
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={translate("app.kodaAskModal.typeYourQuestion")}
                aria-label={translate("app.kodaAskModal.yourQuestionForKoda")}
                maxLength={500}
                className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-base text-ink placeholder:text-ink/65 focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                disabled={!draft.trim() || thinking}
                aria-label={translate("app.kodaAskModal.send")}
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-violet-700 to-indigo-700 text-white shadow-sm transition-colors hover:from-violet-800 hover:to-indigo-800 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
              </>
            )}
          </>
        ) : (
          /* Written help switched off while this panel was open — a tap opens
             the voice coach directly in that case, so this is a safety net
             rather than a route. It says what Koda can still do here instead of
             showing an input the server would refuse. */
          <div className="space-y-4 overflow-y-auto p-4 text-center">
            {/* Koda's own face here too, for the same reason: every place this
                panel points at Koda should point at the same character. */}
            <span className="mx-auto block w-fit">
              <KodaFace avatar={avatar} size={56} />
            </span>
            <p className="text-sm text-muted">
              {translate("app.kodaAskModal.nameListensAndAnswersOutLoud", { name: character.name })}
            </p>
            <UIButton
              variant="primary"
              icon={<Mic />}
              onClick={() => {
                playSound("pop");
                onClose();
                onStartVoice();
              }}
            >
              {translate("app.kodaAskModal.talkToName", { name: character.name })}
            </UIButton>
          </div>
        )}
      </div>
    </div>
  );
};
