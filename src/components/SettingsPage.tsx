import React, { useEffect, useRef } from "react";
import { KodaFace } from "./KodaFace";
import { useTheme } from "../context/ThemeContext";
import { playSound } from "../utils/audio";
import { CitySoundsSettings } from "./citySounds/CitySoundsSettings";
import { MusicSettings } from "../lib/music/MusicSettings";
import { UIPageHeader, UISettingGroup, UISettingRow, UIToggle, UIArtIcon } from "./ui";
import { YourLearning } from "./account/YourLearning";
import { MyAiKeysCard } from "./account/MyAiKeysCard";
import { DevicesPage } from "./account/DevicesPage";
import { NotificationsSettings } from "./account/NotificationsSettings";
import { usePermissions, useSession } from "../lib/sync";
import { NavShortcuts } from "./NavShortcuts";
import type { TabId } from "./navTabs";
import { LanguagePicker } from "./LanguagePicker";
import { useT } from "../lib/i18n";

interface SettingsPageProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  embedded?: boolean;
  /*
   * The way on, for a phone.
   *
   * The tab bar there carries four destinations and the rail carries all of
   * them, so on a narrow screen Settings is where Profile and the management
   * pages are reached from — see `NavShortcuts`. Optional: a caller that
   * embeds this page inside another one has its own navigation and passes
   * nothing, and the section simply does not appear.
   */
  activeTab?: TabId;
  onSelectTab?: (tab: TabId) => void;
  onOpenProfile?: () => void;
  /** A section to scroll to on arrival — the notification setup sheet sends people here. */
  focus?: "notifications" | null;
}

/**
 * A family's preferences for appearance, audio, notifications and devices.
 *
 * Everything here belongs to the person using Koda. What *runs* Koda — the star
 * rule, the coins, the plans, the deployment switchboard — moved to its own
 * Admin page: those are one operator's decisions for everybody, and putting
 * them behind the same door a parent opens to mute the sound effects made the
 * page look like a control panel for a product they had bought rather than
 * settings for the app they were using.
 *
 * Everything here is safe for any adult in the family to change: the worst a
 * mistake does is a dark screen or a silent one. The two things that were *not*
 * safe left this page — scoring, which re-prices stars a child already earned,
 * and the API key, which spends money — and each has its own page and its own
 * right. Skill configuration lives in the Skill Manager; learner-facing
 * personalisation lives with the learner.
 *
 * Appearance and audio belong to the family and follow it to every signed-in
 * device, as one `preferences` document.
 */
