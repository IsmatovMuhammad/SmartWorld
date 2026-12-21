// Leo answers questions asked in Tajik or Russian (and "how do you say ... in English?"):
// translations both ways, word lists (colours, animals, numbers...), simple grammar and study tips.
// Leo replies in the student's language; only the English part is read aloud.

import {
  CATEGORIES,
  PHRASE_LIST,
  type Category,
  type DictEntry,
  entriesOf,
  lookup,
  lookupPhrase,
  norm,
} from './leoDictionary';

export interface LeoAnswer {
  text: string;
  /** What the voice reads (English only). */
  say?: string;
}

type Native = 'tg' | 'ru';

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const padded = (n: string) => ` ${n} `;

// ---------------------------------------------------------------- language

const TG_LETTERS = /[ӣӯҳҷқғ]/i;
const RU_LETTERS = /[ыщ]/i;
const TG_WORDS = ['чи', 'чист', 'мешавад', 'мешава', 'меша', 'ба', 'ман', 'ту', 'англиси', 'точики', 'маъно', 'мани', 'ва', 'аст', 'хел', 'кадом', 'бгу', 'бигу', 'чаро', 'намедонам', 'мегуянд', 'калима', 'кун', 'кн', 'руси', 'шумо', 'хаст', 'нест', 'мехохам', 'омузам'];
const RU_WORDS = ['как', 'что', 'это', 'английски', 'английском', 'будет', 'слово', 'значит', 'перевод', 'переведи', 'ты', 'я', 'мне', 'меня', 'сколько', 'где', 'почему', 'привет', 'спасибо', 'пожалуйста', 'скажи', 'такое', 'по', 'на', 'русски', 'таджикски', 'и', 'не', 'хочу', 'выучить'];

/** "tg" / "ru" for Cyrillic text, null for anything else. */
export function detectNative(text: string): Native | null {
  if (!/[\u0400-\u04FF]/.test(text)) return null;
  if (TG_LETTERS.test(text)) return 'tg';
  if (RU_LETTERS.test(text)) return 'ru';
  const words = norm(text).split(' ');
  const tg = words.filter((w) => TG_WORDS.includes(w)).length;
  const ru = words.filter((w) => RU_WORDS.includes(w)).length;
  if (ru > tg) return 'ru';
  if (tg > ru) return 'tg';
  // A single word: the one the dictionary knows.
  if (lookup(text, 'ru').length && !lookup(text, 'tg').length) return 'ru';
  return 'tg';
}

// ---------------------------------------------------------------- formatting

const L = {
  tg: {
    inEnglish: 'ба англисӣ',
    repeat: (w: string) => pick([`Бо ман такрор кунед: ${w}!`, `Якҷоя бигӯем: ${w}!`, `Бо овози баланд бигӯед: ${w}!`]),
    more: pick(['Боз чӣ пурсидан мехоҳед? 🙂', 'Калимаи дигар пурсед!', '']),
    or: 'ё',
    meaning: (en: string, tg: string) => `«${en}» ба тоҷикӣ — ${tg}.`,
    unknown: (w: string) => `Калимаи «${w}»-ро ҳоло намедонам 😅 Ман бештар калимаҳои ҳаррӯзаро медонам: ҳайвонҳо, меваҳо, рангҳо, рақамҳо, оила, мактаб, хона, обу ҳаво. Калимаи дигар пурсед!`,
    unknownEn: (w: string) => `Калимаи «${w}»-ро ҳоло намедонам 😅 Калимаи дигар нависед, масалан: «apple чӣ маъно дорад?»`,
    partial: 'Ин калимаҳоро ба англисӣ медонам:',
    sentence: (src: string, en: string) => `«${src}» ${'ба англисӣ'}:\n${en}`,
    list: (title: string) => `${title} ба англисӣ:`,
  },
  ru: {
    inEnglish: 'по-английски',
    repeat: (w: string) => pick([`Повтори за мной: ${w}!`, `Скажем вместе: ${w}!`, `Скажи громко: ${w}!`]),
    more: pick(['Что ещё хочешь спросить? 🙂', 'Спроси другое слово!', '']),
    or: 'или',
    meaning: (en: string, ru: string) => `«${en}» по-русски — ${ru}.`,
    unknown: (w: string) => `Слово «${w}» я пока не знаю 😅 Я знаю повседневные слова: животные, фрукты, цвета, числа, семья, школа, дом, погода. Спроси другое слово!`,
    unknownEn: (w: string) => `Слово «${w}» я пока не знаю 😅 Напиши другое, например: «что значит apple?»`,
    partial: 'Эти слова я знаю по-английски:',
    sentence: (src: string, en: string) => `«${src}» по-английски:\n${en}`,
    list: (title: string) => `${title} по-английски:`,
  },
};

const enWithPron = (e: DictEntry) => (e.pron ? `${e.en} (${e.pron})` : e.en);

