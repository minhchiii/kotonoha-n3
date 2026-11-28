export type TopicId =
  | 'work'
  | 'travel'
  | 'food'
  | 'study'
  | 'health'
  | 'daily'
  | 'emotion'
  | 'nature'
  | 'society'
  | 'action'
  | 'abstract';

export interface VocabEntry {
  id: number;
  word: string;
  frequency: number;
  hanviet: string;
  reading: string;
  meaning: string;
  topic: TopicId;
  scriptType: 'kanji' | 'katakana' | 'hiragana';
}

export type Rating = 'again' | 'good' | 'easy';

export interface WordProgress {
  wordId: number;
  srsLevel: number; // 0 = learning/reset, 1..6+ = mastered levels
  intervalDays: number;
  stability: number;
  difficulty: number;
  nextReview: string; // YYYY-MM-DD
  lastReviewed: string; // YYYY-MM-DD
  correctCount: number;
  wrongCount: number;
  isLeech: boolean;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  reviewed: number;
  xpEarned: number;
}

export interface DailyQuestState {
  date: string;
  cardsReviewed: number;
  quizCorrect: number;
  typingCorrect: number;
  claimedIds: string[];
}

export interface CustomLesson {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  words: VocabEntry[];
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
  theme: 'light' | 'dark';
  sfxEnabled: boolean;
  autoSpeak: boolean;
  dailyGoal: number;
  xp: number;
  streak: number;
  longestStreak: number;
  streakFreezes: number;
  lastStudyDate: string | null;
  unlockedCats: string[];
  activeMascotId: string;
  progress: Record<number, WordProgress>;
  history: Record<string, DailyActivity>;
  quests: DailyQuestState;
  customLessons?: CustomLesson[];
  updatedAt?: string;
  isCloudAccount?: boolean;
}

export interface StorageAdapter {
  listUsers(): Promise<Pick<UserProfile, 'id' | 'username' | 'displayName' | 'activeMascotId' | 'streak' | 'xp'>[]>;
  getCurrentUser(): Promise<UserProfile | null>;
  register(username: string, displayName: string, password: string): Promise<UserProfile>;
  login(username: string, password: string): Promise<UserProfile>;
  logout(): Promise<void>;
  saveUser(user: UserProfile): Promise<void>;
  exportUserJson(user: UserProfile): string;
  importUserJson(rawJson: string): Promise<UserProfile>;
}

export type AppTab = 'home' | 'flashcard' | 'quiz' | 'typing' | 'lessons' | 'explorer' | 'profile';
