import { Rating, UserProfile, VocabEntry, WordProgress } from '../types';

export function getTodayStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getTodayStr(dt);
}

/**
 * Evaluates a review with FSRS-inspired stability & user-specified intervals:
 * - 'again' (Chưa thuộc): review again immediately (0 days), lowers stability, flags Leech if wrongCount >= 2.
 * - 'good' (Tạm ổn): +2 days interval.
 * - 'easy' (Đã thuộc): +5 days on first mastery, scales exponentially with stability on subsequent reviews.
 */
export function evaluateWordReview(
  existing: WordProgress | undefined,
  wordId: number,
  rating: Rating,
  today = getTodayStr()
): WordProgress {
  const prev: WordProgress = existing ?? {
    wordId,
    srsLevel: 0,
    intervalDays: 0,
    stability: 1,
    difficulty: 5,
    nextReview: today,
    lastReviewed: today,
    correctCount: 0,
    wrongCount: 0,
    isLeech: false,
  };

  if (rating === 'again') {
    const wrongCount = prev.wrongCount + 1;
    return {
      ...prev,
      srsLevel: 0,
      intervalDays: 0,
      stability: Math.max(0.5, prev.stability * 0.5),
      difficulty: Math.min(10, prev.difficulty + 1.2),
      nextReview: today,
      lastReviewed: today,
      wrongCount,
      isLeech: wrongCount >= 2 && wrongCount > prev.correctCount,
    };
  }

  if (rating === 'good') {
    const intervalDays = 2;
    const srsLevel = Math.max(1, prev.srsLevel);
    return {
      ...prev,
      srsLevel,
      intervalDays,
      stability: Math.max(2, prev.stability * 1.2),
      difficulty: Math.max(1, prev.difficulty - 0.2),
      nextReview: addDays(today, intervalDays),
      lastReviewed: today,
      correctCount: prev.correctCount + 1,
      isLeech: prev.wrongCount >= 3 && prev.wrongCount > prev.correctCount + 1,
    };
  }

  // 'easy' -> +5 days base, scaling cleanly with SRS level
  const nextLevel = Math.min(8, prev.srsLevel + 1);
  const intervalDays =
    prev.srsLevel === 0
      ? 5
      : prev.srsLevel === 1
      ? 5
      : Math.min(90, Math.round(Math.max(5, prev.intervalDays) * (1.8 + Math.max(0, 10 - prev.difficulty) * 0.08)));

  return {
    ...prev,
    srsLevel: nextLevel,
    intervalDays,
    stability: Math.max(5, intervalDays),
    difficulty: Math.max(1, prev.difficulty - 0.5),
    nextReview: addDays(today, intervalDays),
    lastReviewed: today,
    correctCount: prev.correctCount + 1,
    isLeech: false,
  };
}

/**
 * Interleaved Priority Queue for addictive Flow State (~80-85% success zone):
 * Mixes due SRS reviews (highest urgency/frequency) + new high-frequency words + confidence boosters.
 */
export function buildStudySession(
  vocab: VocabEntry[],
  progress: Record<number, WordProgress>,
  options: {
    limit?: number;
    topic?: string;
    minFreq?: number;
    mode?: 'smart' | 'due' | 'new' | 'leech';
  } = {}
): VocabEntry[] {
  const today = getTodayStr();
  const limit = options.limit ?? 15;

  const filtered = vocab.filter((v) => {
    if (options.topic && options.topic !== 'all' && v.topic !== options.topic) return false;
    if (options.minFreq && v.frequency < options.minFreq) return false;
    return true;
  });

  const dueWords: VocabEntry[] = [];
  const newWords: VocabEntry[] = [];
  const leechWords: VocabEntry[] = [];
  const masteredWords: VocabEntry[] = [];

  for (const w of filtered) {
    const p = progress[w.id];
    if (!p) {
      newWords.push(w);
    } else if (p.isLeech) {
      leechWords.push(w);
    } else if (p.nextReview <= today) {
      dueWords.push(w);
    } else {
      masteredWords.push(w);
    }
  }

  // Always prioritize higher frequency first (Pareto 80/20)
  const sortByFreq = (a: VocabEntry, b: VocabEntry) => b.frequency - a.frequency || a.id - b.id;
  dueWords.sort(sortByFreq);
  newWords.sort(sortByFreq);
  leechWords.sort(sortByFreq);

  if (options.mode === 'leech') return leechWords.slice(0, limit);
  if (options.mode === 'due') return [...leechWords, ...dueWords].slice(0, limit);
  if (options.mode === 'new') return newWords.slice(0, limit);

  // Smart Interleaved Mix: leeches + due reviews + new high-freq + 1-2 confidence boosters
  const session: VocabEntry[] = [];
  const pushUnique = (item: VocabEntry) => {
    if (!session.some((s) => s.id === item.id)) session.push(item);
  };

  for (const w of leechWords.slice(0, Math.ceil(limit * 0.25))) pushUnique(w);
  for (const w of dueWords.slice(0, Math.ceil(limit * 0.55))) pushUnique(w);
  for (const w of newWords) {
    if (session.length >= limit - (masteredWords.length > 0 ? 1 : 0)) break;
    pushUnique(w);
  }
  if (masteredWords.length > 0 && session.length < limit) {
    const booster = masteredWords[Math.floor(Math.random() * masteredWords.length)];
    pushUnique(booster);
  }
  for (const w of [...dueWords, ...newWords, ...masteredWords]) {
    if (session.length >= limit) break;
    pushUnique(w);
  }

  return session;
}

