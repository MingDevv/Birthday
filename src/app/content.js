import { PLANET_CONFIG, MEMORIES_LIST } from '../config/memoriesData.js';
import { OPTIONAL_FEATURE_CONTENT } from '../config/optionalFeatures.js';

/** Owner copy — imported, never retyped. */
export const MEMORIES = MEMORIES_LIST.map(({ id, title, thaiSubtitle, quote }) => ({ id, title, thaiSubtitle, quote }));
export const PLANET = PLANET_CONFIG;
export const ENDING = OPTIONAL_FEATURE_CONTENT;

export const PIG_TEXT = 'หาเจอจนได้! กลุ่มดาวลับนี้คือเธอเองแหละไอ่หมู 🐷 เลิกอ้วนได้แล้ววว';
export const PIG_CONSTELLATION_ENABLED = true;

/**
 * Which planet of the solar system each memory lives on — swap freely when the stories change.
 * Choices (name · meaning live in src/app/scene/solarSystem.js): 'venus' · 'earth' · 'mars' · 'jupiter' · 'saturn'
 */
export const MEMORY_PLANETS = { 1: 'venus', 2: 'earth', 3: 'mars', 4: 'jupiter', 5: 'saturn' };
/** The hidden pig constellation still turns into a stardust pig head. */
export const PIG_OBJECT = 'pig';

/** One-line cat guide copy (≤ 40 chars). */
export const CAT_LINES = {
  passcode: 'ใส่รหัสลับก่อนน้า',
  hello: 'เมี้ยว~ ชั้นชื่อเจ้าหมูน้อยย',
  hello2: 'วันนี้ชั้นจะพาเธอเที่ยวอวกาศเองนะ',
  wrong: 'อุ๊ย ยังไม่ถูกน้า ลองใหม่อีกที',
  hint: 'ใบ้ให้: วันเกิดของคนให้ของขวัญนะ',
  ribbon: 'ลากริบบิ้นเบาๆ แกะกล่องได้เลย',
  warp: 'กดปุ่มกลมค้างไว้ แล้วไปกันเลย!',
  arrive: 'ถึงแล้ว~ นี่คือท้องฟ้าของเธอนะ',
  tilt: 'ลองเอียงมือถือดูสิ ฟ้าขยับตามด้วย',
  start: 'เริ่มจากดวงนี้ก่อนน้า แตะเลย',
  trace: 'เลือกดวงไหนก็ได้ แตะเลย',
  planets: 'ตรงกลางคือหัวใจ ส่องแสงแทนดวงอาทิตย์',
  planets2: 'ดาวแต่ละดวงเก็บเรื่องของเราไว้คนละเรื่อง',
  spin: 'ลากนิ้วหมุนดาวเล่นได้นะ',
  idle: 'ดวงต่อไปอยู่ตรงนี้เอง',
  next: 'อีก {n} ดวง สู้ๆ น้า',
  allDone: 'ครบทุกดวงแล้ว เก่งมากเลย~',
  nameTap: 'แตะเพื่อไปต่อ',
  cake: 'หลับตาอธิษฐานก่อน แล้วเป่าเทียนเลย',
  mic: 'ขอยืมไมค์แป๊บนะ ไม่ได้อัดเสียงน้า',
  wishes: 'มีดาวตกด้วย! แตะดูสิ',
  save: 'เก็บไว้เป็นวอลเปเปอร์ได้นะ',
  meow: 'เมี้ยว~',
  galaxy: 'นี่คือกาแล็กซีของข้าวหอมเลยนะ',
  bye: 'บ๊ายบาย~ ปีหน้ามาเที่ยวกันอีกนะ',
  fireworks: 'แตะตรงไหนก็ได้ จุดพลุให้ตัวเองเลย'
};
