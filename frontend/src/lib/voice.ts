/**
 * Voice for the AI assistant: the browser's own speech recognition (microphone → text) and speech
 * synthesis (text → voice), in Russian or English. Nothing to download; Chrome and Edge support both.
 */
import type { AiLanguage } from '../types';

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type RecognitionCtor = new () => Recognition;

const RecognitionClass: RecognitionCtor | undefined =
  typeof window === 'undefined'
    ? undefined
    : ((window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition);

export const canListen = !!RecognitionClass;
export const canTalk = typeof window !== 'undefined' && 'speechSynthesis' in window;

const LOCALE: Record<AiLanguage, string> = { ru: 'ru-RU', en: 'en-US' };

export interface Listening {
  stop: () => void;
}

/**
 * Listens to the microphone until the speaker pauses. onText gets the text so far (live),
 * onDone the final phrase (empty when nothing was heard), onError a reason such as "not-allowed".
 */
export function listen(
  language: AiLanguage,
  handlers: { onText: (text: string) => void; onDone: (text: string) => void; onError: (reason: string) => void },
): Listening | null {
  if (!RecognitionClass) return null;
  const rec = new RecognitionClass();
  rec.lang = LOCALE[language];
  rec.interimResults = true;
  rec.continuous = false;
  let finalText = '';
  let latest = '';
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    latest = (finalText + interim).trim();
    handlers.onText(latest);
  };
  rec.onerror = (e) => {
    if (e.error !== 'no-speech' && e.error !== 'aborted') handlers.onError(e.error);
  };
  rec.onend = () => handlers.onDone((finalText || latest).trim());
  rec.start();
  return { stop: () => rec.stop() };
}

/** The best voice for the language: natural (neural) voices first, then any voice of that language. */
function pickVoice(language: AiLanguage): SpeechSynthesisVoice | undefined {
  const prefix = language === 'ru' ? 'ru' : 'en';
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(prefix));
  return (
    voices.find((v) => /natural|online/i.test(v.name)) ??
    voices.find((v) => /google/i.test(v.name)) ??
    voices.find((v) => v.lang.toLowerCase() === LOCALE[language].toLowerCase()) ??
    voices[0]
  );
}

if (canTalk) {
  // Chrome loads the voice list later; asking once early makes the first answer use the right voice.
  window.speechSynthesis.getVoices();
}

/** Reads the text aloud; onEnd runs when it finishes or is stopped. */
export function speak(text: string, language: AiLanguage, onEnd?: () => void) {
  if (!canTalk || !text.trim()) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(language);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? LOCALE[language];
  u.rate = 1;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (canTalk) window.speechSynthesis.cancel();
}

/** Whether the computer has a voice for this language (Windows may lack a Russian one). */
export function hasVoice(language: AiLanguage) {
  return canTalk && !!pickVoice(language);
}

/** Splits a long text into sentence groups: Chrome stops a single long utterance after ~15 seconds. */
function chunks(text: string, max = 220): string[] {
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]*\s*/g) ?? [text];
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + s).length > max && cur) {
      out.push(cur.trim());
      cur = '';
    }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Languages a text can be read in: no browser has a Tajik voice, so the Russian one reads Tajik. */
export type ReadingLanguage = AiLanguage | 'tg';

const TAJIK_LETTERS: Record<string, string> = { ҳ: 'х', қ: 'к', ғ: 'г', ӣ: 'и', ӯ: 'у', ҷ: 'дж' };

