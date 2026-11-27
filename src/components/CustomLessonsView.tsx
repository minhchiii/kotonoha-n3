import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Plus,
  Upload,
  Trash2,
  Download,
  Search,
  Check,
  Sparkles,
  FileText,
} from 'lucide-react';
import { AppTab, CustomLesson, UserProfile, VocabEntry } from '../types';
import { parseLessonText } from '../services/lessonParser';
import { soundEngine } from '../services/soundEffects';

interface Props {
  user: UserProfile;
  vocab: VocabEntry[];
  onSaveLessons: (lessons: CustomLesson[]) => void;
  onStartLessonMode: (lesson: CustomLesson, targetTab: AppTab) => void;
}

const SAMPLE_TEXT = `予約 | よやく | Dự Ước | Đặt trước
締め切り | しめきり | Đế Thiết | Hạn chót
打ち合わせ | うちあわせ | - | Họp bàn trước
やりがい | やりがい | - | Giá trị, sự hứng thú trong công việc`;

export const CustomLessonsView: React.FC<Props> = ({
  user,
  vocab,
  onSaveLessons,
  onStartLessonMode,
}) => {
  const lessons = user.customLessons ?? [];
  const [creating, setCreating] = useState(lessons.length === 0);
  const [importMethod, setImportMethod] = useState<'paste' | 'file' | 'pick'>('paste');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rawText, setRawText] = useState('');
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsedWords = useMemo(() => {
    if (importMethod === 'pick') {
      const idSet = new Set(pickedIds);
      return vocab.filter((v) => idSet.has(v.id));
    }
    return parseLessonText(rawText, vocab);
  }, [importMethod, pickedIds, rawText, vocab]);

  const pickerResults = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const list = q
      ? vocab.filter((v) =>
          `${v.word} ${v.reading} ${v.hanviet} ${v.meaning}`.toLowerCase().includes(q)
        )
      : vocab;
    return list.slice(0, 30);
  }, [pickerSearch, vocab]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const content = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        const json = JSON.parse(content);
        if (json && Array.isArray(json.words)) {
          const imported: CustomLesson = {
            id: `lesson_${Date.now()}`,
            title: json.title || file.name.replace(/\.json$/i, ''),
            description: json.description || 'Bài học nhập từ file JSON',
            createdAt: new Date().toISOString(),
            words: json.words,
          };
          soundEngine.playCelebration();
          onSaveLessons([imported, ...lessons]);
          setCreating(false);
          return;
        }
        if (Array.isArray(json)) {
          const lines = json
            .map((item) =>
              [item.word, item.reading, item.hanviet || '-', item.meaning].filter(Boolean).join(' | ')
            )
            .join('\n');
          setRawText(lines);
          setImportMethod('paste');
          if (!title) setTitle(file.name.replace(/\.json$/i, ''));
          return;
        }
      }
      setRawText(content);
      setImportMethod('paste');
      if (!title) setTitle(file.name.replace(/\.(csv|txt)$/i, ''));
      soundEngine.playTap();
    } catch {
      soundEngine.playWrong();
      setError('Không thể đọc file này. Hãy kiểm tra định dạng UTF-8 (.txt, .csv, .json).');
    }
  };

  const handleCreateLesson = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Bạn hãy đặt tên cho bài học nhé.');
      return;
    }
    if (parsedWords.length === 0) {
      setError('Bài học chưa có từ vựng nào hợp lệ.');
      return;
    }

    const newLesson: CustomLesson = {
      id: `lesson_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      description: description.trim() || `${parsedWords.length} từ vựng tự chọn`,
      createdAt: new Date().toISOString(),
      words: parsedWords,
    };

    soundEngine.playCelebration();
    onSaveLessons([newLesson, ...lessons]);
    setTitle('');
    setDescription('');
    setRawText('');
    setPickedIds([]);
    setCreating(false);
  };

  const handleDeleteLesson = (lessonId: string) => {
    soundEngine.playTap();
    onSaveLessons(lessons.filter((l) => l.id !== lessonId));
  };

  const handleExportLesson = (lesson: CustomLesson) => {
    soundEngine.playTap();
    const blob = new Blob([JSON.stringify(lesson, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lesson.title.replace(/\s+/g, '-').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const togglePickWord = (id: number) => {
    soundEngine.playTap();
    setPickedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--ink-primary)]">
            Bài Học Riêng Của Bạn
          </h1>
          <p className="font-hand text-sm text-[var(--ink-muted)]">
            Import danh sách từ vựng theo từng bài học để luyện riêng Flashcard, Quiz và Gõ từ.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playTap();
            setCreating((c) => !c);
          }}
          className="btn-primary px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {creating ? 'Đóng khung tạo' : 'Import bài học mới'}
        </button>
      </div>

      {/* Create / Import Form */}
      {creating && (
        <form onSubmit={handleCreateLesson} className="sketch-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                Tên bài học *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="vd: Mimikara Bài 1 - Công việc"
                className="w-full px-3.5 py-2 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-sm focus:outline-none focus:border-[var(--accent-pink)]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                Mô tả ngắn (tùy chọn)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="vd: Ôn trước kiểm tra thứ 6"
                className="w-full px-3.5 py-2 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-sm focus:outline-none focus:border-[var(--accent-pink)]"
              />
            </div>
          </div>

          {/* 3 Input Methods */}
          <div className="flex flex-wrap gap-2 p-1 rounded-xl bg-[var(--bg-soft)]">
            <button
              type="button"
              onClick={() => setImportMethod('paste')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                importMethod === 'paste'
                  ? 'bg-[var(--bg-card)] text-[var(--accent-pink)] shadow-xs'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              📋 Dán văn bản / CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setImportMethod('file');
                fileInputRef.current?.click();
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                importMethod === 'file'
                  ? 'bg-[var(--bg-card)] text-[var(--accent-pink)] shadow-xs'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              📁 Tải file .TXT / .CSV / .JSON
            </button>
            <button
              type="button"
              onClick={() => setImportMethod('pick')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                importMethod === 'pick'
                  ? 'bg-[var(--bg-card)] text-[var(--accent-pink)] shadow-xs'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              ✅ Chọn từ kho 1.653 từ
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.csv,.tsv,.json"
            onChange={handleFileUpload}
            className="hidden"
          />

          {importMethod !== 'pick' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-hand text-[var(--ink-muted)]">
                  Mỗi dòng 1 từ: <code>Từ vựng | Hiragana | Hán Việt | Nghĩa</code> (hoặc chỉ <code>Từ | Nghĩa</code>)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setRawText(SAMPLE_TEXT);
                    if (!title) setTitle('Bài học mẫu - Công sở');
                  }}
                  className="font-bold text-[var(--accent-pink)] hover:underline cursor-pointer"
                >
                  Điền mẫu thử
                </button>
              </div>

              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={'予約 | よやく | Dự Ước | Đặt trước\n会議 | かいぎ | Hội Nghị | Cuộc họp'}
                className="w-full p-3.5 rounded-2xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] font-jp text-sm focus:outline-none focus:border-[var(--accent-pink)]"
              />

              {importMethod === 'file' && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-outline px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Chọn file khác từ máy
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Tìm từ trong kho N3 để thêm vào bài học..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-sketch)] bg-[var(--bg-paper)] text-sm"
                />
              </div>

              <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
                {pickerResults.map((w) => {
                  const selected = pickedIds.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => togglePickWord(w.id)}
                      className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs cursor-pointer ${
                        selected
                          ? 'border-[var(--accent-pink)] bg-[var(--accent-peach)]'
                          : 'border-[var(--border-sketch)] bg-[var(--bg-paper)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-jp font-extrabold text-sm mr-1.5">{w.word}</span>
                        <span className="font-jp text-[var(--accent-pink)] font-bold">{w.reading}</span>
                        <div className="truncate text-[var(--ink-muted)]">{w.meaning}</div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                          selected
                            ? 'bg-[var(--accent-pink)] border-[var(--accent-pink)] text-white'
                            : 'border-[var(--border-sketch)]'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Preview Count */}
          {parsedWords.length > 0 && (
            <div className="p-3 rounded-xl bg-[var(--bg-paper)] border border-[var(--border-sketch)] space-y-2">
              <div className="text-xs font-bold text-[var(--accent-pink)] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Xem trước: Đã nhận diện {parsedWords.length} từ vựng
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {parsedWords.slice(0, 18).map((w) => (
                  <span
                    key={`${w.id}_${w.word}`}
                    className="px-2 py-0.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-sketch)] text-xs font-jp"
                  >
                    <strong>{w.word}</strong> ({w.reading}) — {w.meaning}
                  </span>
                ))}
                {parsedWords.length > 18 && (
                  <span className="text-xs text-[var(--ink-muted)] font-bold px-2">
                    +{parsedWords.length - 18} từ nữa
                  </span>
                )}
              </div>
            </div>
          )}

          {error && <p className="text-xs font-bold text-rose-500">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="btn-primary px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Lưu bài học ({parsedWords.length} từ)
            </button>
          </div>
        </form>
      )}

      {/* Saved Lessons Grid */}
      {lessons.length === 0 ? (
        <div className="sketch-card rounded-3xl p-8 text-center space-y-2">
          <BookOpen className="w-8 h-8 mx-auto text-[var(--accent-pink)]" />
          <h3 className="font-display text-xl font-bold">Chưa có bài học riêng nào</h3>
          <p className="font-hand text-sm text-[var(--ink-muted)]">
            Hãy dán danh sách từ vựng hoặc chọn từ kho N3 ở khung phía trên để tạo bài ôn riêng nhé!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lessons.map((lesson) => {
            const mastered = lesson.words.filter(
              (w) => (user.progress[w.id]?.srsLevel ?? 0) >= 1
            ).length;
            const pct = Math.round((mastered / Math.max(1, lesson.words.length)) * 100);
            return (
              <div
                key={lesson.id}
                className="sketch-card rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-extrabold text-[var(--ink-primary)]">
                        {lesson.title}
                      </h3>
                      <p className="font-hand text-xs text-[var(--ink-muted)]">
                        {lesson.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleExportLesson(lesson)}
                        title="Xuất bài học ra file JSON"
                        className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--accent-pink)] cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLesson(lesson.id)}
                        title="Xóa bài học"
                        className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-[var(--ink-muted)]">
                        Đã thuộc: {mastered}/{lesson.words.length} từ
                      </span>
                      <span className="text-[var(--accent-pink)]">{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-soft)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-pink)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-sketch)]">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      onStartLessonMode(lesson, 'flashcard');
                    }}
                    className="btn-primary py-2 px-2 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    🎴 Flashcard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      onStartLessonMode(lesson, 'quiz');
                    }}
                    className="btn-outline py-2 px-2 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    🎯 Quiz
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      onStartLessonMode(lesson, 'typing');
                    }}
                    className="btn-outline py-2 px-2 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    ⌨️ Gõ từ
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
