import React, { useEffect, useState } from 'react';
import { RefreshCw, Link2, Image as ImageIcon, Check, X } from 'lucide-react';
import { VocabEntry } from '../types';
import { TOPIC_MAP } from '../data/topics';
import {
  getCustomPhotoForWord,
  getRealImageForWord,
  RealImageResult,
  setCustomPhotoForWord,
} from '../services/realImageService';

interface Props {
  entry: VocabEntry;
  compact?: boolean;
}

export const RealPhotoFrame: React.FC<Props> = ({ entry, compact = false }) => {
  const [image, setImage] = useState<RealImageResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [useFallback, setUseFallback] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const [editingUrl, setEditingUrl] = useState(false);
  const [customInput, setCustomInput] = useState('');

  const topicInfo = TOPIC_MAP[entry.topic];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setUseFallback(false);
    setImgBroken(false);
    setEditingUrl(false);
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

  const handleRefreshPhoto = async (e: React.MouseEvent) => {
    e.stopPropagation();
    // If user had a custom photo and clicks refresh, clear custom photo or cycle stock photos
    if (getCustomPhotoForWord(entry.id)) {
      setCustomPhotoForWord(entry.id, null);
    }
    const nextAttempt = attempt + 1;
    setAttempt(nextAttempt);
    setLoading(true);
    setUseFallback(false);
    setImgBroken(false);
    const res = await getRealImageForWord(entry, {
      forceRefresh: true,
      attempt: nextAttempt,
    });
    setImage(res);
    setLoading(false);
  };

  const handleOpenUrlEditor = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCustomInput(getCustomPhotoForWord(entry.id) || '');
    setEditingUrl((v) => !v);
  };

  const handleSaveCustomUrl = async (e: React.MouseEvent | React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCustomPhotoForWord(entry.id, customInput.trim() || null);
    setEditingUrl(false);
    setLoading(true);
    setUseFallback(false);
    setImgBroken(false);
    const res = await getRealImageForWord(entry, { forceRefresh: true, attempt: 0 });
    setImage(res);
    setLoading(false);
  };

  const heightClass = compact ? 'h-36 sm:h-40' : 'h-44 sm:h-52';

  return (
    <div
      className="relative rounded-2xl p-2 bg-[var(--bg-card)] border-[1.5px] border-[var(--border-sketch)] shadow-xs"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Cute washi-tape accent */}
      <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-3 rounded-xs bg-[var(--accent-peach)] border border-[var(--border-sketch)] opacity-90 rotate-[-1.5deg] z-10" />

      <div
        className={`relative w-full ${heightClass} rounded-xl overflow-hidden bg-[var(--bg-soft)] flex items-center justify-center`}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-1.5 text-[var(--ink-muted)] animate-pulse">
            <ImageIcon className="w-6 h-6" />
            <span className="text-xs font-hand">Đang tải ảnh minh họa...</span>
          </div>
        ) : image && !imgBroken ? (
          <>
            <img
              src={useFallback && image.fallbackUrl ? image.fallbackUrl : image.url}
              alt={entry.meaning}
              onError={() => {
                if (!useFallback && image.fallbackUrl) {
                  setUseFallback(true);
                } else {
                  setImgBroken(true);
                }
              }}
              className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
              loading="lazy"
            />
            <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/55 text-white backdrop-blur-xs">
              📷 {image.source}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-3 gap-1">
            <ImageIcon className="w-7 h-7 text-[var(--ink-muted)]" />
            <span className="text-xs font-hand text-[var(--ink-muted)]">
              {topicInfo.label}
            </span>
          </div>
        )}

        {/* Action buttons: Paste custom photo URL & Cycle stock photo */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
          <button
            type="button"
            onClick={handleOpenUrlEditor}
            title="Dán link ảnh riêng từ Google Images"
            className="p-1.5 rounded-full bg-[var(--bg-card)]/90 border border-[var(--border-sketch)] text-[var(--ink-primary)] hover:text-[var(--accent-pink)] transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRefreshPhoto}
            title="Đổi ảnh Stock khác"
            className="p-1.5 rounded-full bg-[var(--bg-card)]/90 border border-[var(--border-sketch)] text-[var(--ink-primary)] hover:text-[var(--accent-pink)] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Inline custom Google Images URL input overlay */}
        {editingUrl && (
          <div
            className="absolute inset-x-2 bottom-2 p-2 rounded-xl bg-[var(--bg-card)]/95 border border-[var(--accent-pink)] shadow-md flex items-center gap-1.5 z-20"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="url"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="Dán link ảnh (https://...)"
              className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[var(--border-sketch)] bg-[var(--bg-paper)] text-xs focus:outline-none focus:border-[var(--accent-pink)]"
            />
            <button
              type="button"
              onClick={handleSaveCustomUrl}
              title="Lưu ảnh này"
              className="p-1.5 rounded-lg bg-[var(--accent-pink)] text-white cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditingUrl(false);
              }}
              title="Đóng"
              className="p-1.5 rounded-lg bg-[var(--bg-soft)] text-[var(--ink-muted)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
