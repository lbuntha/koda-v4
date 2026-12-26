import { useCallback, useEffect, useRef, useState } from "react";
import { UIButton, UIModal } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { playSound } from "../../utils/audio";
import type { Seat, SkillRoomView } from "../types";
import { GameName } from "./GameGrid";
import { PlayerFace } from "./PlayerFace";
import { PlayAPI, type PlayAsk } from "./playApi";
import { playErrorKey } from "./playErrors";

const FIRST_CHECK_MS = 2_000;
const RETRY_SECONDS = 30;

/**
 * "Sokha wants to play!" — a friend's ask, wherever in Koda the child is.
 *
 * `hold` is any moment not to interrupt: a lesson, a book, a closed day. Nothing
 * is asked of the server then, nor while the screen is hidden; the check runs
 * again the moment the child is free, so a friend still waiting is seen at once.
 */
export function AskedToPlay({ hold, onSeat }: { hold: boolean; onSeat(seat: Seat<SkillRoomView>): void }) {
  const { t } = useT();
  const [ask, setAsk] = useState<PlayAsk | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const answered = useRef(new Set<string>());

  useEffect(() => {
    if (hold) {
      setAsk(null);
      return;
    }
    const controller = new AbortController();
    let timer: number | undefined;
    const look = async () => {
      window.clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      let seconds = RETRY_SECONDS;
      try {
        const found = await PlayAPI.asks(controller.signal);
        seconds = found.checkSeconds;
        const next = found.asks.find((one) => !answered.current.has(one.id)) ?? null;
        if (!controller.signal.aborted) setAsk((shown) => (shown && next?.id === shown.id ? shown : next));
      } catch {
        // No connection, or an older server: look again later.
      }
      if (!controller.signal.aborted) timer = window.setTimeout(() => void look(), seconds * 1000);
    };
    const back = () => {
      if (document.visibilityState === "visible") void look();
    };
    timer = window.setTimeout(() => void look(), FIRST_CHECK_MS);
    document.addEventListener("visibilitychange", back);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [hold]);

  const shownId = ask?.id;
  useEffect(() => {
    if (!shownId) return;
    setProblem("");
    playSound("pop");
  }, [shownId]);

  const later = useCallback(() => {
    if (!ask) return;
    answered.current.add(ask.id);
    setAsk(null);
    // Their screen says so on its own once this child stops answering.
    void PlayAPI.later(ask.id).catch(() => undefined);
  }, [ask]);

  if (!ask) return null;

  const play = async () => {
    setBusy(true);
    setProblem("");
    try {
      const seat = await PlayAPI.play(ask.id);
      setAsk(null);
      onSeat(seat);
    } catch (e) {
      setProblem(t(playErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <UIModal isOpen onClose={later} title={t("together.wantsToPlay", { name: ask.name })} maxWidth="max-w-md" tone="plain">
      <div className="flex flex-col items-center gap-4 pb-3 text-center">
        <PlayerFace name={ask.name} avatar={ask.avatar} />
        <GameName skillId={ask.skill} />
        {problem && <p role="alert" className="text-base font-semibold text-ink">{problem}</p>}
        <div className="flex w-full flex-col gap-2">
          {!problem && <UIButton size="lg" fullWidth isLoading={busy} disabled={busy} onClick={() => void play()}>{t("together.play")}</UIButton>}
          <UIButton size="lg" variant="ghost" fullWidth disabled={busy} onClick={later}>{t(problem ? "common.close" : "together.laterButton")}</UIButton>
        </div>
      </div>
    </UIModal>
  );
}
