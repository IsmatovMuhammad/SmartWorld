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
