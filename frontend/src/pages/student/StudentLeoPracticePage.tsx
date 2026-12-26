import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Mic, RotateCcw, SendHorizontal, Square, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import type { LeoChatMessage } from '../../types';
import { studentApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { leoReply } from './leoBrain';
import { useWhisper } from './useWhisper';
import leoImage from '../../assets/leo.png';

// ---- Browser speech APIs (Web Speech API). Not in TypeScript's DOM types, so described minimally here. ----
interface SpeechRecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
const SOUND_KEY = 'leoSoundOn';
const MIC_LANG_KEY = 'leoMicLang';

/** Languages the microphone can listen to. */
const MIC_LANGS = [
  { key: 'en', label: 'EN', code: 'en-US' },
  { key: 'tg', label: 'TJ', code: 'tg-TJ' },
  { key: 'ru', label: 'RU', code: 'ru-RU' },
] as const;
type MicLang = (typeof MIC_LANGS)[number]['key'];

const VOICE_KEY = 'leoVoice';

/**
 * Leo's voice. High pitch on a robotic voice sounds broken, so Leo prefers the natural (neural)
 * voices of Edge and Chrome and keeps the pitch close to normal. The student can pick another voice.
 */
interface VoiceStyle {
  test: RegExp;
  pitch: number;
  rate: number;
}

// Best first. Natural/online voices sound human; the old Windows voices (David, Zira) sound robotic.
const VOICE_STYLES: VoiceStyle[] = [
  { test: /\bAna\b.*Natural/i, pitch: 1.05, rate: 0.95 }, // Edge: a child's voice
  {
    test: /(Jenny|Aria|Ava|Emma|Michelle|Sonia|Libby|Natasha).*Natural/i,
    pitch: 1.15,
    rate: 0.95,
  },
  {
    test: /(Guy|Andrew|Brian|Christopher|Eric|Ryan|William|Roger|Steffan).*Natural/i,
    pitch: 1.1,
    rate: 0.95,
  },
  { test: /Natural|Online/i, pitch: 1.1, rate: 0.95 },
  { test: /Google US English/i, pitch: 1.2, rate: 0.95 },
  { test: /Google UK English Female/i, pitch: 1.15, rate: 0.95 },
  { test: /Google UK English Male/i, pitch: 1.1, rate: 0.95 },
  { test: /Samantha|Karen|Moira|Tessa/i, pitch: 1.15, rate: 0.95 }, // macOS / iOS
];
const DEFAULT_STYLE = { pitch: 1.1, rate: 0.95 };

const styleOf = (v: SpeechSynthesisVoice) => VOICE_STYLES.find((s) => s.test.test(v.name)) ?? DEFAULT_STYLE;
const rankOf = (v: SpeechSynthesisVoice) => {
  const i = VOICE_STYLES.findIndex((s) => s.test.test(v.name));
  return i === -1 ? VOICE_STYLES.length : i;
};

/** English voices, best-sounding first. */
function englishVoices(): SpeechSynthesisVoice[] {
  if (!canSpeak) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('en'))
    .sort((a, b) => rankOf(a) - rankOf(b) || Number(b.lang === 'en-US') - Number(a.lang === 'en-US'));
}

/** "Microsoft Ana Online (Natural) - English (United States)" -> "Ana". */
function shortVoiceName(v: SpeechSynthesisVoice): string {
  const name = v.name
    .replace(/^(Microsoft|Google)\s+/i, '')
    .replace(/\s*[-(].*$/, '')
    .trim();
  const region = v.lang.split('-')[1]?.toUpperCase();
  const kind = /\bAna\b/i.test(v.name) ? ' 🧒' : /Natural|Online|Google/i.test(v.name) ? ' ★' : '';
  return `${name || v.name}${region ? ` (${region})` : ''}${kind}`;
}

interface ChatEntry extends LeoChatMessage {
  id: number;
  /** What the voice reads when it is not the whole text (only the English part). */
  say?: string;
}

const LeoAvatar: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) => (
  <span
    className={`relative flex shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-100 to-indigo-200 dark:from-sky-900/60 dark:to-indigo-900/60 ${
      size === 'lg' ? 'h-14 w-14' : 'h-9 w-9'
    }`}
  >
    <img src={leoImage} alt="" className="h-[115%] w-auto max-w-none translate-y-[8%] object-contain" draggable={false} />
  </span>
);

