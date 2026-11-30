import { PLANET_CONFIG, MEMORIES_LIST } from '../config/memoriesData.js';
import { OPTIONAL_FEATURE_CONTENT } from '../config/optionalFeatures.js';

/** Owner copy — imported, never retyped. */
export const MEMORIES = MEMORIES_LIST.map(({ id, title, thaiSubtitle, quote }) => ({ id, title, thaiSubtitle, quote }));
export const PLANET = PLANET_CONFIG;
export const ENDING = OPTIONAL_FEATURE_CONTENT;

export const PIG_TEXT = 'หาเจอจนได้นะ กลุ่มดาวนี้คือเธอเองแหละไอ่หมู 🐷 เลิกอ้วนได้แล้ววว';
export const PIG_CONSTELLATION_ENABLED = true;

/**
 * Which 3D planet each memory becomes — swap freely when the stories change.
 * Choices (name · meaning live in src/app/scene/planets.js):
 *   'smile' ดาวยิ้มละไม · 'laugh' ดาวเสียงหัวเราะ · 'twin' ดาวคู่โคจร · 'dream' ดาวม่วงนักฝัน · 'wish' ดาวพร 16 ประการ
 */
export const MEMORY_PLANETS = { 1: 'smile', 2: 'laugh', 3: 'twin', 4: 'dream', 5: 'wish' };
/** The hidden pig constellation still turns into a stardust pig head. */
export const PIG_OBJECT = 'pig';

/** One-line cat guide copy (≤ 40 chars). */
export const CAT_LINES = {
  passcode: 'ใส่รหัสลับก่อนนะ ดูในการ์ดเลย',
  hello: 'เมี้ยว! ชั้นจะพาเที่ยวจักรวาลของเธอเอง',
  wrong: 'ยังไม่ใช่น้า ลองอีกที',
  hint: 'ใบ้ให้: วันเกิดคนให้ของขวัญ (วว/ดด/ปป)',
  ribbon: 'ใช้นิ้วลากริบบิ้นเพื่อแกะกล่องเลย',
  warp: 'กดปุ่มกลมข้างล่างค้างไว้ เดี๋ยวพาไปเอง',
  arrive: 'ถึงแล้ว นี่คือท้องฟ้าของเธอ',
  tilt: 'แตะชั้นทีนึง แล้วลองเอียงมือถือดู',
  start: 'แตะดาวเคราะห์ดวงนี้ก่อนนะ',
  trace: 'แตะดาวเคราะห์ดวงไหนก็ได้เลย',
  planets: 'ดาวเคราะห์ 5 ดวงนี้ เก็บความทรงจำไว้',
  spin: 'ลากนิ้วหมุนดูได้นะ',
  idle: 'ดวงต่อไปอยู่ตรงนี้',
  next: 'เหลืออีก {n} ดวงนะ',
  allDone: 'ครบแล้ว! ดูดีๆ นะ…',
  nameTap: 'แตะเพื่อไปต่อ',
  cake: 'อธิษฐานก่อน แล้วเป่าเทียนเลย',
  mic: 'ขอใช้ไมค์แป๊บนึง ไม่ได้อัดเสียงนะ',
  wishes: 'แตะดาวตกดูสิ',
  save: 'เก็บไว้เป็นวอลเปเปอร์ได้นะ',
  meow: 'เมี้ยว!'
};
