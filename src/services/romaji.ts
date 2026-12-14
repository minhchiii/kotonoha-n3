import { VocabEntry } from '../types';

const TELEX_RECOVERY: Record<string, string> = {
  á: 'as', à: 'af', ả: 'ar', ã: 'ax', ạ: 'aj',
  â: 'aa', ấ: 'aas', ầ: 'aaf', ẩ: 'aar', ẫ: 'aax', ậ: 'aaj',
  ă: 'aw', ắ: 'aws', ằ: 'awf', ẳ: 'awr', ẵ: 'awx', ặ: 'awj',
  é: 'es', è: 'ef', ẻ: 'er', ẽ: 'ex', ẹ: 'ej',
  ê: 'ee', ế: 'ees', ề: 'eef', ể: 'eer', ễ: 'eex', ệ: 'eej',
  í: 'is', ì: 'if', ỉ: 'ir', ĩ: 'ix', ị: 'ij',
  ó: 'os', ò: 'of', ỏ: 'or', õ: 'ox', ọ: 'oj',
  ô: 'oo', ố: 'oos', ồ: 'oof', ổ: 'oor', ỗ: 'oox', ộ: 'ooj',
  ơ: 'ow', ớ: 'ows', ờ: 'owf', ở: 'owr', ỡ: 'owx', ợ: 'owj',
  ú: 'us', ù: 'uf', ủ: 'ur', ũ: 'ux', ụ: 'uj',
  ư: 'uw', ứ: 'uws', ừ: 'uwf', ử: 'uwr', ữ: 'uwx', ự: 'uwj',
  ý: 'ys', ỳ: 'yf', ỷ: 'yr', ỹ: 'yx', ỵ: 'yj',
  đ: 'dd',
};

/**
 * Recovers original ASCII keystrokes if the user accidentally left Vietnamese Unikey (Telex) ON.
 */
export function recoverVietnameseTelex(input: string): string {
  let out = '';
  for (const ch of input) {
    const lower = ch.toLowerCase();
    if (TELEX_RECOVERY[lower]) {
      out += TELEX_RECOVERY[lower];
    } else {
      out += ch;
    }
  }
  return out;
}

const ROMAJI_TABLE: Record<string, string> = {
  // 4-char combinations
  xtsu: 'っ', ltsu: 'っ',
  // 3-char combinations
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ', she: 'しぇ',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ', sye: 'しぇ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ', je: 'じぇ',
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ', jye: 'じぇ',
  zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ', zye: 'じぇ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', che: 'ちぇ',
  tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ', tye: 'ちぇ',
  cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ', cye: 'ちぇ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  tsa: 'つぁ', tsi: 'つぃ', tsu: 'つ', tse: 'つぇ', tso: 'つぉ',
  thi: 'てぃ', dhi: 'でぃ', twu: 'とぅ', dwu: 'どぅ',
  kwa: 'くぁ', gwa: 'ぐぁ',
  xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ', xtu: 'っ',
  lya: 'ゃ', lyu: 'ゅ', lyo: 'ょ', ltu: 'っ',
  chi: 'ち',
  shi: 'し',
  // 2-char combinations
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  za: 'ざ', zi: 'じ', ji: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', hu: 'ふ', fu: 'ふ', he: 'へ', ho: 'ほ',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wi: 'うぃ', we: 'うぇ', wo: 'を',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
  va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ',
  xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ',
  la: 'ぁ', li: 'ぃ', lu: 'ぅ', le: 'ぇ', lo: 'ぉ',
  // Vowels & punctuation
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  '-': 'ー',
};

const VOWELS_OR_Y = new Set(['a', 'i', 'u', 'e', 'o', 'y']);

/**
 * Live-converts Romaji input into Hiragana while typing.
 * Correctly handles `annai` -> `あんない`, `annnai` -> `あんない`, `kantann` -> `かんたん`,
 * `matcha` -> `まっちゃ`, and Vietnamese Telex recovery.
 */
