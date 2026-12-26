import { canTalk, readable } from './voice';

const SLOW_RATE = 0.6;

/** No browser has a Tajik voice, so the Russian one reads Tajik. */
const voiceLanguage = (language: string) => (language === 'tg' ? 'ru' : language);

function voiceFor(language: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === voiceLanguage(language));
  return voices.find((v) => /natural|online/i.test(v.name)) ?? voices.find((v) => /google/i.test(v.name)) ?? voices[0];
}

/**
 * Reads a word or sentence of the taught language aloud. Returns false when this computer has no voice for the language:
 * a voice of another language would teach a wrong pronunciation.
 */
export function pronounce(text: string, language: string, slow = false): boolean {
  const voice = canTalk ? voiceFor(language) : undefined;
  if (!voice) return false;
  window.speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(language === 'tg' ? readable(text, 'tg') : text);
  speech.voice = voice;
  speech.lang = voice.lang;
  speech.rate = slow ? SLOW_RATE : 1;
  // Chrome sometimes drops a text spoken in the same tick as cancel().
  window.setTimeout(() => window.speechSynthesis.speak(speech), 60);
  return true;
}