function wordAnswer(src: string, entries: DictEntry[], lang: Native): LeoAnswer {
  const t = L[lang];
  const main = entries.map(enWithPron).join(` ${t.or} `);
  const first = entries[0];
  // Show the word as the dictionary writes it ("хайвон" -> "ҳайвон").
  const key = norm(src);
  const shown =
    first[lang].find((w) => norm(w) === key) ??
    [...first[lang], ...first[lang === 'tg' ? 'ru' : 'tg']].filter((w) => key.startsWith(norm(w))).sort((a, b) => b.length - a.length)[0] ??
    src;
  const lines = [`«${shown}» ${t.inEnglish} — ${main}.`, t.repeat(entries.map((e) => e.en).join(', '))];
  const more = t.more;
  if (more) lines.push(more);
  return { text: lines.join('\n'), say: entries.map((e) => `${e.en}.`).join(' ') + ` ${first.en}!` };
}

function phraseAnswer(src: string, en: string, lang: Native): LeoAnswer {
  const t = L[lang];
  return { text: `${t.sentence(src, en)}\n${lang === 'tg' ? 'Бо ман такрор кунед! 🗣️' : 'Повтори за мной! 🗣️'}`, say: en };
}

function listAnswer(cat: Category, lang: Native): LeoAnswer {
  const t = L[lang];
  const items = entriesOf(cat.key).filter((e) => !/^(animal|fruit|food|colour|family|body|clothes|job|time|weather)$/.test(e.en));
  const lines = items.map((e) => `${(lang === 'tg' ? e.tg : e.ru)[0]} — ${enWithPron(e)}`);
  return {
    text: `${t.list(lang === 'tg' ? cat.tgTitle : cat.ruTitle)}\n${lines.join('\n')}`,
    say: items.slice(0, 12).map((e) => e.en).join(', '),
  };
}

/** The words of the student's own message that match `target` (keeps ӣ, ҳ, capitals...). */
let originalText = '';
function originalOf(target: string): string {
  const words = originalText.replace(/[«»"“”„?!.,:;()]/g, ' ').split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j <= words.length; j++) {
      const piece = words.slice(i, j).join(' ');
      if (norm(piece) === target) return piece.replace(/(ро|ра)$/i, (m) => (lookup(piece, 'tg').length ? m : m));
    }
  }
  return target;
}

/** Translate a word or sentence from Tajik/Russian to English. */
function translateToEnglish(rawTarget: string, lang: Native): LeoAnswer {
  const t = L[lang];
  const src = originalOf(rawTarget.trim());
  const phrase = lookupPhrase(src, lang);
  if (phrase) return phraseAnswer(src, phrase, lang);
  const entries = lookup(src, lang);
  if (entries.length) return wordAnswer(src, entries, lang);
  // Try the other language too (a Russian word in a Tajik question and the other way round).
  const other: Native = lang === 'tg' ? 'ru' : 'tg';
  const otherEntries = lookup(src, other);
  if (otherEntries.length) return wordAnswer(src, otherEntries, lang);
  // A sentence: translate the words we know.
  const words = src.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    // Two words together first ("дӯст медорам" = love), then one by one.
    const rows: { w: string; e?: DictEntry }[] = [];
    for (let i = 0; i < words.length; i++) {
      const two = i + 1 < words.length ? `${words[i]} ${words[i + 1]}` : '';
      const pair = two ? lookup(two, lang)[0] : undefined;
      if (pair) {
        rows.push({ w: two, e: pair });
        i++;
        continue;
      }
      rows.push({ w: words[i], e: lookup(words[i], lang)[0] ?? lookup(words[i], other)[0] });
    }
    if (rows.some((r) => r.e)) {
      const known = rows.filter((r) => r.e).map((r) => r.e!.en);
      return {
        text: `${t.partial}\n${rows.filter((r) => r.e).map((r) => `${r.w} — ${enWithPron(r.e!)}`).join('\n')}`,
        say: known.join(', '),
      };
    }
  }
  return { text: t.unknown(src) };
}

/** English word -> Tajik / Russian. */
function translateFromEnglish(word: string, lang: Native): LeoAnswer {
  const t = L[lang];
  const clean = word.trim().replace(/\s+/g, ' ');
  const entries = lookup(clean, 'en');
  if (entries.length) {
    const native = entries.map((e) => (lang === 'tg' ? e.tg : e.ru).slice(0, 3).join(', ')).join(` ${t.or} `);
    const pron = entries[0].pron ? (lang === 'tg' ? ` Талаффузаш: ${entries[0].pron}.` : ` Произносится: ${entries[0].pron}.`) : '';
    return { text: `${t.meaning(entries[0].en, native)}${pron}\n${t.repeat(entries[0].en)}`, say: `${entries[0].en}. ${entries[0].en}!` };
  }
  const phrase = PHRASE_LIST.find((p) => norm(p.en) === norm(clean));
  if (phrase) {
    const native = (lang === 'tg' ? phrase.tg : phrase.ru)[0];
    return { text: `«${phrase.en}» — ${native}.`, say: phrase.en };
  }
  return { text: t.unknownEn(clean) };
}

/** Tajik word -> Russian, Russian word -> Tajik. */
function translateBetween(src: string, from: Native, to: Native, lang: Native): LeoAnswer {
  const entries = lookup(src, from);
  if (!entries.length) return { text: L[lang].unknown(src) };
  const words = entries.map((e) => (to === 'tg' ? e.tg : e.ru)[0]).join(', ');
  const en = entries.map(enWithPron).join(', ');
  return lang === 'tg'
    ? { text: `«${src}» ба русӣ — ${words}. Ба англисӣ — ${en}.`, say: entries[0].en }
    : { text: `«${src}» по-таджикски — ${words}. По-английски — ${en}.`, say: entries[0].en };
}

