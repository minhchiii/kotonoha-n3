import { VocabEntry } from '../types';

export interface RealImageResult {
  url: string;
  source: 'ja-wiki' | 'commons' | 'vi-wiki';
  caption?: string;
}

const IMAGE_CACHE_KEY = 'mochi_n3_real_images_v2';
const memoryCache = new Map<number, RealImageResult | null>();
let diskCacheLoaded = false;
let diskCache: Record<string, RealImageResult | null> = {};

// Curated photographic queries for top high-frequency abstract/verb N3 words
const CURATED_PHOTO_QUERIES: Record<string, string> = {
  '予約': 'hotel reception desk reservation',
  '参加': 'people raising hands seminar',
  '留学': 'university campus students japan',
  '料理': 'japanese cooking bento',
  '確認': 'notebook checklist pen',
  '資料': 'office documents folder',
  '希望': 'sunrise sky clouds',
  '連絡': 'smartphone text message',
  '効果': 'sparkling clean light bulb',
  '割引': 'shopping price tag sale',
  '出張': 'business travel suitcase airport',
  '無料': 'gift box ribbon',
  '気持ち': 'warm latte art cup',
  '締め切り': 'desk calendar pen',
  '海外': 'airplane window clouds',
  '整理': 'minimalist tidy desk',
  '活動': 'group workshop community',
  '薬': 'medicine capsules pharmacy',
  '喫茶店': 'japanese kissaten coffee shop',
  '料金': 'japanese yen coins',
  '経験': 'mountain hiking trail',
  '募集': 'bulletin board poster',
  '図書館': 'library bookshelves reading',
  '説明会': 'conference presentation room',
  '渋滞': 'tokyo traffic jam cars',
  '欠点': 'magnifying glass inspection',
  '甘い': 'strawberry shortcake japanese',
  '期待': 'cherry blossom spring',
  '案内': 'tokyo train station sign',
  '会場': 'auditorium hall seats',
  '広告': 'shibuya neon billboards',
  '辛い': 'spicy ramen bowl',
  '優勝': 'gold trophy cup',
  '商品': 'japanese convenience store shelves',
  '会議': 'office meeting table',
  '温度': 'thermometer weather',
  '方法': 'compass map notebook',
  '心配': 'rainy window drops',
  '時間': 'vintage wall clock',
  '窓口': 'ticket counter station',
  '完成': 'jigsaw puzzle complete',
  '練習': 'piano practice music',
  '自由': 'open sky birds flying',
  '健康': 'fresh vegetables salad',
  '環境': 'green forest sunlight',
  '規則': 'traffic rules street sign',
  '試合': 'baseball stadium japan',
  '建設': 'construction crane building',
  '便利': 'tokyo subway suica card',
  '風邪': 'hot ginger tea lemon',
  '仕事': 'laptop coffee workspace',
  '内容': 'open book pages',
};

function loadDiskCache() {
  if (diskCacheLoaded || typeof window === 'undefined') return;
  diskCacheLoaded = true;
  try {
    const raw = localStorage.getItem(IMAGE_CACHE_KEY);
    if (raw) {
      diskCache = JSON.parse(raw);
    }
  } catch {
    diskCache = {};
  }
}

function saveDiskCache(wordId: number, result: RealImageResult | null) {
  loadDiskCache();
  memoryCache.set(wordId, result);
  diskCache[String(wordId)] = result;
  try {
    const keys = Object.keys(diskCache);
    if (keys.length > 900) {
      delete diskCache[keys[0]];
    }
    localStorage.setItem(IMAGE_CACHE_KEY, JSON.stringify(diskCache));
  } catch {
    // Ignore quota errors
  }
}

function isUsablePhotoUrl(url: string, title = ''): boolean {
  const lower = `${url} ${title}`.toLowerCase();
  if (
    lower.endsWith('.svg') ||
    lower.endsWith('.pdf') ||
    lower.endsWith('.ogg') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.tif') ||
    lower.endsWith('.tiff')
  ) {
    return false;
  }
  const banned = [
    'commons-logo',
    'wiktionary',
    'question_book',
    'ambox',
    'flag_of_',
    'coat_of_arms',
    'emblem',
    'seal_of_',
    'diagram',
    'chart',
    'map_of_',
    'location_',
    'bmp-1',
    'tank',
    'icon',
    'logo',
    'pictogram',
    'signature',
  ];
  return !banned.some((b) => lower.includes(b));
}

