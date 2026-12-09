import React, { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { WordProgress } from '../types';
import {
  formatNextReviewLabel,
  SrsDeckSummary,
  StudyQueueMode,
} from '../services/srs';
import { soundEngine } from '../services/soundEffects';

export const SrsGuideModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="sketch-card w-full max-w-lg rounded-3xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-xl font-extrabold text-[var(--ink-primary)] flex items-center gap-2">
            <span>🧠</span> Cách hoạt động lịch ôn SRS
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-[var(--bg-soft)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
          <strong>SRS (Lặp lại ngắt quãng)</strong> giúp bạn gặp lại từ vựng{' '}
          <em>đúng lúc sắp quên</em> để tiết kiệm thời gian, không phải cày lại những từ đã nhớ.
        </p>

        <div className="space-y-2.5 text-xs sm:text-sm">
          <div className="p-3 rounded-2xl bg-[var(--bg-paper)] border border-[var(--border-sketch)] space-y-1.5">
            <div className="font-bold text-[var(--ink-primary)]">1. Khi bạn trả lời hoặc chấm thẻ:</div>
            <ul className="space-y-1 text-[var(--ink-muted)]">
              <li>
                • <strong className="text-rose-600 dark:text-rose-300">😵 Chưa thuộc / Sai</strong>: Đặt lại Lv.0,
                Flashcard sẽ nhắc lại ngay sau 3 thẻ (nếu sai nhiều thành <strong>🩹 Hay quên</strong>).
              </li>
              <li>
                • <strong className="text-amber-700 dark:text-amber-300">🤔 Tạm ổn / Đúng Quiz</strong>: Tạm ẩn{' '}
                <strong>+2 ngày</strong>, các lần sau giãn dần <strong>1.6x</strong> (tối đa 90 ngày).
              </li>
              <li>
                • <strong className="text-emerald-700 dark:text-emerald-300">🤩 Đã thuộc / Gõ đúng</strong>: Tạm ẩn{' '}
                <strong>+5 ngày</strong>, các lần sau giãn mạnh <strong>~2.2x</strong> (tối đa 180 ngày).
              </li>
            </ul>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--bg-paper)] border border-[var(--border-sketch)] space-y-1.5">
            <div className="font-bold text-[var(--ink-primary)]">2. Tỉ lệ từ mới &amp; từ cũ mỗi lượt:</div>
            <ul className="space-y-1 text-[var(--ink-muted)]">
              <li>
                • <strong>Trắc nghiệm &amp; Gõ từ (Thông minh):</strong> <strong>80% từ mới</strong> (8/10 từ) +{' '}
                <strong>20% từ cũ</strong> (2/10 từ đến hạn/cần ôn) xen kẽ, tránh lặp lại từ vừa làm xong.
              </li>
              <li>
                • <strong>Flashcard (Thông minh):</strong> ~65% từ mới + ~35% từ đến hạn ôn.
              </li>
              <li>
                • <strong>Tự do ôn tập:</strong> Bất cứ lúc nào muốn cày lại cả kho đã thuộc, hãy chuyển bộ lọc sang{' '}
                <strong>🔄 Ôn tự do (Cram)</strong>.
              </li>
            </ul>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-primary w-full py-2.5 rounded-xl text-sm font-bold cursor-pointer"
        >
          Đã hiểu rồi!
        </button>
      </div>
    </div>
  );
};

interface SummaryBarProps {
  summary: SrsDeckSummary;
  label?: string;
  onQuickMode?: (mode: StudyQueueMode) => void;
  compact?: boolean;
}

export const SrsDeckSummaryBar: React.FC<SummaryBarProps> = ({
  summary,
  label = 'Tiến độ mục đang học',
  onQuickMode,
  compact = false,
}) => {
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div
      className={`sketch-card rounded-2xl ${
        compact ? 'px-3.5 py-2.5 space-y-2' : 'p-4 space-y-2.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-primary)]">
          <span>{label}:</span>
          <span className="text-[var(--accent-pink)] font-extrabold">
            Đã thuộc {summary.mastered}/{summary.total} từ ({summary.percent}%)
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playTap();
            setGuideOpen(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--bg-paper)] border border-[var(--border-sketch)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)] hover:border-[var(--accent-pink)] transition-colors cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          Luật SRS
        </button>
      </div>

      <div className="h-2 rounded-full bg-[var(--bg-soft)] overflow-hidden border border-[var(--border-sketch)]/50">
        <div
          className="h-full bg-gradient-to-r from-[var(--accent-pink)] to-emerald-400 transition-all duration-300"
          style={{ width: `${Math.min(100, summary.percent)}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
        {onQuickMode ? (
          <>
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onQuickMode('new');
              }}
              className="px-2.5 py-1 rounded-full bg-[var(--bg-paper)] border border-[var(--border-sketch)] text-[var(--ink-muted)] hover:border-[var(--accent-pink)] hover:text-[var(--ink-primary)] cursor-pointer"
              title="Bấm để học chỉ từ mới chưa học"
            >
              🌱 Chưa học: {summary.unseen}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onQuickMode('due');
              }}
              className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 text-amber-800 dark:text-amber-200 hover:border-amber-500 cursor-pointer"
              title="Bấm để ôn riêng các từ đã đến hạn"
            >
              ⏰ Đến hạn: {summary.dueToday}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onQuickMode('cram');
              }}
              className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300/70 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500 cursor-pointer"
              title="Các từ đang tạm ẩn chờ ngày ôn; bấm để ôn tự do"
            >
              📅 Hẹn lịch: {summary.scheduledFuture}
            </button>
            {summary.leech > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  onQuickMode('leech');
                }}
                className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-300/70 text-rose-700 dark:text-rose-200 hover:border-rose-500 cursor-pointer"
                title="Bấm để ôn riêng từ hay quên"
              >
                🩹 Hay quên: {summary.leech}
              </button>
            )}
          </>
        ) : (
          <>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-paper)] border border-[var(--border-sketch)] text-[var(--ink-muted)]">
              🌱 Chưa học: {summary.unseen}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 text-amber-800 dark:text-amber-200">
              ⏰ Đến hạn: {summary.dueToday}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300/70 text-emerald-700 dark:text-emerald-300">
              📅 Đã thuộc &amp; hẹn lịch: {summary.scheduledFuture}
            </span>
            {summary.leech > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-300/70 text-rose-700 dark:text-rose-200">
                🩹 Hay quên: {summary.leech}
              </span>
            )}
          </>
        )}
      </div>

      <SrsGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
};

export const WordSrsBadge: React.FC<{ progress?: WordProgress }> = ({ progress }) => {
  const info = formatNextReviewLabel(progress);
  const colorMap: Record<typeof info.status, string> = {
    new: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300/60',
    due: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-300/60',
    leech: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 border-rose-300/60',
    scheduled: 'bg-[var(--bg-soft)] text-[var(--ink-muted)] border-[var(--border-sketch)]',
  };

  return (
    <span
      title={info.detailText}
      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 ${colorMap[info.status]}`}
    >
      {info.badgeText}
    </span>
  );
};