// ---------------------------------------------------------------- grammar & tips

interface Topic {
  keys: string[];
  tg: string;
  ru: string;
  say?: string;
}

const ALPHABET =
  'A [эй], B [би], C [си], D [ди], E [и], F [эф], G [джи], H [эйч], I [ай], J [джей], K [кей], L [эл], M [эм], N [эн], O [оу], P [пи], Q [кью], R [ар], S [эс], T [ти], U [ю], V [ви], W [дабл-ю], X [экс], Y [уай], Z [зед]';

const TOPICS: Topic[] = [
  {
    keys: ['a ва an', 'a е an', 'a и an', 'a или an', 'артикл', 'a an', 'an чи', 'an что'],
    tg: 'Фарқи «a» ва «an»:\n• «a» пеш аз калимае, ки бо садои ҳамсадо сар мешавад: a cat, a dog, a book.\n• «an» пеш аз садои садонок (a, e, i, o, u): an apple, an egg, an orange.\nМисол: I have a cat and an apple.',
    ru: 'Разница между «a» и «an»:\n• «a» перед согласным звуком: a cat, a dog, a book.\n• «an» перед гласным звуком (a, e, i, o, u): an apple, an egg, an orange.\nПример: I have a cat and an apple.',
    say: 'a cat. an apple. I have a cat and an apple.',
  },
  {
    keys: ['am is are', 'is ва are', 'is и are', 'am ва is', 'to be', 'am is'],
    tg: '«am / is / are» маънои «ҳастан»-ро дорад:\n• I am — ман ҳастам (I am a student)\n• he / she / it is — ӯ ҳаст (She is happy)\n• you / we / they are — ту, мо, онҳо ҳастед (We are friends)',
    ru: '«am / is / are» — это глагол «быть»:\n• I am — я (I am a student)\n• he / she / it is — он, она, оно (She is happy)\n• you / we / they are — ты, мы, они (We are friends)',
    say: 'I am a student. She is happy. We are friends.',
  },
  {
    keys: ['шакли чамъ', 'чамъ', 'множественн', 'plural'],
    tg: 'Шакли ҷамъ: ба охири калима «-s» илова мекунем.\n• cat → cats, book → books, apple → apples\n• Баъд аз s, sh, ch, x: «-es»: box → boxes, watch → watches\n• Истисноҳо: child → children, man → men, woman → women, mouse → mice, tooth → teeth',
    ru: 'Множественное число: добавляем «-s».\n• cat → cats, book → books, apple → apples\n• После s, sh, ch, x: «-es»: box → boxes, watch → watches\n• Исключения: child → children, man → men, woman → women, mouse → mice, tooth → teeth',
    say: 'cats, books, boxes, children, men, mice',
  },
  {
    keys: ['present simple', 'замони хозира', 'настоящее время', 'настоящее простое'],
    tg: 'Present Simple — барои корҳое, ки ҳамеша ё ҳар рӯз мекунем.\n• I / you / we / they + феъл: I play football.\n• he / she / it + феъл + s: She plays football.\n• Инкор: I don\'t play. She doesn\'t play.\n• Савол: Do you play? Does she play?',
    ru: 'Present Simple — для того, что мы делаем всегда или каждый день.\n• I / you / we / they + глагол: I play football.\n• he / she / it + глагол + s: She plays football.\n• Отрицание: I don\'t play. She doesn\'t play.\n• Вопрос: Do you play? Does she play?',
    say: 'I play football. She plays football. Do you play football?',
  },
  {
    keys: ['past simple', 'замони гузашта', 'гузашта', 'прошедшее время', 'прошедшем времени'],
    tg: 'Past Simple — барои корҳое, ки дар гузашта шуданд.\n• Ба феъл «-ed» илова мекунем: play → played, watch → watched\n• Феълҳои нодуруст: go → went, eat → ate, see → saw, have → had, do → did\nМисол: Yesterday I played football and went home.',
    ru: 'Past Simple — для того, что было в прошлом.\n• Добавляем «-ed»: play → played, watch → watched\n• Неправильные глаголы: go → went, eat → ate, see → saw, have → had, do → did\nПример: Yesterday I played football and went home.',
    say: 'Yesterday I played football and went home.',
  },
  {
    keys: ['future', 'замони оянда', 'оянда', 'будущее время', 'будущем времени'],
    tg: 'Замони оянда: «will» + феъл.\n• I will go to school tomorrow. — Ман пагоҳ ба мактаб меравам.\n• Ҳамчунин «going to»: I am going to play. — Ман бозӣ карданӣ ҳастам.',
    ru: 'Будущее время: «will» + глагол.\n• I will go to school tomorrow. — Я пойду в школу завтра.\n• Ещё «going to»: I am going to play. — Я собираюсь играть.',
    say: 'I will go to school tomorrow. I am going to play.',
  },
  {
    keys: ['do ва does', 'do и does', 'do does', 'does чи', 'does что'],
    tg: '«do» ва «does» барои савол ва инкор:\n• I / you / we / they → do: Do you like apples?\n• he / she / it → does: Does she like apples?\n• Инкор: I don\'t know. He doesn\'t know.',
    ru: '«do» и «does» — для вопросов и отрицаний:\n• I / you / we / they → do: Do you like apples?\n• he / she / it → does: Does she like apples?\n• Отрицание: I don\'t know. He doesn\'t know.',
    say: 'Do you like apples? Does she like apples?',
  },
  {
    keys: ['have ва has', 'have и has', 'have has'],
    tg: '«have / has» — «доштан»:\n• I / you / we / they have: I have a dog.\n• he / she / it has: She has a cat.',
    ru: '«have / has» — «иметь, у меня есть»:\n• I / you / we / they have: I have a dog.\n• he / she / it has: She has a cat.',
    say: 'I have a dog. She has a cat.',
  },
  {
    keys: ['this ва that', 'this и that', 'this that', 'these', 'those'],
    tg: '• this — ин (наздик): This is my book.\n• that — он (дур): That is a mountain.\n• these — инҳо: These are apples.\n• those — онҳо: Those are birds.',
    ru: '• this — это (близко): This is my book.\n• that — то (далеко): That is a mountain.\n• these — эти: These are apples.\n• those — те: Those are birds.',
    say: 'This is my book. That is a mountain. These are apples. Those are birds.',
  },
  {
    keys: ['худамро муаррифи', 'худро муаррифи', 'дар бораи худ', 'дар бораи худам', 'муаррифи кунам', 'о себе', 'представиться', 'представить себя'],
    tg: 'Ин тавр худатонро муаррифӣ кунед:\nHello! My name is Ali.\nI am 10 years old.\nI am from Tajikistan. I live in Dushanbe.\nI am a student. I like football and books.\nNice to meet you!\nНом ва чизҳои худатонро гузоред ва ба ман нависед — ман санҷида медиҳам 😊',
    ru: 'Вот как рассказать о себе:\nHello! My name is Ali.\nI am 10 years old.\nI am from Tajikistan. I live in Dushanbe.\nI am a student. I like football and books.\nNice to meet you!\nПоставь своё имя и свои увлечения и напиши мне — я проверю 😊',
    say: 'Hello! My name is Ali. I am 10 years old. I am from Tajikistan. Nice to meet you!',
  },
  {
    keys: ['чи тавр англиси', 'чи хел англиси', 'англисиро омузам', 'англиси омузам', 'тез омузам', 'тезтар омузам', 'как выучить', 'как быстро выучить', 'как учить английский', 'как научиться', 'как быстро учить'],
    tg: 'Маслиҳатҳои ман барои омӯхтани англисӣ 🐆:\n1. Ҳар рӯз 5 калимаи нав омӯзед ва дар ҷумла истифода баред.\n2. Ҳар рӯз бо ман 10 дақиқа гап занед — бо англисӣ!\n3. Мултфилмҳо ва сурудҳои англисиро гӯш кунед.\n4. Бо овози баланд хонед ва такрор кунед.\n5. Аз хато натарсед — хато кардан қисми омӯзиш аст!',
    ru: 'Мои советы, как учить английский 🐆:\n1. Учи 5 новых слов каждый день и используй их в предложениях.\n2. Говори со мной по 10 минут в день — по-английски!\n3. Смотри мультики и слушай песни на английском.\n4. Читай вслух и повторяй.\n5. Не бойся ошибок — это часть учёбы!',
  },
  {
    keys: ['алифбо', 'алфавит', 'харфхо', 'харфхои англиси', 'буквы'],
    tg: `Алифбои англисӣ (26 ҳарф):\n${ALPHABET}`,
    ru: `Английский алфавит (26 букв):\n${ALPHABET}`,
    say: 'A, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P, Q, R, S, T, U, V, W, X, Y, Z',
  },
  {
    keys: ['ту кисти', 'ту ки хасти', 'ту ки', 'ту чи кор карда метавони', 'ту чи медони', 'чи кор карда метавони', 'кто ты', 'ты кто', 'что ты умеешь', 'чем ты можешь помочь', 'чи хел ери медихи', 'ба ман чи хел ери'],
    tg: 'Ман Leo ҳастам — паланги барфӣ аз кӯҳҳои Помир 🐆 Ман ба шумо дар омӯхтани англисӣ ёрӣ медиҳам.\nБо ман бо англисӣ гап занед, ё бо тоҷикӣ пурсед:\n• «Себ» ба англисӣ чӣ мешавад?\n• «Apple» чӣ маъно дорад?\n• Рангҳо / ҳайвонҳо / рақамҳо ба англисӣ\n• Фарқи a ва an чист?\n• Чӣ тавр худамро муаррифӣ кунам?',
    ru: 'Я Leo — снежный барс с Памира 🐆 Я помогаю учить английский.\nГовори со мной по-английски или спроси по-русски:\n• Как по-английски «яблоко»?\n• Что значит «apple»?\n• Цвета / животные / числа по-английски\n• Разница между a и an?\n• Как рассказать о себе?',
  },
];