export function romajiToHiragana(rawInput: string, finalize = false): string {
  const text = recoverVietnameseTelex(rawInput)
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase();
  let result = '';
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // Preserve existing Japanese kana, kanji, or non-ASCII chars as-is
    if (!/[a-z'-]/.test(ch)) {
      result += text[i];
      i += 1;
      continue;
    }

    if (ch === "'") {
      i += 1;
      continue;
    }

    // Handle 'n' sequences carefully for live typing
    if (ch === 'n') {
      const next1 = text[i + 1];
      const next2 = text[i + 2];

      // Explicit apostrophe: n' -> ん
      if (next1 === "'") {
        result += 'ん';
        i += 2;
        continue;
      }

      // Triple 'n' (e.g. annnai -> あん + nai)
      if (next1 === 'n' && next2 === 'n') {
        result += 'ん';
        i += 2; // consume 'nn', leave 3rd 'n' for following vowel
        continue;
      }

      // Double 'n'
      if (next1 === 'n') {
        if (next2 && VOWELS_OR_Y.has(next2)) {
          // e.g. annai -> first 'n' becomes ん, second 'n' pairs with 'a' -> な!
          result += 'ん';
          i += 1;
          continue;
        }
        if (next2 && !VOWELS_OR_Y.has(next2)) {
          // e.g. annka -> ん + ka
          result += 'ん';
          i += 2;
          continue;
        }
        // 'nn' is at the very end of current input
        if (finalize) {
          result += 'ん';
          i += 2;
          continue;
        } else {
          // Keep 'nn' buffered until next keystroke so 'ann' + 'a' becomes 'あんな'!
          result += 'nn';
          i += 2;
          continue;
        }
      }

      // Single 'n' followed by non-vowel/non-y consonant (e.g. sanka -> さんか)
      if (next1 && /[a-z]/.test(next1) && !VOWELS_OR_Y.has(next1) && next1 !== 'n') {
        result += 'ん';
        i += 1;
        continue;
      }

      // Trailing single 'n' when finalized (at end or before space/punctuation, e.g. kantan + Enter -> かんたん)
      if (finalize && (!next1 || !/[a-z]/.test(next1))) {
        result += 'ん';
        i += 1;
        continue;
      }
    }

    // Handle 'tch' -> っ + ch (e.g. matcha -> まっちゃ)
    if (ch === 't' && text.slice(i, i + 3) === 'tch') {
      result += 'っ';
      i += 1;
      continue;
    }

    // Handle double consonant -> small tsu (っ), e.g., tt, kk, pp, ss
    if (
      i + 1 < text.length &&
      ch === text[i + 1] &&
      ch !== 'n' &&
      !VOWELS_OR_Y.has(ch) &&
      /[a-z]/.test(ch)
    ) {
      result += 'っ';
      i += 1;
      continue;
    }

    // Try 4-char match
    if (i + 4 <= text.length) {
      const quad = text.slice(i, i + 4);
      if (ROMAJI_TABLE[quad]) {
        result += ROMAJI_TABLE[quad];
        i += 4;
        continue;
      }
    }

    // Try 3-char match
    if (i + 3 <= text.length) {
      const tri = text.slice(i, i + 3);
      if (ROMAJI_TABLE[tri]) {
        result += ROMAJI_TABLE[tri];
        i += 3;
        continue;
      }
    }

    // Try 2-char match
    if (i + 2 <= text.length) {
      const bi = text.slice(i, i + 2);
      if (ROMAJI_TABLE[bi]) {
        result += ROMAJI_TABLE[bi];
        i += 2;
        continue;
      }
    }

    // Try 1-char match (vowels or '-')
    if (ROMAJI_TABLE[ch]) {
      result += ROMAJI_TABLE[ch];
      i += 1;
      continue;
    }

    // Keep partial consonant while user is still typing
    result += ch;
    i += 1;
  }

  return result;
}

/**
 * Converts Hiragana characters to Katakana (preserves Kanji and other chars).
 */
export function hiraganaToKatakana(input: string): string {
  return input.replace(/[\u3041-\u3096]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) + 0x60)
  );
}

/**
 * Live-converts Romaji input into Katakana while typing.
 */
export function romajiToKatakana(input: string, finalize = false): string {
  return hiraganaToKatakana(romajiToHiragana(input, finalize));
}

/**
 * Normalizes Katakana/Hiragana & whitespace/tildes for fair comparison.
 */
