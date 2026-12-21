// Microphone -> text with Whisper running in the browser (see whisperWorker.ts).
// Press start to record, stop to transcribe. Recording also stops by itself after MAX_SECONDS.

import { useCallback, useEffect, useRef, useState } from 'react';

export type WhisperState = 'idle' | 'loading' | 'recording' | 'transcribing';

const MAX_SECONDS = 15;
const SAMPLE_RATE = 16000;

/** Decodes recorded audio and resamples it to 16 kHz mono, which Whisper expects. */
async function toWhisperAudio(blob: Blob): Promise<Float32Array> {
  const data = await blob.arrayBuffer();
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(data);
    const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * SAMPLE_RATE), SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0);
  } finally {
    void ctx.close();
  }
}

export function useWhisper(onText: (text: string) => void, onError: (message: string) => void) {
  const [state, setState] = useState<WhisperState>('idle');
  const [progress, setProgress] = useState(0);
  const workerRef = useRef<Worker | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const fileProgress = useRef<Record<string, number>>({});
  const callbacks = useRef({ onText, onError });
  callbacks.current = { onText, onError };

  const worker = useCallback(() => {
    if (!workerRef.current) {
      const w = new Worker(new URL('./whisperWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent) => {
        const msg = e.data as { type: string; progress?: number; file?: string; text?: string; message?: string };
        if (msg.type === 'progress' && msg.file) {
          fileProgress.current[msg.file] = msg.progress ?? 0;
          const values = Object.values(fileProgress.current);
          setProgress(Math.round(values.reduce((a, b) => a + b, 0) / values.length));
        } else if (msg.type === 'ready') {
          setState((s) => (s === 'loading' ? 'idle' : s));
        } else if (msg.type === 'result') {
          setState('idle');
          if (msg.text) callbacks.current.onText(msg.text);
        } else if (msg.type === 'error') {
          setState('idle');
          callbacks.current.onError(msg.message ?? 'error');
        }
      };
      workerRef.current = w;
    }
    return workerRef.current;
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
      workerRef.current?.terminate();
    },
    [],
  );

  const stop = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }, []);

  const start = useCallback(
    async (language: string) => {
      if (state === 'recording') return stop();
      if (state === 'transcribing') return;
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        callbacks.current.onError('mic-denied');
        return;
      }
      // Start downloading the model while the student speaks (only the first time it takes long).
      worker().postMessage({ type: 'load' });
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        recorderRef.current = null;
        if (!chunks.length) {
          setState('idle');
          return;
        }
        setState('transcribing');
        try {
          const audio = await toWhisperAudio(new Blob(chunks, { type: recorder.mimeType }));
          worker().postMessage({ type: 'transcribe', audio, language }, [audio.buffer]);
        } catch (err) {
          setState('idle');
          callbacks.current.onError(err instanceof Error ? err.message : String(err));
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setState('recording');
      timerRef.current = window.setTimeout(stop, MAX_SECONDS * 1000);
    },
    [state, stop, worker],
  );

  /** Downloads the model in advance (for example when the student picks Tajik). */
  const preload = useCallback(() => {
    setState((s) => (s === 'idle' ? 'loading' : s));
    worker().postMessage({ type: 'load' });
  }, [worker]);

  return { state, progress, start, stop, preload };
}
