/* v11.3 · opening: a foggy, rain-beaded window. Swipe the fog to reveal the user's real
   finger-drawn glass photo (tree + Merry Christmas), tap its star to hand off into the film. */
(() => {
  'use strict';
  const CFG = window.NOEL_INTERLUDE || {};
  const GREETING = String(CFG.greeting || 'Merry Christmas').trim() || 'Merry Christmas';
  const root = document.createElement('div');
  root.id = 'noelIntro';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '起雾的窗');
  root.innerHTML = '<canvas id="introOutside" aria-hidden="true"></canvas>'
    + '<div id="introAmbient" aria-hidden="true"></div>'
    + '<img id="introPhoto" alt="" aria-hidden="true" draggable="false" src="' + (window.NoelPublic ? window.NoelPublic.getIntroPhoto() : './assets/intro/ref-window-feather.png') + '">'
    + '<canvas id="introArt" aria-hidden="true"></canvas>'
    + '<canvas id="introSpark" aria-hidden="true"></canvas>'
    + '<canvas id="introFog"></canvas>'
    + '<canvas id="introDrops" aria-hidden="true"></canvas>'
    + '<div id="introDim" aria-hidden="true"></div>'
    + '<canvas id="introFly" aria-hidden="true"></canvas>'
    + '<div id="introFlash" aria-hidden="true"></div>'
    + '<div id="introHint" role="status" aria-live="polite">在雾气上左右来回滑动，擦亮这个夜晚</div>'
    + '<div id="introProg" aria-hidden="true"><i></i></div>'
    + '<button id="introStarBtn" type="button" aria-label="轻触树顶的星星，点亮圣诞树"></button>';
  document.body.appendChild(root);
  document.body.classList.add('noel-intro-on');

  const cOut = document.getElementById('introOutside'), cArt = document.getElementById('introArt');
  const cSpark = document.getElementById('introSpark'), cFog = document.getElementById('introFog');
  const cDrops = document.getElementById('introDrops'), cFly = document.getElementById('introFly'), flash = document.getElementById('introFlash');
  const hint = document.getElementById('introHint'), prog = document.getElementById('introProg');
  const starBtn = document.getElementById('introStarBtn');
  const photoEl = document.getElementById('introPhoto');
  const gOut = cOut.getContext('2d'), gArt = cArt.getContext('2d'), gSpark = cSpark.getContext('2d');
  const gFog = cFog.getContext('2d'), gDrops = cDrops.getContext('2d'), gFly = cFly.getContext('2d');
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  let W = 0, H = 0, DPR = 1;
  let L = null;
  let phase = 'wipe'; // wipe → revealing → revealed → leaving
  let total = 0, reversals = 0, lastDir = 0, need = 1;
  let down = false, lastX = 0, lastY = 0, moveSum = 0;
  let wipes = [];
  let fogBase = null;
  let finished = false;
  let hoverStar = false;
  let flightStart = 0;
  let flightTarget = null;
  const FLIGHT = 1.35;
  let lastFlightU = 0;
  const api = { active: true, _after: null };
  window.NoelIntro = api;
  api.after = (fn) => { api._after = fn; if (finished) fn(); };

  const SUN = { x: 0, y: 0 };

  // Source: 1170×1340 high-resolution window photo (the earlier 1170×2532 screenshot crop).
  // Star centre measured on the source: (583, 452), outer radius ≈ 46 px.
  const STAR_FX = 583 / 1170, STAR_FY = 452 / 1340, STAR_FR = 46 / 1340;
  function layout() {
    const mob = W < 620;
    const imgH = mob ? (W * 1.12) * 1340 / 1170 : H * .86;
    const imgW = imgH * 1170 / 1340;
    const imgX = (W - imgW) * .5;
    const imgY = mob ? H * .16 : H * .015;
    const cx = imgX + imgW * STAR_FX;
    const topY = imgY + imgH * STAR_FY;
    const starR = Math.max(mob ? 16 : 20, imgH * STAR_FR);
    const starHit = Math.max(mob ? 32 : 34, starR * 1.75);
    L = { mob, cx, topY, starR, starHit, photo: { x: imgX, y: imgY, w: imgW, h: imgH } };
    need = Math.min(W, H) * .82;
    SUN.x = cx; SUN.y = topY;
    if (photoEl) {
      photoEl.style.left = imgX.toFixed(2) + 'px'; photoEl.style.top = imgY.toFixed(2) + 'px';
      photoEl.style.width = imgW.toFixed(2) + 'px'; photoEl.style.height = imgH.toFixed(2) + 'px';
    }
    starBtn.style.left = cx + 'px'; starBtn.style.top = topY + 'px';
    starBtn.style.width = (starHit * 2) + 'px'; starBtn.style.height = (starHit * 2) + 'px';
    flash.style.left = cx + 'px'; flash.style.top = topY + 'px';
  }

  function resizeAll() {
    W = Math.max(2, window.innerWidth); H = Math.max(2, window.innerHeight);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [cOut, cArt, cSpark, cFog, cDrops, cFly]) {
      c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    }
    for (const g of [gOut, gArt, gSpark, gFog, gDrops, gFly]) g.setTransform(DPR, 0, 0, DPR, 0, 0);
    layout();
    drawDrops(); // persistent rain beads; the real photo is a CSS layer underneath
    fogBase = buildFogBase();
    redrawFog();
    updateProgress();
  }

  // ── blurred winter outside (CSS blur applied to this canvas) ──
  function drawOutside() {
    const c = gOut; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    let g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#010206'); g.addColorStop(.42, '#030b15'); g.addColorStop(.72, '#071521'); g.addColorStop(1, '#03090f');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const r = mulberry32(0x51A7);
    for (let i = 0; i < 90; i++) {
      const x = r() * W, y = r() * H * .68, s = .35 + r() * 1.25;
      c.fillStyle = 'rgba(220,234,255,' + (.12 + .5 * r()).toFixed(3) + ')';
      c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    const bands = [
      { b: .205, a: .034, c1: 'rgba(45,225,165,', c2: 'rgba(80,110,255,', al: .22, ph: .6 },
      { b: .315, a: .05, c1: 'rgba(80,220,160,', c2: 'rgba(145,70,245,', al: .19, ph: 2.1 },
      { b: .405, a: .041, c1: 'rgba(110,105,250,', c2: 'rgba(35,210,175,', al: .16, ph: 4.0 },
    ];
    for (const bnd of bands) for (let k = 0; k < 3; k++) {
      c.beginPath();
      for (let x = -20; x <= W + 20; x += 16) {
        const t = x / W;
        const y = H * (bnd.b + Math.sin(t * 5.1 + bnd.ph + k * .5) * bnd.a + Math.sin(t * 11.7 + bnd.ph * 1.6) * bnd.a * .45 + (k - 1) * .025);
        if (x === -20) c.moveTo(x, y); else c.lineTo(x, y);
      }
      const gg = c.createLinearGradient(0, H * (bnd.b - bnd.a * 2.5), 0, H * (bnd.b + bnd.a * 3.5));
      gg.addColorStop(0, bnd.c1 + '0)'); gg.addColorStop(.35, bnd.c1 + (bnd.al * (1 - k * .15)).toFixed(3) + ')');
      gg.addColorStop(.7, bnd.c2 + (bnd.al * .6).toFixed(3) + ')'); gg.addColorStop(1, bnd.c2 + '0)');
      c.strokeStyle = gg; c.lineWidth = H * [.095, .06, .032][k]; c.lineCap = 'round'; c.stroke();
    }
    c.restore();
    function ridge(base, amp, seed, col) {
      const rr = mulberry32(seed); c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * base);
      for (let x = 0; x <= W + 20; x += W * (.025 + rr() * .04)) c.lineTo(Math.min(W, x), H * (base + (rr() - .5) * amp));
      c.lineTo(W, H); c.closePath(); c.fillStyle = col; c.fill();
    }
    ridge(.69, .07, 0x1123, '#07131d'); ridge(.75, .05, 0x5533, '#050d15');
    const sg = c.createLinearGradient(0, H * .70, 0, H);
    sg.addColorStop(0, '#0d2130'); sg.addColorStop(.45, '#091724'); sg.addColorStop(1, '#040a11');
    c.fillStyle = sg; c.fillRect(0, H * .72, W, H * .28);
    for (let i = 0; i < 34; i++) {
      const x = r() * W, base = H * (.712 + r() * .045), hh = H * (.018 + r() * .05), ww = hh * .31;
      c.fillStyle = '#030a10'; c.beginPath(); c.moveTo(x, base - hh); c.lineTo(x + ww, base); c.lineTo(x - ww, base); c.closePath(); c.fill();
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 150; i++) {
      const x = r() * W, y = H * (.73 + r() * .26), s = .35 + r() * 1.1;
      c.fillStyle = 'rgba(205,224,246,' + (.06 + .22 * r()).toFixed(3) + ')'; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
    }
    // soft warm haze behind the middle/lower window so the dark finger sketch can read
    let hz = c.createRadialGradient(W * .5, H * .58, 0, W * .5, H * .58, Math.min(W, H) * .55);
    hz.addColorStop(0, 'rgba(255,186,112,.16)'); hz.addColorStop(.45, 'rgba(255,162,80,.07)'); hz.addColorStop(1, 'rgba(255,160,80,0)');
    c.fillStyle = hz; c.fillRect(0, 0, W, H);
    // a very soft glow behind the greeting
    let tg = c.createRadialGradient(W * .5, H * .735, 0, W * .5, H * .735, Math.min(W, H) * .30);
    tg.addColorStop(0, 'rgba(255,220,160,.13)'); tg.addColorStop(1, 'rgba(255,220,160,0)');
    c.fillStyle = tg; c.fillRect(0, 0, W, H);
    // blurred street / bokeh lights (like a car window at night)
    const cols = [[255,194,105], [255,143,95], [120,225,180], [120,165,255], [255,232,190], [255,118,118], [170,150,255]];
    const nb = W < 620 ? 20 : 40;
    for (let i = 0; i < nb; i++) {
      const col = cols[Math.floor(r() * cols.length)];
      const x = W * (.04 + r() * .92), y = H * (.43 + r() * .5), rad = (H * (.011 + Math.pow(r(), 1.6) * .055)) * (W < 620 ? .8 : 1);
      const a = .07 + r() * .20;
      let bg = c.createRadialGradient(x, y, 0, x, y, rad);
      bg.addColorStop(0, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (a * 1.8).toFixed(3) + ')');
      bg.addColorStop(.35, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + a.toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0)');
      c.fillStyle = bg; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill();
      if (r() < .35) { c.fillStyle = 'rgba(255,245,225,' + (a * 1.5).toFixed(3) + ')'; c.beginPath(); c.arc(x, y, rad * .16, 0, TAU); c.fill(); }
    }
    c.restore();
  }

  // ── finger-sketched tree + greeting + base star (static, sharp) ──
  function drawStarPath(c, x, y, r, inner) {
    inner = inner || .44; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * inner : r;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }
  function drawArt() {
    if (!L) return;
    const c = gArt; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    const { cx, topY, botY, halfW, starR } = L;
    const r = mulberry32(0xA11CE);
    const unit = W < 620 ? .58 : 1;
    const strokes = [];
    const addStroke = (pts, w, a) => strokes.push({ pts, w: w * unit, a });
    const topTree = topY + starR * .96 + 8 * unit;
    const treeH = botY - topTree;
    // Eight hand-scribbled tiers: looping rows that grow wider toward the base,
    // alternating tilt, slightly off-centre and scratched with diagonal marks.
    const tiers = 11;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const yc = topTree + treeH * (.015 + .97 * Math.pow(t, 1.16));
      const w = halfW * (.15 + .85 * Math.pow(t, .92));
      const cxi = cx + halfW * .045 * Math.sin(t * 4.8 + .8);
      for (let pass = 0; pass < 2; pass++) {
        const pts = [], N = 58, turns = pass ? .62 : 1.04, ph = pass * 2.05 + i * .86;
        const tilt = (i % 2 ? 1 : -1) * (pass ? .10 : .16);
        for (let j = 0; j <= N; j++) {
          const u = j / N, ang = u * TAU * turns + ph;
          const x = cxi + Math.cos(ang) * w * (.92 + .08 * Math.sin(u * 9 + i * 1.3)) + (r() - .5) * 4 * unit;
          const y = yc + Math.sin(ang) * w * .30 + (u - .5) * w * tilt + (r() - .5) * 3.4 * unit;
          pts.push([x, y]);
        }
        addStroke(pts, pass ? 4.2 : 5.9, pass ? .67 : .85);
      }
      if (i > 0) {
        const pts = [], dir = i % 2 ? 1 : -1, N = 14;
        for (let j = 0; j <= N; j++) {
          const u = j / N;
          pts.push([cxi + dir * (u * 2 - 1) * w * .93, yc + Math.sin(u * Math.PI * 2.2 + i) * w * .14 + dir * (u - .5) * w * .25]);
        }
        addStroke(pts, 3.1, .5);
      }
    }
    // A wavy spine breaks up the gaps between the scribbled tiers.
    {
      const pts = [], N = 36;
      for (let j = 0; j <= N; j++) { const u = j / N; pts.push([cx + Math.sin(u * 11 + .4) * halfW * .13 + (r() - .5) * 3 * unit, topTree + treeH * u]); }
      addStroke(pts, 3.0, .42);
    }
    // Long looping swooshes at the base, like the reference's wide bottom loops.
    for (let k = 0; k < 2; k++) {
      const pts = [], N = 58;
      for (let j = 0; j <= N; j++) {
        const u = j / N, ang = u * TAU * (1.05 + k * .28) + k * 1.2;
        pts.push([cx + Math.cos(ang) * halfW * (1.0 + .03 * k) + (r() - .5) * 3 * unit, botY - 2 * unit + Math.sin(ang) * halfW * .14 - k * 7 * unit + (r() - .5) * 2 * unit]);
      }
      addStroke(pts, 4.5, .78);
    }
    for (let k = -1; k <= 1; k++) addStroke([[cx + k * 6 * unit, botY - 5 * unit], [cx + k * 8 * unit, botY + 8 * unit], [cx + k * 4 * unit, botY + 16 * unit], [cx + k * 11 * unit, botY + 27 * unit]], 3.2, .82);
    // short neck: the star sits just above the top tier
    addStroke([[cx + unit, topY + starR * .45], [cx + 2 * unit, topY + starR * .82], [cx - 2 * unit, topTree + 4 * unit]], 5.2, .86);

    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    for (const st of strokes) {
      c.beginPath(); st.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
      c.strokeStyle = 'rgba(255,228,187,.09)'; c.lineWidth = st.w + 7 * unit;
      c.shadowColor = 'rgba(255,210,150,.22)'; c.shadowBlur = 10; c.stroke();
    }
    c.shadowBlur = 0;
    for (let pass = 0; pass < 2; pass++) for (const st of strokes) {
      c.beginPath();
      st.pts.forEach((p, i) => { const jx = pass ? (r() - .5) * 1.8 : 0, jy = pass ? (r() - .5) * 1.8 : 0; i ? c.lineTo(p[0] + jx, p[1] + jy) : c.moveTo(p[0] + jx, p[1] + jy); });
      c.strokeStyle = 'rgba(4,7,10,' + (st.a * (pass ? .58 : 1)).toFixed(3) + ')'; c.lineWidth = st.w; c.stroke();
    }
    c.restore();

    // Hand-scribbled 5-point star, slightly rotated, with a faint wet rim.
    c.save(); c.translate(cx, topY); c.rotate(-.06); c.lineJoin = 'round';
    drawStarPath(c, 0, 0, starR); c.fillStyle = 'rgba(5,8,11,.95)'; c.fill();
    c.lineWidth = Math.max(1.4, 2.0 * unit); c.strokeStyle = 'rgba(255,232,194,.30)'; c.stroke();
    c.restore();

    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const a = r() * TAU, rr = Math.sqrt(r()); const x = cx + Math.cos(a) * halfW * 1.2 * rr, y = topY + (botY - topY) * .55 + Math.sin(a) * (botY - topY) * .58 * rr;
      c.fillStyle = 'rgba(255,231,192,' + (.06 + r() * .22).toFixed(3) + ')'; c.beginPath(); c.arc(x, y, .5 + r() * 1.5 * unit, 0, TAU); c.fill();
    }
    c.restore();

    // Casual hand-lettered greeting, closer to the marker writing in the reference.
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '600 ' + L.textSize + 'px "Noel Caveat", "Noel Pinyon", cursive';
    c.translate(cx, L.textY); c.rotate(-.035);
    c.lineJoin = 'round'; c.lineWidth = Math.max(1.4, 2.2 * unit); c.strokeStyle = 'rgba(255,234,199,.32)'; c.strokeText(GREETING, 0, 0);
    c.fillStyle = 'rgba(5,8,12,.94)'; c.fillText(GREETING, 0, 0);
    c.restore();
  }

  // ── per-frame pulsing star glow & twinkles ──
  function drawSpark(t) {
    if (!L) return;
    const c = gSpark; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    const pul = .5 + .5 * Math.sin(t * 2.35);
    const boost = hoverStar ? 1.55 : 1;
    c.save(); c.globalCompositeOperation = 'lighter';
    const rad = L.starR * (1.55 + .55 * pul) * boost;
    const g = c.createRadialGradient(L.cx, L.topY, 0, L.cx, L.topY, rad);
    g.addColorStop(0, 'rgba(255,240,203,' + ((.07 + .16 * pul) * boost).toFixed(3) + ')');
    g.addColorStop(.45, 'rgba(255,208,128,' + ((.05 + .08 * pul) * boost).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,190,90,0)');
    c.fillStyle = g; c.beginPath(); c.arc(L.cx, L.topY, rad, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,237,197,' + ((.20 + .40 * pul) * boost).toFixed(3) + ')'; c.lineWidth = 1.05; c.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + .22, len = L.starR * (1.30 + .55 * pul + (k % 2) * .28);
      c.beginPath(); c.moveTo(L.cx + Math.cos(a) * L.starR * .42, L.topY + Math.sin(a) * L.starR * .42); c.lineTo(L.cx + Math.cos(a) * len, L.topY + Math.sin(a) * len); c.stroke();
    }
    c.fillStyle = 'rgba(255,232,188,' + ((.05 + .10 * pul) * boost).toFixed(3) + ')';
    drawStarPath(c, L.cx, L.topY, L.starR * .94); c.fill();
    c.restore();
  }

  // ── star lights up, flies into the distance, leaves a luminous particle trail ──
  // where the film's light-head first appears (bottom of the growing tree)
  function filmStartPoint() {
    try {
      const e = window.__noelEve;
      if (!e || !e.scene || !e.scene.box || typeof window.spiralAt !== 'function') return null;
      const st = e.state(e.now());
      const pt = window.spiralAt(e.scene.box, 0, st.angle + .055 * FLIGHT);
      if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) return { x: pt.x, y: pt.y };
    } catch (err) {}
    return null;
  }
  // cubic arc: up-right first, then a long swoop down to the film's opening point
  function flightPos(u) {
    const t = clamp(u, 0, 1);
    const tx = flightTarget ? flightTarget.x : L.cx + W * .18;
    const ty = flightTarget ? flightTarget.y : H * .76;
    const p0 = { x: L.cx, y: L.topY };
    const p1 = { x: L.cx + Math.min(W * .10, 150), y: L.topY - H * .12 };
    const p2 = { x: tx + Math.min(W * .10, 160), y: ty - H * .28 };
    const p3 = { x: tx, y: ty };
    const v = 1 - t;
    const x = v * v * v * p0.x + 3 * v * v * t * p1.x + 3 * v * t * t * p2.x + t * t * t * p3.x;
    const y = v * v * v * p0.y + 3 * v * v * t * p1.y + 3 * v * t * t * p2.y + t * t * t * p3.y;
    return { x, y, s: Math.max(.08, .14 + 1.30 * Math.pow(1 - t, 1.35)) };
  }
  function drawFlight(t) {
    const c = gFly; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    if (!L) return;
    const u = clamp((t - flightStart) / FLIGHT, 0, 1);
    lastFlightU = u;
    const p = flightPos(u);
    const r0 = Math.max(1.6, L.starR * p.s);
    c.save(); c.globalCompositeOperation = 'lighter';
    // comet-like beam, thinning toward the tail
    const tail = [];
    for (let k = 0; k <= 42; k++) { const uu = u - k * .022; if (uu < 0) break; tail.push(flightPos(uu)); }
    if (tail.length > 1) {
      const head = tail[0], last = tail[tail.length - 1];
      const lg = c.createLinearGradient(last.x, last.y, head.x, head.y);
      lg.addColorStop(0, 'rgba(255,220,150,0)'); lg.addColorStop(.55, 'rgba(255,224,158,.10)'); lg.addColorStop(1, 'rgba(255,243,208,.36)');
      c.strokeStyle = lg; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath();
      tail.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke();
    }
    // flowing light particles behind the star
    for (let k = 1; k <= 42; k++) {
      const uu = u - k * .021; if (uu < 0) break;
      const q = flightPos(uu); const life = 1 - k / 46;
      const wob = Math.sin(k * 1.9 + t * 2.6) * (1.0 + k * .22);
      const px = q.x + wob, py = q.y + Math.cos(k * 2.7 + t * 1.9) * (1.0 + k * .15);
      const rr = Math.max(.55, L.starR * q.s * .42 * (1 - k / 55));
      c.fillStyle = 'rgba(255,226,160,' + (life * life * .72).toFixed(3) + ')';
      c.beginPath(); c.arc(px, py, rr, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,248,222,' + (life * life * .5).toFixed(3) + ')';
      c.beginPath(); c.arc(px - wob * 1.6, py + 1.1, Math.max(.35, rr * .36), 0, TAU); c.fill();
    }
    // scattered twinkling grains around the path
    const rr = mulberry32(Math.floor(t * 28) * 7919 + 17);
    for (let i = 0; i < 18; i++) {
      const uu = u - rr() * .85; if (uu < 0) continue;
      const q = flightPos(uu);
      const px = q.x + (rr() - .5) * 90, py = q.y + (rr() - .5) * 58;
      c.fillStyle = 'rgba(255,' + (222 + Math.floor(rr() * 24)) + ',' + (160 + Math.floor(rr() * 60)) + ',' + (.18 + rr() * .5).toFixed(3) + ')';
      c.beginPath(); c.arc(px, py, .6 + rr() * 2.2, 0, TAU); c.fill();
    }
    // the star lights up: halo bursts at the start and carries on with it
    const haloR = Math.max(12, r0 * (5.2 + 3.8 * Math.max(0, 1 - u * 2.2)));
    const hg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloR);
    hg.addColorStop(0, 'rgba(255,248,224,.98)'); hg.addColorStop(.16, 'rgba(255,228,161,.68)'); hg.addColorStop(.44, 'rgba(255,195,98,.24)'); hg.addColorStop(1, 'rgba(255,180,70,0)');
    c.fillStyle = hg; c.beginPath(); c.arc(p.x, p.y, haloR, 0, TAU); c.fill();
    c.save(); c.translate(p.x, p.y); c.rotate(u * .9);
    c.fillStyle = 'rgba(255,248,224,.99)'; c.shadowColor = 'rgba(255,221,148,.95)'; c.shadowBlur = 24 * (1 - u * .4);
    drawStarPath(c, 0, 0, r0 * 1.35); c.fill(); c.fill();
    c.restore();
    c.restore();
  }

  // ── fog base with rain drops, runnels and grain ──
  function drawDrop(c, x, y, rad, alpha) {
    const g = c.createRadialGradient(x - rad * .28, y - rad * .34, rad * .05, x, y, rad * 1.05);
    g.addColorStop(0, 'rgba(247,252,255,' + (.62 * alpha).toFixed(3) + ')');
    g.addColorStop(.32, 'rgba(188,212,232,' + (.36 * alpha).toFixed(3) + ')');
    g.addColorStop(.78, 'rgba(69,95,121,' + (.26 * alpha).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(35,55,75,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rad, rad * 1.12, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,' + (.55 * alpha).toFixed(3) + ')';
    c.beginPath(); c.ellipse(x - rad * .30, y - rad * .38, rad * .24, rad * .13, -.5, 0, TAU); c.fill();
  }
  function buildFogBase() {
    const c = document.createElement('canvas'); c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    const x = c.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0);
    const r = mulberry32(0xF06);
    let g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(39,52,67,.91)'); g.addColorStop(.5, 'rgba(48,63,79,.89)'); g.addColorStop(1, 'rgba(29,41,54,.93)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // faint aurora + street-light glow pressing through the mist (hints of the outside)
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const bx = W * (.08 + .84 * r()), by = H * (.15 + r() * .26), rx = W * (.17 + r() * .22), ry = H * (.028 + r() * .05);
      x.save(); x.translate(bx, by); x.scale(1, ry / rx);
      const gg = x.createRadialGradient(0, 0, 0, 0, 0, rx);
      gg.addColorStop(0, (i % 2 ? 'rgba(54,226,176,' : 'rgba(115,92,246,') + (.12 + r() * .10).toFixed(3) + ')'); gg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gg; x.beginPath(); x.arc(0, 0, rx, 0, TAU); x.fill(); x.restore();
    }
    const fcols = [[255,194,105], [255,143,95], [120,225,180], [120,165,255], [255,232,190], [255,118,118], [170,150,255]];
    for (let i = 0; i < 11; i++) {
      const col = fcols[Math.floor(r() * fcols.length)], bx = W * (.05 + r() * .9), by = H * (.44 + r() * .5), rad = H * (.02 + r() * .055);
      const gg = x.createRadialGradient(bx, by, 0, bx, by, rad);
      gg.addColorStop(0, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (.20 + r() * .14).toFixed(3) + ')'); gg.addColorStop(1, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0)');
      x.fillStyle = gg; x.beginPath(); x.arc(bx, by, rad, 0, TAU); x.fill();
    }
    x.restore();
    for (let i = 0; i < 26; i++) {
      const px = r() * W, py = r() * H, rad = H * (.10 + r() * .25), light = r() < .55;
      const gg = x.createRadialGradient(px, py, 0, px, py, rad);
      if (light) { gg.addColorStop(0, 'rgba(225,236,247,' + (.05 + r() * .10).toFixed(3) + ')'); gg.addColorStop(1, 'rgba(225,236,247,0)'); }
      else { gg.addColorStop(0, 'rgba(66,88,111,' + (.05 + r() * .08).toFixed(3) + ')'); gg.addColorStop(1, 'rgba(66,88,111,0)'); }
      x.fillStyle = gg; x.beginPath(); x.arc(px, py, rad, 0, TAU); x.fill();
    }
    for (let i = 0; i < 2600; i++) {
      const px = r() * W, py = r() * H, a = .012 + r() * .045;
      x.fillStyle = r() < .5 ? 'rgba(238,246,255,' + a.toFixed(3) + ')' : 'rgba(52,76,101,' + a.toFixed(3) + ')';
      x.fillRect(px, py, 1 + r() * 1.6, 1 + r() * 1.6);
    }
    // vertical condensation streaks
    for (let i = 0; i < 46; i++) {
      const px = r() * W, py = r() * H * .55, len = H * (.06 + r() * .22);
      x.strokeStyle = 'rgba(228,239,250,' + (.03 + r() * .07).toFixed(3) + ')'; x.lineWidth = .7 + r() * 2.2;
      x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + 4, py + len * .35, px - 3, py + len * .6, px + 2, py + len); x.stroke();
    }
    // droplets on the fog: many small, some big and long
    for (let i = 0; i < 160; i++) {
      const px = r() * W, py = r() * H, rad = (1.1 + Math.pow(r(), 2.2) * 6.5) * (W < 620 ? .7 : 1);
      if (r() < .28) {
        const len = rad * (3 + r() * 7);
        x.strokeStyle = 'rgba(210,229,245,.17)'; x.lineWidth = rad * .7; x.lineCap = 'round';
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - .5) * rad, py + len); x.stroke();
      }
      drawDrop(x, px, py, rad, .65 + r() * .3);
    }
    for (let i = 0; i < 9; i++) drawDrop(x, r() * W, r() * H, (8 + r() * 11) * (W < 620 ? .7 : 1), .85);
    // hazy frosted bottom
    const bg = x.createLinearGradient(0, H * .72, 0, H);
    bg.addColorStop(0, 'rgba(222,234,246,0)'); bg.addColorStop(1, 'rgba(222,234,246,.12)');
    x.fillStyle = bg; x.fillRect(0, H * .72, W, H * .28);
    return c;
  }
  function eraseAt(x, y) {
    const c = gFog, rad = (W < 620 ? 36 : 52) * (hoverStar ? .75 : 1);
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.62, 'rgba(0,0,0,.97)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g;
    c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill(); c.restore();
  }
  function redrawFog() {
    gFog.setTransform(1, 0, 0, 1, 0, 0); gFog.clearRect(0, 0, cFog.width, cFog.height);
    gFog.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (fogBase) gFog.drawImage(fogBase, 0, 0, W, H);
    for (const w of wipes) eraseAt(w[0], w[1]);
  }
  function wipeTo(x, y) {
    const dist = Math.hypot(x - lastX, y - lastY);
    const steps = Math.max(1, Math.ceil(dist / 7));
    for (let i = 1; i <= steps; i++) {
      const px = lastX + (x - lastX) * i / steps, py = lastY + (y - lastY) * i / steps;
      eraseAt(px, py); wipes.push([px, py]);
    }
    lastX = x; lastY = y;
  }
  function drawDrops() {
    const c = gDrops; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    const r = mulberry32(0xD20F);
    for (let i = 0; i < 30; i++) drawDrop(c, r() * W, r() * H, (1 + Math.pow(r(), 2) * 4.6) * (W < 620 ? .7 : 1), .5 + r() * .28);
    for (let i = 0; i < 5; i++) drawDrop(c, r() * W, r() * H * .8, (5 + r() * 7) * (W < 620 ? .7 : 1), .55);
  }

  function updateProgress() {
    if (!prog) return;
    const p = phase === 'wipe' ? clamp(total / need, 0, 1) : 1;
    prog.style.transform = 'scaleX(' + p.toFixed(3) + ')';
  }
  function setHint(s) { if (hint.textContent !== s) hint.textContent = s; }

  function beginReveal() {
    if (phase !== 'wipe') return;
    phase = 'revealing';
    root.classList.add('is-revealing');
    cFog.style.transition = 'opacity .95s ease';
    cFog.style.opacity = '0';
    cDrops.style.transition = 'opacity .7s ease';
    cDrops.style.opacity = '0.18';
    setHint('星星在树顶亮起来了…');
    setTimeout(() => {
      if (phase !== 'revealing') return;
      phase = 'revealed';
      root.classList.add('is-revealed');
      setHint('轻触画面，让星星飞向远方');
    }, 950);
  }
  function activate() {
    if (phase !== 'revealed' || finished) return;
    finished = true; phase = 'leaving';
    flightTarget = filmStartPoint() || { x: L.cx + W * .18, y: H * .76 };
    flightStart = performance.now() / 1000;
    root.classList.add('is-leaving');
    root.style.pointerEvents = 'none';
    setHint('');
    const call = () => { if (typeof api._after === 'function') { api._after(); api._after = null; } };
    const arriveMs = Math.round(FLIGHT * 1000);
    setTimeout(call, arriveMs);
    setTimeout(() => { document.body.classList.remove('noel-intro-on'); root.classList.add('is-fading'); }, arriveMs + 40);
    setTimeout(() => { root.remove(); api.active = false; }, arriveMs + 760);
  }
  api.activate = activate;

  function starHitAt(x, y) { return L && Math.hypot(x - L.cx, y - L.topY) <= L.starHit; }

  root.addEventListener('pointerdown', (e) => {
    if (e.target === starBtn) return;
    if (e.isPrimary === false) return;
    if (phase !== 'wipe') return;
    down = true; lastX = e.clientX; lastY = e.clientY; moveSum = 0;
    try { root.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  });
  root.addEventListener('click', (e) => {
    if (phase === 'revealed' && !finished) { e.preventDefault(); activate(); }
  });
  root.addEventListener('pointermove', (e) => {
    if (phase === 'revealed') { if (starHitAt(e.clientX, e.clientY)) { if (!hoverStar) { hoverStar = true; root.style.cursor = 'pointer'; } } else if (hoverStar) { hoverStar = false; root.style.cursor = 'default'; } }
    if (!down || phase !== 'wipe') return;
    if (e.isPrimary === false) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    const d = Math.hypot(dx, dy);
    if (d < .5) return;
    moveSum += d; total += d;
    if (Math.abs(dx) > 12) { const dir = Math.sign(dx); if (lastDir && dir !== lastDir) reversals++; lastDir = dir; }
    wipeTo(e.clientX, e.clientY);
    updateProgress();
    if (total >= need && (reversals >= 2 || total >= need * 1.6)) beginReveal();
    else if (total > need * .22) setHint('继续来回擦一擦，树就快出来了…');
    e.preventDefault();
  });
  const endPointer = (e) => {
    if (!down) return;
    down = false;
    if (root.hasPointerCapture && root.hasPointerCapture(e.pointerId)) try { root.releasePointerCapture(e.pointerId); } catch {}
  };
  root.addEventListener('pointerup', endPointer);
  root.addEventListener('pointercancel', endPointer);
  starBtn.addEventListener('click', (e) => { e.preventDefault(); activate(); });
  window.addEventListener('keydown', (e) => {
    if (phase === 'revealed' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); activate(); }
  });
  window.addEventListener('resize', () => { clearTimeout(api._rz); api._rz = setTimeout(() => { resizeAll(); }, 140); }, { passive: true });

  let lastT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!L) return;
    const t = now / 1000;
    const dt = Math.min(.05, Math.max(0, t - lastT)); lastT = t;
    if (phase === 'leaving') { drawFlight(t); }
    else { drawSpark(t + (phase === 'revealed' && hoverStar ? .3 : 0)); }
  }

  api.getState = () => ({
    active: api.active, phase, progress: clamp(total / need, 0, 1), total, need, reversals,
    star: L ? { x: L.cx, y: L.topY, hit: L.starHit } : null, starFrac: { x: STAR_FX, y: STAR_FY, r: STAR_FR }, w: W, h: H, flight: phase === 'leaving' ? lastFlightU : 0, flightTarget: flightTarget ? { x: flightTarget.x, y: flightTarget.y } : null,
  });
  api.setPhaseDone = () => { if (phase === 'revealing') { phase = 'revealed'; root.classList.add('is-revealed'); setHint('轻触画面，让星星飞向远方'); } };

  resizeAll();
  requestAnimationFrame(frame);
})();
