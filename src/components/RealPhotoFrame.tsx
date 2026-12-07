import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { VocabEntry } from '../types';
import { TOPIC_MAP } from '../data/topics';
import { getRealImageForWord, RealImageResult } from '../services/realImageService';

interface Props {
  entry: VocabEntry;
  compact?: boolean;
}

export const RealPhotoFrame: React.FC<Props> = ({ entry, compact = false }) => {
  const [image, setImage] = useState<RealImageResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [useFallback, setUseFallback] = useState(false);
  const [allFailed, setAllFailed] = useState(false);

  const topicInfo = TOPIC_MAP[entry.topic];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setUseFallback(false);
    setAllFailed(false);
    setAttempt(0);

    getRealImageForWord(entry).then((res) => {
      if (!active) return;
      setImage(res);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [entry.id, entry.word, entry.meaning]);

  const handleRefreshArt = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextAttempt = attempt + 1;
    setAttempt(nextAttempt);
    setUseFallback(false);
    setAllFailed(false);
    const res = await getRealImageForWord(entry, {
      forceRefresh: true,
      attempt: nextAttempt,
    });
    setImage(res);
  };

  const heightClass = compact ? 'h-32' : 'h-40 sm:h-44';
  const imgSizeClass = compact ? 'w-22 h-22' : 'w-28 h-28 sm:w-32 sm:h-32';

  return (
    <div
      className="relative rounded-2xl p-2 bg-[var(--bg-card)] border-[1.5px] border-[var(--border-sketch)] shadow-xs"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Cute washi-tape accent */}
      <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-3 rounded-xs bg-[var(--accent-peach)] border border-[var(--border-sketch)] opacity-90 rotate-[-1.5deg] z-10" />

      <div
        className={`relative w-full ${heightClass} rounded-xl overflow-hidden bg-gradient-to-br from-[#FFF4F7] via-[#FFF9F0] to-[#F2F7FF] dark:from-[#2F2029] dark:via-[#271C23] dark:to-[#201A26] flex items-center justify-center`}
      >
        {loading ? (
          <div className="w-16 h-16 rounded-2xl bg-[var(--bg-soft)] animate-pulse" />
        ) : image && !allFailed ? (
          <img
            src={useFallback ? image.fallbackUrl : image.url}
            alt={entry.meaning}
            onError={() => {
              if (!useFallback) {
                setUseFallback(true);
              } else {
                setAllFailed(true);
              }
            }}
            className={`${imgSizeClass} object-contain drop-shadow-md transition-transform duration-300 hover:scale-110 select-none`}
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-3 gap-1">
            <span className="text-5xl">{ image?.emoji || topicInfo.emoji }</span>
            <span className="text-xs font-hand text-[var(--ink-muted)]">
              {topicInfo.label}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleRefreshArt}
          title="Đổi hình minh họa 3D khác"
          className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-[var(--bg-card)]/90 border border-[var(--border-sketch)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)] transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
