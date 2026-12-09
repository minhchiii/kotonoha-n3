import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2, RotateCcw, Sparkles, Flame, Gift } from 'lucide-react';
import { Rating, TopicId, UserProfile, VocabEntry } from '../types';
import { TOPICS, TOPIC_MAP } from '../data/topics';
import {
  buildStudySession,
  evaluateWordReview,
  StudyQueueMode,
  summarizeSrsDeck,
} from '../services/srs';
import { soundEngine, speakJapanese } from '../services/soundEffects';
import { RealPhotoFrame } from './RealPhotoFrame';
import { SrsDeckSummaryBar, WordSrsBadge } from './SrsInfoUI';

interface Props {
  vocab: VocabEntry[];
  user: UserProfile;
  initialTopic?: TopicId | 'all';
  initialMinFreq?: number;
  initialMode?: StudyQueueMode;
  onRateWord: (wordId: number, rating: Rating, xpEarned: number) => void;
  onComboChange: (combo: number) => void;
  onUnlockMysteryReward: () => { message: string; xpBonus: number };
}

export const FlashcardMode: React.FC<Props> = ({
  vocab,
  user,
  initialTopic = 'all',
  initialMinFreq = 0,
  initialMode = 'smart',
  onRateWord,
  onComboChange,
  onUnlockMysteryReward,
}) => {
  const [topic, setTopic] = useState<TopicId | 'all'>(initialTopic);
  const [minFreq, setMinFreq] = useState<number>(initialMinFreq);
  const [mode, setMode] = useState<StudyQueueMode>(initialMode);
  const [queue, setQueue] = useState<VocabEntry[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [combo, setCombo] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [mysteryReward, setMysteryReward] = useState<{ message: string; xpBonus: number } | null>(null);

  const progressRef = useRef(user.progress);
  progressRef.current = user.progress;
  const completedInSittingRef = useRef<Set<number>>(new Set());

  const startSession = useCallback(
    (t = topic, f = minFreq, m: StudyQueueMode = mode) => {
      if (m === 'cram') {
        completedInSittingRef.current.clear();
      }
      const cards = buildStudySession(vocab, progressRef.current, {
        limit: 12,
        topic: t,
        minFreq: f,
        mode: m,
        excludeIds: m === 'cram' ? undefined : completedInSittingRef.current,
      });
      setQueue(cards);
      setIndex(0);
      setFlipped(false);
      setCombo(0);
      onComboChange(0);
      setSessionXp(0);
      setCompletedCount(0);
      setMysteryReward(null);
    },
    [vocab, topic, minFreq, mode, onComboChange]
  );

  useEffect(() => {
    setTopic(initialTopic);
    setMinFreq(initialMinFreq);
    setMode(initialMode);
    completedInSittingRef.current.clear();
    const cards = buildStudySession(vocab, progressRef.current, {
      limit: 12,
      topic: initialTopic,
      minFreq: initialMinFreq,
      mode: initialMode,
    });
    setQueue(cards);
    setIndex(0);
    setFlipped(false);
    setMysteryReward(null);
  }, [initialTopic, initialMinFreq, initialMode, vocab]);

  const current = queue[index];
  const isFinished = queue.length > 0 && index >= queue.length;

  useEffect(() => {
    if (current && user.autoSpeak && !flipped) {
      speakJapanese(current.word);
    }
  }, [current?.id, user.autoSpeak]);

  const handleFlip = useCallback(() => {
    if (!current) return;
    soundEngine.playFlip();
    setFlipped((f) => !f);
  }, [current]);

  const handleRate = useCallback(
    (rating: Rating) => {
      if (!current) return;
      let nextCombo = combo;
      let xpGain = 10;

      if (rating === 'again') {
        nextCombo = 0;
        xpGain = 4;
        soundEngine.playWrong();
        // Re-queue 3 cards later so user learns it before finishing!
        setQueue((prev) => {
          const insertAt = Math.min(prev.length, index + 4);
          const copy = [...prev];
          copy.splice(insertAt, 0, current);
          return copy;
        });
      } else {
        nextCombo = combo + 1;
        const feverMult = nextCombo >= 5 ? 2 : 1;
        xpGain = (rating === 'easy' ? 15 : 12) * feverMult;
        soundEngine.playCorrect(nextCombo);
        completedInSittingRef.current.add(current.id);
      }

      // Update progressRef synchronously so starting the next session immediately sees the new interval!
      progressRef.current = {
        ...progressRef.current,
        [current.id]: evaluateWordReview(progressRef.current[current.id], current.id, rating),
      };

      setCombo(nextCombo);
      onComboChange(nextCombo);
      setSessionXp((x) => x + xpGain);
      setCompletedCount((c) => c + 1);
      onRateWord(current.id, rating, xpGain);

      const nextIdx = index + 1;
      setFlipped(false);
      setIndex(nextIdx);

      if (nextIdx >= queue.length && rating !== 'again') {
        soundEngine.playCelebration();
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.7 },
          colors: ['#EA6B82', '#F9C6D0', '#F7DC94', '#B9CEE3'],
        });
        const reward = onUnlockMysteryReward();
        setMysteryReward(reward);
      }
    },
    [current, combo, index, queue.length, onComboChange, onRateWord, onUnlockMysteryReward]
  );

  // Keyboard shortcuts: Space = flip, 1/2/3 = rate, A = audio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (!current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        speakJapanese(current.word);
      } else if (flipped && e.key === '1') {
        handleRate('again');
      } else if (flipped && e.key === '2') {
        handleRate('good');
      } else if (flipped && e.key === '3') {
        handleRate('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, flipped, handleFlip, handleRate]);

  const progressPct = useMemo(() => {
    if (queue.length === 0) return 0;
    return Math.min(100, Math.round((index / queue.length) * 100));
  }, [index, queue.length]);

  const isFever = combo >= 5;

  const deckSummary = useMemo(
    () => summarizeSrsDeck(vocab, user.progress, { topic, minFreq }),
    [vocab, user.progress, topic, minFreq]
  );

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Filter & Combo Bar */}
      <div className="sketch-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={topic}
            onChange={(e) => {
              const val = e.target.value as TopicId | 'all';
              setTopic(val);
              startSession(val, minFreq, mode);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)]"
          >
            <option value="all">Tất cả 11 chủ đề</option>
            {TOPICS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.emoji} {t.label}
              </option>
            ))}
          </select>

          <select
            value={minFreq}
            onChange={(e) => {
              const val = Number(e.target.value);
              setMinFreq(val);
              startSession(topic, val, mode);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)]"
          >
            <option value={0}>Mọi tần suất</option>
            <option value={5}>🔥 Siêu VIP (≥5 lần)</option>
            <option value={3}>⭐ Cốt lõi (≥3 lần)</option>
            <option value={2}>📌 Phổ thông (≥2 lần)</option>
          </select>

          <select
            value={mode}
            onChange={(e) => {
              const val = e.target.value as StudyQueueMode;
              setMode(val);
              startSession(topic, minFreq, val);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)]"
          >
            <option value="smart">✨ Thông minh (Mới + Đến hạn)</option>
            <option value="new">🌱 Chỉ học từ mới</option>
            <option value="due">⏰ Chỉ từ đến hạn ôn SRS</option>
            <option value="leech">🩹 Từ hay quên</option>
            <option value="cram">🔄 Ôn tự do (cả từ đã thuộc)</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {combo > 0 && (
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1 ${
                isFever
                  ? 'bg-[var(--accent-pink)] text-white animate-pulse'
                  : 'bg-[var(--accent-peach)] text-[var(--accent-pink)]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              {isFever ? `SAKURA FEVER x${combo} (x2 XP!)` : `Combo x${combo}`}
            </span>
          )}
        </div>
      </div>

      <SrsDeckSummaryBar
        summary={deckSummary}
        label="Tiến độ bộ thẻ đang lọc"
        onQuickMode={(m) => {
          setMode(m);
          startSession(topic, minFreq, m);
        }}
        compact
      />

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs font-bold text-[var(--ink-muted)]">
          <span>Tiến độ phiên học: {Math.min(index, queue.length)}/{queue.length} thẻ</span>
          <span>+{sessionXp} XP</span>
        </div>
        <div className="h-2.5 rounded-full bg-[var(--bg-soft)] overflow-hidden border border-[var(--border-sketch)]">
          <div
            className="h-full bg-[var(--accent-pink)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Empty State */}
      {queue.length === 0 && (
        <div className="sketch-card rounded-3xl p-8 text-center space-y-3">
          <p className="text-3xl">🎉</p>
          <h3 className="font-display text-2xl font-bold">
            Bạn đã học hết từ mới &amp; từ đến hạn ôn hôm nay trong mục này!
          </h3>
          <p className="font-hand text-sm text-[var(--ink-muted)]">
            Các từ bạn bấm &ldquo;Tạm ổn&rdquo; hoặc &ldquo;Đã thuộc&rdquo; đã được SRS hẹn ngày ôn ở tương lai để không làm phiền bạn.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setMode('cram');
                startSession(topic, minFreq, 'cram');
              }}
              className="btn-primary px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              🔄 Ôn tự do lại bộ này (Cram)
            </button>
            {(topic !== 'all' || minFreq > 0 || mode !== 'smart') && (
              <button
                type="button"
                onClick={() => {
                  setTopic('all');
                  setMinFreq(0);
                  setMode('smart');
                  startSession('all', 0, 'smart');
                }}
                className="btn-outline px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
              >
                🌱 Học từ mới toàn kho
              </button>
            )}
          </div>
        </div>
      )}

      {/* Finished Session + Mystery Box Reward */}
      {isFinished && (
        <div className="sketch-card rounded-3xl p-8 text-center space-y-4">
          <div className="text-4xl">🎁🌸</div>
          <h2 className="font-display text-3xl font-extrabold text-[var(--ink-primary)]">
            Hoàn thành xuất sắc!
          </h2>
          <p className="font-hand text-base text-[var(--ink-muted)]">
            Bạn đã ôn xong {completedCount} lượt thẻ và kiếm được <strong className="text-[var(--accent-pink)]">+{sessionXp} XP</strong>!
          </p>
          {mysteryReward && (
            <div className="p-4 rounded-2xl bg-[var(--accent-peach)] border-[1.5px] border-[var(--accent-pink)] max-w-md mx-auto">
              <div className="flex items-center justify-center gap-2 font-bold text-[var(--accent-pink)] mb-1">
                <Gift className="w-5 h-5" />
                Hộp Quà Mochi Bí Ẩn!
              </div>
              <p className="text-sm font-bold text-[var(--ink-primary)]">{mysteryReward.message}</p>
            </div>
          )}
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => startSession()}
              className="btn-primary px-6 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Học thêm 12 từ nữa
            </button>
          </div>
        </div>
      )}

      {/* Active Flashcard */}
      {current && !isFinished && (
        <div className="space-y-4">
          <div
            onClick={handleFlip}
            className="perspective-1000 cursor-pointer select-none"
          >
            <div
              className={`relative w-full min-h-[450px] transition-transform duration-500 preserve-3d ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* FRONT: Pure Active Recall (no spoiler photo!) */}
              <div className="absolute inset-0 backface-hidden sketch-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${TOPIC_MAP[current.topic].badgeBg}`}>
                      {TOPIC_MAP[current.topic].emoji} {TOPIC_MAP[current.topic].label}
                    </span>
                    <WordSrsBadge progress={user.progress[current.id]} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--accent-peach)] text-[var(--accent-pink)]">
                      🔥 Xuất hiện {current.frequency} lần
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakJapanese(current.word);
                      }}
                      className="p-2 rounded-full border border-[var(--border-sketch)] bg-[var(--bg-paper)] hover:border-[var(--accent-pink)] text-[var(--accent-pink)] cursor-pointer"
                      title="Phát âm tiếng Nhật (Phím A)"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Focused Japanese Word */}
                <div className="text-center my-auto py-8 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-widest text-[var(--ink-muted)]">
                    Từ vựng JLPT N3 #{current.id}
                  </div>
                  <div className="font-jp text-5xl sm:text-6xl font-extrabold text-[var(--ink-primary)] tracking-wide">
                    {current.word}
                  </div>
                  <p className="font-hand text-sm text-[var(--ink-muted)]">
                    Hãy thử tự nhớ cách đọc Hiragana &amp; nghĩa trước khi lật thẻ nhé!
                  </p>
                </div>

                <div className="text-center">
                  <p className="font-hand text-xs text-[var(--ink-muted)]">
                    Nhấn vào thẻ hoặc phím <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-soft)] border border-[var(--border-sketch)]">Space</kbd> để xem đáp án &amp; hình ảnh
                  </p>
                </div>
              </div>

              {/* BACK: Answer + Real Photo Anchor */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 sketch-card rounded-3xl p-5 sm:p-7 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[var(--ink-muted)]">
                      Từ #{current.id} • Đề thi N3 ({current.frequency} lần)
                    </span>
                    <WordSrsBadge progress={user.progress[current.id]} />
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakJapanese(current.word);
                    }}
                    className="px-3 py-1.5 rounded-full border border-[var(--border-sketch)] bg-[var(--bg-paper)] text-xs font-bold text-[var(--accent-pink)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Nghe lại
                  </button>
                </div>

                <div className="space-y-3 my-auto py-2">
                  <div className="text-center space-y-1">
                    <div className="flex items-center justify-center gap-3 flex-wrap">
                      <span className="font-jp text-3xl font-extrabold text-[var(--ink-primary)]">
                        {current.word}
                      </span>
                      <span className="font-jp text-2xl font-bold text-[var(--accent-pink)]">
                        {current.reading}
                      </span>
                    </div>
                    {current.hanviet && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-peach)] text-[var(--ink-primary)] text-xs font-bold">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--accent-pink)]" />
                        Hán Việt: <span className="uppercase">{current.hanviet}</span>
                      </div>
                    )}
                  </div>

                  {/* Real Photo on Answer Side */}
                  <RealPhotoFrame entry={current} compact />

                  <div className="p-3 rounded-2xl bg-[var(--bg-paper)] border border-[var(--border-sketch)] text-center">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Nghĩa tiếng Việt
                    </div>
                    <div className="text-lg sm:text-xl font-extrabold text-[var(--ink-primary)]">
                      {current.meaning}
                    </div>
                  </div>
                </div>

                <div className="text-center text-xs font-hand text-[var(--ink-muted)]">
                  Đánh giá mức độ ghi nhớ của bạn bên dưới nhé!
                </div>
              </div>
            </div>
          </div>

          {/* 3 SRS Rating Buttons */}
          {flipped ? (
            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => handleRate('again')}
                className="py-3 px-3 rounded-2xl border-[1.5px] border-rose-400 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 font-bold text-sm hover:bg-rose-100 transition-colors cursor-pointer"
              >
                <div>😵 Chưa thuộc</div>
                <div className="text-[11px] font-normal opacity-80">Học lại ngay (1)</div>
              </button>
              <button
                type="button"
                onClick={() => handleRate('good')}
                className="py-3 px-3 rounded-2xl border-[1.5px] border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 font-bold text-sm hover:bg-amber-100 transition-colors cursor-pointer"
              >
                <div>🤔 Tạm ổn</div>
                <div className="text-[11px] font-normal opacity-80">
                  +{evaluateWordReview(user.progress[current.id], current.id, 'good').intervalDays} ngày (2)
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleRate('easy')}
                className="py-3 px-3 rounded-2xl border-[1.5px] border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 font-bold text-sm hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <div>🤩 Đã thuộc</div>
                <div className="text-[11px] font-normal opacity-80">
                  +{evaluateWordReview(user.progress[current.id], current.id, 'easy').intervalDays} ngày (3)
                </div>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleFlip}
              className="btn-primary w-full py-3.5 rounded-2xl font-bold text-base cursor-pointer"
            >
              Lật thẻ xem đáp án
            </button>
          )}
        </div>
      )}
    </div>
  );
};
