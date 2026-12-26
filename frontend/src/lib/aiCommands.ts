/** What the assistant can make from a lecture. */
export type AiCommand = 'voice' | 'lesson' | 'practice';

// Every word is also known in Latin letters and with common slips, as people really type: "yrok kn", "урок дабав к".
const VOICE = /овоз|озвуч|звук|аудио|voice|audio|narrat|(?<!\p{L})(?:ovoz|avoz|zvuk|ozvuch)/u;
const LESSON = /(?<!\p{L})(?:урок|дарс|lesson|[uy]rok|dars)/u;
const PRACTICE = /(?<!\p{L})(?:пра[кт]+и|маш[қк]|pra[ck]ti|mash[qk])/u;
/** "Барои ин дарс …", "к уроку …": the lesson is only what the order is for, not what must be made. "дабав к урок" is not that: "к" is "кун" there. */
const FOR_LESSON =
  /(?<!\p{L})(?:(?:барои|ба|аз|ай|для|из|for|from|baroi|ba|az|ay|dlya|iz)\s+(?:(?:ин|он|ами|ҳамин|хамин|этот|этого|this|the|in|ami|hamin)\s+)?(?:урок|дарс|lesson|[uy]rok|dars)\p{L}*|к\s+(?:этому\s+)?уроку)/gu;
/** "соз", "бкн", "дабав", "сделай", "make", "лозим"… A word that only contains them ("книга") does not count. */
const MAKE =
  /(?<!\p{L})(?:(?:би|б)?(?:соз|кун|навис)\p{L}*|(?:би|б)?кн[аи]?(?!\p{L})|(?:bi|b)?(?:soz|kun|navis)\p{L}*|(?:bi|b)?kn[ai]?(?!\p{L})|(?:[сз]дела|созда|сген[еи]р|ген[еи]р|напиш|д[ао]б[ао]в|илова|запиш|озвуч|бте|биде[ҳх]|sdela|sozda|d[ao]b[ao]v|ilova)\p{L}*|(?:make|create|generate|write|add|record)(?!\p{L})|(?:лозим|даркор|нужн|надо)\p{L}*)/u;
/** "Урок по теме лексия 1", "C# урок по теме …": what is wanted stands first, without a verb. */
const STARTS_WITH_WISH = /^\s*(?:\S+\s+)?(?:(?:\d+|як|один|одна)\s+)?(?:урок|дарс|практик|[uy]rok|dars|pra[ck]ti)\p{L}*\s.*(?:по\s+тем|аз\s+р[ӯу]и|ай\s+р[ӯу]и|po\s+tem)/u;
/** Questions, requests to explain and "нест кун" are not orders to make something. */
const NOT_AN_ORDER =
  /\?\s*$|(?<!\p{L})(?:ч[ӣи]\s+(?:хел|тавр)\p{L}*|чх[еа]л\p{L}*|чаро|как|почему|зачем|how|why|chi\s+(?:xel|khel|hel|tavr)|charo|kak|pochemu|нест|хом[ӯу]ш|nest|удал\p{L}*|убер\p{L}*|udal\p{L}*|выключ\p{L}*|delete|remove|off|фа[ҳх]мон\p{L}*|объясн\p{L}*|расскаж\p{L}*|explain|масли[ҳх]ат\p{L}*|совет\p{L}*|advice|tips?)(?!\p{L})/u;
/** "3 машқ": how many tasks a lesson gets, not an order for the AI practice. */
const TASK_NUMBER = /\d+\s*(?:маш[қк]|mash[qk])\p{L}*/gu;
const EVERY_LECTURE = /(?<!\p{L})(?:[ҳх]ама|[ҳх]ар\s|все[хм]?(?!\p{L})|кажд|all(?!\p{L})|every|each|hama|har\s)/u;

const prepare = (message: string): string => message.normalize('NFC').toLowerCase();

function namedCommands(text: string): AiCommand[] {
  const wanted = text.replace(FOR_LESSON, ' ').replace(TASK_NUMBER, ' ');
  const found: [AiCommand, RegExp][] = [
    ['lesson', LESSON],
    ['voice', VOICE],
    ['practice', PRACTICE],
  ];
  return found.filter(([, words]) => words.test(wanted)).map(([command]) => command);
}

/** What a message orders ("урок ва практика дабав к" names two); null for an ordinary question. */
export function parseOrder(message: string): AiCommand[] | null {
  const text = prepare(message);
  if (NOT_AN_ORDER.test(text) || !(MAKE.test(text) || STARTS_WITH_WISH.test(text))) return null;
  const commands = namedCommands(text);
  return commands.length > 0 ? commands : null;
}

/**
 * What to make from attached files. A message that names nothing ("ҳамаашро соз") means a lesson and the AI practice,
 * one that names only lectures means nothing more. The admin sees and can change the choice before anything starts.
 */
export function parseFilesOrder(message: string): AiCommand[] {
  const text = prepare(message);
  const commands = namedCommands(text);
  if (commands.length > 0) return commands;
  return /лекци|лексия|lectur|leksi/u.test(text) ? [] : ['lesson', 'practice'];
}

/** "Урок по теме лексия 2", "лексияи 1.4": the number of the one lecture an order is about. "Лексия, 1 урок" names none. */
export function lectureNumber(message: string): string | null {
  const named = /(?:лекци|лекси|lectur|leks|leksi)\p{L}*\s*[№#]?\s*(\d+(?:\.\d+)*)(?![\d.]*\d)(?!\s*(?:та\s+)?(?:урок|дарс|практ|машқ|машк|[uy]rok|dars|pra[ck]t|овоз|ovoz))/u;
  const text = prepare(message);
  // "Лексияи 1" can only be a number of a lecture, whatever follows.
  return (text.match(/(?:лексияи|leksiyai)\s*(\d+(?:\.\d+)*)/u) ?? text.match(named))?.[1] ?? null;
}

/** "Барои ҳамаи лексияҳо", "к каждой лекции": the whole course, even when one lecture is chosen. */
export const wantsEveryLecture = (message: string): boolean => EVERY_LECTURE.test(prepare(message));
