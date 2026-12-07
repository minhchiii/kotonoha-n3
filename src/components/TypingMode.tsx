import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2, Lightbulb, Flame, ArrowRight, RotateCcw } from 'lucide-react';
import { Rating, TopicId, UserProfile, VocabEntry } from '../types';
import { TOPICS } from '../data/topics';
import { buildStudySession } from '../services/srs';
import { normalizeReading, romajiToHiragana, romajiToKatakana } from '../services/romaji';
import { soundEngine, speakJapanese } from '../services/soundEffects';
import { RealPhotoFrame } from './RealPhotoFrame';

interface Props {
  vocab: VocabEntry[];
  user: UserProfile;
  onRateWord: (wordId: number, rating: Rating, xpEarned: number, isTypingCorrect?: boolean) => void;
  onComboChange: (combo: number) => void;
}

export const TypingMode: React.FC<Props> = ({ vocab, user, onRateWord, onComboChange }) => {
  const [topic, setTopic] = useState<TopicId | 'all'>('all');
  const [inputMode, setInputMode] = useState<'hiragana' | 'katakana' | 'ime'>('hiragana');
  const [queue, setQueue] = useState<VocabEntry[]>(() =>
    buildStudySession(vocab, user.progress, { limit: 10, mode: 'smart' })
  );
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [combo, setCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const isComposingRef = useRef(false);

  const current = queue[idx];
  const isDone = queue.length > 0 && idx >= queue.length;

  useEffect(() => {
    if (status === 'idle') {
      inputRef.current?.focus();
    }
  }, [idx, status]);

  const restart = (t = topic) => {
    const cards = buildStudySession(vocab, user.progress, { limit: 10, topic: t, mode: 'smart' });
    setQueue(cards);
    setIdx(0);
    setInput('');
    setShowHint(false);
    setStatus('idle');
    setCombo(0);
    onComboChange(0);
    setCorrectCount(0);
  };

  const convertValue = (val: string, finalize = false) => {
    if (inputMode === 'ime') return val;
    if (inputMode === 'katakana') return romajiToKatakana(val, finalize);
    return romajiToHiragana(val, finalize);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (status !== 'idle') return;
    soundEngine.playKeyTick();
    if (isComposingRef.current || inputMode === 'ime') {
      setInput(e.target.value);
      return;
    }
    setInput(convertValue(e.target.value, false));
  };

  const handleCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    if (inputMode !== 'ime') {
      // Preserve committed Kanji/Katakana from OS Japanese IME while converting stray ASCII if any
      const val = e.currentTarget.value;
      if (/[a-z]/i.test(val)) {
        setInput(convertValue(val, false));
      } else {
        setInput(val);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isComposingRef.current) return;
    if (!current) return;

    if (status !== 'idle') {
      handleNext();
      return;
    }

    const finalized = convertValue(input, true);
    setInput(finalized);

    const userAns = normalizeReading(finalized);
    const targetReading = normalizeReading(current.reading);
    const targetWord = normalizeReading(current.word);

    if (
      (userAns.length > 0 && (userAns === targetReading || userAns === targetWord)) ||
      (current.word && finalized.trim() === current.word.trim())
    ) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      onComboChange(nextCombo);
      setCorrectCount((c) => c + 1);
      setStatus('correct');
      soundEngine.playCorrect(nextCombo);
      onRateWord(current.id, 'easy', nextCombo >= 5 ? 30 : 20, true);
    } else {
      setCombo(0);
      onComboChange(0);
      setStatus('wrong');
      soundEngine.playWrong();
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
              restart(val);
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

          <div className="inline-flex rounded-xl p-0.5 bg-[var(--bg-soft)] border border-[var(--border-sketch)]">
            {(
              [
                ['hiragana', 'あ Hiragana'],
                ['katakana', 'ア Katakana'],
                ['ime', '漢 Kanji / IME'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setInputMode(m);
                  inputRef.current?.focus();
                }}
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

      {isDone ? (
        <div className="sketch-card rounded-3xl p-8 text-center space-y-4">
          <div className="text-4xl">⌨️✨</div>
          <h2 className="font-display text-3xl font-extrabold">
            Hoàn thành: {correctCount}/{queue.length} từ chính xác!
          </h2>
          <p className="font-hand text-base text-[var(--ink-muted)]">
            Gõ lại cách đọc Hiragana là cách kích hoạt trí nhớ chủ động cực mạnh đó!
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
          <div className="flex items-center justify-between text-xs font-bold text-[var(--ink-muted)]">
            <span>Từ {idx + 1}/{queue.length} • Gõ Hiragana / Katakana / Kanji</span>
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

          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={handleInputChange}
                onCompositionStart={handleCompositionStart}
                onCompositionEnd={handleCompositionEnd}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.nativeEvent.isComposing || isComposingRef.current)) {
                    e.preventDefault();
                  }
                }}
                placeholder={
                  inputMode === 'ime'
                    ? 'Gõ trực tiếp chữ Hán (Kanji), Katakana hoặc Hiragana...'
                    : inputMode === 'katakana'
                    ? 'Gõ Katakana hoặc Romaji (vd: resutoran → レストラン)...'
                    : 'Gõ Hiragana, Kanji (bộ gõ Nhật) hoặc Romaji...'
                }
                disabled={status !== 'idle'}
                className={`flex-1 px-4 py-3.5 rounded-2xl border-2 font-jp text-xl font-bold text-center focus:outline-none transition-colors ${
                  status === 'correct'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-200'
                    : status === 'wrong'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200'
                    : 'border-[var(--border-sketch)] bg-[var(--bg-paper)] focus:border-[var(--accent-pink)]'
                }`}
              />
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
