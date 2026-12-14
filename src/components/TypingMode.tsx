import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2, Lightbulb, Flame, ArrowRight, RotateCcw } from 'lucide-react';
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
import {
  findKanjiCandidates,
  hiraganaToKatakana,
  isJapaneseAnswerMatch,
  normalizeReading,
  romajiToHiragana,
  romajiToKatakana,
} from '../services/romaji';
import { soundEngine, speakJapanese } from '../services/soundEffects';
import { RealPhotoFrame } from './RealPhotoFrame';
import { SrsDeckSummaryBar, WordSrsBadge } from './SrsInfoUI';

interface Props {
  vocab: VocabEntry[];
  dictionary?: VocabEntry[];
  user: UserProfile;
  onRateWord: (wordId: number, rating: Rating, xpEarned: number, isTypingCorrect?: boolean) => void;
  onComboChange: (combo: number) => void;
}

function buildTypingQueue(
  vocab: VocabEntry[],
  progress: Record<number, WordProgress>,
  topic: TopicId | 'all',
  minFreq: number,
  queueMode: StudyQueueMode,
  recentScope: string
): VocabEntry[] {
  const recentIds = queueMode === 'cram' ? undefined : getRecentModeIds(recentScope);
  const baseOpts = {
    limit: 10,
    topic,
    minFreq,
    mode: queueMode,
    newRatio: 0.8,
    interleave: true,
    rotateDue: true,
    includeEarlierStudiedAsOld: true,
  };
  let cards = buildStudySession(vocab, progress, {
    ...baseOpts,
    excludeIds: recentIds,
  });
  if (cards.length < 10 && queueMode !== 'cram' && recentIds && recentIds.size > 0) {
    const picked = new Set(cards.map((v) => v.id));
    const more = buildStudySession(vocab, progress, baseOpts).filter(
      (v) => !picked.has(v.id)
    );
    cards = [...cards, ...more].slice(0, 10);
  }
  return cards;
}

