/**
 * Play together: who, which game, play.
 *
 * Friends come first, as faces. A child who has none here right now still has
 * four ways to play: turns on one phone, whoever is beside them, another child
 * of their age (once a grown-up allows it), or a code for a class. Nothing else
 * is asked: Koda knows the child's name and face, and picks a lesson that suits
 * both players. Which games appear is App's to say (`group/raceable.ts`).
 */

import { useState, type ReactNode } from "react";
import type { SvgAssetId } from "../assets/svg";
import { DiscoveryPlaceHeader } from "../components/learn/DiscoveryPlaceHeader";
import { useFriends } from "../components/friends/useFriends";
import { UIArtIcon, UIButton, UISpinner } from "../components/ui";
import { useT } from "../lib/i18n";
import type { Buddy } from "../lib/leaderboardApi";
import type { OnlinePresenceView } from "../lib/presence/useOnlinePresence";
import { themeSystem } from "../lib/themeSystem";
import { playSound } from "../utils/audio";
import { GameGrid, REBUS } from "./play/GameGrid";
import { PlayerFace } from "./play/PlayerFace";
import { PlayAPI, type Game } from "./play/playApi";
import { playErrorKey } from "./play/playErrors";
import type { Seat, SkillRoomView } from "./types";

export interface PlayTogetherPageProps {
  /** Games over the internet are allowed: signed in, and the grown-up left "Play with others" on. */
  online: boolean;
  /** The child playing. A grown-up's own page has no friends to ask. */
  learnerId: string | null;
  presence?: OnlinePresenceView;
  /** Playing with someone new: allowed, waiting for a grown-up's yes, or not offered at all. */
  myAge: "on" | "ask" | "hidden";
  /** Rebus Rush is switched on, for turns on one phone. */
  rebus: boolean;
  /** Games that can be played together, in the order to show them: skills, and Rebus Rush. */
  skillIds: readonly string[];
  gameOf(skillId: string): Game | null;
  /** Opened from a friend's face, or from a skill's own page: that much is already chosen. */
  startFriend?: string | null;
  startSkill?: string | null;
  onSeat(seat: Seat<SkillRoomView>): void;
  onCode(): void;
  onHostRebus(): void;
  onOnePhone(): void;
}

type Partner = { kind: "friend"; friend: Buddy } | { kind: "near" } | { kind: "myAge" };

