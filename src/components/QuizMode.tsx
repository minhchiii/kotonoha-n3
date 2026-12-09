import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2, Flame, ArrowRight, RotateCcw } from 'lucide-react';
import { Rating, TopicId, UserProfile, VocabEntry, WordProgress } from '../types';
import { TOPICS } from '../data/topics';
import {
  buildStudySession,
  evaluateWordReview,
  getRecentModeIds,
  recordRecentModeIds,
  StudyQueueMode,
  summarizeSrsDeck,
} from '../services/srs';
import { soundEngine, speakJapanese } from '../services/soundEffects';
import { RealPhotoFrame } from './RealPhotoFrame';
import { SrsDeckSummaryBar, WordSrsBadge } from './SrsInfoUI';

type QuizFormat = 'mondai1' | 'mondai2' | 'meaning' | 'mixed';

interface Question {
  entry: VocabEntry;
  kind: 'mondai1' | 'mondai2' | 'meaning';
  prompt: string;
  subLabel: string;
  options: { id: number; label: string; isCorrect: boolean }[];
}

interface Props {
  vocab: VocabEntry[];
  distractorPool?: VocabEntry[];
  user: UserProfile;
  initialTopic?: TopicId | 'all';
  initialMinFreq?: number;
  onRateWord: (wordId: number, rating: Rating, xpEarned: number, isQuizCorrect?: boolean) => void;
  onComboChange: (combo: number) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface QuizBuildResult {
  questions: Question[];
  usedCramFallback: boolean;
}

function buildQuestionSet(
  vocab: VocabEntry[],
  distractorSource: VocabEntry[],
  progress: Record<number, WordProgress>,
  format: QuizFormat,
  topic: TopicId | 'all',
  minFreq: number,
  studyMode: StudyQueueMode = 'smart',
  count = 10,
  excludeIds?: Set<number>
): QuizBuildResult {
  let chosen: VocabEntry[] = [];
  let usedCramFallback = false;

  if (studyMode === 'smart') {
    const sessionOpts = {
      limit: count,
      topic,
      minFreq,
      mode: 'smart' as const,
      newRatio: 0.8,
      interleave: true,
      rotateDue: true,
      includeEarlierStudiedAsOld: true,
    };
    chosen = buildStudySession(vocab, progress, {
      ...sessionOpts,
      excludeIds,
    });

    if (chosen.length < count && excludeIds && excludeIds.size > 0) {
      const picked = new Set(chosen.map((v) => v.id));
      const moreSmart = buildStudySession(vocab, progress, sessionOpts).filter(
        (v) => !picked.has(v.id)
      );
      chosen = [...chosen, ...moreSmart].slice(0, count);
    }

    if (chosen.length < count) {
      usedCramFallback = true;
      const picked = new Set(chosen.map((v) => v.id));
      const cramCandidates = buildStudySession(vocab, progress, {
        limit: Math.max(count * 3, vocab.length),
        topic,
        minFreq,
        mode: 'cram',
      }).filter((v) => !picked.has(v.id));
      const freshCram = cramCandidates.filter((v) => !excludeIds?.has(v.id));
      const repeatedCram = cramCandidates.filter((v) => excludeIds?.has(v.id));
      chosen = [...chosen, ...freshCram, ...repeatedCram].slice(0, count);
    }

    if (chosen.length === 0) {
      chosen = shuffle(vocab).slice(0, count);
    }
  } else {
    chosen = buildStudySession(vocab, progress, {
      limit: count,
      topic,
      minFreq,
      mode: studyMode,
      excludeIds: studyMode === 'cram' ? undefined : excludeIds,
      rotateDue: true,
    });
    if (chosen.length < count && studyMode !== 'cram' && excludeIds && excludeIds.size > 0) {
      const picked = new Set(chosen.map((v) => v.id));
      const moreMode = buildStudySession(vocab, progress, {
        limit: count,
        topic,
        minFreq,
        mode: studyMode,
        rotateDue: true,
      }).filter((v) => !picked.has(v.id));
      chosen = [...chosen, ...moreMode].slice(0, count);
    }
  }

  const questions: Question[] = chosen.map((entry): Question => {
    let kind: 'mondai1' | 'mondai2' | 'meaning';
    if (format === 'mixed') {
      const kinds: Array<'mondai1' | 'mondai2' | 'meaning'> =
        entry.scriptType === 'kanji' ? ['mondai1', 'mondai2', 'meaning'] : ['meaning'];
      kind = kinds[Math.floor(Math.random() * kinds.length)];
    } else if ((format === 'mondai1' || format === 'mondai2') && entry.scriptType !== 'kanji') {
      kind = 'meaning';
    } else {
      kind = format;
    }

    // Pick plausible distractors of similar length from full pool
    const distractors = shuffle(
      distractorSource.filter(
        (v) =>
          v.id !== entry.id &&
          v.reading !== entry.reading &&
          v.word !== entry.word &&
          Math.abs(v.reading.length - entry.reading.length) <= 2
      )
    ).slice(0, 3);

    if (kind === 'mondai1') {
      return {
        entry,
        kind,
        prompt: entry.word,
        subLabel: 'Mondai 1: Chọn cách đọc Hiragana đúng',
        options: shuffle([
          { id: entry.id, label: entry.reading, isCorrect: true },
          ...distractors.map((d) => ({ id: d.id, label: d.reading, isCorrect: false })),
        ]),
      };
    }

    if (kind === 'mondai2') {
      return {
        entry,
        kind,
        prompt: entry.reading,
        subLabel: 'Mondai 2: Chọn chữ Kanji tương ứng',
        options: shuffle([
          { id: entry.id, label: entry.word, isCorrect: true },
          ...distractors.map((d) => ({ id: d.id, label: d.word, isCorrect: false })),
        ]),
      };
    }

    return {
      entry,
      kind: 'meaning',
      prompt: entry.word,
      subLabel: 'Chọn nghĩa tiếng Việt chính xác',
      options: shuffle([
        { id: entry.id, label: entry.meaning, isCorrect: true },
        ...distractors.map((d) => ({ id: d.id, label: d.meaning, isCorrect: false })),
      ]),
    };
  });

  return { questions, usedCramFallback };
}

export const QuizMode: React.FC<Props> = ({
  vocab,
  distractorPool,
  user,
  initialTopic = 'all',
  initialMinFreq = 0,
  onRateWord,
  onComboChange,
}) => {
  const fullDistractors = distractorPool ?? vocab;
  const recentScope = useMemo(() => `quiz_${user.id}`, [user.id]);
  const progressRef = useRef(user.progress);
  progressRef.current = user.progress;

  const [format, setFormat] = useState<QuizFormat>('mixed');
  const [topic, setTopic] = useState<TopicId | 'all'>(initialTopic);
  const [minFreq, setMinFreq] = useState<number>(initialMinFreq);
  const [studyMode, setStudyMode] = useState<StudyQueueMode>('smart');
  const [quizState, setQuizState] = useState<QuizBuildResult>(() =>
    buildQuestionSet(
      vocab,
      fullDistractors,
      user.progress,
      'mixed',
      initialTopic,
      initialMinFreq,
      'smart',
      10,
      getRecentModeIds(`quiz_${user.id}`)
    )
  );
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);

