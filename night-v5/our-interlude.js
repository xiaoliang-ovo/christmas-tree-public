/* v9.2 · 成树 → 树移到右侧、左侧按笔画流光写字（To ...） + 3 束流线
   - text 以 "To " 开头：Pinyon Script 手写 To 占一行（遮罩按笔画顺序：T 横→T 竖→o 圈），名字在下一行。
   - 名字里的汉字使用 hanzi-writer-data medians（真实笔画顺序），每字按笔顺逐笔写。
   - 笔画的粒子被分成 3 束（3 个源自树上的锚点 + 不同弧线）；每束沿笔画前进，4 层时间拖尾。
   - 读取 window.__noelInterlude（experience.js 发布）。 */
(() => {
  'use strict';
  const stage = document.getElementById('stage');
  const objects = document.getElementById('objects');
  if (!stage || !objects) return;

  const canvas = document.createElement('canvas');
  canvas.id = 'ourInterlude';
  canvas.className = 'art-layer our-interlude';
  canvas.setAttribute('aria-hidden', 'true');
  stage.insertBefore(canvas, objects);
  const veil = document.createElement('div');
  veil.id = 'toVeil';
  const snowCanvas = document.getElementById('ourSnow');
  stage.insertBefore(veil, snowCanvas || objects);
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return;

  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aSrc;
layout(location=1) in vec2 aDst;
layout(location=2) in vec4 aTime;  // spawn, (unused), duration, stream
layout(location=3) in vec4 aLook;  // size, phase, seed, tint
layout(location=4) in float aGold;  // 1 = gold greeting, 0 = blue-white text
uniform vec2 uRes;
uniform float uDpr;
uniform float uElapsed;
uniform float uTreeCx;
uniform float uFade;
uniform float uTime;
uniform float uTrail;
out float vA;
out vec3 vColor;
void main(){
  float age = uElapsed - aTime.x - uTrail * 0.055;
  float f = clamp(age / aTime.z, 0.0, 1.0);
  float e = f * f * (3.0 - 2.0 * f);
  vec2 s = vec2(uTreeCx + aSrc.x, aSrc.y);
  vec2 t = aDst;
  vec2 d = t - s;
  float dist = length(d);
  vec2 perp = vec2(-d.y, d.x) / max(dist, 1.0);
  float bell = sin(3.14159265 * f);
  float st = aTime.w;
  float ph = aLook.y, sd = aLook.z;
  vec2 pos = mix(s, t, e);
  // 3 coherent ribbons: different bow per stream + a slow shared breath; tiny per-particle feather.
  float arc = ((st - 1.0) * 0.46 + 0.13 * sin(f * 6.28318 * 0.82 + uTime * 0.42 + st * 2.1)) * bell;
  pos += perp * arc * min(dist * 0.43, uRes.x * 0.145);
  pos += vec2(sin(f * 15.0 + ph * 17.0), cos(f * 12.0 + sd * 23.0)) * bell * uRes.x * 0.0025;
  if (age >= aTime.z) {
    pos.y += sin(uTime * 0.8 + ph * 8.0) * 0.4;
    pos.x += cos(uTime * 0.55 + sd * 9.0) * 0.3;
  }
  gl_Position = vec4(pos.x / uRes.x * 2.0 - 1.0, 1.0 - pos.y / uRes.y * 2.0, 0.0, 1.0);
  float appear = smoothstep(0.0, 0.075, f);
  float tw = 0.76 + 0.24 * sin(uTime * 2.2 + ph * 13.0 + sd * 7.0);
  vA = appear * mix(0.74, tw, smoothstep(0.74, 1.0, f)) * uFade * aTime.y;
  bool trail = uTrail > 0.5;
  if (trail) vA *= (age >= aTime.z - 0.02) ? 0.0 : (0.40 - 0.08 * uTrail);
  vec3 coolCol = mix(vec3(0.58, 0.79, 1.0), vec3(0.86, 0.95, 1.0), aLook.w);
  vec3 goldCol = mix(vec3(1.0, 0.68, 0.28), vec3(1.0, 0.94, 0.74), aLook.w);
  vColor = mix(coolCol, goldCol, aGold);
  gl_PointSize = clamp(aLook.x * uDpr * (trail ? (1.0 - uTrail * 0.18) : 1.0), 1.0, 22.0);
}`;

  const FS = `#version 300 es
precision highp float;
in float vA;
in vec3 vColor;
out vec4 outColor;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 10.5);
  float halo = exp(-r2 * 2.4) * 0.20;
  float a = (core + halo) * vA;
  if (a < 0.002) discard;
  outColor = vec4(vColor * a, 1.0);
}`;

  function compile(type, src) {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  let prog = null, U = null;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    U = {};
    for (const n of ['uRes', 'uDpr', 'uElapsed', 'uTreeCx', 'uFade', 'uTime', 'uTrail']) U[n] = gl.getUniformLocation(prog, n);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 1);
  } catch (err) { console.warn('[noel] interlude shader', err); return; }

  let vao = null, buf = null, pointCount = 0, unitCount = 0, builtKey = '';
  let w = 0, h = 0, dpr = 1;
  function resize(w0, h0) {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(2, Math.round(w0)); h = Math.max(2, Math.round(h0));
    const pw = Math.max(2, Math.round(w * dpr)), ph = Math.max(2, Math.round(h * dpr));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  }
  resize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ── hanzi stroke medians: bundled for the default name, live CDN fallback for edits ──
  const hanzi = Object.assign({}, window.__NOEL_HANZI__ || {});
  let hanziLoadKey = '';
  function ensureHanzi(text) {
    const missing = [...new Set(Array.from(text).filter((ch) => /[\u3400-\u9fff]/.test(ch) && !hanzi[ch]))];
    if (!missing.length) return;
    const key = missing.join('');
    if (key === hanziLoadKey) return;
    hanziLoadKey = key;
    for (const ch of missing) {
      fetch('https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/' + encodeURIComponent(ch) + '.json')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { if (j && j.medians) hanzi[ch] = { medians: j.medians, strokes: j.strokes || null }; })
        .catch(() => {});
    }
  }
  window.addEventListener('load', () => {
    try { document.fonts.load('400 180px "Noel Pinyon"'); document.fonts.load('400 100px "Noel Art"'); document.fonts.load('400 100px "Noel Nick"'); document.fonts.load('400 180px "Snowfall Serif"'); } catch (e) {}
    ensureHanzi(window.NOEL_INTERLUDE && window.NOEL_INTERLUDE.text || '');
  });

  // ── polyline helpers ──────────────────────────────────────────────
  function polyLength(p) { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; }
  function pointAt(poly, u) {
    const lens = []; let total = 0;
    for (let i = 1; i < poly.length; i++) { const d = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); lens.push(d); total += d; }
    if (!total) return { x: poly[0][0], y: poly[0][1], tx: 1, ty: 0 };
    let d = Math.max(0, Math.min(1, u)) * total;
    for (let i = 0; i < lens.length; i++) {
      if (d <= lens[i] || i === lens.length - 1) {
        const a = poly[i], b = poly[i + 1];
        const t = lens[i] > 0 ? d / lens[i] : 0;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / len, ty: (b[1] - a[1]) / len };
      }
      d -= lens[i];
    }
    const l = poly[poly.length - 1];
    return { x: l[0], y: l[1], tx: 1, ty: 0 };
  }
  function nearestU(poly, px, py) {
    let best = 1e9, bu = 0, acc = 0, total = 0;
    const seg = [];
    for (let i = 1; i < poly.length; i++) { const d = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); seg.push(d); total += d; }
    if (!total) return 0;
    for (let i = 1; i < poly.length; i++) {
      const a = poly[i - 1], b = poly[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      let t = ((px - a[0]) * dx + (py - a[1]) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t));
      if (d < best) { best = d; bu = (acc + t * seg[i - 1]) / total; }
      acc += seg[i - 1];
    }
    return Math.max(0, Math.min(1, bu));
  }
  function collectMask(px, alpha = 70) {
    const out = [];
    for (let y = 0; y < px.length; y += 4) if (px[y + 3] > alpha) out.push([px[y - (y % 4)], px[y + 1 - (y % 4)]]); // not used
    return out;
  }

  function sortPoints(pts, fn) { return pts.map((p) => ({ p, k: fn(p) })).sort((a, b) => a.k - b.k).map((o) => o.p); }

  // ── build points: To：昵称 first line, newline body, per-stroke timing ──
  function build(I) {
    const bw = Math.round(I.w), bh = Math.round(I.h);
    const text = String(I.text == null ? ((window.NOEL_INTERLUDE && window.NOEL_INTERLUDE.text) || '') : I.text).replace(/\r/g, '');
    const plan = I.plan || window.NoelInterludePlan();
    const mobile = bw < 620;
    const lines0 = text.split('\n');
    const hm = (lines0[0] || '').match(/^To(?:\s*[：:]\s*|\s+)(.*)$/);
    const hasTo = !!hm;
    const nickname = hasTo ? hm[1] : '';
    const nicknameChars = Array.from(nickname).filter((c) => !/\s/.test(c));
    const bodyLines = (hasTo ? lines0.slice(1) : lines0).filter((l) => Array.from(l).some((c) => !/\s/.test(c)));
    const x0 = bw * (mobile ? 0.045 : 0.05), x1 = bw * (mobile ? 0.47 : 0.435);
    const cx = (x0 + x1) / 2, availW = x1 - x0;

    const units = [];
    function nearestOnPolys(polys, px, py) {
      let best = 1e9, bs = 0, bu = 0;
      for (let si = 0; si < polys.length; si++) {
        const poly = polys[si];
        let total = 0; const lens = [];
        for (let i = 1; i < poly.length; i++) { const d = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); lens.push(d); total += d; }
        if (!total) continue;
        let acc = 0;
        for (let i = 1; i < poly.length; i++) {
          const aa = poly[i - 1], bb = poly[i], dx = bb[0] - aa[0], dy = bb[1] - aa[1], l2 = dx * dx + dy * dy || 1;
          let t = ((px - aa[0]) * dx + (py - aa[1]) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const d = Math.hypot(px - (aa[0] + dx * t), py - (aa[1] + dy * t));
          if (d < best) { best = d; bs = si; bu = (acc + t * lens[i - 1]) / total; }
          acc += lens[i - 1];
        }
      }
      return { si: bs, u: bu };
    }

    // a glyph's particle targets: brush art-font ink (Noel Art), ordered by hanzi stroke medians for 笔顺
    function addGlyph(ch, cellX, cellY, size, warm, bright = 1, fitH = 0) {
      const hz = hanzi[ch];
      const artOK = !!(document.fonts && document.fonts.check('400 24px "Noel Art"', ch));
      if (artOK) {
        const sc = 2;
        const cw = Math.ceil(size * 2.2 * sc), chh = Math.ceil(size * 1.9 * sc);
        const c = document.createElement('canvas'); c.width = cw; c.height = chh;
        const q = c.getContext('2d', { willReadFrequently: true });
        q.font = '400 ' + (size * sc) + 'px "Noel Art", "Snowfall Serif", serif';
        q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#fff';
        q.fillText(ch, cw / 2, chh / 2);
        const dd = q.getImageData(0, 0, cw, chh).data;
        const raw = [];
        let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
        for (let yy = 0; yy < chh; yy++) for (let xx = 0; xx < cw; xx++) if (dd[(yy * cw + xx) * 4 + 3] > 72) {
          raw.push([xx, yy]); if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (yy < minY) minY = yy; if (yy > maxY) maxY = yy;
        }
        if (raw.length) {
          const bcx = (minX + maxX) / 2, bcy = (minY + maxY) / 2;
          const cellCx = cellX + size / 2, cellCy = cellY + size / 2;
          const pts = raw.map(([xx, yy]) => [cellCx + (xx - bcx) / sc, cellCy + (yy - bcy) / sc]);
          let fx0 = 1e9, fx1 = -1e9, fy0 = 1e9, fy1 = -1e9;
          for (const pt of pts) { if (pt[0] < fx0) fx0 = pt[0]; if (pt[0] > fx1) fx1 = pt[0]; if (pt[1] < fy0) fy0 = pt[1]; if (pt[1] > fy1) fy1 = pt[1]; }
          // v11.12 · optional equal ink height (used for a Latin nickname so every letter reads the same size)
          if (fitH) {
            const k = fitH / Math.max(1, fy1 - fy0);
            for (const pt of pts) { pt[0] = cellCx + (pt[0] - cellCx) * k; pt[1] = cellCy + (pt[1] - cellCy) * k; }
            fx0 = 1e9; fx1 = -1e9; fy0 = 1e9; fy1 = -1e9;
            for (const pt of pts) { if (pt[0] < fx0) fx0 = pt[0]; if (pt[0] > fx1) fx1 = pt[0]; if (pt[1] < fy0) fy0 = pt[1]; if (pt[1] > fy1) fy1 = pt[1]; }
          }
          if (hz && hz.medians && hz.medians.length) {
            let mx0 = 1e9, mx1 = -1e9, my0 = 1e9, my1 = -1e9;
            for (const md of hz.medians) for (const [hx, hy] of md) { if (hx < mx0) mx0 = hx; if (hx > mx1) mx1 = hx; if (hy < my0) my0 = hy; if (hy > my1) my1 = hy; }
            const polys = hz.medians.map((md) => md.map(([hx, hy]) => [
              fx0 + ((hx - mx0) / Math.max(1, mx1 - mx0)) * (fx1 - fx0),
              fy0 + (1 - (hy - my0) / Math.max(1, my1 - my0)) * (fy1 - fy0)
            ]));
            const groups = polys.map(() => []);
            for (const pt of pts) { const nn = nearestOnPolys(polys, pt[0], pt[1]); groups[nn.si].push(pt); }
            const strokes = [];
            for (let si = 0; si < polys.length; si++) if (groups[si].length > 5) strokes.push({ cand: groups[si], poly: polys[si], weight: groups[si].length });
            if (strokes.length) { units.push({ strokes, kind: 'art', warm, bright }); return; }
          }
          const sorted = sortPoints(pts, (pt) => pt[0] * 0.55 + pt[1] * 1.0);
          units.push({ strokes: [{ cand: sorted, weight: sorted.length }], kind: 'mask', warm, bright });
          return;
        }
      }
      let pushed = false;
      if (hz && hz.strokes && hz.strokes.length && hz.medians) {
        const M = 256;
        const hc = document.createElement('canvas'); hc.width = M; hc.height = M;
        const hq = hc.getContext('2d', { willReadFrequently: true });
        const strokes = [];
        for (let si = 0; si < hz.strokes.length; si++) {
          hq.setTransform(1, 0, 0, 1, 0, 0); hq.clearRect(0, 0, M, M); hq.fillStyle = '#fff';
          try { hq.setTransform(M / 1024, 0, 0, -M / 1024, 0, M); hq.fill(new Path2D(hz.strokes[si])); } catch (e) { continue; }
          const dd = hq.getImageData(0, 0, M, M).data;
          const cand = [];
          for (let yy = 0; yy < M; yy++) for (let xx = 0; xx < M; xx++) if (dd[(yy * M + xx) * 4 + 3] > 65) cand.push([cellX + (xx + .5) / M * size, cellY + (yy + .5) / M * size]);
          if (cand.length < 8) continue;
          const med = hz.medians[si] || hz.medians[hz.medians.length - 1];
          const poly = med.map(([mx, my]) => [cellX + (mx / 1024) * size, cellY + (1 - my / 1024) * size]);
          strokes.push({ cand, poly, weight: cand.length });
        }
        if (strokes.length) { units.push({ strokes, kind: 'hanzi', warm, bright }); pushed = true; }
      }
      if (!pushed) {
        const c = document.createElement('canvas'); c.width = Math.ceil(size) + 8; c.height = Math.ceil(size) + 8;
        const q = c.getContext('2d', { willReadFrequently: true });
        q.font = '400 ' + (size * 0.94) + 'px "Snowfall Serif", "Songti SC", STSong, serif';
        q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#fff';
        q.fillText(ch, c.width / 2, c.height / 2 + size * 0.02);
        const dd = q.getImageData(0, 0, c.width, c.height).data, pts = [];
        for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) if (dd[(yy * c.width + xx) * 4 + 3] > 70) pts.push([cellX - 4 + xx, cellY - 4 + yy]);
        if (!pts.length) pts.push([cellX + size / 2, cellY + size / 2]);
        const sorted = sortPoints(pts, (p) => p[0] * 0.55 + p[1] * 1.0);
        units.push({ strokes: [{ cand: sorted, weight: sorted.length }], kind: 'mask', warm, bright });
      }
    }

    // v11.13 · Latin nickname: one natural artistic word (Lobster / Noel Nick), sampled once, then split
    // into per-letter units so it still writes in order — no per-letter scaling/overlap, o stays round.
    function addNicknameWord(word, left, centerY, fs, wordW, warm, bright) {
      const chars = Array.from(word); if (!chars.length) return;
      const sc = 2;
      const pad = Math.ceil(fs * sc * .5);
      const cw = Math.ceil((wordW + fs * .8) * sc), chh = Math.ceil(fs * 2.4 * sc);
      const c = document.createElement('canvas'); c.width = cw; c.height = chh;
      const q = c.getContext('2d', { willReadFrequently: true });
      q.font = '400 ' + (fs * sc) + 'px "Noel Nick", "Noel Art", "Snowfall Serif", serif';
      q.textAlign = 'left'; q.textBaseline = 'alphabetic'; q.fillStyle = '#fff';
      q.fillText(word, pad, Math.round(fs * sc * 1.52));
      const dd = q.getImageData(0, 0, cw, chh).data;
      const raw = []; let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (let yy = 0; yy < chh; yy++) for (let xx = 0; xx < cw; xx++) if (dd[(yy * cw + xx) * 4 + 3] > 70) {
        raw.push([xx, yy]); if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (yy < minY) minY = yy; if (yy > maxY) maxY = yy;
      }
      if (!raw.length) return;
      const inkCy = (minY + maxY) / 2;
      const bounds = [0];
      for (let i = 1; i < chars.length; i++) bounds.push(q.measureText(chars.slice(0, i).join('')).width / sc);
      bounds.push(q.measureText(word).width / sc);
      const bands = chars.map(() => []);
      for (const [xx, yy] of raw) {
        const gx = left + (xx - pad) / sc;
        let bi = 0; while (bi < chars.length - 1 && gx >= left + bounds[bi + 1]) bi++;
        bands[bi].push([gx, centerY + (yy - inkCy) / sc]);
      }
      for (let i = 0; i < bands.length; i++) {
        const cand = bands[i];
        if (!cand.length) cand.push([left + (bounds[i] + bounds[i + 1]) / 2, centerY]);
        let xa = 1e9, xb = -1e9; for (const pt of cand) { if (pt[0] < xa) xa = pt[0]; if (pt[0] > xb) xb = pt[0]; }
        units.push({ strokes: [{ cand, weight: cand.length, poly: [[xa, centerY], [xb, centerY]] }], kind: 'mask', warm, bright });
      }
    }

    const centerX = cx + bw * (mobile ? 0.012 : 0.018); // 整体向右稍移
    const maxBodyGlyphs = Math.max(1, ...bodyLines.map((l) => Array.from(l).filter((c) => !/\s/.test(c)).length));
    const gs = bodyLines.length ? Math.min(bh * 0.068, availW * 0.97 / (maxBodyGlyphs * 1.18), 64) : 0;
    const bodyLineH = gs * 1.30;

    // To row: now close to body size (slightly larger), previously ~1.5x body
    const mm0 = document.createElement('canvas').getContext('2d');
    let toSize = 0, nameGs = 0, wT = 0, wO = 0, toW = 0, colonSize = 0, colonW = 0, colonGap1 = 0, colonGap2 = 0, nickSize = 0, nickW = 0;
    const latinNick = nicknameChars.length > 0 && nicknameChars.every((ch) => ch.codePointAt(0) < 128);
    if (hasTo) {
      nameGs = (gs || 60) * 1.08;
      toSize = nameGs * 1.12;
      mm0.font = '400 ' + toSize + 'px "Noel Pinyon", "Snowfall Serif", serif';
      wT = mm0.measureText('T').width; wO = mm0.measureText('o').width; toW = wT + wO;
      colonSize = toSize * 0.56;
      mm0.font = '400 ' + colonSize + 'px "Noel Pinyon", "Snowfall Serif", serif';
      colonW = Math.max(2, mm0.measureText(':').width);
      colonGap1 = toSize * 0.10; colonGap2 = nameGs * (latinNick ? .30 : .16);
      if (latinNick) {
        // v11.13 · Lobster word (natural connected script); scale it up so it sits with the To row.
        nickSize = nameGs * 1.28;
        mm0.font = '400 ' + nickSize + 'px "Noel Nick", "Noel Art", "Snowfall Serif", serif';
        nickW = mm0.measureText(nickname).width;
      }
      const nameRowW = latinNick ? nickW : nicknameChars.reduce((s, ch) => s + nameGs * 1.18, 0);
      const total0 = toW + colonGap1 + colonW + colonGap2 + nameRowW;
      const maxW = availW * 0.985;
      if (total0 > maxW) {
        const sc = maxW / total0;
        toSize *= sc; nameGs *= sc; wT *= sc; wO *= sc; toW *= sc; colonSize *= sc; colonW *= sc; colonGap1 *= sc; colonGap2 *= sc;
        if (latinNick) { nickSize *= sc; nickW *= sc; }
      }
    }

    // gold "Merry Christmas" heading — Pinyon Script, about the previous To size, auto-fit to a little beyond the text column
    const gText = String(plan.greeting == null ? ((window.NOEL_INTERLUDE && window.NOEL_INTERLUDE.greeting) || '') : plan.greeting).replace(/\r/g, '').trim();
    const gChars = Array.from(gText);
    const greetChars = gChars.filter((c) => !/\s/.test(c));
    const gm = document.createElement('canvas').getContext('2d');
    let greetSize = 0, greetW = 0, greetAdvances = [];
    if (greetChars.length) {
      greetSize = Math.min(bh * 0.14, 130);
      gm.font = '400 ' + greetSize + 'px "Noel Pinyon", "Snowfall Serif", serif';
      for (const ch of gChars) greetAdvances.push(gm.measureText(ch).width);
      greetW = greetAdvances.reduce((a2, b2) => a2 + b2, 0);
      const maxGreetW = availW * 1.05;
      if (greetW > maxGreetW) {
        const sc = maxGreetW / greetW;
        greetSize *= sc; greetW *= sc; greetAdvances = greetAdvances.map((v) => v * sc);
      }
    }
    const greetH = greetChars.length ? greetSize * 1.20 : 0;
    const greetGap = greetChars.length ? Math.max(10, greetSize * 0.08) : 0;
    const rowH = hasTo ? toSize * 1.05 : 0;
    const rowGap = hasTo && bodyLines.length ? Math.max(16, bh * 0.042) : 0;
    const blockH = greetH + greetGap + rowH + rowGap + bodyLines.length * bodyLineH;
    let blockTop = bh * 0.455 - blockH / 2;
    blockTop = Math.max(blockTop, Math.max(112, bh * 0.13));
    const rowTop = blockTop + greetH + greetGap;

    // ── gold greeting particles (Pinyon, left-to-right per letter) ──
    if (greetChars.length) {
      const gLeft = centerX - greetW / 2;
      const gc = document.createElement('canvas'); gc.width = Math.ceil(greetW + 24); gc.height = Math.ceil(greetSize * 1.65);
      const gq = gc.getContext('2d', { willReadFrequently: true });
      gq.font = '400 ' + greetSize + 'px "Noel Pinyon", "Snowfall Serif", serif';
      gq.textBaseline = 'alphabetic'; gq.fillStyle = '#fff';
      const gBase = greetSize * 1.05;
      let glx = 8;
      for (let gi = 0; gi < gChars.length; gi++) {
        const ch = gChars[gi], adv = greetAdvances[gi];
        if (!/\s/.test(ch)) {
          gq.clearRect(0, 0, gc.width, gc.height);
          gq.fillText(ch, glx, gBase);
          const gd = gq.getImageData(0, 0, gc.width, gc.height).data, gpts = [];
          for (let yy = 0; yy < gc.height; yy++) for (let xx = 0; xx < gc.width; xx++) if (gd[(yy * gc.width + xx) * 4 + 3] > 70) gpts.push([gLeft - 8 + xx, blockTop + yy]);
          if (gpts.length) {
            const sorted = sortPoints(gpts, (pt) => pt[0]);
            units.push({ strokes: [{ cand: sorted, weight: sorted.length }], kind: 'mask', warm: 0.62, bright: 0.95, gold: true });
          }
        }
        glx += adv;
      }
    }

    if (hasTo) {
      const totalRow = toW + colonGap1 + colonW + colonGap2 + (latinNick ? nickW : nicknameChars.reduce((s, ch) => s + nameGs * 1.18, 0));
      const rowLeft = centerX - totalRow / 2;
      // To script mask, drawn at the start of the row
      const tw = Math.ceil(availW), th = Math.ceil(toSize * 1.55);
      const mc = document.createElement('canvas'); mc.width = tw; mc.height = th;
      const mx = mc.getContext('2d', { willReadFrequently: true });
      mx.font = '400 ' + toSize + 'px "Noel Pinyon", "Snowfall Serif", serif';
      mx.textBaseline = 'alphabetic'; mx.fillStyle = '#fff';
      const startX = rowLeft - x0, baseline = toSize * 1.08;
      const grab = () => {
        const d = mx.getImageData(0, 0, tw, th).data, pts = [];
        for (let yy = 0; yy < th; yy++) for (let xx = 0; xx < tw; xx++) if (d[(yy * tw + xx) * 4 + 3] > 70) pts.push([x0 + xx, rowTop + yy]);
        return pts;
      };
      mx.fillText('T', startX, baseline); const tpts = grab();
      mx.clearRect(0, 0, tw, th); mx.fillText('o', startX + wT, baseline); const opts = grab();
      if (tpts.length) {
        let minY = 1e9, maxY = -1e9; for (const pt of tpts) { if (pt[1] < minY) minY = pt[1]; if (pt[1] > maxY) maxY = pt[1]; }
        const cut = minY + (maxY - minY) * 0.31;
        const top = sortPoints(tpts.filter((pt) => pt[1] <= cut), (pt) => pt[0]);
        const rest = sortPoints(tpts.filter((pt) => pt[1] > cut), (pt) => pt[1] * 1.0 + pt[0] * 0.12);
        const strokes = [];
        if (top.length > 8) strokes.push({ cand: top, weight: top.length });
        if (rest.length > 8) strokes.push({ cand: rest, weight: rest.length });
        if (strokes.length) units.push({ strokes, kind: 'mask', warm: 0.92, bright: 1.0 });
      }
      if (opts.length) {
        let mx0 = 0, my0 = 0; for (const pt of opts) { mx0 += pt[0]; my0 += pt[1]; } mx0 /= opts.length; my0 /= opts.length;
        const oo = sortPoints(opts, (pt) => { const a2 = Math.atan2(pt[1] - my0, pt[0] - mx0); return ((a2 + Math.PI / 2) + Math.PI * 4) % (Math.PI * 2); });
        units.push({ strokes: [{ cand: oo, weight: oo.length }], kind: 'mask', warm: 0.92, bright: 1.0 });
      }
      // small Pinyon colon, baseline-aligned with To, then the brush-font nickname centered with To's ink
      const allTo = tpts.concat(opts);
      let ty0 = 1e9, ty1 = -1e9;
      for (const pt of allTo) { if (pt[1] < ty0) ty0 = pt[1]; if (pt[1] > ty1) ty1 = pt[1]; }
      const toCenterY = allTo.length ? (ty0 + ty1) / 2 : rowTop + rowH / 2;
      const nameY = toCenterY - nameGs / 2;
      const colonX = rowLeft + toW + colonGap1;
      const ccw = Math.ceil(colonW) + 8, cch = Math.ceil(toSize * 1.5);
      const cc = document.createElement('canvas'); cc.width = ccw; cc.height = cch;
      const cq = cc.getContext('2d', { willReadFrequently: true });
      cq.font = '400 ' + colonSize + 'px "Noel Pinyon", "Snowfall Serif", serif';
      cq.textBaseline = 'alphabetic'; cq.fillStyle = '#fff'; cq.fillText(':', 4, baseline);
      const cdd = cq.getImageData(0, 0, ccw, cch).data, cpts = [];
      for (let yy = 0; yy < cch; yy++) for (let xx = 0; xx < ccw; xx++) if (cdd[(yy * ccw + xx) * 4 + 3] > 70) cpts.push([colonX - 4 + xx, rowTop + yy]);
      if (cpts.length) {
        const co = sortPoints(cpts, (pt) => pt[1] * 1.0 + pt[0] * 0.02);
        units.push({ strokes: [{ cand: co, weight: co.length }], kind: 'mask', warm: 0.90, bright: 0.90 });
      }
      let nx = colonX + colonW + colonGap2;
      if (latinNick) addNicknameWord(nickname, nx, toCenterY, nickSize, nickW, 0.78, 0.96);
      else for (const ch of nicknameChars) { addGlyph(ch, nx, nameY, nameGs, 0.78, 0.96, 0); nx += nameGs * 1.18; }
    }

    // body: keep explicit newlines, square cells per glyph, all centred in the (slightly shifted) left region
    if (bodyLines.length) {
      const bodyTop = rowTop + rowH + rowGap;
      for (let li = 0; li < bodyLines.length; li++) {
        const line = bodyLines[li]; const cs = Array.from(line);
        let total = 0; for (const ch of cs) total += /\s/.test(ch) ? gs * 0.55 : gs * 1.18;
        let x = centerX - total / 2;
        const cyTop = bodyTop + li * bodyLineH + (bodyLineH - gs) / 2;
        for (const ch of cs) {
          if (/\s/.test(ch)) { x += gs * 0.55; continue; }
          addGlyph(ch, x, cyTop, gs, 0.45, 0.64);
          x += gs * 1.18;
        }
      }
    }
    const halfW = Math.max(2, (nameGs || gs || 20) * 0.060);
    unitCount = units.length;

    // ── 3. turn units + strokes into particle records ─────────────
    const nU = Math.max(1, units.length);
    const totalTarget = mobile ? Math.max(9000, nU * 460) : Math.max(22000, nU * 1800);
    const perUnit = Math.max(mobile ? 220 : 360, Math.min(4200, Math.round(totalTarget / nU)));
    const spanFrac = 0.88;
    const anchors = [[-0.145, 0.36], [0.01, 0.53], [0.145, 0.70]];
    const arr = [];
    const rnd = mulberry32(hashStr(text) ^ 0x9e3779b9);
    const scl = Math.max(0.58, Math.min(1.0, bw / 1440));

    for (let ui = 0; ui < units.length; ui++) {
      const unit = units[ui];
      const charStart = plan.firstStart + ui * plan.step;
      const span0 = charStart + 0.02, span1 = charStart + plan.charDuration * spanFrac;
      let totalW = 0; for (const s of unit.strokes) totalW += Math.max(1, s.weight);
      let cum = 0;
      for (let si = 0; si < unit.strokes.length; si++) {
        const stroke = unit.strokes[si];
        const wgt = Math.max(1, stroke.weight);
        const st0 = span0 + (cum / totalW) * (span1 - span0);
        const st1 = span0 + ((cum + wgt) / totalW) * (span1 - span0);
        cum += wgt;
        const count = Math.max(26, Math.round(perUnit * wgt / totalW));
        const isMask = !!stroke.cand;
        for (let k = 0; k < count; k++) {
          const stream = k % 3;
          let u = rnd(), tx, ty;
          if (isMask) {
            const idx = Math.floor(rnd() * stroke.cand.length);
            tx = stroke.cand[idx][0] + (rnd() - 0.5) * 0.7;
            ty = stroke.cand[idx][1] + (rnd() - 0.5) * 0.7;
            if (stroke.poly) u = nearestU(stroke.poly, tx, ty);
          } else {
            const pt = pointAt(stroke.poly, u);
            const off = (stream - 1) * halfW * 0.78 + (rnd() - 0.5) * halfW * 0.26;
            tx = pt.x - pt.ty * off; ty = pt.y + pt.tx * off;
          }
          const arrival = st0 + u * (st1 - st0) + (rnd() - 0.5) * 0.028;
          const dur = 0.36 + rnd() * 0.18;
          const spawn = arrival - dur;
          const aa = anchors[stream];
          const sx = aa[0] * (I.tall || bh * 0.72) + (rnd() - 0.5) * (I.tall || bh * 0.72) * 0.016;
          const sy = (I.top || 0) + aa[1] * (I.tall || bh * 0.72) + (rnd() - 0.5) * (I.tall || bh * 0.72) * 0.018;
          let sz = (1.0 + Math.pow(rnd(), 1.9) * 2.0) * scl;
          if (rnd() < 0.05) sz *= 1.5;
          let warm = unit.warm + rnd() * 0.10;
          warm = Math.max(0, Math.min(1, warm));
          const bright = unit.bright == null ? 1 : unit.bright;
          arr.push(sx, sy, tx, ty, spawn, bright, dur, stream, sz, rnd(), rnd(), warm, unit.gold ? 1 : 0);
        }
      }
    }
    const data = new Float32Array(arr);
    if (!vao) {
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 52, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 52, 8);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 52, 16);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 52, 32);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 52, 48);
    } else gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    pointCount = Math.round(arr.length / 13);
    builtKey = [text, gText, bw, bh, Math.round(I.top || 0), Math.round(I.tall || 0), (I.xScale || 1).toFixed(3)].join('|');
    return true;
  }

  function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  let tGlobal = 0, last = 0;
  function frame(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    tGlobal += dt;
    const I = window.__noelInterlude;
    veil.classList.toggle('is-on', !!(I && I.active && !I.expanded));
    if (I && I.w && I.h) resize(I.w, I.h);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!I || !I.active) { requestAnimationFrame(frame); return; }

    const key = [I.text, (I.plan && I.plan.greeting) || '', Math.round(I.w), Math.round(I.h), Math.round(I.top || 0), Math.round(I.tall || 0), (I.xScale || 1).toFixed(3)].join('|');
    if (key !== builtKey) {
      ensureHanzi(I.text || '');
      const fontsOk = document.fonts && document.fonts.check('400 150px "Noel Pinyon"') && document.fonts.check('400 24px "Noel Art"') && document.fonts.check('400 24px "Noel Nick"');
      if (!fontsOk) { try { document.fonts.load('400 150px "Noel Pinyon"'); document.fonts.load('400 24px "Noel Art"'); document.fonts.load('400 24px "Noel Nick"'); } catch (e) {} requestAnimationFrame(frame); return; }
      try { build(I); } catch (err) { console.warn('[noel] interlude build', err); }
    }
    if (!pointCount) { requestAnimationFrame(frame); return; }
    const fade = I.expanded ? 1 - smoothstep(0.03, 0.62, I.scatter || 0) : 1;
    if (fade <= 0.001) { requestAnimationFrame(frame); return; }
    gl.useProgram(prog);
    gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uElapsed, I.elapsed || 0); gl.uniform1f(U.uTreeCx, I.cx || 0);
    gl.uniform1f(U.uFade, fade); gl.uniform1f(U.uTime, tGlobal);
    gl.bindVertexArray(vao);
    for (let tr = 0; tr < 4; tr++) { gl.uniform1f(U.uTrail, tr); gl.drawArrays(gl.POINTS, 0, pointCount); }
    gl.bindVertexArray(null);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.NoelInterlude = {
    getState() { const I = window.__noelInterlude; return { active: !!(I && I.active), points: pointCount, units: unitCount, key: builtKey, elapsed: I ? +(I.elapsed || 0).toFixed(2) : 0, done: !!(I && I.done) }; }
  };
})();
