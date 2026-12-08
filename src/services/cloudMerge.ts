import { CustomLesson, DailyActivity, UserProfile, WordProgress } from '../types';

/**
 * Merges two UserProfile snapshots (e.g. PC & Phone) without losing studied words,
 * custom lessons, unlocked cats, or daily activity history.
 */
export function mergeUserProfiles(local: UserProfile, cloud: UserProfile): UserProfile {
  const mergedProgress: Record<number, WordProgress> = { ...cloud.progress };
  for (const [key, lp] of Object.entries(local.progress)) {
    const id = Number(key);
    const cp = mergedProgress[id];
    if (!cp) {
      mergedProgress[id] = lp;
      continue;
    }
    const localTouch = lp.correctCount + lp.wrongCount;
    const cloudTouch = cp.correctCount + cp.wrongCount;
    if (
      lp.lastReviewed > cp.lastReviewed ||
      (lp.lastReviewed === cp.lastReviewed && localTouch > cloudTouch) ||
      (lp.lastReviewed === cp.lastReviewed &&
        localTouch === cloudTouch &&
        (lp.nextReview > cp.nextReview || lp.srsLevel > cp.srsLevel))
    ) {
      mergedProgress[id] = lp;
    }
  }

  const mergedHistory: Record<string, DailyActivity> = { ...cloud.history };
  for (const [date, lh] of Object.entries(local.history)) {
    const ch = mergedHistory[date];
    if (!ch) {
      mergedHistory[date] = lh;
    } else {
      mergedHistory[date] = {
        date,
        reviewed: Math.max(lh.reviewed, ch.reviewed),
        xpEarned: Math.max(lh.xpEarned, ch.xpEarned),
      };
    }
  }

  const unlockedCats = Array.from(new Set([...(cloud.unlockedCats ?? []), ...(local.unlockedCats ?? [])]));

  const lessonsById = new Map<string, CustomLesson>();
  for (const l of cloud.customLessons ?? []) lessonsById.set(l.id, l);
  for (const l of local.customLessons ?? []) {
    if (!lessonsById.has(l.id)) lessonsById.set(l.id, l);
  }

  const localUpdated = local.updatedAt ? Date.parse(local.updatedAt) : 0;
  const cloudUpdated = cloud.updatedAt ? Date.parse(cloud.updatedAt) : 0;
  const preferLocalMeta = localUpdated > cloudUpdated;

  const sameQuestDay = local.quests?.date === cloud.quests?.date;
  const mergedQuests = sameQuestDay
    ? {
        date: cloud.quests.date,
        cardsReviewed: Math.max(local.quests.cardsReviewed, cloud.quests.cardsReviewed),
        quizCorrect: Math.max(local.quests.quizCorrect, cloud.quests.quizCorrect),
        typingCorrect: Math.max(local.quests.typingCorrect, cloud.quests.typingCorrect),
        claimedIds: Array.from(new Set([...local.quests.claimedIds, ...cloud.quests.claimedIds])),
      }
    : preferLocalMeta
    ? local.quests
    : cloud.quests;

  return {
    ...(preferLocalMeta ? local : cloud),
    xp: Math.max(local.xp, cloud.xp),
    streak: Math.max(local.streak, cloud.streak),
    longestStreak: Math.max(local.longestStreak, cloud.longestStreak),
    streakFreezes: Math.max(local.streakFreezes, cloud.streakFreezes),
    lastStudyDate:
      !local.lastStudyDate
        ? cloud.lastStudyDate
        : !cloud.lastStudyDate
        ? local.lastStudyDate
        : local.lastStudyDate > cloud.lastStudyDate
        ? local.lastStudyDate
        : cloud.lastStudyDate,
    unlockedCats,
    customLessons: Array.from(lessonsById.values()),
    progress: mergedProgress,
    history: mergedHistory,
    quests: mergedQuests,
    updatedAt: new Date(Math.max(localUpdated, cloudUpdated, Date.now())).toISOString(),
  };
}
