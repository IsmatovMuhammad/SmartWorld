/** Small sounds and English speech for the lesson player. Nothing to download: tones are synthesized. */

let ctx: AudioContext | null = null;

function tone(freq: number, start: number, duration: number, type: OscillatorType, volume: number) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = ctx.currentTime + start;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

export function playSound(kind: 'correct' | 'wrong' | 'finish') {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx ??= new Ctor();
    if (ctx.state === 'suspended') void ctx.resume();
    if (kind === 'correct') {
      tone(880, 0, 0.12, 'sine', 0.25);
      tone(1318, 0.1, 0.22, 'sine', 0.25);
    } else if (kind === 'wrong') {
      tone(220, 0, 0.18, 'triangle', 0.3);
      tone(165, 0.12, 0.28, 'triangle', 0.3);
    } else {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.12, 0.3, 'sine', 0.22));
    }
  } catch {
    /* sound is optional */
  }
}

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
  const saved = localStorage.getItem('leoVoice');
  return (
    voices.find((v) => v.name === saved) ??
    voices.find((v) => /natural/i.test(v.name) && /en-us/i.test(v.lang)) ??
    voices.find((v) => /google us english/i.test(v.name)) ??
    voices.find((v) => /en-us/i.test(v.lang)) ??
    voices[0]
  );
}

/** Say English text aloud; `slow` is for the turtle button. */
export function speakEnglish(text: string, slow = false) {
  if (!canSpeak) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice();
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? 'en-US';
  u.rate = slow ? 0.6 : 0.92;
  window.speechSynthesis.speak(u);
}
