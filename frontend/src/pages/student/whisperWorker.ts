// Runs Whisper (a free speech-recognition neural network) inside the browser, in a background
// thread so the page does not freeze. Used for Tajik, which browsers' built-in microphones cannot hear.
// The model is downloaded once (about 80 MB) and then cached by the browser.

import { pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

const MODEL = 'onnx-community/whisper-base';

let transcriber: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

type InMessage = { type: 'load' } | { type: 'transcribe'; audio: Float32Array; language: string };

function load(): Promise<AutomaticSpeechRecognitionPipeline> {
  if (!transcriber) {
    const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
    transcriber = pipeline('automatic-speech-recognition', MODEL, {
      device: hasWebGpu ? 'webgpu' : 'wasm',
      dtype: hasWebGpu ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8',
      progress_callback: (p: { status: string; progress?: number; file?: string }) => {
        if (p.status === 'progress' && typeof p.progress === 'number') {
          self.postMessage({ type: 'progress', file: p.file, progress: p.progress });
        }
      },
    }) as Promise<AutomaticSpeechRecognitionPipeline>;
    transcriber.catch(() => {
      transcriber = null; // allow a retry later
    });
  }
  return transcriber;
}

self.onmessage = async (e: MessageEvent<InMessage>) => {
  const msg = e.data;
  try {
    if (msg.type === 'load') {
      await load();
      self.postMessage({ type: 'ready' });
      return;
    }
    const asr = await load();
    self.postMessage({ type: 'ready' });
    const out = await asr(msg.audio, { language: msg.language, task: 'transcribe' });
    const text = (Array.isArray(out) ? out[0]?.text : out.text) ?? '';
    self.postMessage({ type: 'result', text: text.trim() });
  } catch (err) {
    self.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
