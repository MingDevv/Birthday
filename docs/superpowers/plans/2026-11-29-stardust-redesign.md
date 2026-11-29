# Stardust Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild Khao Hom's birthday site as a 7-chapter story told by one morphing stardust particle system in the pastel "B" theme, smooth on iPhones.

**Architecture:** A new app under `src/app/` replaces the old `src/main.js`. One `THREE.Points` "stardust" object morphs between shapes produced by pure functions in `src/app/stardust/shapes.js`; full-screen shaders handle the nebula backdrop, warp tunnel and supernova. Each chapter is a module with `run(ctx) → Promise` driven by a director, while HTML overlays carry the text. Pure logic (warp physics, tracing, blow detection, sky math, passcode, progress) lives in small files with Vitest tests. Visuals are verified with a Playwright screenshot/fps script and on a real iPhone 15.

**Tech Stack:** Three.js 0.169, Vite 6, GSAP 3, Vitest + jsdom (new dev deps), Playwright (existing), self-hosted Mali font.

**Spec:** `docs/superpowers/specs/2026-11-29-stardust-redesign-design.md`

## Global Constraints

- Branch `redesign-stardust`; never push to `main` (push to main auto-deploys the live site). Merging is Ming's call after the iPhone test.
- Owner copy is imported from `src/config/memoriesData.js` and `src/config/optionalFeatures.js`, never retyped. Memory 5 quote stays exactly `มีความสุขมากๆนะไอ่อ้วนน💗`.
- `secretMessage` becomes exactly `จักรวาลนี้มีคนดูได้คนเดียว คือเธอ`.
- Pig constellation text: exactly `หาเจอจนได้นะ กลุ่มดาวนี้คือเธอเองแหละไอ่หมู 🐷 เลิกอ้วนได้แล้ววว`, behind config switch `PIG_CONSTELLATION_ENABLED`.
- Star name everywhere: `PLANET_CONFIG.planetName` (= `ดาวลูกหมู-001`).
- Passcode `040953`; after 3 wrong tries the cat says `ใบ้ให้: วันเกิดคนให้ของขวัญ (วว/ดด/ปป)`.
- Palette (theme B): bg `#120a2e` → `#3a1f6b` → `#b5649c` → `#f3b3c4`; dust `#c9b6ff #ffb8dc #ff9ccf #a9d4ff #e7d9ff`; warm core/flames `#ffe2b8 #ffd0a0`.
- Font: Mali 500/700, self-hosted in `public/fonts/` (OFL). No IBM Plex, no Google Fonts link.
- Particle counts: low 25 000 / medium 50 000 / high 100 000 / ultra 100 000. Phone pixel ratio ≤ 1.5. Bloom only on high/ultra.
- Target: 60 fps on iPhone 11-class, ≥ 50 fps in warp and supernova; first paint of chapter 1 < 3 s on 4G.
- Khao Hom uses an iPhone: nothing may depend on vibration; DeviceOrientation needs `requestPermission()`; mic needs HTTPS.
- No full-screen white flash anywhere; flashes are pink (`#ffbee1`-ish) and ≤ 0.35 alpha.
- `prefers-reduced-motion`: warp shortened, no screen shake, no flashes.
- No permanent UI except one mute button. Guide lines are one line, spoken by the cat.
- Browser storage only via `src/app/core/progress.js` (try/catch); site must work when storage throws.
- Certificate sky: 20:00 local (13:00 UTC) on 13 Jan 2011 over Chiang Rai (lat 19.9105, lon 99.8406), image 1170×2532.
- No copyrighted assets; all sound synthesized or the existing BGM.

## Review Focus

1. **Mic or motion permission denied / unavailable (LINE, IG, camera in-app browsers)** → chapter still completes via hold/drag. Test in Task 11 (`blow chapter completes with hold when getUserMedia rejects`) and Task 4 (`tilt falls back to drag when permission denied`).
2. **Phone locked or tab backgrounded mid-animation (huge `dt` on resume)** → nothing jumps or skips a chapter; `dt` is clamped to 0.1 s. Test in Task 8 (`stepWarp clamps dt`) and Task 1 (`loop clamps dt`).
3. **Double taps / taps during a transition** → director never advances twice and never runs two chapters. Test in Task 1 (`director ignores advance while busy`).
4. **Storage blocked (private mode)** → passcode is asked again, replay menu hidden, nothing throws. Test in Task 1 (`progress survives throwing storage`).
5. **Rotation / resize mid-chapter (portrait ↔ landscape, desktop)** → camera aspect and the stardust shape scale fit the shorter side. Test in Task 1 (`fitScale uses shorter side`).

---

## File Structure

