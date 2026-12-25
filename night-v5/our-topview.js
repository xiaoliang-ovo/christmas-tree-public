/* v10.0 · ambient top-view: after the galaxy is scattered, clicking again gives an oblique top-down,
   slowly auto-rotating particle Christmas tree on the left: gold Merry Christmas; snow keeps falling.
   Reads window.__noelTopView { amt, active } published by experience.js. */
(() => {
  'use strict';
  const stage = document.getElementById('stage');
  if (!stage) return;
  const snowCanvas = document.getElementById('ourSnow');
  const objects = document.getElementById('objects');

  const wrap = document.createElement('div');
  wrap.id = 'ourTopView'; wrap.className = 'our-top-view'; wrap.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas'); canvas.id = 'ourTopCanvas'; wrap.appendChild(canvas);
  stage.insertBefore(wrap, snowCanvas || objects);

  const overlay = document.createElement('div');
  overlay.id = 'topOverlay'; overlay.className = 'top-overlay'; overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = '<div id="topGreeting"></div><div id="topStar"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="noelStarFill" cx="50%" cy="46%" r="55%"><stop offset="0" stop-color="#fffdf2"/><stop offset=".38" stop-color="#fff0c2"/><stop offset=".7" stop-color="#ffd47e"/><stop offset="1" stop-color="#f7b753"/></radialGradient></defs><path d="M50 3 L59 41 L97 50 L59 59 L50 97 L41 59 L3 50 L41 41 Z" fill="url(#noelStarFill)"/><circle cx="50" cy="50" r="6.5" fill="#fffdf3"/></svg></div><div id="topSignature" aria-hidden="true"><canvas id="topSignatureCanvas"></canvas></div>';
  stage.insertBefore(overlay, objects || null);
  const greeting = overlay.querySelector('#topGreeting');
  greeting.textContent = (window.NOEL_INTERLUDE && window.NOEL_INTERLUDE.greeting) || 'Merry Christmas';
  const star = overlay.querySelector('#topStar');
  // v11.20 · flowing-particle signature on the right of the final view
  const sigWrap = overlay.querySelector('#topSignature');
  const sigCanvas = overlay.querySelector('#topSignatureCanvas');
  const sigCtx = sigCanvas.getContext('2d');
  const SIG_TEXT = (window.NoelPublic && window.NoelPublic.state.signature) || 'with love';
  const Sig = { ready: false, particles: [], count: 0, w: 0, h: 0, dpr: 1, fs: 0, enterAt: 0 };

  const USE_RING = false;  // v10.1: we now tilt the real PhotonTree instead of this ring cloud
  wrap.style.display = 'none';
  star.style.display = 'none';
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPose;  // x,z,y,size (tree) or screenX,screenY,0,size (sky)
layout(location=1) in vec4 aTint;  // rgb, alpha
layout(location=2) in vec4 aMeta;  // phase, sky flag, twinkle speed, depth layer
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uDpr, uTime, uAngle, uRadius, uHeight, uTilt;
out vec3 vColor;
out float vA;
void main() {
  float tw = 0.72 + 0.28 * sin(uTime * aMeta.z + aMeta.x * 6.28318);
  if (aMeta.y > 0.5) {
    vec2 p = vec2((aPose.x * .5 + .5) * uRes.x, (aPose.y * .5 + .5) * uRes.y);
    gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.);
    gl_PointSize = clamp(aPose.w * uDpr * (1. + .28 * sin(uTime * .6 + aMeta.x * 23.)), 1., 9.);
    vColor = aTint.rgb; vA = aTint.a * tw;
    return;
  }
  float cs = cos(uAngle), sn = sin(uAngle);
  float rx = aPose.x * cs + aPose.z * sn;
  float rz = aPose.z * cs - aPose.x * sn;
  vec2 p = uCenter + vec2(rx * uRadius, (aPose.y - .5) * uHeight + rz * uTilt);
  p.y += sin(uTime * .37 + aMeta.x * 4.0 + aPose.y * 6.0) * 1.7;
  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.);
  float depth = .76 + .36 * (rz * .5 + .5);
  gl_PointSize = clamp(aPose.w * uDpr * depth, 1., 26.);
  vColor = aTint.rgb;
  vA = aTint.a * tw * (.70 + .30 * depth);
}`;
  const FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vA;
out vec4 outColor;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float r2 = dot(p, p);
  if (r2 > 1.) discard;
  float core = exp(-r2 * 8.5);
  float halo = exp(-r2 * 2.2) * 0.36;
  float a = (core + halo) * vA;
  if (a < .002) discard;
  outColor = vec4(vColor * a, a);
}`;
  let prog = null, U = null;
  if (gl) {
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      U = {}; for (const n of ['uRes', 'uCenter', 'uDpr', 'uTime', 'uAngle', 'uRadius', 'uHeight', 'uTilt']) U[n] = gl.getUniformLocation(prog, n);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
    } catch (err) { console.warn('[noel] topview shader', err); prog = null; }
  }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const rand = mulberry32(0x51C2A5);
  const arr = [];
  function add(x, y, z, size, r, g, b, a, phase, tw, sky) { arr.push(x, y, z, size, r, g, b, a, phase, tw, sky || 0, 0); }
  const cool = [0.88, 0.93, 1.0], ice = [0.70, 0.83, 1.0], lav = [0.77, 0.79, 1.0], rose = [1.0, 0.77, 0.70], gold = [1.0, 0.80, 0.52], cream = [1.0, 0.93, 0.76], peach = [1.0, 0.71, 0.46];
  function pick(colors) { return colors[Math.floor(rand() * colors.length)]; }
  const radiusAt = (y) => 0.075 + 0.86 * Math.pow(Math.max(0, Math.min(1, y)), 0.84);

  // rings (tiers) — the layered silhouette seen from above
  const tiers = [0.105, 0.235, 0.37, 0.505, 0.64, 0.775, 0.90, 0.992];
  for (const ty of tiers) {
    const rr = radiusAt(ty);
    const n = Math.round((1200 + 2200 * rr) * (ty < .15 ? 1.8 : 1));
    for (let i = 0; i < n; i++) {
      const th = rand() * Math.PI * 2, r = rr * (0.965 + 0.06 * rand());
      const x = Math.cos(th) * r, z = Math.sin(th) * r;
      const y = ty + (rand() - .5) * 0.022;
      const col = pick(rand() < .3 ? [cream, gold, rose] : [cool, cool, ice, lav, cream]);
      const bead = rand() < 0.018;
      add(x, y, z, bead ? 3.5 + rand() * 4.2 : 1.35 + Math.pow(rand(), 1.8) * 2.7, col[0], col[1], col[2], bead ? .98 : .66 + rand() * .34, rand(), .55 + rand() * 1.8, 0);
    }
  }
  // soft inner volume
  for (let i = 0; i < 15000; i++) {
    const y = rand(); const rr = radiusAt(y) * (0.78 + 0.24 * rand()); const th = rand() * Math.PI * 2;
    const col = pick([cool, cool, ice, lav, cream, gold]);
    add(Math.cos(th) * rr, y, Math.sin(th) * rr, 1.0 + Math.pow(rand(), 1.7) * 2.1, col[0], col[1], col[2], .28 + rand() * .5, rand(), .6 + rand() * 1.6, 0);
  }
  // two golden spiral ribbons winding up the cone
  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < 1850; i++) {
      const t = rand(); const y = .055 + .925 * t;
      const th = arm * Math.PI + t * Math.PI * 2 * 3.4 + Math.sin(t * 9.0) * .14 + (rand() - .5) * .055;
      const rr = radiusAt(y) + .018 + (rand() - .5) * .028;
      const col = pick(rand() < .25 ? [cream, peach] : [gold, gold, cream]);
      add(Math.cos(th) * rr, y + (rand() - .5) * .012, Math.sin(th) * rr, 1.2 + Math.pow(rand(), 1.6) * 2.9, col[0], col[1], col[2], .62 + rand() * .36, rand(), .8 + rand() * 2.0, 0);
    }
  }
  // wide golden dust pool around the base (like the reference screenshot)
  for (let i = 0; i < 5200; i++) {
    const rr = 0.32 + 1.30 * Math.sqrt(rand()); const th = rand() * Math.PI * 2;
    const col = pick(rand() < .72 ? [gold, gold, peach, cream] : [cool, lav, rose]);
    add(Math.cos(th) * rr, .845 + rand() * .16, Math.sin(th) * rr, .65 + Math.pow(rand(), 1.5) * 1.6, col[0], col[1], col[2], .15 + rand() * .28, rand(), .5 + rand() * 1.5, 0);
  }
  // sky dust / stars (fixed screen-space, twinkling)
  for (let i = 0; i < 1700; i++) {
    const sx = rand() * 2 - 1, sy = rand() * 2 - 1;
    const col = pick(rand() < .22 ? [gold, cream] : [cool, cool, ice, lav]);
    add(sx, sy, 0, .6 + Math.pow(rand(), 2.0) * 1.8, col[0], col[1], col[2], .18 + rand() * .45, rand(), .35 + rand() * 1.2, 1);
  }
  // bright cluster at the very top (plus the DOM star)
  for (let i = 0; i < 70; i++) {
    const th = rand() * Math.PI * 2, rr = rand() * .055;
    add(Math.cos(th) * rr, .025 + rand() * .06, Math.sin(th) * rr, 3.0 + rand() * 6.0, 1.0, .92 + rand() * .07, .72 + rand() * .25, .74 + rand() * .25, rand(), 1.0 + rand() * 1.5, 0);
  }
  let vao = null, buf = null, pointCount = 0;
  if (prog) {
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 48, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 48, 16);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, 32);
    gl.bindVertexArray(null); pointCount = Math.round(arr.length / 12);
  }

  let w = 0, h = 0, dpr = 1, ang = 0, last = 0, amt = 0;
  const dbg = {};
  const G = { cx: 0, cy: 0, R: 0, H: 0, T: 0 };
  function sizeNow() {
    w = stage.clientWidth || window.innerWidth; h = stage.clientHeight || window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const mobile = w < 620, m = Math.min(w, h);
    G.R = m * (mobile ? .18 : .278); G.H = m * (mobile ? .22 : .245); G.T = G.R * .42;
    G.cx = w * .5; G.cy = h * (mobile ? .52 : .53);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    star.style.left = G.cx + 'px';
    star.style.top = (G.cy - G.H * .5 + (mobile ? 0 : -4)) + 'px';
  }
  // v11.20 · flowing-particle signature: sample Pacifico (Noel Script) ink and stream it into drifting gold dust.
  function buildSignature() {
    if (!document.fonts || !document.fonts.check('400 24px "Noel Script"')) {
      try { document.fonts.load('400 56px "Noel Script"').then(() => { if (amt > .003) buildSignature(); }); } catch (e) {}
      return;
    }
    const fs = Math.max(18, parseFloat(getComputedStyle(sigWrap).fontSize) || 40);
    const ss = 2;
    const oc = document.createElement('canvas');
    oc.width = Math.ceil(fs * 6.2 * ss); oc.height = Math.ceil(fs * 2.35 * ss);
    const q = oc.getContext('2d', { willReadFrequently: true });
    q.scale(ss, ss);
    q.font = '400 ' + fs + 'px "Noel Script", "Noel Art", serif';
    q.textAlign = 'left'; q.textBaseline = 'alphabetic'; q.fillStyle = '#fff';
    q.fillText(SIG_TEXT, fs * .25, fs * 1.36);
    const iw = oc.width, ih = oc.height, d = q.getImageData(0, 0, iw, ih).data;
    let minX = iw, maxX = -1, minY = ih, maxY = -1; const raw = [];
    for (let yy = 0; yy < ih; yy++) for (let xx = 0; xx < iw; xx++) if (d[(yy * iw + xx) * 4 + 3] > 72) {
      raw.push(xx, yy); if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (yy < minY) minY = yy; if (yy > maxY) maxY = yy;
    }
    if (!raw.length) return;
    const pad = Math.max(5, fs * .12);
    const cssW = Math.ceil((maxX - minX + 1) / ss + pad * 2), cssH = Math.ceil((maxY - minY + 1) / ss + pad * 2);
    const all = [];
    for (let k = 0; k < raw.length; k += 2) all.push([(raw[k] - minX) / ss + pad, (raw[k + 1] - minY) / ss + pad]);
    // (raw holds x,y pairs; every pixel at 2× sampling is kept below — higher density keeps tiny letters legible)
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = all[i]; all[i] = all[j]; all[j] = t; }
    const target = Math.max(1600, Math.min(5200, Math.round(cssW * cssH * .60)));
    const pick = all.slice(0, Math.min(target, all.length));
    const cols = [[255, 232, 180], [255, 246, 218], [246, 207, 133], [255, 225, 166]];
    Sig.particles = pick.map(([x, y]) => {
      const col = cols[Math.floor(Math.random() * cols.length)];
      return { x, y, ph: Math.random() * 6.283, rad: .25 + Math.random() * 1.0, sp: .6 + Math.random() * 1.4,
        size: .7 + Math.pow(Math.random(), 1.6) * 1.25, a: .5 + Math.random() * .5,
        delay: Math.random() * .32, big: Math.random() < .04, r: col[0], g: col[1], b: col[2] };
    });
    Sig.w = cssW; Sig.h = cssH; Sig.fs = fs; Sig.dpr = Math.min(window.devicePixelRatio || 1, 2);
    Sig.count = Sig.particles.length; Sig.ready = true; Sig.enterAt = 0;
    sigCanvas.width = Math.round(cssW * Sig.dpr); sigCanvas.height = Math.round(cssH * Sig.dpr);
    sigCanvas.style.width = cssW + 'px'; sigCanvas.style.height = cssH + 'px';
  }
  function drawSignature(now) {
    if (!Sig.ready || !Sig.particles.length) return;
    if (!Sig.enterAt) Sig.enterAt = now;
    const t = now / 1000, e = Math.min(1, (now - Sig.enterAt) / 1150);
    const ctx = sigCtx, dpr = Sig.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, Sig.w, Sig.h);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of Sig.particles) {
      const u = Math.min(1, Math.max(0, (e - p.delay) / .62));
      const ea = u * u * (3 - 2 * u);
      const flowX = Math.sin(t * .66 * p.sp + p.ph) * p.rad * .55 + Math.sin(t * .27 + p.y * .055) * .7;
      const flowY = Math.cos(t * .71 * p.sp + p.ph) * p.rad * .48;
      const x = p.x + flowX + (1 - ea) * (24 + p.a * 80);
      const y = p.y + flowY + (1 - ea) * Math.sin(p.ph) * 7;
      const tw = .62 + .38 * Math.sin(t * (1.05 + p.sp * .75) + p.ph * 1.7);
      const al = ea * p.a * .92 * tw;
      if (al < .01) continue;
      ctx.fillStyle = 'rgba(' + p.r + ',' + p.g + ',' + p.b + ',' + al.toFixed(3) + ')';
      if (p.big) { ctx.beginPath(); ctx.arc(x, y, p.size * 2.7, 0, 6.283); ctx.fill(); }
      ctx.beginPath(); ctx.arc(x, y, p.size, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (document.fonts && document.fonts.load) {
    try { document.fonts.load('400 56px "Noel Script"').then(() => { buildSignature(); }); } catch (e) {}
  }
  let sigRz = 0;
  window.addEventListener('resize', () => { clearTimeout(sigRz); sigRz = setTimeout(() => { if (amt > .003) buildSignature(); }, 140); }, { passive: true });
  window.NoelTopSignature = { getState() { return { text: SIG_TEXT, ready: Sig.ready, count: Sig.count, font: 'Noel Script', fs: Sig.fs, w: Sig.w, h: Sig.h, visible: amt > .5, enterAt: Sig.enterAt }; } };

  function frame(now) {
    requestAnimationFrame(frame);
    const S = window.__noelTopView || { amt: 0 };
    amt = Math.max(0, Math.min(1, S.amt || 0));
    wrap.style.opacity = amt.toFixed(3);
    overlay.style.opacity = amt.toFixed(3);
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (amt < 0.003) { if (Sig.enterAt) Sig.enterAt = 0; return; }
    if (!Sig.ready && document.fonts && document.fonts.check('400 24px "Noel Script"')) buildSignature();
    drawSignature(now);
    if (!USE_RING) return;
    if (!w || Math.round(stage.clientWidth) !== w || Math.round(stage.clientHeight) !== h) sizeNow();
    if (!prog || !vao) return;
    ang += dt * 0.080 * (0.25 + 0.75 * amt);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uCenter, G.cx, G.cy);
    gl.uniform1f(U.uDpr, dpr); gl.uniform1f(U.uTime, now / 1000);
    gl.uniform1f(U.uAngle, ang); gl.uniform1f(U.uRadius, G.R); gl.uniform1f(U.uHeight, G.H); gl.uniform1f(U.uTilt, G.T);
    gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, pointCount); gl.bindVertexArray(null);
    dbg.uH = gl.getUniform(prog, U.uHeight); dbg.uR = gl.getUniform(prog, U.uRadius); dbg.uC = gl.getUniform(prog, U.uCenter); dbg.geoH = G.H;
  }
  requestAnimationFrame(frame);
  window.NoelTopView = { getState() { return { amt, angle: ang, points: pointCount, w, h, geo: { ...G }, dbg }; } };
})();
