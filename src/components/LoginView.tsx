import React, { useEffect, useRef, useState } from 'react';
import {
  Moon,
  Sun,
  Upload,
  Volume2,
  VolumeX,
  Sparkles,
  Cloud,
  Settings2,
  Maximize2,
  Minimize2,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import { UserProfile } from '../types';
import { storageService } from '../services/storage';
import {
  getSupabaseConfig,
  hasBuiltInSupabaseEnv,
  saveRuntimeSupabaseConfig,
} from '../services/supabaseClient';
import { soundEngine } from '../services/soundEffects';
import { CatBorderBand, CatLogo, MiniCatAvatar } from './CatIllustrations';

interface Props {
  onAuthenticated: (user: UserProfile) => void;
  theme: 'light' | 'dark';
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleTheme: () => void;
}

export const LoginView: React.FC<Props> = ({
  onAuthenticated,
  theme,
  expanded,
  onToggleExpand,
  onToggleTheme,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [resetPasscode, setResetPasscode] = useState('');
  const [resetVerified, setResetVerified] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedProfiles, setSavedProfiles] = useState<
    Awaited<ReturnType<typeof storageService.listUsers>>
  >([]);
  const [sfxOn, setSfxOn] = useState(soundEngine.enabled);
  const [cloudReady, setCloudReady] = useState(storageService.isCloudConfigured());
  const [showConfig, setShowConfig] = useState(false);
  const [sbUrl, setSbUrl] = useState(() => getSupabaseConfig()?.url ?? '');
  const [sbKey, setSbKey] = useState(() => getSupabaseConfig()?.anonKey ?? '');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    storageService.listUsers().then((list) => {
      setSavedProfiles(list);
      if (list.length === 0 && !storageService.isCloudConfigured()) {
        setMode('register');
      }
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    soundEngine.playTap();
    try {
      if (mode === 'reset') {
        if (!resetVerified) {
          await storageService.verifyResetPasscode(username, resetPasscode);
          soundEngine.playCorrect(2);
          setResetVerified(true);
          setInfo('Passcode hợp lệ! Hãy nhập mật khẩu mới bên dưới.');
        } else {
          if (newPassword !== confirmPassword) {
            throw new Error('Mật khẩu nhập lại chưa khớp.');
          }
          await storageService.resetPasswordWithPasscode(username, resetPasscode, newPassword);
          soundEngine.playCelebration();
          setMode('login');
          setResetVerified(false);
          setResetPasscode('');
          setNewPassword('');
          setConfirmPassword('');
          setPassword('');
          setInfo('Đổi mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.');
        }
      } else if (mode === 'register') {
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
      const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra.';
      if (msg.includes('xác nhận')) {
        setInfo(msg);
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSupabaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playTap();
    saveRuntimeSupabaseConfig({ url: sbUrl, anonKey: sbKey });
    const configured = storageService.isCloudConfigured();
    setCloudReady(configured);
    setShowConfig(false);
    setError('');
    setInfo(
      configured
        ? 'Đã kết nối Supabase Cloud! Hãy đăng nhập hoặc tạo tài khoản bằng Email.'
        : 'Đã xóa cấu hình Supabase, chuyển về chế độ Offline trên máy.'
    );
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

  const isLocalFallbackSelected = cloudReady && username.length > 0 && !username.includes('@');

  return (
    <div
      className={`min-h-screen w-full flex items-center justify-center transition-all ${
        expanded ? 'p-1 sm:p-2' : 'py-5 px-3 sm:px-6'
      }`}
    >
      <div
        className={`paper-sheet paper-dots w-full overflow-hidden flex flex-col justify-between transition-all ${
          expanded
            ? 'max-w-none rounded-2xl min-h-[calc(100vh-0.75rem)]'
            : 'max-w-4xl rounded-3xl min-h-[640px]'
        }`}
      >
        {/* Symmetrical Top Bar */}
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
                onToggleExpand();
              }}
              className={`px-2.5 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                expanded
                  ? 'border-[var(--accent-pink)] bg-[var(--accent-peach)] text-[var(--accent-pink)]'
                  : 'border-[var(--border-sketch)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)]'
              }`}
              title={expanded ? 'Thu gọn khung thiệp' : 'Phóng to vừa màn hình'}
            >
              {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{expanded ? 'Thu gọn' : 'Phóng to'}</span>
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

          {/* Cloud Sync Status Pill */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                cloudReady
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-[var(--bg-card)] border-[var(--border-sketch)] text-[var(--ink-muted)]'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              {cloudReady
                ? 'Đồng bộ Cloud Supabase (PC & Điện thoại) đã bật'
                : 'Đang dùng chế độ Offline trên máy'}
            </span>

            {!hasBuiltInSupabaseEnv() && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setShowConfig((s) => !s);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border border-[var(--border-sketch)] bg-[var(--bg-card)] text-[var(--accent-pink)] hover:border-[var(--accent-pink)] cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                {cloudReady ? 'Đổi kết nối Supabase' : 'Kết nối Supabase'}
              </button>
            )}
          </div>

          {/* Optional Runtime Supabase Config Panel */}
          {showConfig && !hasBuiltInSupabaseEnv() && (
            <form
              onSubmit={handleSaveSupabaseConfig}
              className="sketch-card w-full max-w-md rounded-2xl p-4 mt-4 text-left space-y-3"
            >
              <div className="text-xs font-bold text-[var(--ink-primary)]">
                Cấu hình Supabase (dán từ Project Settings → API)
              </div>
              <input
                type="url"
                value={sbUrl}
                onChange={(e) => setSbUrl(e.target.value)}
                placeholder="https://xxxxx.supabase.co"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-sketch)] bg-[var(--bg-paper)] text-xs focus:outline-none focus:border-[var(--accent-pink)]"
              />
              <input
                type="text"
                value={sbKey}
                onChange={(e) => setSbKey(e.target.value)}
                placeholder="Supabase anon public key (eyJ...)"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-sketch)] bg-[var(--bg-paper)] text-xs focus:outline-none focus:border-[var(--accent-pink)]"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="btn-primary flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Lưu kết nối
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfig(false)}
                  className="btn-outline px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </form>
          )}

          {/* Existing local profiles */}
          {savedProfiles.length > 0 && (
            <div className="mt-5 w-full max-w-md">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                Hồ sơ offline trên máy này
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

          {/* Login / Register / Reset Password Card */}
          <form
            onSubmit={handleSubmit}
            className="sketch-card w-full max-w-md rounded-2xl p-6 mt-5 text-left space-y-4"
          >
            {mode !== 'reset' ? (
              <div className="flex gap-2 p-1 rounded-xl bg-[var(--bg-soft)]">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setMode('login');
                    setError('');
                    setInfo('');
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
                    setInfo('');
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
            ) : (
              <div className="flex items-center justify-between pb-2 border-b border-[var(--border-sketch)]">
                <span className="text-sm font-extrabold text-[var(--accent-pink)] inline-flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" />
                  {resetVerified ? 'Đặt mật khẩu mới' : 'Xác thực Passcode đổi mật khẩu'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setMode('login');
                    setResetVerified(false);
                    setError('');
                    setInfo('');
                  }}
                  className="text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--accent-pink)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Quay lại
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {cloudReady && !isLocalFallbackSelected
                  ? 'Email (dùng chung cho điện thoại & máy tính)'
                  : 'Tên đăng nhập'}
              </label>
              <input
                type={cloudReady && (mode === 'register' || mode === 'reset') ? 'email' : 'text'}
                required
                disabled={mode === 'reset' && resetVerified}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={cloudReady ? 'vd: ban@gmail.com' : 'ví dụ: minhchi'}
                className="w-full px-3.5 py-2.5 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-pink)] disabled:opacity-70"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  Tên hiển thị
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="ví dụ: Minh Chí"
                  className="w-full px-3.5 py-2.5 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-pink)]"
                />
              </div>
            )}

            {mode === 'reset' ? (
              !resetVerified ? (
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Nhập dãy Passcode để mở trang đổi mật khẩu
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    required
                    value={resetPasscode}
                    onChange={(e) => setResetPasscode(e.target.value)}
                    placeholder="••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)] tracking-widest text-center text-lg font-bold focus:outline-none focus:border-[var(--accent-pink)]"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                      Mật khẩu mới (tối thiểu 6 ký tự)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-pink)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                      Nhập lại mật khẩu mới
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-pink)]"
                    />
                  </div>
                </>
              )
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-[var(--ink-muted)]">
                    {cloudReady && !isLocalFallbackSelected
                      ? 'Mật khẩu (tối thiểu 6 ký tự)'
                      : 'Mã PIN / Mật khẩu (mặc định 1234 nếu để trống)'}
                  </label>
                  {mode === 'login' && cloudReady && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTap();
                        setMode('reset');
                        setResetVerified(false);
                        setResetPasscode('');
                        setError('');
                        setInfo('');
                      }}
                      className="text-xs font-bold text-[var(--accent-pink)] hover:underline cursor-pointer"
                    >
                      Quên mật khẩu?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border-[1.5px] border-[var(--border-sketch)] bg-[var(--bg-paper)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-pink)]"
                />
              </div>
            )}

            {error && (
              <p className="text-xs font-bold text-rose-500 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-lg">
                {error}
              </p>
            )}

            {info && (
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 rounded-lg">
                {info}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary flex-1 py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {submitting
                  ? 'Đang xử lý...'
                  : mode === 'reset'
                  ? resetVerified
                    ? 'Xác nhận đổi mật khẩu'
                    : 'Kiểm tra Passcode'
                  : mode === 'register'
                  ? 'Tạo tài khoản & Học ngay'
                  : 'Đăng nhập'}
              </button>
              {mode !== 'reset' && (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-outline py-2.5 px-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    title="Khôi phục hồ sơ từ file .json"
                  >
                    <Upload className="w-4 h-4" />
                    Nạp JSON
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                </>
              )}
            </div>
          </form>
        </main>

        {/* Bottom cute cat gang */}
        <CatBorderBand onCatClick={() => soundEngine.playMeow()} />
      </div>
    </div>
  );
};