export interface ReadinessStats {
  totalWords: number;
  studiedCount: number;
  masteredCount: number;
  learningCount: number;
  leechCount: number;
  dueTodayCount: number;
  vipTotal: number;
  vipMastered: number;
  coreTotal: number;
  coreMastered: number;
  readinessPercent: number; // Frequency-weighted %
  avgWordsPerDay: number;
  estimatedDaysToPass: number | null; // Days to reach 75% readiness
  level: number;
  levelTitle: string;
  xpInLevel: number;
  xpForNextLevel: number;
}

export function calculateReadinessStats(vocab: VocabEntry[], user: UserProfile): ReadinessStats {
  const today = getTodayStr();
  let totalWeight = 0;
  let earnedWeight = 0;

  let studiedCount = 0;
  let masteredCount = 0;
  let learningCount = 0;
  let leechCount = 0;
  let dueTodayCount = 0;

  let vipTotal = 0;
  let vipMastered = 0;
  let coreTotal = 0;
  let coreMastered = 0;

  for (const w of vocab) {
    const weight = w.frequency;
    totalWeight += weight;

    if (w.frequency >= 5) vipTotal += 1;
    if (w.frequency >= 3) coreTotal += 1;

    const p = user.progress[w.id];
    if (p) {
      studiedCount += 1;
      if (p.isLeech) leechCount += 1;
      if (p.nextReview <= today) dueTodayCount += 1;

      const masteryFactor =
        p.srsLevel >= 2 ? 1 : p.srsLevel === 1 ? 0.65 : 0.25;
      earnedWeight += weight * masteryFactor;

      if (p.srsLevel >= 1) {
        masteredCount += 1;
        if (w.frequency >= 5) vipMastered += 1;
        if (w.frequency >= 3) coreMastered += 1;
      } else {
        learningCount += 1;
      }
    }
  }

  const readinessPercent = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 1000) / 10 : 0;

  // Estimate average pace from last 14 active days
  const historyEntries = Object.values(user.history);
  const recentReviewed = historyEntries
    .slice(-14)
    .reduce((sum, h) => sum + h.reviewed, 0);
  const activeDays = Math.max(1, Math.min(14, historyEntries.length));
  const avgWordsPerDay = historyEntries.length > 0 ? Math.max(5, Math.round(recentReviewed / activeDays)) : user.dailyGoal;

  // Target: 75% frequency-weighted readiness (~850 effective points)
  const targetWeight = totalWeight * 0.75;
  let estimatedDaysToPass: number | null = 0;
  if (readinessPercent < 75) {
    const remainingWeight = Math.max(0, targetWeight - earnedWeight);
    // Average word frequency weight is ~1.95
    estimatedDaysToPass = Math.max(1, Math.ceil(remainingWeight / (avgWordsPerDay * 1.4)));
  }

  const level = Math.floor(user.xp / 250) + 1;
  const xpInLevel = user.xp % 250;
  const xpForNextLevel = 250;

  const titles = [
    'Mèo Tập Sự N5',
    'Mèo Chăm Chỉ N4',
    'Mèo Học Giả N3',
    'Mèo Bậc Thầy Kanji',
    'Đại Sư JLPT N3',
  ];
  const levelTitle = titles[Math.min(titles.length - 1, Math.floor((level - 1) / 3))];

  return {
    totalWords: vocab.length,
    studiedCount,
    masteredCount,
    learningCount,
    leechCount,
    dueTodayCount,
    vipTotal,
    vipMastered,
    coreTotal,
    coreMastered,
    readinessPercent,
    avgWordsPerDay,
    estimatedDaysToPass,
    level,
    levelTitle,
    xpInLevel,
    xpForNextLevel,
  };
}

export function updateStreakAndHistory(user: UserProfile, xpGain: number, reviewedDelta = 1): UserProfile {
  const today = getTodayStr();
  const yesterday = addDays(today, -1);

  let streak = user.streak;
  let streakFreezes = user.streakFreezes;

  if (user.lastStudyDate === today) {
    // Already studied today
  } else if (user.lastStudyDate === yesterday) {
    streak += 1;
    if (streak % 7 === 0) {
      streakFreezes += 1; // Reward a streak freeze every 7 days!
    }
  } else if (user.lastStudyDate !== null) {
    // Missed at least 1 day: consume Streak Freeze if missed only 1 day and has shield
    const twoDaysAgo = addDays(today, -2);
    if (user.lastStudyDate === twoDaysAgo && streakFreezes > 0) {
      streakFreezes -= 1;
      streak += 1;
    } else {
      streak = 1;
    }
  } else {
    streak = 1;
  }

  const longestStreak = Math.max(user.longestStreak, streak);
  const prevDay = user.history[today] ?? { date: today, reviewed: 0, xpEarned: 0 };

  const prevQuests =
    user.quests.date === today
      ? user.quests
      : { date: today, cardsReviewed: 0, quizCorrect: 0, typingCorrect: 0, claimedIds: [] };

  return {
    ...user,
    xp: user.xp + xpGain,
    streak,
    longestStreak,
    streakFreezes,
    lastStudyDate: today,
    history: {
      ...user.history,
      [today]: {
        date: today,
        reviewed: prevDay.reviewed + reviewedDelta,
        xpEarned: prevDay.xpEarned + xpGain,
      },
    },
    quests: prevQuests,
  };
}
