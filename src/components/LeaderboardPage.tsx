import React, { useCallback, useEffect, useState } from "react";
import { Check, Crown, Globe2, LockKeyhole, RefreshCw, UserRoundPlus, Users } from "lucide-react";

import { SvgAsset } from "../assets/svg";
import {
  LeaderboardAPI,
  type CheersFrom,
  type LeaderboardPrivacy,
  type LeaderboardRow,
  type WeeklyLeaderboard,
} from "../lib/leaderboardApi";
import { currentLanguage, translate } from "../lib/i18n";
import { isPicked, nicknameChoices } from "../lib/nicknames";
import { ApiError, usePermissions } from "../lib/sync";
import { themeSystem } from "../lib/themeSystem";
import { useFamilyLearners } from "../lib/useFamilyLearners";
import { playSound } from "../utils/audio";
import { LearnerChips } from "./friends/LearnerChips";
import { NicknamePicker, nicknameOk } from "./friends/NicknamePicker";
import {
  UIArtIcon,
  UIAvatar,
  UIBadge,
  UIButton,
  UICard,
  UIFlashMessage,
  UIModal,
  UIPageLoader,
  UISpinner,
} from "./ui";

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

const starsText = (count: number) => translate("leaderboard.stars", { count });

/** One line on what the next place takes — the reason to play one more round. */
const nextStep = (rows: readonly LeaderboardRow[], me: LeaderboardRow): string => {
  if (me.rank === 1) return translate("leaderboard.firstPlace");
  const ahead = rows.find((row) => row.rank === me.rank - 1);
  if (ahead) return translate("leaderboard.toPass", { count: ahead.weeklyStars - me.weeklyStars + 1, name: ahead.nickname });
  const last = [...rows].filter((row) => !row.isYou).pop();
  return last ? translate("leaderboard.toTop", { count: last.weeklyStars - me.weeklyStars + 1, n: last.rank }) : "";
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
              <UIAvatar name={row.nickname} seed={row.avatarSeed ?? undefined} size={rank === 1 ? "lg" : "md"} decorative />
            </div>
          </div>
          <p className="mt-2 w-full truncate text-sm font-bold text-ink">{row.isYou ? translate("leaderboard.you") : row.nickname}</p>
          <p className="text-xs font-semibold tabular-nums text-muted">{starsText(row.weeklyStars)}</p>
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
    <UIAvatar name={row.nickname} seed={row.avatarSeed ?? undefined} size="sm" decorative />
    <div className="min-w-0 flex-1">
      <p className="truncate font-bold text-ink">{row.isYou ? translate("leaderboard.you") : row.nickname}</p>
      {row.isYou && <p className="truncate text-xs font-semibold text-violet-700 dark:text-violet-300">{row.nickname}</p>}
    </div>
    <span className="shrink-0 font-bold tabular-nums text-ink">{starsText(row.weeklyStars)}</span>
  </li>
);

export interface LeaderboardPageProps {
  /** Friends holds adding, removing and what friends can see; the board only links to it. */
  onOpenFriends(): void;
}

