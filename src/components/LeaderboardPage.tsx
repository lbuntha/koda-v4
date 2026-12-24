import { PresenceSettings } from "./friends/PresenceSettings";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, Copy, Crown, Globe2, Link2, LockKeyhole, Pencil, Plus, RefreshCw, Search, ShieldCheck, Shuffle, UserRoundPlus, Users } from "lucide-react";

import { SvgAsset } from "../assets/svg";
import { artAvatarId, artAvatarSeed } from "../lib/avatar";
import {
  Buddy,
  BuddyInvite,
  LeaderboardAPI,
  LeaderboardPrivacy,
  WeeklyLeaderboard,
  type CheersFrom,
} from "../lib/leaderboardApi";
import { ApiError, accessToken, request, usePermissions, useSession } from "../lib/sync";
import { playSound } from "../utils/audio";
import {
  UIAvatar,
  UIBadge,
  UIButton,
  UICard,
  UIDialog,
  UIFlashMessage,
  UIModal,
  UIPageLoader,
  UISpinner,
  UISearchInput,
  UIArtIcon,
} from "./ui";

import { currentLanguage, translate } from "../lib/i18n";
import { levelFromXp } from "../lib/level";
import { themeSystem } from "../lib/themeSystem";
import { hasDigitRun, isPicked, nicknameChoices } from "../lib/nicknames";
import type { LeaderboardRow } from "../lib/leaderboardApi";
interface LearnerChoice {
  id: string;
  displayName: string;
  avatarSeed: string;
}

type LeaderboardAvatarArt = "avatar-fox" | "avatar-mango" | "avatar-penguin" | "avatar-comet" | "avatar-otter";

const avatarArtFor = (name: string): LeaderboardAvatarArt | undefined => {
  const normalized = name.toLocaleLowerCase();
  if (normalized.includes("fox")) return "avatar-fox";
  if (normalized.includes("mango")) return "avatar-mango";
  if (normalized.includes("penguin") || normalized.includes("ngi")) return "avatar-penguin";
  if (normalized.includes("comet") || normalized.includes("blue")) return "avatar-comet";
  if (normalized.includes("otter")) return "avatar-otter";
  return undefined;
};

const leaderboardAvatarSeed = (name: string, stored?: string | null): string | undefined => {
  if (artAvatarId(stored ?? undefined)) return stored ?? undefined;
  const fallback = avatarArtFor(name);
  return fallback ? artAvatarSeed(fallback) : stored ?? undefined;
};

const codePattern = /^KODA-[A-HJ-NP-Z2-9]{6}$/i;

const friendlyWeek = (start: string, end: string): string => {
  const format = new Intl.DateTimeFormat(currentLanguage(), { month: "short", day: "numeric" });
  return `${format.format(new Date(`${start}T12:00:00`))} – ${format.format(new Date(`${end}T12:00:00`))}`;
};

/** The podium's three places: violet, indigo, pink — never gold (no yellow in Koda). */
const PODIUM = {
  1: { crown: "bg-violet-600 text-white", step: "h-20 bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-200" },
  2: { crown: "bg-indigo-500 text-white", step: "h-14 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200" },
  3: { crown: "bg-pink-500 text-white", step: "h-10 bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-200" },
} as const;

/** The list shows the top ten, or twenty when opened; your own row is always shown. */
const SHORT_LIST = 10;

const xpText = (xp: number) => translate("leaderboard.xpValue", { value: xp.toLocaleString() });

/** One line on what the next place takes — the reason to play one more round. */
const nextStep = (rows: readonly LeaderboardRow[], me: LeaderboardRow): string => {
  if (me.rank === 1) return translate("leaderboard.firstPlace");
  const ahead = rows.find((row) => row.rank === me.rank - 1);
  if (ahead) return translate("leaderboard.toPass", { xp: (ahead.weeklyXp - me.weeklyXp + 1).toLocaleString(), name: ahead.nickname });
  const last = [...rows].filter((row) => !row.isYou).pop();
  return last ? translate("leaderboard.toTop", { xp: (last.weeklyXp - me.weeklyXp + 1).toLocaleString(), n: last.rank }) : "";
};

const Podium: React.FC<{ rows: readonly LeaderboardRow[] }> = ({ rows }) => (
  <ol aria-label={translate("leaderboard.topThree")} className="mx-auto grid w-full max-w-md grid-cols-3 items-end gap-2 pt-2 sm:gap-4">
    {[2, 1, 3].map((rank) => {
      const row = rows.find((r) => r.rank === rank);
      if (!row) return <li key={rank} aria-hidden="true" />;
      const tone = PODIUM[rank as 1 | 2 | 3];
      return (
        <li key={rank} className="flex min-w-0 flex-col items-center text-center">
          <div className="relative">
            <span className={`absolute -top-3 left-1/2 z-10 flex size-6 -translate-x-1/2 items-center justify-center rounded-full ring-2 ring-surface ${tone.crown}`}>
              <Crown className="size-3.5" aria-hidden="true" />
            </span>
            <div className={`rounded-full ${row.isYou ? "ring-4 ring-violet-300 dark:ring-violet-700" : ""}`}>
              <UIAvatar name={row.nickname} seed={leaderboardAvatarSeed(row.nickname, row.avatarSeed)} size={rank === 1 ? "lg" : "md"} decorative />
            </div>
          </div>
          <p className="mt-2 w-full truncate text-sm font-bold text-ink">{row.isYou ? translate("leaderboard.you") : row.nickname}</p>
          <p className="text-xs font-semibold tabular-nums text-muted">{xpText(row.weeklyXp)}</p>
          <div
            className={`mt-2 flex w-full items-start justify-center rounded-t-2xl pt-1.5 text-xl font-bold tabular-nums ${tone.step}`}
            aria-label={translate("leaderboard.rankRank", { rank })}
          >
            {rank}
          </div>
        </li>
      );
    })}
  </ol>
);

