import React from 'react';

interface SpeechBubbleProps {
  children: React.ReactNode;
  /** Side the tail points to (towards the speaker). Default 'bottom'. */
  tail?: 'bottom' | 'left' | 'none';
  className?: string;
}

/** A rounded speech bubble with a small tail, in the Nunito font. */
export const SpeechBubble: React.FC<SpeechBubbleProps> = ({ children, tail = 'bottom', className }) => (
  <div
    className={`relative rounded-2xl border-2 border-[#E2E8F0] bg-white px-6 py-4 text-[#4B4B4B] ${className ?? ''}`}
    style={{ fontFamily: "'Nunito', sans-serif" }}
  >
    {children}
    {tail === 'bottom' && (
      <span
        aria-hidden="true"
        className="absolute -bottom-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-[#E2E8F0] bg-white"
      />
    )}
    {tail === 'left' && (
      <span
        aria-hidden="true"
        className="absolute -left-[9px] top-1/2 h-4 w-4 -translate-y-1/2 rotate-45 border-b-2 border-l-2 border-[#E2E8F0] bg-white"
      />
    )}
  </div>
);
