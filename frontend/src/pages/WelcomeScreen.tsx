import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Mascot, usePrefersReducedMotion } from '../components/Mascot/Mascot';
import { MASCOT_NAME } from '../components/Mascot/mascotStates';
import { SpeechBubble } from '../components/SpeechBubble';

/** localStorage key with the local date (YYYY-MM-DD) the welcome screen was last shown. */
export const LAST_WELCOME_DATE_KEY = 'lastWelcomeDate';

/** Where the student goes after the welcome screen (their profile / home page). */
const STUDENT_PROFILE_PATH = '/student/dashboard';
/** Inactivity after which the screen moves on by itself (also the fallback when there is no wave video). */
const AUTO_CONTINUE_MS = 4000;
const FADE_MS = 400;

function todayKey(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function wasWelcomedToday(): boolean {
  try {
    return localStorage.getItem(LAST_WELCOME_DATE_KEY) === todayKey();
  } catch {
    return false;
  }
}

function markWelcomedToday() {
  try {
    localStorage.setItem(LAST_WELCOME_DATE_KEY, todayKey());
  } catch {
    // Storage unavailable: the screen may show again, nothing breaks.
  }
}

interface WelcomeScreenProps {
  firstName: string;
  /** Called once the screen has faded out. */
  onDone: () => void;
}

/** Full-screen greeting: the snow leopard waves, says hello, and the student continues. */
export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ firstName, onDone }) => {
  const { t } = useLanguage();
  const still = usePrefersReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const [shown, setShown] = useState(still);
  const leavingRef = useRef(false);

  const leave = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    window.setTimeout(onDone, still ? 0 : FADE_MS);
  }, [onDone, still]);

  // Fade in on mount.
  useEffect(() => {
    if (still) return;
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, [still]);

  // Move on after 4 s without any activity; any input restarts the countdown.
  useEffect(() => {
    let timer = window.setTimeout(leave, AUTO_CONTINUE_MS);
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(leave, AUTO_CONTINUE_MS);
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'];
    events.forEach((e) => window.addEventListener(e, restart, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, restart));
    };
  }, [leave]);

  const visible = shown && !leaving;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-message"
      className="fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col items-center overflow-hidden bg-white px-6 pb-8 pt-6"
      style={{
        fontFamily: "'Nunito', sans-serif",
        opacity: visible ? 1 : 0,
        transition: still ? 'none' : `opacity ${FADE_MS}ms ease`,
      }}
    >
      {/* The leopard in the middle of the screen, greeting bubble above its head. */}
      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-3">
        <SpeechBubble className="max-w-md text-center">
          <p id="welcome-message" className="text-xl font-extrabold leading-snug sm:text-2xl">
            {t('welcome.message', { name: firstName, mascot: MASCOT_NAME })}
          </p>
        </SpeechBubble>

        {/* Waves once; when the wave ends the profile opens. */}
        <Mascot state="wave" size="min(70dvh, 92vw)" loop={false} onEnd={leave} />
      </div>

      <button
        type="button"
        onClick={leave}
        autoFocus
        className="h-14 w-full max-w-sm rounded-[16px] bg-[#6C63FF] text-lg font-extrabold uppercase tracking-wide text-white shadow-[0_8px_20px_-10px_#4F46E5] transition-[transform,box-shadow,background-color] duration-100 hover:bg-[#7F78FF] active:scale-[0.98] active:shadow-none focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6C63FF]/40"
        style={{ fontFamily: "'Nunito', sans-serif" }}
      >
        {t('welcome.continue')}
      </button>
    </div>
  );
};

/**
 * Route wrapper for student pages: on the first visit of the day shows the welcome screen
 * over the app, then opens the student's profile page. Other roles never get here.
 */
export const StudentWelcomeGate: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isStudent = user?.role === 'Student';
  const [open, setOpen] = useState(() => isStudent && !wasWelcomedToday());

  useEffect(() => {
    if (open) markWelcomedToday();
  }, [open]);

  const done = useCallback(() => {
    setOpen(false);
    navigate(STUDENT_PROFILE_PATH, { replace: true });
  }, [navigate]);

  return (
    <>
      <Outlet />
      {open && isStudent && <WelcomeScreen firstName={user?.firstName ?? ''} onDone={done} />}
    </>
  );
};
