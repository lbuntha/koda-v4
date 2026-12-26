/** Join a room in three steps: its code, a look, a name — then Join. */

import React, { useState } from "react";
import { LogIn } from "lucide-react";
import { useT } from "../../lib/i18n";
import { UIInput } from "../../components/ui";
import { ApiError } from "../../lib/sync";
import { roomErrorKey } from "./errors";
import { GroupAPI } from "./groupApi";
import { LookPicker, NamePicker, PlayerPreview } from "./NicknamePicker";
import { RoomSteps } from "./RoomSteps";
import { CODE_PATTERN, cleanCode } from "./roomLink";
import type { AnyRoomView, Seat as SharedSeat } from "../../group/types";
import { NO_SUGGESTIONS } from "../noSuggestions";

/** A seat in any game's room: Rebus, or a lesson race. */
type Seat = SharedSeat<AnyRoomView>;

export interface JoinFormProps {
  /** A code from the invitation link. */
  initialCode?: string | null;
  /** The signed-in Koda user's token, linking the seat to them. Missing for a guest. */
  userToken: string | null;
  onJoined(seat: Seat): void;
  /** Signed in: the server already knows a name and a look to show, so the code is the only question. */
  joinAsMe?: (code: string) => Promise<Seat>;
  /** Join through another game's rooms (a lesson race): the same door, a different address. */
  join?: (code: string, body: { name: string; avatar: string }, userToken: string | null) => Promise<Seat>;
  /**
   * The code belongs to the other game. The caller opens that game's join
   * screen with the code filled in; without this, the form just says so.
   */
  onWrongGame?(game: "skill" | "rebus", code: string): void;
}

const WRONG_GAME = { skill_room: "skill", rebus_room: "rebus" } as const;

export const JoinForm: React.FC<JoinFormProps> = ({ initialCode, userToken, onJoined, joinAsMe, join: joinRoom = GroupAPI.join, onWrongGame }) => {
  const { t } = useT();
  const [code, setCode] = useState(cleanCode(initialCode ?? ""));
  // A code from an invitation link is already filled: start at the look.
  const [step, setStep] = useState(!joinAsMe && CODE_PATTERN.test(cleanCode(initialCode ?? "")) ? 1 : 0);
  /** Tapping a look is the whole answer: show it lit, then move on to the name. */
  const pickLook = (look: string, at: number) => {
    setAvatar(look);
    window.setTimeout(() => setStep((now) => (now === at ? at + 1 : now)), 280);
  };
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [taken, setTaken] = useState<string[]>([]);

  const join = async () => {
    setBusy(true);
    setError("");
    try {
      onJoined(await (joinAsMe ? joinAsMe(code) : joinRoom(code, { name, avatar }, userToken)));
    } catch (e) {
      const other = e instanceof ApiError ? WRONG_GAME[e.code as keyof typeof WRONG_GAME] : undefined;
      if (other && onWrongGame) {
        onWrongGame(other, code);
        return;
      }
      const key = roomErrorKey(e);
      setError(t(key));
      if (key === "rebus.group.err.name_taken") {
        setTaken((list) => [...list, name]);
        setName("");
      } else if (key !== "rebus.group.err.network") {
        // Most refusals are about the code (no such room, full, started): back to it.
        setStep(0);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <RoomSteps
      step={step}
      onStep={(n) => {
        setError("");
        setStep(n);
      }}
      error={error}
      finish={{ label: t("rebus.group.joinNow"), icon: <LogIn />, busy, onClick: () => void join() }}
      steps={[
        {
          id: "code",
          label: t("rebus.group.step.code"),
          title: t("rebus.group.codeLabel"),
          ready: CODE_PATTERN.test(code),
          content: (
            <UIInput
              aria-label={t("rebus.group.codeLabel")}
              value={code}
              onChange={(e) => setCode(cleanCode(e.target.value))}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || !CODE_PATTERN.test(code)) return;
                if (joinAsMe) void join();
                else setStep(1);
              }}
              inputMode="text"
              {...NO_SUGGESTIONS}
              autoCapitalize="characters"
              autoFocus
              maxLength={11}
              placeholder="ABC123"
              className="text-center text-2xl font-black tracking-[0.3em]"
            />
          ),
        },
        ...(joinAsMe ? [] : [{
          id: "look",
          label: t("rebus.group.step.look"),
          title: t("rebus.group.pickLook"),
          ready: avatar !== "",
          content: <LookPicker avatar={avatar} onAvatar={(a) => pickLook(a, 1)} />,
        },
        {
          id: "name",
          label: t("rebus.group.step.name"),
          title: t("rebus.group.pickName"),
          ready: name !== "" && avatar !== "" && CODE_PATTERN.test(code),
          content: (
            <div className="space-y-3">
              <PlayerPreview avatar={avatar} name={name} />
              <NamePicker name={name} onName={setName} taken={taken} />
            </div>
          ),
        }]),
      ]}
    />
  );
};