async function fetchExactWikipediaImage(
  lang: 'ja' | 'vi',
  title: string
): Promise<RealImageResult | null> {
  const cleanTitle = lang === 'ja' ? title.replace(/^お|^ご/, '') : title;
  const endpoint = `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    cleanTitle
  )}&redirects=1&prop=pageimages&pithumbsize=520&format=json&origin=*`;

  const res = await fetch(endpoint);
  if (!res.ok) return null;
  const data = await res.json();
  const pages = data?.query?.pages;
  if (!pages) return null;

  for (const page of Object.values(pages) as Array<{
    missing?: string;
    thumbnail?: { source?: string };
    title?: string;
  }>) {
    if (page.missing !== undefined) continue;
    if (page.thumbnail?.source && isUsablePhotoUrl(page.thumbnail.source, page.title)) {
      return {
        url: page.thumbnail.source,
        source: lang === 'ja' ? 'ja-wiki' : 'vi-wiki',
        caption: page.title || title,
      };
    }
  }
  return null;
}

async function fetchWikimediaCommonsPhoto(query: string, offset = 0): Promise<RealImageResult | null> {
  const searchQuery = `${query} filetype:bitmap`;
  const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    searchQuery
  )}&gsrnamespace=6&gsrlimit=6&gsroffset=${offset}&prop=imageinfo&iiprop=url|mime&iiurlwidth=520&format=json&origin=*`;

  const res = await fetch(endpoint);
  if (!res.ok) return null;
  const data = await res.json();
  const pages = data?.query?.pages;
  if (!pages) return null;

  for (const page of Object.values(pages) as Array<{
    title?: string;
    imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string }>;
  }>) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    const mime = info.mime || '';
    if (!mime.startsWith('image/') || mime === 'image/svg+xml') continue;
    const candidate = info.thumburl || info.url;
    if (candidate && isUsablePhotoUrl(candidate, page.title)) {
      return {
        url: candidate,
        source: 'commons',
        caption: (page.title || '').replace(/^File:/, '').replace(/\.[^.]+$/, ''),
      };
    }
  }
  return null;
}

export async function getRealImageForWord(
  entry: VocabEntry,
  options?: { forceRefresh?: boolean; attempt?: number }
): Promise<RealImageResult | null> {
  loadDiskCache();

  if (!options?.forceRefresh) {
    if (memoryCache.has(entry.id)) {
      return memoryCache.get(entry.id) ?? null;
    }
    if (String(entry.id) in diskCache) {
      const cached = diskCache[String(entry.id)];
      memoryCache.set(entry.id, cached);
      return cached;
    }
  }

  const attempt = options?.attempt ?? 0;

  try {
    // 1. Try curated photographic query first for high-frequency abstract/action words
    const curated = CURATED_PHOTO_QUERIES[entry.word];
    if (curated) {
      const curatedPhoto = await fetchWikimediaCommonsPhoto(curated, attempt * 3);
      if (curatedPhoto) {
        saveDiskCache(entry.id, curatedPhoto);
        return curatedPhoto;
      }
    }

    // 2. Exact Japanese Wikipedia article thumbnail (great for concrete nouns like 新幹線, 図書館)
    if (attempt === 0) {
      const jaImg = await fetchExactWikipediaImage('ja', entry.word);
      if (jaImg) {
        saveDiskCache(entry.id, jaImg);
        return jaImg;
      }
    }

    // 3. Exact Vietnamese Wikipedia title match (no fuzzy search!)
    if (attempt === 0) {
      const firstMeaning = entry.meaning.split(/[,;/(]/)[0].trim();
      if (firstMeaning.length >= 2) {
        const viImg = await fetchExactWikipediaImage('vi', firstMeaning);
        if (viImg) {
          saveDiskCache(entry.id, viImg);
          return viImg;
        }
      }
    }

    // 4. Wikimedia Commons photo search using Japanese word
    const commonsJa = await fetchWikimediaCommonsPhoto(entry.word, attempt * 4);
    if (commonsJa) {
      saveDiskCache(entry.id, commonsJa);
      return commonsJa;
    }

    saveDiskCache(entry.id, null);
    return null;
  } catch {
    return null;
  }
}
