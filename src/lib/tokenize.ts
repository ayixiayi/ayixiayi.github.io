// Isolate only the tokenization step of the OpenMem deduplication example.
// Source: ayixiayi/OpenMem@7751f410, src/utils/text.ts (tokenize).
export function tokens(text: string, includeCjk = true) {
  const words =
    text.match(
      /[a-z0-9]+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/giu,
    ) ?? [];
  return words.flatMap((word) => {
    if (/^[a-z0-9]/i.test(word)) return [word.toLowerCase()];
    if (!includeCjk) return [];
    const chars = Array.from(word);
    return chars.length === 1
      ? chars
      : chars.slice(1).map((c, i) => chars[i] + c);
  });
}
