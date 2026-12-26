import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, History, Loader2, Mic, Paperclip, Send, Square, Volume2, X } from 'lucide-react';
import { AssistantSidebar } from '../../components/lessons/AssistantSidebar';
import { isLectureSection } from '../../components/lessons/CourseSections';
import { LectureBatchPanel, type BatchPlan } from '../../components/lessons/LectureBatchPanel';
import { NarrationPanel } from '../../components/lessons/LessonNarration';
import { QuickOrders } from '../../components/lessons/QuickOrders';
import { SlashLessonMenu, type LessonTarget } from '../../components/lessons/SlashLessonMenu';
import { searchable } from '../../lib/searchText';
import { lectureSection } from '../../components/lessons/useLectureBatch';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { lectureNumber, parseFilesOrder, parseOrder, wantsEveryLecture, type AiCommand } from '../../lib/aiCommands';
import { parseWishes } from '../../lib/aiWishes';
import { adminApi, aiApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { addPdfFiles, droppedFiles } from '../../lib/lectureFiles';
import { readSaved, writeSaved } from '../../lib/savedState';
import { canListen, canTalk, hasVoice, listen, speak, stopSpeaking, type Listening } from '../../lib/voice';
import type { AiChatMessage, AiConversation, AiLanguage, AiStatus, ContentLanguage, CourseLesson, LessonCourse, LessonCourseDetail } from '../../types';

/** "/" and the word after it, at the end of the message: opens the list of lessons. */
const SLASH = /(^|\s)\/([^\s/]*)$/;

/** The conversation on the screen: it opens again when the user comes back to the page. */
type OpenChat = Pick<AiConversation, 'id' | 'language'>;

/** Questions the AI has not answered yet. They live outside the page, so leaving it does not lose the answer. */
const waitingAnswers = new Map<string, { messages: AiChatMessage[]; reply: Promise<string> }>();

/** What to make, and the admin's words: they may name the course and the number of tasks. */
interface Order {
  commands: AiCommand[];
  text: string;
}

/** The lecture an order names by its number: "1.4" at the start of a title, or the fourth in the list. */
const lectureInText = (lectures: CourseLesson[], text: string): CourseLesson | undefined => {
  const number = wantsEveryLecture(text) ? null : lectureNumber(text);
  if (!number) return undefined;
  return lectures.find((l) => l.title.match(/^\d+(?:\.\d+)*/)?.[0] === number) ?? lectures[Number(number) - 1];
};

/** The course an order names: "C# урок соз". */
const courseInText = (courses: LessonCourse[], text: string): LessonCourse | undefined => {
  const words = searchable(text);
  const isNamed = (course: LessonCourse) => {
    const title = searchable(course.title).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![\\p{L}\\d])${title}(?![\\p{L}\\d])`, 'u').test(words);
  };
  // "C#" before "C" when both are courses.
  return courses.filter(isNamed).sort((a, b) => b.title.length - a.title.length)[0];
};

/** The AI status line: whether Gemini answers. */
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
      {ok ? t('ai.online', { model: status!.model }) : t('ai.offline')}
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

const LANGUAGE_NAMES: Record<ContentLanguage, string> = { tg: 'Тоҷикӣ', ru: 'Русский', en: 'English' };
export const CONTENT_LANGUAGES: readonly ContentLanguage[] = ['tg', 'ru', 'en'];

/** Language switch of what the AI writes for students. */
export const AiLanguageSwitch = <L extends ContentLanguage>({ languages, value, onChange, dark }: { languages: readonly L[]; value: L; onChange: (v: L) => void; dark?: boolean }) => (
  <div className={`inline-flex rounded-xl p-1 ${dark ? 'bg-white/10' : 'bg-slate-100 dark:bg-slate-800'}`}>
    {languages.map((l) => (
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
        {LANGUAGE_NAMES[l]}
      </button>
    ))}
  </div>
);

/**
 * Admin and SuperAdmin: talk to the neural network by voice (Russian or English).
 * The microphone turns speech into text; an answer is read aloud only with its "Listen" button. Every conversation is saved on the
 * account: the history lists them, opens them and lets the user go on.
 */
export const AdminAiAssistantPage: React.FC = () => {
  const { t, language: uiLanguage } = useLanguage();
  const { user } = useAuth();
  const chatKey = `learnio_chat_${user?.userId ?? ''}`;
  const draftKey = `learnio_chat_draft_${user?.userId ?? ''}`;
  /** An opened conversation goes on in its own language; a new one follows the language of the site. */
  const [openedLanguage, setOpenedLanguage] = useState<AiLanguage | null>(null);
  const language: AiLanguage = openedLanguage ?? (uiLanguage === 'en' ? 'en' : 'ru');
  /** An admin with the Tajik interface gets Tajik lessons; the panel lets them change it. */
  const lessonLanguage: ContentLanguage = uiLanguage === 'tg' ? 'tg' : language;
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [draft, setDraft] = useState(() => readSaved<string>(draftKey, sessionStorage) ?? '');
  /** The lesson chosen with "/": the AI answers about it. */
  const [target, setTarget] = useState<LessonTarget | null>(null);
  /** A course chosen with "/" with all its lectures; never together with target. */
  const [wholeCourse, setWholeCourse] = useState<LessonCourse | null>(null);
  /** An order that waits until the admin chooses its course. */
  const [waitingOrder, setWaitingOrder] = useState<Order | null>(null);
  const [plan, setPlan] = useState<BatchPlan | null>(null);
  /** Only a voice-over for one lecture: it has its own panel, where an old one can be written again. */
  const [voiceJob, setVoiceJob] = useState<{ id: number; target: LessonTarget } | null>(null);
  /** Lecture files waiting for an order. */
  const [files, setFiles] = useState<File[]>([]);
  const [draggingFiles, setDraggingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** undefined while loading, null when the request failed. */
  const [history, setHistory] = useState<AiConversation[] | null | undefined>(undefined);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  /** Narrow screens show either the chat or the history. */
  const [showHistory, setShowHistory] = useState(false);
  const [toDelete, setToDelete] = useState<AiConversation | null>(null);
  const [deleting, setDeleting] = useState(false);
  /** Grows when another conversation is opened, so a late answer does not land in the wrong one. */
  const viewRef = useRef(0);
  /** The user went to another page. */
  const leftRef = useRef(false);
  const listenRef = useRef<Listening | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const planRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking, voiceJob?.id]);

  useEffect(() => {
    // The plan is long and is read from its top.
    if (plan) planRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [plan]);

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await aiApi.conversations());
    } catch {
      setHistory((h) => h ?? null);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    leftRef.current = false;
    const chat = readSaved<OpenChat>(chatKey, sessionStorage);
    if (chat) {
      void openConversation(chat);
      setDraft(draft); // Opening a conversation clears the message; the one left here comes back.
    }
    return () => {
      leftRef.current = true;
      viewRef.current++;
      listenRef.current?.stop();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // An unfinished "/" would open the list of lessons by itself.
    writeSaved(draftKey, draft.replace(SLASH, '') || null, sessionStorage);
  }, [draft, draftKey]);

  const say = (text: string, index: number) => {
    if (!hasVoice(language)) {
      setError(t('ai.noVoice'));
      return;
    }
    setSpeakingIndex(index);
    speak(text, language, () => setSpeakingIndex((i) => (i === index ? null : i)));
  };

  const attach = (added: File[]) => {
    const next = addPdfFiles(files, added);
    setError(next.length === files.length && added.length > 0 ? t('ai.batch.onlyPdf') : null);
    setFiles(next);
  };

  /** Finds the course of an order: the one named in the message, the chosen one, the only one, or the one the admin picks from the list. */
  const startOrder = async (order: Order) => {
    const view = viewRef.current;
    const chosen = wholeCourse ?? target?.course;
    setError(null);
    setOpening(true);
    try {
      const courses = await adminApi.lessonCourses();
      if (viewRef.current !== view) return;
      const named = courseInText(courses, order.text);
      const course = named ?? chosen ?? (courses.length === 1 ? courses[0] : undefined);
      if (!course) {
        setWaitingOrder(order);
        setDraft('/');
        return;
      }
      if (chosen && course.id !== chosen.id) {
        setTarget(null);
        setWholeCourse(course);
      }
      if (isVoiceForTarget(order, course.id)) {
        setPlan(null);
        setVoiceJob({ id: Date.now(), target: target! });
        setDraft('');
        return;
      }
      await openPlan(order, course.id);
    } catch (err) {
      if (viewRef.current === view) setError(extractApiError(err));
    } finally {
      if (viewRef.current === view) setOpening(false);
    }
  };

  const isVoiceForTarget = (order: Order, courseId: string): boolean =>
    files.length === 0 &&
    order.commands.join() === 'voice' &&
    target?.course.id === courseId &&
    isLectureSection(target.section.title) &&
    !wantsEveryLecture(order.text) &&
    !lectureNumber(order.text);

  /** Shows what will be made; the work starts only with the button there. */
  const openPlan = async (order: Order, courseId: string) => {
    const view = viewRef.current;
    setWaitingOrder(null);
    setOpening(true);
    try {
      const course = await adminApi.lessonCourse(courseId);
      if (viewRef.current !== view) return;
      const section = lectureSection(course);
      if (!section) {
        setError(t('ai.batch.noLectureSection'));
        return;
      }
      const one = lectureInText(section.lessons, order.text) ?? (wantsEveryLecture(order.text) ? undefined : section.lessons.find((l) => l.id === target?.lesson.id));
      const sources = files.length > 0 ? files : one ? [one] : section.lessons;
      if (sources.length === 0) {
        setError(t('ai.noLectures'));
        return;
      }
      // "1 практика" is the AI practice itself, not one task.
      const wishes = parseWishes(order.text.replace(/\d+\s*(?:практик|pra[ck]ti)\p{L}*/giu, ' '));
      setVoiceJob(null);
      setPlan({ id: Date.now(), course, sources, commands: order.commands, wishes });
      setFiles([]);
      setDraft('');
    } catch (err) {
      if (viewRef.current === view) setError(extractApiError(err));
    } finally {
      if (viewRef.current === view) setOpening(false);
    }
  };

  /** What a panel saved must be in the chosen lecture too, or the next order would work with the old course. */
  const refreshTarget = (course: LessonCourseDetail) => {
    const update = (old: LessonTarget): LessonTarget => {
      if (old.course.id !== course.id) return old;
      const section = course.sections.find((s) => s.id === old.section.id) ?? old.section;
      return { course, section, lesson: section.lessons.find((l) => l.id === old.lesson.id) ?? old.lesson };
    };
    setTarget((old) => old && update(old));
    setVoiceJob((old) => old && { ...old, target: update(old.target) });
  };

  /** Asks the AI and remembers the question until it is answered. */
  const answerOf = async (id: string, asked: AiChatMessage[]): Promise<string> => {
    const reply = aiApi.chat(asked, language, id, target?.lesson.id);
    waitingAnswers.set(id, { messages: asked, reply });
    try {
      return await reply;
    } finally {
      waitingAnswers.delete(id);
    }
  };

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || thinking || opening) return;
    const view = viewRef.current;
    stopSpeaking();
    setSpeakingIndex(null);
    setError(null);
    if (files.length > 0) {
      await startOrder({ commands: parseFilesOrder(question), text: question });
      return;
    }
    const commands = parseOrder(question);
    if (commands) {
      await startOrder({ commands, text: question });
      return;
    }
    const next: AiChatMessage[] = [...messages, { role: 'user', content: question }];
    setMessages(next);
    setDraft('');
    setThinking(true);
    try {
      let id = conversationId;
      if (!id) {
        const created = await aiApi.createConversation(question, language);
        id = created.id;
        setHistory((h) => [created, ...(h ?? [])]);
        if (viewRef.current === view) setConversationId(id);
        // Also when the user has already left the page, but not when they opened another conversation.
        if (viewRef.current === view || (leftRef.current && !readSaved(chatKey, sessionStorage))) writeSaved(chatKey, { id, language }, sessionStorage);
      }
      const reply = await answerOf(id, next);
      if (viewRef.current !== view) return;
      setMessages([...next, { role: 'assistant', content: reply }]);
    } catch (err) {
      if (viewRef.current === view) setError(extractApiError(err));
    } finally {
      if (viewRef.current === view) setThinking(false);
      void loadHistory();
    }
  };

  /** Leaves the open conversation; what was said in it stays in the history. */
  const reset = () => {
    viewRef.current++;
    listenRef.current?.stop();
    stopSpeaking();
    setSpeakingIndex(null);
    setMessages([]);
    setConversationId(null);
    writeSaved(chatKey, null, sessionStorage);
    setOpenedLanguage(null);
    setTarget(null);
    setWholeCourse(null);
    setWaitingOrder(null);
    setVoiceJob(null);
    setPlan(null);
    setFiles([]);
    setDraft('');
    setError(null);
    setThinking(false);
    setOpening(false);
    setShowHistory(false);
  };

  /** A conversation whose last question is still being answered. */
  const showWaiting = async ({ messages: asked, reply }: { messages: AiChatMessage[]; reply: Promise<string> }, view: number) => {
    setMessages(asked);
    setThinking(true);
    try {
      const content = await reply;
      if (viewRef.current === view) setMessages([...asked, { role: 'assistant', content }]);
    } catch (err) {
      if (viewRef.current === view) setError(extractApiError(err));
    } finally {
      if (viewRef.current === view) setThinking(false);
    }
  };

  const openConversation = async (c: OpenChat) => {
    if (c.id === conversationId) {
      setShowHistory(false);
      return;
    }
    reset();
    const view = viewRef.current;
    setConversationId(c.id);
    writeSaved(chatKey, { id: c.id, language: c.language }, sessionStorage);
    setOpenedLanguage(c.language);
    const waiting = waitingAnswers.get(c.id);
    if (waiting) {
      await showWaiting(waiting, view);
      return;
    }
    setOpening(true);
    try {
      const detail = await aiApi.conversation(c.id);
      if (viewRef.current === view) setMessages(detail.messages);
    } catch (err) {
      if (viewRef.current !== view) return;
      setConversationId(null);
      writeSaved(chatKey, null, sessionStorage);
      setError(extractApiError(err));
    } finally {
      if (viewRef.current === view) setOpening(false);
    }
  };

  const deleteConversation = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await aiApi.deleteConversation(toDelete.id);
      setHistory((h) => h?.filter((c) => c.id !== toDelete.id));
      if (toDelete.id === conversationId) reset();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setDeleting(false);
      setToDelete(null);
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
    const view = viewRef.current;
    const session = listen(language, {
      onText: (text) => viewRef.current === view && setDraft(text),
      onDone: (text) => {
        setListening(false);
        listenRef.current = null;
        if (text && viewRef.current === view) void ask(text);
      },
      onError: (reason) => setError(reason === 'not-allowed' ? t('ai.micDenied') : t('ai.micError')),
    });
    if (session) {
      listenRef.current = session;
      setListening(true);
    }
  };

  const slash = listening ? null : draft.match(SLASH);
  const replaceSlash = (text: string) => setDraft((d) => d.replace(SLASH, `$1${text}`));


  return (
    // The page fills the whole window under the header: the negative margins take back the padding of the shell.
    <div className="-mx-4 -my-6 flex h-[calc(100dvh-4rem)] sm:-mx-6 sm:-my-8 lg:-mx-10" style={{ fontFamily: "'Nunito', sans-serif" }}>
        <AssistantSidebar
          history={history}
          currentId={conversationId}
          open={showHistory}
          onBack={() => setShowHistory(false)}
          onNew={() => {
            reset();
            setShowHistory(false);
          }}
          onOpen={(c) => void openConversation(c)}
          onDelete={setToDelete}
        />

        <div className={`${showHistory ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col lg:flex`}>
          {/* Phone only: on a wide screen the history is always on the left. */}
          <div className="px-4 pt-3 lg:hidden">
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <History className="h-4 w-4" /> {t('ai.history')}
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4">
            <div className="mx-auto flex min-h-full max-w-4xl flex-col gap-4 py-4">
            {opening && <Loader2 className="mx-auto mt-6 h-5 w-5 animate-spin text-slate-400" />}
            {messages.length === 0 && !thinking && !opening && !voiceJob && !plan && (
              <div className="m-auto flex w-full max-w-3xl flex-col items-center gap-2 px-5 py-10 text-center">
                <p className="text-xl font-extrabold text-slate-800 dark:text-white">{t('ai.emptyTitle')}</p>
                <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">{canListen ? t('ai.emptyVoice') : t('ai.emptyText')}</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {[t('ai.example1'), t('ai.example2'), t('ai.example3')].map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => void ask(ex)}
                      className="rounded-full bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-200 dark:hover:bg-indigo-500/35"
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
                      : 'rounded-bl-md bg-slate-100 text-slate-800 dark:bg-[#1A2142] dark:text-slate-100'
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
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 text-sm font-bold text-slate-500 dark:bg-[#1A2142] dark:text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin" /> {t('ai.thinking')}
                </div>
              </div>
            )}
            {voiceJob && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {[voiceJob.target.course.title, voiceJob.target.section.title, voiceJob.target.lesson.title].join(' › ')}
                </p>
                <NarrationPanel key={voiceJob.id} lesson={voiceJob.target.lesson} autoLanguage={language} onChanged={refreshTarget} />
              </div>
            )}
            {plan && (
              <div ref={planRef}>
                <LectureBatchPanel
                  key={plan.id}
                  plan={plan}
                  language={language}
                  lessonLanguage={lessonLanguage}
                  onChanged={refreshTarget}
                />
              </div>
            )}
            <div ref={bottomRef} />
            </div>
          </div>

          <div className="mx-auto w-full max-w-4xl px-4 pb-4">

          {error && (
            <p className="mt-2 text-sm font-bold text-rose-600 dark:text-rose-400">{error}</p>
          )}

          {files.length > 0 && (
            <div className="mt-3 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              <Paperclip className="h-4 w-4 shrink-0" />
              <span title={files.map((f) => f.name).join('\n')}>
                {t('ai.batch.files', { n: files.length })}
                {(wholeCourse ?? target?.course) && ` → ${(wholeCourse ?? target?.course)?.title}`}
              </span>
              <button type="button" onClick={() => setFiles([])} aria-label={t('common.remove')} className="rounded p-0.5 hover:bg-emerald-100 dark:hover:bg-emerald-900">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {(target || wholeCourse) && files.length === 0 && (
            <div className="mt-3 flex w-fit items-center gap-2 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
              <FileText className="h-4 w-4 shrink-0" />
              <span>{(target ? [target.course.title, target.section.title, target.lesson.title] : [wholeCourse?.title, t('ai.allLectures')]).join(' › ')}</span>
              <button
                type="button"
                onClick={() => {
                  setTarget(null);
                  setWholeCourse(null);
                }}
                aria-label={t('common.remove')} className="rounded p-0.5 hover:bg-indigo-100 dark:hover:bg-indigo-900">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <QuickOrders disabled={thinking || opening || listening} onOrder={(commands) => void startOrder({ commands, text: '' })} />

          <form
            className={`relative mt-3 flex items-end gap-2 rounded-2xl ${draggingFiles ? 'outline-dashed outline-2 outline-offset-4 outline-indigo-500' : ''}`}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes('Files')) return;
              e.preventDefault();
              setDraggingFiles(true);
            }}
            onDragLeave={() => setDraggingFiles(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingFiles(false);
              void droppedFiles(e.dataTransfer).then(attach, () => setError(t('ai.batch.onlyPdf')));
            }}
            onSubmit={(e) => {
              e.preventDefault();
              void ask(draft);
            }}
          >
            {slash && (
              <SlashLessonMenu
                query={slash[2]}
                onLevelChange={() => replaceSlash('/')}
                onClose={() => {
                  setWaitingOrder(null);
                  replaceSlash('');
                }}
                onPick={(picked) => {
                  setTarget(picked);
                  setWholeCourse(null);
                  replaceSlash('');
                }}
                courseOnly={files.length > 0 || waitingOrder !== null}
                onPickCourse={(picked) => {
                  setWholeCourse(picked);
                  setTarget(null);
                  replaceSlash('');
                  if (waitingOrder) void openPlan(waitingOrder, picked.id);
                }}
              />
            )}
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
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              hidden
              onChange={(e) => {
                attach(Array.from(e.target.files ?? []));
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={thinking || opening}
              aria-label={t('ai.batch.attach')}
              title={t('ai.batch.attach')}
              className="flex h-14 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:text-indigo-300"
            >
              <Paperclip className="h-5 w-5" />
            </button>
            <textarea
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (!SLASH.test(e.target.value)) setWaitingOrder(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void ask(draft);
                }
              }}
              rows={1}
              placeholder={listening ? t('ai.listening') : draggingFiles ? t('ai.batch.dropHere') : files.length > 0 ? t('ai.batch.placeholderFiles') : t('ai.placeholder')}
              className="min-h-14 flex-1 resize-none rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:border-[#2C3866] dark:bg-[#121A33] dark:text-slate-100 dark:focus:ring-indigo-900"
            />
            <button
              type="submit"
              disabled={thinking || opening || !draft.trim()}
              aria-label={t('ai.send')}
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white transition hover:bg-slate-700 disabled:opacity-40 dark:bg-white dark:text-slate-900"
            >
              <Send className="h-5 w-5" />
            </button>
          </form>
          </div>
        </div>

      <ConfirmDialog
        open={toDelete !== null}
        title={t('ai.historyDeleteTitle')}
        message={t('ai.historyDeleteText', { title: toDelete?.title ?? '' })}
        confirmLabel={t('common.delete')}
        isLoading={deleting}
        onConfirm={() => void deleteConversation()}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
};
