import emojilib from 'emojilib';
import { TopicId, VocabEntry } from '../types';

export interface RealImageResult {
  url: string;
  fallbackUrl: string;
  emoji: string;
  source: 'fluent-3d';
  caption?: string;
}

const IMAGE_CACHE_KEY = 'kotonoha_3d_art_v3';
const memoryCache = new Map<number, string[]>();
let diskCacheLoaded = false;
let diskCache: Record<string, string[]> = {};

const TOPIC_DEFAULT_EMOJIS: Record<TopicId, string[]> = {
  work: ['💼', '🏢', '📊', '🤝'],
  travel: ['✈️', '🚄', '🧳', '🗺️'],
  food: ['🍱', '🍳', '🍜', '🍰'],
  study: ['📚', '🎓', '📝', '🏫'],
  health: ['🩺', '💊', '🏃', '🥗'],
  daily: ['🏠', '🛋️', '🧹', '🧺'],
  emotion: ['💖', '😊', '💭', '🌸'],
  nature: ['🌸', '🌿', '☀️', '⛰️'],
  society: ['🌐', '📱', '📰', '🏙️'],
  action: ['⚡', '🎯', '🚀', '✨'],
  abstract: ['✨', '💡', '🌟', '🎀'],
};

// Curated high-precision Vietnamese & Japanese keyword -> 3D Emoji candidates
const SEMANTIC_RULES: Array<{ keywords: string[]; emojis: string[] }> = [
  { keywords: ['pin', '電池', '乾電池'], emojis: ['🔋', '🔌', '⚡'] },
  { keywords: ['đặt trước', '予約'], emojis: ['📅', '🛎️', '🎟️'] },
  { keywords: ['tham gia', '参加'], emojis: ['🙋', '🤝', '🎉'] },
  { keywords: ['du học', 'tốt nghiệp', '留学', '卒業'], emojis: ['🎓', '✈️', '🏫'] },
  { keywords: ['nấu ăn', 'món ăn', 'ẩm thực', '料理'], emojis: ['🍳', '🍱', '🍲'] },
  { keywords: ['xác nhận', 'kiểm tra', '確認'], emojis: ['✅', '📋', '🔍'] },
  { keywords: ['tài liệu', 'hồ sơ', 'báo cáo', '資料', '書類'], emojis: ['🗂️', '📄', '📊'] },
  { keywords: ['hy vọng', 'kỳ vọng', 'ước', '希望', '期待'], emojis: ['🌟', '🌈', '✨'] },
  { keywords: ['liên lạc', 'điện thoại', 'gọi', '連絡', '電話'], emojis: ['📱', '📞', '💬'] },
  { keywords: ['hiệu quả', 'ý tưởng', 'sáng kiến', '効果'], emojis: ['💡', '🚀', '🎯'] },
  { keywords: ['giảm giá', 'khuyến mãi', 'rẻ', '割引'], emojis: ['🏷️', '🛍️', '💴'] },
  { keywords: ['công tác', 'hành lý', 'vali', '出張', '荷物'], emojis: ['🧳', '✈️', '💼'] },
  { keywords: ['miễn phí', 'quà', 'tặng', '無料', 'プレゼント'], emojis: ['🎁', '🎀', '🎉'] },
  { keywords: ['cảm giác', 'tình cảm', 'yêu', 'thích', '気持ち', '恋'], emojis: ['💖', '😊', '💭'] },
  { keywords: ['hạn chót', 'đồng hồ', 'thời gian', 'sớm', 'muộn', '締め切り', '時間', '時計'], emojis: ['⏰', '⏳', '📅'] },
  { keywords: ['nước ngoài', 'quốc tế', 'thế giới', '海外', '国際', '世界'], emojis: ['🌏', '✈️', '🗺️'] },
  { keywords: ['sắp xếp', 'dọn dẹp', 'quét', 'sạch', '整理', '掃除'], emojis: ['🧹', '📦', '✨'] },
  { keywords: ['giặt', 'quần áo', 'áo', '洗濯', '服'], emojis: ['🧺', '👕', '👗'] },
  { keywords: ['thuốc', 'dược', '薬'], emojis: ['💊', '🩺', '🏥'] },
  { keywords: ['cà phê', 'trà', 'quán nước', '喫茶店', 'コーヒー', 'お茶'], emojis: ['☕', '🍰', '🫖'] },
  { keywords: ['lệ phí', 'tiền', 'lương', 'chi phí', 'giá', 'thuế', '料金', '給料', '現金', '財布'], emojis: ['💴', '💰', '💳'] },
  { keywords: ['thư viện', 'sách', 'từ điển', 'đọc', 'tiểu thuyết', '図書館', '本', '辞書', '読書'], emojis: ['📚', '📖', '🏛️'] },
  { keywords: ['nhà hàng', 'quán ăn', 'bữa ăn', 'ăn uống', 'レストラン', '飲食店', '食事'], emojis: ['🍽️', '🍱', '🍣'] },
  { keywords: ['tắc đường', 'ô tô', 'lái xe', 'đỗ xe', '渋滞', '車', '運転', '駐車場'], emojis: ['🚗', '🚦', '🚕'] },
  { keywords: ['ngọt', 'bánh', 'kẹo', 'đường', '甘い', '菓子', 'ケーキ'], emojis: ['🍰', '🍓', '🍬'] },
  { keywords: ['cay', 'mì', '辛い', 'ラーメン'], emojis: ['🌶️', '🍜', '🔥'] },
  { keywords: ['chiến thắng', 'vô địch', 'hạng nhất', 'đậu', '優勝', '合格', '勝つ'], emojis: ['🏆', '🥇', '🎊'] },
  { keywords: ['sản phẩm', 'mua sắm', 'siêu thị', 'cửa hàng', '商品', '買い物', 'スーパー', 'コンビニ'], emojis: ['🛍️', '🛒', '🏪'] },
  { keywords: ['cuộc họp', 'hội nghị', 'thảo luận', 'bàn bạc', '会議', '相談', '打ち合わせ'], emojis: ['🤝', '💼', '🗣️'] },
  { keywords: ['nhiệt độ', 'sốt', 'ấm', 'nóng', '温度', '熱', '気温'], emojis: ['🌡️', '☀️', '🔥'] },
  { keywords: ['lo lắng', 'bất an', 'sợ', 'buồn', '心配', '不安', '悲しい'], emojis: ['😟', '💭', '🌧️'] },
  { keywords: ['sức khỏe', 'thể thao', 'tập', 'chạy', 'bơi', '健康', '運動', 'スポーツ'], emojis: ['🏃', '🥗', '💪'] },
  { keywords: ['môi trường', 'thiên nhiên', 'rừng', 'cây', 'lá', '環境', '自然', '森', '木'], emojis: ['🌿', '🌳', '🌍'] },
  { keywords: ['trận đấu', 'thi đấu', 'bóng', '試合', '大会'], emojis: ['⚽', '🏟️', '🏆'] },
  { keywords: ['xây dựng', 'công trình', 'kiến trúc', '建設', '工事'], emojis: ['🏗️', '🏢', '🧱'] },
  { keywords: ['cảm lạnh', 'ho', 'ốm', 'bệnh', 'đau', '風邪', '病気', '痛い'], emojis: ['😷', '🤒', '💊'] },
  { keywords: ['bệnh viện', 'bác sĩ', 'khám', 'y tế', '病院', '医者'], emojis: ['🏥', '🩺', '🚑'] },
  { keywords: ['tàu', 'shinkansen', 'nhà ga', 'điện ngầm', '新幹線', '電車', '駅'], emojis: ['🚄', '🚉', '🎫'] },
  { keywords: ['sân bay', 'máy bay', 'bay', 'phi công', '空港', '飛行機'], emojis: ['✈️', '🛫', '🧳'] },
  { keywords: ['điều hòa', 'lạnh', 'mát', 'băng', 'tuyết', 'エアコン', '雪', '寒い', '氷'], emojis: ['❄️', '🌬️', '⛄'] },
  { keywords: ['mưa', 'ô', 'ướt', 'bão', '雨', '傘', '台風'], emojis: ['🌧️', '☔', '⛈️'] },
  { keywords: ['nắng', 'mặt trời', 'trời quang', '晴れ', '太陽'], emojis: ['☀️', '🌤️', '🌻'] },
  { keywords: ['mây', 'bầu trời', 'gió', '雲', '空', '風'], emojis: ['☁️', '🌤️', '🍃'] },
  { keywords: ['hoa', 'anh đào', 'mùa xuân', '花', '桜', '春'], emojis: ['🌸', '🌷', '💐'] },
  { keywords: ['biển', 'bơi', 'mùa hè', 'sông', 'hồ', '海', '夏', '川'], emojis: ['🏖️', '🌊', '☀️'] },
  { keywords: ['núi', 'leo núi', 'phong cảnh', '山', '登山', '景色'], emojis: ['⛰️', '🗻', '🏕️'] },
  { keywords: ['ngân hàng', 'tiết kiệm', 'tài khoản', '銀行', '貯金'], emojis: ['🏦', '💴', '🪙'] },
  { keywords: ['bưu điện', 'thư', 'gửi', 'tem', '郵便', '手紙', 'メール'], emojis: ['📮', '✉️', '📦'] },
  { keywords: ['cảnh sát', 'an toàn', 'nguy hiểm', 'tai nạn', '警察', '危険', '事故'], emojis: ['🚓', '⚠️', '🛡️'] },
  { keywords: ['trường', 'đại học', 'lớp', 'học sinh', 'giáo viên', 'bài thi', '大学', '学校', '学生', '先生', '試験'], emojis: ['🏫', '🎓', '📝'] },
  { keywords: ['máy tính', 'internet', 'mạng', 'phần mềm', 'パソコン', 'インターネット'], emojis: ['💻', '🌐', '⌨️'] },
  { keywords: ['âm thanh', 'âm nhạc', 'bài hát', 'ca sĩ', '音', '音楽', '歌'], emojis: ['🎵', '🎧', '🎤'] },
  { keywords: ['phim', 'rạp', 'truyền hình', 'tivi', '映画', 'テレビ'], emojis: ['🎬', '📺', '🍿'] },
  { keywords: ['ảnh', 'máy ảnh', 'chụp', 'bảo tàng', 'nghệ thuật', '写真', 'カメラ', '美術館'], emojis: ['📷', '🖼️', '🎨'] },
  { keywords: ['ngạc nhiên', 'bất ngờ', '驚く', 'びっくり'], emojis: ['😲', '✨', '❗'] },
  { keywords: ['vui', 'cười', 'hạnh phúc', 'hài lòng', '嬉しい', '笑う', '幸せ', '満足'], emojis: ['😄', '🌸', '🎉'] },
  { keywords: ['khóc', 'nước mắt', 'tiếc', '泣く', '涙', '残念'], emojis: ['😢', '💧', '🥺'] },
  { keywords: ['giận', 'tức', 'mắng', '怒る'], emojis: ['😠', '💢', '🔥'] },
  { keywords: ['ngủ', 'giấc mơ', 'mệt', 'nghỉ ngơi', '眠る', '寝る', '疲れる', '休む'], emojis: ['😴', '🛏️', '🌙'] },
  { keywords: ['đi bộ', 'dạo', 'giày', 'chân', '歩く', '散歩', '靴'], emojis: ['🚶', '👟', '🌿'] },
  { keywords: ['gia đình', 'bố', 'mẹ', 'con', 'cưới', 'vợ', 'chồng', '家族', '結婚', '子供'], emojis: ['🏡', '👨‍👩‍👧', '💍'] },
  { keywords: ['nhà', 'phòng', 'chuyển nhà', 'đồ gia dụng', 'bàn', 'ghế', '家具', '部屋', '引っ越し', '家'], emojis: ['🏠', '🛋️', '📦'] },
  { keywords: ['mèo', '猫'], emojis: ['🐱', '🐾', '🧶'] },
  { keywords: ['chó', '犬'], emojis: ['🐶', '🦴', '🐾'] },
  { keywords: ['chim', '鳥'], emojis: ['🐦', '🕊️', '🌿'] },
  { keywords: ['cá', '魚'], emojis: ['🐟', '🍣', '🌊'] },
  { keywords: ['trái cây', 'táo', 'cam', '果物'], emojis: ['🍎', '🍊', '🍇'] },
  { keywords: ['rau', 'nông nghiệp', '野菜'], emojis: ['🥦', '🥕', '🍅'] },
  { keywords: ['Việt Nam', 'ベトナム'], emojis: ['🇻🇳', '🌏', '🍜'] },
  { keywords: ['Nhật Bản', '日本'], emojis: ['🇯🇵', '🗻', '🌸'] },
];

