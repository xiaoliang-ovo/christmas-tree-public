/* 雪夜来信 · 公众可编辑版：本地内容存储（只保存在浏览器 localStorage，不会上传）。 */
(function () {
  'use strict';
  const KEY = 'noel-public-v1';
  const DEFAULT_INTRO = './assets/intro/ref-window-feather.png';
  const DEFAULTS = {
    title: '点亮你的专属圣诞树',
    greeting: 'Merry Christmas',
    interlude: 'To：亲爱的你\n雪落下来的时候\n愿有一盏灯为你亮着\n愿你所念皆如愿，所行皆坦途',
    signature: 'with love',
    starHeading: 'Our little memories',
    starHint: '点一张回忆，让它落进左边的相框。',
    starItems: [
      { image: './assets/star-gallery/01.jpg', title: '', text: '把你们的第一张合照放在这里。\n换成你的照片，\n再写一句只有你们懂的话。' },
      { image: './assets/star-gallery/02.jpg', title: '', text: '这一张，是某个平常却发光的瞬间。\n在「编辑」里换成你的照片，\n把当时的心情留下来。' },
      { image: './assets/star-gallery/03.jpg', title: '', text: '这一张，是你最想留住的那天。\n写下一句只属于你们的话，\n让回忆有处安放。' },
    ],
    surpriseImages: [
      './assets/surprises/01.jpg',
      './assets/surprises/02.jpg',
      './assets/surprises/03.jpg',
      './assets/surprises/04.jpg',
      './assets/surprises/05.jpg',
    ],
    introPhoto: '',
  };
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const img = (v, fallback) => {
    if (typeof v !== 'string') return fallback;
    if (/^\.\/assets\/[a-zA-Z0-9._/-]+$/.test(v)) return v;
    if (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return v;
    return fallback;
  };
  function normalize(input) {
    const src = input && typeof input === 'object' ? input : {};
    const out = clone(DEFAULTS);
    out.title = str(src.title, 40).trim() || DEFAULTS.title;
    out.greeting = str(src.greeting, 40).trim() || DEFAULTS.greeting;
    out.interlude = str(src.interlude, 600).trim() || DEFAULTS.interlude;
    out.signature = str(src.signature, 24).trim() || DEFAULTS.signature;
    out.starHeading = str(src.starHeading, 80).trim() || DEFAULTS.starHeading;
    out.starHint = str(src.starHint, 120).trim() || DEFAULTS.starHint;
    if (Array.isArray(src.starItems)) {
      for (let i = 0; i < 3; i++) {
        const it = src.starItems[i] || {};
        out.starItems[i] = {
          image: img(it.image, DEFAULTS.starItems[i].image),
          title: str(it.title, 60).trim(),
          text: str(it.text, 500),
        };
      }
    }
    if (Array.isArray(src.surpriseImages)) {
      for (let i = 0; i < 5; i++) out.surpriseImages[i] = img(src.surpriseImages[i], DEFAULTS.surpriseImages[i]);
    }
    out.introPhoto = img(src.introPhoto, '');
    return out;
  }
  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); }
    catch { return clone(DEFAULTS); }
  }
  let state = load();
  function save(next) {
    const clean = normalize(next);
    try { localStorage.setItem(KEY, JSON.stringify(clean)); state = clean; applyChrome(); return { ok: true }; }
    catch (e) { return { ok: false, error: '浏览器本地存储空间不够。可以把照片换小一点，或少换几张后再试。' }; }
  }
  function reset() { try { localStorage.removeItem(KEY); } catch {} state = clone(DEFAULTS); applyChrome(); }
  function getIntroPhoto() { return state.introPhoto || DEFAULT_INTRO; }
  function applyChrome() {
    try {
      document.title = state.title + ' · 雪夜来信';
      const h1 = document.querySelector('.nameplate h1');
      if (h1) h1.textContent = state.title;
    } catch {}
  }
  window.NoelPublic = {
    key: KEY, defaults: clone(DEFAULTS), state, normalize, save, reset, getIntroPhoto, applyChrome,
    clone,
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyChrome);
  else applyChrome();
})();
