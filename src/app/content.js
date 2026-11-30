import { TEXTS } from '../config/texts.js';

/** Every word on the site comes from src/config/texts.js (Ming edits that file). */
export const MEMORIES = TEXTS.memories.map((m, i) => ({ id: i + 1, title: m.title, thaiSubtitle: m.subtitle, quote: m.quote }));
export const PLANET = {
  planetName: TEXTS.starName, starCaption: TEXTS.starCaption, recipientName: TEXTS.recipientName, age: 16,
  wishTitle: TEXTS.wishTitle, wishBody: TEXTS.wishBody, signature: TEXTS.signature
};
export const ENDING = { finalMessage: TEXTS.letter, shootingStarMessages: TEXTS.shootingStarWishes, secretMessage: TEXTS.secretMessage };

export const PIG_TEXT = TEXTS.pigSecret;
export const PIG_CONSTELLATION_ENABLED = true;

/** Which planet of the solar system each memory lives on (set per memory in texts.js). */
export const MEMORY_PLANETS = Object.fromEntries(TEXTS.memories.map((m, i) => [i + 1, m.planet || 'venus']));
export const UI_TEXT = TEXTS.ui;
export const CHAPTER_TITLES = TEXTS.chapters;
export const CAT_NAME = TEXTS.catName;
/** The hidden pig constellation still turns into a stardust pig head. */
export const PIG_OBJECT = 'pig';

/** One-line cat guide copy (≤ 40 chars). */
export const CAT_LINES = TEXTS.cat;
