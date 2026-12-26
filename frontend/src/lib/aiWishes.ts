/** 1 easy, 2 medium, 3 hard. */
export type WishLevel = 1 | 2 | 3;

export interface AiWishes {
  /** How many lessons to write; null when the wishes do not say (the AI decides from the material). */
  lessons: number | null;
  /** Practice tasks per lesson; 0 for "no practice", null when the wishes do not say. */
  tasks: number | null;
  /** One level for every task; null means from easy to hard. */
  level: WishLevel | null;
}

const MAX = 10;

const LESSON = '(?:урок|дарс|lesson)';
const TASK = '(?:задани|задач|упражн|уровн|урев|практи|тест|вопрос|машқ|машк|супориш|савол|масъал|масал|task|exercis|level|question|practi)';
/** A word between a number and its noun: "3 лёгкие задачи". It never crosses punctuation or another number. */
const TASK_GAP = `(?:(?!${LESSON})[^\\s\\d,;.:]+\\s+)`;
const LESSON_GAP = `(?:(?!${TASK}|(?:на|в|к|с|для|из|по|и|за|per|for|in|and|with|to|ба|дар|аз|ва|бо|барои)\\s)[^\\s\\d,;.:]+\\s+)`;

const NUMBER_WORDS: [string, number][] = [
  ['один|одну|одна|одно|одного|одному|одним|одной|як|one', 1],
  ['два|две|двух|двумя|двум|ду|two', 2],
  ['три|трех|тремя|трем|се|three', 3],
  ['четыре|четырех|четырьмя|чор|чаҳор|чахор|four', 4],
  ['пять|пяти|пятью|панҷ|панч|five', 5],
  ['шесть|шести|шестью|шаш|six', 6],
  ['семь|семи|семью|ҳафт|хафт|seven', 7],
  ['восемь|восьми|восемью|ҳашт|хашт|eight', 8],
  ['девять|девяти|девятью|нӯҳ|нух|nine', 9],
  ['десять|десяти|десятью|даҳ|дах|ten', 10],
];

const LEVELS: [string, WishLevel][] = [
  ['(?:легк|легч|несложн|нетрудн|прост(?!\\p{L}*\\s+(?:слов|язык))|начинающ|осон|easy|easier|simple(?!\\s+(?:word|lang))|beginner)', 1],
  ['(?:средн|миён|миен|medium)', 2],
  ['(?:сложн|трудн|душвор|мушкил|мураккаб|hard|difficult|advanced)', 3],
];
const ANY_LEVEL = `(?:${LEVELS.map(([words]) => words).join('|')})`;

/** Lower case, one spelling, and every number as digits: "Як дарс, 3-то масъала" -> "1 дарс, 3 масъала". */
function normalize(wishes: string): string {
  let text = wishes.normalize('NFC').toLowerCase().replace(/ё/g, 'е').replace(/(?<!\p{L})не\s+(?=сложн|трудн)/gu, 'не');
  for (const [words, n] of NUMBER_WORDS) text = text.replace(new RegExp(`(?<!\\p{L})(?:${words})(?:-?(?:то|та))?(?!\\p{L})`, 'gu'), String(n));
  return text.replace(/(\d)\s*-?\s*(?:то|та|дона|адад|штуки|штук|шт)(?!\p{L})\.?/gu, '$1');
}

const clamp = (n: string) => Math.min(MAX, Math.max(1, Number(n)));

function lessonCount(text: string): number | null {
  const match =
    text.match(new RegExp(`(?<![\\p{L}\\d])(\\d{1,2})\\s*${LESSON_GAP}{0,2}?${LESSON}`, 'u')) ??
    text.match(new RegExp(`(?:уроков|уроки|дарсҳо|дарсхо|lessons)\\s*[:=–-]?\\s*(\\d{1,2})(?!\\d)(?!\\s*${TASK_GAP}{0,2}?${TASK})`, 'u'));
  if (match) return clamp(match[1]);
  // "добавь урок", "add a lesson": one lesson, but not "3 задачи на урок" or "each lesson".
  const single = new RegExp(
    '(?<!(?<!\\p{L})(?:на|в|за|к|каждый|этот|per|each|every|the|this|in|for|ҳар|хар|ба|дар|ин|барои|чанд|якчанд|бисер)\\s+)(?<!\\p{L})(?:урок|дарс|lesson)(?!\\p{L})',
    'u',
  );
  return single.test(text) ? 1 : null;
}

function taskCount(text: string): number | null {
  if (/без\s+(?:практ|задан|задач|упражн)|(?<!\p{L})no\s+(?:practi|task|exercis)|(?<!\p{L})бе\s+(?:машқ|машк|супориш|масъал)/u.test(text)) return 0;
  const match =
    text.match(new RegExp(`(?<!\\d)(\\d{1,2})\\s*${TASK_GAP}{0,2}?${TASK}`, 'u')) ??
    text.match(new RegExp(`${TASK}[^\\s\\d]*\\s*${TASK_GAP}?(\\d{1,2})(?!\\d)(?!\\s*${LESSON_GAP}{0,2}?${LESSON})`, 'u'));
  return match ? clamp(match[1]) : null;
}

function taskLevel(text: string): WishLevel | null {
  // "сложный урок" is about the lesson, not about its tasks.
  const about = text.replace(new RegExp(`(?<!\\p{L})${ANY_LEVEL}\\p{L}*\\s+${LESSON}\\p{L}*`, 'gu'), ' ');
  const nearTask = new RegExp(
    `(?<!\\p{L})${ANY_LEVEL}\\p{L}*\\s+(?:[^\\s,;.]+\\s+)?${TASK}|${TASK}\\p{L}*\\s+${TASK_GAP}{0,2}?${ANY_LEVEL}`,
    'u',
  );
  if (!nearTask.test(about)) return null;
  const found = LEVELS.filter(([words]) => new RegExp(`(?<!\\p{L})${words}`, 'u').test(about));
  // "от лёгких к сложным" names two levels: that is the usual climb.
  return found.length === 1 ? found[0][1] : null;
}

/**
 * Reads the wishes line of the AI terminal ("добавь 1 урок 3 лёгкие задачи", "як дарс бо 3 масъалаи осон",
 * "2 lessons with 5 hard tasks"). The numbers are read here and not left to the model: a small local model
 * often ignores them.
 */
export function parseWishes(wishes: string): AiWishes {
  const text = normalize(wishes);
  return { lessons: lessonCount(text), tasks: taskCount(text), level: taskLevel(text) };
}
