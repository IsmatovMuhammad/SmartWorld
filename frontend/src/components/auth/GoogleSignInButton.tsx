import React, { useEffect, useRef, useState } from 'react';
import { authApi } from '../../lib/axios';

/* Minimal typing for Google Identity Services (https://accounts.google.com/gsi/client). */
interface GoogleCredentialResponse {
  credential: string;
}
interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: 'popup' | 'redirect';
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

const GSI_SRC = 'https://accounts.google.com/gsi/client';
let gsiPromise: Promise<void> | null = null;

function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiPromise) {
    gsiPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gsiPromise = null;
        reject(new Error('Google sign-in script failed to load'));
      };
      document.head.appendChild(script);
    });
  }
  return gsiPromise;
}

// The client ID comes from the backend (Authentication:Google:ClientId), so it is configured in one place.
let clientIdPromise: Promise<string | null> | null = null;
function fetchClientId(): Promise<string | null> {
  if (!clientIdPromise) {
    clientIdPromise = authApi
      .providers()
      .then((p) => p.googleClientId || null)
      .catch(() => {
        clientIdPromise = null;
        return null;
      });
  }
  return clientIdPromise;
}

interface Props {
  onCredential: (credential: string) => void;
  theme: 'light' | 'dark';
  locale: string;
  /** Rendered above the button only when Google sign-in is available (e.g. an "or" divider). */
  divider?: React.ReactNode;
}

/**
 * Google's own "Continue with Google" button. Renders nothing when the server has no Google client ID
 * or the Google script cannot load, so the page works the same without it.
 */
export const GoogleSignInButton: React.FC<Props> = ({ onCredential, theme, locale, divider }) => {
  const [clientId, setClientId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const holderRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;

  useEffect(() => {
    let cancelled = false;
    fetchClientId().then(async (id) => {
      if (!id || cancelled) return;
      try {
        await loadGsi();
        if (cancelled || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: id,
          callback: (res) => callbackRef.current(res.credential),
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        setClientId(id);
        setReady(true);
      } catch {
        /* no Google button */
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const holder = holderRef.current;
    if (!ready || !holder || !window.google) return;
    const draw = () => {
      holder.innerHTML = '';
      window.google!.accounts.id.renderButton(holder, {
        type: 'standard',
        theme: theme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'center',
        width: Math.min(400, Math.max(200, Math.floor(holder.parentElement?.clientWidth ?? 320))),
        locale,
      });
    };
    draw();
    const parent = holder.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return;
    let lastWidth = parent.clientWidth;
    const observer = new ResizeObserver(() => {
      if (Math.abs(parent.clientWidth - lastWidth) > 8) {
        lastWidth = parent.clientWidth;
        draw();
      }
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, [ready, theme, locale, clientId]);

  if (!ready) return null;
  return (
    <>
      {divider}
      <div className="flex w-full justify-center">
        <div ref={holderRef} className="flex min-h-[44px] justify-center [color-scheme:normal]" />
      </div>
    </>
  );
};