export function normalizeReading(s: string): string {
  return s
    .trim()
    .replace(/[\s\u3000・〜～()（）]/g, '')
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

const VOWEL_BY_KANA: Record<string, string> = {
  あ: 'あ', か: 'あ', が: 'あ', さ: 'あ', ざ: 'あ', た: 'あ', だ: 'あ', な: 'あ', は: 'あ', ば: 'あ', ぱ: 'あ', ま: 'あ', や: 'あ', ゃ: 'あ', ら: 'あ', わ: 'あ', ぁ: 'あ',
  い: 'い', き: 'い', ぎ: 'い', し: 'い', じ: 'い', ち: 'い', ぢ: 'い', に: 'い', ひ: 'い', び: 'い', ぴ: 'い', み: 'い', り: 'い', ぃ: 'い',
  う: 'う', く: 'う', ぐ: 'う', す: 'う', ず: 'う', つ: 'う', づ: 'う', ぬ: 'う', ふ: 'う', ぶ: 'う', ぷ: 'う', む: 'う', ゆ: 'う', ゅ: 'う', る: 'う', ゔ: 'う', ぅ: 'う',
  え: 'え', け: 'え', げ: 'え', せ: 'え', ぜ: 'え', て: 'え', で: 'え', ね: 'え', へ: 'え', べ: 'え', ぺ: 'え', め: 'え', れ: 'え', ぇ: 'え',
  お: 'お', こ: 'お', ご: 'お', そ: 'お', ぞ: 'お', と: 'お', ど: 'お', の: 'お', ほ: 'お', ぼ: 'お', ぽ: 'お', も: 'お', よ: 'お', ょ: 'お', ろ: 'お', を: 'お', ぉ: 'お',
};

function expandChoonpu(hira: string): string {
  let out = '';
  for (let i = 0; i < hira.length; i++) {
    if (hira[i] === 'ー' && i > 0) {
      const prevVowel = VOWEL_BY_KANA[hira[i - 1]];
      out += prevVowel ?? 'ー';
    } else {
      out += hira[i];
    }
  }
  return out;
}

/**
 * Checks whether the user's answer matches the target word in Hiragana, Katakana, or Kanji.
 */
export function isJapaneseAnswerMatch(userInput: string, entry: VocabEntry): boolean {
  const finalizedHira = romajiToHiragana(userInput, true);
  const cleanUser = normalizeReading(finalizedHira);
  if (!cleanUser) return false;

  const targetReading = normalizeReading(entry.reading);
  const targetWord = normalizeReading(entry.word);

  // Direct reading match (accepts Hiragana or Katakana) or Kanji match
  if (cleanUser === targetReading || cleanUser === targetWord) return true;

  // Raw trimmed Kanji match (ignoring optional ~ prefix/suffix)
  const rawTrimmed = userInput.trim().replace(/^[〜～]+|[〜～]+$/g, '');
  const wordTrimmed = entry.word.trim().replace(/^[〜～]+|[〜～]+$/g, '');
  if (rawTrimmed && rawTrimmed === wordTrimmed) return true;

  // Loanword long-vowel equivalence (e.g. アンケエト / あんけえと === アンケート / あんけーと)
  if (expandChoonpu(cleanUser) === expandChoonpu(targetReading)) return true;

  return false;
}

/**
 * Built-in Web Kanji IME Candidate Finder:
 * Converts typed Romaji/Kana into Hiragana and finds matching Kanji words from the dictionary.
 */
export function findKanjiCandidates(
  rawInput: string,
  dictionary: VocabEntry[],
  limit = 6
): VocabEntry[] {
  const hira = normalizeReading(romajiToHiragana(rawInput, true));
  if (!hira || !/^[\u3040-\u309fー]+$/.test(hira)) {
    return [];
  }

  const exact: VocabEntry[] = [];
  const prefix: VocabEntry[] = [];
  const seenWords = new Set<string>();

  for (const entry of dictionary) {
    // Only suggest entries that actually contain Kanji (or differ from pure hiragana)
    if (entry.scriptType === 'hiragana') continue;
    const entryRead = normalizeReading(entry.reading);
    if (entryRead === hira) {
      exact.push(entry);
    } else if (hira.length >= 2 && entryRead.startsWith(hira)) {
      prefix.push(entry);
    }
  }

  exact.sort((a, b) => b.frequency - a.frequency);
  prefix.sort((a, b) => a.reading.length - b.reading.length || b.frequency - a.frequency);

  const results: VocabEntry[] = [];
  for (const item of [...exact, ...prefix]) {
    if (seenWords.has(item.word)) continue;
    seenWords.add(item.word);
    results.push(item);
    if (results.length >= limit) break;
  }

  return results;
}
