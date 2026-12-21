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

export interface Reading {
  stop: () => void;
}

/**
 * Reads a long text aloud piece by piece. onProgress gets (piece, total) as it goes; onEnd runs at the end
 * or when stopped. Returns a handle to stop it.
 */
export function readAloud(
  text: string,
  language: AiLanguage,
  handlers: { onProgress?: (done: number, total: number) => void; onEnd?: () => void } = {},
): Reading {
  const parts = chunks(text);
  let stopped = false;
  let index = 0;
  const finish = () => {
    if (!stopped) {
      stopped = true;
      handlers.onEnd?.();
    }
  };
  const next = () => {
    if (stopped) return;
    if (index >= parts.length) return finish();
    handlers.onProgress?.(index, parts.length);
    const u = new SpeechSynthesisUtterance(parts[index]);
    const voice = pickVoice(language);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? LOCALE[language];
    u.onend = () => {
      index++;
      next();
    };
    u.onerror = (e) => {
      if ((e as SpeechSynthesisErrorEvent).error === 'interrupted' || (e as SpeechSynthesisErrorEvent).error === 'canceled') finish();
      else {
        index++;
        next();
      }
    };
    window.speechSynthesis.speak(u);
  };
  if (!canTalk || parts.length === 0) {
    finish();
  } else {
    window.speechSynthesis.cancel();
    next();
  }
  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      window.speechSynthesis.cancel();
      handlers.onEnd?.();
    },
  };
}

/** About how many letters a voice reads per second at normal speed; used to show time and seek by it. */
const CHARS_PER_SECOND = 15;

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
