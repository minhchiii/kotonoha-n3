import { StorageAdapter, UserProfile } from '../types';
import { getTodayStr } from './srs';
import { getSupabaseClient } from './supabaseClient';
import { mergeUserProfiles } from './cloudMerge';

const USERS_KEY = 'mochi_n3_users_v1';
const CURRENT_USER_KEY = 'mochi_n3_current_user_v1';
const CLOUD_CACHE_PREFIX = 'kotonoha_cloud_cache_v1_';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(password + '_mochi_salt');
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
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

function readCloudCache(userId: string): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CLOUD_CACHE_PREFIX + userId);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function writeCloudCache(profile: UserProfile) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CLOUD_CACHE_PREFIX + profile.id, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function createDefaultUser(
  username: string,
  displayName: string,
  passwordHash: string,
  options?: { id?: string; isCloudAccount?: boolean }
): UserProfile {
  return {
    id: options?.id ?? `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    username: username.trim().toLowerCase(),
    displayName: displayName.trim() || username.trim(),
    passwordHash,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isCloudAccount: options?.isCloudAccount ?? false,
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
    customLessons: [],
  };
}

function toCloudPayload(profile: UserProfile) {
  const { id, username, displayName, updatedAt, ...rest } = profile;
  return {
    id,
    email: username,
    display_name: displayName,
    profile_data: rest,
    updated_at: updatedAt ?? new Date().toISOString(),
  };
}

function fromCloudRow(row: {
  id: string;
  email: string;
  display_name: string;
  profile_data: Partial<UserProfile>;
  updated_at: string;
}): UserProfile {
  const base = createDefaultUser(row.email, row.display_name, '', {
    id: row.id,
    isCloudAccount: true,
  });
  return {
    ...base,
    ...row.profile_data,
    id: row.id,
    username: row.email,
    displayName: row.display_name || base.displayName,
    updatedAt: row.updated_at || new Date().toISOString(),
    isCloudAccount: true,
  };
}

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
    users[user.username] = { ...user, updatedAt: new Date().toISOString() };
    writeAllUsers(users);
  }

  exportUserJson(user: UserProfile): string {
    return JSON.stringify(user, null, 2);
  }

  async importUserJson(rawJson: string): Promise<UserProfile> {
    const parsed = JSON.parse(rawJson) as UserProfile;
    if (!parsed || !parsed.username || typeof parsed.progress !== 'object') {
      throw new Error('File JSON không đúng định dạng hồ sơ Kotonoha N3.');
    }
    const users = readAllUsers();
    users[parsed.username] = parsed;
    writeAllUsers(users);
    localStorage.setItem(CURRENT_USER_KEY, parsed.username);
    return parsed;
  }
}

class HybridStorageService implements StorageAdapter {
  private local = new LocalStorageAdapter();
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private syncStatus: SyncStatus = 'local';
  private syncListeners = new Set<(status: SyncStatus, error?: string) => void>();

  public subscribeSyncStatus(fn: (status: SyncStatus, error?: string) => void): () => void {
    this.syncListeners.add(fn);
    fn(this.syncStatus);
    return () => {
      this.syncListeners.delete(fn);
    };
  }

  private emitStatus(status: SyncStatus, error?: string) {
    this.syncStatus = status;
    this.syncListeners.forEach((fn) => fn(status, error));
  }

  public isCloudConfigured(): boolean {
    return getSupabaseClient() !== null;
  }

  async listUsers() {
    return this.local.listUsers();
  }

  private async fetchOrCreateCloudProfile(
    userId: string,
    email: string,
    displayName: string
  ): Promise<UserProfile> {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Chưa cấu hình Supabase.');

    const { data, error } = await supabase
      .from('user_profiles')
      .select('id, email, display_name, profile_data, updated_at')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Lỗi đọc dữ liệu Cloud: ${error.message}`);
    }

    const cached = readCloudCache(userId);

    if (!data) {
      const fresh = createDefaultUser(email, displayName || email.split('@')[0], '', {
        id: userId,
        isCloudAccount: true,
      });
      const initial = cached ? mergeUserProfiles(cached, fresh) : fresh;
      const { error: insertErr } = await supabase
        .from('user_profiles')
        .upsert(toCloudPayload(initial), { onConflict: 'id' });
      if (insertErr) {
        throw new Error(`Lỗi tạo hồ sơ Cloud: ${insertErr.message}`);
      }
      writeCloudCache(initial);
      this.emitStatus('synced');
      return initial;
    }

    const cloudProfile = fromCloudRow(data);
    const merged = cached ? mergeUserProfiles(cached, cloudProfile) : cloudProfile;
    writeCloudCache(merged);
    if (cached && merged.updatedAt !== cloudProfile.updatedAt) {
      await supabase.from('user_profiles').upsert(toCloudPayload(merged), { onConflict: 'id' });
    }
    this.emitStatus('synced');
    return merged;
  }

  async getCurrentUser(): Promise<UserProfile | null> {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { data } = await supabase.auth.getSession();
        const authUser = data.session?.user;
        if (authUser) {
          this.emitStatus('syncing');
          const displayName =
            (authUser.user_metadata?.display_name as string | undefined) ||
            authUser.email?.split('@')[0] ||
            'Học viên N3';
          return await this.fetchOrCreateCloudProfile(
            authUser.id,
            authUser.email || authUser.id,
            displayName
          );
        }
      } catch (err) {
        // Fallback to cached cloud profile if temporarily offline
        const { data } = await supabase.auth.getSession();
        const uid = data.session?.user?.id;
        if (uid) {
          const cached = readCloudCache(uid);
          if (cached) {
            this.emitStatus('error', err instanceof Error ? err.message : 'Đang ngoại tuyến');
            return cached;
          }
        }
      }
    }

    this.emitStatus('local');
    return this.local.getCurrentUser();
  }

  async register(emailOrUser: string, displayName: string, password: string): Promise<UserProfile> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      this.emitStatus('local');
      return this.local.register(emailOrUser, displayName, password);
    }

    const email = emailOrUser.trim().toLowerCase();
    if (!email.includes('@')) {
      throw new Error('Vui lòng nhập Email hợp lệ để đồng bộ giữa điện thoại & máy tính.');
    }
    if (password.length < 6) {
      throw new Error('Mật khẩu tài khoản Cloud cần tối thiểu 6 ký tự.');
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName.trim() || email.split('@')[0] },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.session || !data.user) {
      throw new Error(
        'Đã gửi email xác nhận! Hãy bấm link trong hộp thư (hoặc tắt Confirm Email trong Supabase Auth) rồi đăng nhập lại.'
      );
    }

    return this.fetchOrCreateCloudProfile(
      data.user.id,
      email,
      displayName.trim() || email.split('@')[0]
    );
  }

  async login(emailOrUser: string, password: string): Promise<UserProfile> {
    const supabase = getSupabaseClient();
    if (!supabase || !emailOrUser.includes('@')) {
      if (supabase && !emailOrUser.includes('@')) {
        // Allow logging into local offline profiles if user explicitly types a non-email local username
        const localUsers = await this.local.listUsers();
        if (localUsers.some((u) => u.username === emailOrUser.trim().toLowerCase())) {
          this.emitStatus('local');
          return this.local.login(emailOrUser, password);
        }
        throw new Error('Để đăng nhập đồng bộ đa thiết bị, hãy nhập địa chỉ Email của bạn.');
      }
      this.emitStatus('local');
      return this.local.login(emailOrUser, password);
    }

    const email = emailOrUser.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw new Error(
        error.message.includes('Invalid login credentials')
          ? 'Email hoặc mật khẩu chưa đúng.'
          : error.message
      );
    }

    if (!data.user) {
      throw new Error('Không lấy được thông tin tài khoản.');
    }

    const displayName =
      (data.user.user_metadata?.display_name as string | undefined) || email.split('@')[0];
    return this.fetchOrCreateCloudProfile(data.user.id, email, displayName);
  }

  async logout(): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    this.emitStatus('local');
    await this.local.logout();
  }

  private async invokeResetFunction(payload: {
    action: 'verify' | 'reset';
    email: string;
    passcode: string;
    newPassword?: string;
  }): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Tính năng đặt lại mật khẩu bằng passcode chỉ hỗ trợ tài khoản Cloud Supabase.');
    }

    const { data, error } = await supabase.functions.invoke('reset-password-passcode', {
      body: payload,
    });

    if (error) {
      // Extract JSON error body from FunctionsHttpError if available
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const body = (await ctx.json()) as { error?: string };
          if (body?.error) throw new Error(body.error);
        } catch (inner) {
          if (inner instanceof Error && inner.message !== 'Unexpected end of JSON input') {
            throw inner;
          }
        }
      }
      throw new Error(error.message || 'Không thể kết nối máy chủ đặt lại mật khẩu.');
    }

    if (data && typeof data === 'object' && 'error' in data && (data as { error?: string }).error) {
      throw new Error((data as { error: string }).error);
    }
  }

  async verifyResetPasscode(email: string, passcode: string): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Vui lòng nhập địa chỉ Email đã đăng ký.');
    }
    if (!passcode.trim()) {
      throw new Error('Vui lòng nhập passcode.');
    }
    await this.invokeResetFunction({ action: 'verify', email: cleanEmail, passcode: passcode.trim() });
  }

  async resetPasswordWithPasscode(
    email: string,
    passcode: string,
    newPassword: string
  ): Promise<void> {
    if (newPassword.length < 6) {
      throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự.');
    }
    await this.invokeResetFunction({
      action: 'reset',
      email: email.trim().toLowerCase(),
      passcode: passcode.trim(),
      newPassword,
    });
  }

  async saveUser(user: UserProfile): Promise<void> {
    const stamped: UserProfile = {
      ...user,
      updatedAt: new Date().toISOString(),
    };

    if (!stamped.isCloudAccount) {
      this.emitStatus('local');
      await this.local.saveUser(stamped);
      return;
    }

    writeCloudCache(stamped);
    const supabase = getSupabaseClient();
    if (!supabase) return;

    this.emitStatus('syncing');
    if (this.syncTimer) clearTimeout(this.syncTimer);

    this.syncTimer = setTimeout(() => {
      void this.pushProfileToCloud(stamped);
    }, 350);
  }

  private async pushProfileToCloud(profile: UserProfile): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase || !profile.isCloudAccount) return;
    try {
      const { error } = await supabase
        .from('user_profiles')
        .upsert(toCloudPayload(profile), { onConflict: 'id' });
      if (error) {
        this.emitStatus('error', error.message);
      } else {
        this.emitStatus('synced');
      }
    } catch (err) {
      this.emitStatus('error', err instanceof Error ? err.message : 'Lỗi kết nối Cloud');
    }
  }

  async syncNow(currentProfile: UserProfile): Promise<UserProfile> {
    const supabase = getSupabaseClient();
    if (!supabase || !currentProfile.isCloudAccount) {
      this.emitStatus('local');
      return currentProfile;
    }

    this.emitStatus('syncing');
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id, email, display_name, profile_data, updated_at')
        .eq('id', currentProfile.id)
        .maybeSingle();

      if (error) throw new Error(error.message);

      const merged = data
        ? mergeUserProfiles(currentProfile, fromCloudRow(data))
        : currentProfile;

      writeCloudCache(merged);
      const { error: upErr } = await supabase
        .from('user_profiles')
        .upsert(toCloudPayload(merged), { onConflict: 'id' });
      if (upErr) throw new Error(upErr.message);

      this.emitStatus('synced');
      return merged;
    } catch (err) {
      this.emitStatus('error', err instanceof Error ? err.message : 'Lỗi đồng bộ');
      throw err;
    }
  }

  async mergeLocalOfflineDataIntoCloud(
    cloudProfile: UserProfile,
    localUsername: string
  ): Promise<UserProfile> {
    const users = readAllUsers();
    const localProfile = users[localUsername];
    if (!localProfile) {
      throw new Error('Không tìm thấy dữ liệu offline này.');
    }
    const merged = mergeUserProfiles(localProfile, cloudProfile);
    merged.id = cloudProfile.id;
    merged.username = cloudProfile.username;
    merged.displayName = cloudProfile.displayName;
    merged.isCloudAccount = true;
    writeCloudCache(merged);
    await this.pushProfileToCloud(merged);
    return merged;
  }

  exportUserJson(user: UserProfile): string {
    return this.local.exportUserJson(user);
  }

  async importUserJson(rawJson: string): Promise<UserProfile> {
    const imported = await this.local.importUserJson(rawJson);
    const current = await this.getCurrentUser();
    if (current && current.isCloudAccount) {
      const merged = mergeUserProfiles(imported, current);
      merged.id = current.id;
      merged.username = current.username;
      merged.isCloudAccount = true;
      await this.saveUser(merged);
      return merged;
    }
    return imported;
  }
}

export const storageService = new HybridStorageService();