// Questions to Leo himself, asked in Tajik / Russian: Leo answers and teaches the English.
const LEO_SELF: Record<string, { tg: string; ru: string }> = {
  'How are you?': { tg: 'Ман хубам, раҳмат! 😊 Ба англисӣ ин тавр мепурсанд: How are you? Ҷавоб: I am fine, thank you!', ru: 'У меня всё отлично, спасибо! 😊 По-английски спрашивают так: How are you? Ответ: I am fine, thank you!' },
  'What is your name?': { tg: 'Номи ман Leo! Ба англисӣ: What is your name? Ҷавоб: My name is Leo. Акнун шумо: My name is ...', ru: 'Меня зовут Leo! По-английски: What is your name? Ответ: My name is Leo. Теперь ты: My name is ...' },
  'How old are you?': { tg: 'Ман 7-солаам! Ба англисӣ: How old are you? Ҷавоб: I am 7 years old. Шумо чандсолаед? Ба англисӣ нависед!', ru: 'Мне 7 лет! По-английски: How old are you? Ответ: I am 7 years old. А тебе сколько? Напиши по-английски!' },
  'Where are you from?': { tg: 'Ман аз кӯҳҳои Помир, Тоҷикистон! Ба англисӣ: Where are you from? Ҷавоб: I am from Tajikistan.', ru: 'Я с Памира, из Таджикистана! По-английски: Where are you from? Ответ: I am from Tajikistan.' },
};