  const questions = quizState.questions;

  const restart = useCallback(
    (f = format, t = topic, mf = minFreq, sm: StudyQueueMode = studyMode) => {
      setQuizState(
        buildQuestionSet(
          vocab,
          fullDistractors,
          progressRef.current,
          f,
          t,
          mf,
          sm,
          10,
          sm === 'cram' ? undefined : getRecentModeIds(recentScope)
        )
      );
      setIdx(0);
      setSelectedId(null);
      setScore(0);
      setCombo(0);
      onComboChange(0);
    },
    [vocab, fullDistractors, format, topic, minFreq, studyMode, recentScope, onComboChange]
  );

  useEffect(() => {
    setTopic(initialTopic);
    setMinFreq(initialMinFreq);
    setStudyMode('smart');
    restart(format, initialTopic, initialMinFreq, 'smart');
  }, [initialTopic, initialMinFreq, vocab]);

  const current = questions[idx];
  const isDone = questions.length > 0 && idx >= questions.length;
  const deckSummary = useMemo(
    () => summarizeSrsDeck(vocab, user.progress, { topic, minFreq }),
    [vocab, user.progress, topic, minFreq]
  );

  const handleSelect = (opt: { id: number; isCorrect: boolean }) => {
    if (selectedId !== null || !current) return;
    setSelectedId(opt.id);

    recordRecentModeIds(recentScope, [current.entry.id]);

    const rating: Rating = opt.isCorrect ? 'good' : 'again';
    progressRef.current = {
      ...progressRef.current,
      [current.entry.id]: evaluateWordReview(
        progressRef.current[current.entry.id],
        current.entry.id,
        rating
      ),
    };

    if (opt.isCorrect) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      onComboChange(nextCombo);
      setScore((s) => s + 1);
      soundEngine.playCorrect(nextCombo);
      const xp = nextCombo >= 5 ? 25 : 15;
      onRateWord(current.entry.id, 'good', xp, true);
    } else {
      setCombo(0);
      onComboChange(0);
      soundEngine.playWrong();
      onRateWord(current.entry.id, 'again', 3, false);
    }

