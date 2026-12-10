import React, { useEffect, useRef, useState } from "react";
import { Eye, Pause, Play, Volume2 } from "lucide-react";

import { themeSystem } from "../../lib/themeSystem";
import { playSound, speakWebSpeech } from "../../utils/audio";
import { UIBadge, UIButton, UISectionHeader } from "../ui";
import { KodaAvatarChoices, KODA_AVATAR_TINTS } from "../KodaAvatarChoices";
import { KodaVoiceAvatar } from "../KodaVoiceAvatar";
import type { MascotState } from "../../lib/kodaFace";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
import type { Character } from "./KodaCharacters";

import { translate } from "../../lib/i18n";
/** The five, in the order a real conversation moves through them. */
const STATES: { state: MascotState; label: string; caption: string }[] = [
  { state: "idle", get label() { return translate("admin.characterPreview.waiting"); }, get caption() { return translate("admin.characterPreview.isHereWaitingForYou"); } },
  { state: "listening", get label() { return translate("admin.characterPreview.listening"); }, get caption() { return translate("admin.characterPreview.isListening"); } },
  { state: "thinking", get label() { return translate("admin.characterPreview.thinking"); }, get caption() { return translate("admin.characterPreview.isWorkingOutHowToHelp"); } },
  { state: "speaking", get label() { return translate("admin.characterPreview.speaking"); }, get caption() { return translate("admin.characterPreview.isAnswering"); } },
  { state: "celebrating", get label() { return translate("admin.characterPreview.celebrating"); }, get caption() { return translate("admin.characterPreview.sawYouGetIt"); } },
];

/**
 * What a character says when you press Hear it.
 *
 * Written per state, and deliberately generic: the point is to hear the *voice*
 * and the pacing, not to preview an answer. A sample that read like real
 * tutoring would be a promise about output nothing here can keep.
 */
const SAMPLE: Record<MascotState, string> = {
  idle: "Hello! I'm here whenever you're ready.",
  listening: "Go ahead, I'm listening.",
  thinking: "Let me think about that for a second.",
  speaking: "Look at the tens first. How many groups of ten can you see?",
  celebrating: "You got it! That was good thinking.",
};

export const CharacterPreview: React.FC<{ roster: Character[] }> = ({ roster }) => {
  const [activeId, setActiveId] = useState<string>(roster[0]?.personaId ?? "koda");
  const [avatar, setAvatar] = useState<KodaAvatarId>("bear");
  const [state, setState] = useState<MascotState>("idle");
  const [playing, setPlaying] = useState(false);
  const [hearingSample, setHearingSample] = useState(false);
  const activeSample = useRef<symbol | null>(null);

  const character = roster.find((row) => row.personaId === activeId) ?? roster[0];

  // Keep the selection valid when the roster changes underneath — a character
  // deleted in the editor above should not leave this panel on a ghost.
  useEffect(() => {
    if (roster.length && !roster.some((row) => row.personaId === activeId)) {
      setActiveId(roster[0].personaId);
    }
  }, [roster, activeId]);

  useEffect(() => {
    if (!playing) return;
    const interval = window.setInterval(() => {
      setState((pose) => STATES[(STATES.findIndex((entry) => entry.state === pose) + 1) % STATES.length].state);
    }, 2600);
    return () => window.clearInterval(interval);
  }, [playing]);

  useEffect(() => () => {
    if (!activeSample.current) return;
    activeSample.current = null;
    window.speechSynthesis.cancel();
  }, []);

  const stopSample = () => {
    if (!activeSample.current) return;
    activeSample.current = null;
    window.speechSynthesis.cancel();
    setHearingSample(false);
  };

  const toggleSample = () => {
    if (activeSample.current) {
      stopSample();
      return;
    }
    setPlaying(false);
    const sample = Symbol();
    activeSample.current = sample;
    setHearingSample(true);
    speakWebSpeech(SAMPLE[state], () => {
      if (activeSample.current !== sample) return;
      activeSample.current = null;
      setHearingSample(false);
    });
  };

  if (!character) return null;

  const pose = hearingSample ? "speaking" : state;
  const current = STATES.find((entry) => entry.state === pose) ?? STATES[0];

  return (
    <section className={themeSystem.card("default", `${themeSystem.spacing.card} space-y-4`)}>
      <UISectionHeader
        title={translate("admin.characterPreview.seeThemInAction")}
        subtitle={translate("admin.characterPreview.howEachTeacherLooksWhileThey")}
        icon={<Eye className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
      />

      {/* Which teacher. A row of names rather than a dropdown: comparing two is
          the job, and a dropdown hides the thing being compared. */}
      {roster.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={translate("admin.characterPreview.characterToPreview")}>
          {roster.map((row) => (
            <button
              key={row.personaId}
              role="tab"
              aria-selected={row.personaId === activeId}
              onClick={() => {
                stopSample();
                playSound("pop");
                setActiveId(row.personaId);
              }}
              className={[
                "flex items-center gap-2 rounded-full border-2 px-3 py-1.5 koda-admin-chip transition-colors",
                row.personaId === activeId
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "border-line text-muted hover:border-indigo-300",
              ].join(" ")}
            >
              <span aria-hidden>{row.emoji}</span>
              {row.name}
              {!row.enabled && <UIBadge variant="neutral">{translate("admin.characterPreview.retired")}</UIBadge>}
            </button>
          ))}
        </div>
      )}

      {/* The stage. Fixed height so switching state does not resize the card and
          shove the controls under the pointer that is using them. */}
      <div className={`relative flex h-64 items-center justify-center overflow-hidden rounded-2xl border border-line ${KODA_AVATAR_TINTS[avatar]}`}>
        <KodaVoiceAvatar avatar={avatar} state={pose} size={200} />

        <p className="absolute bottom-3 left-0 right-0 text-center koda-admin-label" aria-live="polite">
          <strong className="text-ink">{character.name}</strong> {current.caption}
        </p>
      </div>

      <KodaAvatarChoices value={avatar} onChange={setAvatar} />

      {/* The states, as buttons. Pressing one stops the sequence, because a
          control that fights an animation is a control nobody trusts. */}
      <div className="flex flex-wrap items-center gap-2">
        {STATES.map((entry) => (
          <button
            key={entry.state}
            aria-pressed={entry.state === pose}
            onClick={() => {
              stopSample();
              setPlaying(false);
              setState(entry.state);
            }}
            className={[
              "rounded-full px-3 py-1.5 koda-admin-chip transition-colors",
              entry.state === pose
                ? "bg-indigo-600 text-white"
                : "bg-surface-muted text-muted hover:text-ink",
            ].join(" ")}
          >
            {entry.label}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-2">
          <UIButton
            variant="secondary"
            size="sm"
            icon={playing ? <Pause /> : <Play />}
            onClick={() => {
              stopSample();
              setPlaying((on) => !on);
            }}
          >
            {playing ? translate("admin.characterPreview.stop") : translate("admin.characterPreview.playAll")}
          </UIButton>
          <UIButton
            variant="secondary"
            size="sm"
            icon={hearingSample ? <Pause /> : <Volume2 />}
            onClick={toggleSample}
          >
            {translate(hearingSample ? "admin.characterPreview.stopSample" : "admin.characterPreview.hearIt")}
          </UIButton>
        </div>
      </div>

      <p className="koda-admin-label">{translate("admin.characterPreview.sampleVoiceNote", { voice: character.voice })}</p>
    </section>
  );
};