// ---------------------------------------------------------------- understanding

const FILLERS = /^(?:лео|leo|бгу|бигу|бго|скажи|подскажи|пожалуйста|илтимос|лутфан|а|ну|ба ман гу|хой|эй)\s+/;

const TG_EN = '(?:(?:ба|бо|да)\\s+)?(?:забони\\s+)?(?:англиси|англисӣ|англиски|английски)(?:и|ш|аш|я|ча|ро)?';
const TG_RU = '(?:(?:ба|бо|да)\\s+)?(?:забони\\s+)?(?:руси|русси|руски)(?:и|ш|аш)?';
const RU_EN = '(?:по\\s+английски|на\\s+английском(?:\\s+языке)?|на\\s+английский|по\\s+англ|на\\s+англ)';
const RU_TG = '(?:по\\s+таджикски|на\\s+таджикском(?:\\s+языке)?|на\\s+таджикский)';
const ASK_TG = '(?:чи|чист|чи\\s+мешавад|чи\\s+мешава|чи\\s+меша|чи\\s+хел|чихел|чи\\s+тавр|кадом|чи\\s+мегуянд|чи\\s+гуфта\\s+мешавад|мешавад|мешава|меша)';

const TO_EN_TG: RegExp[] = [
  new RegExp(`^(?:чи\\s+тавр|чи\\s+хел|чихел|чтавр|чи)\\s+(?:мегуянд|мегуем|гуям|гуфта\\s+мешавад|мешавад|мешава|меша|менависанд|навишта\\s+мешавад|нависам)\\s+(.+?)(?:\\s+ро)?(?:\\s+${TG_EN})?$`),
  new RegExp(`^${TG_EN}\\s+(.+?)\\s+${ASK_TG}(?:\\s.*)?$`),
  new RegExp(`^(.+?)(?:\\s+ро)?\\s+${TG_EN}(?:\\s.*)?$`),
  /^(?:тарчумаи|тарчума\s+кн|тарчума\s+кун|тарчума)\s+(.+)$/,
  /^(.+?)(?:\s+ро)?\s+тарчума(?:\s+(?:кн|кун|намо|кунед|бкн|бикун|кардан))?$/,
];
const TO_EN_RU: RegExp[] = [
  new RegExp(`^(?:а\\s+)?как\\s+(?:будет\\s+|сказать\\s+|говорят\\s+|пишется\\s+|переводится\\s+|перевести\\s+|называется\\s+)?(?:слово\\s+)?(.+?)\\s+${RU_EN}(?:\\s.*)?$`),
  new RegExp(`^(?:а\\s+)?как\\s+(?:будет\\s+)?${RU_EN}\\s+(?:будет\\s+)?(?:слово\\s+)?(.+)$`),
  new RegExp(`^(?:что\\s+такое\\s+)?(?:слово\\s+)?(.+?)\\s+${RU_EN}(?:\\s+(?:будет|это|как))?$`),
  /^(?:переведи|переведите|перевод|перевести)(?:\s+мне)?(?:\s+слово|\s+слова)?\s+(.+?)(?:\s+на\s+английский)?$/,
];
const TO_EN_ENGLISH: RegExp[] = [/^(?:how\s+(?:do\s+you|to|can\s+i|do\s+i)\s+say|what\s+is|what's)\s+(.+?)\s+in\s+english$/];

/**
 * An answer for a Tajik/Russian question, or for an English question about Tajik/Russian words.
 * Returns null when the message is ordinary English conversation.
 */
export function answerNative(text: string, studentName: string, greeting = false): LeoAnswer | null {
  const lang = detectNative(text);
  const lower = text.toLowerCase();
  originalText = text;

  // English questions about translation ("how do you say себ in English", "what does apple mean in Tajik").
  if (!lang) {
    const m = lower.match(/^what\s+(?:does|is)\s+([a-z' -]+?)\s+(?:mean\s+)?in\s+(tajik|russian)\??$/);
    if (m) return translateFromEnglish(m[1], m[2] === 'russian' ? 'ru' : 'tg');
    return null;
  }

  let n = norm(text);
  for (let i = 0; i < 3; i++) n = n.replace(FILLERS, '');

  // "Салом Leo, ..." / "Привет, ...": greet back and answer the rest.
  const greet = n.match(/^(?:салом алейкум|ассалому алейкум|ассалому алайкум|салом|салам|ассалом|привет|здравствуйте|здравствуй|хай)(?:\s+(?:лео|leo))?\s+(.+)$/);
  if (greet && !greeting && !/^(?:алейкум|алайкум)$/.test(greet[1])) {
    const rest = answerNative(originalOf(greet[1]) === greet[1] ? greet[1] : originalOf(greet[1]), studentName, true);
    if (rest) return { text: `${lang === 'tg' ? 'Салом' : 'Привет'}, ${studentName}! 👋\n${rest.text}`, say: rest.say };
  }

  // 1. "how do you say себ in English"
  for (const re of TO_EN_ENGLISH) {
    const m = norm(lower).match(re);
    if (m) return translateToEnglish(cleanTarget(m[1]), lang);
  }

  // 2. Word lists: "рангҳо ба англисӣ", "животные по-английски", "рӯзҳои ҳафта".
  const cat = findCategory(n);
  if (cat) return listAnswer(cat, lang);

  // 3. Grammar and study tips.
  const topic = TOPICS.find((tp) => tp.keys.some((k) => padded(n).includes(` ${norm(k)} `) || n.includes(norm(k))));
  if (topic) return { text: lang === 'tg' ? topic.tg.replace('Ali', studentName || 'Ali') : topic.ru.replace('Ali', studentName || 'Ali'), say: topic.say };

  // 4. An English word inside the question: "apple чӣ маъно дорад?", "что значит apple?"
  const latin = text.replace(/\bleo\b[,!]?/gi, ' ').match(/[A-Za-z][A-Za-z' -]*[A-Za-z]|[A-Za-z]/);
  if (latin) {
    if (new RegExp(TG_RU).test(n) || /по\s+русски|на\s+русском/.test(n)) return translateFromEnglish(latin[0], 'ru');
    return translateFromEnglish(latin[0], lang);
  }

  // 5. Tajik <-> Russian.
  const toRu = n.match(new RegExp(`^(.+?)(?:\\s+ро)?\\s+${TG_RU}(?:\\s.*)?$`));
  if (toRu && lang === 'tg') return translateBetween(cleanTarget(toRu[1]), 'tg', 'ru', 'tg');
  const toTg = n.match(new RegExp(`^(?:как\\s+(?:будет\\s+)?)?(?:слово\\s+)?(.+?)\\s+${RU_TG}(?:\\s.*)?$`));
  if (toTg && lang === 'ru') return translateBetween(cleanTarget(toTg[1]), 'ru', 'tg', 'ru');

  // 6. Translate into English.
  for (const re of lang === 'tg' ? [...TO_EN_TG, ...TO_EN_RU] : [...TO_EN_RU, ...TO_EN_TG]) {
    const m = n.match(re);
    if (m && cleanTarget(m[1])) return translateToEnglish(cleanTarget(m[1]), lang);
  }

  // 7. A question to Leo himself ("ту чӣ хел?", "как тебя зовут?") or a short word/sentence on its own.
  const phrase = lookupPhrase(n, lang);
  if (phrase && LEO_SELF[phrase]) return { text: LEO_SELF[phrase][lang], say: phrase };
  if (phrase) return phraseAnswer(text.trim(), phrase, lang);
  if (n.split(' ').length <= 3) {
    const entries = lookup(n, lang);
    if (entries.length) {
      if (entries[0].en === 'hello') {
        return lang === 'tg'
          ? { text: `Салом, ${studentName}! 👋 «Салом» ба англисӣ — Hello (хэллоу).\nБо ман англисӣ гап занед ё калимаеро бо тоҷикӣ пурсед, масалан: «гурба ба англисӣ чӣ мешавад?»`, say: `Hello, ${studentName}!` }
          : { text: `Привет, ${studentName}! 👋 «Привет» по-английски — Hello (хэллоу).\nГовори со мной по-английски или спроси слово по-русски, например: «как по-английски кошка?»`, say: `Hello, ${studentName}!` };
      }
      if (entries[0].en === 'thank you') {
        return lang === 'tg'
          ? { text: 'Марҳамат! 😊 «Раҳмат» ба англисӣ — Thank you (сэнк ю). Ҷавобаш: You are welcome!', say: 'Thank you! You are welcome!' }
          : { text: 'Пожалуйста! 😊 «Спасибо» по-английски — Thank you (сэнк ю). Ответ: You are welcome!', say: 'Thank you! You are welcome!' };
      }
      return wordAnswer(text.trim(), entries, lang);
    }
  }

  // 8. An everyday sentence ("ман гурба дорам", "я люблю маму"): say it in English.
  const sentence = sentenceToEnglish(n, lang);
  if (sentence) {
    return lang === 'tg'
      ? { text: `Ба англисӣ ин тавр мешавад:\n${sentence}\nБо ман такрор кунед ва боз нависед! 🙂`, say: sentence }
      : { text: `По-английски это будет так:\n${sentence}\nПовтори за мной и напиши ещё! 🙂`, say: sentence };
  }
  const attempt = translateToEnglish(n, lang);
  if (attempt.say) {
    const tip =
      lang === 'tg'
        ? 'Аъло! Акнун кӯшиш кунед, ки ҳамин фикрро бо англисӣ нависед — ман ёрӣ медиҳам 🙂'
        : 'Отлично! Теперь попробуй написать то же самое по-английски — я помогу 🙂';
    return { text: `${attempt.text}\n${tip}`, say: attempt.say };
  }

  // 9. Not understood: show what can be asked.
  const help = TOPICS[TOPICS.length - 1];
  return { text: lang === 'tg' ? `Бубахшед, инро нафаҳмидам 🙈\n${help.tg.split('\n').slice(1).join('\n')}` : `Прости, я не понял 🙈\n${help.ru.split('\n').slice(1).join('\n')}` };
}

// ---------------------------------------------------------------- everyday sentences

const UNCOUNTABLE = new Set(['water', 'milk', 'bread', 'money', 'tea', 'coffee', 'juice', 'meat', 'rice', 'soup', 'salt', 'sugar', 'butter', 'cheese', 'honey', 'ice cream', 'sweets', 'food', 'plov', 'football', 'basketball', 'volleyball', 'tennis', 'chess', 'sport', 'music', 'homework', 'English', 'snow', 'rain', 'parents', 'children', 'people', 'clothes', 'shoes', 'trousers', 'socks', 'family', 'weather']);
const NO_ARTICLE_CATS = new Set(['colours', 'adjectives', 'numbers', 'days', 'months', 'seasons', 'verbs', 'words', 'time']);

/** "гурба" -> "a cat", "модарам" -> "my mother", "маму и папу" -> "mother and father". Null if a word is unknown. */
function nounPhrase(raw: string, lang: Native, article: boolean, plural = false): string | null {
  const parts = raw.split(/\s+(?:ва|и|бо)\s+|,\s*/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  for (let part of parts) {
    let my = false;
    if (/^(?:мой|моя|мою|моего|мои|свою|своего|свой|свои)\s+/.test(part)) {
      my = true;
      part = part.replace(/^\S+\s+/, '');
    }
    part = part.replace(/^(?:як|ягон|один|одну)\s+/, '').replace(/(?:ро|ра)$/, '');
    let e = lookup(part, lang)[0] ?? lookup(part, lang === 'tg' ? 'ru' : 'tg')[0];
    if (!e && lang === 'tg' && /(?:ам|ям|амро)$/.test(part)) {
      e = lookup(part.replace(/(?:амро|ам|ям)$/, ''), 'tg')[0];
      if (e) my = true;
    }
    if (!e) return null;
    const word = e.en;
    if (my) out.push(`my ${word}`);
    else if (plural && !UNCOUNTABLE.has(word) && !NO_ARTICLE_CATS.has(e.cat) && PLURAL_CATS.has(e.cat)) out.push(pluralOf(word));
    else if (article && !UNCOUNTABLE.has(word) && !NO_ARTICLE_CATS.has(e.cat)) out.push(`${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`);
    else out.push(word);
  }
  return out.length ? out.join(' and ') : null;
}

const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const PLURAL_CATS = new Set(['animals', 'fruits', 'vegetables', 'food', 'school', 'home', 'transport', 'clothes', 'nature', 'places', 'sports']);
const IRREGULAR: Record<string, string> = { mouse: 'mice', sheep: 'sheep', fish: 'fish', child: 'children', man: 'men', woman: 'women', tooth: 'teeth', foot: 'feet', knife: 'knives' };
/** cat -> cats, cherry -> cherries, tomato -> tomatoes, mouse -> mice. */
function pluralOf(word: string): string {
  if (IRREGULAR[word]) return IRREGULAR[word];
  if (/(s|sh|ch|x|o)$/.test(word)) return `${word}es`;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

/** A simple English sentence for common Tajik/Russian sentences, or null. */
function sentenceToEnglish(n: string, lang: Native): string | null {
  let s = n;
  let time = '';
  const timeWord = s.match(/^(?:имруз|сегодня|дируз|вчера|пагох|завтра)\s+/);
  if (timeWord) {
    time = { имруз: 'today', сегодня: 'today', дируз: 'yesterday', вчера: 'yesterday', пагох: 'tomorrow', завтра: 'tomorrow' }[timeWord[0].trim()] ?? '';
    s = s.slice(timeWord[0].length);
  }
  s = s.replace(/^(?:ман|я)\s+(?:имруз|сегодня|дируз|вчера)\s+/, (m) => {
    const w = m.trim().split(' ')[1];
    time = { имруз: 'today', сегодня: 'today', дируз: 'yesterday', вчера: 'yesterday' }[w] ?? time;
    return m.split(' ')[0] + ' ';
  });
  const end = (core: string) => `${capFirst(core)}${time ? ` ${time}` : ''}.`;

  const rules: [RegExp, (m: RegExpMatchArray) => string | null][] = [
    // weather: "хунук аст", "сегодня холодно"
    [/^(?:хаво\s+)?(хунук|гарм|сард)(?:\s+аст)?$|^(холодно|жарко|тепло)$/, (m) => {
      const w = m[1] ?? m[2];
      const en = { хунук: 'cold', сард: 'cold', гарм: 'hot', холодно: 'cold', жарко: 'hot', тепло: 'warm' }[w];
      return en ? end(`it is ${en}`) : null;
    }],
    // I have: "ман гурба дорам", "у меня есть кошка"
    [/^(?:ман\s+)?(.+?)\s+дорам$|^у\s+меня\s+(?:есть\s+)?(.+)$/, (m) => {
      const np = nounPhrase(m[1] ?? m[2], lang, true);
      return np ? end(`I have ${np}`) : null;
    }],
    // I like / love: "ман футболро дӯст медорам", "ба ман себ маъқул", "я люблю маму", "мне нравится футбол"
    [/^(?:ман\s+)?(.+?)\s+(?:ро\s+)?дуст\s+(?:медорам|дорам)$/, (m) => {
      const np = nounPhrase(m[1], lang, false, true);
      return np ? end(`I love ${np}`) : null;
    }],
    [/^ба\s+ман\s+(.+?)\s+(?:маъкул|писанд)(?:\s+аст)?$|^мне\s+нравится\s+(.+)$|^мне\s+нравятся\s+(.+)$/, (m) => {
      const np = nounPhrase(m[1] ?? m[2] ?? m[3], lang, false, true);
      return np ? end(`I like ${np}`) : null;
    }],
    [/^я\s+(?:очень\s+)?(?:люблю|обожаю)\s+(.+)$/, (m) => {
      const np = nounPhrase(m[1], lang, false, true);
      return np ? end(`I love ${np}`) : null;
    }],
    // I want: "ман себ мехоҳам", "я хочу яблоко"
    [/^(?:ман\s+)?(.+?)\s+мехохам$|^я\s+хочу\s+(.+)$/, (m) => {
      const np = nounPhrase(m[1] ?? m[2], lang, true);
      return np ? end(`I want ${np}`) : null;
    }],
    // I went to: "ман ба мактаб рафтам", "я ходил в школу"
    [/^(?:ман\s+)?ба\s+(.+?)\s+(?:рафтам|рафтем)$|^я\s+(?:ходил|ходила|пошел|пошла|ездил|ездила|был|была)\s+(?:в|на)\s+(.+)$/, (m) => {
      const np = nounPhrase(m[1] ?? m[2], lang, false);
      if (!np) return null;
      const place = np === 'school' || np === 'home' ? np : `the ${np}`;
      return `${capFirst(`I went to ${place}`)}${time ? ` ${time}` : ''}.`;
    }],
    // I go to: "ман ба мактаб меравам", "я иду в школу"
    [/^(?:ман\s+)?ба\s+(.+?)\s+меравам$|^я\s+(?:иду|хожу|еду)\s+(?:в|на)\s+(.+)$/, (m) => {
      const np = nounPhrase(m[1] ?? m[2], lang, false);
      if (!np) return null;
      return end(`I go to ${np === 'school' || np === 'home' ? np : `the ${np}`}`);
    }],
    // I eat / drink / read / play: "ман себ мехӯрам", "я играю в футбол"
    [/^(?:ман\s+)?(.+?)\s+(мехурам|менушам|мехонам|бози\s+мекунам)$/, (m) => {
      const verb = { мехурам: 'eat', менушам: 'drink', мехонам: 'read', 'бози мекунам': 'play' }[m[2]];
      const np = nounPhrase(m[1], lang, false, verb === 'eat' || verb === 'read');
      return verb && np ? end(`I ${verb} ${np}`) : null;
    }],
    [/^я\s+(ем|пью|читаю|играю\s+в|играю)\s+(.+)$/, (m) => {
      const verb = { ем: 'eat', пью: 'drink', читаю: 'read', 'играю в': 'play', играю: 'play' }[m[1]];
      const np = nounPhrase(m[2], lang, false, verb === 'eat' || verb === 'read');
      return verb && np ? end(`I ${verb} ${np}`) : null;
    }],
    // I am: "ман хурсандам", "ман хонанда ҳастам", "я устал"
    [/^ман\s+(.+?)(?:\s+хастам|ам)$/, (m) => {
      const np = nounPhrase(m[1], lang, true);
      return np ? end(`I am ${np}`) : null;
    }],
    [/^я\s+(.+)$/, (m) => {
      const np = nounPhrase(m[1], lang, true);
      return np ? end(`I am ${np}`) : null;
    }],
  ];
  for (const [re, make] of rules) {
    const m = s.match(re);
    if (!m) continue;
    const result = make(m);
    if (result) return result;
  }
  return null;
}

function findCategory(n: string): Category | undefined {
  const p = padded(n);
  return CATEGORIES.find((c) => [...c.tgNames, ...c.ruNames].some((name) => p.includes(` ${norm(name)} `)));
}

/** Removes helper words around the thing to translate ("калимаи себро" -> "себ"). */
function cleanTarget(raw: string): string {
  let s = norm(raw)
    .replace(/^(?:калимаи|калима|чумлаи|чумла|сухани|гапи|слово|фразу|фраза|предложение|ин|это)\s+/, '')
    .replace(/\s+(?:ро|а|чи|чист|будет|это|слово|калима)$/, '')
    .trim();
  // "себро" -> "себ" is handled by the dictionary; keep the original form for display.
  if (s.endsWith('ро') && s.length > 4 && !lookup(s, 'tg').length) s = s.slice(0, -2);
  return s;
}