    if (user.autoSpeak) {
      speakJapanese(current.entry.word);
    }
  };

  const handleNext = () => {
    soundEngine.playTap();
    const nextIdx = idx + 1;
    setIdx(nextIdx);
    setSelectedId(null);
    if (nextIdx >= questions.length) {
      soundEngine.playCelebration();
      if (score >= 7) {
        confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
      }
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Controls */}
      <div className="sketch-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <select
            value={format}
            onChange={(e) => {
              const val = e.target.value as QuizFormat;
              setFormat(val);
              restart(val, topic, minFreq);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--border-sketch)] bg-[var(--bg-paper)]"
          >
            <option value="mixed">🎯 Hỗn hợp chuẩn JLPT</option>
            <option value="mondai1">📝 Mondai 1 (Kanji → Hiragana)</option>
            <option value="mondai2">🈶 Mondai 2 (Hiragana → Kanji)</option>
            <option value="meaning">🇻🇳 Chọn Nghĩa Tiếng Việt</option>
          </select>

          <select
            value={topic}
            onChange={(e) => {
              const val = e.target.value as TopicId | 'all';
              setTopic(val);
              restart(format, val, minFreq);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--border-sketch)] bg-[var(--bg-paper)]"
          >
            <option value="all">Tất cả chủ đề</option>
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
              restart(format, topic, val, studyMode);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--border-sketch)] bg-[var(--bg-paper)]"
          >
            <option value={0}>Mọi tần suất</option>
            <option value={5}>🔥 Siêu VIP (≥5)</option>
            <option value={3}>⭐ Cốt lõi (≥3)</option>
          </select>

          <select
            value={studyMode}
            onChange={(e) => {
              const val = e.target.value as StudyQueueMode;
              setStudyMode(val);
              restart(format, topic, minFreq, val);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--border-sketch)] bg-[var(--bg-paper)]"
          >
            <option value="smart">✨ Thông minh (80% mới + 20% cũ)</option>
            <option value="new">🌱 Chỉ từ mới</option>
            <option value="due">⏰ Từ đến hạn ôn</option>
            <option value="leech">🩹 Từ hay quên</option>
            <option value="cram">🔄 Ôn tự do (cả từ đã thuộc)</option>
          </select>
        </div>

        {combo > 0 && (
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[var(--accent-peach)] text-[var(--accent-pink)] inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" />
            Combo x{combo}
          </span>
        )}
      </div>

      <SrsDeckSummaryBar
        summary={deckSummary}
        label="Tiến độ trắc nghiệm mục này"
        onQuickMode={(m) => {
          setStudyMode(m);
          restart(format, topic, minFreq, m);
        }}
        compact
      />

      {quizState.usedCramFallback && questions.length > 0 && (
        <div className="px-4 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 text-xs font-bold text-amber-800 dark:text-amber-200 text-center">
          🎉 Bạn đã hoàn thành hết từ mới &amp; từ đến hạn trong mục này hôm nay — đề đang trộn thêm từ ôn tự do để đủ 10 câu!
        </div>
      )}

      {/* Empty State for non-smart filter */}
      {questions.length === 0 ? (
        <div className="sketch-card rounded-3xl p-8 text-center space-y-3">
          <div className="text-4xl">🎉</div>
          <h3 className="font-display text-2xl font-bold">
            Không còn từ nào phù hợp trong bộ lọc này hôm nay!
          </h3>
          <p className="font-hand text-sm text-[var(--ink-muted)]">
            Các từ đã thuộc đã được SRS hẹn ngày ôn ở tương lai để không làm phiền bạn.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setStudyMode('cram');
                restart(format, topic, minFreq, 'cram');
              }}
              className="btn-primary px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              🔄 Ôn tự do (Cram)
            </button>
            <button
              type="button"
              onClick={() => {
                setTopic('all');
                setMinFreq(0);
                setStudyMode('smart');
                restart(format, 'all', 0, 'smart');
              }}
              className="btn-outline px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              ✨ Về chế độ Thông minh
            </button>
          </div>
        </div>
      ) : isDone ? (
        <div className="sketch-card rounded-3xl p-8 text-center space-y-4">
          <div className="text-4xl">{score >= 8 ? '🏆🌸' : '🐱💪'}</div>
          <h2 className="font-display text-3xl font-extrabold">
            Kết quả: {score}/{questions.length} câu đúng!
          </h2>
          <p className="font-hand text-base text-[var(--ink-muted)]">
            {score >= 8
              ? 'Đỉnh quá! Đàn mèo đang nhảy múa chúc mừng bạn đó!'
              : 'Mỗi lần làm sai là một lần não ghi nhớ sâu hơn. Thử thêm vòng nữa nhé!'}
          </p>
          <button
            type="button"
            onClick={() => restart()}
            className="btn-primary px-6 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Làm đề 10 câu mới
          </button>
        </div>
      ) : (
        <div className="sketch-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--ink-muted)]">
            <span>Câu {idx + 1}/{questions.length} • {current.subLabel}</span>
            <span className="text-[var(--accent-pink)]">Điểm: {score}</span>
          </div>

          <div className="text-center py-4 rounded-2xl bg-[var(--bg-paper)] border border-[var(--border-sketch)]">
            <div className="inline-flex items-center justify-center flex-wrap gap-2 mb-2">
              <WordSrsBadge progress={user.progress[current.entry.id]} />
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--accent-peach)] text-[var(--accent-pink)]">
                🔥 Tần suất thi: {current.entry.frequency} lần
              </span>
              <button
                type="button"
                onClick={() => speakJapanese(current.entry.word)}
                className="p-1.5 rounded-full border border-[var(--border-sketch)] bg-[var(--bg-card)] text-[var(--accent-pink)] cursor-pointer"
                title="Nghe phát âm"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="font-jp text-4xl sm:text-5xl font-extrabold text-[var(--ink-primary)]">
              {current.prompt}
            </div>
          </div>

          {/* 4 Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {current.options.map((opt, i) => {
              const answered = selectedId !== null;
              const isChosen = selectedId === opt.id;
              let styleClass =
                'border-[var(--border-sketch)] bg-[var(--bg-card)] hover:border-[var(--accent-pink)]';
              if (answered) {
                if (opt.isCorrect) {
                  styleClass =
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200';
                } else if (isChosen) {
                  styleClass =
                    'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200';
                } else {
                  styleClass = 'border-[var(--border-sketch)] opacity-55';
                }
              }

              return (
                <button
                  key={`${opt.id}_${i}`}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelect(opt)}
                  className={`p-4 rounded-2xl border-[1.5px] text-left font-bold transition-all cursor-pointer ${styleClass}`}
                >
                  <span className="inline-block w-6 text-xs text-[var(--ink-muted)]">{i + 1}.</span>
                  <span className={current.kind === 'meaning' ? 'text-sm sm:text-base' : 'font-jp text-lg'}>
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Post-answer Explanation + Real Photo */}
          {selectedId !== null && (
            <div className="pt-3 border-t border-[var(--border-sketch)] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <RealPhotoFrame entry={current.entry} compact />
                <div className="space-y-1.5 text-sm">
                  <div className="font-jp text-xl font-extrabold">{current.entry.word}</div>
                  <div className="font-jp text-lg font-bold text-[var(--accent-pink)]">
                    {current.entry.reading}
                  </div>
                  {current.entry.hanviet && (
                    <div className="text-xs font-bold uppercase text-[var(--ink-muted)]">
                      Hán Việt: {current.entry.hanviet}
                    </div>
                  )}
                  <div className="font-bold text-[var(--ink-primary)]">{current.entry.meaning}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="btn-primary w-full py-3 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {idx + 1 >= questions.length ? 'Xem tổng kết' : 'Câu tiếp theo'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
