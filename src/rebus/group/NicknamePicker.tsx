/**
 * Who am I in this room? A nickname and a look, picked from fixed lists.
 *
 * A child never types a name here, which is the whole point: a room can hold a
 * guest with no account and still hold no personal information about them. Taken
 * nicknames are greyed out so nobody picks one and is then told no.
 */

import React from "react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { AVATARS, NICKNAMES, nicknameKey } from "./choices";
import { RoomAvatar } from "./RoomAvatar";

export interface NicknamePickerProps {
  name: string;
  avatar: string;
  onName(name: string): void;
  onAvatar(avatar: string): void;
  /** Nicknames already used in the room. */
  taken?: readonly string[];
}

/** A nickname as this viewer reads it. */
export const useNickname = () => {
  const { t } = useT();
  return (name: string): string => {
    const key = `rebus.nick.${nicknameKey(name)}`;
    const text = t(key);
    return text === key ? name : text;
  };
};

/** The look alone: big, round, tappable animals. */
export const LookPicker: React.FC<{ avatar: string; onAvatar(avatar: string): void }> = ({ avatar, onAvatar }) => {
  const { t } = useT();
  return (
    <div className="grid grid-cols-4 gap-3 sm:grid-cols-6" role="group" aria-label={t("rebus.group.pickLook")}>
      {AVATARS.map((a) => (
        <button
          key={a}
          type="button"
          aria-pressed={avatar === a}
          aria-label={a}
          onClick={() => onAvatar(a)}
          className={`flex justify-center rounded-full p-1.5 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 ${avatar === a ? "scale-110 ring-4 ring-violet-500" : avatar ? "opacity-60 hover:opacity-100" : "hover:scale-105"}`}
        >
          <RoomAvatar avatar={a} size="lg" />
        </button>
      ))}
    </div>
  );
};

/** The name alone, from the fixed list; names already in the room are greyed out. */
export const NamePicker: React.FC<{ name: string; onName(name: string): void; taken?: readonly string[] }> = ({ name, onName, taken = [] }) => {
  const { t } = useT();
  const show = useNickname();
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t("rebus.group.pickName")}>
      {NICKNAMES.map((n) => {
        const used = taken.includes(n);
        const chosen = name === n;
        return (
          <button
            key={n}
            type="button"
            disabled={used}
            aria-pressed={chosen}
            onClick={() => onName(n)}
            className={`min-h-11 rounded-2xl border-2 px-3 py-2 text-left text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 disabled:cursor-not-allowed disabled:opacity-40 ${chosen ? "border-violet-600 bg-violet-600 text-white" : "border-line bg-surface text-ink hover:border-violet-300"}`}
          >
            {show(n)}
          </button>
        );
      })}
    </div>
  );
};

/** "This is you": the chosen look and name together, as other players will see them. */
export const PlayerPreview: React.FC<{ avatar: string; name: string }> = ({ avatar, name }) => {
  const { t } = useT();
  const show = useNickname();
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-violet-50 px-4 py-3 dark:bg-violet-950/40">
      {avatar ? <RoomAvatar avatar={avatar} size="lg" /> : <span className="size-14 shrink-0 rounded-full border-2 border-dashed border-violet-300" aria-hidden="true" />}
      <div className="min-w-0">
        <p className="text-xs font-bold text-violet-700 dark:text-violet-300">{t("rebus.group.youAre")}</p>
        <p className="truncate text-lg font-bold text-ink">{name ? show(name) : "…"}</p>
      </div>
    </div>
  );
};

export const NicknamePicker: React.FC<NicknamePickerProps> = ({ name, avatar, onName, onAvatar, taken = [] }) => {
  const { t } = useT();
  const show = useNickname();
  return (
    <div className="flex flex-col gap-4">
      <section className={themeSystem.spacing.stack}>
        <h3 className={themeSystem.typography("h4")}>{t("rebus.group.pickLook")}</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("rebus.group.pickLook")}>
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={avatar === a}
              aria-label={a}
              onClick={() => onAvatar(a)}
              className={`rounded-full p-1 pointer-coarse:p-1.5 ${avatar === a ? "ring-4 ring-indigo-300 dark:ring-indigo-700" : "opacity-80 hover:opacity-100"}`}
            >
              <RoomAvatar avatar={a} />
            </button>
          ))}
        </div>
      </section>
      <section className={themeSystem.spacing.stack}>
        <h3 className={themeSystem.typography("h4")}>{t("rebus.group.pickName")}</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t("rebus.group.pickName")}>
          {NICKNAMES.map((n) => {
            const used = taken.includes(n);
            const chosen = name === n;
            return (
              <button
                key={n}
                type="button"
                disabled={used}
                aria-pressed={chosen}
                onClick={() => onName(n)}
                className={themeSystem.card(used ? "default" : "interactive", `min-h-11 px-3 py-2 text-left text-sm font-black text-ink disabled:cursor-not-allowed disabled:opacity-40 ${chosen ? "!border-indigo-500 ring-2 ring-indigo-200 dark:ring-indigo-800" : ""}`)}
              >
                {show(n)}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
