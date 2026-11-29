import { PLANET_CONFIG, MEMORIES_LIST } from '../config/memoriesData.js';
import { OPTIONAL_FEATURE_CONTENT } from '../config/optionalFeatures.js';

/** Owner copy — imported, never retyped. */
export const MEMORIES = MEMORIES_LIST.map(({ id, title, thaiSubtitle, quote }) => ({ id, title, thaiSubtitle, quote }));
export const PLANET = PLANET_CONFIG;
export const ENDING = OPTIONAL_FEATURE_CONTENT;

export const PIG_TEXT = 'หาเจอจนได้นะ กลุ่มดาวนี้คือเธอเองแหละไอ่หมู 🐷 เลิกอ้วนได้แล้ววว';
export const PIG_CONSTELLATION_ENABLED = true;

/**
 * Which 3D sculpture each memory star turns into — swap freely when the stories change.
 * Choices: 'pig' หัวหมูยิ้ม · 'mic' ไมค์ + 555 · 'school' ตึกโรงเรียน + รอยเท้าเดินหนี
 *          'cozy' หมอนม่วง + ผีจิ๋ว + π · 'sixteen' เลข 16 + มงกุฎดาว
 */
export const MEMORY_OBJECTS = { 1: 'pig', 2: 'mic', 3: 'school', 4: 'cozy', 5: 'sixteen' };
export const PIG_OBJECT = 'pig';

/** One-line cat guide copy (≤ 40 chars). */
export const CAT_LINES = {
  passcode: 'ใส่รหัสลับก่อนนะ ดูในการ์ดเลย',
  wrong: 'ยังไม่ใช่น้า ลองอีกที',
  hint: 'ใบ้ให้: วันเกิดคนให้ของขวัญ (วว/ดด/ปป)',
  ribbon: 'ลากริบบิ้นแกะกล่องเลย',
  warp: 'กดค้างไว้ เดี๋ยวพาไปเอง',
  arrive: 'ถึงแล้ว นี่คือท้องฟ้าของเธอ',
  tilt: 'แตะชั้นทีนึง แล้วลองเอียงมือถือดู',
  start: 'แตะดาวดวงนี้ก่อนนะ',
  trace: 'แตะดาวที่กะพริบดูสิ',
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