```
index.html                         → entry points to /src/app/main.js, Mali @font-face, no old loader
public/fonts/Mali-Medium.ttf, Mali-Bold.ttf   (new, OFL)
src/config/memoriesData.js, optionalFeatures.js   (kept; secretMessage + pig text edited)
src/app/
  main.js                 boot: renderer, ctx, director, loop
  theme.js                palette + css vars
  content.js              re-exports owner copy, pig text, flags
  core/flags.js           query flags (?ch, ?skipgate, ?tier, ?fps, ?nomic)
  core/director.js        chapter state machine
  core/progress.js        unlocked/finished flags, safe storage
  core/loop.js            rAF loop, dt clamp, onFrame subscriptions
  core/viewport.js        resize, pixel ratio, fitScale
  stardust/rng.js         seeded RNG
  stardust/shapes.js      pure shape generators
  stardust/stardust.js    GPU points + morph
  stardust/textPoints.js  alpha-mask → points (pure) + canvas rasterizer (browser)
  scene/backdrop.js       nebula shader, bg stars, bokeh, parallax
  scene/tilt.js           gyro/drag parallax input
  scene/warpTunnel.js     full-screen warp shader
  scene/supernova.js      full-screen shockwave shader
  scene/catGuide.js       wraps src/scene/cuteCat.js + helmet + behaviours
  ui/ui.js                overlay root, cat bubble, hold button, text writer, mute
  ui/ui.css
  audio/sfx.js            new synthesized sfx on top of src/audio/soundManager.js
  audio/blow.js           mic → blow detector
  logic/warp.js           pure warp physics
  logic/passcode.js       pure passcode checker
  logic/tracer.js         pure constellation tracer
  logic/taps.js           pure N-tap counter
  logic/skyMath.js        pure astronomy for certificate
  data/constellations.js  5 memories + pig: trace stars + drawing polylines
  chapters/ch1Gift.js … ch7Ending.js
  ending/certificate.js   1170×2532 canvas render + share/download
  ending/replayMenu.js
tests/*.test.js           Vitest
scripts/qa-v2.mjs         Playwright screenshots + fps
```

Kept from old code: `src/scene/cuteCat.js`, `src/audio/soundManager.js`, `src/core/quality.js`, `public/data/birth-sky.json`, `public/audio/velika-official-audio.mp3`. Everything else under `src/` is deleted in Task 13.

### Shared interfaces (every task may rely on these)

```js
// ctx passed to every chapter
{ renderer, scene, camera,                 // THREE objects from main.js
  tier,                                    // 'low'|'medium'|'high'|'ultra'
  reducedMotion, flags,                    // boolean, Flags from core/flags.js
  stardust, backdrop, cat, ui, sfx,        // from their tasks
  progress, loop }                         // core/progress.js, core/loop.js
// a chapter
{ id: 1..7, run(ctx): Promise<void>, dispose(): void }
```

---

### Task 1: App skeleton, director, loop, progress, flags

**Files:**
- Modify: `package.json` (add devDeps `vitest`, `jsdom`; scripts `"test": "vitest run"`, `"qa:v2": "node scripts/qa-v2.mjs"`), `index.html`
- Create: `src/app/main.js`, `src/app/theme.js`, `src/app/core/{flags,director,progress,loop,viewport}.js`, `public/fonts/Mali-Medium.ttf`, `public/fonts/Mali-Bold.ttf`
- Test: `tests/core.test.js`

**Interfaces:**
- Produces:
  - `parseFlags(search: string) → { ch: 1..7|null, skipGate: boolean, tier: string|null, fps: boolean, noMic: boolean }`
  - `createDirector({ chapters: Chapter[], ctx }) → { start(from=1): Promise<void>, goTo(n): Promise<void>, get current(): number, get busy(): boolean }`. Runs chapters in order. `goTo` while `busy` returns the in-flight promise and does nothing else. Calls `dispose()` of each chapter after its `run` resolves.
  - `createProgress(storage = globalThis.localStorage) → { unlocked: boolean, finished: boolean, setUnlocked(), setFinished(), reset() }`. Every storage access is in try/catch. Keys `khaohom.v2.unlocked`, `khaohom.v2.finished`.
  - `createLoop({ renderer, scene, camera }) → { onFrame(fn(dt, t)) → unsubscribe, start(), stop() }`, with `dt` clamped to ≤ 0.1 s.
  - `fitScale(width, height) → number`, the world scale such that a unit-radius shape fills 80 % of the shorter side at camera z = 10, fov 50.
  - `PALETTE` and `applyCssVars()` in `theme.js`.

- [ ] **Step 1: Install dev deps and fonts**

Run: `npm i -D vitest@2 jsdom@25 && curl -fL -o public/fonts/Mali-Medium.ttf https://github.com/google/fonts/raw/main/ofl/mali/Mali-Medium.ttf && curl -fL -o public/fonts/Mali-Bold.ttf https://github.com/google/fonts/raw/main/ofl/mali/Mali-Bold.ttf`
Expected: both TTFs are > 100 KB.

