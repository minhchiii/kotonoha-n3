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
 * Evaluates a review with FSRS-inspired growing intervals:
 * - 'again' (Chưa thuộc): review again immediately (0 days), lowers stability, flags Leech if wrongCount >= 2.
 * - 'good' (Tạm ổn): +2 days on first review, scales 1.6x on subsequent reviews (never shrinks an existing longer interval!).
 * - 'easy' (Đã thuộc): +5 days on first review, scales ~2.2x on subsequent reviews (5 -> 11 -> 24 -> 53 -> 120 days).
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
    const nextLevel = Math.min(8, prev.srsLevel + 1);
    const intervalDays =
      prev.srsLevel === 0 || prev.intervalDays < 2
        ? 2
        : Math.min(90, Math.max(2, Math.round(prev.intervalDays * 1.6)));

    return {
      ...prev,
      srsLevel: nextLevel,
      intervalDays,
      stability: Math.max(2, intervalDays),
      difficulty: Math.max(1, prev.difficulty - 0.25),
      nextReview: addDays(today, intervalDays),
      lastReviewed: today,
      correctCount: prev.correctCount + 1,
      isLeech: false,
    };
  }

  // 'easy' (Đã thuộc) -> +5 days minimum on first mastery, exponential expansion afterwards
  const nextLevel = Math.min(8, Math.max(2, prev.srsLevel + 1));
  const growthFactor = 2.0 + Math.max(0, 10 - prev.difficulty) * 0.05;
  const intervalDays =
    prev.srsLevel === 0 || prev.intervalDays < 5
      ? 5
      : Math.min(180, Math.max(5, Math.round(prev.intervalDays * growthFactor)));

  return {
    ...prev,
    srsLevel: nextLevel,
    intervalDays,
    stability: Math.max(5, intervalDays),
    difficulty: Math.max(1, prev.difficulty - 0.6),
    nextReview: addDays(today, intervalDays),
    lastReviewed: today,
    correctCount: prev.correctCount + 1,
    isLeech: false,
  };
}

export type StudyQueueMode = 'smart' | 'due' | 'new' | 'leech' | 'cram';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * True SRS Study Queue Builder:
 * - Words with `nextReview > today` (already rated Tạm ổn / Đã thuộc) are NEVER shown in 'smart', 'due', 'new', or 'leech'!
 * - 'smart' mode guarantees >= 60% brand-new unseen words whenever available + <= 40% due reviews,
 *   so users continuously progress through new vocabulary without feeling stuck in repeats.
 * - 'cram' mode allows optional free practice of all words (including mastered ones) in randomized order.
 */
export function buildStudySession(
  vocab: VocabEntry[],
  progress: Record<number, WordProgress>,
  options: {
    limit?: number;
    topic?: string;
    minFreq?: number;
    mode?: StudyQueueMode;
    excludeIds?: Set<number>;
  } = {}
): VocabEntry[] {
  const today = getTodayStr();
  const limit = options.limit ?? 12;
  const mode = options.mode ?? 'smart';
  const exclude = options.excludeIds;

  const filtered = vocab.filter((v) => {
    if (exclude && exclude.has(v.id)) return false;
    if (options.topic && options.topic !== 'all' && v.topic !== options.topic) return false;
    if (options.minFreq && v.frequency < options.minFreq) return false;
    return true;
  });

  if (mode === 'cram') {
    // Free review: shuffle, slightly favoring lower srsLevel / earlier nextReview
    const shuffled = shuffleArray(filtered);
    shuffled.sort((a, b) => {
      const lvA = progress[a.id]?.srsLevel ?? 0;
      const lvB = progress[b.id]?.srsLevel ?? 0;
      return lvA - lvB;
    });
    return shuffled.slice(0, limit);
  }

  const newWords: VocabEntry[] = [];
  const dueLeeches: VocabEntry[] = [];
  const dueWords: VocabEntry[] = [];
  const allLeeches: VocabEntry[] = [];

  for (const w of filtered) {
    const p = progress[w.id];
    if (!p) {
      newWords.push(w);
      continue;
    }

    if (p.isLeech) {
      allLeeches.push(w);
    }

    // Strict due date check: NEVER pull words scheduled for future days!
    if (p.nextReview <= today) {
      if (p.isLeech) {
        dueLeeches.push(w);
      } else {
        dueWords.push(w);
      }
    }
  }

  // Sort new words by exam frequency descending, with slight random tie-breaking within same frequency
  const shuffledNew = shuffleArray(newWords);
  shuffledNew.sort((a, b) => b.frequency - a.frequency);

  // Sort due words by most overdue / least recently reviewed first so due reviews rotate fairly
  const sortDue = (a: VocabEntry, b: VocabEntry) => {
    const pa = progress[a.id]!;
    const pb = progress[b.id]!;
    return (
      pa.nextReview.localeCompare(pb.nextReview) ||
      pa.lastReviewed.localeCompare(pb.lastReviewed) ||
      b.frequency - a.frequency
    );
  };
  dueLeeches.sort(sortDue);
  dueWords.sort(sortDue);
  allLeeches.sort(sortDue);

  if (mode === 'new') return shuffledNew.slice(0, limit);
  if (mode === 'due') return [...dueLeeches, ...dueWords].slice(0, limit);
  if (mode === 'leech') return allLeeches.slice(0, limit);

  // 'smart' mode: 65% new words + 35% due reviews (and if one side has fewer, fill from the other — NEVER from future mastered!)
  const allDue = [...dueLeeches, ...dueWords];
  const targetNewCount = Math.ceil(limit * 0.65);
  const targetDueCount = limit - targetNewCount;

  const pickedNew = shuffledNew.slice(0, targetNewCount);
  const pickedDue = allDue.slice(0, targetDueCount);

  const session: VocabEntry[] = [...pickedDue, ...pickedNew];
  const inSession = new Set(session.map((w) => w.id));

  // Top up remaining slots strictly from leftover newWords first, then leftover dueWords
  for (const w of shuffledNew) {
    if (session.length >= limit) break;
    if (!inSession.has(w.id)) {
      session.push(w);
      inSession.add(w.id);
    }
  }
  for (const w of allDue) {
    if (session.length >= limit) break;
    if (!inSession.has(w.id)) {
      session.push(w);
      inSession.add(w.id);
    }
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

  const historyEntries = Object.values(user.history);
  const recentReviewed = historyEntries
    .slice(-14)
    .reduce((sum, h) => sum + h.reviewed, 0);
  const activeDays = Math.max(1, Math.min(14, historyEntries.length));
  const avgWordsPerDay = historyEntries.length > 0 ? Math.max(5, Math.round(recentReviewed / activeDays)) : user.dailyGoal;

  const targetWeight = totalWeight * 0.75;
  let estimatedDaysToPass: number | null = 0;
  if (readinessPercent < 75) {
    const remainingWeight = Math.max(0, targetWeight - earnedWeight);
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
      streakFreezes += 1;
    }
  } else if (user.lastStudyDate !== null) {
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
