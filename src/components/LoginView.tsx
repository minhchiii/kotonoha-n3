import React, { useEffect, useRef, useState } from 'react';
import { Moon, Sun, Upload, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { UserProfile } from '../types';
import { storageService } from '../services/storage';
import { soundEngine } from '../services/soundEffects';
import { CatBorderBand, CatLogo, MiniCatAvatar } from './CatIllustrations';

interface Props {
  onAuthenticated: (user: UserProfile) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const LoginView: React.FC<Props> = ({ onAuthenticated, theme, onToggleTheme }) => {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [savedProfiles, setSavedProfiles] = useState<
    Awaited<ReturnType<typeof storageService.listUsers>>
  >([]);
  const [sfxOn, setSfxOn] = useState(soundEngine.enabled);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    storageService.listUsers().then((list) => {
      setSavedProfiles(list);
      if (list.length > 0) setMode('login');
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    soundEngine.playTap();
    try {
      if (mode === 'register') {
        const user = await storageService.register(username, displayName || username, password);
        soundEngine.playCelebration();
        onAuthenticated(user);
      } else {
        const user = await storageService.login(username, password);
        soundEngine.playCorrect(2);
        onAuthenticated(user);
      }
    } catch (err) {
      soundEngine.playWrong();
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
    }
  };

  const handleQuickSelect = (uname: string) => {
    soundEngine.playMeow();
    setMode('login');
    setUsername(uname);
    setError('');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = await storageService.importUserJson(text);
      soundEngine.playCelebration();
      onAuthenticated(imported);
    } catch (err) {
      soundEngine.playWrong();
      setError(err instanceof Error ? err.message : 'Không thể đọc file sao lưu.');
    }
  };

  return (
    <div className="min-h-screen w-full py-5 px-3 sm:px-6 flex items-center justify-center">
      <div className="paper-sheet paper-dots w-full max-w-4xl rounded-3xl overflow-hidden flex flex-col justify-between min-h-[640px]">
        {/* Symmetrical Top Bar matching reference studio */}
        <header className="px-6 sm:px-10 pt-5 pb-3 flex items-center justify-between border-b border-[var(--border-sketch)]/60">
          <div className="flex items-center gap-4 text-sm font-semibold text-[var(--ink-muted)]">
            <span className="hidden sm:inline">1.653 Từ Thi Thật</span>
            <span className="hidden sm:inline">•</span>
            <span>JLPT N3 (2010–2024)</span>
          </div>

          <CatLogo onClick={() => soundEngine.playMeow()} size={46} />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.enabled = !sfxOn;
                setSfxOn(!sfxOn);
                if (!sfxOn) soundEngine.playMeow();
              }}
              className="p-2 rounded-full border border-[var(--border-sketch)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)] cursor-pointer"
              title="Bật/Tắt âm thanh hiệu ứng"
            >
              {sfxOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onToggleTheme();
              }}
              className="p-2 rounded-full border border-[var(--border-sketch)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)] cursor-pointer"
              title="Đổi chế độ Sáng / Tối"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Centered Editorial Hero + Login Card */}
        <main className="px-6 sm:px-12 py-8 flex flex-col items-center text-center">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            Kotonoha N3
          </h1>
          <p className="font-hand text-base sm:text-lg text-[var(--ink-muted)] max-w-xl mt-2.5 leading-relaxed">
            Nền tảng luyện 1.653 từ vựng JLPT N3 theo tần suất đề thi thật — kết hợp lặp lại ngắt quãng SRS, hình ảnh trực quan và lộ trình cá nhân hóa.
          </p>

          {/* Existing local profiles */}
          {savedProfiles.length > 0 && (
            <div className="mt-5 w-full max-w-md">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                Hồ sơ đã lưu trên máy này
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {savedProfiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleQuickSelect(p.username)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-semibold transition-all cursor-pointer ${
                      username === p.username
                        ? 'border-[var(--accent-pink)] bg-[var(--accent-peach)] text-[var(--ink-primary)]'
                        : 'border-[var(--border-sketch)] bg-[var(--bg-card)] hover:border-[var(--accent-pink)]'
                    }`}
                  >
                    <MiniCatAvatar catId={p.activeMascotId} size={24} />
                    <span>{p.displayName}</span>
                    <span className="text-xs text-[var(--accent-pink)]">🔥{p.streak}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Login / Register Card */}
          <form
            onSubmit={handleSubmit}
            className="sketch-card w-full max-w-md rounded-2xl p-6 mt-6 text-left space-y-4"
          >
            <div className="flex gap-2 p-1 rounded-xl bg-[var(--bg-soft)]">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[var(--bg-card)] text-[var(--accent-pink)] shadow-xs'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setMode('register');
                  setError('');
                }}
                className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[var(--bg-card)] text-[var(--accent-pink)] shadow-xs'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Tạo tài khoản mới
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                Tên đăng nhập
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ví dụ: minhchi"
                className="w-full px-3.5 py-2.5 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-pink)]"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  Biệt danh hiển thị
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="ví dụ: Bé Mèo Chăm Chỉ"
                  className="w-full px-3.5 py-2.5 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-pink)]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                Mã PIN / Mật khẩu (mặc định 1234 nếu để trống)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••"
                className="w-full px-3.5 py-2.5 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-pink)]"
              />
            </div>

            {error && (
              <p className="text-xs font-bold text-rose-500 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-lg">
                {error}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                className="btn-primary flex-1 py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {mode === 'register' ? 'Bắt đầu học ngay' : 'Mở bàn học'}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-outline py-2.5 px-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                title="Khôi phục hồ sơ từ file .json"
              >
                <Upload className="w-4 h-4" />
                Nạp file JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>
          </form>
        </main>

        {/* Bottom cute cat gang */}
        <CatBorderBand onCatClick={() => soundEngine.playMeow()} />
      </div>
    </div>
  );
};
