import { describe, expect, it } from 'vitest';
import rawVocab from '../data/n3_vocab.json';
import { VocabEntry } from '../types';
import { romajiToHiragana, romajiToKatakana, normalizeReading } from './romaji';
import { parseLessonText } from './lessonParser';
import { mergeUserProfiles } from './cloudMerge';
import {
  evaluateWordReview,
  buildStudySession,
  calculateReadinessStats,
  updateStreakAndHistory,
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
