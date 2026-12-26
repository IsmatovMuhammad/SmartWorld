/** The part of right answers that a second and a third star need. */
const TWO_STARS = 0.6;
const THREE_STARS = 0.9;

/** One to three stars for a finished practice. */
export const starsFor = (part: number) => (part >= THREE_STARS ? 3 : part >= TWO_STARS ? 2 : 1);