export const SettingsPage: React.FC<SettingsPageProps> = ({
  soundEnabled,
  onToggleSound,
  voiceEnabled,
  onToggleVoice,
  embedded = false,
  activeTab,
  onSelectTab,
  onOpenProfile,
  focus = null,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { t } = useT();
  const { can } = usePermissions();
  const session = useSession();
  /*
   * Whether the person looking at this page is the learner it would be about.
   *
   * Both halves matter. `learnerId` says there is a record to write;
   * `learner:update` says this account may write it — the same check the API
   * makes, so this never draws a control whose save would be refused.
   */
  const ownLearnerId = session?.learnerId && can("learner:update") ? session.learnerId : null;
  const isDark = theme === "dark";
  // AI is for Koda admins only; a content maker sees just their Koda Voice key.
  const showsAiKeys = can("content:write");
  /*
   * The device list, which used to be a sidebar row of its own.
   *
   * It belongs here: it is read when something goes wrong — a lost tablet, a
   * device somebody should no longer have — rather than navigated to, and a
   * permanent row for it cost more attention than it earned.
   *
   * The right *and* a family, which is one condition more than it used to be.
   * A staff account holds `device:list` and belongs to no family, so mirroring
   * only the permission drew the section for an operator and then watched
   * `GET /v1/devices` answer 403 — the endpoint scopes to a family before it
   * reads anything, because counting on a `familyId` of `None` would reach
   * across every family on the deployment.
   *
   * The rule `security/permissions.py` opens with — a screen may never offer
   * what the API then refuses — is about permission, and this is the case it
   * did not cover: permission said yes and tenancy said no.
   */
  const showsDevices = can("device:list") && !!session?.familyId;
  /*
   * Notifications are an adult's setting, and the permission prompt behind them
   * is raised nowhere else in the app. A learner-scoped session never sees the
   * switch — and never could use it, because the endpoint refuses a child's
   * token whatever this page draws.
   */
  const showsNotifications = !session?.learnerId;
  const notificationsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus === "notifications") {
      notificationsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [focus]);

  const handleToggleSound = () => {
    // Toggle first so switching sound back on is confirmed by the pop itself.
    onToggleSound();
    playSound("pop");
  };

  const handleToggleVoice = () => {
    playSound("pop");
    onToggleVoice();
  };

  return (
    /* No page padding of its own: the shell already pads and centres the page,
       and adding `spacing.page` here was doubling it — 32px of gutter on each
       side of a 390px phone. */
    <div className={embedded ? "space-y-6" : "max-w-2xl mx-auto space-y-6"}>
      {/* Same duplication the skill library had: on a phone the toolbar above
          this already says "Settings". */}
      {!embedded && (
        <UIPageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />
      )}

      {activeTab && onSelectTab && (
        <NavShortcuts
          activeTab={activeTab}
          onSelectTab={onSelectTab}
          onOpenProfile={onOpenProfile}
        />
      )}

      {/* First, because a family that cannot read the page cannot find the
          switch anywhere lower down it. */}
      <UISettingGroup label={t("settings.language.group")}>
        <UISettingRow
          icon={<UIArtIcon id="kit-languages" className="h-6 w-6" />}
          title={t("settings.language.title")}
          note={t("settings.language.note")}
          control={<LanguagePicker />}
        />
      </UISettingGroup>

      <UISettingGroup label={t("settings.appearance.group")}>
        <UISettingRow
          /* `text-ink`, not amber and not indigo: the icon reads as the row's
             own mark rather than as a third accent colour in a card that has
             only a title and a switch. Ink flips with the theme, so it stays
             black on white and white on the dark canvas — a literal black
             would disappear the moment the switch it sits beside is on. */
          icon={<UIArtIcon id="kit-theme" className="h-6 w-6" />}
          title={t("settings.appearance.darkMode")}
          control={
            <UIToggle
              checked={isDark}
              onChange={() => {
                playSound("pop");
                toggleTheme();
              }}
              label={t("settings.appearance.darkMode")}
            />
          }
        />
      </UISettingGroup>

      <UISettingGroup label={t("settings.sound.group")}>
        <UISettingRow
          icon={
            <UIArtIcon id="kit-sound" className={`h-6 w-6 transition ${soundEnabled ? "" : "opacity-40 grayscale"}`} />
          }
          title={t("settings.sound.effects")}
          /* Names its scope. This is the master switch — each skill also has its
             own chimes toggle under Skills, and a parent who reads only this one
             has no way to know the narrower control exists. */
          note={t("settings.sound.effectsNote")}
          control={
            <UIToggle
              checked={soundEnabled}
              onChange={handleToggleSound}
              label={t("settings.sound.effects")}
              tone="emerald"
            />
          }
        />
        <UISettingRow
          /* Koda, not a microphone. The row switches whether Koda *speaks*, and
             a mic is the input side of sound — it was pointing at the wrong
             half of the thing it controls. Greyed out when the switch is off,
             so the row still reads as inactive at a glance. */
          icon={<KodaFace size={22} className={voiceEnabled ? "" : "opacity-40 saturate-0"} />}
          title={t("settings.sound.voice")}
          control={
            <UIToggle checked={voiceEnabled} onChange={handleToggleVoice} label={t("settings.sound.voice")} />
          }
        />
      </UISettingGroup>

      {session?.learnerId && <MusicSettings key={`music-${session.learnerId}`} learner={session.learnerId} soundEnabled={soundEnabled} />}
      {session?.learnerId && <CitySoundsSettings key={session.learnerId} learner={session.learnerId} soundEnabled={soundEnabled} />}

      {/*
        * Everything about how Koda treats this learner, for the learner.
        *
        * It used to be the teacher alone, on the reasoning that "a cap a
        * learner can lift is not a cap". True for a child whose parent sets
        * one — and beside the point for a student, who has no parent account
        * above them: the choice there is not between a firm limit and a soft
        * one, it is between a soft one and none. So a student now sets the lot,
        * writing the same documents the Children page writes.
        *
        * Gated on `learner:update` through `ownLearnerId`, the right the server
        * checks on save: a child on a parent-managed tablet does not hold it,
        * and sees none of this.
        */}
      {ownLearnerId && <YourLearning learnerId={ownLearnerId} />}

      {showsNotifications && (
        <div id="notifications" ref={notificationsRef} className="scroll-mt-4">
          <NotificationsSettings />
        </div>
      )}

      {showsAiKeys && <MyAiKeysCard />}

      {showsDevices && <DevicesPage embedded />}
    </div>
  );
};
