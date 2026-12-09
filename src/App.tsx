import { useEffect, useRef, useState } from 'react';
import { Moon, Sun, Volume2, VolumeX, Flame, X, BookOpen, Cloud, Maximize2, Minimize2 } from 'lucide-react';
import rawVocab from './data/n3_vocab.json';
import { AppTab, Rating, TopicId, UserProfile, VocabEntry } from './types';
import { CAT_COLLECTION } from './data/topics';
import { evaluateWordReview, getTodayStr, StudyQueueMode, updateStreakAndHistory } from './services/srs';
import { storageService, SyncStatus } from './services/storage';
import { soundEngine } from './services/soundEffects';
import { CatBorderBand, MiniCatAvatar } from './components/CatIllustrations';
import { LoginView } from './components/LoginView';
import { DashboardHome } from './components/DashboardHome';
import { FlashcardMode } from './components/FlashcardMode';
import { QuizMode } from './components/QuizMode';
import { TypingMode } from './components/TypingMode';
import { VocabExplorer } from './components/VocabExplorer';
import { CustomLessonsView } from './components/CustomLessonsView';
import { ProfileView } from './components/ProfileView';

const vocabData = rawVocab as VocabEntry[];

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const userRef = useRef<UserProfile | null>(null);
  const lastLocalSaveRef = useRef<number>(0);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AppTab>('home');
  const [guestTheme, setGuestTheme] = useState<'light' | 'dark'>('light');
  const [navTopic, setNavTopic] = useState<TopicId | 'all'>('all');
  const [navMinFreq, setNavMinFreq] = useState<number>(0);
  const [navMode, setNavMode] = useState<StudyQueueMode>('smart');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [liveCombo, setLiveCombo] = useState(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [expanded, setExpanded] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('kotonoha_fit_screen_v1') === 'true';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (expanded) {
      root.classList.add('ui-expanded');
    } else {
      root.classList.remove('ui-expanded');
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('kotonoha_fit_screen_v1', String(expanded));
    }
  }, [expanded]);

  useEffect(() => {
    const unsub = storageService.subscribeSyncStatus((status) => {
      setSyncStatus(status);
    });
    storageService.getCurrentUser().then((u) => {
      if (u) {
        soundEngine.enabled = u.sfxEnabled;
        userRef.current = u;
        setUser(u);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  // Auto-pull latest progress from Supabase when switching back to tab on mobile/PC
  useEffect(() => {
    if (!user?.isCloudAccount) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      // Skip immediate pull right after a local save so debounced upsert finishes cleanly
      if (Date.now() - lastLocalSaveRef.current < 3500) return;
      const latest = userRef.current;
      if (!latest?.isCloudAccount) return;
      storageService
        .syncNow(latest)
        .then((merged) => {
          userRef.current = merged;
          setUser(merged);
        })
        .catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user?.id, user?.isCloudAccount]);

  const activeTheme = user ? user.theme : guestTheme;

  useEffect(() => {
    const root = document.documentElement;
    if (activeTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [activeTheme]);

  const persistUser = (updated: UserProfile) => {
    userRef.current = updated;
    lastLocalSaveRef.current = Date.now();
    setUser(updated);
    void storageService.saveUser(updated);
  };

  const applyUserUpdate = (updater: (prev: UserProfile) => UserProfile): UserProfile | null => {
    const base = userRef.current;
    if (!base) return null;
    const next = updater(base);
    persistUser(next);
    return next;
  };

  const handleNavigate = (
    nextTab: AppTab,
    options?: { topic?: TopicId | 'all'; minFreq?: number; mode?: StudyQueueMode }
  ) => {
    setTab(nextTab);
    setLiveCombo(0);
    if (options) {
      if (options.topic !== undefined) setNavTopic(options.topic);
      if (options.minFreq !== undefined) setNavMinFreq(options.minFreq);
      setNavMode(options.mode ?? 'smart');
    } else {
      setNavTopic('all');
      setNavMinFreq(0);
      setNavMode('smart');
    }
  };

  const handleRateWord = (
    wordId: number,
    rating: Rating,
    xpEarned: number,
    extraFlag?: boolean
  ) => {
    const today = getTodayStr();
    applyUserUpdate((prev) => {
      const updatedProgress = evaluateWordReview(prev.progress[wordId], wordId, rating, today);
      const nextUser = updateStreakAndHistory(prev, xpEarned, 1);
      const quests = { ...nextUser.quests };
      if (tab === 'flashcard') quests.cardsReviewed += 1;
      if (tab === 'quiz' && extraFlag) quests.quizCorrect += 1;
      if (tab === 'typing' && extraFlag) quests.typingCorrect += 1;

      return {
        ...nextUser,
        progress: {
          ...nextUser.progress,
          [wordId]: updatedProgress,
        },
        quests,
      };
    });
  };

  const handleClaimQuest = (questId: string, xpReward: number) => {
    soundEngine.playCelebration();
    applyUserUpdate((prev) => ({
      ...prev,
      xp: prev.xp + xpReward,
      quests: {
        ...prev.quests,
        claimedIds: [...prev.quests.claimedIds, questId],
      },
    }));
  };

  const handleUnlockMysteryReward = () => {
    const current = userRef.current;
    if (!current) return { message: '+25 XP thưởng!', xpBonus: 25 };

    const lockedCats = CAT_COLLECTION.filter((c) => !current.unlockedCats.includes(c.id));
    const roll = Math.random();

    if (lockedCats.length > 0 && roll < 0.55) {
      const picked = lockedCats[Math.floor(Math.random() * lockedCats.length)];
      applyUserUpdate((prev) => ({
        ...prev,
        xp: prev.xp + 30,
        unlockedCats: Array.from(new Set([...prev.unlockedCats, picked.id])),
      }));
      return {
        message: `Bạn vừa mở khóa chú mèo "${picked.name}" (${picked.bio}) +30 XP!`,
        xpBonus: 30,
      };
    }

    if (roll < 0.8) {
      applyUserUpdate((prev) => ({
        ...prev,
        xp: prev.xp + 25,
        streakFreezes: prev.streakFreezes + 1,
      }));
      return {
        message: 'Nhận được +1 Khiên bảo vệ Streak 🛡️ và +25 XP!',
        xpBonus: 25,
      };
    }

    applyUserUpdate((prev) => ({ ...prev, xp: prev.xp + 50 }));
    return {
      message: 'Kho báu Sakura! Nhận ngay +50 XP nhân đôi niềm vui 🌸',
      xpBonus: 50,
    };
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center font-hand text-lg">
        Đang tải Kotonoha N3...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        theme={guestTheme}
        expanded={expanded}
        onToggleExpand={() => setExpanded((v) => !v)}
        onToggleTheme={() => setGuestTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onAuthenticated={(loggedUser) => {
          soundEngine.enabled = loggedUser.sfxEnabled;
          userRef.current = loggedUser;
          setUser(loggedUser);
          setTab('home');
        }}
      />
    );
  }

  const leftNav: Array<[AppTab, string]> = [
    ['home', 'Trang chủ'],
    ['flashcard', 'Flashcard'],
    ['quiz', 'Luyện đề'],
    ['typing', 'Gõ từ'],
  ];
  const rightNav: Array<[AppTab, string]> = [
    ['lessons', 'Bài học'],
    ['explorer', 'Kho N3'],
    ['profile', 'Hồ sơ'],
  ];

  const activeLesson = activeLessonId
    ? (user.customLessons ?? []).find((l) => l.id === activeLessonId) ?? null
    : null;
  const studyPool = activeLesson ? activeLesson.words : vocabData;

  return (
    <div
      className={`min-h-screen w-full flex justify-center transition-all ${
        expanded ? 'p-1 sm:p-2' : 'py-4 px-2.5 sm:px-6'
      }`}
    >
      <div
        className={`paper-sheet paper-dots w-full overflow-hidden flex flex-col justify-between transition-all ${
          expanded
            ? 'max-w-none rounded-2xl min-h-[calc(100vh-0.75rem)]'
            : 'max-w-5xl rounded-3xl min-h-[calc(100vh-2rem)]'
        }`}
      >
        {/* Top Symmetrical Studio Navigation with Center Cat Logo */}
        <header className="px-4 sm:px-8 pt-4 pb-3 border-b border-[var(--border-sketch)]/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left Nav Links */}
            <nav className="flex items-center gap-1 sm:gap-3">
              {leftNav.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    handleNavigate(id);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                    tab === id
                      ? 'bg-[var(--accent-peach)] text-[var(--accent-pink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

            {/* Center Cat Mascot Logo */}
            <div className="flex items-center gap-2">
              <div
                onClick={() => {
                  soundEngine.playMeow();
                  handleNavigate('home');
                }}
                className="cursor-pointer"
                title="Kotonoha N3 — Về trang chủ"
              >
                <MiniCatAvatar catId={user.activeMascotId} size={44} />
              </div>
            </div>

            {/* Right Nav Links + Quick Toggles */}
            <div className="flex items-center gap-1 sm:gap-2">
              <nav className="flex items-center gap-1 sm:gap-3">
                {rightNav.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      handleNavigate(id);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      tab === id
                        ? 'bg-[var(--accent-peach)] text-[var(--accent-pink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </nav>

              <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-card)] border border-[var(--border-sketch)] text-xs font-extrabold text-[var(--accent-coral)] ml-1">
                <Flame className="w-3.5 h-3.5" />
                {user.streak}
              </span>

              {user.isCloudAccount && (
                <span
                  title={
                    syncStatus === 'syncing'
                      ? 'Đang đồng bộ lên Cloud...'
                      : syncStatus === 'error'
                      ? 'Chờ mạng để đồng bộ'
                      : 'Đã đồng bộ trên Supabase Cloud'
                  }
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-bold ${
                    syncStatus === 'error'
                      ? 'border-amber-400 text-amber-600 dark:text-amber-300'
                      : 'border-[var(--border-sketch)] text-emerald-600 dark:text-emerald-400 bg-[var(--bg-card)]'
                  }`}
                >
                  <Cloud className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-pulse' : ''}`} />
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  const next = !user.sfxEnabled;
                  soundEngine.enabled = next;
                  if (next) soundEngine.playTap();
                  persistUser({ ...user, sfxEnabled: next });
                }}
                className="p-1.5 rounded-full border border-[var(--border-sketch)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)] cursor-pointer"
                title="Bật/Tắt âm thanh"
              >
                {user.sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setExpanded((v) => !v);
                }}
                className={`px-2 py-1.5 rounded-full border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  expanded
                    ? 'border-[var(--accent-pink)] bg-[var(--accent-peach)] text-[var(--accent-pink)]'
                    : 'border-[var(--border-sketch)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)]'
                }`}
                title={expanded ? 'Thu gọn khung thiệp' : 'Phóng to vừa màn hình'}
              >
                {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden lg:inline">{expanded ? 'Thu gọn' : 'Phóng to'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  persistUser({ ...user, theme: user.theme === 'light' ? 'dark' : 'light' });
                }}
                className="p-1.5 rounded-full border border-[var(--border-sketch)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--accent-pink)] cursor-pointer"
                title="Đổi Sáng / Tối"
              >
                {user.theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="flex-1 px-4 sm:px-8 py-6">
          {activeLesson && (tab === 'flashcard' || tab === 'quiz' || tab === 'typing') && (
            <div className="max-w-2xl mx-auto mb-4 px-4 py-2.5 rounded-2xl bg-[var(--accent-peach)] border border-[var(--accent-pink)] flex items-center justify-between gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-[var(--ink-primary)]">
                <BookOpen className="w-4 h-4 text-[var(--accent-pink)] shrink-0" />
                Đang ôn bài học riêng: <strong className="text-[var(--accent-pink)]">{activeLesson.title}</strong> ({activeLesson.words.length} từ)
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setActiveLessonId(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-card)] text-[var(--ink-primary)] hover:text-[var(--accent-pink)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                Học toàn bộ N3
              </button>
            </div>
          )}

          {tab === 'home' && (
            <DashboardHome
              user={user}
              vocab={vocabData}
              onNavigate={handleNavigate}
              onClaimQuest={handleClaimQuest}
            />
          )}
          {tab === 'flashcard' && (
            <FlashcardMode
              key={activeLesson?.id ?? 'n3_flashcard'}
              vocab={studyPool}
              user={user}
              initialTopic={activeLesson ? 'all' : navTopic}
              initialMinFreq={activeLesson ? 0 : navMinFreq}
              initialMode={activeLesson ? 'smart' : navMode}
              onRateWord={handleRateWord}
              onComboChange={setLiveCombo}
              onUnlockMysteryReward={handleUnlockMysteryReward}
            />
          )}
          {tab === 'quiz' && (
            <QuizMode
              key={activeLesson?.id ?? 'n3_quiz'}
              vocab={studyPool}
              distractorPool={vocabData}
              user={user}
              initialTopic={activeLesson ? 'all' : navTopic}
              initialMinFreq={activeLesson ? 0 : navMinFreq}
              onRateWord={handleRateWord}
              onComboChange={setLiveCombo}
            />
          )}
          {tab === 'typing' && (
            <TypingMode
              key={activeLesson?.id ?? 'n3_typing'}
              vocab={studyPool}
              dictionary={[
                ...vocabData,
                ...(user.customLessons ?? []).flatMap((l) => l.words),
              ]}
              user={user}
              onRateWord={handleRateWord}
              onComboChange={setLiveCombo}
            />
          )}
          {tab === 'lessons' && (
            <CustomLessonsView
              user={user}
              vocab={vocabData}
              onSaveLessons={(lessons) => persistUser({ ...user, customLessons: lessons })}
              onStartLessonMode={(lesson, targetTab) => {
                setActiveLessonId(lesson.id);
                setLiveCombo(0);
                setTab(targetTab);
              }}
            />
          )}
          {tab === 'explorer' && <VocabExplorer vocab={vocabData} user={user} />}
          {tab === 'profile' && (
            <ProfileView
              user={user}
              syncStatus={syncStatus}
              onUpdateUser={persistUser}
              onSyncNow={async () => {
                const latest = userRef.current ?? user;
                const merged = await storageService.syncNow(latest);
                userRef.current = merged;
                setUser(merged);
              }}
              onLogout={() => {
                storageService.logout();
                userRef.current = null;
                setUser(null);
              }}
            />
          )}
        </main>

        {/* Bottom Hand-drawn Peeking Cats (Hop when combo >= 3!) */}
        <CatBorderBand
          excited={liveCombo >= 3}
          onCatClick={() => soundEngine.playMeow()}
        />
      </div>
    </div>
  );
}

export default App;
