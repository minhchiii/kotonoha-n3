import { TopicId, VocabEntry } from '../types';

export interface RealImageResult {
  url: string;
  fallbackUrl?: string;
  source: string;
  caption?: string;
}

const IMAGE_CACHE_KEY = 'kotonoha_stock_photos_v4';
const CUSTOM_IMAGE_KEY = 'kotonoha_custom_photo_urls_v1';

const memoryCache = new Map<number, RealImageResult[]>();
let diskCacheLoaded = false;
let diskCache: Record<string, RealImageResult[]> = {};
let customUrlsCache: Record<string, string> | null = null;

const TOPIC_FALLBACK_QUERY: Record<TopicId, string> = {
  work: 'office workspace',
  travel: 'travel airplane',
  food: 'delicious meal',
  study: 'study books',
  health: 'healthy lifestyle',
  daily: 'cozy home',
  emotion: 'happy friends',
  nature: 'nature landscape',
  society: 'modern city',
  action: 'active lifestyle',
  abstract: 'creative notebook',
};

// Concise 1-2 word commercial stock queries (optimized for Openverse AND-search on StockSnap/Rawpixel/WP)
const CURATED_STOCK_QUERIES: Record<string, string> = {
  '予約': 'calendar planner',
  '参加': 'team meeting',
  '留学': 'graduation students',
  '料理': 'cooking food',
  '確認': 'notebook checklist',
  '資料': 'office documents',
  '希望': 'sunrise sky',
  '連絡': 'smartphone texting',
  '効果': 'lightbulb idea',
  '割引': 'shopping sale',
  '出張': 'travel suitcase',
  '無料': 'gift box',
  '気持ち': 'happy coffee',
  '締め切り': 'alarm clock',
  '海外': 'airplane window',
  '整理': 'tidy desk',
  '活動': 'teamwork hands',
  '薬': 'medicine pills',
  '喫茶店': 'coffee cafe',
  '料金': 'coins money',
  '経験': 'mountain hiking',
  '募集': 'job interview',
  '図書館': 'library books',
  '説明会': 'business presentation',
  'レストラン': 'restaurant food',
  '渋滞': 'city traffic',
  '欠点': 'magnifying glass',
  '甘い': 'strawberry cake',
  '期待': 'cherry blossoms',
  '案内': 'street sign',
  '会場': 'auditorium seats',
  '広告': 'city neon',
  'キャンセル': 'notebook pen',
  '辛い': 'spicy food',
  '優勝': 'trophy winner',
  '商品': 'shopping store',
  '会議': 'office meeting',
  '温度': 'thermometer',
  '方法': 'compass map',
  '心配': 'rainy window',
  '時間': 'wristwatch',
  '窓口': 'hotel reception',
  '完成': 'puzzle pieces',
  '大変': 'busy office',
  '練習': 'piano music',
  '自由': 'birds flying',
  '健康': 'fresh salad',
  '難しい': 'studying desk',
  'アドバイス': 'business discussion',
  '環境': 'green forest',
  '規則': 'road sign',
  '試合': 'stadium sports',
  '熱': 'cup tea',
  '建設': 'architecture building',
  '退屈': 'coffee break',
  '便利': 'smartphone hand',
  '風邪': 'lemon tea',
  '必要': 'writing notebook',
  '市民': 'city crosswalk',
  '仕事': 'laptop desk',
  '強い': 'fitness gym',
  '内容': 'reading book',
  '計算': 'calculator accounting',
  '乾電池': 'AA battery',
  '電池': 'AA battery',
  '新幹線': 'bullet train',
  '空港': 'airport plane',
  'エアコン': 'modern room',
};

function loadDiskCache() {
  if (diskCacheLoaded || typeof window === 'undefined') return;
  diskCacheLoaded = true;
  try {
    const raw = localStorage.getItem(IMAGE_CACHE_KEY);
    if (raw) diskCache = JSON.parse(raw);
  } catch {
    diskCache = {};
  }
}

function saveDiskCache(wordId: number, items: RealImageResult[]) {
  loadDiskCache();
  memoryCache.set(wordId, items);
  diskCache[String(wordId)] = items;
  try {
    const keys = Object.keys(diskCache);
    if (keys.length > 700) {
      delete diskCache[keys[0]];
    }
    localStorage.setItem(IMAGE_CACHE_KEY, JSON.stringify(diskCache));
  } catch {
    // Ignore quota errors
  }
}

function readCustomUrls(): Record<string, string> {
  if (customUrlsCache) return customUrlsCache;
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CUSTOM_IMAGE_KEY);
    customUrlsCache = raw ? JSON.parse(raw) : {};
  } catch {
    customUrlsCache = {};
  }
  return customUrlsCache!;
}

