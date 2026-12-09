import React from 'react';
import { Flame, Gift, Shield, Sparkles, Target, Calendar } from 'lucide-react';
import { AppTab, TopicId, UserProfile, VocabEntry } from '../types';
import { TOPICS } from '../data/topics';
import {
  calculateReadinessStats,
  getTodayStr,
  StudyQueueMode,
  summarizeSrsDeck,
} from '../services/srs';
import { soundEngine } from '../services/soundEffects';
import { SrsDeckSummaryBar } from './SrsInfoUI';

interface Props {
  user: UserProfile;
  vocab: VocabEntry[];
  onNavigate: (
    tab: AppTab,
    options?: { topic?: TopicId | 'all'; minFreq?: number; mode?: StudyQueueMode }
  ) => void;
  onClaimQuest: (questId: string, xpReward: number) => void;
}

export const DashboardHome: React.FC<Props> = ({ user, vocab, onNavigate, onClaimQuest }) => {
  const stats = calculateReadinessStats(vocab, user);
  const srsSummary = summarizeSrsDeck(vocab, user.progress);
  const today = getTodayStr();
  const quests =
    user.quests.date === today
      ? user.quests
      : { date: today, cardsReviewed: 0, quizCorrect: 0, typingCorrect: 0, claimedIds: [] };

  const todayHistory = user.history[today] ?? { date: today, reviewed: 0, xpEarned: 0 };

  const dailyQuestsList = [
    {
      id: 'q_flashcard',
      title: 'Ôn 10 thẻ Flashcard',
      progress: Math.min(10, quests.cardsReviewed),
      target: 10,
      reward: 35,
    },
    {
      id: 'q_quiz',
      title: 'Trả lời đúng 8 câu Quiz JLPT',
      progress: Math.min(8, quests.quizCorrect),
      target: 8,
      reward: 40,
    },
    {
      id: 'q_typing',
      title: 'Gõ chuẩn 5 từ Hiragana',
      progress: Math.min(5, quests.typingCorrect),
      target: 5,
      reward: 45,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Studio-style Centered Hero matching user's reference image */}
      <section className="text-center max-w-2xl mx-auto pt-2 pb-1">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[var(--accent-peach)] text-[var(--accent-pink)] text-xs font-bold mb-3">
          <span>🌸 {stats.levelTitle}</span>
          <span>•</span>
          <span>Lv.{stats.level} ({stats.xpInLevel}/{stats.xpForNextLevel} XP)</span>
        </div>

        <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[var(--ink-primary)] tracking-tight">
          Chào {user.displayName}!
        </h1>
        <p className="font-hand text-base sm:text-lg text-[var(--ink-muted)] mt-2.5 leading-relaxed">
          Hôm nay bạn có <strong className="text-[var(--accent-pink)]">{stats.dueTodayCount} từ đến hạn ôn</strong> và{' '}
          <strong className="text-[var(--ink-primary)]">{stats.vipTotal - stats.vipMastered} từ siêu VIP</strong> đang chờ chinh phục.
        </p>

        {/* Signature Twin Buttons (Solid Coral-Pink + Outlined Pink) */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onNavigate('flashcard', { topic: 'all', minFreq: 0 });
            }}
            className="btn-primary px-7 py-3 rounded-xl font-bold text-base cursor-pointer"
          >
            🎴 Học Flashcard Ngay
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onNavigate('quiz', { topic: 'all', minFreq: 0 });
            }}
            className="btn-outline px-7 py-3 rounded-xl font-bold text-base cursor-pointer"
          >
            🎯 Luyện Đề N3
          </button>
        </div>
      </section>

      {/* Compact 3-Card Row: Streak, Exam Readiness ("Bao giờ đủ thi N3?"), Today Goal */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Streak & Shield */}
        <div className="sketch-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Chuỗi học liên tiếp
            </span>
            <Flame className="w-5 h-5 text-[var(--accent-coral)]" />
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="font-display text-4xl font-extrabold text-[var(--ink-primary)]">
              {user.streak}
            </span>
            <span className="font-hand text-sm text-[var(--ink-muted)]">
              ngày (kỷ lục: {user.longestStreak})
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] pt-2 border-t border-[var(--border-sketch)]">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Shield className="w-3.5 h-3.5 text-[var(--accent-pink)]" />
              Khiên bảo vệ: {user.streakFreezes}
            </span>
            <span>Hôm nay: {todayHistory.reviewed}/{user.dailyGoal} từ</span>
          </div>
        </div>

        {/* Exam Readiness Estimator */}
        <div className="sketch-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Độ sẵn sàng thi N3
            </span>
            <Target className="w-5 h-5 text-[var(--accent-pink)]" />
          </div>
          <div className="my-2">
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="font-display text-4xl font-extrabold text-[var(--accent-pink)]">
                {stats.readinessPercent}%
              </span>
              <span className="text-xs font-bold text-[var(--ink-muted)]">
                {stats.masteredCount}/{stats.totalWords} từ
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[var(--bg-soft)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent-pink)] transition-all duration-500"
                style={{ width: `${Math.min(100, stats.readinessPercent)}%` }}
              />
            </div>
          </div>
          <p className="text-xs font-hand text-[var(--ink-muted)] pt-2 border-t border-[var(--border-sketch)] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[var(--accent-pink)] shrink-0" />
            {stats.estimatedDaysToPass === 0
              ? 'Tuyệt vời! Bạn đã đạt mốc tự tin đi thi N3!'
              : `Với tốc độ ~${stats.avgWordsPerDay} từ/ngày: còn ~${stats.estimatedDaysToPass} ngày đủ chuẩn thi!`}
          </p>
        </div>

        {/* Pareto Frequency Milestones */}
        <div className="sketch-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Lộ trình Pareto 80/20
            </span>
            <Sparkles className="w-5 h-5 text-amber-500" />
          </div>
          <div className="space-y-2.5 my-2">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span>🔥 Siêu VIP (≥5 lần)</span>
                <span>{stats.vipMastered}/{stats.vipTotal}</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-soft)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-coral)] rounded-full"
                  style={{ width: `${(stats.vipMastered / Math.max(1, stats.vipTotal)) * 100}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span>⭐ Cốt lõi (≥3 lần)</span>
                <span>{stats.coreMastered}/{stats.coreTotal}</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-soft)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-pink)] rounded-full"
                  style={{ width: `${(stats.coreMastered / Math.max(1, stats.coreTotal)) * 100}%` }}
                />
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onNavigate('flashcard', { topic: 'all', minFreq: 5 });
            }}
            className="text-xs font-bold text-[var(--accent-pink)] hover:underline text-left cursor-pointer"
          >
            Học ngay nhóm Siêu VIP →
          </button>
        </div>
      </section>

      {/* SRS Memory Status Breakdown */}
      <SrsDeckSummaryBar
        summary={srsSummary}
        label="Tổng quan kho trí nhớ SRS"
        onQuickMode={(mode) => onNavigate('flashcard', { topic: 'all', minFreq: 0, mode })}
      />

      {/* Daily Quests */}
      <section className="sketch-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Gift className="w-5 h-5 text-[var(--accent-pink)]" />
            Nhiệm vụ hằng ngày cùng Mochi
          </h2>
          <span className="text-xs font-hand text-[var(--ink-muted)]">
            Hoàn thành để nhận XP &amp; mở khóa Mèo mới!
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {dailyQuestsList.map((q) => {
            const done = q.progress >= q.target;
            const claimed = quests.claimedIds.includes(q.id);
            return (
              <div
                key={q.id}
                className="p-3.5 rounded-xl bg-[var(--bg-paper)] border border-[var(--border-sketch)] flex flex-col justify-between gap-2"
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="text-sm font-bold">{q.title}</span>
                  <span className="text-xs font-bold text-[var(--accent-pink)] shrink-0">
                    +{q.reward} XP
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--bg-soft)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent-pink)] transition-all"
                    style={{ width: `${(q.progress / q.target) * 100}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--ink-muted)]">
                    {q.progress}/{q.target}
                  </span>
                  {claimed ? (
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">✓ Đã nhận</span>
                  ) : done ? (
                    <button
                      type="button"
                      onClick={() => onClaimQuest(q.id, q.reward)}
                      className="px-2.5 py-1 rounded-lg bg-[var(--accent-pink)] text-white font-bold cursor-pointer"
                    >
                      Nhận quà!
                    </button>
                  ) : (
                    <span className="text-[var(--ink-muted)] font-hand">Đang làm...</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 11 Topics Grid */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-bold">Học theo 11 Chủ đề N3</h2>
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onNavigate('explorer');
            }}
            className="text-xs font-bold text-[var(--accent-pink)] hover:underline cursor-pointer"
          >
            Xem toàn bộ 1.653 từ →
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {TOPICS.map((t) => {
            const wordsInTopic = vocab.filter((v) => v.topic === t.id);
            const learned = wordsInTopic.filter((v) => (user.progress[v.id]?.srsLevel ?? 0) >= 1).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  onNavigate('flashcard', { topic: t.id, minFreq: 0 });
                }}
                className="sketch-card rounded-xl p-3 text-left hover:border-[var(--accent-pink)] transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xl">{t.emoji}</span>
                  <span className="text-[11px] font-bold text-[var(--ink-muted)]">
                    {learned}/{wordsInTopic.length}
                  </span>
                </div>
                <div className="text-sm font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent-pink)] transition-colors line-clamp-1">
                  {t.label}
                </div>
                <div className="text-[11px] font-jp text-[var(--ink-muted)]">{t.jpLabel}</div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
