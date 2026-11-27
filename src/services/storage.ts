import { StorageAdapter, UserProfile } from '../types';
import { getTodayStr } from './srs';

const USERS_KEY = 'mochi_n3_users_v1';
const CURRENT_USER_KEY = 'mochi_n3_current_user_v1';

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(password + '_mochi_salt');
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback for non-secure test environment
  let h = 0;
  for (let i = 0; i < password.length; i++) {
    h = (h * 31 + password.charCodeAt(i)) | 0;
  }
  return String(h);
}

function readAllUsers(): Record<string, UserProfile> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeAllUsers(users: Record<string, UserProfile>) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function createDefaultUser(username: string, displayName: string, passwordHash: string): UserProfile {
  return {
    id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    username: username.trim().toLowerCase(),
    displayName: displayName.trim() || username.trim(),
    passwordHash,
    createdAt: new Date().toISOString(),
    theme: 'light',
    sfxEnabled: true,
    autoSpeak: true,
    dailyGoal: 20,
    xp: 0,
    streak: 0,
    longestStreak: 0,
    streakFreezes: 1,
    lastStudyDate: null,
    unlockedCats: ['mochi'],
    activeMascotId: 'mochi',
    progress: {},
    history: {},
    quests: {
      date: getTodayStr(),
      cardsReviewed: 0,
      quizCorrect: 0,
      typingCorrect: 0,
      claimedIds: [],
    },
  };
}

/**
 * LocalStorage-backed StorageAdapter.
 * Cleanly abstracted so SupabaseStorageAdapter can replace this later without touching UI code.
 */
export class LocalStorageAdapter implements StorageAdapter {
  async listUsers() {
    const users = readAllUsers();
    return Object.values(users).map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      activeMascotId: u.activeMascotId,
      streak: u.streak,
      xp: u.xp,
    }));
  }

  async getCurrentUser(): Promise<UserProfile | null> {
    if (typeof window === 'undefined') return null;
    const activeUsername = localStorage.getItem(CURRENT_USER_KEY);
    if (!activeUsername) return null;
    const users = readAllUsers();
    return users[activeUsername] ?? null;
  }

  async register(username: string, displayName: string, password: string): Promise<UserProfile> {
    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || cleanUsername.length < 2) {
      throw new Error('Tên đăng nhập phải có ít nhất 2 ký tự.');
    }
    const users = readAllUsers();
    if (users[cleanUsername]) {
      throw new Error('Tên tài khoản này đã tồn tại trên máy rồi!');
    }
    const passwordHash = await hashPassword(password || '1234');
    const profile = createDefaultUser(cleanUsername, displayName, passwordHash);
    users[cleanUsername] = profile;
    writeAllUsers(users);
    localStorage.setItem(CURRENT_USER_KEY, cleanUsername);
    return profile;
  }

  async login(username: string, password: string): Promise<UserProfile> {
    const cleanUsername = username.trim().toLowerCase();
    const users = readAllUsers();
    const found = users[cleanUsername];
    if (!found) {
      throw new Error('Không tìm thấy tài khoản này trên máy.');
    }
    const passwordHash = await hashPassword(password || '1234');
    if (found.passwordHash !== passwordHash) {
      throw new Error('Mật khẩu chưa đúng, thử lại nhé!');
    }
    localStorage.setItem(CURRENT_USER_KEY, cleanUsername);
    return found;
  }

  async logout(): Promise<void> {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(CURRENT_USER_KEY);
  }

  async saveUser(user: UserProfile): Promise<void> {
    const users = readAllUsers();
    users[user.username] = user;
    writeAllUsers(users);
  }

  exportUserJson(user: UserProfile): string {
    return JSON.stringify(user, null, 2);
  }

  async importUserJson(rawJson: string): Promise<UserProfile> {
    const parsed = JSON.parse(rawJson) as UserProfile;
    if (!parsed || !parsed.username || typeof parsed.progress !== 'object') {
      throw new Error('File JSON không đúng định dạng hồ sơ Mochi Neko N3.');
    }
    const users = readAllUsers();
    users[parsed.username] = parsed;
    writeAllUsers(users);
    localStorage.setItem(CURRENT_USER_KEY, parsed.username);
    return parsed;
  }
}

export const storageService: StorageAdapter = new LocalStorageAdapter();
