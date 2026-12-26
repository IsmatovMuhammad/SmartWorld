import { useEffect, useRef, useState } from 'react';
import { playRecording, readAloud, readingTime, toRecordings, type ReadingLanguage, type Recording } from '../../lib/voice';
import { tutorApi } from '../../lib/api';
import type { LessonExample } from '../../types';
import { usePrefersReducedMotion } from '../Mascot/Mascot';

/** Milliseconds per letter inside a word. The words themselves come at the pace of the explanation. */
const FASTEST = 15;
const TYPING = 90;
/** The pause between two steps. */
const BREATH = 600;

/**
 * Where the hand is when the explanation has got to letter `at`: the word that starts there is typed at a normal speed,
 * then the hand waits for the next one. Typing single letters over a long explanation would look frozen.
 */
function handAt(code: string, at: number, perLetter: number) {
  const whole = Math.floor(at);
  if (perLetter <= TYPING) return whole;
  const start = Math.max(code.lastIndexOf(' ', whole), code.lastIndexOf('\n', whole)) + 1;
  const length = code.slice(start).search(/\s|$/);
  return Math.max(whole, start + Math.min(length, Math.floor(((at - start) * perLetter) / TYPING)));
}

/** How many letters of the code are on the screen when the step is written. */
function endOf(example: LessonExample, step: number) {
  if (step < 0) return 0;
  if (step >= example.steps.length - 1) return example.code.length;
  return example.code.split('\n').slice(0, example.steps[step].lastLine).join('\n').length;
}

/**
 * Plays the example like a lesson at the board: step by step the code is typed letter by letter while a voice explains
 * it. A step is over when both the typing and the voice are done. Nothing is recorded: it runs on the saved text.
 */
export function useExamplePlayback(example: LessonExample | null, onFinish: () => void) {
  const reducedMotion = usePrefersReducedMotion();
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [spoken, setSpoken] = useState(false);
  const [finished, setFinished] = useState(false);
  const [rate, setRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [noVoice, setNoVoice] = useState(false);
  /** The neural voice, a part for each step: undefined while it is being loaded, null when there is none. */
  const [voices, setVoices] = useState<Recording[] | null | undefined>(undefined);
  /** Counts the times a step was opened: opening the same step again explains it again. */
  const [take, setTake] = useState(0);
  /** Where the explanation was paused (a second of the recording, or a piece of the text), and in which take. */
  const paused = useRef({ take: 0, at: 0 });
  const typedRef = useRef(0);
  typedRef.current = typed;

  const language = (example?.language ?? 'ru') as ReadingLanguage;
  const end = example ? endOf(example, step) : 0;

  const openStep = (index: number) => {
    setTake((n) => n + 1);
    setSpoken(false);
    setStep(index);
  };

  const restart = () => {
    openStep(0);
    setTyped(0);
    setFinished(false);
    setPlaying(true);
  };

  // The lesson starts by itself as soon as the example is here.
  useEffect(() => {
    if (example) setPlaying(true);
  }, [example]);

  useEffect(() => {
    if (!example) return;
    let closed = false;
    let url: string | undefined;
    tutorApi
      .exampleVoice(example.lessonId, example.language)
      .then((wav) => toRecordings(wav, example.steps.map((s) => s.text)))
      .then((parts) => {
        url = parts[0]?.url;
        if (closed && url) URL.revokeObjectURL(url);
        else setVoices(parts);
      })
      // The AI's limit is used up or it is busy: the computer's own voice reads.
      .catch(() => !closed && setVoices(null));
    return () => {
      closed = true;
      setVoices(undefined);
      if (url) URL.revokeObjectURL(url);
    };
  }, [example]);

  const voice = voices && voices[step];
  /** The voice is still being made. Nothing is typed meanwhile, so that code and voice go together. */
  const preparing = !!example && voice === undefined && !muted;

  // The voice.
  useEffect(() => {
    if (!example || !playing || spoken || preparing) return;
    const from = paused.current.take === take ? paused.current.at : 0;
    const reading = voice ? playRecording(voice, {
      from,
      rate,
      muted,
      onEnd: () => setSpoken(true),
      onBlocked: () => setPlaying(false),
    }) : readAloud(example.steps[step].text, language, {
      from,
      rate,
      muted,
      onEnd: () => setSpoken(true),
      onNoVoice: () => setNoVoice(true),
    });
    return () => {
      paused.current = { take, at: reading.stop() };
    };
  }, [example, playing, spoken, step, take, rate, muted, language, voice, preparing]);

  // The typing. Counted from the clock, so a slow computer or a hidden tab does not fall behind.
  useEffect(() => {
    if (!example || !playing || preparing || typedRef.current >= end) return;
    if (reducedMotion) {
      setTyped(end);
      return;
    }
    const from = typedRef.current;
    const letters = end - Math.min(from, endOf(example, step - 1));
    const explained = voice ? (voice.to - voice.from) * 1000 : readingTime(example.steps[step].text);
    const perLetter = Math.max(FASTEST, (explained * 0.8) / letters) / rate;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const now = Math.min(end, handAt(example.code, from + (Date.now() - startedAt) / perLetter, perLetter));
      setTyped(now);
      if (now >= end) window.clearInterval(timer);
    }, 30);
    return () => window.clearInterval(timer);
  }, [example, playing, step, take, end, rate, reducedMotion, voice, preparing]);

  // Both done: the next step, or the end.
  const written = typed >= end;
  const finish = useRef(onFinish);
  finish.current = onFinish;
  useEffect(() => {
    if (!example || !playing || !spoken || !written) return;
    const timer = window.setTimeout(() => {
      if (step < example.steps.length - 1) {
        openStep(step + 1);
        return;
      }
      setPlaying(false);
      setFinished(true);
      finish.current();
    }, BREATH);
    return () => window.clearTimeout(timer);
  }, [example, playing, spoken, written, step]);

  return {
    step,
    typed,
    playing,
    finished,
    rate,
    muted,
    noVoice,
    preparing,
    language,
    setRate,
    setMuted,
    pause: () => setPlaying(false),
    /** Continues; after the end starts again from an empty board. */
    play: () => (finished ? restart() : setPlaying(true)),
    restart,
    /** Jumps to a step. Code that is already written stays on the board. */
    goTo: (index: number) => {
      if (!example) return;
      openStep(index);
      setFinished(false);
      setTyped((now) => Math.max(now, endOf(example, playing ? index - 1 : index)));
    },
    /** Shows the whole code at once and stops. */
    showAll: () => {
      if (!example) return;
      setPlaying(false);
      setTyped(example.code.length);
    },
  };
}