export function PlayTogetherPage(props: PlayTogetherPageProps) {
  const { online, learnerId, presence, myAge, rebus, skillIds, gameOf, startFriend, startSkill, onSeat, onCode, onHostRebus, onOnePhone } = props;
  const { t } = useT();
  const { lists, error: friendsError, load } = useFriends(online ? learnerId ?? "" : "");
  const [chosen, setChosen] = useState<Partner | null>(null);
  const [passed, setPassed] = useState(false);
  const [picked, setPicked] = useState<string | null>(startSkill ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const here = new Set(presence?.friends.filter((one) => !one.away).map((one) => one.id));
  const friends = [...(lists?.buddies ?? [])].sort((a, b) => Number(here.has(b.relationshipId)) - Number(here.has(a.relationshipId)));
  const started = !passed && startFriend ? friends.find((one) => one.relationshipId === startFriend) : undefined;
  const partner: Partner | null = chosen ?? (started ? { kind: "friend", friend: started } : null);
  const nameOf = (friend: Buddy) => friend.nickname ?? t("friends.aFriend");

  const choose = (next: Partner | null) => {
    playSound("pop");
    setPassed(true);
    setError("");
    setChosen(next);
  };

  const go = async (game: string) => {
    if (!partner) return;
    // Beside each other, someone with no Koda account can join too: Rebus Rush has a room for that.
    if (game === REBUS && partner.kind === "near") return onHostRebus();
    const lesson = gameOf(game);
    if (!lesson) return;
    setBusy(true);
    setError("");
    try {
      onSeat(await (partner.kind === "friend" ? PlayAPI.ask(partner.friend.relationshipId, lesson) : partner.kind === "near" ? PlayAPI.open(lesson) : PlayAPI.myAge(lesson)));
    } catch (e) {
      setError(t(playErrorKey(e)));
      setBusy(false);
    }
  };

  if (partner) {
    const friend = partner.kind === "friend" ? partner.friend : null;
    const game = picked && skillIds.includes(picked) ? picked : null;
    return (
      <div className="mx-auto w-full max-w-xl space-y-5 pb-24 animate-fadeIn">
        <DiscoveryPlaceHeader
          title={t("together.pickGame")}
          subtitle={friend ? undefined : t(partner.kind === "near" ? "together.nearNote" : "together.myAgeSafe")}
          onBack={() => choose(null)}
        />
        {friend && <PlayerFace name={nameOf(friend)} avatar={friend.avatarSeed ?? ""} ring={here.has(friend.relationshipId) ? "here" : "none"} />}
        <GameGrid skillIds={skillIds} picked={game} onPick={setPicked} />
        {error && <p role="alert" className={themeSystem.flash("error")}>{error}</p>}
        {/* Stays in reach of a thumb however many games there are. */}
        <div className="sticky bottom-3 z-10">
          <UIButton size="lg" fullWidth className="shadow-lg" isLoading={busy} disabled={!game || busy} onClick={() => game && void go(game)}>
            {friend ? t("together.askName", { name: nameOf(friend) }) : t(partner.kind === "near" ? "together.showCode" : "together.findSomeone")}
          </UIButton>
        </div>
      </div>
    );
  }

  const asks = online && Boolean(learnerId);
  const way = (art: SvgAssetId, title: string, note: string, onOpen?: () => void) => (
    <li>
      <button
        type="button"
        disabled={!onOpen}
        onClick={onOpen}
        className={themeSystem.card(onOpen ? "interactive" : "default", "flex h-full w-full flex-col items-start gap-2 p-4 text-left disabled:cursor-default")}
      >
        <UIArtIcon id={art} className={`size-12 ${onOpen ? "" : "opacity-50"}`} />
        <span>
          <span className="block text-base font-bold leading-tight text-ink">{title}</span>
          <span className="mt-0.5 block text-sm leading-snug text-muted">{note}</span>
        </span>
      </button>
    </li>
  );
  const section = (id: string, title: string, children: ReactNode) => (
    <section aria-labelledby={id} className="space-y-3">
      <h3 id={id} className="text-lg font-bold leading-tight text-ink">{title}</h3>
      {children}
    </section>
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-7 pb-24 animate-fadeIn">
      {/* One heading on top, never two: with no friends to show, the ways to play are the page. */}
      {asks && <DiscoveryPlaceHeader title={t("together.who")} />}
      {!online && <p className={themeSystem.flash("info")}>{t("together.offFor")}</p>}

      {asks && (
        <section aria-label={t("friends.mine")}>
          {lists ? (
            friends.length ? (
              <ul className="grid grid-cols-3 gap-x-2 gap-y-4 pt-1 sm:grid-cols-5">
                {friends.map((friend) => {
                  const isHere = here.has(friend.relationshipId);
                  return (
                    <li key={friend.relationshipId}>
                      <button
                        type="button"
                        onClick={() => choose({ kind: "friend", friend })}
                        className="w-full rounded-2xl p-1.5 transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 active:scale-95 motion-reduce:transition-none"
                      >
                        <PlayerFace
                          name={nameOf(friend)}
                          avatar={friend.avatarSeed ?? ""}
                          ring={isHere ? "here" : "none"}
                          note={isHere ? t("friends.onlineFriends.online") : undefined}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-base text-muted">{t("friends.askParent")}</p>
          ) : friendsError ? (
            <div className="space-y-2">
              <p role="alert" className={themeSystem.flash("error")}>{friendsError}</p>
              <UIButton variant="secondary" onClick={() => void load()}>{t("friends.tryAgain")}</UIButton>
            </div>
          ) : (
            <div className="flex justify-center py-6"><UISpinner size="md" label={t("friends.loading")} /></div>
          )}
        </section>
      )}

      {(online || rebus) && section("together-ways", t(asks ? "together.otherWays" : "together.ways"), (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {rebus && way("discovery-rebus-rush", t("together.onePhone"), t("together.onePhoneNote"), () => { playSound("pop"); onOnePhone(); })}
          {online && way("kit-camera", t("together.near"), t("together.nearNote"), () => choose({ kind: "near" }))}
          {asks && myAge !== "hidden" && way("kit-globe", t("together.myAge"), t(myAge === "on" ? "together.myAgeNote" : "together.myAgeAsk"), myAge === "on" ? () => choose({ kind: "myAge" }) : undefined)}
          {online && way("kit-letters", t("together.code"), t("together.codeNote"), () => { playSound("pop"); onCode(); })}
        </ul>
      ))}
    </div>
  );
}