- [ ] **Step 2: Write failing tests** in `tests/core.test.js`:
  - `parseFlags('?ch=4&skipgate=1&tier=low')` → `{ ch: 4, skipGate: true, tier: 'low', fps: false, noMic: false }`, and `parseFlags('?ch=9').ch === null`.
  - `director runs chapters in order`: three fake chapters push their ids into an array; after `start()` the array is `[1,2,3]` and each `dispose` was called once.
  - `director ignores advance while busy`: calling `goTo(3)` twice in the same tick runs chapter 3 once.
  - `director start(from)`: `start(2)` runs only `[2,3]`.
  - `progress survives throwing storage`: a storage whose `getItem` and `setItem` throw gives `unlocked === false`, and `setUnlocked()` does not throw.
  - `progress persists`: with a Map-backed storage, `setFinished()` then a new `createProgress(same)` has `finished === true`.
  - `loop clamps dt`: export `clampDt(seconds)`; `clampDt(5) === 0.1` and `clampDt(0.016) === 0.016`.
  - `fitScale uses shorter side`: `fitScale(390, 844) === fitScale(844, 390)`.

- [ ] **Step 3: Run tests, expect FAIL** — `npm test`, failing with module not found.

- [ ] **Step 4: Implement the core modules and `main.js`.**
  - Renderer: `antialias: false`, pixel ratio `min(devicePixelRatio, tier cap)` with caps 1/1.35/1.5/2 for low/medium/high/ultra; on phones cap at 1.5.
  - Tier comes from `getQualityConfig()` in `src/core/quality.js`, then `createFrameGovernor` handles auto-downgrade.
  - If no WebGL: show a centred Mali line `เปิดในเบราว์เซอร์ Safari หรือ Chrome นะ` on the theme gradient.
  - `index.html` loads `/src/app/main.js`, declares `@font-face` for both Mali files, uses title `PLANET_CONFIG.mainTitle`, and has no Google Fonts link.

- [ ] **Step 5: Run tests, expect PASS**, then `npx vite build`. Expected: build succeeds. `npx vite --port 5199` shows a theme-gradient page with no console errors.

- [ ] **Step 6: Commit** — `git commit -m "feat(v2): app skeleton, director, loop, progress, flags"`

### Task 2: Content module

**Files:**
- Modify: `src/config/optionalFeatures.js` (`secretMessage`)
- Create: `src/app/content.js`
- Test: `tests/content.test.js`

