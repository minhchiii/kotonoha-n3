import React, { useMemo, useState } from 'react';
import { Search, Volume2, Flame, X, HelpCircle } from 'lucide-react';
import { TopicId, UserProfile, VocabEntry } from '../types';
import { TOPICS, TOPIC_MAP } from '../data/topics';
import {
  addDays,
  calculateReadinessStats,
  formatNextReviewLabel,
  getTodayStr,
  summarizeSrsDeck,
} from '../services/srs';
import { soundEngine, speakJapanese } from '../services/soundEffects';
import { RealPhotoFrame } from './RealPhotoFrame';
import { SrsGuideModal, WordSrsBadge } from './SrsInfoUI';

type FilterPreset = 'all' | 'vip5' | 'core3' | 'mastered' | 'due' | 'learning' | 'leech' | 'unseen';

interface Props {
  vocab: VocabEntry[];
  user: UserProfile;
}

export const VocabExplorer: React.FC<Props> = ({ vocab, user }) => {
  const [search, setSearch] = useState('');
  const [preset, setPreset] = useState<FilterPreset>('all');
  const [topic, setTopic] = useState<TopicId | 'all'>('all');
  const [pageSize, setPageSize] = useState(40);
  const [selectedWord, setSelectedWord] = useState<VocabEntry | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const stats = calculateReadinessStats(vocab, user);
  const srsSummary = summarizeSrsDeck(vocab, user.progress);
  const today = getTodayStr();

  // 28-day activity calendar
  const calendarDays = useMemo(() => {
    const today = getTodayStr();
    const list: { date: string; reviewed: number }[] = [];
    for (let i = 27; i >= 0; i--) {
      const d = addDays(today, -i);
      list.push({ date: d, reviewed: user.history[d]?.reviewed ?? 0 });
    }
    return list;
  }, [user.history]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vocab.filter((v) => {
      if (topic !== 'all' && v.topic !== topic) return false;
      const p = user.progress[v.id];
      if (preset === 'vip5' && v.frequency < 5) return false;
      if (preset === 'core3' && v.frequency < 3) return false;
      if (preset === 'mastered' && (!p || p.srsLevel < 1)) return false;
      if (preset === 'due' && (!p || p.nextReview > today)) return false;
      if (preset === 'learning' && (!p || p.srsLevel !== 0)) return false;
      if (preset === 'leech' && (!p || !p.isLeech)) return false;
      if (preset === 'unseen' && p) return false;

      if (q) {
        const hay = `${v.word} ${v.reading} ${v.hanviet} ${v.meaning}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vocab, user.progress, search, preset, topic, today]);

  const visibleList = filtered.slice(0, pageSize);

  return (
    <div className="space-y-6">
      {/* Top Progress + 28-Day Streak Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="sketch-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">
              Tiến độ chinh phục {vocab.length.toLocaleString('vi-VN')} từ
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setGuideOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--bg-paper)] border border-[var(--border-sketch)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)] cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Luật SRS
              </button>
              <span className="font-display text-xl font-extrabold text-[var(--accent-pink)]">
                {Math.round((stats.masteredCount / Math.max(1, stats.totalWords)) * 1000) / 10}%
              </span>
            </div>
          </div>
          <div className="h-3 rounded-full bg-[var(--bg-soft)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent-pink)] transition-all"
              style={{ width: `${(stats.masteredCount / Math.max(1, stats.totalWords)) * 100}%` }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-1">
            <div className="p-2 rounded-xl bg-[var(--bg-paper)]">
              <div className="font-display text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {stats.masteredCount}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] font-bold">Đã thuộc ({srsSummary.scheduledFuture} hẹn lịch)</div>
            </div>
            <div className="p-2 rounded-xl bg-[var(--bg-paper)]">
              <div className="font-display text-lg font-bold text-amber-600 dark:text-amber-400">
                {stats.dueTodayCount}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] font-bold">Đến hạn ôn</div>
            </div>
            <div className="p-2 rounded-xl bg-[var(--bg-paper)]">
              <div className="font-display text-lg font-bold text-rose-500">
                {stats.leechCount}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] font-bold">Hay quên</div>
            </div>
            <div className="p-2 rounded-xl bg-[var(--bg-paper)]">
              <div className="font-display text-lg font-bold text-[var(--ink-muted)]">
                {stats.totalWords - stats.studiedCount}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] font-bold">Chưa học</div>
            </div>
          </div>
        </div>

        <div className="sketch-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Flame className="w-5 h-5 text-[var(--accent-coral)]" />
              Lịch chăm chỉ 28 ngày gần nhất
            </h2>
            <span className="text-xs font-bold text-[var(--accent-pink)]">
              Streak: {user.streak} ngày
            </span>
          </div>
          <div className="grid grid-cols-14 gap-1.5 my-auto">
            {calendarDays.map((d) => {
              const intensity =
                d.reviewed === 0
                  ? 'bg-[var(--bg-soft)]'
                  : d.reviewed < 10
                  ? 'bg-pink-200 dark:bg-pink-900'
                  : d.reviewed < 25
                  ? 'bg-pink-400 dark:bg-pink-700'
                  : 'bg-[var(--accent-pink)]';
              return (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.reviewed} lượt ôn`}
                  className={`h-6 rounded-md border border-[var(--border-sketch)]/50 ${intensity}`}
                />
              );
            })}
          </div>
          <p className="text-xs font-hand text-[var(--ink-muted)] mt-2">
            Màu càng hồng đậm = ngày đó bạn ôn càng hăng say!
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="sketch-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageSize(40);
              }}
              placeholder="Tìm Kanji, Hiragana, âm Hán Việt hoặc nghĩa tiếng Việt..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-sm focus:outline-none focus:border-[var(--accent-pink)]"
            />
          </div>
          <select
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value as TopicId | 'all');
              setPageSize(40);
            }}
            className="px-3 py-2 rounded-xl text-xs font-bold border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)]"
          >
            <option value="all">Tất cả 11 chủ đề</option>
            {TOPICS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.emoji} {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', `Tất cả (${vocab.length})`],
              ['vip5', '🔥 Top ≥5 lần (70)'],
              ['core3', '⭐ Top ≥3 lần (282)'],
              ['mastered', `✅ Đã thuộc (${stats.masteredCount})`],
              ['due', `⏰ Đến hạn hôm nay (${stats.dueTodayCount})`],
              ['leech', `🩹 Hay quên (${stats.leechCount})`],
              ['unseen', `🌱 Chưa học (${stats.totalWords - stats.studiedCount})`],
            ] as Array<[FilterPreset, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                soundEngine.playTap();
                setPreset(key);
                setPageSize(40);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                preset === key
                  ? 'bg-[var(--accent-pink)] text-white border-[var(--accent-pink)]'
                  : 'bg-[var(--bg-paper)] border-[var(--border-sketch)] text-[var(--ink-muted)] hover:border-[var(--accent-pink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Results List */}
      <div className="text-xs font-bold text-[var(--ink-muted)]">
        Tìm thấy {filtered.length} từ phù hợp (bấm vào từng từ để xem ảnh thực tế &amp; nghe phát âm)
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleList.map((entry) => {
          const p = user.progress[entry.id];
          const topicInfo = TOPIC_MAP[entry.topic];
          return (
            <div
              key={entry.id}
              onClick={() => {
                soundEngine.playTap();
                setSelectedWord(entry);
              }}
              className="sketch-card rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-[var(--accent-pink)] transition-colors cursor-pointer"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-jp text-xl font-extrabold text-[var(--ink-primary)]">
                    {entry.word}
                  </span>
                  <span className="font-jp text-sm font-bold text-[var(--accent-pink)]">
                    {entry.reading}
                  </span>
                  {entry.hanviet && (
                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--bg-soft)] text-[var(--ink-muted)]">
                      {entry.hanviet}
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                  {entry.meaning}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                  <span>{topicInfo.emoji} {topicInfo.label}</span>
                  <span>•</span>
                  <span className="font-bold text-[var(--accent-coral)]">🔥 {entry.frequency} lần</span>
                  <WordSrsBadge progress={p} />
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speakJapanese(entry.word);
                }}
                className="p-2.5 rounded-full border border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--accent-pink)] hover:border-[var(--accent-pink)] shrink-0 cursor-pointer"
                title="Phát âm"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      {filtered.length > visibleList.length && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setPageSize((s) => s + 40)}
            className="btn-outline px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
          >
            Xem thêm ({filtered.length - visibleList.length} từ nữa)
          </button>
        </div>
      )}

      {/* Word Detail Modal with Real Photo */}
      {selectedWord && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setSelectedWord(null)}
        >
          <div
            className="sketch-card w-full max-w-md rounded-3xl p-5 sm:p-6 space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--ink-muted)]">
                Từ #{selectedWord.id} • Xuất hiện {selectedWord.frequency} lần
              </span>
              <button
                type="button"
                onClick={() => setSelectedWord(null)}
                className="p-1.5 rounded-full bg-[var(--bg-soft)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)] cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <RealPhotoFrame entry={selectedWord} />

            <div className="text-center space-y-1.5">
              <div className="font-jp text-3xl font-extrabold">{selectedWord.word}</div>
              <div className="font-jp text-xl font-bold text-[var(--accent-pink)]">
                {selectedWord.reading}
              </div>
              {selectedWord.hanviet && (
                <div className="text-xs font-bold uppercase text-[var(--ink-muted)]">
                  Hán Việt: {selectedWord.hanviet}
                </div>
              )}
              <div className="text-lg font-bold pt-1">{selectedWord.meaning}</div>
              {(() => {
                const wp = user.progress[selectedWord.id];
                const labelInfo = formatNextReviewLabel(wp, today);
                return (
                  <div className="mt-2 p-2.5 rounded-xl bg-[var(--bg-paper)] border border-[var(--border-sketch)] text-xs space-y-1">
                    <div className="font-bold text-[var(--ink-primary)]">{labelInfo.badgeText}</div>
                    <div className="text-[var(--ink-muted)]">{labelInfo.detailText}</div>
                    {wp && (
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        Đúng: <strong className="text-emerald-600">{wp.correctCount}</strong> • Sai:{' '}
                        <strong className="text-rose-500">{wp.wrongCount}</strong>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <button
              type="button"
              onClick={() => speakJapanese(selectedWord.word)}
              className="btn-primary w-full py-2.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Nghe phát âm tiếng Nhật
            </button>
          </div>
        </div>
      )}

      <SrsGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
};
