import { VocabEntry } from '../types';

export interface RealImageResult {
  url: string;
  source: 'ja-wiki' | 'commons' | 'vi-wiki';
  caption?: string;
}

const IMAGE_CACHE_KEY = 'mochi_n3_real_images_v1';
const memoryCache = new Map<number, RealImageResult | null>();
let diskCacheLoaded = false;
let diskCache: Record<string, RealImageResult | null> = {};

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
    // Keep cache bounded around ~800 entries to stay well within localStorage limits
    const keys = Object.keys(diskCache);
    if (keys.length > 900) {
      delete diskCache[keys[0]];
    }
    localStorage.setItem(IMAGE_CACHE_KEY, JSON.stringify(diskCache));
  } catch {
    // Ignore quota errors
  }
}

function isUsablePhotoUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (lower.endsWith('.svg') || lower.endsWith('.pdf') || lower.endsWith('.ogg') || lower.endsWith('.webm')) {
    return false;
  }
  if (lower.includes('commons-logo') || lower.includes('wiktionary') || lower.includes('question_book') || lower.includes('ambox')) {
    return false;
  }
  return true;
}

async function fetchJapaneseWikipediaImage(title: string): Promise<RealImageResult | null> {
  const cleanTitle = title.replace(/^お|^ご/, '');
  const endpoint = `https://ja.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    cleanTitle
  )}&redirects=1&prop=pageimages&pithumbsize=520&format=json&origin=*`;

  const res = await fetch(endpoint);
  if (!res.ok) return null;
  const data = await res.json();
  const pages = data?.query?.pages;
  if (!pages) return null;

  for (const page of Object.values(pages) as Array<{ thumbnail?: { source?: string }; title?: string }>) {
    if (page.thumbnail?.source && isUsablePhotoUrl(page.thumbnail.source)) {
      return {
        url: page.thumbnail.source,
        source: 'ja-wiki',
        caption: page.title || title,
      };
    }
  }
  return null;
}

async function fetchWikimediaCommonsPhoto(query: string, offset = 0): Promise<RealImageResult | null> {
  const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    query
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
    if (candidate && isUsablePhotoUrl(candidate)) {
      return {
        url: candidate,
        source: 'commons',
        caption: (page.title || '').replace(/^File:/, '').replace(/\.[^.]+$/, ''),
      };
    }
  }
  return null;
}

async function fetchVietnameseWikiImage(meaning: string): Promise<RealImageResult | null> {
  const firstPhrase = meaning.split(/[,;/(]/)[0].trim();
  if (!firstPhrase || firstPhrase.length < 2) return null;

  const endpoint = `https://vi.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    firstPhrase
  )}&gsrlimit=3&prop=pageimages&pithumbsize=520&format=json&origin=*`;

  const res = await fetch(endpoint);
  if (!res.ok) return null;
  const data = await res.json();
  const pages = data?.query?.pages;
  if (!pages) return null;

  for (const page of Object.values(pages) as Array<{ thumbnail?: { source?: string }; title?: string }>) {
    if (page.thumbnail?.source && isUsablePhotoUrl(page.thumbnail.source)) {
      return {
        url: page.thumbnail.source,
        source: 'vi-wiki',
        caption: page.title || firstPhrase,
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
    if (attempt === 0) {
      // 1. Try Japanese Wikipedia article thumbnail first (high precision for nouns/concepts)
      const jaImg = await fetchJapaneseWikipediaImage(entry.word);
      if (jaImg) {
        saveDiskCache(entry.id, jaImg);
        return jaImg;
      }
    }

    // 2. Try Wikimedia Commons search by Japanese word + photo
    const commonsJa = await fetchWikimediaCommonsPhoto(entry.word, attempt * 4);
    if (commonsJa) {
      saveDiskCache(entry.id, commonsJa);
      return commonsJa;
    }

    // 3. Fallback to Vietnamese Wikipedia lead image for meaning
    if (attempt === 0) {
      const viImg = await fetchVietnameseWikiImage(entry.meaning);
      if (viImg) {
        saveDiskCache(entry.id, viImg);
        return viImg;
      }
    }

    // 4. Fallback to Wikimedia Commons by Vietnamese primary meaning
    const firstMeaning = entry.meaning.split(/[,;/(]/)[0].trim();
    if (firstMeaning) {
      const commonsVi = await fetchWikimediaCommonsPhoto(firstMeaning, attempt * 3);
      if (commonsVi) {
        saveDiskCache(entry.id, commonsVi);
        return commonsVi;
      }
    }

    saveDiskCache(entry.id, null);
    return null;
  } catch {
    return null;
  }
}
