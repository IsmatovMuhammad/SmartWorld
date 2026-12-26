import React, { useCallback, useEffect, useState } from 'react';
import { mascotImageSrc, mascotVideoSrc, type MascotState } from './mascotStates';

interface MascotProps {
  state: MascotState;
  /** Height (and width) of the mascot box: pixels, or any CSS length such as '60vh'. */
  size?: number | string;
  /** Repeat the animation. Default true. */
  loop?: boolean;
  /** Called when a non-looping animation finishes playing. */
  onEnd?: () => void;
  className?: string;
}

/** 'video' → <state>.webm, 'image' → <state>.png, 'none' → no file, render nothing. */
type Source = 'video' | 'image' | 'none';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(REDUCED_MOTION_QUERY).matches
      : false,
  );

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = () => setReduced(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

// Which file each state resolved to, so each one is looked up once per page load.
const resolved = new Map<string, Source>();
const keyOf = (state: MascotState, still: boolean) => `${state}|${still ? 'still' : 'motion'}`;

function probeImage(state: MascotState): Promise<Source> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve('image');
    img.onerror = () => resolve('none');
    img.src = mascotImageSrc(state);
  });
}

/** Stops the download: a removed <video> keeps loading, and on slow internet the page's own data waits behind it. */
function stopLoading(video: HTMLVideoElement) {
  video.removeAttribute('src');
  video.load();
}

function probeVideo(state: MascotState, signal: AbortSignal): Promise<Source> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    signal.addEventListener('abort', () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      stopLoading(video);
    });
    video.muted = true;
    video.preload = 'metadata';
    video.onloadedmetadata = () => resolve('video');
    video.onerror = () => resolve(probeImage(state));
    video.src = mascotVideoSrc(state);
  });
}

/**
 * The snow leopard mascot. Plays <state>.webm; if it is missing shows <state>.png;
 * if that is missing too, renders nothing (never throws). With prefers-reduced-motion
 * only the static png is used.
 */
export const Mascot: React.FC<MascotProps> = ({ state, size = 160, loop = true, onEnd, className }) => {
  const still = usePrefersReducedMotion();
  const [source, setSource] = useState<Source | null>(() => resolved.get(keyOf(state, still)) ?? null);

  useEffect(() => {
    const key = keyOf(state, still);
    const known = resolved.get(key);
    setSource(known ?? null);
    if (known) return;
    const controller = new AbortController();
    (still ? probeImage(state) : probeVideo(state, controller.signal)).then((found) => {
      resolved.set(key, found);
      if (!controller.signal.aborted) setSource(found);
    });
    return () => controller.abort();
  }, [state, still]);

  // The same function between renders, or every render would start the video again.
  const attachVideo = useCallback(
    (video: HTMLVideoElement | null) => {
      if (!video) return;
      video.src = mascotVideoSrc(state);
      return () => stopLoading(video);
    },
    [state],
  );

  const fallBack = (to: Source) => {
    resolved.set(keyOf(state, still), to);
    setSource(to);
  };

  if (source === null || source === 'none') return null;

  const style: React.CSSProperties = { height: size, width: 'auto', maxWidth: '100%', objectFit: 'contain' };

  if (source === 'video') {
    return (
      <video
        key={state}
        ref={attachVideo}
        className={className}
        style={style}
        autoPlay
        muted
        playsInline
        loop={loop}
        aria-hidden="true"
        onEnded={() => {
          if (!loop) onEnd?.();
        }}
        onError={() => fallBack('image')}
      />
    );
  }

  return (
    <img
      key={state}
      src={mascotImageSrc(state)}
      alt=""
      aria-hidden="true"
      className={className}
      style={style}
      onError={() => fallBack('none')}
    />
  );
};
