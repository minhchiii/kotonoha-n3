const ROMAJI_TABLE: Record<string, string> = {
  // 3-char combinations
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ',
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ',
  zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  tsu: 'つ',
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
  nn: 'ん',
  // Vowels & punctuation
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  '-': 'ー',
};

const VOWELS = new Set(['a', 'i', 'u', 'e', 'o', 'y']);

/**
 * Live-converts Romaji input into Hiragana while typing (supports Japanese IME too).
 */
export function romajiToHiragana(input: string, finalize = false): string {
  const text = input.toLowerCase();
  let result = '';
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // Preserve existing Japanese kana or non-ASCII chars as-is
    if (!/[a-z-]/.test(ch)) {
      result += text[i];
      i += 1;
      continue;
    }

    // Handle double consonant -> small tsu (っ), e.g., tt, kk, pp, ss
    if (
      i + 1 < text.length &&
      ch === text[i + 1] &&
      ch !== 'n' &&
      !VOWELS.has(ch) &&
      /[a-z]/.test(ch)
    ) {
      result += 'っ';
      i += 1;
      continue;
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

    // Handle standalone 'n' before non-vowel or at end when finalized
    if (ch === 'n') {
      const next = text[i + 1];
      if (next === "'") {
        result += 'ん';
        i += 2;
        continue;
      }
      if (next && !VOWELS.has(next) && next !== 'n') {
        result += 'ん';
        i += 1;
        continue;
      }
      if (!next && finalize) {
        result += 'ん';
        i += 1;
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
 * Normalizes Katakana/Hiragana & whitespace for fair comparison in Typing Challenge.
 */
export function normalizeReading(s: string): string {
  return s
    .trim()
    .replace(/[\s\u3000・〜～]/g, '')
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}