**Interfaces:**
- Produces: `MEMORIES` (array of 5 `{ id, title, thaiSubtitle, quote }` mapped from `MEMORIES_LIST`), `PLANET` (= `PLANET_CONFIG`), `ENDING` (= `OPTIONAL_FEATURE_CONTENT`), `PIG_TEXT`, `PIG_CONSTELLATION_ENABLED = true`, and `CAT_LINES` (object of one-line cat guide strings, ≤ 40 chars each, written by the implementer in Ming's casual tone: ชั้น/เธอ/ไอ่หมู).

- [ ] **Step 1: Write failing tests:**
  - `MEMORIES.length === 5`.
  - `MEMORIES[4].quote === 'มีความสุขมากๆนะไอ่อ้วนน💗'` and `MEMORIES[0].title === 'แพ้รอยยิ้มไอ่หมู'`.
  - `ENDING.secretMessage === 'จักรวาลนี้มีคนดูได้คนเดียว คือเธอ'`.
  - `ENDING.shootingStarMessages.length === 5`.
  - `PIG_TEXT` equals the exact Global Constraints string.
  - `PLANET.planetName === 'ดาวลูกหมู-001'`.
  - Every `CAT_LINES` value has length ≤ 40.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Change only the `secretMessage` value in `optionalFeatures.js`.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** — `feat(v2): content module, new secret message, pig text`

### Task 3: Stardust (shapes + GPU morph)

**Files:**
- Create: `src/app/stardust/{rng,shapes,stardust,textPoints}.js`
- Test: `tests/shapes.test.js`

**Interfaces:**
- Produces:
  - `makeRng(seed: number) → () => number` (mulberry32).
  - `Shape = { positions: Float32Array(n*3), colors: Float32Array(n*3), sizes: Float32Array(n) }`.
  - shapes.js, all `(n, rng, opts) → Shape` and unit-radius-ish (fit in a radius-1.2 sphere unless noted):
    - `giftBox(n, rng, { lid: 0..1 })`: lid 1 = lid lifted and tilted open; ribbon points are coloured `#ff9ccf`.
    - `gateRing(n, rng)`: torus-like ring, radius 1.
    - `galaxy(n, rng)`: 3 log-spiral arms, radius up to 6 (exceeds 1.2 on purpose), thickness ±0.15. Core (r < 1) uses warm colours, arms use dust colours, with ~3 % pink star-forming knots and dust lanes (dimmed points).
    - `drawing(polylines: Array<Array<[x,y]>>, n, rng, { jitter = 0.01 })`: samples points along the lines by arc length, in z ∈ ±0.05.
    - `starWithRing(n, rng, ringText: Float32Array|null)`: ~40 % of points in a glowing sphere r 0.35, the rest in a tilted ring; `ringText` (xy pairs) is wrapped around the ring.
    - `cake(n, rng, { candles: 16, lit: boolean[] })`: 3-tier cake with 16 candles on top; flame points exist only for lit candles (unlit flames collapse into the wick).
    - `scatter(n, rng, radius)`: uniform sphere (for bursts and the sky).
  - `textPoints.js`: `pointsFromAlphaMask(alpha: Uint8Array, w, h, n, rng) → Float32Array(n*2)` (pure, normalised to [-1,1] on the long side), plus `rasterizeText(text, { font: '700 120px Mali' }) → { alpha, w, h }` (browser only, OffscreenCanvas or canvas).
  - `createStardust({ count, rng }) → { object: THREE.Points, count, set(shape), morphTo(shape, { duration = 1.6, stagger = 0.4, swirl = 0.6 }) → Promise<void>, uniforms, update(dt, t) }`.
    - Attributes: `aFrom`, `aTo`, `aColFrom`, `aColTo`, `aSize`, `aSeed`. Uniform `uMorph` 0→1, plus per-point delay `aSeed * stagger`. The path curves through a swirl offset. Starting a morph mid-morph first bakes the current blend on the CPU into `aFrom`.
    - Points are soft round sprites with additive blending, size attenuated by distance, and a twinkle from `aSeed`.

- [ ] **Step 1: Write failing tests** — for each generator, with `n = 5000` and `rng = makeRng(1)`:
  - Arrays have the right lengths and no `NaN`.
  - Bounds: `giftBox` / `gateRing` / `starWithRing` / `cake` / `drawing` stay within |p| ≤ 1.3, and `galaxy` max radius is ≤ 6.5.
  - Determinism: same seed → identical `positions`.
  - Colours: in `galaxy`, the mean colour of points with r < 1 has R > B (warm core).
  - In `cake(…, lit: all false)`, no point has y above the wick top.
  - Drawing: points lie within 0.05 of a supplied single line segment.
  - Text mask: a 4×2 mask with only pixel (3,1) set returns all points near that pixel's normalised position.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement shapes, textPoints and stardust.**
- [ ] **Step 4: Run, expect PASS.** Then temporarily call `morphTo(galaxy)` → `morphTo(giftBox)` from `main.js` behind `?demo=1`. Expected: a smooth flowing morph at 60 fps on desktop.
- [ ] **Step 5: Commit** — `feat(v2): stardust particle system and shape library`

### Task 4: Backdrop + tilt parallax

**Files:**
- Create: `src/app/scene/{backdrop,tilt}.js`
- Test: `tests/tilt.test.js`

**Interfaces:**
- Produces:
  - `createBackdrop({ tier }) → { object, update(dt, t), setMood(name: 'gift'|'space'|'sky'|'ending', { duration }) → Promise, setParallax(x, y) }`.
    - Full-screen gradient in the 4 theme colours. The horizon glow strength depends on mood.
    - Background stars: 1500 (low) to 4000 (high). Bokeh: 10–16 drifting soft sprites.
  - `createTilt({ element, onChange(x, y) }) → { requestPermission(): Promise<'granted'|'denied'|'unsupported'>, dispose() }`. Gyro is used when granted; otherwise pointer-drag nudges parallax. Output is clamped to [-1, 1] and smoothed.
  - `mapOrientation(beta, gamma, base) → [x, y]` (pure). ±25° maps to ±1, clamped.

- [ ] **Step 1: Write failing tests:**
  - `mapOrientation(base.beta + 25, base.gamma - 25, base)` → `[-1, 1]` (pin the sign convention in the test).
  - `mapOrientation(base.beta + 90, …)` stays clamped.
  - `tilt falls back to drag when permission denied`: `requestPermission` is stubbed to resolve `'denied'`; a pointermove on the element triggers `onChange`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** The iOS permission must be requested from inside a user tap; Task 10 (chapter 3) calls it.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** — `feat(v2): pastel nebula backdrop and tilt parallax`

### Task 5: UI kit + SFX

**Files:**
- Create: `src/app/ui/{ui.js,ui.css}`, `src/app/audio/sfx.js`
- Test: `tests/ui.test.js` (`// @vitest-environment jsdom`)

**Interfaces:**
- Produces `createUi(root: HTMLElement) → {`
  - `say(text, { ms = 3500 } = {})`: the cat bubble, one line only, auto-hide.
  - `hold({ label, onProgress(p), onDone, duration = 1.5 }) → { el, dispose() }`: a press-and-hold button whose progress ring fills and drains when released. Uses pointer events and ignores multi-touch.
  - `write(container, lines: string[], { cps = 18 }) → Promise<void>`: handwriting reveal. Each grapheme fades and un-blurs in sequence. Split with `Intl.Segmenter` so Thai combining marks never separate from their base. A tap completes it instantly.
  - `clear()`
  - `muteButton(sfx)`: the only permanent control, bottom-right, 40 px.
  - `}`
- `createSfx(soundManager) → { startMusic(), duck(on: boolean), yearTick(i), warpRise(sec), whoosh(), supernova(), candleOut(), fireworks(), meow(), chime() }`, all synthesized via the existing `AudioContext` from `SoundManager`.

- [ ] **Step 1: Write failing tests:**
  - `write splits Thai graphemes`: `write(el, ['ที่'])` creates 1 span, not 3.
  - `write completes on tap`: a click resolves the promise with all text visible.
  - `hold fires onDone after duration`: uses fake timers and pointerdown, advances 1.5 s.
  - `hold resets on early release`: onProgress returns toward 0 and onDone is not called.
  - `say shows one line`: text containing `\n` is collapsed to a single line.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** CSS uses Mali, white text with a pink glow `text-shadow: 0 0 18px rgba(255,190,230,.8)`, and no glass cards. Bottom UI respects `env(safe-area-inset-bottom)`.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** — `feat(v2): overlay UI kit and synthesized sfx`

### Task 6: Cat astronaut guide

**Files:**
- Create: `src/app/scene/catGuide.js`, `src/app/logic/taps.js`
- Test: `tests/taps.test.js`

**Interfaces:**
- Consumes: `createCuteCat({ quality })` from `src/scene/cuteCat.js`. Quality is `'low'` on the low tier, otherwise `'high'`.
- Produces:
  - `createCatGuide({ tier, ui, sfx }) → { object, enter() → Promise, pointAt(worldPos: THREE.Vector3), idle(), leave() → Promise, onTap(intersected: boolean), update(dt, t) }`.
    - Helmet: a transparent sphere with a fresnel rim (pink rim, no refraction).
    - Floats: bob ±0.05 and a slow roll.
    - Easter egg: 5 taps within 2.5 s → flip, `sfx.meow()`, the helmet drifts off, then returns after 4 s.
  - `createTapCounter({ n = 5, windowMs = 2500, now = performance.now }) → { tap(): boolean }`, which returns true on the nth tap in the window and then resets.

- [ ] **Step 1: Write failing tests** for `createTapCounter`:
  - 5 taps within 2 s → the last call returns true.
  - 5 taps spread over 3 s → false.
  - After a success, 4 more taps → false.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement both.**
- [ ] **Step 4: Run, expect PASS.** Under `?demo=cat`, the cat floats in its helmet and the easter egg plays.
- [ ] **Step 5: Commit** — `feat(v2): astronaut cat guide with 5-tap easter egg`

### Task 7: Chapter 1 (passcode + gift box)

**Files:**
- Create: `src/app/logic/passcode.js`, `src/app/chapters/ch1Gift.js`
- Test: `tests/passcode.test.js`

**Interfaces:**
- Produces:
  - `createPasscode({ code = '040953', hintAfter = 3 }) → { enter(digit) → { status: 'typing'|'ok'|'wrong', showHint: boolean }, clear() }`. Wrong resets the digits; `showHint` becomes true from the 3rd wrong attempt.
  - `ribbonProgress(dragPath: Array<[x, y]>, ribbonVec: [dx, dy]) → 0..1` (pure): the summed drag distance projected on the ribbon direction, normalised to 0.35 × screen height.
  - `createChapter1() → Chapter`.

Flow:
1. If `!progress.unlocked && !flags.skipGate`, show the star-dot keypad. Digits are 10 glowing star buttons in a 3×4 grid, and entered digits show as 6 small stars. The wrong-answer hint comes from the cat.
2. On ok, call `progress.setUnlocked()`.
3. Stardust `set(scatter)`, then `morphTo(giftBox lid 0)`. The cat says `CAT_LINES.ribbon`.
4. The first touch calls `sfx.startMusic()`.
5. Dragging the ribbon unties it (shader uniform driven by `ribbonProgress`).
6. At progress 1: lid morph to 1, then `morphTo(scatter r=4)` burst with `sfx.whoosh()`, then resolve.

- [ ] **Step 1: Write failing tests:**
  - `'040953'` → `ok`.
  - Three wrong 6-digit entries → the third result has `showHint: true` and the first two do not.
  - A 5-digit entry stays `typing`.
  - `ribbonProgress` of a drag along the ribbon equal to 0.35 h → 1, and a perpendicular drag → ~0.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, expect PASS.** Open `?ch=1` on desktop at a 390×844 viewport, unlock, untie the ribbon and see the burst.
- [ ] **Step 5: Commit** — `feat(v2): chapter 1 star keypad and gift box unwrapping`

### Task 8: Chapter 2 (signature warp + galaxy glide)

**Files:**
- Create: `src/app/logic/warp.js`, `src/app/scene/warpTunnel.js`, `src/app/chapters/ch2Warp.js`
- Test: `tests/warp.test.js`

**Interfaces:**
- Produces:
  - `stepWarp(state, dt, holding, { reducedMotion }) → state`, with `state = { speed: 0..1, distance: 0..16, year: 2554..2570, crossed: boolean }`.
    - Holding accelerates toward 1 (τ ≈ 0.8 s). Releasing decays toward 0.25 (never 0, never backward).
    - Distance grows by `speed * 3.4 * dt`, so a full hold reaches 16 in about 5 s. `year = 2554 + floor(distance)`. `crossed` is true on the frame the integer part changes.
    - Reduced motion uses ×2 distance rate.
    - `dt` is clamped to 0.1.
  - `createWarpTunnel() → { object, setSpeed(s), setHue(deg), flash(alpha), update(dt, t) }`: a full-screen shader of streaks plus a tunnel glow. Hue steps per year through the palette (270, 300, 330, 20, 200, …).
  - `createChapter2() → Chapter`.

Flow:
1. Stardust `morphTo(gateRing)` with the camera facing it.
2. `ui.hold` labelled `กดค้างเพื่อวาร์ป` drives `stepWarp`.
3. The year number shows big in the centre (Mali 700). Each crossing calls `sfx.yearTick(i)` and `warpTunnel.flash(0.15)`.
4. At year 2570: a pink exit flash (≤ 0.35) and the tunnel fades.
5. Stardust `set(galaxy)` far away (camera z 60), then the camera glides through the galaxy on a CatmullRom spline into the core over 6 s (`power2.inOut`). It passes through an arm so stars stream past the camera (parallax). Backdrop mood is `'space'`.
6. Resolve when the camera reaches the core pose.

- [ ] **Step 1: Write failing tests:**
  - Holding for 6 s at dt 1/60 → year 2570.
  - The year never decreases over a random hold/release sequence.
  - Releasing keeps speed ≥ 0.25.
  - `stepWarp clamps dt`: one call with dt 5 advances ≤ 0.1 s worth of distance.
  - `crossed` is true exactly 16 times over a full run.
  - Reduced motion reaches 2570 in about half the time.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, expect PASS.** Run `?ch=2&fps=1` and check the fps readout stays ≥ 55 on desktop with the tier forced to low.
- [ ] **Step 5: Commit** — `feat(v2): chapter 2 hold-to-warp through 16 years and galaxy glide`

### Task 9: Constellation data + tracer

**Files:**
- Create: `src/app/data/constellations.js`, `src/app/logic/tracer.js`
- Test: `tests/tracer.test.js`

**Interfaces:**
- Produces:
  - `CONSTELLATIONS`: 6 items `{ id: 1..5 | 'pig', skyPos: [x, y, z], stars: Array<[x, y]> (5–8, local units), drawing: Array<Array<[x, y]>> }`.
    - Drawings: 1 smiling face, 2 speech bubble + "ฮ่าๆ" wiggle, 3 footprints walking away, 4 cat sleeping on a crescent moon + small ghost, 5 cake with "16", pig = round pig face with snout.
    - The 5 memory constellations are spread for portrait framing. The pig sits low-contrast at an edge.
  - `createTracer({ stars, radius = 0.09, now }) → { pointer(x, y) → { hit: number|null, done: boolean }, next: number, idleFor(): ms }`.
    - Stars must be hit in order. Radius is in normalised screen units, about 44 px on a 390-wide screen.

- [ ] **Step 1: Write failing tests:**
  - Data: 6 items, 5 with numeric ids, and each `stars.length` is within 5..8.
  - Every drawing has ≥ 1 polyline with ≥ 2 points, and all coordinates lie within [-1, 1].
  - Tracer: hitting the stars in order → `done` on the last one.
  - Out of order → `hit: null` and `next` unchanged.
  - A point 0.08 away still hits, and one 0.12 away does not.
  - `idleFor` grows with the injected clock and resets on a hit.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Draw the polylines by hand as coordinate lists. They must read clearly at phone size, so check them by rendering through `drawing()` in `?demo=drawings`.
- [ ] **Step 4: Run, expect PASS**, and screenshot `?demo=drawings` at 390×844. All 6 drawings must be recognisable.
- [ ] **Step 5: Commit** — `feat(v2): constellation drawings and tracing logic`

### Task 10: Chapters 3–4 (arrival sky + tracing memories)

**Files:**
- Create: `src/app/chapters/ch3Sky.js`, `src/app/chapters/ch4Memories.js`

**Interfaces:**
- Consumes: Task 9 data and tracer, `ui.write`, `cat.pointAt`, `createTilt`.
- Produces:
  - `createChapter3()`: stardust morphs into the sky (scatter plus 6 glowing clusters at `skyPos`), backdrop mood `'sky'`.
    - The cat enters, says `CAT_LINES.arrive`, and on the first tap asks for tilt permission (`CAT_LINES.tilt`). Resolves after the cat points at constellation 1.
  - `createChapter4()`: hub loop.
    - Tap a cluster → the camera eases in (1.2 s).
    - Trace with the tracer. A glowing line follows the finger, and the next star pulses.
    - After 6 s idle, `cat.pointAt(next)`.
    - On done: stardust in the area morphs to `drawing`, then `ui.write([title, thaiSubtitle, quote])`. A tap returns the camera, and the finished constellation stays lit as permanent lines.
    - The pig is only tappable when `PIG_CONSTELLATION_ENABLED`, shows `PIG_TEXT`, and is not counted.
    - Resolves when all 5 memories are done.

- [ ] **Step 1: Wire both chapters into the director** in `main.js`.
- [ ] **Step 2: Add Playwright checks** to `scripts/qa-v2.mjs` (create the file in this task, following the server boot pattern of `scripts/visual-qa.mjs`):
  - At `?ch=4&skipgate=1`, simulate tracing constellation 1 by dispatching pointer events at the projected star positions. Expose `window.__qa.starScreenPositions(id)` only when `?qa=1`.
  - Assert that the text `แพ้รอยยิ้มไอ่หมู` becomes visible, and save `qa/v2/ch4-memory1-{phone,desktop}.png`.
- [ ] **Step 3: Run `npm run qa:v2 -- --only=ch4`** in the foreground. Expected: PASS, with screenshots showing the smiley drawing and the text.
- [ ] **Step 4: Manually trace all 5 plus the pig at 390×844.** No dead ends.
- [ ] **Step 5: Commit** — `feat(v2): chapters 3-4 sky arrival and constellation memories`

### Task 11: Chapters 5–6 (supernova + cake with real blowing)

**Files:**
- Create: `src/app/scene/supernova.js`, `src/app/audio/blow.js`, `src/app/chapters/ch5Supernova.js`, `src/app/chapters/ch6Cake.js`
- Test: `tests/blow.test.js` (jsdom for the chapter fallback test)

**Interfaces:**
- Produces:
  - `createBlowDetector({ threshold = 0.12, sustainMs = 120 }) → { feed(rms, nowMs) → { blowing: boolean, strength: 0..1 } }` (pure). Blowing is true only after rms ≥ threshold for sustainMs. Strength = clamp((rms − threshold) / 0.25).
  - `openMic() → Promise<{ rms(): number, close() }>`: getUserMedia audio, AnalyserNode with fftSize 512, time-domain RMS. Rejects when unavailable. Every track is stopped on `close`.
  - `candlesToExtinguish(strength, heldMs) → number` (pure): one candle per 90 ms of blowing at strength 1, slower at low strength.
  - `createSupernova() → { object, play({ reducedMotion }) → Promise, update }`: a pink-lavender ring shockwave, no white, plus a camera shake of ±0.04 for 0.5 s unless reduced motion.
  - `createChapter5()`: the 5 lit constellations fly to the centre (morph to a tight scatter r 0.2) → `supernova.play` + `sfx.supernova()` → `morphTo(starWithRing(rasterizeText(PLANET.planetName)))` → the name is readable. A tap continues.
  - `createChapter6()`:
    1. `morphTo(cake lit all)` and show `PLANET.wishTitle`.
    2. `ui.hold({ label: 'กดค้างเพื่อเป่า', duration: 1.44, onProgress, onDone })` is shown immediately. Hold progress p puts out `floor(p * 16)` candles, and `onDone` means all 16 are out. In parallel, unless `flags.noMic`, the cat asks and `openMic()` starts (copy says no recording).
    3. While blowing, flames lean (uniform `uWind` = strength).
    4. Extinguished candles update via `cake(lit)` morph or a per-candle uniform. Each candle out calls `sfx.candleOut()`.
    5. Music ducks during the chapter.
    6. When all 16 are out: close the mic, `sfx.fireworks()` with stardust bursts in pastel, then `ui.write(PLANET.wishBody lines)`.

- [ ] **Step 1: Write failing tests:**
  - Detector: rms 0.2 for 100 ms → not blowing; for 130 ms → blowing.
  - rms 0.05 → never blowing.
  - Strength is clamped to [0, 1].
  - `candlesToExtinguish(1, 1440) === 16`.
  - `blow chapter completes with hold when getUserMedia rejects`: run ch6 with stubbed `openMic` rejecting, stub stardust/sfx/cat, and a stub `ui.hold` that captures its options. Call the captured `onDone()`. The chapter promise resolves and the mic stub's `close` is never needed.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, expect PASS.** Screenshot `?ch=5&skipgate=1` (name ring readable) and `?ch=6&skipgate=1&nomic=1` (cake, 16 flames) at both sizes into `qa/v2/`.
- [ ] **Step 5: Commit** — `feat(v2): supernova birth of ดาวลูกหมู-001 and blow-out cake`

### Task 12: Chapter 7 (letter, wishes, secret, certificate, replay)

**Files:**
- Create: `src/app/logic/skyMath.js`, `src/app/ending/{certificate,replayMenu}.js`, `src/app/chapters/ch7Ending.js`
- Test: `tests/skyMath.test.js`, `tests/replay.test.js` (jsdom)

**Interfaces:**
- Produces:
  - `gmstDeg(date: Date) → number`, `lstDeg(date, lonDeg)`, `raDecToAltAz(raDeg, decDeg, latDeg, lstDeg) → { alt, az }`, `stereo(alt, az) → [x, y]` (zenith at the centre, horizon at r = 1).
  - `CERT_TIME = new Date('2011-01-13T13:00:00Z')`, `CERT_SITE = { lat: 19.9105, lon: 99.8406 }`.
  - `zenith() → { raDeg, decDeg }`.
  - `renderCertificate({ sky: birthSkyJson, name, dateText: '13 มกราคม 2554 · 20:00 · เชียงราย' }) → Promise<HTMLCanvasElement>` at 1170×2532: theme gradient, stars from `birth-sky.json` (flat `[ra, dec, mag, bv, …]` quadruples) above the horizon, sized by magnitude and coloured by B−V. Ring-marked star at the zenith. Name (Mali 700), `ใบรับรองดาว`, date, and `RA 03h 10m · Dec +19° 55′` formatted from `zenith()`. Signed with `PLANET.signature`.
  - `saveCertificate(canvas) → Promise<'shared'|'downloaded'>`: `navigator.canShare({ files })` → share `ดาวลูกหมู-001.png`, else an `<a download>`.
  - `createReplayMenu({ root, onPick(chapter: 1..7) }) → { show(), hide() }`: 7 small constellation buttons labelled with chapter names, plus `เริ่มใหม่ตั้งแต่ต้น`.
  - `createChapter7()`:
    1. `ui.write(ENDING.finalMessage lines + PLANET.signature)`.
    2. 5 shooting stars cross one at a time. A tap on each shows `shootingStarMessages[i]` (a hit radius of ~44 px is generous).
    3. After the 5th, the screen dims and `ENDING.secretMessage` is written slowly.
    4. The certificate preview slides up with a `เซฟเป็นวอลเปเปอร์` button.
    5. `progress.setFinished()`.
  - `main.js`: on boot with `progress.finished && progress.unlocked && !flags.ch`, show the replay menu first, and `director.start(pick)`.

- [ ] **Step 1: Write failing tests:**
  - `zenith()` → raDeg ≈ 47.50 ± 0.05 and decDeg = 19.9105.
  - `raDecToAltAz(zenith.ra, zenith.dec, lat, lst).alt` ≈ 90 ± 0.01.
  - `stereo(90, 0)` = [0, 0], and `stereo(0, az)` has length 1.
  - Replay menu has 7 chapter buttons plus 1 restart, and clicking chapter 4 calls `onPick(4)`.
  - Replay menu hidden when storage throws: boot logic with a throwing storage does not show it. Test the exported `shouldShowReplay(progress, flags)` with a Map-backed progress and with a throwing one.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, expect PASS.** Generate the certificate via `?ch=7&skipgate=1&qa=1`, save it as `qa/v2/certificate.png`, and check by eye: 1170×2532, the name is correct, and the star field is visible.
- [ ] **Step 5: Commit** — `feat(v2): ending letter, wishes, secret line, star certificate, replay menu`

### Task 13: Remove old code, performance pass, full QA, preview deploy

**Files:**
- Delete: old `src/main.js`, `src/style.css`, `src/ui/`, `src/core/{flow,uiDirector,progress,orbitClock,responsive}.js`, `src/config/guideCopy.js`, every `src/scene/*` except `cuteCat.js`, `legacy/`, and the old `แผนรอบ *.md` notes stay (docs only).
- Keep `src/core/quality.js` and `src/audio/soundManager.js`, and remove their dead exports only if unused.
- Modify: `scripts/qa-v2.mjs` (all chapters + fps), `vite.config.js` if chunks change, `index.html` meta description/og (point og url to `https://mingdevv.github.io/Birthday/`).

- [ ] **Step 1: Delete the old files.** Then run `npx vite build`. Expected: success, with no imports of deleted files (`grep -r "from '../ui/" src` returns nothing).
- [ ] **Step 2: Extend `qa-v2.mjs`.**
  - For each `?ch=1..7&skipgate=1&qa=1`: screenshot at 390×844 and 1440×900 into `qa/v2/`.
  - Measure fps over 5 s using the `window.__qa.frameTimes` array (filled only under `?qa=1`) with no screenshots during the measurement. Force `?tier=low` for one run.
  - Fail if the median frame > 18 ms on desktop.
  - Fail if any screenshot has > 60 % near-white pixels (reuse `calculateLuminance` logic from `scripts/visual-qa.mjs`).
  - First-load check: with CDP network throttling at 4G (1.6 Mbps down, 150 ms RTT) on a fresh cache, `?ch=1` must show the gift box (or keypad) within 3 s. Record the time.
- [ ] **Step 3: Run `npm test && npm run qa:v2`** in the foreground. Expected: all PASS. Look at every screenshot and fix anything ugly or unreadable before continuing.
- [ ] **Step 4: Deploy the HTTPS preview** for the iPhone test:
  ```bash
  npx vite build
  D=$(mktemp -d) && cp -R dist/. "$D" && cd "$D" && npx vercel deploy --prod --yes --name khaohom-stardust-preview
  ```
  Expected: a public `https://khaohom-stardust-preview*.vercel.app` URL. If the Vercel CLI is blocked, fall back to `npx cloudflared tunnel --url http://localhost:4173` over `npx vite preview --port 4173`.
- [ ] **Step 5: Real iPhone 15 checklist (Ming)**, at the preview URL in Safari and via the camera QR scanner:
  - Passcode works and the hint appears after 3 wrong tries.
  - The ribbon unties with a thumb.
  - Warp holds smoothly and the years tick.
  - The galaxy glide is smooth.
  - Tilt asks permission and works, and dragging works if denied.
  - All 5 tracings plus the pig work.
  - The ring name is readable.
  - The mic blow works and hold works with the mic denied.
  - The certificate saves to Photos.
  - Reopening shows the replay menu.
  - The phone does not get hot over 5 minutes.
- [ ] **Step 6: Commit** — `chore(v2): remove old scenes, full QA, preview deploy`. Do **not** merge or push to `main`; report the preview URL and the QA results to Ming.
