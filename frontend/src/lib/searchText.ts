const TAJIK_LETTERS: Record<string, string> = { ғ: 'г', ӣ: 'и', қ: 'к', ӯ: 'у', ҳ: 'х', ҷ: 'ч', ё: 'е' };

/** Lower case and without Tajik letters, so "таг" finds "Тағйирёбанда" on a Russian keyboard. */
export const searchable = (text: string): string => text.normalize('NFC').toLowerCase().replace(/[ғӣқӯҳҷё]/g, (letter) => TAJIK_LETTERS[letter]);

/** The Russian "с" looks the same as the Latin "c", so "С#" typed on a Russian keyboard finds "C#". */
const sameC = (text: string) => searchable(text).replace(/с/g, 'c');

/** True when every word of the query is somewhere in the text, in any order. */
export const matchesSearch = (text: string, query: string): boolean => {
  const where = sameC(text);
  return sameC(query)
    .split(/\s+/)
    .every((word) => where.includes(word));
};