export const LeaderboardPage: React.FC<LeaderboardPageProps> = ({ onOpenFriends }) => {
  const { can } = usePermissions();
  const canConsent = can("leaderboard:consent");
  const canManage = can("buddy:manage");
  const { learners, learner: selectedLearner, learnerId, loading: loadingLearners, error: learnersError, choose } = useFamilyLearners();
  const [privacy, setPrivacy] = useState<LeaderboardPrivacy | null>(null);
  const [board, setBoard] = useState<WeeklyLeaderboard | null>(null);
  const [publicBoard, setPublicBoard] = useState<WeeklyLeaderboard | null>(null);
  const [boardScope, setBoardScope] = useState<"buddies" | "public">("buddies");
  const [friendCount, setFriendCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<"join" | "leave" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [nickname, setNickname] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [cheersFrom, setCheersFrom] = useState<CheersFrom>("buddies");
  const [showAll, setShowAll] = useState(false);

  const openJoin = () => {
    const current = privacy?.nickname;
    // Strangers only ever see a picked name.
    setNickname(current && isPicked(current) ? current : nicknameChoices(1)[0]);
    setCheersFrom(privacy?.cheersFrom ?? "buddies");
    setConfirmed(false);
    setJoining(true);
  };

  const loadBoard = useCallback(async (target: string, quiet = false, signal?: AbortSignal) => {
    if (!target) return;
    quiet ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const [nextPrivacy, nextBoard, nextPublicBoard, nextFriends] = await Promise.all([
        LeaderboardAPI.privacy(target, signal),
        LeaderboardAPI.weekly(target, signal),
        LeaderboardAPI.publicWeekly(target, signal),
        LeaderboardAPI.friends(target, signal),
      ]);
      // Answered after the selector moved on: another child is on screen now.
      if (signal?.aborted) return;
      setPrivacy(nextPrivacy);
      setBoard(nextBoard);
      setPublicBoard(nextPublicBoard);
      setFriendCount(nextFriends.buddies.length);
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
    if (!learnerId) return;
    const controller = new AbortController();
    // Never leave one child's board on screen while another child's private
    // state is loading after the selector changes.
    setPrivacy(null);
    setBoard(null);
    setPublicBoard(null);
    setFriendCount(0);
    void loadBoard(learnerId, false, controller.signal);
    return () => controller.abort();
  }, [learnerId, loadBoard]);

  /** Join or leave the public board; what friends see is on the Friends page. */
  const change = async (next: "join" | "leave") => {
    setBusy(next);
    setError(null);
    try {
      if (next === "join") await LeaderboardAPI.setPrivacy(learnerId, "public", nickname, cheersFrom);
      // Leaving the public board keeps the friends' one.
      else await LeaderboardAPI.setPrivacy(learnerId, "buddies", privacy?.nickname ?? nickname, cheersFrom === "everyone" ? "buddies" : cheersFrom);
      setJoining(false);
      setNotice(translate(next === "join" ? "leaderboard.thisLearnerIsNowIncludedOn" : "leaderboard.leftPublic"));
      if (next === "join") playSound("success");
      await loadBoard(learnerId, true);
    } catch (caught) {
      setError((caught as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  if (loadingLearners) return <UIPageLoader label={translate("leaderboard.loadingBoard")} />;

  if (!learnerId) {
    if (learnersError) return <UIFlashMessage type="error" message={learnersError} />;
    return (
      <div className="mx-auto max-w-5xl py-8">
        <UIFlashMessage type="info" title={translate("leaderboard.noLearnerProfile")} message={translate("leaderboard.addOrSelectALearnerProfile")} />
      </div>
    );
  }

  const activeBoard = boardScope === "public" ? publicBoard : board;
  const participating = boardScope === "public"
    ? privacy?.visibility === "public"
    : privacy?.sharingEnabled === true;
  const switchingLearner = loading && !privacy && learners.length > 0;

  const weekLabel = activeBoard ? translate("leaderboard.valueResetsMonday", { value: friendlyWeek(activeBoard.weekStart, activeBoard.weekEnd) }) : undefined;
  const statusLabel = boardScope === "public"
    ? participating ? translate("leaderboard.includedPublicly") : translate("leaderboard.viewingOnly")
    : translate("leaderboard.friendCount", { count: friendCount });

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
  const noFriends = boardScope === "buddies" && friendCount === 0;
  const podium = rows.length >= 3 && !noFriends;
  const listRows = podium ? rows.filter((row) => row.rank > 3) : rows;
  const shown = listRows.filter((row) => row.rank <= (showAll ? 20 : SHORT_LIST));
  const pinned = me && !shown.includes(me) && !(podium && me.rank <= 3) ? me : null;
  const canOpenMore = listRows.some((row) => row.rank > SHORT_LIST && row.rank <= 20);

  return (
    /* Laid out like Friends and Discovery: the toolbar names the page, one line says what it is, cards below. */
    <div className={`w-full animate-fadeIn pb-6 ${themeSystem.spacing.section}`}>
      <div className="space-y-5">
        <p className="text-sm text-muted sm:text-base">{translate("leaderboard.note")}</p>
        <LearnerChips learners={learners} learnerId={learnerId} label={translate("leaderboard.choosePlayer")} onChoose={choose} />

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
                {refresh}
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
                  {[translate("leaderboard.shared.nickname"), translate("leaderboard.shared.stars"), translate("leaderboard.shared.private")].map((item) => (
                    <li key={item} className="flex items-center gap-2 text-xs font-semibold text-body">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      {item}
                    </li>
                  ))}
                </ul>
                {canConsent ? (
                  <div className="mt-4 flex flex-col justify-center gap-2 rail:flex-row">
                    <UIButton icon={<Users />} onClick={onOpenFriends}>{translate("leaderboard.openFriends")}</UIButton>
                    <UIButton variant="outline" icon={<Globe2 />} onClick={openJoin}>{translate("leaderboard.joinPublic")}</UIButton>
                  </div>
                ) : (
                  <p className="mt-4 rounded-2xl bg-violet-50 p-3 text-sm font-bold text-violet-900 dark:bg-violet-950/40 dark:text-violet-200">
                    {translate("leaderboard.askAParentOrAccountOwner")}
                  </p>
                )}
              </UICard>
            ) : (
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
                <div className={themeSystem.card("default", "space-y-4 p-4 sm:p-5")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-bold leading-tight text-ink">{translate("leaderboard.thisWeek")}</h3>
                    <UIBadge variant={participating ? "success" : "neutral"}>{statusLabel}</UIBadge>
                  </div>

                  {noFriends ? (
                    <div className="flex flex-col items-center px-4 py-6 text-center">
                      <UIArtIcon id="menu-friends" className="size-20" />
                      <h4 className="mt-3 text-lg font-bold text-ink">{translate("leaderboard.noFriendsYet")}</h4>
                      <p className="mt-1 max-w-sm text-sm text-muted">{translate("leaderboard.noFriendsHint")}</p>
                      {canManage && (
                        <UIButton className="mt-4" icon={<UserRoundPlus />} onClick={onOpenFriends}>
                          {translate("leaderboard.addFriends")}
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
                        {me && !noFriends ? (
                          <>
                            <p className="text-3xl font-bold leading-tight tabular-nums text-ink">
                              #{me.rank} <span className="text-base font-semibold text-muted">{translate("leaderboard.ofTotal", { total: total.toLocaleString() })}</span>
                            </p>
                            <p className="mt-0.5 text-sm text-body">{nextStep(rows, me)}</p>
                          </>
                        ) : (
                          <p className="mt-0.5 text-sm text-body">{noFriends ? translate("leaderboard.raceNeedsFriend") : translate("leaderboard.joinToSeePlace")}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {boardScope === "public" && !participating && canConsent && (
                    <UIButton fullWidth icon={<Globe2 />} onClick={openJoin}>{translate("leaderboard.joinPublicLeaderboard")}</UIButton>
                  )}

                  <UIButton variant="secondary" fullWidth icon={<Users />} onClick={onOpenFriends}>{translate("leaderboard.openFriends")}</UIButton>

                  {boardScope === "public" && participating && canConsent && (
                    <UIButton variant="ghost" fullWidth isLoading={busy === "leave"} onClick={() => void change("leave")}>{translate("leaderboard.leavePublic")}</UIButton>
                  )}
                </aside>
              </div>
            )}
          </section>
        )}
      </div>

      <UIModal isOpen={joining} onClose={() => !busy && setJoining(false)} title={translate("leaderboard.joinPublicLeaderboard")} maxWidth="max-w-lg" tone="plain">
        <div className="space-y-5">
          <NicknamePicker value={nickname} onChange={setNickname} pickedOnly />

          {/* Who may cheer: the parent's choice; the server enforces it. */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-ink">{translate("leaderboard.whoCanCheer")}</legend>
            <div className="grid grid-flow-col auto-cols-fr rounded-full bg-surface-muted p-1" role="radiogroup" aria-label={translate("leaderboard.whoCanCheer")}>
              {(["buddies", "everyone", "nobody"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={cheersFrom === option}
                  onClick={() => setCheersFrom(option)}
                  className={`min-h-10 rounded-full px-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${cheersFrom === option ? "bg-violet-600 text-white shadow-sm" : "text-muted hover:text-ink"}`}
                >
                  {translate(`leaderboard.cheers.${option}`)}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted">{translate(`leaderboard.cheersHint.${cheersFrom}`)}</p>
          </fieldset>

          {/* What is shared, said once, right where the parent agrees to it. */}
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-line bg-surface-muted/60 p-4">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-violet-600" />
            <span className="space-y-1 text-sm leading-6">
              <span className="block text-xs text-muted">
                {translate("leaderboard.valueOnlyThisNicknameAvatarWeekly", { value: translate("leaderboard.anySignedInKodaLearnerCan") })}
              </span>
              <span className="block font-semibold text-ink">{translate("leaderboard.iUnderstandThisProfileWillBe")}</span>
            </span>
          </label>
          <div className="flex flex-col-reverse gap-2 rail:flex-row rail:justify-end">
            <UIButton variant="secondary" onClick={() => setJoining(false)} disabled={busy !== null}>{translate("leaderboard.notNow")}</UIButton>
            <UIButton icon={<Globe2 />} isLoading={busy === "join"} disabled={!confirmed || !nicknameOk(nickname, true)} onClick={() => void change("join")}>{translate("leaderboard.confirmPublicSharing")}</UIButton>
          </div>
        </div>
      </UIModal>
    </div>
  );
};
