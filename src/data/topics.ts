import { TopicId } from '../types';

export interface TopicInfo {
  id: TopicId;
  label: string;
  jpLabel: string;
  emoji: string;
  badgeBg: string;
}

export const TOPICS: TopicInfo[] = [
  { id: 'work', label: 'Công việc & Công sở', jpLabel: '仕事', emoji: '💼', badgeBg: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200' },
  { id: 'travel', label: 'Giao thông & Du lịch', jpLabel: '旅行', emoji: '🚄', badgeBg: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200' },
  { id: 'food', label: 'Ẩm thực & Mua sắm', jpLabel: '食事', emoji: '🍱', badgeBg: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200' },
  { id: 'study', label: 'Giáo dục & Học tập', jpLabel: '勉強', emoji: '📚', badgeBg: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' },
  { id: 'health', label: 'Sức khỏe & Cơ thể', jpLabel: '健康', emoji: '🩺', badgeBg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' },
  { id: 'daily', label: 'Đời sống & Nhà cửa', jpLabel: '生活', emoji: '🏠', badgeBg: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200' },
  { id: 'emotion', label: 'Cảm xúc & Con người', jpLabel: '気持ち', emoji: '💖', badgeBg: 'bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-200' },
  { id: 'nature', label: 'Thiên nhiên & Thời tiết', jpLabel: '自然', emoji: '🌸', badgeBg: 'bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-200' },
  { id: 'society', label: 'Xã hội & Truyền thông', jpLabel: '社会', emoji: '🌐', badgeBg: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200' },
  { id: 'action', label: 'Hành động & Biến đổi', jpLabel: '行動', emoji: '⚡', badgeBg: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-200' },
  { id: 'abstract', label: 'Trạng thái & Phó từ', jpLabel: '様子', emoji: '✨', badgeBg: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200' },
];

export const TOPIC_MAP: Record<TopicId, TopicInfo> = Object.fromEntries(
  TOPICS.map((t) => [t.id, t])
) as Record<TopicId, TopicInfo>;

export interface CatCollectible {
  id: string;
  name: string;
  furColor: string;
  accentColor: string;
  mood: string;
  bio: string;
}

export const CAT_COLLECTION: CatCollectible[] = [
  { id: 'mochi', name: 'Mochi Bơ', furColor: '#FCE8D5', accentColor: '#EA6B82', mood: 'Chăm chỉ', bio: 'Trưởng phòng thiết kế thẻ từ vựng.' },
  { id: 'sakura', name: 'Sakura Hồng', furColor: '#F9C6D0', accentColor: '#E55A77', mood: 'Nháy mắt', bio: 'Yêu thích các từ vựng xuất hiện > 5 lần.' },
  { id: 'sora', name: 'Sora Xanh', furColor: '#C4D7EC', accentColor: '#698EB8', mood: 'Điềm tĩnh', bio: 'Chuyên gia phân tích âm Hán Việt.' },
  { id: 'yuzu', name: 'Yuzu Vàng', furColor: '#F7DC94', accentColor: '#D99438', mood: 'Vui vẻ', bio: 'Luôn cổ vũ bạn mỗi khi đạt Combo x5!' },
  { id: 'ichigo', name: 'Ichigo Tam Thể', furColor: '#FFF5F7', accentColor: '#F294A8', mood: 'Tinh nghịch', bio: 'Hay mang đến Hộp Quà Bí Ẩn bất ngờ.' },
  { id: 'kuro', name: 'Kuro Đêm', furColor: '#483D47', accentColor: '#FF859D', mood: 'Cú đêm', bio: 'Bạn đồng hành trong chế độ Dark Mode.' },
  { id: 'matcha', name: 'Matcha Trà', furColor: '#CBE3C4', accentColor: '#5B9462', mood: 'Thư giãn', bio: 'Giúp bạn ôn tập đều đặn không áp lực.' },
  { id: 'taro', name: 'Taro Khoai Môn', furColor: '#DEC9EC', accentColor: '#8B62AC', mood: 'Mơ màng', bio: 'Thích gõ phím luyện Hiragana mỗi tối.' },
];
