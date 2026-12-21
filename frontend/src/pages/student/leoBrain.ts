// Leo's "brain": a free, offline English conversation partner for kids.
// No AI service is called. Leo reads key words in the student's message, gently fixes common
// mistakes, reacts to what was said (often repeating the student's own words), and asks a
// follow-up question so the conversation keeps going.

import { answerNative, type LeoAnswer } from './leoNative';

export type { LeoAnswer };

export interface LeoTurn {
  role: 'user' | 'assistant';
  content: string;
}

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const clean = (s: string) => s.replace(/[.!?,;:]+$/g, '').trim();

// ---------------------------------------------------------------- gentle corrections

interface Fix {
  pattern: RegExp;
  fix: (m: RegExpMatchArray) => string;
}

// Each fix returns the corrected phrase. Only the first one or two found are mentioned.
const FIXES: Fix[] = [
  { pattern: /\bi\s+(am|is)\s+agree\b/i, fix: () => 'I agree' },
  { pattern: /\bi\s+has\b/i, fix: () => 'I have' },
  { pattern: /\bi\s+is\b/i, fix: () => 'I am' },
  { pattern: /\bi\s+are\b/i, fix: () => 'I am' },
  { pattern: /\b(he|she|it)\s+are\b/i, fix: (m) => `${m[1]} is` },
  { pattern: /\b(he|she|it)\s+have\b/i, fix: (m) => `${m[1]} has` },
  { pattern: /\b(he|she|it)\s+don'?t\b/i, fix: (m) => `${m[1]} doesn't` },
  { pattern: /\b(we|they|you)\s+is\b/i, fix: (m) => `${m[1]} are` },
  { pattern: /\b(he|she|it)\s+(like|go|play|want|love|live|eat|watch|read|make|do|say|get)\b/i, fix: (m) => `${m[1]} ${thirdPerson(m[2])}` },
  { pattern: /\bi\s+am\s+(like|love|go|play|want|live|have|eat|watch|read)\b/i, fix: (m) => `I ${m[1]}` },
  { pattern: /\bmy\s+name\s+(?!is\b)([a-z]+)\b/i, fix: (m) => `my name is ${m[1]}` },
  { pattern: /\byesterday\s+i\s+(go|eat|play|see|do|have|watch|read|make|come)\b/i, fix: (m) => `yesterday I ${pastTense(m[1])}` },
  { pattern: /\bi\s+(go|eat|play|see|do|have|watch|read|make|come)\s+yesterday\b/i, fix: (m) => `I ${pastTense(m[1])} yesterday` },
  { pattern: /\bi\s+(\d{1,2})\s+years?\b(?!\s+old)/i, fix: (m) => `I am ${m[1]} years old` },
  { pattern: /\bi\s+(\d{1,2})\s+years?\s+old\b/i, fix: (m) => `I am ${m[1]} years old` },
  { pattern: /\ba\s+([aeiou]\w+)/i, fix: (m) => `an ${m[1]}` },
  { pattern: /\bmore\s+(better|bigger|smaller|faster)\b/i, fix: (m) => m[1] },
];

const A_AN_EXCEPTIONS = /^(uni|use|usu|euro|one|once)/i;

function thirdPerson(verb: string): string {
  const v = verb.toLowerCase();
  if (v === 'go') return 'goes';
  if (v === 'do') return 'does';
  if (v === 'have') return 'has';
  if (v === 'watch') return 'watches';
  return `${v}s`;
}

function pastTense(verb: string): string {
  const map: Record<string, string> = {
    go: 'went', eat: 'ate', see: 'saw', do: 'did', have: 'had', read: 'read', make: 'made', come: 'came', play: 'played', watch: 'watched',
  };
  return map[verb.toLowerCase()] ?? `${verb}ed`;
}

function findCorrection(text: string, toldCapitalI: boolean): string | null {
  const found: string[] = [];
  for (const { pattern, fix } of FIXES) {
    const m = text.match(pattern);
    if (!m) continue;
    if (pattern.source.startsWith('\\ba\\s+') && A_AN_EXCEPTIONS.test(m[1])) continue;
    const corrected = fix(m);
    if (corrected.toLowerCase() === m[0].toLowerCase()) continue;
    found.push(`"${corrected}"`);
    if (found.length === 2) break;
  }
  // A lone lowercase "i" is the most common one.
  if (!toldCapitalI && found.length < 2 && !found.some((f) => f.startsWith('"I ')) && /(^|\s)i(\s|'|$)/.test(text)) found.push('"I" (always a capital letter)');
  if (found.length === 0) return null;
  const lead = pick(['Small tip:', 'Good try! We say', 'Nice! Just one thing: we say', 'Almost perfect! We say']);
  return lead === 'Small tip:' ? `Small tip: we say ${found.join(' and ')}.` : `${lead} ${found.join(' and ')}.`;
}

// ---------------------------------------------------------------- understanding

interface Ctx {
  text: string; // original
  low: string; // lowercase, single-spaced
  name: string;
  asked: Set<string>; // topics Leo already asked about
  lastLeo: string; // Leo's previous message
}

interface Rule {
  topic?: string;
  test: (c: Ctx) => RegExpMatchArray | boolean | null;
  reply: (c: Ctx, m: RegExpMatchArray | null) => string;
  /** When true Leo does not add a new follow-up question (the reply already has one). */
  hasQuestion?: boolean;
}

const rx = (re: RegExp) => (c: Ctx) => c.low.match(re);

// Leo's questions about everything in the world. Each has a topic and sometimes a fun fact
// that Leo tells first. Leo asks them in random order and never repeats one in a conversation.
interface WorldQuestion {
  topic: string;
  q: string;
  fact?: string;
}

const WORLD: WorldQuestion[] = [
  // space
  { topic: 'space', q: 'If you could fly to space, which planet would you visit?', fact: 'Did you know? A day on Venus is longer than a year on Venus!' },
  { topic: 'space', q: 'Do you think there is life on other planets?', fact: 'There are more stars in the sky than grains of sand on all the beaches of the Earth!' },
  { topic: 'space', q: 'Would you like to be an astronaut? Why or why not?', fact: 'Astronauts on the space station see about 16 sunrises every day!' },
  { topic: 'space', q: 'Do you like to look at the moon and the stars at night?' },
  // sea & nature
  { topic: 'sea', q: 'Have you ever seen the sea? What is it like?', fact: 'The ocean covers more than 70 percent of our planet!' },
  { topic: 'sea', q: 'Which sea animal do you like most: a dolphin, a shark or a whale?', fact: 'A blue whale is the biggest animal that ever lived. Its heart is as big as a small car!' },
  { topic: 'nature', q: 'Do you like mountains, forests or deserts more?', fact: 'Tajikistan is more than 90 percent mountains. That is why I love it!' },
  { topic: 'nature', q: 'What is the most beautiful place in nature you have seen?' },
  { topic: 'nature', q: 'Do you like to grow flowers or trees?', fact: 'Some trees can live for more than 4,000 years!' },
  // animals
  { topic: 'animal', q: 'Do you have a pet? If not, what pet would you like?' },
  { topic: 'animal', q: 'If you could be any animal for one day, what would you be?', fact: 'Snow leopards can jump six times the length of their body!' },
  { topic: 'animal', q: 'Which animal is the funniest, in your opinion?', fact: 'Octopuses have three hearts and blue blood!' },
  { topic: 'dinosaur', q: 'Do you like dinosaurs? Which one is your favourite?', fact: 'Some dinosaurs were as small as a chicken!' },
  // countries & travel
  { topic: 'travel', q: 'Which country would you like to visit one day?', fact: 'There are about 195 countries in the world!' },
  { topic: 'travel', q: 'Do you like travelling by plane, by train or by car?' },
  { topic: 'travel', q: 'Have you ever been to another city? Which one?' },
  { topic: 'country', q: 'What is special about Tajikistan, in your opinion?', fact: 'The Pamir mountains are called "the Roof of the World"!' },
  { topic: 'language', q: 'How many languages can you speak?', fact: 'People in the world speak more than 7,000 languages!' },
  // science & technology
  { topic: 'science', q: 'If you could invent something new, what would it be?', fact: 'The first computer was as big as a room!' },
  { topic: 'science', q: 'Would you like to have a robot at home? What would it do?' },
  { topic: 'science', q: 'Do you like science experiments?', fact: 'Water is the only thing on Earth that is found naturally as a solid, a liquid and a gas!' },
  { topic: 'tech', q: 'What do you like to do on a phone or a computer?' },
  { topic: 'tech', q: 'Do you play video games? Which one is your favourite?' },
  // body & health
  { topic: 'body', q: 'How many hours do you sleep every night?', fact: 'Your brain is more active at night than during the day!' },
  { topic: 'body', q: 'What do you do to stay healthy?', fact: 'Laughing is good for your heart!' },
  // food
  { topic: 'food', q: 'What is your favourite food?', fact: 'Honey never goes bad. People found 3,000-year-old honey, and it was still good!' },
  { topic: 'food', q: 'Can you cook something? What can you make?' },
  { topic: 'food', q: 'Do you like sweet food or salty food more?' },
  // school & learning
  { topic: 'school', q: 'What is your favourite subject at school?' },
  { topic: 'school', q: 'If you were a teacher, what would you teach?' },
  { topic: 'learning', q: 'Why do you want to learn English?' },
  { topic: 'book', q: 'Do you like reading books? What was the last book you read?', fact: 'The most translated book in the world is translated into more than 3,000 languages!' },
  // people & feelings
  { topic: 'family', q: 'Do you have brothers or sisters?' },
  { topic: 'family', q: 'Who is the funniest person in your family?' },
  { topic: 'friends', q: 'What do you like to do with your friends?' },
  { topic: 'friends', q: 'What makes a good friend, in your opinion?' },
  { topic: 'feelings', q: 'What makes you really happy?' },
  { topic: 'feelings', q: 'What was the best day of your life?' },
  // free time
  { topic: 'hobby', q: 'What do you like to do after school?' },
  { topic: 'sport', q: 'Do you like sports? Which sport do you play or watch?', fact: 'Football is the most popular sport in the world. About 4 billion people watch it!' },
  { topic: 'music', q: 'What kind of music do you like?', fact: 'Music can help plants grow faster!' },
  { topic: 'art', q: 'Do you like drawing? What do you like to draw?' },
  { topic: 'movie', q: 'What is your favourite cartoon or film?' },
  { topic: 'weekend', q: 'What do you like to do at the weekend?' },
  // time & seasons
  { topic: 'season', q: 'Which season do you like most: winter, spring, summer or autumn?', fact: 'Every snowflake has six sides, and no two snowflakes are the same!' },
  { topic: 'weather', q: 'What is the weather like today where you are?' },
  { topic: 'holiday', q: 'What is your favourite holiday? Navruz, New Year or your birthday?', fact: 'Navruz is more than 3,000 years old!' },
  { topic: 'day', q: 'What did you do today?' },
  // dreams & imagination
  { topic: 'dream', q: 'What do you want to be when you grow up?' },
  { topic: 'imagine', q: 'If you had a magic wand, what would you do first?' },
  { topic: 'imagine', q: 'If you could have one superpower, what would it be?' },
  { topic: 'imagine', q: 'If you could talk to animals, what would you ask them?' },
  { topic: 'imagine', q: 'If you had a million somoni, what would you buy?' },
  { topic: 'colour', q: 'What is your favourite colour, and why?', fact: 'Bees can see colours that people cannot see!' },
];

const RULES: Rule[] = [
  // Help / don't understand
  {
    test: rx(/\b(i\s+)?(don'?t|do not|dont)\s+(understand|know)\b|\bhelp\b|\bwhat\??$/),
    reply: () => pick([
      "No problem! Let's go slowly. Answer with short words. For example: \"I like pizza.\" What food do you like?",
      "That's okay! Learning is fun. Try this: \"My name is ...\". What is your name?",
    ]),
    hasQuestion: true,
  },
  // How are you
  {
    test: rx(/how\s+are\s+(you|u)|how\s+r\s+u|how('?s| is) it going/),
    reply: () => pick(["I'm great, thank you! I just ate some snow. Yum! How are you today?", "I'm super happy, thanks for asking! And how are you?"]),
    hasQuestion: true,
  },
  // Greetings
  {
    test: rx(/^(hi|hello|hey|good (morning|afternoon|evening)|salom|hiya)\b/),
    reply: (c) => pick([`Hello, ${c.name}! I'm so happy to see you!`, `Hi ${c.name}! Nice to see you again!`, `Hey ${c.name}! Welcome back!`]),
  },
  // Student feeling
  {
    test: rx(/\bi('?m| am)\s+(fine|good|great|ok|okay|happy|well|excellent|super|cool)\b|^(fine|good|great)\b/),
    reply: () => pick(["That's wonderful! I'm happy too.", 'Great to hear that!', 'Yay! A happy day is the best day.']),
  },
  {
    test: rx(/\bi('?m| am)\s+(sad|tired|bad|sick|ill|bored|angry|not (good|fine|ok))\b/),
    reply: (_c, m) => `Oh no, I'm sorry you feel ${m?.[2] ?? 'that way'}. A big snow leopard hug for you! What can make you smile today?`,
    hasQuestion: true,
  },
  // Name
  {
    test: rx(/(?:my name is|my name's|i am called|call me)\s+([a-z\u0400-\u04FF]+)/),
    reply: (_c, m) => `${cap(m?.[1] ?? 'friend')}! What a beautiful name! My name is Leo. I am a snow leopard from the mountains.`,
  },
  {
    test: rx(/what('?s| is)\s+your\s+name|who\s+are\s+you/),
    reply: () => "I'm Leo, a friendly snow leopard! I live in the Pamir mountains and I love English. What is your name?",
    hasQuestion: true,
  },
  // Age
  {
    test: rx(/\bi('?m| am)?\s*(\d{1,2})\s*(years?|yrs?)?\s*(old)?\b/),
    reply: (_c, m) => {
      const n = Number(m?.[2]);
      if (!n || n > 99) return 'Cool!';
      return `${n} years old? That's a great age! I am 7 years old in snow leopard years.`;
    },
  },
  {
    test: rx(/how\s+old\s+are\s+you/),
    reply: () => "I'm 7 years old! Snow leopards can live in the mountains for a long time. How old are you?",
    hasQuestion: true,
  },
  // Likes
  {
    test: rx(/\bi\s+(?:really\s+)?(like|love|enjoy)\s+(.+)/),
    reply: (_c, m) => {
      const thing = clean(m?.[2] ?? '').replace(/\b(very much|so much|a lot)\b/g, '').trim();
      if (!thing) return 'Me too!';
      return pick([
        `You ${m?.[1]} ${thing}? That's awesome! I ${m?.[1]} ${thing} too! What do you like about it?`,
        `Wow, ${thing}! Great choice. Why do you like it?`,
        `${cap(thing)} is so cool! What else do you ${m?.[1]}?`,
      ]);
    },
    hasQuestion: true,
  },
  {
    test: rx(/\bi\s+(don'?t|do not)\s+(like|love)\s+(.+)/),
    reply: (_c, m) => `Okay, you don't like ${clean(m?.[3] ?? 'it')}. That's fine! Everyone is different. What do you like?`,
    hasQuestion: true,
  },
  // Favourite X is Y
  {
    test: rx(/my\s+fav(?:ou?rite)?\s+(\w+)\s+is\s+(.+)/),
    reply: (_c, m) => {
      const kind = m?.[1] ?? '';
      const theirs = clean(m?.[2] ?? '');
      const mine = favouriteOf(kind);
      if (mine.toLowerCase().startsWith(theirs.toLowerCase())) return `${cap(theirs)}? Me too! We are the same!`;
      return `Your favourite ${kind} is ${theirs}? Nice! My favourite ${kind} is ${mine}.`;
    },
  },
  // Questions to Leo about his favourites
  {
    test: rx(/what('?s| is)\s+your\s+fav(?:ou?rite)?\s+(\w+)|do\s+you\s+like\s+(\w+)/),
    reply: (_c, m) => {
      if (m?.[2]) return `My favourite ${m[2]} is ${favouriteOf(m[2])}! What is your favourite ${m[2]}?`;
      return `Yes, I like ${m?.[3]}! It's fun. Do you like it too?`;
    },
    hasQuestion: true,
  },
  // Where do you live
  {
    test: rx(/where\s+(do\s+you|are\s+you\s+from)/),
    reply: () => 'I live high in the Pamir mountains in Tajikistan. It is cold and snowy there! Where do you live?',
    hasQuestion: true,
  },
  {
    test: rx(/\bi\s+(?:live|am from|'m from)\s+(?:in\s+)?([a-z\s]+)/),
    reply: (_c, m) => `${cap(clean(m?.[1] ?? 'there'))}? That sounds like a lovely place!`,
  },
  // Any other question to Leo
  {
    test: (c) => /\?\s*$/.test(c.text) || /^(what|why|how|where|when|who|which|do you|does|can you|are you|is it|did you)\b/.test(c.low),
    reply: () => pick([
      'Good question! I am not sure, but I think it is very interesting. What do you think?',
      'Hmm, good question! I need to think about it. What about you?',
      'Wow, you ask great questions! You are very curious. What do you think?',
    ]),
    hasQuestion: true,
  },
  // Topics by key words
  {
    topic: 'animal',
    test: rx(/\b(cat|dog|pet|bird|horse|rabbit|fish|lion|tiger|leopard|animal|parrot|cow|sheep)s?\b/),
    reply: (_c, m) => pick([`A ${m?.[1]}! I love animals. Snow leopards are animals too, of course!`, `Oh, ${m?.[1]}s are so cute!`]),
  },
  {
    topic: 'food',
    test: rx(/\b(pizza|plov|osh|bread|apple|banana|ice cream|cake|chocolate|soup|rice|meat|fruit|tea|milk|juice|eat|ate|breakfast|lunch|dinner|food|hungry)\b/),
    reply: () => pick(['Yummy! Now I am hungry too.', 'That sounds delicious!', 'Mmm, food makes me happy!']),
  },
  {
    topic: 'school',
    test: rx(/\b(school|teacher|lesson|class|homework|math|maths|english|subject|study|studied|test)\b/),
    reply: () => pick(['School is important! You are a great student.', 'Wow, you study hard! I am proud of you.']),
  },
  {
    topic: 'family',
    test: rx(/\b(mom|mum|mother|dad|father|brother|sister|grandma|grandpa|family|parents)s?\b/),
    reply: (_c, m) => `Your ${m?.[1]}? Family is the best! I live with my mom in the mountains.`,
  },
  {
    topic: 'hobby',
    test: rx(/\b(football|soccer|basketball|volleyball|swim|swimming|run|running|play|played|game|games|draw|drawing|dance|sport|sports|chess)\b/),
    reply: (_c, m) => pick([`${cap(m?.[1] ?? 'That')} is so much fun!`, `Cool! I like to ${m?.[1] === 'play' || m?.[1] === 'played' ? 'play in the snow' : 'run and jump'} too.`]),
  },
  {
    topic: 'colour',
    test: rx(/\b(red|blue|green|yellow|black|white|pink|purple|orange|brown|grey|gray)\b/),
    reply: (_c, m) => `${cap(m?.[1] ?? 'That')} is a beautiful colour! My fur is white and grey with black spots.`,
  },
  {
    topic: 'weather',
    test: rx(/\b(sunny|rain|raining|rainy|snow|snowing|cold|hot|warm|windy|cloudy|weather)\b/),
    reply: (_c, m) => (m?.[1].startsWith('snow') || m?.[1] === 'cold' ? 'Snow and cold? That is my favourite weather!' : 'I see! In my mountains it is snowy and cold.'),
  },
  {
    topic: 'music',
    test: rx(/\b(music|song|songs|sing|singing|guitar|piano)\b/),
    reply: () => 'Music is wonderful! Sometimes I sing to the moon.',
  },
  {
    topic: 'dream',
    test: rx(/\bi\s+want\s+to\s+be\s+(?:an?\s+)?(\w+)|\b(doctor|teacher|pilot|driver|programmer|footballer|engineer|artist)\b/),
    reply: (_c, m) => `A ${m?.[1] ?? m?.[2]}? That's a great dream! I believe in you.`,
  },
  {
    topic: 'space',
    test: rx(/\b(space|planet|planets|mars|moon|sun|star|stars|jupiter|saturn|venus|astronaut|rocket|alien|aliens|galaxy)\b/),
    reply: (_c, m) => pick([`${cap(m?.[1] ?? 'Space')}? Wow, space is so exciting!`, `I love ${cap(m?.[1] ?? 'space')}! Sometimes I look at the sky from my mountain all night.`]),
  },
  {
    topic: 'sea',
    test: rx(/\b(sea|ocean|beach|dolphin|dolphins|shark|sharks|whale|whales|fish|swim)\b/),
    reply: (_c, m) => pick([`A ${m?.[1]}! Amazing. I have never seen the sea, I live in the mountains!`, `Oh, I love the ${m?.[1]}! Tell me more!`]),
  },
  {
    topic: 'travel',
    test: rx(/\b(america|usa|england|london|france|paris|japan|china|turkey|russia|moscow|germany|italy|dubai|korea|india|egypt|spain|canada|australia|dushanbe|khujand|samarkand|bukhara|plane|train|travel|trip)\b/),
    reply: (_c, m) => pick([`${cap(m?.[1] ?? 'That')}? What a great choice! I want to go there too.`, `Wow, ${cap(m?.[1] ?? 'that')}! It is a very interesting place.`]),
  },
  {
    topic: 'science',
    test: rx(/\b(robot|robots|computer|science|invent|invention|experiment|machine|car|cars)\b/),
    reply: (_c, m) => pick([`A ${m?.[1]}? You are so clever! Maybe you will be a great scientist one day.`, `${cap(m?.[1] ?? 'That')} is really cool! I love smart ideas.`]),
  },
  {
    topic: 'tech',
    test: rx(/\b(minecraft|roblox|fortnite|pubg|fifa|video games?|phone|tablet|youtube|tiktok)\b/),
    reply: (_c, m) => `${cap(m?.[1] ?? 'That')}? Fun! But don't forget to play outside too!`,
  },
  {
    topic: 'book',
    test: rx(/\b(book|books|read|reading|story|stories|harry potter)\b/),
    reply: () => pick(['Reading is a superpower! Great job.', 'I love stories! Books take us to new worlds.']),
  },
  {
    topic: 'movie',
    test: rx(/\b(cartoon|cartoons|film|films|movie|movies|tom and jerry|frozen|cars|spider-?man|batman)\b/),
    reply: (_c, m) => `Oh, ${m?.[1]}! I like it too. Who is your favourite character?`,
    hasQuestion: true,
  },
  {
    topic: 'season',
    test: rx(/\b(winter|spring|summer|autumn|fall)\b/),
    reply: (_c, m) => (m?.[1] === 'winter' ? 'Winter! Me too! Snow is the best!' : `${cap(m?.[1] ?? 'That')} is lovely! But I like winter most because of the snow.`),
  },
  {
    topic: 'holiday',
    test: rx(/\b(navruz|nowruz|new year|birthday|holiday|holidays|eid|idi)\b/),
    reply: (_c, m) => `${cap(m?.[1] ?? 'Holidays')}! Holidays are so happy. What do you do on that day?`,
    hasQuestion: true,
  },
  {
    topic: 'imagine',
    test: rx(/\b(fly|flying|invisible|magic|superpower|super power|teleport|rich|million|money)\b/),
    reply: () => pick(['What a cool idea! I would fly over the mountains.', 'Ha-ha, that is a great idea! You have a big imagination.']),
  },
  {
    topic: 'day',
    test: rx(/\b(today|yesterday|morning|went|go to|visited|watched|did)\b/),
    reply: () => pick(['That sounds like a busy day!', 'Nice! Thank you for telling me.', 'Wow, what a day!']),
  },
  // Yes / no
  {
    test: rx(/^(yes|yeah|yep|sure|of course|ok|okay)\b/),
    reply: () => pick(['Great!', 'Cool!', 'Awesome!']),
  },
  {
    test: rx(/^(no|nope|not really)\b/),
    reply: () => pick(['Okay, no problem!', "That's fine!"]),
  },
  // Thanks / bye
  {
    test: rx(/\b(thank you|thanks|thx)\b/),
    reply: () => "You're welcome! You are doing really well.",
  },
  {
    test: rx(/\b(bye|goodbye|see you|good night)\b/),
    reply: (c) => `Goodbye, ${c.name}! You did a great job today. See you next time!`,
    hasQuestion: true,
  },
];

function favouriteOf(kind: string): string {
  const k = kind.toLowerCase();
  if (k.startsWith('col')) return 'white, like snow';
  if (k === 'food') return 'plov';
  if (k === 'animal') return 'the snow leopard, of course';
  if (k === 'sport' || k === 'game') return 'hide and seek in the snow';
  if (k === 'subject') return 'English';
  if (k === 'season') return 'winter';
  if (k === 'fruit') return 'apples';
  return 'snow, ha-ha';
}

// ---------------------------------------------------------------- reply

/** A new question (sometimes with a fun fact) that Leo has not asked yet, not about the current topic. */
function nextQuestion(asked: Set<string>, exclude?: string): string {
  let pool = WORLD.filter((w) => !asked.has(w.q) && w.topic !== exclude);
  if (pool.length === 0) pool = WORLD.filter((w) => w.topic !== exclude);
  const w = pick(pool);
  return w.fact && Math.random() < 0.5 ? `${w.fact} ${w.q}` : w.q;
}

/** The questions Leo already asked in this conversation. */
function askedQuestions(history: LeoTurn[]): Set<string> {
  const asked = new Set<string>();
  for (const turn of history) {
    if (turn.role !== 'assistant') continue;
    for (const w of WORLD) if (turn.content.includes(w.q)) asked.add(w.q);
  }
  return asked;
}

/** The topic of Leo's last question, so his reaction can fit the answer. */
function lastQuestionTopic(lastLeo: string): string | undefined {
  return WORLD.find((w) => lastLeo.includes(w.q))?.topic;
}

const GENERIC_REACTIONS = ['Interesting! Thank you for telling me.', 'Wow, I like your answer!', 'Great answer!', 'Cool! I learned something new about you.'];
const TOPIC_REACTIONS: Record<string, string[]> = {
  imagine: ['What a fantastic idea!', 'Ha-ha, I love your imagination!'],
  feelings: ['That is so nice! It makes me happy too.', 'Aww, that is lovely!'],
  friends: ['Friends are the best!', 'You are a good friend, I am sure!'],
  dream: ['That is a great dream! I believe in you.'],
  learning: ['Great reason! You will speak English very well.'],
  body: ['Very good! A healthy body is a happy body.'],
  country: ['Yes! Tajikistan is a beautiful country.'],
  language: ['Wow, that is great! Languages open doors.'],
};

/** Leo's answer to the last student message. */
export function leoReply(history: LeoTurn[], studentName: string): LeoAnswer {
  const last = [...history].reverse().find((t) => t.role === 'user');
  if (!last) return { text: `Hi ${studentName}! What did you do today?` };

  // Questions in Tajik or Russian ("себ ба англисӣ чӣ мешавад?") and translation questions.
  const native = answerNative(last.content, studentName);
  if (native) return native;

  const text = last.content.trim();
  const ctx: Ctx = {
    text,
    low: text.toLowerCase().replace(/\s+/g, ' '),
    name: studentName,
    asked: askedQuestions(history),
    lastLeo: [...history].reverse().find((t) => t.role === 'assistant')?.content ?? '',
  };

  const parts: string[] = [];
  const isEnglish = !/[\u0400-\u04FF]/.test(text);
  if (isEnglish) {
    const toldCapitalI = history.some((t) => t.role === 'assistant' && t.content.includes('always a capital letter'));
    const correction = findCorrection(text, toldCapitalI);
    if (correction) parts.push(correction);
  }

  let matched: Rule | undefined;
  let match: RegExpMatchArray | null = null;
  for (const rule of RULES) {
    const r = rule.test(ctx);
    if (r) {
      matched = rule;
      match = Array.isArray(r) ? r : null;
      break;
    }
  }

  if (matched) {
    parts.push(matched.reply(ctx, match));
    if (!matched.hasQuestion) parts.push(nextQuestion(ctx.asked, matched.topic));
  } else if (lastQuestionTopic(ctx.lastLeo)) {
    parts.push(pick(TOPIC_REACTIONS[lastQuestionTopic(ctx.lastLeo) ?? ''] ?? GENERIC_REACTIONS), nextQuestion(ctx.asked, lastQuestionTopic(ctx.lastLeo)));
  } else if (text.split(/\s+/).length <= 2) {
    parts.push(pick(['Nice!', 'I see!', 'Cool!']), pick(['Can you tell me more in a full sentence?', nextQuestion(ctx.asked)]));
  } else {
    parts.push(pick(['Interesting! Thank you for telling me.', 'Wow, I like that!', 'Great sentence!']), nextQuestion(ctx.asked));
  }

  return { text: parts.join(' ') };
}
