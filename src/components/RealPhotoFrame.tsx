import React, { useEffect, useState } from 'react';
import { RefreshCw, Image as ImageIcon } from 'lucide-react';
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
  const [imgBroken, setImgBroken] = useState(false);

  const topicInfo = TOPIC_MAP[entry.topic];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setImgBroken(false);
    setAttempt(0);

    getRealImageForWord(entry).then((res) => {
      if (!active) return;
      setImage(res);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [entry.id]);

  const handleRefreshPhoto = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextAttempt = attempt + 1;
    setAttempt(nextAttempt);
    setLoading(true);
    setImgBroken(false);
    const res = await getRealImageForWord(entry, {
      forceRefresh: true,
      attempt: nextAttempt,
    });
    setImage(res);
    setLoading(false);
  };

  const heightClass = compact ? 'h-32' : 'h-44 sm:h-48';

  return (
    <div
      className="relative rounded-xl p-2 bg-[var(--bg-card)] border-[1.5px] border-[var(--border-sketch)] shadow-sm"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Cute washi-tape accent */}
      <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-3.5 rounded-sm bg-[var(--accent-peach)] border border-[var(--border-sketch)] opacity-90 rotate-[-1.5deg] z-10" />

      <div
        className={`relative w-full ${heightClass} rounded-lg overflow-hidden bg-[var(--bg-soft)] flex items-center justify-center`}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-1.5 text-[var(--ink-muted)] animate-pulse">
            <ImageIcon className="w-6 h-6" />
            <span className="text-xs font-hand">Đang tìm ảnh thực tế...</span>
          </div>
        ) : image && !imgBroken ? (
          <>
            <img
              src={image.url}
              alt={entry.meaning}
              onError={() => setImgBroken(true)}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/55 text-white backdrop-blur-xs">
              {image.source === 'ja-wiki'
                ? '📷 Wikipedia JP'
                : image.source === 'vi-wiki'
                ? '📷 Wikipedia VN'
                : '📷 Wikimedia Commons'}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-3 gap-1">
            <span className="text-4xl">{topicInfo.emoji}</span>
            <span className="text-xs font-hand text-[var(--ink-muted)]">
              {topicInfo.label}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleRefreshPhoto}
          title="Tìm ảnh thực tế khác"
          className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-[var(--bg-card)]/90 border border-[var(--border-sketch)] text-[var(--ink-primary)] hover:text-[var(--accent-pink)] transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </div>
  );
};
