import React, { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Mic, Send, Square, Trash2, Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { aiApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { canListen, canTalk, hasVoice, listen, speak, stopSpeaking, type Listening } from '../../lib/voice';
import type { AiChatMessage, AiLanguage, AiStatus } from '../../types';

/** The AI status line: whether Ollama answers on the server. */
export const AiStatusPill: React.FC<{ status: AiStatus | null | undefined }> = ({ status }) => {
  const { t } = useLanguage();
  if (status === undefined)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <Loader2 className="h-3 w-3 animate-spin" /> {t('ai.checking')}
      </span>
    );
  const ok = !!status?.available;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
        ok ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {ok ? t('ai.online', { model: status!.model }) : t('ai.offline', { model: status?.model ?? 'qwen3.5:4b' })}
    </span>
  );
};

/** Loads the AI status once; undefined while loading, null when the request failed. */
export function useAiStatus() {
  const [status, setStatus] = useState<AiStatus | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    aiApi
      .status()
      .then((s) => alive && setStatus(s))
      .catch(() => alive && setStatus(null));
    return () => {
      alive = false;
    };
  }, []);
  return status;
}

/** RU / EN switch used by the assistant and the lessons terminal. */
export const AiLanguageSwitch: React.FC<{ value: AiLanguage; onChange: (v: AiLanguage) => void; dark?: boolean }> = ({ value, onChange, dark }) => (
  <div className={`inline-flex rounded-xl p-1 ${dark ? 'bg-white/10' : 'bg-slate-100 dark:bg-slate-800'}`}>
    {(['ru', 'en'] as const).map((l) => (
      <button
        key={l}
        type="button"
        onClick={() => onChange(l)}
        className={`rounded-lg px-3 py-1 text-xs font-extrabold uppercase transition ${
          value === l
            ? dark
              ? 'bg-emerald-400 text-slate-950'
              : 'bg-white text-indigo-600 shadow-sm dark:bg-slate-700 dark:text-white'
            : dark
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
        }`}
      >
        {l === 'ru' ? 'Русский' : 'English'}
      </button>
    ))}
  </div>
);

/**
 * Admin and SuperAdmin: talk to the local neural network by voice (Russian or English).
 * The microphone turns speech into text, the answer is read aloud.
 */
export const AdminAiAssistantPage: React.FC = () => {
  const { t } = useLanguage();
  const status = useAiStatus();
  const [language, setLanguage] = useState<AiLanguage>('ru');
  const [voiceOn, setVoiceOn] = useState(canTalk);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const listenRef = useRef<Listening | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking]);

  useEffect(
    () => () => {
      listenRef.current?.stop();
      stopSpeaking();
    },
    [],
  );

  const say = (text: string, index: number) => {
    setSpeakingIndex(index);
    speak(text, language, () => setSpeakingIndex((i) => (i === index ? null : i)));
  };

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || thinking) return;
    stopSpeaking();
    setSpeakingIndex(null);
    setError(null);
    const next: AiChatMessage[] = [...messages, { role: 'user', content: question }];
    setMessages(next);
    setDraft('');
    setThinking(true);
    try {
      const reply = await aiApi.chat(next, language);
      setMessages([...next, { role: 'assistant', content: reply }]);
      if (voiceOn) say(reply, next.length);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setThinking(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      listenRef.current?.stop();
      return;
    }
    stopSpeaking();
    setSpeakingIndex(null);
    setError(null);
    const session = listen(language, {
      onText: setDraft,
      onDone: (text) => {
        setListening(false);
        listenRef.current = null;
        if (text) void ask(text);
      },
      onError: (reason) => setError(reason === 'not-allowed' ? t('ai.micDenied') : t('ai.micError')),
    });
    if (session) {
      listenRef.current = session;
      setListening(true);
    }
  };

  const noVoice = canTalk && voiceOn && !hasVoice(language);

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col" style={{ fontFamily: "'Nunito', sans-serif" }}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_8px_20px_-10px_#4F46E5]">
            <Bot className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">{t('ai.assistantTitle')}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">{t('ai.assistantHint')}</p>
          </div>
        </div>
        <AiStatusPill status={status} />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <AiLanguageSwitch value={language} onChange={setLanguage} />
        <div className="flex items-center gap-2">
          {canTalk && (
            <button
              type="button"
              onClick={() => {
                if (voiceOn) stopSpeaking();
                setVoiceOn(!voiceOn);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {voiceOn ? t('ai.voiceOn') : t('ai.voiceOff')}
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setMessages([]);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Trash2 className="h-4 w-4" /> {t('ai.newChat')}
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        {messages.length === 0 && !thinking && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <p className="text-base font-extrabold text-slate-700 dark:text-slate-200">{t('ai.emptyTitle')}</p>
            <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">{canListen ? t('ai.emptyVoice') : t('ai.emptyText')}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {[t('ai.example1'), t('ai.example2'), t('ai.example3')].map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => void ask(ex)}
                  className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-300 dark:hover:bg-indigo-900"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'rounded-br-md bg-indigo-600 text-white'
                  : 'rounded-bl-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              {m.content}
              {m.role === 'assistant' && canTalk && (
                <button
                  type="button"
                  onClick={() => (speakingIndex === i ? (stopSpeaking(), setSpeakingIndex(null)) : say(m.content, i))}
                  className="mt-1.5 flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 dark:text-indigo-300"
                >
                  {speakingIndex === i ? <Square className="h-3 w-3" /> : <Volume2 className="h-3.5 w-3.5" />}
                  {speakingIndex === i ? t('ai.stop') : t('ai.listen')}
                </button>
              )}
            </div>
          </div>
        ))}
        {thinking && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 text-sm font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> {t('ai.thinking')}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {(error || noVoice) && (
        <p className="mt-2 text-sm font-bold text-rose-600 dark:text-rose-400">{error ?? t('ai.noVoice')}</p>
      )}

      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(draft);
        }}
      >
        {canListen && (
          <button
            type="button"
            onClick={toggleMic}
            disabled={thinking}
            aria-label={listening ? t('ai.stop') : t('ai.speak')}
            className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white transition disabled:opacity-50 ${
              listening ? 'bg-rose-500 shadow-[0_0_0_8px_rgba(244,63,94,0.2)]' : 'bg-indigo-600 hover:bg-indigo-700 shadow-[0_8px_20px_-10px_#4F46E5]'
            }`}
          >
            {listening && <span className="absolute inset-0 animate-ping rounded-full bg-rose-400 opacity-40" />}
            {listening ? <Square className="relative h-5 w-5" /> : <Mic className="relative h-6 w-6" />}
          </button>
        )}
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void ask(draft);
            }
          }}
          rows={1}
          placeholder={listening ? t('ai.listening') : t('ai.placeholder')}
          className="min-h-14 flex-1 resize-none rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-indigo-900"
        />
        <button
          type="submit"
          disabled={thinking || !draft.trim()}
          aria-label={t('ai.send')}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white transition hover:bg-slate-700 disabled:opacity-40 dark:bg-white dark:text-slate-900"
        >
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
};