export function setCustomPhotoForWord(wordId: number, url: string | null) {
  if (typeof window === 'undefined') return;
  const map = { ...readCustomUrls() };
  if (!url || !url.trim()) {
    delete map[String(wordId)];
  } else {
    map[String(wordId)] = url.trim();
  }
  customUrlsCache = map;
  try {
    localStorage.setItem(CUSTOM_IMAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getCustomPhotoForWord(wordId: number): string | null {
  const map = readCustomUrls();
  return map[String(wordId)] ?? null;
}

const STOP_WORDS = new Set([
  'to', 'be', 'the', 'a', 'an', 'of', 'in', 'on', 'at', 'for', 'with', 'by', 'and', 'or',
  'is', 'are', 'do', 'make', 'get', 'take', 'have', 'very', 'more', 'most', 'up', 'out',
  'thing', 'things', 'something', 'someone',
]);

async function translateMeaningToStockQuery(entry: VocabEntry): Promise<string[]> {
  if (CURATED_STOCK_QUERIES[entry.word]) {
    const q = CURATED_STOCK_QUERIES[entry.word];
    const parts = q.split(/\s+/);
    return parts.length > 1 ? [q, parts[parts.length - 1], parts[0]] : [q];
  }

  // Vietnamese quick overrides for common uploaded terms
  const lowerVi = entry.meaning.toLowerCase();
  if (lowerVi.includes('pin')) return ['AA battery', 'battery'];
  if (lowerVi.includes('kế toán') || lowerVi.includes('tính toán')) return ['calculator accounting', 'calculator'];
  if (lowerVi.includes('tham gia')) return ['team meeting', 'meeting'];
  if (lowerVi.includes('du học')) return ['graduation students', 'university'];

  try {
    const primary = entry.meaning.split(/[,;/(]/)[0].trim();
    if (!primary) return [];
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=vi&tl=en&dt=t&q=${encodeURIComponent(
      primary
    )}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const translated = String(data?.[0]?.[0]?.[0] || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ');

    const words = translated
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

    if (words.length === 0) return [];
    if (words.length === 1) return [words[0]];
    const twoWord = `${words[0]} ${words[1]}`;
    return [twoWord, words[words.length - 1], words[0]];
  } catch {
    return [];
  }
}

interface OpenverseItem {
  id: string;
  title?: string;
  url?: string;
  thumbnail?: string;
  source?: string;
}

const BANNED_TITLE_WORDS = [
  'exploded', 'dead', 'corpse', 'weapon', 'gun', 'rifle', 'war', 'skull', 'blood',
];

async function queryOpenverseStock(query: string): Promise<RealImageResult[]> {
  const endpoint = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
    query
  )}&mature=false&source=stocksnap,rawpixel,wordpress&page_size=10`;

  const res = await fetch(endpoint);
  if (!res.ok) return [];
  const data = await res.json();
  const results = (data?.results ?? []) as OpenverseItem[];

  const clean: RealImageResult[] = [];
  for (const item of results) {
    const titleLower = (item.title || '').toLowerCase();
    if (BANNED_TITLE_WORDS.some((b) => titleLower.includes(b))) continue;
    const thumb = item.thumbnail || item.url;
    if (!thumb) continue;
    const srcName =
      item.source === 'rawpixel'
        ? 'Rawpixel Illustration/Photo'
        : item.source === 'wordpress'
        ? 'WordPress Photo'
        : 'StockSnap Photo';

    clean.push({
      url: thumb,
      fallbackUrl: item.url && item.url !== thumb ? item.url : undefined,
      source: srcName,
      caption: item.title || query,
    });
  }
  return clean;
}

export async function getRealImageForWord(
  entry: VocabEntry,
  options?: { forceRefresh?: boolean; attempt?: number }
): Promise<RealImageResult | null> {
  const customUrl = getCustomPhotoForWord(entry.id);
  if (customUrl) {
    return {
      url: customUrl,
      source: 'Ảnh tự chọn',
      caption: entry.meaning,
    };
  }

  loadDiskCache();
  const attempt = options?.attempt ?? 0;

  const existing = memoryCache.get(entry.id) || diskCache[String(entry.id)];
  if (existing && existing.length > 0) {
    memoryCache.set(entry.id, existing);
    return existing[attempt % existing.length];
  }

  try {
    const candidateQueries = await translateMeaningToStockQuery(entry);
    const allQueries = [...candidateQueries, TOPIC_FALLBACK_QUERY[entry.topic] || 'notebook desk'];

    for (const q of allQueries) {
      if (!q) continue;
      const photos = await queryOpenverseStock(q);
      if (photos.length > 0) {
        saveDiskCache(entry.id, photos);
        return photos[attempt % photos.length];
      }
    }
  } catch {
    // Offline fallback
  }

  return null;
}