function isRegionalFlag(emoji: string): boolean {
  const first = emoji.codePointAt(0) ?? 0;
  return first >= 0x1f1e6 && first <= 0x1f1ff;
}

function isBoringSymbol(emoji: string): boolean {
  const first = emoji.codePointAt(0) ?? 0;
  // Skip arrows, geometric squares, math/alphanumeric enclosed symbols
  if (first >= 0x2190 && first <= 0x25ff) return true;
  if (first >= 0x1f170 && first <= 0x1f19a) return true;
  if (emoji.includes('\u20e3')) return true; // keycaps 1️⃣
  return false;
}

export function emojiToFluent3dUrls(emoji: string): { url: string; fallbackUrl: string } {
  const codepoints = Array.from(emoji)
    .filter((ch) => {
      const cp = ch.codePointAt(0) ?? 0;
      // Strip skin tone modifiers so base 3D clay render resolves cleanly
      return !(cp >= 0x1f3fb && cp <= 0x1f3ff);
    })
    .map((ch) => ch.codePointAt(0)!.toString(16));

  const fullHex = codepoints.join('-');
  const strippedHex = codepoints.filter((hex) => hex !== 'fe0f').join('_');

  return {
    url: `https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1.1.0/assets/${fullHex}.webp`,
    fallbackUrl: `https://fonts.gstatic.com/s/e/notoemoji/latest/${strippedHex}/512.png`,
  };
}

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