const RankRow: React.FC<{ row: LeaderboardRow }> = ({ row }) => (
  <li className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${row.isYou ? "bg-violet-50 ring-1 ring-violet-300 dark:bg-violet-950/40 dark:ring-violet-700" : ""}`}>
    <span className="w-7 shrink-0 text-center text-sm font-bold tabular-nums text-muted" aria-label={translate("leaderboard.rankRank", { rank: row.rank })}>
      {row.rank}
    </span>
    <UIAvatar name={row.nickname} seed={leaderboardAvatarSeed(row.nickname, row.avatarSeed)} size="sm" decorative />
    <div className="min-w-0 flex-1">
      <p className="truncate font-bold text-ink">{row.isYou ? translate("leaderboard.you") : row.nickname}</p>
      {row.isYou && <p className="truncate text-xs font-semibold text-violet-700 dark:text-violet-300">{row.nickname}</p>}
    </div>
    <span className="shrink-0 font-bold tabular-nums text-ink">{xpText(row.weeklyXp)}</span>
  </li>
);

export interface LeaderboardPageProps {
  /** The signed-in learner's lifetime XP — shown so a fresh week never reads as lost progress. */
  lifetimeXp?: number;
  /**
   * Inside Friends: the page's own title becomes a section heading and the
   * board takes the column it is in, rather than a centred page of its own.
   */
  embedded?: { title: string };
}

export const LeaderboardPage: React.FC<LeaderboardPageProps> = ({ lifetimeXp = 0, embedded }) => {
  const session = useSession();
  const { can } = usePermissions();
  const canConsent = can("leaderboard:consent");
  const canManage = can("buddy:manage");
  const [learners, setLearners] = useState<LearnerChoice[]>([]);
  const [learnerId, setLearnerId] = useState(session?.learnerId ?? "");
  const [privacy, setPrivacy] = useState<LeaderboardPrivacy | null>(null);
  const [board, setBoard] = useState<WeeklyLeaderboard | null>(null);
  const [publicBoard, setPublicBoard] = useState<WeeklyLeaderboard | null>(null);
  const [boardScope, setBoardScope] = useState<"buddies" | "public">("buddies");
  const [buddies, setBuddies] = useState<Buddy[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [nickname, setNickname] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [consentVisibility, setConsentVisibility] = useState<"buddies" | "public">("buddies");
  const [cheersFrom, setCheersFrom] = useState<CheersFrom>("buddies");
  /** Six picked names to choose from; shuffled on demand. */
  const [choices, setChoices] = useState<string[]>(() => nicknameChoices(6));
  /** Buddies only: the parent may type a name instead (buddies are known people). */
  const [typing, setTyping] = useState(false);
  const [invite, setInvite] = useState<BuddyInvite | null>(null);
  const [buddyCode, setBuddyCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [removing, setRemoving] = useState<Buddy | null>(null);
  const [blocking, setBlocking] = useState<Buddy | null>(null);
  const [buddySearch, setBuddySearch] = useState("");
  const [manageOpen, setManageOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!consentOpen) return;
    const current = privacy?.nickname ?? "";
    const fresh = nicknameChoices(6);
    setChoices(isPicked(current) && !fresh.includes(current) ? [current, ...fresh.slice(0, 5)] : fresh);
    setTyping(Boolean(current) && !isPicked(current));
    setNickname(current || fresh[0]);
    setCheersFrom(privacy?.cheersFrom ?? "buddies");
    // Opening the sheet is the only moment these reset; switching audience inside it keeps them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consentOpen]);

  // Strangers only ever see a picked name: Public leaves typing mode.
  useEffect(() => {
    if (consentVisibility !== "public") return;
    setTyping(false);
    setNickname((name) => (isPicked(name) ? name : choices[0]));
  }, [consentVisibility, choices]);

  const selectedLearner = useMemo(
    () => learners.find((learner) => learner.id === learnerId),
    [learnerId, learners],
  );

  const loadLearners = useCallback(async () => {
    const token = await accessToken();
    const response = await request<{ learners: LearnerChoice[] }>("/learners", { token });
    setLearners(response.learners);
    if (response.learners.length === 0) setLoading(false);
    setLearnerId((current) => {
      if (session?.learnerId) return session.learnerId;
      return response.learners.some((learner) => learner.id === current)
        ? current
        : (response.learners[0]?.id ?? "");
    });
  }, [session?.learnerId]);

  const loadBoard = useCallback(async (target: string, quiet = false, signal?: AbortSignal) => {
    if (!target) return;
    quiet ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const [nextPrivacy, nextBoard, nextPublicBoard, nextBuddies] = await Promise.all([
        LeaderboardAPI.privacy(target, signal),
        LeaderboardAPI.weekly(target, signal),
        LeaderboardAPI.publicWeekly(target, signal),
        LeaderboardAPI.buddies(target, signal),
      ]);
      // Answered after the selector moved on: another child is on screen now.
      if (signal?.aborted) return;
      setPrivacy(nextPrivacy);
      setBoard(nextBoard);
      setPublicBoard(nextPublicBoard);
      setBuddies(nextBuddies);
      setNickname(nextPrivacy.nickname ?? "");
    } catch (caught) {
      if (!signal?.aborted) setError((caught as ApiError).message);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    void loadLearners().catch((caught) => {
      setError((caught as ApiError).message);
      setLoading(false);
    });
  }, [loadLearners]);

  useEffect(() => {
    if (!learnerId) return;
    const controller = new AbortController();
    // Never leave one child's board on screen while another child's private
    // state is loading after the selector changes.
    setPrivacy(null);
    setBoard(null);
    setPublicBoard(null);
    setBuddies([]);
    void loadBoard(learnerId, false, controller.signal);
    return () => controller.abort();
  }, [learnerId, loadBoard]);

  const trimmed = nickname.trim();
  const nicknameOk =
    trimmed.length >= 2 && !trimmed.includes("@") && !hasDigitRun(trimmed) && (consentVisibility !== "public" || isPicked(trimmed));

  const enableSharing = async () => {
    if (!learnerId || !confirmed || !nicknameOk) return;
    setBusy("consent");
    setError(null);
    try {
      await LeaderboardAPI.setPrivacy(learnerId, consentVisibility, nickname.trim(), consentVisibility === "buddies" && cheersFrom === "everyone" ? "buddies" : cheersFrom);
      setConsentOpen(false);
      setConfirmed(false);
      setNotice(
        consentVisibility === "public"
          ? translate("leaderboard.thisLearnerIsNowIncludedOn")
          : translate("leaderboard.leaderboardSharingIsOnForApproved"),
      );
      playSound("success");
      await loadBoard(learnerId, true);
    } catch (caught) {
      setError((caught as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  const stopSharing = async () => {
    if (!learnerId) return;
    setBusy("privacy");
    try {
      await LeaderboardAPI.setPrivacy(learnerId, "private");
      setNotice(translate("leaderboard.sharingStoppedThisLearnerDisappearedFrom"));
      await loadBoard(learnerId, true);
    } catch (caught) {
      setError((caught as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  const createCode = async () => {
    if (!learnerId) return;
    setBusy("invite");
    setError(null);
    try {
      setInvite(await LeaderboardAPI.createInvite(learnerId));
      setCopied(false);
    } catch (caught) {
      setError((caught as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  const addBuddy = async () => {
    if (!learnerId || !codePattern.test(buddyCode.trim())) return;
    setBusy("accept");
    setError(null);
    try {
      await LeaderboardAPI.acceptInvite(learnerId, buddyCode);
      setBuddyCode("");
      setNotice(translate("leaderboard.buddyAddedSharingRemainsASeparate"));
      await loadBoard(learnerId, true);
    } catch (caught) {
      setError((caught as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  const removeBuddy = async (buddy: Buddy, block = false) => {
    if (!learnerId) return;
    setBusy(`${block ? "block" : "remove"}:${buddy.relationshipId}`);
    try {
      if (block) await LeaderboardAPI.blockBuddy(learnerId, buddy.relationshipId);
      else await LeaderboardAPI.removeBuddy(learnerId, buddy.relationshipId);
      setNotice(block ? translate("leaderboard.buddyBlockedAndRemoved") : translate("leaderboard.buddyRemoved"));
      await loadBoard(learnerId, true);
    } catch (caught) {
      setError((caught as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  const copyInvite = async () => {
    if (!invite?.code) return;
    await navigator.clipboard?.writeText(invite.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (loading && !privacy && learners.length === 0) return <UIPageLoader label={translate("leaderboard.loadingBuddyLeaderboard")} />;

  if (!learnerId) {
    return (
      <div className="mx-auto max-w-5xl py-8">
        <UIFlashMessage type="info" title={translate("leaderboard.noLearnerProfile")} message={translate("leaderboard.addOrSelectALearnerProfile")} />
      </div>
    );
  }

  const sharedCount = buddies.filter((buddy) => buddy.sharingEnabled).length;
  const activeBoard = boardScope === "public" ? publicBoard : board;
  const filteredBuddies = buddies.filter((buddy) =>
    (buddy.nickname ?? translate("leaderboard.privateBuddy")).toLocaleLowerCase().includes(buddySearch.trim().toLocaleLowerCase()),
  );
  const participating = boardScope === "public"
    ? privacy?.visibility === "public"
    : privacy?.sharingEnabled === true;
  const switchingLearner = loading && !privacy && learners.length > 0;

  const weekLabel = activeBoard ? translate("leaderboard.valueResetsMonday", { value: friendlyWeek(activeBoard.weekStart, activeBoard.weekEnd) }) : undefined;
  const statusLabel = boardScope === "public"
    ? participating ? translate("leaderboard.includedPublicly") : translate("leaderboard.viewingOnly")
    : translate("leaderboard.sharingWithSharedcountValue", { sharedCount: sharedCount, value: sharedCount === 1 ? translate("leaderboard.buddy") : translate("leaderboard.buddies2") });

  const refresh = (
    <UIButton
      variant="ghost"
      size="icon"
      icon={<RefreshCw className={refreshing ? "animate-spin" : ""} />}
      onClick={() => void loadBoard(learnerId, true)}
      disabled={refreshing}
      aria-label={translate("leaderboard.refreshLeaderboard")}
    />
  );

  const rows = activeBoard?.rows ?? [];
  const me = rows.find((row) => row.isYou);
  const total = activeBoard?.total || rows.length;
  const noBuddies = boardScope === "buddies" && buddies.length === 0;
  const podium = rows.length >= 3 && !noBuddies;
  const listRows = podium ? rows.filter((row) => row.rank > 3) : rows;
  const shown = listRows.filter((row) => row.rank <= (showAll ? 20 : SHORT_LIST));
  const pinned = me && !shown.includes(me) && !(podium && me.rank <= 3) ? me : null;
  const canOpenMore = listRows.some((row) => row.rank > SHORT_LIST && row.rank <= 20);

  return (
    /* Laid out like Friends and Discovery: the toolbar names the page, one line says what it is, cards below. */
    <div className={embedded ? "space-y-4" : `w-full animate-fadeIn pb-6 ${themeSystem.spacing.section}`}>
      <div className={embedded ? "space-y-4" : "space-y-5"}>
        {embedded ? (
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold leading-tight text-ink">{embedded.title}</h2>
            {refresh}
          </div>
        ) : (
          <p className="text-sm text-muted sm:text-base">{translate("leaderboard.note")}</p>
        )}

        {learners.length > 1 && !session?.learnerId && !manageOpen && (
          // One tap to switch whose board this is; the selected child is the filled chip.
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={translate("leaderboard.choosePlayer")}>
            {learners.map((learner) => {
              const selected = learner.id === learnerId;
              return (
                <button
                  key={learner.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setLearnerId(learner.id)}
                  className={`flex min-h-11 items-center gap-2 rounded-full border-2 py-1 pl-1 pr-4 text-sm font-black transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300/60 ${selected ? "border-indigo-600 bg-indigo-600 text-white" : "border-line bg-surface text-ink hover:border-indigo-300"}`}
                >
                  <UIAvatar name={learner.displayName} seed={learner.avatarSeed} size="sm" decorative />
                  <span className="max-w-[9rem] truncate">{learner.displayName}</span>
                </button>
              );
            })}
          </div>
        )}

        {learnerId && canConsent && session && ["owner", "parent", "student"].includes(session.role) && (
          <PresenceSettings key={learnerId} learner={learnerId} />
        )}

        {error && <UIFlashMessage type="error" title={translate("leaderboard.couldnTUpdateTheLeaderboard")} message={error} onClose={() => setError(null)} />}
        {notice && <UIFlashMessage type="success" message={notice} onClose={() => setNotice(null)} />}

        {switchingLearner ? (
          <UICard className="flex min-h-48 items-center justify-center p-5" aria-live="polite">
            <div className="flex flex-col items-center gap-3 text-center">
              <UISpinner size="md" label={translate("leaderboard.loadingValueLeaderboard", { value: selectedLearner?.displayName ?? translate("leaderboard.player") })} />
              <p className="text-sm font-bold text-muted">
                {translate("leaderboard.loadingValue", { value: selectedLearner?.displayName ?? translate("leaderboard.player") })}
              </p>
            </div>
          </UICard>
        ) : manageOpen ? (
          <section className="space-y-4" aria-labelledby="manage-buddies-title">
            <div className="flex items-center gap-2">
              <UIButton variant="ghost" size="icon" icon={<ChevronLeft />} aria-label={translate("leaderboard.backToLeaderboard")} onClick={() => setManageOpen(false)} />
              <div className="min-w-0">
                <h2 id="manage-buddies-title" className="text-xl font-black text-ink">{translate("leaderboard.manageBuddies")}</h2>
                <p className="truncate text-xs font-semibold text-muted">
                  {selectedLearner ? translate("leaderboard.connectionsForDisplayname", { displayName: selectedLearner.displayName }) : translate("leaderboard.privateConnections")}
                </p>
              </div>
            </div>

            <UICard className="space-y-4 p-4">
              {canManage ? (
                <>
                  {invite?.code ? (
                    <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3 dark:border-sky-900 dark:bg-sky-950/40">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-lg font-black tracking-wider text-ink">{invite.code}</span>
                        <UIButton size="sm" icon={copied ? <Check /> : <Copy />} onClick={() => void copyInvite()}>{copied ? translate("leaderboard.copied") : translate("leaderboard.copyCode")}</UIButton>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-muted">{translate("leaderboard.expiresIn15MinutesAndWorks")}</p>
                    </div>
                  ) : (
                    <UIButton fullWidth variant="secondary" icon={<Link2 />} isLoading={busy === "invite"} onClick={() => void createCode()}>
                      {translate("leaderboard.createBuddyCode")}
                    </UIButton>
                  )}
                  <div>
                    <label htmlFor="buddy-code" className="text-sm font-bold text-ink">{translate("leaderboard.enterABuddyCode")}</label>
                    <div className="mt-2 flex gap-2">
                      <input
                        id="buddy-code"
                        value={buddyCode}
                        onChange={(event) => setBuddyCode(event.target.value.toUpperCase())}
                        placeholder={translate("leaderboard.kodaXxxxxx")}
                        maxLength={11}
                        autoCapitalize="characters"
                        className="min-w-0 flex-1 rounded-2xl border-2 border-line bg-surface px-4 py-2.5 font-mono text-base font-black uppercase tracking-wider text-ink outline-none focus:border-indigo-500"
                      />
                      <UIButton icon={<Plus />} isLoading={busy === "accept"} disabled={!codePattern.test(buddyCode.trim())} onClick={() => void addBuddy()}>
                        {translate("leaderboard.addBuddy")}
                      </UIButton>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted">{translate("leaderboard.aParentOrAccountOwnerManages")}</p>
              )}
            </UICard>

            <section aria-label={translate("leaderboard.yourBuddies")} className="space-y-2">
              <h3 className="text-sm font-black text-ink">
                {translate("leaderboard.yourBuddies")} <span className="font-semibold text-muted">· {translate("leaderboard.lengthConnected", { length: buddies.length })}</span>
              </h3>
              {buddies.length > 5 && (
                <UISearchInput label={translate("leaderboard.searchBuddies")} value={buddySearch} onChange={(event) => setBuddySearch(event.target.value)} />
              )}
              {filteredBuddies.length ? filteredBuddies.map((buddy) => (
                <div key={buddy.relationshipId} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                  <UIAvatar name={buddy.nickname ?? translate("leaderboard.privateBuddy")} seed={leaderboardAvatarSeed(buddy.nickname ?? "", buddy.avatarSeed)} size="sm" decorative />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-black text-ink">{buddy.nickname ?? translate("leaderboard.privateBuddy")}</p>
                    <p className="text-xs text-muted">{buddy.sharingEnabled ? translate("leaderboard.sharingLeaderboard") : translate("leaderboard.leaderboardHidden")}</p>
                  </div>
                  {canManage && (
                    <div className="flex shrink-0 gap-1">
                      <button type="button" className="rounded-xl px-2 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40" onClick={() => setRemoving(buddy)}>{translate("leaderboard.remove")}</button>
                      <button type="button" className="rounded-xl px-2 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40" onClick={() => setBlocking(buddy)}>{translate("leaderboard.block")}</button>
                    </div>
                  )}
                </div>
              )) : buddies.length ? (
                <div className="rounded-2xl border border-dashed border-line px-4 py-6 text-center">
                  <Search className="mx-auto h-8 w-8 text-muted" />
                  <p className="mt-2 text-sm font-bold text-ink">{translate("leaderboard.noBuddiesMatchBuddysearch", { buddySearch: buddySearch })}</p>
                  <button type="button" className="mt-2 text-xs font-black text-indigo-600" onClick={() => setBuddySearch("")}>{translate("leaderboard.clearSearch")}</button>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-line px-4 py-6 text-center">
                  <Users className="mx-auto h-8 w-8 text-muted" />
                  <p className="mt-2 text-sm font-bold text-ink">{translate("leaderboard.noBuddiesYet")}</p>
                  <p className="mt-1 text-xs text-muted">{translate("leaderboard.useAOneTimeCodeTo")}</p>
                </div>
              )}
            </section>

            <p className="flex gap-2 text-xs font-semibold leading-5 text-emerald-800 dark:text-emerald-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              {translate("leaderboard.addingABuddyNeverTurnsOn")}
            </p>
          </section>
        ) : (
          <section className="space-y-4" aria-labelledby="weekly-ranking-title">
            <h2 id="weekly-ranking-title" className="sr-only">{translate("leaderboard.thisWeek")}</h2>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid w-full grid-cols-2 rounded-full bg-surface-muted p-1 sm:w-80" role="tablist" aria-label={translate("leaderboard.leaderboardType")}>
                {(["buddies", "public"] as const).map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    role="tab"
                    aria-selected={boardScope === scope}
                    onClick={() => {
                      setBoardScope(scope);
                      setShowAll(false);
                    }}
                    className={`flex min-h-10 items-center justify-center gap-2 rounded-full px-3 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${boardScope === scope ? "bg-violet-600 text-white shadow-sm" : "text-muted hover:text-ink"}`}
                  >
                    {scope === "buddies" ? <Users className="h-4 w-4" /> : <Globe2 className="h-4 w-4" />}{" "}
                    {scope === "buddies" ? translate("leaderboard.buddies") : translate("leaderboard.public")}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {/* The week, here rather than in the header: a phone hides the page header. */}
                {weekLabel && <span className="text-xs font-semibold text-muted">{weekLabel}</span>}
                {!embedded && refresh}
              </div>
            </div>

            {boardScope === "buddies" && !privacy?.sharingEnabled ? (
              <UICard className="p-5 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <LockKeyhole className="h-7 w-7" />
                </span>
                <h3 className="mt-3 text-lg font-bold text-ink">{translate("leaderboard.youRePrivateByDefault")}</h3>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted">{translate("leaderboard.chooseBuddiesOnlyOrPublicNothing")}</p>
                <ul className="mx-auto mt-3 max-w-sm space-y-1 text-left">
                  {[translate("leaderboard.shared.nickname"), translate("leaderboard.shared.xp"), translate("leaderboard.shared.private")].map((item) => (
                    <li key={item} className="flex items-center gap-2 text-xs font-semibold text-body">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      {item}
                    </li>
                  ))}
                </ul>
                {canConsent ? (
                  <div className="mt-4 flex flex-col justify-center gap-2 rail:flex-row">
                    <UIButton icon={<Users />} onClick={() => { setConsentVisibility("buddies"); setConsentOpen(true); }}>{translate("leaderboard.buddiesOnly")}</UIButton>
                    <UIButton variant="outline" icon={<Globe2 />} onClick={() => { setConsentVisibility("public"); setConsentOpen(true); }}>{translate("leaderboard.joinPublic")}</UIButton>
                  </div>
                ) : (
                  <p className="mt-4 rounded-2xl bg-violet-50 p-3 text-sm font-bold text-violet-900 dark:bg-violet-950/40 dark:text-violet-200">
                    {translate("leaderboard.askAParentOrAccountOwner")}
                  </p>
                )}
                <div className="mt-4">
                  <UIButton variant="secondary" icon={<UserRoundPlus />} onClick={() => setManageOpen(true)}>
                    {translate("leaderboard.manageBuddiesLength", { length: buddies.length })}
                  </UIButton>
                </div>
              </UICard>
            ) : (
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
                <div className={themeSystem.card("default", "space-y-4 p-4 sm:p-5")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-bold leading-tight text-ink">{translate("leaderboard.thisWeek")}</h3>
                    <UIBadge variant={participating ? "success" : "neutral"}>{statusLabel}</UIBadge>
                  </div>

                  {noBuddies ? (
                    <div className="flex flex-col items-center px-4 py-6 text-center">
                      <UIArtIcon id="menu-friends" className="size-20" />
                      <h4 className="mt-3 text-lg font-bold text-ink">{translate("leaderboard.noBuddiesYet")}</h4>
                      <p className="mt-1 max-w-sm text-sm text-muted">{translate("leaderboard.noBuddiesHint")}</p>
                      {canManage && (
                        <UIButton className="mt-4" icon={<UserRoundPlus />} onClick={() => setManageOpen(true)}>
                          {translate("leaderboard.addBuddies")}
                        </UIButton>
                      )}
                    </div>
                  ) : rows.length ? (
                    <>
                      {podium && <Podium rows={rows} />}
                      {(shown.length > 0 || pinned) && (
                        <ol className="space-y-1" aria-label={translate("leaderboard.weeklyBoardscopeRankings", { boardScope: boardScope })}>
                          {shown.map((row) => <RankRow key={`${row.rank}:${row.nickname}`} row={row} />)}
                          {pinned && (
                            <>
                              {/* Far down a board of a hundred: the gap, then your own row — always on screen. */}
                              <li className="py-1 text-center text-xs font-bold uppercase tracking-widest text-muted" aria-hidden="true">• • •</li>
                              <RankRow row={pinned} />
                            </>
                          )}
                        </ol>
                      )}
                      {canOpenMore && (
                        <div className="text-center">
                          <button type="button" className="text-sm font-bold text-violet-700 hover:underline dark:text-violet-300" onClick={() => setShowAll((open) => !open)}>
                            {showAll ? translate("leaderboard.showLess") : translate("leaderboard.showTop", { n: 20 })}
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="px-5 py-8 text-center">
                      <SvgAsset id="trophy" size={48} className="mx-auto" />
                      <h4 className="mt-3 font-bold text-ink">{translate("leaderboard.noScoresYetThisWeek")}</h4>
                      <p className="mt-1 text-sm text-muted">{translate("leaderboard.completeALessonToPlaceOn")}</p>
                    </div>
                  )}
                </div>

                <aside className="space-y-4">
                  {/* Your place, whatever the size of the board: "#57 of 100" and what the next place takes. */}
                  <div className="rounded-2xl border-2 border-slate-200 bg-gradient-to-br from-violet-50 to-pink-50 p-4 sm:p-5 dark:border-slate-800 dark:from-violet-950/40 dark:to-pink-950/30">
                    <div className="flex items-start gap-3">
                      <UIArtIcon id="kit-trophy" className="size-14 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-violet-800 dark:text-violet-200">{translate("leaderboard.yourPosition")}</p>
                        {me && !noBuddies ? (
                          <>
                            <p className="text-3xl font-bold leading-tight tabular-nums text-ink">
                              #{me.rank} <span className="text-base font-semibold text-muted">{translate("leaderboard.ofTotal", { total: total.toLocaleString() })}</span>
                            </p>
                            <p className="mt-0.5 text-sm text-body">{nextStep(rows, me)}</p>
                          </>
                        ) : (
                          <p className="mt-0.5 text-sm text-body">{noBuddies ? translate("leaderboard.raceNeedsBuddy") : translate("leaderboard.joinToSeePlace")}</p>
                        )}
                      </div>
                    </div>
                    {/* The board restarts every Monday; a child's own XP never does. Said
                        here, beside the weekly numbers, because a board of zeroes on a
                        Monday morning otherwise reads as lost progress. */}
                    {lifetimeXp > 0 && (
                      <p data-testid="lifetime-xp-note" className="mt-3 border-t border-violet-200/70 pt-3 text-xs font-semibold text-violet-900 dark:border-violet-800 dark:text-violet-200">
                        {translate("leaderboard.lifetimeXpKept", { xp: lifetimeXp.toLocaleString(), level: levelFromXp(lifetimeXp) })}
                      </p>
                    )}
                  </div>

                  {boardScope === "public" && !participating && canConsent && (
                    <UIButton fullWidth icon={<Globe2 />} onClick={() => { setConsentVisibility("public"); setConsentOpen(true); }}>{translate("leaderboard.joinPublicLeaderboard")}</UIButton>
                  )}

                  <UIButton variant="secondary" fullWidth icon={<UserRoundPlus />} onClick={() => setManageOpen(true)}>
                    {translate("leaderboard.manageBuddiesLength", { length: buddies.length })}
                  </UIButton>

                  {canConsent && privacy?.sharingEnabled && (
                    <div className="text-center">
                      <button
                        type="button"
                        className="text-sm font-bold text-indigo-600 hover:underline dark:text-indigo-300"
                        onClick={() => { setConsentVisibility(privacy.visibility === "public" ? "public" : "buddies"); setConsentOpen(true); }}
                      >
                        {translate("leaderboard.changeSharingOption")}
                      </button>
                    </div>
                  )}
                </aside>
              </div>
            )}
          </section>
        )}
      </div>

      <UIModal isOpen={consentOpen} onClose={() => !busy && setConsentOpen(false)} title={translate("leaderboard.chooseLeaderboardSharing")} maxWidth="max-w-lg" tone="plain">
        <div className="space-y-5">
          <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-ink">{translate("leaderboard.whoCanSeeThisLearner")}</legend>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={translate("leaderboard.whoCanSeeThisLearner")}>
            <button
              type="button"
              role="radio"
              aria-checked={consentVisibility === "buddies"}
              onClick={() => { setConsentVisibility("buddies"); setConfirmed(false); }}
              className={`rounded-2xl border-2 p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${consentVisibility === "buddies" ? "border-violet-600 bg-violet-50 dark:bg-violet-950/40" : "border-line bg-surface hover:border-violet-300"}`}
            >
              <UIArtIcon id="menu-users" className="h-6 w-6" />
              <span className="mt-2 block font-bold text-ink">{translate("leaderboard.buddiesOnly")}</span>
              <span className="mt-1 block text-xs leading-5 text-muted">{translate("leaderboard.onlyDirectAcceptedBuddies")}</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={consentVisibility === "public"}
              onClick={() => { setConsentVisibility("public"); setConfirmed(false); }}
              className={`rounded-2xl border-2 p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${consentVisibility === "public" ? "border-violet-600 bg-violet-50 dark:bg-violet-950/40" : "border-line bg-surface hover:border-violet-300"}`}
            >
              <UIArtIcon id="kit-globe" className="h-6 w-6" />
              <span className="mt-2 block font-bold text-ink">{translate("leaderboard.public")}</span>
              <span className="mt-1 block text-xs leading-5 text-muted">{translate("leaderboard.anySignedInKodaLearner")}</span>
            </button>
          </div>
          </fieldset>

          {/* A picked name: what other children see, never a real name. */}
          <fieldset className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <legend className="text-sm font-bold text-ink">{translate("leaderboard.pickName")}</legend>
              {!typing && (
                <button type="button" onClick={() => setChoices(nicknameChoices(6))} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950/40">
                  <Shuffle className="size-3.5" aria-hidden="true" /> {translate("leaderboard.moreNames")}
                </button>
              )}
            </div>
            <p className="text-xs text-muted">{translate("leaderboard.pickNameHint")}</p>
            {typing ? (
              <div>
                <input
                  aria-label={translate("leaderboard.leaderboardNickname")}
                  aria-describedby="nickname-hint"
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  maxLength={24}
                  placeholder={translate("leaderboard.exampleStarfox")}
                  aria-invalid={trimmed.length > 0 && !nicknameOk}
                  className="w-full rounded-2xl border-2 border-line bg-surface px-4 py-3 text-base text-ink outline-none focus:border-violet-500"
                />
                <p id="nickname-hint" className={`mt-1 text-xs ${trimmed && hasDigitRun(trimmed) ? "font-semibold text-rose-600" : "text-muted"}`}>
                  {trimmed && hasDigitRun(trimmed) ? translate("leaderboard.noNumbers") : translate("leaderboard.typedHint")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={translate("leaderboard.pickName")}>
                {choices.map((choice) => {
                  const on = nickname === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setNickname(choice)}
                      className={`flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 px-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${on ? "border-violet-600 bg-violet-600 text-white" : "border-line bg-surface text-ink hover:border-violet-300"}`}
                    >
                      {on && <Check className="size-4 shrink-0" aria-hidden="true" />}
                      <span className="truncate">{choice}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {consentVisibility === "buddies" && (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-bold text-violet-700 hover:underline dark:text-violet-300"
                onClick={() => {
                  setTyping((on) => !on);
                  if (typing) setNickname(choices[0]);
                }}
              >
                {typing ? <Shuffle className="size-3.5" aria-hidden="true" /> : <Pencil className="size-3.5" aria-hidden="true" />}
                {typing ? translate("leaderboard.usePicked") : translate("leaderboard.typeOwn")}
              </button>
            )}
          </fieldset>

          {/* Who may cheer: the parent's choice; the server enforces it. */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-ink">{translate("leaderboard.whoCanCheer")}</legend>
            <div className="grid grid-flow-col auto-cols-fr rounded-full bg-surface-muted p-1" role="radiogroup" aria-label={translate("leaderboard.whoCanCheer")}>
              {(consentVisibility === "public" ? (["buddies", "everyone", "nobody"] as const) : (["buddies", "nobody"] as const)).map((option) => {
                const on = (consentVisibility === "buddies" && cheersFrom === "everyone" ? "buddies" : cheersFrom) === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setCheersFrom(option)}
                    className={`min-h-10 rounded-full px-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${on ? "bg-violet-600 text-white shadow-sm" : "text-muted hover:text-ink"}`}
                  >
                    {translate(`leaderboard.cheers.${option}`)}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted">
              {translate(`leaderboard.cheersHint.${consentVisibility === "buddies" && cheersFrom === "everyone" ? "buddies" : cheersFrom}`)}
            </p>
          </fieldset>

          {/* What is shared, said once, right where the parent agrees to it. */}
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-line bg-surface-muted/60 p-4">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-violet-600" />
            <span className="space-y-1 text-sm leading-6">
              <span className="block text-xs text-muted">
                {translate("leaderboard.valueOnlyThisNicknameAvatarWeekly", { value: consentVisibility === "public" ? translate("leaderboard.anySignedInKodaLearnerCan") : translate("leaderboard.approvedBuddiesCanSee") })}
              </span>
              <span className="block font-semibold text-ink">
                {consentVisibility === "public"
                  ? translate("leaderboard.iUnderstandThisProfileWillBe")
                  : translate("leaderboard.iConfirmThisLearnerMayAppear")}
              </span>
            </span>
          </label>
          <div className="flex flex-col-reverse gap-2 rail:flex-row rail:justify-end">
            {privacy?.sharingEnabled && (
              <UIButton
                variant="ghost"
                className="rail:mr-auto"
                isLoading={busy === "privacy"}
                onClick={() => { setConsentOpen(false); void stopSharing(); }}
              >
                {translate("leaderboard.makePrivate")}
              </UIButton>
            )}
            <UIButton variant="secondary" onClick={() => setConsentOpen(false)} disabled={busy === "consent"}>{translate("leaderboard.notNow")}</UIButton>
            <UIButton icon={consentVisibility === "public" ? <Globe2 /> : <ShieldCheck />} isLoading={busy === "consent"} disabled={!confirmed || !nicknameOk} onClick={() => void enableSharing()}>{consentVisibility === "public" ? translate("leaderboard.confirmPublicSharing") : translate("leaderboard.confirmBuddiesOnly")}</UIButton>
          </div>
        </div>
      </UIModal>

      <UIDialog
        isOpen={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title={translate("leaderboard.removeThisBuddy")}
        description={translate("leaderboard.theyWillDisappearFromBothBuddy")}
        confirmText={translate("leaderboard.removeBuddy")}
        onConfirm={() => removing && void removeBuddy(removing)}
        variant="danger"
      />
      <UIDialog
        isOpen={Boolean(blocking)}
        onClose={() => setBlocking(null)}
        title={translate("leaderboard.blockThisBuddy")}
        description={translate("leaderboard.theyWillBeRemovedImmediatelyAnd")}
        confirmText={translate("leaderboard.blockBuddy")}
        onConfirm={() => blocking && void removeBuddy(blocking, true)}
        variant="danger"
      />
    </div>
  );
};
