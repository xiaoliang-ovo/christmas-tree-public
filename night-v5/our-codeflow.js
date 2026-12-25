/* v9.2 · the same flowing code captions as our v7/v8 page, top-left, in the new sky-film base.
   Ported from v8 extras (syntax-coloured tall sheet, 340 lines, slow upward scroll, lateral fade).
   Inserted into #stage before #ourInterlude so the To text stays above it; UI stays above both. */
(() => {
  'use strict';
  const stage = document.getElementById('stage');
  if (!stage) return;
  const canvas = document.createElement('canvas');
  canvas.id = 'codeFlow';
  canvas.className = 'code-flow';
  canvas.setAttribute('aria-hidden', 'true');
  const anchor = document.getElementById('ourInterlude') || document.getElementById('objects');
  stage.insertBefore(canvas, anchor);
  const ctx = canvas.getContext('2d');
  const src = (window.__NOEL_CODE_FLOW__ || []).slice();
  const L = { columnW: 450, topPad: 128, viewH: 620, font: 10.2, lineH: 15.2, numberW: 33, dpr: 1, totalLines: 0, totalH: 0, mobile: false };
  let sheet = null, scroll = 0, ready = false, last = 0;

  function tokenColor(tok, next) {
    if (/^(const|let|var|function|new|return)$/.test(tok)) return '#79bbff';
    if (/^(if|for|else|while|switch|case|break|continue|await|async)$/.test(tok)) return '#e9a0ee';
    if (/^['"]/.test(tok)) return '#ff9d7f';
    if (/^(?:\d|\.\d)/.test(tok)) return '#b5d996';
    if (/^[A-Z]/.test(tok)) return '#61dabd';
    if (/^[a-z_$]/.test(tok)) return next === '(' ? '#ffdf95' : '#a3e2ff';
    return '#b9ccdd';
  }

  function buildSheet() {
    if (!src.length) return;
    const ss = 2, sheetW = Math.round(L.columnW * ss), sheetH = Math.ceil(L.totalH * ss) + 4;
    sheet = document.createElement('canvas'); sheet.width = sheetW; sheet.height = sheetH;
    const x = sheet.getContext('2d'); x.scale(ss, ss); x.textBaseline = 'alphabetic';
    const font = L.font.toFixed(2) + 'px Menlo, Consolas, "SFMono-Regular", "Courier New", monospace';
    const rx = /'[^']*'|"[^"]*"|[a-zA-Z_$][\w$]*|\d*\.\d+|\d+|=>|\S/g;
    for (let li = 0; li < L.totalLines; li++) {
      const y = (li + 1) * L.lineH - Math.max(2, L.lineH * 0.24);
      x.textAlign = 'right';
      x.font = Math.max(8, L.font - 1.2).toFixed(2) + 'px Menlo, Consolas, "SFMono-Regular", monospace';
      x.fillStyle = '#71849b'; x.fillText(String(li + 1), L.numberW - 7, y);
      x.textAlign = 'left'; x.font = font;
      const line = src[li]; let m; rx.lastIndex = 0;
      while ((m = rx.exec(line))) {
        const t = m[0], nc = line[m.index + t.length] || '';
        x.fillStyle = tokenColor(t, nc);
        x.fillText(t, L.numberW + 4 + x.measureText(line.slice(0, m.index)).width, y);
      }
    }
    ready = true;
  }

  function layout() {
    if (!src.length) return;
    const W = window.innerWidth, H = window.innerHeight, mobile = W <= 600;
    L.mobile = mobile;
    L.columnW = mobile ? Math.min(W * 0.70, 300) : Math.min(W * 0.3125, 560);
    L.topPad = mobile ? 118 : 128;
    L.viewH = mobile ? Math.min(H * 0.22, 190) : Math.max(260, Math.min(H - L.topPad - 140, 620));
    L.font = mobile ? 7.3 : Math.max(9.0, Math.min(12.6, L.columnW / 43));
    L.lineH = Math.round(L.font * 1.48 * 10) / 10;
    L.numberW = mobile ? 22 : 33;
    L.dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    canvas.width = Math.max(2, Math.round(L.columnW * L.dpr));
    canvas.height = Math.max(2, Math.round((L.topPad + L.viewH) * L.dpr));
    canvas.style.width = L.columnW + 'px';
    canvas.style.height = (L.topPad + L.viewH) + 'px';
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    const first = !ready; L.totalLines = src.length; L.totalH = src.length * L.lineH;
    if (!ready) buildSheet();
    if (first) scroll = Math.min(50 * L.lineH, Math.max(0, L.totalH - L.viewH * 0.45));
    scroll = Math.min(scroll, Math.max(0, L.totalH - L.viewH * 0.40));
  }

  function draw() {
    if (!ready || !sheet) return;
    const cw = L.columnW, top = L.topPad, vh = L.viewH;
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, cw, top + vh);
    const bg = ctx.createLinearGradient(0, 0, cw, 0);
    bg.addColorStop(0, 'rgba(4,11,23,.72)'); bg.addColorStop(.56, 'rgba(4,11,23,.34)'); bg.addColorStop(1, 'rgba(4,11,23,0)');
    ctx.fillStyle = bg; ctx.fillRect(0, top, cw, vh);
    // quieter while the particle text is on screen so the To text reads above it
    const topAmt = window.__noelTopView ? Math.max(0, Math.min(1, window.__noelTopView.amt || 0)) : 0;
    ctx.globalAlpha = topAmt > 0.01 ? (0.70 - 0.56 * topAmt) : (window.__noelInterlude ? 0.30 : 0.70);
    ctx.drawImage(sheet, 0, scroll * 2, cw * 2, vh * 2, 0, top, cw, vh);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-in';
    const vg = ctx.createLinearGradient(0, top, 0, top + vh);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(.067, 'rgba(0,0,0,1)');
    vg.addColorStop(.84, 'rgba(0,0,0,1)'); vg.addColorStop(.975, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vg; ctx.fillRect(0, top, cw, vh);
    const hg = ctx.createLinearGradient(0, 0, cw, 0);
    hg.addColorStop(0, 'rgba(0,0,0,1)'); hg.addColorStop(.62, 'rgba(0,0,0,1)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg; ctx.fillRect(0, top, cw, vh);
    ctx.globalCompositeOperation = 'source-over';
  }

  function frame(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (ready) {
      scroll += dt * (L.mobile ? 19 : 31);
      const limit = Math.max(0, L.totalH - L.viewH * 0.42);
      if (scroll > limit) scroll = 0;
      draw();
    }
    requestAnimationFrame(frame);
  }
  layout();
  window.addEventListener('resize', () => { clearTimeout(window.__noelCodeResize); window.__noelCodeResize = setTimeout(layout, 120); });
  requestAnimationFrame(frame);
  // Put the text-area veil ABOVE the code captions (below the particle text), so To stays readable.
  try { const veil = document.getElementById('toVeil'); if (veil && veil.parentNode === stage) stage.insertBefore(veil, canvas.nextSibling); } catch (e) {}
  window.NoelCodeFlow = { getState() { return { ready, lines: src.length, scroll, columnW: L.columnW, viewH: L.viewH, topPad: L.topPad }; } };
})();