export const TypingMode: React.FC<Props> = ({
  vocab,
  dictionary,
  user,
  onRateWord,
  onComboChange,
}) => {
  const fullDict = useMemo(() => {
    if (!dictionary) return vocab;
    const map = new Map<string, VocabEntry>();
    for (const w of vocab) map.set(`${w.word}_${w.reading}`, w);
    for (const w of dictionary) {
      const key = `${w.word}_${w.reading}`;
      if (!map.has(key)) map.set(key, w);
    }
    return Array.from(map.values());
  }, [vocab, dictionary]);

  const recentScope = useMemo(() => `typing_${user.id}`, [user.id]);
  const progressRef = useRef(user.progress);
  progressRef.current = user.progress;

  const [topic, setTopic] = useState<TopicId | 'all'>('all');
  const [minFreq, setMinFreq] = useState<number>(0);
  const [studyMode, setStudyMode] = useState<StudyQueueMode>('smart');
  const [inputMode, setInputMode] = useState<'hiragana' | 'katakana' | 'kanji'>('hiragana');
  const [queue, setQueue] = useState<VocabEntry[]>(() =>
    buildTypingQueue(vocab, user.progress, 'all', 0, 'smart', `typing_${user.id}`)
  );
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [selectedCandidateIdx, setSelectedCandidateIdx] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [combo, setCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const isComposingRef = useRef(false);
  // True only when a real Japanese IME (MS-IME, Gboard Japanese, iOS Kana) is composing kana/kanji
  const jpImeRef = useRef(false);
  const [jpImeActive, setJpImeActive] = useState(false);
  const [focused, setFocused] = useState(false);

  const current = queue[idx];
  const isDone = queue.length > 0 && idx >= queue.length;
  const deckSummary = useMemo(
    () => summarizeSrsDeck(vocab, user.progress, { topic, minFreq }),
    [vocab, user.progress, topic, minFreq]
  );

  useEffect(() => {
    if (status === 'idle') {
      inputRef.current?.focus();
    }
  }, [idx, status]);

  const resetCompositionState = () => {
    isComposingRef.current = false;
    jpImeRef.current = false;
    setJpImeActive(false);
  };

  const restart = (
    t = topic,
    queueMode: StudyQueueMode = studyMode,
    mf = minFreq
  ) => {
    const cards = buildTypingQueue(vocab, progressRef.current, t, mf, queueMode, recentScope);
    setQueue(cards);
    setIdx(0);
    setInput('');
    resetCompositionState();
    setSelectedCandidateIdx(0);
    setShowHint(false);
    setStatus('idle');
    setCombo(0);
    onComboChange(0);
    setCorrectCount(0);
  };

  useEffect(() => {
    setTopic('all');
    setMinFreq(0);
    setStudyMode('smart');
    restart('all', 'smart', 0);
  }, [vocab]);

  const convertValue = (val: string, mode = inputMode, finalize = false) => {
    if (mode === 'katakana') return romajiToKatakana(val, finalize);
    // Both 'hiragana' and 'kanji' convert Romaji -> Hiragana live so Kanji candidates appear!
    return romajiToHiragana(val, finalize);
  };

  // Live built-in Kanji IME candidates (active in 'kanji' mode, or whenever user types kana)
  const kanjiCandidates = useMemo(() => {
    if (status !== 'idle' || inputMode !== 'kanji') return [];
    return findKanjiCandidates(input, fullDict, 6);
  }, [input, inputMode, fullDict, status]);

  useEffect(() => {
    setSelectedCandidateIdx(0);
  }, [kanjiCandidates.length, input]);

  const commitKanjiCandidate = (candidate: VocabEntry) => {
    soundEngine.playTap();
    setInput(candidate.word);
    inputRef.current?.focus();
  };

  const handleModeSwitch = (nextMode: 'hiragana' | 'katakana' | 'kanji') => {
    soundEngine.playTap();
    resetCompositionState();
    setInputMode(nextMode);
    if (input && status === 'idle') {
      // Smoothly convert existing kana in the box if switching between Hiragana/Kanji and Katakana
      const hasKanji = /[\u4e00-\u9faf]/.test(input);
      if (!hasKanji) {
        if (nextMode === 'katakana') {
          setInput(hiraganaToKatakana(romajiToHiragana(input, false)));
        } else {
          setInput(normalizeReading(romajiToHiragana(input, false)));
        }
      }
    }
    inputRef.current?.focus();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (status !== 'idle') return;
    soundEngine.playKeyTick();
    const nativeComposing = (e.nativeEvent as InputEvent | undefined)?.isComposing;
    if (isComposingRef.current || nativeComposing) {
      // Do NOT touch value mid-IME composition so OS Japanese IME Kanji conversion works natively!
      setInput(e.target.value);
      return;
    }
    setInput(convertValue(e.target.value, inputMode, false));
  };

  const handleCompositionStart = () => {
    isComposingRef.current = true;
    jpImeRef.current = false;
    setJpImeActive(false);
  };

  const handleCompositionUpdate = (e: React.CompositionEvent<HTMLInputElement>) => {
    // Mobile Latin keyboards (Gboard, Samsung, macOS/iOS Telex) also "compose" each word until Space.
    // Only treat it as a Japanese IME if the composing text contains kana/kanji or fullwidth IME letters (e.g. MS-IME ｎ).
    if (/[\u3040-\u30ff\u4e00-\u9faf\uff21-\uff3a\uff41-\uff5a]/.test(e.data || '')) {
      jpImeRef.current = true;
      setJpImeActive(true);
    }
  };

  const handleCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    const val = e.currentTarget.value;
    if (jpImeRef.current) {
      // Real Japanese IME committed Kanji/Kana -> keep exactly as typed
      setInput(val);
    } else {
      // Latin keyboard finished a word -> commit the romaji conversion into the real value
      setInput(convertValue(val, inputMode, false));
    }
    jpImeRef.current = false;
    setJpImeActive(false);
  };

  // Live kana preview shown on top of the input so conversion appears on EVERY keystroke,
  // even while a mobile keyboard keeps the word in "composing" state (no need to press Space).
  const overlayActive = status === 'idle' && !jpImeActive && input.length > 0;
  const liveDisplay = overlayActive ? convertValue(input, inputMode, false) : '';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (jpImeRef.current) {
      if (e.key === 'Enter') e.preventDefault();
      return;
    }

    if (status === 'idle' && inputMode === 'kanji' && kanjiCandidates.length > 0) {
      // Spacebar commits or cycles Kanji candidate just like real Japanese IME!
      if (e.key === ' ') {
        e.preventDefault();
        commitKanjiCandidate(kanjiCandidates[selectedCandidateIdx] ?? kanjiCandidates[0]);
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'Tab') {
        e.preventDefault();
        setSelectedCandidateIdx((prev) => (prev + 1) % kanjiCandidates.length);
        return;
      }
      if (e.key >= '1' && e.key <= '6') {
        const numIdx = Number(e.key) - 1;
        if (kanjiCandidates[numIdx]) {
          e.preventDefault();
          commitKanjiCandidate(kanjiCandidates[numIdx]);
          return;
        }
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (jpImeRef.current) return;
    isComposingRef.current = false;
    if (!current) return;

    if (status !== 'idle') {
      handleNext();
      return;
    }

    const hasKanji = /[\u4e00-\u9faf]/.test(input);
    const finalized = hasKanji ? input.trim() : convertValue(input, inputMode, true);
    setInput(finalized);

    recordRecentModeIds(recentScope, [current.id]);

    if (isJapaneseAnswerMatch(finalized, current)) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      onComboChange(nextCombo);
      setCorrectCount((c) => c + 1);
      setStatus('correct');
      soundEngine.playCorrect(nextCombo);
      progressRef.current = {
        ...progressRef.current,
        [current.id]: evaluateWordReview(progressRef.current[current.id], current.id, 'easy'),
      };
      onRateWord(current.id, 'easy', nextCombo >= 5 ? 30 : 20, true);
    } else {
      setCombo(0);
      onComboChange(0);
      setStatus('wrong');
      soundEngine.playWrong();
      progressRef.current = {
        ...progressRef.current,
        [current.id]: evaluateWordReview(progressRef.current[current.id], current.id, 'again'),
      };
      onRateWord(current.id, 'again', 3, false);
    }

    if (user.autoSpeak) {
      speakJapanese(current.word);
    }
  };

  const handleNext = () => {
    soundEngine.playTap();
    const nextIdx = idx + 1;
    setIdx(nextIdx);
    setInput('');
    resetCompositionState();
    setSelectedCandidateIdx(0);
    setShowHint(false);
    setStatus('idle');
    if (nextIdx >= queue.length) {
      soundEngine.playCelebration();
      if (correctCount >= 7) {
        confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
      }
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="sketch-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={topic}
            onChange={(e) => {
              const val = e.target.value as TopicId | 'all';
              setTopic(val);
              restart(val, studyMode, minFreq);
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
              restart(topic, studyMode, val);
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
              restart(topic, val, minFreq);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[var(--border-sketch)] bg-[var(--bg-paper)]"
          >
            <option value="smart">✨ Thông minh (80% mới + 20% cũ)</option>
            <option value="new">🌱 Chỉ từ mới</option>
            <option value="due">⏰ Từ đến hạn ôn</option>
            <option value="leech">🩹 Từ hay quên</option>
            <option value="cram">🔄 Ôn tự do (cả từ đã thuộc)</option>
          </select>

          <div className="inline-flex rounded-xl p-0.5 bg-[var(--bg-soft)] border border-[var(--border-sketch)]">
            {(
              [
                ['hiragana', 'あ Hiragana'],
                ['katakana', 'ア Katakana'],
                ['kanji', '漢 Kanji'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => handleModeSwitch(m)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  inputMode === m
                    ? 'bg-[var(--bg-card)] text-[var(--accent-pink)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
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
        label="Tiến độ luyện gõ mục này"
        onQuickMode={(m) => {
          setStudyMode(m);
          restart(topic, m, minFreq);
        }}
        compact
      />

      {queue.length === 0 ? (
        <div className="bg-[#fffdfb] border border-[#f2dede] rounded-3xl p-8 text-center shadow-sm max-w-xl mx-auto">
          <div className="text-4xl mb-3">🎉</div>
          <h3 className="font-display text-2xl text-[#5a3b3b] mb-2">
            Bạn đã gõ hết từ mới &amp; từ đến hạn hôm nay!
          </h3>
          <p className="text-sm text-[#8a6a6a] mb-6 leading-relaxed">
            Các từ đã thuộc sẽ tạm ẩn theo lịch SRS để nhường chỗ cho từ mới và không bị lặp lại liên tục.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setStudyMode('cram');
                restart(topic, 'cram', minFreq);
              }}
              className="px-5 py-2.5 rounded-2xl bg-[#fff0f2] text-[#d94f6d] font-medium hover:bg-[#ffe3e8] transition border border-[#f8ccd4] cursor-pointer"
            >
              🔄 Luyện gõ tự do (Cram)
            </button>
            {(topic !== 'all' || minFreq > 0 || studyMode !== 'smart') && (
              <button
                type="button"
                onClick={() => {
                  setTopic('all');
                  setMinFreq(0);
                  setStudyMode('smart');
                  restart('all', 'smart', 0);
                }}
                className="px-5 py-2.5 rounded-2xl bg-[#d94f6d] text-white font-medium hover:bg-[#c43e5c] transition shadow-sm cursor-pointer"
              >
                🌱 Luyện từ mới toàn kho
              </button>
            )}
          </div>
        </div>
      ) : isDone ? (
        <div className="sketch-card rounded-3xl p-8 text-center space-y-4">
          <div className="text-4xl">⌨️✨</div>
          <h2 className="font-display text-3xl font-extrabold">
            Hoàn thành: {correctCount}/{queue.length} từ chính xác!
          </h2>
          <p className="font-hand text-base text-[var(--ink-muted)]">
            Gõ từ bằng Hiragana, Katakana hoặc chọn chữ Kanji giúp não khắc sâu mặt chữ cực nhanh!
          </p>
          <button
            type="button"
            onClick={() => restart()}
            className="btn-primary px-6 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Luyện thêm 10 từ
          </button>
        </div>
      ) : current ? (
        <form onSubmit={handleSubmit} className="sketch-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--ink-muted)]">
            <div className="flex flex-wrap items-center gap-2">
              <span>Từ {idx + 1}/{queue.length} • Gõ Hiragana / Katakana / Kanji</span>
              <WordSrsBadge progress={user.progress[current.id]} />
            </div>
            <span>🔥 Tần suất: {current.frequency} lần</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <RealPhotoFrame entry={current} compact />

            <div className="space-y-2 text-center sm:text-left">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Nghĩa tiếng Việt
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--ink-primary)]">
                {current.meaning}
              </div>

              {showHint && (
                <div className="text-sm font-jp font-bold text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-3 py-1 rounded-lg inline-block">
                  Gợi ý: {current.word.slice(0, 1)}… ({current.reading.slice(0, 2)}…)
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={handleInputChange}
                onCompositionStart={handleCompositionStart}
                onCompositionUpdate={handleCompositionUpdate}
                onCompositionEnd={handleCompositionEnd}
                onKeyDown={handleKeyDown}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                  setFocused(false);
                  resetCompositionState();
                }}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={
                  inputMode === 'kanji'
                    ? 'Gõ romaji (vd: sanka) rồi bấm Space / chọn chữ Hán bên dưới...'
                    : inputMode === 'katakana'
                    ? 'Gõ Romaji tự chuyển sang Katakana (vd: sanka → サンカ)...'
                    : 'Gõ Romaji tự chuyển sang Hiragana (vd: sanka → さんか)...'
                }
                disabled={status !== 'idle'}
                className={`w-full px-4 py-3.5 rounded-2xl border-2 font-jp text-xl font-bold text-center focus:outline-none transition-colors ${
                  overlayActive ? 'text-transparent caret-transparent' : ''
                } ${
                  status === 'correct'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-200'
                    : status === 'wrong'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200'
                    : 'border-[var(--border-sketch)] bg-[var(--bg-paper)] focus:border-[var(--accent-pink)]'
                }`}
              />
              {overlayActive && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 font-jp text-xl font-bold text-[var(--ink-primary)] overflow-hidden whitespace-nowrap"
                >
                  <span>{liveDisplay}</span>
                  {focused && (
                    <span className="ml-0.5 inline-block w-[2px] h-6 rounded-full bg-[var(--accent-pink)] animate-pulse" />
                  )}
                </div>
              )}
              </div>
              {status === 'idle' && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setShowHint(true);
                  }}
                  className="btn-outline px-3.5 rounded-2xl font-bold text-sm cursor-pointer"
                  title="Xem gợi ý chữ đầu"
                >
                  <Lightbulb className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Built-in Web Kanji IME Candidate Bar */}
            {status === 'idle' && inputMode === 'kanji' && (
              <div className="p-2.5 rounded-2xl bg-[var(--bg-paper)] border border-[var(--border-sketch)] space-y-1.5">
                {kanjiCandidates.length > 0 ? (
                  <>
                    <div className="text-[11px] font-hand text-[var(--ink-muted)] flex items-center justify-between px-1">
                      <span>Chọn chữ Kanji (nhấn phím <strong>Space</strong> hoặc số <strong>1–{kanjiCandidates.length}</strong>):</span>
                      <span className="hidden sm:inline">Tab để đổi chữ</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {kanjiCandidates.map((cand, cIdx) => {
                        const active = cIdx === selectedCandidateIdx;
                        return (
                          <button
                            key={`${cand.id}_${cand.word}`}
                            type="button"
                            onClick={() => commitKanjiCandidate(cand)}
                            className={`px-3 py-1.5 rounded-xl border text-sm font-jp font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'border-[var(--accent-pink)] bg-[var(--accent-peach)] text-[var(--ink-primary)] shadow-xs'
                                : 'border-[var(--border-sketch)] bg-[var(--bg-card)] hover:border-[var(--accent-pink)]'
                            }`}
                          >
                            <span className="text-[11px] text-[var(--accent-pink)] font-extrabold">
                              {cIdx + 1}.
                            </span>
                            <span>{cand.word}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="text-xs font-hand text-[var(--ink-muted)] px-1">
                    {/[\u4e00-\u9faf]/.test(input)
                      ? '✓ Đã chọn chữ Kanji! Nhấn Enter để kiểm tra đáp án.'
                      : 'Hãy gõ cách đọc bằng Romaji (vd: sanka, ryuugaku) — danh sách chữ Kanji sẽ hiện ngay tại đây để bạn chọn (không cần cài bộ gõ tiếng Nhật)!'}
                  </div>
                )}
              </div>
            )}
          </div>

          {status !== 'idle' && (
            <div className="p-4 rounded-2xl bg-[var(--bg-paper)] border border-[var(--border-sketch)] flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[var(--ink-muted)]">
                  {status === 'correct' ? '🎉 Chính xác tuyệt đối!' : '💡 Đáp án đúng là:'}
                </div>
                <div className="font-jp text-2xl font-extrabold text-[var(--ink-primary)]">
                  {current.word}{' '}
                  <span className="text-[var(--accent-pink)] text-xl">({current.reading})</span>
                </div>
                {current.hanviet && (
                  <div className="text-xs font-bold text-[var(--ink-muted)] mt-0.5">
                    Hán Việt / Ghi chú: {current.hanviet}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => speakJapanese(current.word)}
                className="p-2.5 rounded-full border border-[var(--border-sketch)] bg-[var(--bg-card)] text-[var(--accent-pink)] cursor-pointer"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>
          )}

          {status === 'idle' ? (
            <button
              type="submit"
              className="btn-primary w-full py-3 rounded-xl font-bold text-sm cursor-pointer"
            >
              Kiểm tra đáp án (Enter)
            </button>
          ) : (
            <button
              type="submit"
              className="btn-primary w-full py-3 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              Tiếp tục <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </form>
      ) : null}
    </div>
  );
};
