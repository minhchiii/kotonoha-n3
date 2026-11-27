import { VocabEntry } from '../types';

function detectScriptType(word: string): 'kanji' | 'katakana' | 'hiragana' {
  if (/^[\u30a0-\u30ffー]+$/.test(word)) return 'katakana';
  if (/^[\u3040-\u309fー]+$/.test(word)) return 'hiragana';
  return 'kanji';
}

function stableCustomId(word: string, reading: string, index: number): number {
  let hash = 0;
  const key = `${word}_${reading}`;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return 100000 + Math.abs(hash % 800000) + index;
}

/**
 * Parses pasted text / CSV / TSV into VocabEntry items.
 * Supported line formats:
 * - word | reading | hanviet | meaning
 * - word | reading | meaning
 * - word | meaning  (auto-fills reading/hanviet from N3 dictionary if found!)
 * Supports delimiters: '|', '\t', ',', ';', ' - '
 */
export function parseLessonText(raw: string, baseVocab: VocabEntry[]): VocabEntry[] {
  const byWord = new Map<string, VocabEntry>();
  for (const v of baseVocab) {
    byWord.set(v.word, v);
  }

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  const result: VocabEntry[] = [];
  const seen = new Set<string>();

  lines.forEach((line, idx) => {
    let parts: string[] = [];
    if (line.includes('|')) {
      parts = line.split('|');
    } else if (line.includes('\t')) {
      parts = line.split('\t');
    } else if (line.includes(';')) {
      parts = line.split(';');
    } else if (line.includes(',')) {
      parts = line.split(',');
    } else if (line.includes(' - ')) {
      parts = line.split(' - ');
    } else {
      parts = [line];
    }

    parts = parts.map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) return;

    const word = parts[0];
    // Skip obvious header lines
    if (/^(stt|từ vựng|word|kanji)$/i.test(word)) return;

    const dictMatch = byWord.get(word);

    let reading = dictMatch?.reading ?? word;
    let hanviet = dictMatch?.hanviet ?? '';
    let meaning = dictMatch?.meaning ?? '';

    if (parts.length === 2) {
      // word | meaning (or word | reading if dictMatch provides meaning)
      const second = parts[1];
      if (/^[\u3040-\u30ffー]+$/.test(second) && dictMatch) {
        reading = second;
      } else {
        meaning = second;
      }
    } else if (parts.length === 3) {
      reading = parts[1];
      meaning = parts[2];
    } else if (parts.length >= 4) {
      reading = parts[1];
      hanviet = parts[2] === '-' ? '' : parts[2];
      meaning = parts.slice(3).join(', ');
    }

    if (!meaning) {
      meaning = dictMatch?.meaning || 'Chưa có nghĩa';
    }

    const dedupeKey = `${word}::${reading}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);

    result.push({
      id: dictMatch ? dictMatch.id : stableCustomId(word, reading, idx),
      word,
      frequency: dictMatch?.frequency ?? 1,
      hanviet,
      reading,
      meaning,
      topic: dictMatch?.topic ?? 'study',
      scriptType: detectScriptType(word),
    });
  });

  return result;
}
