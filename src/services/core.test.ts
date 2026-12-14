import { describe, expect, it } from 'vitest';
import rawVocab from '../data/n3_vocab.json';
import { VocabEntry, WordProgress } from '../types';
import {
  romajiToHiragana,
  romajiToKatakana,
  normalizeReading,
  findKanjiCandidates,
  isJapaneseAnswerMatch,
} from './romaji';
import { getRealImageForWord } from './realImageService';
import { parseLessonText } from './lessonParser';
import { mergeUserProfiles } from './cloudMerge';
import {
  addDays,
  evaluateWordReview,
  buildStudySession,
  calculateReadinessStats,
  updateStreakAndHistory,
  getTodayStr,
  summarizeSrsDeck,
  formatNextReviewLabel,
} from './srs';
import { createDefaultUser } from './storage';

const vocab = rawVocab as VocabEntry[];

describe('N3 Vocabulary Dataset', () => {
  it('contains all 1653 extracted words with topic and required fields', () => {
    expect(vocab.length).toBe(1653);
    for (const w of vocab) {
      expect(w.word.length).toBeGreaterThan(0);
      expect(w.reading.length).toBeGreaterThan(0);
      expect(w.meaning.length).toBeGreaterThan(0);
      expect(w.frequency).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('Romaji to Hiragana Converter', () => {
  it('converts common N3 words cleanly to Hiragana and Katakana', () => {
    expect(romajiToHiragana('yoyaku', true)).toBe('よやく');
    expect(romajiToHiragana('sanka', true)).toBe('さんか');
    expect(romajiToHiragana('shuppatsu', true)).toBe('しゅっぱつ');
    expect(romajiToHiragana('kakunin', true)).toBe('かくにん');
    expect(romajiToKatakana('resutoran', true)).toBe('レストラン');
    expect(romajiToKatakana('kandenchi', true)).toBe('カンデンチ');
  });

  it('normalizes katakana, full-width spaces, and spaces', () => {
    expect(normalizeReading('レストラン')).toBe('れすとらん');
    expect(normalizeReading(' よ　や く ')).toBe('よやく');
  });

  it('handles live keystroke-by-keystroke typing (including nn+vowel, tch, Telex, Katakana, and Kanji IME)', () => {
    const typeLive = (keys: string, mode: 'hira' | 'kata' = 'hira') => {
      let buf = '';
      for (const k of keys) {
        buf = mode === 'kata' ? romajiToKatakana(buf + k, false) : romajiToHiragana(buf + k, false);
      }
      return mode === 'kata' ? romajiToKatakana(buf, true) : romajiToHiragana(buf, true);
    };

    expect(typeLive('annai')).toBe('あんない');
    expect(typeLive('annnai')).toBe('あんない');
    expect(typeLive('onna')).toBe('おんな');
    expect(typeLive('kantan')).toBe('かんたん');
    expect(typeLive('kantann')).toBe('かんたん');
    expect(typeLive('matcha')).toBe('まっちゃ');
    expect(typeLive('ryuugaku')).toBe('りゅうがく');
    expect(typeLive('sanka', 'kata')).toBe('サンカ');
    expect(typeLive('resutoran', 'kata')).toBe('レストラン');

    // Accidental Vietnamese Telex recovery
    expect(romajiToHiragana('ảuku', true)).toBe('あるく');
    expect(romajiToHiragana('áhita', true)).toBe('あした');
    expect(romajiToHiragana('ôkii', true)).toBe('おおきい');

    // Built-in Web Kanji IME lookup
    const sankaCands = findKanjiCandidates('sanka', vocab);
    expect(sankaCands.some((c) => c.word === '参加')).toBe(true);
    const ryuuCands = findKanjiCandidates('りゅうがく', vocab);
    expect(ryuuCands[0]?.word).toBe('留学');

    // Answer matching across Hiragana, Katakana, Kanji, and loanword long vowels
    const sankaEntry = vocab.find((v) => v.word === '参加')!;
    expect(isJapaneseAnswerMatch('さんか', sankaEntry)).toBe(true);
    expect(isJapaneseAnswerMatch('サンカ', sankaEntry)).toBe(true);
    expect(isJapaneseAnswerMatch('参加', sankaEntry)).toBe(true);

    const ankeetoEntry = vocab.find((v) => v.word === 'アンケート')!;
    expect(isJapaneseAnswerMatch('アンケート', ankeetoEntry)).toBe(true);
    expect(isJapaneseAnswerMatch('あんけーと', ankeetoEntry)).toBe(true);
    expect(isJapaneseAnswerMatch('あんけえと', ankeetoEntry)).toBe(true);
    expect(isJapaneseAnswerMatch('アンケエト', ankeetoEntry)).toBe(true);
  });

  it('keeps n waiting for vowels or y instead of prematurely turning into ん (desktop & mobile live flows)', () => {
    const typeDesktop = (keys: string, mode: 'hira' | 'kata' = 'hira') => {
      const steps: string[] = [];
      let buf = '';
      for (const k of keys) {
        buf = mode === 'kata' ? romajiToKatakana(buf + k, false) : romajiToHiragana(buf + k, false);
        steps.push(buf);
      }
      const finalized = mode === 'kata' ? romajiToKatakana(buf, true) : romajiToHiragana(buf, true);
      return { steps, finalized };
    };

    const typeMobileComposing = (keys: string, mode: 'hira' | 'kata' = 'hira') => {
      const liveDisplays: string[] = [];
      let raw = '';
      for (const k of keys) {
        raw += k;
        liveDisplays.push(
          mode === 'kata' ? romajiToKatakana(raw, false) : romajiToHiragana(raw, false)
        );
      }
      const committed = mode === 'kata' ? romajiToKatakana(raw, false) : romajiToHiragana(raw, false);
      const finalized = mode === 'kata' ? romajiToKatakana(committed, true) : romajiToHiragana(committed, true);
      return { liveDisplays, committed, finalized };
    };

    // Standalone 'n' stays 'n' while typing, only becoming 'ん' on finalize
    expect(romajiToHiragana('n', false)).toBe('n');
    expect(romajiToHiragana('n', true)).toBe('ん');
    expect(romajiToKatakana('n', false)).toBe('n');
    expect(romajiToKatakana('n', true)).toBe('ン');

    // n + vowel and niii cases never prematurely turn n into ん
    expect(typeDesktop('na').steps).toEqual(['n', 'な']);
    expect(typeDesktop('ni').steps).toEqual(['n', 'に']);
    expect(typeDesktop('niii').steps).toEqual(['n', 'に', 'にい', 'にいい']);
    expect(typeDesktop('nu').steps).toEqual(['n', 'ぬ']);
    expect(typeDesktop('ne').steps).toEqual(['n', 'ね']);
    expect(typeDesktop('no').steps).toEqual(['n', 'の']);

    expect(typeMobileComposing('na').liveDisplays).toEqual(['n', 'な']);
    expect(typeMobileComposing('ni').liveDisplays).toEqual(['n', 'に']);
    expect(typeMobileComposing('niii').liveDisplays).toEqual(['n', 'に', 'にい', 'にいい']);
    expect(typeMobileComposing('nu').liveDisplays).toEqual(['n', 'ぬ']);
    expect(typeMobileComposing('ne').liveDisplays).toEqual(['n', 'ね']);
    expect(typeMobileComposing('no').liveDisplays).toEqual(['n', 'の']);

    // Katakana n + vowel / niii
    expect(typeDesktop('niii', 'kata').finalized).toBe('ニイイ');
    expect(typeMobileComposing('niii', 'kata').liveDisplays).toEqual(['n', 'ニ', 'ニイ', 'ニイイ']);

    // n + y combinations (nya, nyu, nyo)
    expect(typeDesktop('nya').steps).toEqual(['n', 'ny', 'にゃ']);
    expect(typeDesktop('nyu').steps).toEqual(['n', 'ny', 'にゅ']);
    expect(typeDesktop('nyo').steps).toEqual(['n', 'ny', 'にょ']);
    expect(typeMobileComposing('nya').liveDisplays).toEqual(['n', 'ny', 'にゃ']);
    expect(typeMobileComposing('nyu').liveDisplays).toEqual(['n', 'ny', 'にゅ']);
    expect(typeMobileComposing('nyo').liveDisplays).toEqual(['n', 'ny', 'にょ']);

    // Standard IME rules for nn, n', and n + consonant
    expect(typeDesktop('kantan').steps).toEqual(['k', 'か', 'かn', 'かんt', 'かんた', 'かんたn']);
    expect(typeDesktop('kantan').finalized).toBe('かんたん');
    expect(typeMobileComposing('kantan').finalized).toBe('かんたん');

    expect(typeDesktop('nihongo').steps).toEqual([
      'n', 'に', 'にh', 'にほ', 'にほn', 'にほんg', 'にほんご',
    ]);
    expect(typeMobileComposing('nihongo').committed).toBe('にほんご');

    expect(romajiToHiragana("hon'ya", false)).toBe('ほんや');
    expect(romajiToHiragana('hon’ya', false)).toBe('ほんや'); // iOS smart apostrophe
    expect(romajiToHiragana('nn', false)).toBe('nn');
    expect(romajiToHiragana('nn', true)).toBe('ん');
    expect(typeDesktop('nna').steps).toEqual(['n', 'nn', 'んな']);
    expect(typeMobileComposing('nna').committed).toBe('んな');

    // Trailing space from mobile keyboards shouldn't break final 'n' -> 'ん'
    expect(romajiToHiragana('nihon ', false)).toBe('にほn ');
    expect(romajiToHiragana('nihon ', true)).toBe('にほん ');
  });
});

describe('Commercial Stock Photo & Custom URL Service', () => {
  it('resolves live StockSnap/Rawpixel/WP photo URLs for N3 words', async () => {
    const sanka = vocab.find((v) => v.word === '参加')!;
    const img = await getRealImageForWord(sanka);
    expect(img).not.toBeNull();
    expect(img?.url).toMatch(/^https?:\/\//);
  });
});

describe('SRS Engine & Readiness Stats', () => {
  it('applies user-specified intervals (again=0d, good=+2d, easy=+5d+)', () => {
    const today = '2026-11-27';
    const pGood = evaluateWordReview(undefined, 1, 'good', today);
    expect(pGood.intervalDays).toBe(2);
    expect(pGood.nextReview).toBe('2026-11-29');

    const pEasy = evaluateWordReview(undefined, 1, 'easy', today);
    expect(pEasy.intervalDays).toBe(5);
    expect(pEasy.nextReview).toBe('2026-12-02');

    const pAgain1 = evaluateWordReview(undefined, 1, 'again', today);
    expect(pAgain1.intervalDays).toBe(0);
    expect(pAgain1.isLeech).toBe(false);

    const pAgain2 = evaluateWordReview(pAgain1, 1, 'again', today);
    expect(pAgain2.isLeech).toBe(true);
  });

  it('builds Pareto-prioritized study sessions and updates streak & readiness', () => {
    const user = createDefaultUser('testuser', 'Test', 'hash');
    const session = buildStudySession(vocab, user.progress, { limit: 10 });
    expect(session.length).toBe(10);
    expect(session[0].frequency).toBeGreaterThanOrEqual(session[9].frequency);

    let updated = updateStreakAndHistory(user, 20, 1);
    updated = {
      ...updated,
      progress: {
        1: evaluateWordReview(undefined, 1, 'easy', '2026-11-27'),
      },
    };
    expect(updated.streak).toBe(1);
    expect(updated.xp).toBe(20);

    const stats = calculateReadinessStats(vocab, updated);
    expect(stats.masteredCount).toBe(1);
    expect(stats.readinessPercent).toBeGreaterThan(0);
  });

  it('excludes words rated good/easy from subsequent smart sessions and grows intervals without shrinking', () => {
    const today = getTodayStr();
    const subset = vocab.slice(0, 3);
    let progress: Record<number, WordProgress> = {};

    // Rate all 3 words in subset as good or easy
    progress = {
      ...progress,
      [subset[0].id]: evaluateWordReview(undefined, subset[0].id, 'good', today),
      [subset[1].id]: evaluateWordReview(undefined, subset[1].id, 'easy', today),
      [subset[2].id]: evaluateWordReview(undefined, subset[2].id, 'good', today),
    };

    for (const w of subset) {
      expect(progress[w.id].nextReview > today).toBe(true);
    }

    // Exhausted subset returns [] in smart mode (no repeating mastered cards)
    const smartQueue = buildStudySession(subset, progress, { limit: 10, mode: 'smart' });
    expect(smartQueue).toHaveLength(0);

    // Cram mode still lets user freely re-study the subset
    const cramQueue = buildStudySession(subset, progress, { limit: 10, mode: 'cram' });
    expect(cramQueue).toHaveLength(3);

    // Rating good on an already-mastered word (srsLevel: 2, intervalDays: 5) grows interval > 5
    const prevEasy: WordProgress = {
      ...evaluateWordReview(undefined, subset[1].id, 'easy', today),
      srsLevel: 2,
      intervalDays: 5,
      nextReview: today,
      correctCount: 2,
      wrongCount: 0,
      lastReviewed: today,
      isLeech: false,
    };
    const nextGood = evaluateWordReview(prevEasy, subset[1].id, 'good', today);
    expect(nextGood.intervalDays).toBeGreaterThan(5);
    expect(nextGood.nextReview > today).toBe(true);
  });

  it('builds 80/20 interleaved queues for Quiz/Typing with new words first, 2 old reviews, and accurate SRS summaries', () => {
    const today = getTodayStr();
    const yesterday = addDays(today, -1);
    const subset = vocab.slice(0, 20);
    // First 4 words studied yesterday (future nextReview), next 2 words mastered today, rest 14 unseen
    const progress: Record<number, WordProgress> = {
      [subset[0].id]: evaluateWordReview(undefined, subset[0].id, 'easy', yesterday),
      [subset[1].id]: evaluateWordReview(undefined, subset[1].id, 'easy', yesterday),
      [subset[2].id]: evaluateWordReview(undefined, subset[2].id, 'good', yesterday),
      [subset[3].id]: evaluateWordReview(undefined, subset[3].id, 'again', yesterday), // due today
      [subset[4].id]: evaluateWordReview(undefined, subset[4].id, 'easy', today), // mastered today (never repeat)
      [subset[5].id]: evaluateWordReview(undefined, subset[5].id, 'good', today), // mastered today (never repeat)
    };

    const summary = summarizeSrsDeck(subset, progress, { today });
    expect(summary.total).toBe(20);
    expect(summary.mastered).toBe(5);
    expect(summary.scheduledFuture).toBe(5);
    expect(summary.dueToday).toBe(1);
    expect(summary.unseen).toBe(14);

    expect(formatNextReviewLabel(undefined, today).status).toBe('new');
    expect(formatNextReviewLabel(progress[subset[3].id], today).status).toBe('due');
    expect(formatNextReviewLabel(progress[subset[4].id], today).status).toBe('scheduled');

    const session = buildStudySession(subset, progress, {
      limit: 10,
      mode: 'smart',
      newRatio: 0.8,
      interleave: true,
      rotateDue: true,
      includeEarlierStudiedAsOld: true,
    });
    expect(session).toHaveLength(10);

    const newCount = session.filter((w) => !progress[w.id]).length;
    const oldCount = session.filter((w) => Boolean(progress[w.id])).length;
    expect(newCount).toBe(8);
    expect(oldCount).toBe(2);
    // First question is always a brand-new unseen word when interleaved
    expect(progress[session[0].id]).toBeUndefined();
    // Never repeats words learned/mastered TODAY
    expect(session.some((w) => w.id === subset[4].id || w.id === subset[5].id)).toBe(false);
    // Includes the due word from yesterday
    expect(session.some((w) => w.id === subset[3].id)).toBe(true);
  });
});

describe('Custom Lesson Parser', () => {
  it('parses pipe, tab, and dictionary-matched lines cleanly', () => {
    const raw = `
      # Comment line
      予約 | よやく | Dự Ước | Đặt trước
      留学\tりゅうがく\tDu học
      新しい言葉 | あたらしいことば | Từ mới
    `;
    const parsed = parseLessonText(raw, vocab);
    expect(parsed.length).toBe(3);
    expect(parsed[0].id).toBe(1);
    expect(parsed[1].hanviet).toBe('Lưu Học');
    expect(parsed[2].id).toBeGreaterThanOrEqual(100000);
    expect(parsed[2].meaning).toBe('Từ mới');
  });
});

describe('Cloud Profile Merge (PC <-> Mobile Sync)', () => {
  it('merges word progress, custom lessons, cats, and XP without losing either device work', () => {
    const pc = createDefaultUser('user@gmail.com', 'User', '', { id: 'uid1', isCloudAccount: true });
    pc.xp = 120;
    pc.streak = 3;
    pc.unlockedCats = ['mochi', 'sakura'];
    pc.progress = {
      1: evaluateWordReview(undefined, 1, 'easy', '2026-11-27'),
    };
    pc.customLessons = [
      { id: 'l_pc', title: 'PC Lesson', description: '', createdAt: '2026-11-27', words: [] },
    ];

    const phone = createDefaultUser('user@gmail.com', 'User', '', { id: 'uid1', isCloudAccount: true });
    phone.xp = 150;
    phone.streak = 4;
    phone.unlockedCats = ['mochi', 'yuzu'];
    phone.progress = {
      2: evaluateWordReview(undefined, 2, 'good', '2026-11-28'),
    };
    phone.customLessons = [
      { id: 'l_phone', title: 'Phone Lesson', description: '', createdAt: '2026-11-28', words: [] },
    ];

    const merged = mergeUserProfiles(pc, phone);
    expect(merged.xp).toBe(150);
    expect(merged.streak).toBe(4);
    expect(Object.keys(merged.progress).sort()).toEqual(['1', '2']);
    expect(merged.unlockedCats.sort()).toEqual(['mochi', 'sakura', 'yuzu']);
    expect(merged.customLessons?.map((l) => l.id).sort()).toEqual(['l_pc', 'l_phone']);
  });
});