export function readable(text: string, language: ReadingLanguage) {
  const plain = text.replace(/[`*#]/g, ' ');
  return language === 'tg' ? plain.replace(/[ҳқғӣӯҷ]/gi, (c) => TAJIK_LETTERS[c.toLowerCase()]) : plain;
}

export interface Reading {
  /** Stops and returns the place it was at, so the reading can continue from there later. */
  stop: () => number;
}

/**
 * Reads a text aloud piece by piece. When muted, or when the computer has no voice, it only waits as long as the
 * reading would take, so whatever follows the voice keeps its pace. onEnd runs at the end, not after stop().
 */
export function readAloud(
  text: string,
  language: ReadingLanguage,
  options: { from?: number; rate?: number; muted?: boolean; onEnd?: () => void; onNoVoice?: () => void } = {},
): Reading {
  const { from = 0, rate = 1 } = options;
  const voiceLanguage: AiLanguage = language === 'en' ? 'en' : 'ru';
  const parts = chunks(readable(text, language));
  let index = from;
  let silent = !!options.muted;
  let timer: number | undefined;
  /** Each piece gets a number, so late events of a stopped piece are ignored. */
  let run = 0;

  const noVoice = () => {
    silent = true;
    options.onNoVoice?.();
  };
  if (!silent && (!canTalk || (window.speechSynthesis.getVoices().length > 0 && !hasVoice(voiceLanguage)))) noVoice();

  const next = () => {
    index++;
    read();
  };
  const read = () => {
    const my = ++run;
    window.clearTimeout(timer);
    if (index >= parts.length) {
      options.onEnd?.();
      return;
    }
    const ms = readingTime(parts[index], rate);
    if (silent) {
      timer = window.setTimeout(next, ms);
      return;
    }
    const u = new SpeechSynthesisUtterance(parts[index]);
    const voice = pickVoice(voiceLanguage);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? LOCALE[voiceLanguage];
    u.rate = rate;
    const giveUp = () => {
      if (my !== run) return;
      noVoice();
      window.speechSynthesis.cancel();
      read();
    };
    let started = false;
    u.onstart = () => {
      if (my !== run) return;
      started = true;
      // Some voices never report the end; do not wait for them forever.
      window.clearTimeout(timer);
      timer = window.setTimeout(next, ms * 3 + 10000);
    };
    // Before the first click on a page the browser may "end" a text without reading it.
    u.onend = () => my === run && (started ? next() : giveUp());
    u.onerror = giveUp;
    // Chrome sometimes drops a piece spoken in the same tick as cancel().
    timer = window.setTimeout(() => {
      window.speechSynthesis.speak(u);
      timer = window.setTimeout(giveUp, 6000);
    }, 60);
  };

  if (canTalk) window.speechSynthesis.cancel();
  read();
  return {
    stop: () => {
      run++;
      window.clearTimeout(timer);
      if (canTalk) window.speechSynthesis.cancel();
      return index;
    },
  };
}

/** The part of a saved voice that explains one step: seconds from..to of a WAV file. */
export interface Recording {
  url: string;
  from: number;
  to: number;
}

/** The server sends 24 000 samples a second, 2 bytes each, after a header of 44 bytes. */
const SAMPLE_RATE = 24000;
const HEADER = 44;

/**
 * Finds the part of each text in one recording of all of them. A text takes about as much of the time as of the letters;
 * the exact place is the pause nearest to that. The sound itself is not cut, so no sentence can be lost.
 */
export async function toRecordings(wav: Blob, texts: string[]): Promise<Recording[]> {
  const url = URL.createObjectURL(wav);
  const bytes = await wav.arrayBuffer();
  const samples = new Int16Array(bytes, HEADER, Math.floor((bytes.byteLength - HEADER) / 2));
  const duration = samples.length / SAMPLE_RATE;
  const pauses = findPauses(samples);
  const letters = texts.reduce((sum, text) => sum + text.length, 0);
  const starts = [0];
  let before = 0;
  for (const text of texts.slice(0, -1)) {
    before += text.length;
    const guess = (duration * before) / letters;
    // A longer pause may be a little farther away: it is more likely the end of a step.
    const cost = (p: Pause) => Math.abs(p.at - guess) - 4 * p.length;
    const later = pauses.filter((p) => p.at > starts[starts.length - 1]);
    starts.push(later.length ? later.reduce((best, p) => (cost(p) < cost(best) ? p : best)).at : guess);
  }
  return starts.map((from, i) => ({ url, from, to: starts[i + 1] ?? duration }));
}

interface Pause {
  /** Its middle, in seconds. */
  at: number;
  length: number;
}

function findPauses(samples: Int16Array): Pause[] {
  const step = SAMPLE_RATE / 50;
  const pauses: Pause[] = [];
  let quietFrom = -1;
  for (let i = 0; i < samples.length; i += step) {
    let loudest = 0;
    for (let j = i; j < i + step && j < samples.length; j++) loudest = Math.max(loudest, Math.abs(samples[j]));
    if (loudest < 300) {
      if (quietFrom < 0) quietFrom = i;
    } else if (quietFrom >= 0) {
      const length = (i - quietFrom) / SAMPLE_RATE;
      if (length >= 0.2) pauses.push({ at: (quietFrom + i) / 2 / SAMPLE_RATE, length });
      quietFrom = -1;
    }
  }
  return pauses;
}

/** Plays the part of a recording. stop() returns the second of the part it was at; onBlocked runs when the browser wants a click first. */
export function playRecording(
  recording: Recording,
  options: { from?: number; rate?: number; muted?: boolean; onEnd?: () => void; onBlocked?: () => void } = {},
): Reading {
  if (canTalk) window.speechSynthesis.cancel();
  const audio = new Audio(recording.url);
  let stopped = false;
  audio.currentTime = recording.from + (options.from ?? 0);
  audio.defaultPlaybackRate = options.rate ?? 1;
  audio.playbackRate = options.rate ?? 1;
  audio.muted = !!options.muted;
  const end = () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(timer);
    audio.pause();
    options.onEnd?.();
  };
  // The next step begins right after this one in the same file.
  const timer = window.setInterval(() => audio.currentTime >= recording.to && end(), 30);
  audio.onended = end;
  audio.play().catch(() => !stopped && options.onBlocked?.());
  return {
    stop: () => {
      stopped = true;
      window.clearInterval(timer);
      audio.pause();
      return audio.currentTime - recording.from;
    },
  };
}

/** About how many letters a voice reads per second at normal speed; used to show time and seek by it. */
const CHARS_PER_SECOND = 15;

/** Milliseconds a voice needs to read the text. */
export function readingTime(text: string, rate = 1) {
  return (text.length / (CHARS_PER_SECOND * rate)) * 1000;
}

export interface PlayerState {
  /** Seconds read so far and the whole length, at the current speed (an estimate from the text length). */
  current: number;
  duration: number;
  playing: boolean;
  rate: number;
}

export interface NarrationPlayer {
  play: () => void;
  pause: () => void;
  /** Jumps to a moment (seconds) and keeps the current play/pause state. */
  seekTo: (seconds: number) => void;
  /** Moves by some seconds (negative = back). */
  skip: (seconds: number) => void;
  setRate: (rate: number) => void;
  stop: () => void;
}

/**
 * A player for a long narration: it reads sentence groups one by one, so it can pause, rewind,
 * skip forward and change speed (the browser's own pause is unreliable, so pause stops the piece and
 * play starts it again). Time is counted in letters read (exact where the voice reports word
 * boundaries, estimated otherwise) and shown in seconds.
 */
export function createPlayer(text: string, language: AiLanguage, onState: (s: PlayerState) => void): NarrationPlayer {
  const parts = chunks(text, 160);
  const starts: number[] = [];
  let total = 0;
  for (const part of parts) {
    starts.push(total);
    total += part.length + 1;
  }
  let index = 0;
  /** Letters read so far in the whole text. */
  let pos = 0;
  let playing = false;
  let rate = 1;
  /** Each start gets a number, so events of a cancelled piece are ignored. */
  let run = 0;
  let pieceStartedAt = 0;
  let pieceOffset = 0;
  let timer: number | undefined;

  const cps = () => CHARS_PER_SECOND * rate;
  const emit = () => onState({ current: pos / cps(), duration: total / cps(), playing, rate });
  const pieceAt = (chars: number) => {
    let i = 0;
    while (i + 1 < starts.length && starts[i + 1] <= chars) i++;
    return i;
  };
  const stopTimer = () => {
    if (timer !== undefined) window.clearInterval(timer);
    timer = undefined;
  };
  const startTimer = () => {
    stopTimer();
    timer = window.setInterval(() => {
      if (!playing) return;
      const len = parts[index]?.length ?? 0;
      const guess = starts[index] + Math.min(len, pieceOffset + ((Date.now() - pieceStartedAt) / 1000) * cps());
      if (guess > pos) pos = guess;
      emit();
    }, 250);
  };

  /** Reads from the current position: the rest of its piece, then the next pieces. */
  const speakFrom = (offsetInPiece: number) => {
    const my = ++run;
    window.speechSynthesis.cancel();
    if (index >= parts.length) {
      playing = false;
      stopTimer();
      emit();
      return;
    }
    // Start at a word boundary inside the piece when seeking into its middle.
    let offset = offsetInPiece;
    if (offset > 0) {
      const space = parts[index].lastIndexOf(' ', offset);
      offset = space > 0 ? space + 1 : 0;
    }
    pieceOffset = offset;
    pos = starts[index] + offset;
    const u = new SpeechSynthesisUtterance(parts[index].slice(offset));
    const voice = pickVoice(language);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? LOCALE[language];
    u.rate = rate;
    u.onstart = () => {
      if (my === run) pieceStartedAt = Date.now();
    };
    u.onboundary = (e) => {
      if (my !== run) return;
      pos = starts[index] + offset + e.charIndex;
      // Re-anchor the estimate on the exact place the voice reported.
      pieceOffset = offset + e.charIndex;
      pieceStartedAt = Date.now();
      emit();
    };
    const next = () => {
      if (my !== run || !playing) return;
      if (index + 1 >= parts.length) {
        playing = false;
        stopTimer();
        index = 0;
        pos = 0;
        emit();
        return;
      }
      index++;
      speakFrom(0);
    };
    u.onend = next;
    u.onerror = (e) => {
      const err = (e as SpeechSynthesisErrorEvent).error;
      if (err !== 'interrupted' && err !== 'canceled') next();
    };
    pieceStartedAt = Date.now();
    emit();
    // Chrome sometimes drops a piece spoken in the same tick as cancel().
    window.setTimeout(() => {
      if (my === run && playing) window.speechSynthesis.speak(u);
    }, 60);
  };

  const player: NarrationPlayer = {
    play: () => {
      if (!canTalk || parts.length === 0) return;
      playing = true;
      startTimer();
      speakFrom(pos - starts[index]);
    },
    pause: () => {
      run++;
      playing = false;
      stopTimer();
      window.speechSynthesis.cancel();
      emit();
    },
    seekTo: (seconds) => {
      const chars = Math.min(Math.max(seconds * cps(), 0), Math.max(total - 1, 0));
      index = pieceAt(chars);
      pos = chars;
      if (playing) speakFrom(chars - starts[index]);
      else {
        run++;
        emit();
      }
    },
    skip: (seconds) => player.seekTo(pos / cps() + seconds),
    setRate: (r) => {
      rate = r;
      if (playing) speakFrom(pos - starts[index]);
      else emit();
    },
    stop: () => {
      run++;
      playing = false;
      stopTimer();
      index = 0;
      pos = 0;
      if (canTalk) window.speechSynthesis.cancel();
      emit();
    },
  };
  emit();
  return player;
}
