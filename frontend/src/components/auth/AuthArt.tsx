import React from 'react';

/* Decorative artwork for the sign-in screen. Pure SVG, no image files. */

// Coarse world map: every '#' becomes one dot.
const WORLD = [
  '        ####  ######            ##  #######################     ',
  '   ##################         #### ############################ ',
  '  ####################       ##  ###############################',
  '   #################           ################################ ',
  '     ##############          ##################################',
  '      ###########            ############################# ##  ',
  '       #########              ###########################      ',
  '        #####                ####  ####################   #    ',
  '         ###                ########  ############ ####        ',
  '          ###               ##########  #########  ##          ',
  '           ######           ###########   ######    #  #       ',
  '            ########         ##########     ###       ##       ',
  '            #########         ########       #        ###      ',
  '             #######           ######                 ####     ',
  '              #####            #####                ########   ',
  '              ####              ###                 ########   ',
  '              ###               ##                    ####     ',
  '              ##                                         #     ',
  '              #                                                ',
];

const WORLD_DOTS = WORLD.flatMap((row, y) =>
  [...row].flatMap((ch, x) => (ch === '#' ? [[x, y] as const] : [])),
);

export const WorldMapDots: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="-1 -1 66 21" className={className} aria-hidden="true" fill="currentColor">
    {WORLD_DOTS.map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r={0.26} />
    ))}
  </svg>
);

export const StudyIllustration: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 420 300" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="sw-globe" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#93C5FD" />
        <stop offset="45%" stopColor="#3B82F6" />
        <stop offset="100%" stopColor="#1E1B4B" />
      </radialGradient>
      <linearGradient id="sw-land" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.55" />
      </linearGradient>
      <linearGradient id="sw-orbit" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#A78BFA" stopOpacity="0" />
        <stop offset="50%" stopColor="#A78BFA" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.1" />
      </linearGradient>
      <linearGradient id="sw-book1" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="100%" stopColor="#2563EB" />
      </linearGradient>
      <linearGradient id="sw-book2" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#A78BFA" />
        <stop offset="100%" stopColor="#6D28D9" />
      </linearGradient>
      <linearGradient id="sw-cap" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#334155" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
      <radialGradient id="sw-shadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#6366F1" stopOpacity="0.2" />
        <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
      </radialGradient>
      <clipPath id="sw-globe-clip">
        <circle cx="285" cy="128" r="88" />
      </clipPath>
    </defs>

    {/* floor glow */}
    <ellipse cx="220" cy="272" rx="190" ry="26" fill="url(#sw-shadow)" />

    {/* orbit — back half */}
    <ellipse cx="240" cy="200" rx="190" ry="48" fill="none" stroke="url(#sw-orbit)" strokeWidth="2.5" opacity="0.55" transform="rotate(-8 240 200)" />

    {/* globe */}
    <circle cx="285" cy="128" r="94" fill="#3B82F6" opacity="0.18" />
    <circle cx="285" cy="128" r="88" fill="url(#sw-globe)" />
    <g clipPath="url(#sw-globe-clip)" fill="url(#sw-land)">
      <path d="M205 70c18-14 40-16 52-8 10 6 4 18 14 24 12 8 8 24-6 28-12 4-14 18-26 20-14 2-22-10-30-22-8-12-16-30-4-42z" />
      <path d="M262 140c14-4 30 2 34 16 4 14-2 30-10 44-6 10-18 12-22 2-4-10-12-20-12-34 0-14 0-24 10-28z" />
      <path d="M300 52c20-8 46-2 62 12 10 10 14 26 4 32-12 6-24-2-36 4-12 6-28 2-34-10-6-12-8-32 4-38z" />
      <path d="M330 150c12-2 26 6 28 18 2 10-8 18-20 18s-18-8-18-18c0-10 2-16 10-18z" />
    </g>
    <circle cx="285" cy="128" r="88" fill="none" stroke="#BFDBFE" strokeOpacity="0.35" />
    <ellipse cx="252" cy="82" rx="32" ry="18" fill="#fff" opacity="0.25" transform="rotate(-30 252 82)" />

    {/* bottom book */}
    <rect x="62" y="226" width="200" height="36" rx="6" fill="url(#sw-book1)" />
    <rect x="72" y="232" width="182" height="8" rx="3" fill="#EFF6FF" opacity="0.9" />
    <rect x="62" y="252" width="200" height="10" rx="4" fill="#1D4ED8" />

    {/* top book */}
    <rect x="80" y="192" width="172" height="36" rx="6" fill="url(#sw-book2)" />
    <rect x="90" y="198" width="154" height="8" rx="3" fill="#F5F3FF" opacity="0.9" />
    <rect x="80" y="218" width="172" height="10" rx="4" fill="#5B21B6" />

    {/* graduation cap */}
    <path d="M122 166v18c0 10 22 16 44 16s44-6 44-16v-18z" fill="url(#sw-cap)" />
    <polygon points="166,132 250,160 166,188 82,160" fill="url(#sw-cap)" />
    <polygon points="166,132 250,160 166,188 82,160" fill="none" stroke="#475569" strokeWidth="1" />
    <circle cx="166" cy="160" r="4" fill="#F59E0B" />
    <path d="M166 160 L232 172 L234 196" fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M228 194h12l-2 20h-8z" fill="#FBBF24" />

    {/* orbit — front arc */}
    <path d="M52 214 C 110 262, 330 252, 426 176" fill="none" stroke="url(#sw-orbit)" strokeWidth="3" strokeLinecap="round" transform="rotate(-8 240 200)" />
    <circle cx="410" cy="170" r="4" fill="#C4B5FD" />
  </svg>
);

/** Faint landmarks (Eiffel tower, Big Ben, Colosseum) for the bottom edge. */
export const Skyline: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 600 140" className={className} aria-hidden="true" fill="currentColor" preserveAspectRatio="xMidYMax meet">
    {/* Eiffel tower */}
    <path d="M118 140 L136 92 L140 60 L145 20 L147 4 L149 20 L154 60 L158 92 L176 140 H164 C160 124 154 116 147 116 C140 116 134 124 130 140 Z" />
    <rect x="133" y="88" width="28" height="4" />
    <rect x="138" y="58" width="18" height="3" />
    {/* Big Ben */}
    <rect x="268" y="52" width="26" height="88" />
    <rect x="264" y="48" width="34" height="8" />
    <circle cx="281" cy="68" r="7" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.6" />
    <path d="M266 48 L281 14 L296 48 Z" />
    <rect x="279" y="4" width="4" height="12" />
    <rect x="236" y="96" width="32" height="44" />
    <rect x="294" y="104" width="24" height="36" />
    {/* Colosseum (arches cut out with a mask so they show the background) */}
    <mask id="sw-colosseum">
      <rect x="390" y="70" width="160" height="80" fill="#fff" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} fill="#000">
          <rect x={410 + i * 21} y={100} width="10" height="14" rx="5" />
          <rect x={410 + i * 21} y={120} width="10" height="20" rx="5" />
        </g>
      ))}
    </mask>
    <path d="M400 140 V92 C430 80 500 78 540 88 V140 Z" mask="url(#sw-colosseum)" />
  </svg>
);