function saveDiskCache(wordId: number, emojis: string[]) {
  loadDiskCache();
  memoryCache.set(wordId, emojis);
  diskCache[String(wordId)] = emojis;
  try {
    const keys = Object.keys(diskCache);
    if (keys.length > 1800) {
      delete diskCache[keys[0]];
    }
    localStorage.setItem(IMAGE_CACHE_KEY, JSON.stringify(diskCache));
  } catch {
    // Ignore quota errors
  }
}

function matchDirectSemanticRules(entry: VocabEntry): string[] | null {
  const haystack = `${entry.meaning.toLowerCase()} ${entry.word.toLowerCase()}`;
  for (const rule of SEMANTIC_RULES) {
    for (const kw of rule.keywords) {
      const k = kw.toLowerCase();
      if (k.length <= 2) {
        // Word-boundary match for short Vietnamese words like 'ô', 'cá', 'áo'
        const regex = new RegExp(`(^|[\\s,;/(])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[\\s,;/)])`, 'i');
        if (regex.test(haystack) || entry.word === kw) {
          return rule.emojis;
        }
      } else if (haystack.includes(k)) {
        return rule.emojis;
      }
    }
  }
  return null;
}

async function translateViToEnglishTokens(meaning: string): Promise<string[]> {
  const primary = meaning.split(/[;/]/)[0].trim();
  if (!primary) return [];
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=vi&tl=en&dt=t&q=${encodeURIComponent(
    primary
  )}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  const translated = String(data?.[0]?.[0]?.[0] || '').toLowerCase();
  return translated
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !['to', 'the', 'of', 'in', 'on', 'at', 'be', 'is', 'and', 'or'].includes(w));
}

