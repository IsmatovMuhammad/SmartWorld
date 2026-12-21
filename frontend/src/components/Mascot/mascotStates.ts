/** The snow leopard mascot's name, shown in its greeting. */
export const MASCOT_NAME = 'Барфӣ';

/** Every animation the mascot has. Files live in public/mascot/<state>.webm (and <state>.png as a still). */
export const MASCOT_STATES = [
  'idle',
  'wave',
  'wink',
  'surprise',
  'joy',
  'angry',
  'sad',
  'sleepy',
  'look',
  'victory',
  'dance',
  'talk',
] as const;

export type MascotState = (typeof MASCOT_STATES)[number];

export const mascotVideoSrc = (state: MascotState) => `/mascot/${state}.webm`;
export const mascotImageSrc = (state: MascotState) => `/mascot/${state}.png`;
