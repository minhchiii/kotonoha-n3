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

export interface StudySessionOptions {
  limit?: number;
  topic?: string;
  minFreq?: number;
  mode?: StudyQueueMode;
  excludeIds?: Set<number>;
  /** Share of brand-new unseen words in 'smart' mode (default 0.65; Typing/Quiz use 0.80). */
  newRatio?: number;
  /** Spread old/review cards evenly among new cards instead of placing all old cards first. */
  interleave?: boolean;
  /** Randomize order among due cards sharing the same review priority date so sessions rotate. */
  rotateDue?: boolean;
  /** If due === 0 in 'smart' mode, allow up to 20% slots from words learned on earlier days (never today). */
  includeEarlierStudiedAsOld?: boolean;
}

export interface SrsDeckSummary {
  total: number;
  mastered: number;
  scheduledFuture: number;
  dueToday: number;
  learning: number;
  leech: number;
  unseen: number;
  percent: number;
}

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const from = parseLocalDate(fromDateStr).getTime();
  const to = parseLocalDate(toDateStr).getTime();
  return Math.round((to - from) / 86400000);
}

export function summarizeSrsDeck(
  vocab: VocabEntry[],
  progress: Record<number, WordProgress>,
  options: { topic?: string; minFreq?: number; today?: string } = {}
): SrsDeckSummary {
  const today = options.today ?? getTodayStr();
  let total = 0;
  let mastered = 0;
  let scheduledFuture = 0;
  let dueToday = 0;
  let learning = 0;
  let leech = 0;
  let unseen = 0;

  for (const w of vocab) {
    if (options.topic && options.topic !== 'all' && w.topic !== options.topic) continue;
    if (options.minFreq && w.frequency < options.minFreq) continue;
    total += 1;

    const p = progress[w.id];
    if (!p) {
      unseen += 1;
      continue;
    }
    if (p.nextReview <= today) dueToday += 1;
    if (p.isLeech) leech += 1;
    if (p.srsLevel >= 1) {
      mastered += 1;
      if (p.nextReview > today) scheduledFuture += 1;
    } else {
      learning += 1;
    }
  }

  return {
    total,
    mastered,
    scheduledFuture,
    dueToday,
    learning,
    leech,
    unseen,
    percent: total > 0 ? Math.round((mastered / total) * 100) : 0,
  };
}

export function formatNextReviewLabel(
  p: WordProgress | undefined,
  today = getTodayStr()
): {
  status: 'new' | 'due' | 'leech' | 'scheduled';
  badgeText: string;
  detailText: string;
} {
  if (!p) {
    return {
      status: 'new',
      badgeText: '🌱 Từ mới',
      detailText: 'Chưa học bao giờ',
    };
  }
  if (p.nextReview <= today) {
    if (p.isLeech) {
      return {
        status: 'leech',
        badgeText: '🩹 Hay quên • Cần ôn',
        detailText: `Sai ${p.wrongCount} lần • Đến hạn hôm nay`,
      };
    }
    if (p.srsLevel >= 1) {
      return {
        status: 'due',
        badgeText: `⏰ Đến hạn ôn (Lv.${p.srsLevel})`,
        detailText: `Hẹn ôn: ${p.nextReview} (đã tới hạn)`,
      };
    }
    return {
      status: 'due',
      badgeText: '🔄 Đang ôn lại',
      detailText: 'Chưa thuộc • Ôn hôm nay',
    };
  }
  const daysLeft = Math.max(1, diffDays(today, p.nextReview));
  return {
    status: 'scheduled',
    badgeText: daysLeft === 1 ? `📅 Ôn ngày mai (Lv.${p.srsLevel})` : `✅ Ôn sau ${daysLeft} ngày (Lv.${p.srsLevel})`,
    detailText: `Đã thuộc Lv.${p.srsLevel} • Lần ôn tiếp: ${p.nextReview} (cách ${p.intervalDays} ngày)`,
  };
}

const recentModeMemory = new Map<string, number[]>();

