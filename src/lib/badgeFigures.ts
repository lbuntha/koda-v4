import { useEffect, useState } from "react";
import type { BadgeFigures } from "./badges";
import { EMPTY_STATS, fetchProfileStats, subscribeProfileStats, type ProfileStats } from "./profileStats";
import { loadProgress } from "./learnerProgress";

/**
 * The figures a badge is measured against: the server's profile stats when
 * they have arrived, this device's own progress until then (and offline).
 */
export const badgeFiguresFrom = (stats: ProfileStats): BadgeFigures => {
  const local = loadProgress();
  return {
    xp: stats.totalXp || local.xp || 0,
    longestStreak: stats.longestStreak || local.longestStreak || local.streakDays || 0,
    starsEarned: stats.starsEarned || 0,
  };
};

/** The learner's badge figures, kept current while mounted. */
export const useBadgeFigures = (): BadgeFigures => {
  const [stats, setStats] = useState<ProfileStats>(EMPTY_STATS);
  useEffect(() => {
    let cancelled = false;
    void fetchProfileStats().then((row) => {
      if (!cancelled && row) setStats(row);
    });
    const off = subscribeProfileStats((row) => setStats(row));
    return () => {
      cancelled = true;
      off();
    };
  }, []);
  return badgeFiguresFrom(stats);
};