export const StudentLeoPracticePage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();

  const greeting = useCallback(
    (): ChatEntry => ({
      id: 0,
      role: 'assistant',
      content: t('student.leo.greeting', { name: user?.firstName ?? '' }),
    }),
    [t, user?.firstName],
  );

  const [entries, setEntries] = useState<ChatEntry[]>(() => [greeting()]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [soundOn, setSoundOn] = useState(() => canSpeak && localStorage.getItem(SOUND_KEY) !== 'off');
  const [micLang, setMicLang] = useState<MicLang>(() => {
    const saved = localStorage.getItem(MIC_LANG_KEY);
    return saved === 'ru' || saved === 'tg' ? saved : 'en';
  });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => englishVoices());
  const [voiceName, setVoiceName] = useState(() => localStorage.getItem(VOICE_KEY) ?? '');
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const RecognitionCtor = useRef(getRecognitionCtor()).current;

  // Bring back the earlier conversation saved on the server (kept in front of anything typed meanwhile).
  useEffect(() => {
    let alive = true;
    studentApi
      .leoMessages()
      .then((saved) => {
        if (!alive || saved.length === 0) return;
        const restored: ChatEntry[] = saved.map((m) => ({
          id: nextId.current++,
          role: m.role,
          content: m.content,
          say: m.say ?? undefined,
        }));
        setEntries((prev) => [prev[0], ...restored, ...prev.slice(1)]);
      })
      .catch((err) => alive && toast(extractApiError(err), 'error'));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the newest message in view.
  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [entries, sending]);

  // Stop talking and listening when leaving the page.
  useEffect(
    () => () => {
      recognitionRef.current?.abort();
      if (canSpeak) window.speechSynthesis.cancel();
    },
    [],
  );

  // Voices load asynchronously in some browsers.
  useEffect(() => {
    if (!canSpeak) return;
    const load = () => setVoices(englishVoices());
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);

  const speak = useCallback(
    (text: string, force = false) => {
      if (!canSpeak || (!soundOn && !force)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      const voice = voices.find((v) => v.name === voiceName) ?? voices[0];
      const style = voice ? styleOf(voice) : DEFAULT_STYLE;
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      }
      utterance.pitch = style.pitch;
      utterance.rate = style.rate;
      window.speechSynthesis.speak(utterance);
    },
    [soundOn, voices, voiceName],
  );

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || sending) return;
      const userEntry: ChatEntry = {
        id: nextId.current++,
        role: 'user',
        content: text,
      };
      const history = [...entries, userEntry];
      setEntries(history);
      setInput('');
      setSending(true);
      try {
        // Leo answers on the device (free, no AI service). A short pause makes him feel like he is "thinking".
        const reply = leoReply(
          history.map(({ role, content }) => ({ role, content })),
          user?.firstName || 'friend',
        );
        const pause = new Promise((resolve) => setTimeout(resolve, 700 + Math.min(reply.text.length * 8, 1300)));
        // The server counts the answer against the student's plan first; without it there is no reply.
        await studentApi.appendLeoMessages([
          { role: 'user', content: text },
          { role: 'assistant', content: reply.text, say: reply.say ?? null },
        ]);
        await pause;
        setEntries((prev) => [
          ...prev,
          {
            id: nextId.current++,
            role: 'assistant',
            content: reply.text,
            say: reply.say,
          },
        ]);
        speak(reply.say ?? reply.text);
      } catch (err) {
        setEntries((prev) => prev.filter((e) => e.id !== userEntry.id));
        setInput(text);
        toast(extractApiError(err), 'error');
      } finally {
        setSending(false);
        inputRef.current?.focus();
      }
    },
    [entries, sending, speak, toast, user?.firstName],
  );

  // Tajik speech: browsers cannot hear it, so Whisper (a free neural network) runs in the browser instead.
  // Also used for every language when the browser has no built-in speech recognition (Firefox).
  const whisper = useWhisper(
    (text) => void send(text),
    (message) => toast(message === 'mic-denied' ? t('student.leo.micDenied') : t('student.leo.whisperError'), 'error'),
  );
  const usesWhisper = micLang === 'tg' || !RecognitionCtor;
  const canRecord = typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices;
  const micBusy = whisper.state === 'transcribing';
  const micOn = listening || whisper.state === 'recording';
  const WHISPER_LANG: Record<MicLang, string> = { en: 'english', ru: 'russian', tg: 'tajik' };
  const onMicClick = () => {
    if (usesWhisper) void whisper.start(WHISPER_LANG[micLang]);
    else toggleListening();
  };

  const cycleMicLang = () => {
    const next = MIC_LANGS[(MIC_LANGS.findIndex((l) => l.key === micLang) + 1) % MIC_LANGS.length].key;
    setMicLang(next);
    localStorage.setItem(MIC_LANG_KEY, next);
    if (next === 'tg') whisper.preload();
    toast(t(`student.leo.micLang.${next}` as 'student.leo.micLang.en'), 'info');
  };

  const toggleListening = (langCode?: string) => {
    if (!RecognitionCtor) return;
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    if (canSpeak) window.speechSynthesis.cancel();
    const code = langCode ?? MIC_LANGS.find((l) => l.key === micLang)!.code;
    const recognition = new RecognitionCtor();
    recognition.lang = code;
    let retryInRussian = false;
    recognition.interimResults = true;
    recognition.continuous = false;
    let finalText = '';
    recognition.onresult = (e) => {
      let interim = '';
      finalText = '';
      for (let i = 0; i < e.results.length; i++) {
        const result = e.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      setInput((finalText || interim).trim());
    };
    recognition.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast(t('student.leo.micDenied'), 'error');
      // Some browsers cannot hear Tajik: listen in Russian instead (Leo understands both).
      if (e.error === 'language-not-supported' && code === 'tg-TJ') retryInRussian = true;
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      if (retryInRussian) {
        toast(t('student.leo.micTgUnsupported'), 'info');
        setTimeout(() => toggleListening('ru-RU'), 0);
        return;
      }
      if (finalText.trim()) void send(finalText);
    };
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
    if (!next && canSpeak) window.speechSynthesis.cancel();
  };

  const chooseVoice = (name: string) => {
    setVoiceName(name);
    localStorage.setItem(VOICE_KEY, name);
  };

  // Let the student hear the new voice right away.
  const firstVoiceRender = useRef(true);
  useEffect(() => {
    if (firstVoiceRender.current) {
      firstVoiceRender.current = false;
      return;
    }
    if (voiceName) speak("Hi! I'm Leo. Do you like my voice?", true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceName]);

  const restart = () => {
    recognitionRef.current?.abort();
    if (canSpeak) window.speechSynthesis.cancel();
    setEntries([greeting()]);
    setInput('');
    studentApi.clearLeoMessages().catch((err) => toast(extractApiError(err), 'error'));
  };

  const suggestions = [t('student.leo.suggest1'), t('student.leo.suggest2'), t('student.leo.suggest4')];
  const onlyGreeting = entries.length === 1;

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.5rem)] min-h-[480px] max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#232D52] dark:bg-[#141C36] shadow-xs">
      {/* header */}
      <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <LeoAvatar size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-bold text-slate-900 dark:text-white">{t('student.leo.title')}</h1>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('student.leo.subtitle')}</p>
        </div>
        {canSpeak && voices.length > 1 && (
          <select
            value={voices.some((v) => v.name === voiceName) ? voiceName : voices[0].name}
            onChange={(e) => chooseVoice(e.target.value)}
            title={t('student.leo.voice')}
            aria-label={t('student.leo.voice')}
            className="hidden h-9 max-w-[11rem] rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none transition hover:border-slate-300 focus:border-emerald-400 sm:block dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {voices.map((v) => (
              <option key={v.name} value={v.name}>
                {shortVoiceName(v)}
              </option>
            ))}
          </select>
        )}
        {canSpeak && (
          <button
            type="button"
            onClick={toggleSound}
            title={soundOn ? t('student.leo.soundOff') : t('student.leo.soundOn')}
            aria-label={soundOn ? t('student.leo.soundOff') : t('student.leo.soundOn')}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {soundOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>
        )}
        <button
          type="button"
          onClick={restart}
          title={t('student.leo.newChat')}
          aria-label={t('student.leo.newChat')}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <RotateCcw className="h-5 w-5" />
        </button>
      </div>

      {/* messages */}
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {entries.map((e) =>
          e.role === 'assistant' ? (
            <div key={e.id} className="flex items-end gap-2">
              <LeoAvatar />
              <div className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-bl-md bg-slate-100 px-4 py-2.5 text-sm leading-relaxed text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                {e.content}
              </div>
              {canSpeak && (
                <button
                  type="button"
                  onClick={() => speak(e.say ?? e.content, true)}
                  aria-label={t('student.leo.listen')}
                  title={t('student.leo.listen')}
                  className="mb-1 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <div key={e.id} className="flex justify-end">
              <div className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-sm leading-relaxed text-white">
                {e.content}
              </div>
            </div>
          ),
        )}

        {sending && (
          <div className="flex items-end gap-2" aria-label={t('student.leo.typing')}>
            <LeoAvatar />
            <div className="flex gap-1 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3.5 dark:bg-slate-800">
              {[0, 150, 300].map((delay) => (
                <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${delay}ms` }} />
              ))}
            </div>
          </div>
        )}

        {onlyGreeting && !sending && (
          <div className="flex flex-wrap gap-2 pl-11">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s)}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Whisper status (Tajik microphone) */}
      {usesWhisper && whisper.state !== 'idle' && (
        <div className="flex items-center gap-2 border-t border-slate-100 bg-sky-50 px-4 py-2 text-xs font-medium text-sky-700 dark:border-slate-800 dark:bg-sky-950/40 dark:text-sky-300">
          {whisper.state === 'recording' ? (
            <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
          ) : (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          )}
          {whisper.state === 'loading' && t('student.leo.whisperLoading', { progress: String(whisper.progress) })}
          {whisper.state === 'recording' && t('student.leo.whisperRecording')}
          {whisper.state === 'transcribing' &&
            (whisper.progress > 0 && whisper.progress < 100
              ? t('student.leo.whisperLoading', { progress: String(whisper.progress) })
              : t('student.leo.whisperThinking'))}
        </div>
      )}

      {/* composer */}
      <form
        className="flex items-end gap-2 border-t border-slate-100 p-3 dark:border-slate-800"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        {(RecognitionCtor || canRecord) && (
          <>
            <button
              type="button"
              onClick={cycleMicLang}
              disabled={micOn || micBusy}
              title={t('student.leo.micLangTitle')}
              aria-label={t('student.leo.micLangTitle')}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-xs font-bold text-slate-600 transition hover:border-emerald-400 hover:text-emerald-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
            >
              {MIC_LANGS.find((l) => l.key === micLang)!.label}
            </button>
            <button
              type="button"
              onClick={onMicClick}
              disabled={sending || micBusy}
              aria-label={micOn ? t('student.leo.micStop') : t('student.leo.micStart')}
              title={micOn ? t('student.leo.micStop') : t('student.leo.micStart')}
              className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white transition disabled:opacity-50 ${
                micOn ? 'bg-rose-500 hover:bg-rose-600' : 'bg-sky-500 hover:bg-sky-600'
              }`}
            >
              {micOn && <span className="absolute inset-0 animate-ping rounded-xl bg-rose-400/60" />}
              {micBusy ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : micOn ? (
                <Square className="relative h-4 w-4" fill="currentColor" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>
          </>
        )}
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
          rows={1}
          maxLength={1000}
          placeholder={micOn ? t('student.leo.listening') : t('student.leo.placeholder')}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label={t('student.leo.send')}
          title={t('student.leo.send')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#6C63FF] text-white shadow-[0_8px_20px_-10px_#4F46E5] transition-[transform,box-shadow,background-color,opacity] duration-100 hover:bg-[#7F78FF] active:scale-[0.98] active:shadow-none disabled:opacity-50 disabled:shadow-none"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
};