export function getRecentModeIds(scopeKey: string): Set<number> {
  if (recentModeMemory.has(scopeKey)) {
    return new Set(recentModeMemory.get(scopeKey)!);
  }
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(`kotonoha_recent_${scopeKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const ids = parsed.filter((n): n is number => typeof n === 'number');
          recentModeMemory.set(scopeKey, ids);
          return new Set(ids);
        }
      }
    }
  } catch {
    // Ignore storage quota/sandbox issues
  }
  return new Set();
}

export function recordRecentModeIds(scopeKey: string, wordIds: number[], maxKeep = 90): void {
  const prev = recentModeMemory.get(scopeKey) ?? Array.from(getRecentModeIds(scopeKey));
  const combined = [...prev.filter((id) => !wordIds.includes(id)), ...wordIds];
  const trimmed = combined.slice(-maxKeep);
  recentModeMemory.set(scopeKey, trimmed);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(`kotonoha_recent_${scopeKey}`, JSON.stringify(trimmed));
    }
  } catch {
    // Ignore storage issues
  }
}

export function clearRecentModeIds(scopeKey: string): void {
  recentModeMemory.set(scopeKey, []);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(`kotonoha_recent_${scopeKey}`);
    }
  } catch {
    // Ignore
  }
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function interleaveNewAndOld(newItems: VocabEntry[], oldItems: VocabEntry[]): VocabEntry[] {
  if (oldItems.length === 0) return [...newItems];
  if (newItems.length === 0) return [...oldItems];
  const total = newItems.length + oldItems.length;
  const slots = new Array<VocabEntry | null>(total).fill(null);

  // Place old review cards after at least a couple of new cards so users always see fresh words first
  for (let k = 0; k < oldItems.length; k++) {
    const rawPos = Math.round(((k + 1) * total) / (oldItems.length + 1));
    let pos = Math.min(total - 1, Math.max(1, rawPos));
    while (slots[pos] !== null && pos < total - 1) pos++;
    while (slots[pos] !== null && pos > 0) pos--;
    slots[pos] = oldItems[k];
  }

  let newIdx = 0;
  for (let i = 0; i < total; i++) {
    if (slots[i] === null && newIdx < newItems.length) {
      slots[i] = newItems[newIdx++];
    }
  }
  return slots.filter((x): x is VocabEntry => x !== null);
}

/**
 * True SRS Study Queue Builder:
 * - Words with `nextReview > today` (already rated Tạm ổn / Đã thuộc) are NEVER shown in 'smart', 'due', 'new', or 'leech'!
 *   (Unless `includeEarlierStudiedAsOld` is passed when `due === 0`, which still ONLY touches words with `lastReviewed < today` up to 20%.)
 * - 'smart' mode guarantees `newRatio` (65% in Flashcard, 80% in Quiz/Typing) brand-new unseen words whenever available + remaining % review words,
 *   so users continuously progress through new vocabulary without feeling stuck in repeats.
 * - 'cram' mode allows optional free practice of all words (including mastered ones) in randomized order.
 */
export function buildStudySession(
  vocab: VocabEntry[],
  progress: Record<number, WordProgress>,
  options: StudySessionOptions = {}
): VocabEntry[] {
  const today = getTodayStr();
  const limit = options.limit ?? 12;
  const mode = options.mode ?? 'smart';
  const exclude = options.excludeIds;
  const newRatio = options.newRatio ?? 0.65;

  const filtered = vocab.filter((v) => {
    if (exclude && exclude.has(v.id)) return false;
    if (options.topic && options.topic !== 'all' && v.topic !== options.topic) return false;
    if (options.minFreq && v.frequency < options.minFreq) return false;
    return true;
  });

  if (mode === 'cram') {
    // Free review: shuffle, slightly favoring lower srsLevel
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
  const earlierStudied: VocabEntry[] = [];

  for (const w of filtered) {
    const p = progress[w.id];
    if (!p) {
      newWords.push(w);
      continue;
    }

    if (p.isLeech) {
      allLeeches.push(w);
    }

    // Strict due date check: NEVER pull words reviewed today with future nextReview!
    if (p.nextReview <= today) {
      if (p.isLeech) {
        dueLeeches.push(w);
      } else {
        dueWords.push(w);
      }
    } else if (options.includeEarlierStudiedAsOld && p.lastReviewed < today && p.srsLevel >= 1) {
      earlierStudied.push(w);
    }
  }

  // Sort new words by exam frequency descending, with random tie-breaking within same frequency
  const shuffledNew = shuffleArray(newWords);
  shuffledNew.sort((a, b) => b.frequency - a.frequency);

  // Sort due words: push words already touched today behind overdue/older reviews,
  // and optionally rotate ties cleanly so users don't hit the exact same 3 words every round.
  const sortDue = (a: VocabEntry, b: VocabEntry) => {
    const pa = progress[a.id]!;
    const pb = progress[b.id]!;
    const touchedTodayDiff = (pa.lastReviewed === today ? 1 : 0) - (pb.lastReviewed === today ? 1 : 0);
    if (touchedTodayDiff !== 0) return touchedTodayDiff;
    const dueCmp = pa.nextReview.localeCompare(pb.nextReview);
    if (dueCmp !== 0) return dueCmp;
    const lastCmp = pa.lastReviewed.localeCompare(pb.lastReviewed);
    if (lastCmp !== 0) return lastCmp;
    return options.rotateDue ? 0 : b.frequency - a.frequency;
  };

  const baseDueLeeches = options.rotateDue ? shuffleArray(dueLeeches) : [...dueLeeches];
  const baseDueWords = options.rotateDue ? shuffleArray(dueWords) : [...dueWords];
  const baseAllLeeches = options.rotateDue ? shuffleArray(allLeeches) : [...allLeeches];

  baseDueLeeches.sort(sortDue);
  baseDueWords.sort(sortDue);
  baseAllLeeches.sort(sortDue);

  if (mode === 'new') return shuffledNew.slice(0, limit);
  if (mode === 'due') return [...baseDueLeeches, ...baseDueWords].slice(0, limit);
  if (mode === 'leech') return baseAllLeeches.slice(0, limit);

  // 'smart' mode: `newRatio` new words + `(1 - newRatio)` due reviews
  const allDue = [...baseDueLeeches, ...baseDueWords];
  const targetNewCount = Math.ceil(limit * newRatio);
  const targetDueCount = Math.max(0, limit - targetNewCount);

  const pickedNew = shuffledNew.slice(0, targetNewCount);
  const pickedOld: VocabEntry[] = allDue.slice(0, targetDueCount);

  // Optional 1-2 earlier-day review words when due === 0 (strictly <= targetDueCount, never today's words)
  if (options.includeEarlierStudiedAsOld && pickedOld.length < targetDueCount && earlierStudied.length > 0) {
    const pickedIds = new Set(pickedOld.map((w) => w.id));
    const sortedEarlier = shuffleArray(earlierStudied).sort((a, b) =>
      progress[a.id]!.lastReviewed.localeCompare(progress[b.id]!.lastReviewed)
    );
    for (const w of sortedEarlier) {
      if (pickedOld.length >= targetDueCount) break;
      if (!pickedIds.has(w.id)) {
        pickedOld.push(w);
        pickedIds.add(w.id);
      }
    }
  }

  // Top up remaining slots strictly from leftover newWords first, then leftover dueWords
  const inSession = new Set([...pickedNew, ...pickedOld].map((w) => w.id));
  for (const w of shuffledNew) {
    if (pickedNew.length + pickedOld.length >= limit) break;
    if (!inSession.has(w.id)) {
      pickedNew.push(w);
      inSession.add(w.id);
    }
  }
  for (const w of allDue) {
    if (pickedNew.length + pickedOld.length >= limit) break;
    if (!inSession.has(w.id)) {
      pickedOld.push(w);
      inSession.add(w.id);
    }
  }

  return options.interleave ? interleaveNewAndOld(pickedNew, pickedOld) : [...pickedOld, ...pickedNew];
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