function scoreEmojilibByTokens(tokens: string[]): string[] {
  if (tokens.length === 0) return [];
  const scored: Array<{ emoji: string; score: number }> = [];

  for (const [emoji, keywords] of Object.entries(emojilib as Record<string, string[]>)) {
    if (isRegionalFlag(emoji) || isBoringSymbol(emoji)) continue;
    let score = 0;
    for (const token of tokens) {
      for (let idx = 0; idx < keywords.length; idx++) {
        const kw = keywords[idx].toLowerCase().replace(/_/g, ' ');
        if (kw === token) {
          score += idx === 0 ? 12 : 7;
        } else if (token.length >= 4 && (kw.startsWith(token) || token.startsWith(kw))) {
          score += 3;
        }
      }
    }
    if (score > 0) {
      scored.push({ emoji, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 4).map((s) => s.emoji);
}

function buildResultFromEmoji(emoji: string, topicLabel?: string): RealImageResult {
  const { url, fallbackUrl } = emojiToFluent3dUrls(emoji);
  return {
    url,
    fallbackUrl,
    emoji,
    source: 'fluent-3d',
    caption: topicLabel,
  };
}

export async function getRealImageForWord(
  entry: VocabEntry,
  options?: { forceRefresh?: boolean; attempt?: number }
): Promise<RealImageResult> {
  loadDiskCache();
  const attempt = options?.attempt ?? 0;

  const pickCandidate = (list: string[]): RealImageResult => {
    const chosen = list[attempt % list.length] || TOPIC_DEFAULT_EMOJIS[entry.topic]?.[0] || '✨';
    return buildResultFromEmoji(chosen);
  };

  if (!options?.forceRefresh) {
    const mem = memoryCache.get(entry.id);
    if (mem && mem.length > 0) return pickCandidate(mem);
    const disk = diskCache[String(entry.id)];
    if (disk && disk.length > 0) {
      memoryCache.set(entry.id, disk);
      return pickCandidate(disk);
    }
  } else {
    const existing = memoryCache.get(entry.id) || diskCache[String(entry.id)];
    if (existing && existing.length > 1) {
      return pickCandidate(existing);
    }
  }

  // 1. Check direct high-precision Vietnamese & Japanese rules
  const direct = matchDirectSemanticRules(entry);
  if (direct && direct.length > 0) {
    const merged = Array.from(new Set([...direct, ...(TOPIC_DEFAULT_EMOJIS[entry.topic] ?? [])]));
    saveDiskCache(entry.id, merged);
    return pickCandidate(merged);
  }

  // 2. Auto-translate Vietnamese meaning to English & match against 1,850+ emojilib concepts
  try {
    const tokens = await translateViToEnglishTokens(entry.meaning);
    const matched = scoreEmojilibByTokens(tokens);
    if (matched.length > 0) {
      const merged = Array.from(new Set([...matched, ...(TOPIC_DEFAULT_EMOJIS[entry.topic] ?? [])]));
      saveDiskCache(entry.id, merged);
      return pickCandidate(merged);
    }
  } catch {
    // Offline or blocked -> fall back to topic 3D artwork cleanly
  }

  const defaults = TOPIC_DEFAULT_EMOJIS[entry.topic] ?? ['✨', '🌸', '💡'];
  saveDiskCache(entry.id, defaults);
  return pickCandidate(defaults);
}
