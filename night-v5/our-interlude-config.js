/* 雪夜来信 · 公众可编辑版：逐笔书写的祝福（文本来自「编辑」面板的本地设置）。 */
(function () {
  'use strict';
  const pub = (window.NoelPublic && window.NoelPublic.state) || {};
  window.NOEL_INTERLUDE = {
    greeting: pub.greeting || 'Merry Christmas',
    text: pub.interlude || '',
    signature: pub.signature || 'with love',
    lead: 1.8,
    firstStart: 0.85,
    charDuration: 1.1,
    minStep: 0.22,
    maxStep: 1.05,
    holdAfter: 1.15,
    snowCount: 8400,
    aurora: 1.0
  };
  window.NoelInterludePlan = function (cfg) {
    cfg = cfg || window.NOEL_INTERLUDE || {};
    const fallbackText = (window.NOEL_INTERLUDE && window.NOEL_INTERLUDE.text) || '';
    const text = String(cfg.text == null ? fallbackText : cfg.text).replace(/\r/g, '');
    const greeting = String(cfg.greeting == null ? 'Merry Christmas' : cfg.greeting).replace(/\r/g, '');
    const chars = Array.from(greeting + '\n' + text).filter((ch) => !/\s/.test(ch));
    const n = Math.max(1, chars.length);
    const step = Math.max(cfg.minStep ?? 0.22, Math.min(cfg.maxStep ?? 1.05, 3.6 / n));
    const charDuration = cfg.charDuration ?? 1.1;
    const firstStart = cfg.firstStart ?? 0.85;
    const lastStart = firstStart + (n - 1) * step;
    const allDone = lastStart + charDuration;
    const holdAfter = cfg.holdAfter ?? 1.15;
    const duration = Math.min(22, Math.max(5.8, allDone + holdAfter));
    return { greeting, text, chars, n, step, charDuration, firstStart, lastStart, allDone, duration, holdAfter, lead: cfg.lead ?? 1.8 };
  };
})();
