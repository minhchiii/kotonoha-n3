import React, { useRef, useState } from 'react';
import { Download, Upload, LogOut, Moon, Sun, Volume2, VolumeX, Lock, Cloud } from 'lucide-react';
import { UserProfile } from '../types';
import { CAT_COLLECTION } from '../data/topics';
import { storageService } from '../services/storage';
import { soundEngine } from '../services/soundEffects';
import { MiniCatAvatar } from './CatIllustrations';

interface Props {
  user: UserProfile;
  onUpdateUser: (updated: UserProfile) => void;
  onLogout: () => void;
}

export const ProfileView: React.FC<Props> = ({ user, onUpdateUser, onLogout }) => {
  const [notice, setNotice] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    soundEngine.playTap();
    const json = storageService.exportUserJson(user);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mochi-n3-${user.username}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Đã tải xuống file tiến độ học (.json) về máy bạn!');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = await storageService.importUserJson(text);
      soundEngine.playCelebration();
      onUpdateUser(imported);
      setNotice('Đã khôi phục tiến độ từ file sao lưu!');
    } catch (err) {
      soundEngine.playWrong();
      setNotice(err instanceof Error ? err.message : 'File không hợp lệ.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* User Summary */}
      <div className="sketch-card rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-2 rounded-2xl bg-[var(--accent-peach)] border border-[var(--border-sketch)]">
            <MiniCatAvatar catId={user.activeMascotId} size={64} />
          </div>
          <div>
            <h2 className="font-display text-2xl font-extrabold">{user.displayName}</h2>
            <p className="text-xs font-bold text-[var(--ink-muted)]">
              @{user.username} • {user.xp} XP • Streak {user.streak} ngày
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playTap();
            onLogout();
          }}
          className="btn-outline px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Đổi tài khoản
        </button>
      </div>

      {/* Cat Collection (Gacha Rewards) */}
      <div className="sketch-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold">
            Bộ Sưu Tập Đàn Mèo ({user.unlockedCats.length}/{CAT_COLLECTION.length})
          </h3>
          <span className="text-xs font-hand text-[var(--ink-muted)]">
            Hoàn thành phiên học để mở hộp quà mở khóa mèo mới!
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {CAT_COLLECTION.map((cat) => {
            const unlocked = user.unlockedCats.includes(cat.id);
            const active = user.activeMascotId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  soundEngine.playMeow();
                  onUpdateUser({ ...user, activeMascotId: cat.id });
                }}
                className={`p-3 rounded-2xl border-[1.5px] text-center transition-all ${
                  active
                    ? 'border-[var(--accent-pink)] bg-[var(--accent-peach)]'
                    : unlocked
                    ? 'border-[var(--border-sketch)] bg-[var(--bg-paper)] hover:border-[var(--accent-pink)] cursor-pointer'
                    : 'border-[var(--border-sketch)] bg-[var(--bg-soft)] opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="flex justify-center mb-1.5">
                  {unlocked ? (
                    <MiniCatAvatar catId={cat.id} size={46} />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[var(--bg-card)] border border-[var(--border-sketch)] flex items-center justify-center">
                      <Lock className="w-4 h-4 text-[var(--ink-muted)]" />
                    </div>
                  )}
                </div>
                <div className="text-xs font-extrabold">{cat.name}</div>
                <div className="text-[11px] font-hand text-[var(--ink-muted)] line-clamp-2 mt-0.5">
                  {unlocked ? cat.bio : 'Chưa mở khóa'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Preferences & Data Backup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="sketch-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-lg font-bold">Tùy chỉnh giao diện &amp; âm thanh</h3>

          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Chế độ Sáng / Tối</span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onUpdateUser({ ...user, theme: user.theme === 'light' ? 'dark' : 'light' });
              }}
              className="btn-outline px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {user.theme === 'light' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {user.theme === 'light' ? 'Sakura Sáng' : 'Midnight Tối'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Âm thanh hiệu ứng (SFX)</span>
            <button
              type="button"
              onClick={() => {
                const next = !user.sfxEnabled;
                soundEngine.enabled = next;
                if (next) soundEngine.playCorrect(2);
                onUpdateUser({ ...user, sfxEnabled: next });
              }}
              className="btn-outline px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {user.sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {user.sfxEnabled ? 'Đang bật' : 'Đã tắt'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Tự động đọc tiếng Nhật</span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onUpdateUser({ ...user, autoSpeak: !user.autoSpeak });
              }}
              className="btn-outline px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              {user.autoSpeak ? 'Tự động phát' : 'Bấm mới phát'}
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-sm font-bold">
              <span>Mục tiêu mỗi ngày</span>
              <span className="text-[var(--accent-pink)]">{user.dailyGoal} từ/ngày</span>
            </div>
            <input
              type="range"
              min={10}
              max={60}
              step={5}
              value={user.dailyGoal}
              onChange={(e) => onUpdateUser({ ...user, dailyGoal: Number(e.target.value) })}
              className="w-full accent-[var(--accent-pink)]"
            />
          </div>
        </div>

        <div className="sketch-card rounded-2xl p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <h3 className="font-display text-lg font-bold">Sao lưu dữ liệu trên máy</h3>
            <p className="text-xs font-hand text-[var(--ink-muted)] leading-relaxed">
              Tiến độ hiện tại đang được lưu tự động trên trình duyệt máy bạn. Bạn có thể xuất file JSON để lưu trữ hoặc mang sang điện thoại.
            </p>
            <div className="p-3 rounded-xl bg-[var(--bg-paper)] border border-[var(--border-sketch)] text-xs flex items-start gap-2 text-[var(--ink-muted)]">
              <Cloud className="w-4 h-4 text-[var(--accent-pink)] shrink-0 mt-0.5" />
              <span>
                <strong>Đồng bộ Cloud Supabase:</strong> Kiến trúc <code>StorageAdapter</code> đã tách sẵn, chỉ cần nối Supabase ở giai đoạn sau khi bạn muốn!
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="btn-primary flex-1 py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Xuất file JSON
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="btn-outline flex-1 py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Nhập file JSON
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImport}
              className="hidden"
            />
          </div>

          {notice && (
            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{notice}</p>
          )}
        </div>
      </div>
    </div>
  );
};
