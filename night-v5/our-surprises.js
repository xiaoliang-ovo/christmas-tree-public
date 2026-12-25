/* v11.5 · five editable "little surprises" anchored in 3D on the rotating tree.
   Each spot is projected with projectCeremony() every frame from local (x, y, z), so it turns
   with the PhotonTree (both on the right of the text interlude and in the oblique top view). */
(() => {
  'use strict';
  const stage = document.getElementById('stage');
  const room = stage && stage.parentElement;
  if (!stage || !room) return;
  const CFG = window.NOEL_SURPRISES || { items: [] };
  const raw = Array.isArray(CFG.items) ? CFG.items : [];
  const items = [];
  for (let i = 0; i < 5; i++) {
    const it = raw[i] || {};
    const kind = it.kind === 'stocking' ? 'stocking' : 'gift';
    items.push({
      kind,
      name: it.name || (kind === 'stocking' ? '圣诞袜' : '圣诞礼盒'),
      title: it.title || '',
      text: it.text || '',
      image: it.image || './assets/surprises/' + String(i + 1).padStart(2, '0') + '.jpg',
    });
  }

  // Randomly distribute the five photos over the five spots on every page load.
  if (CFG.shuffle !== false) {
    const pool = items.map((it) => it.image);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    items.forEach((it, i) => { it.image = pool[i]; });
  }

  // Local 3D positions on the tree: x,z around the canopy (tree-height units), y from top(0) to base(1).
  // They are deliberately spread around the whole cone so they orbit as the tree turns.
  const radiusAt = (y) => 0.023 + 0.315 * Math.pow(y, 1.02);
  const specs = [
    { y: .24, a: .35 },
    { y: .39, a: 1.55 },
    { y: .54, a: 2.75 },
    { y: .68, a: -2.25 },
    { y: .83, a: -.95 },
  ];
  // Each time the spots (re)appear we place the five azimuths around the side currently facing
  // the viewer — then they stay fixed in tree space and orbit with the tree while it turns.
  // evenly-spaced zig-zag down the visible face: left / right / left / right / left
  // even around the whole trunk (≈72° apart): 2 back + 2 front-side + 1 front-centre at base.
  // Assigned so the circle is balanced in depth & screen x while keeping the centre clickable.
  const FRONT_OFFSETS = [2.513, -2.513, 1.257, -1.257, 0];
  let anchors = specs.map((s) => ({ x: 0, y: s.y, z: 0 }));
  function rebaseAnchors(angle) {
    anchors = specs.map((sp, i) => {
      const r = radiusAt(sp.y) * 1.03;
      const a = FRONT_OFFSETS[i] - angle;
      return { x: Math.sin(a) * r, y: sp.y, z: Math.cos(a) * r };
    });
  }

  // ── icons: 3 gift boxes + 2 stockings ────────────────────────────────────
  const giftThemes = [
    { main: '#a3243b', lid: '#dc455c', ribbon: '#f8d995', shine: '#fff3cf' },
    { main: '#355086', lid: '#5572b1', ribbon: '#f6d691', shine: '#fff3cf' },
    { main: '#8a5a24', lid: '#b57c3d', ribbon: '#f8dfa2', shine: '#fff3cf' },
  ];
  const stockingThemes = [
    { main: '#1f6b56', cuff: '#f3e6cb', toe: '#409679', detail: '#f6d48f' },
    { main: '#6f3d68', cuff: '#f3e4d4', toe: '#935681', detail: '#f6d48f' },
  ];
  function giftSvg(t) {
    return '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">'
      + '<ellipse cx="32" cy="57.5" rx="20" ry="3.1" fill="rgba(0,0,0,.34)"/>'
      + '<rect x="12" y="29" width="40" height="28" rx="5" fill="' + t.main + '"/>'
      + '<rect x="12" y="36.5" width="40" height="5" fill="' + t.ribbon + '" opacity=".94"/>'
      + '<rect x="10" y="20" width="44" height="12" rx="4" fill="' + t.lid + '"/>'
      + '<rect x="28" y="20" width="8" height="37" fill="' + t.ribbon + '"/>'
      + '<path d="M31.5 21 C27 13 14 11 15.5 19.5 C16.6 25.5 25 25 31.5 21 Z" fill="' + t.ribbon + '"/>'
      + '<path d="M32.5 21 C37 13 50 11 48.5 19.5 C47.4 25.5 39 25 32.5 21 Z" fill="' + t.ribbon + '"/>'
      + '<circle cx="32" cy="20.5" r="3.1" fill="' + t.lid + '"/>'
      + '<path d="M16 32.5 L20 32.5" stroke="' + t.shine + '" stroke-width="2" stroke-linecap="round" opacity=".55"/>'
      + '<circle cx="45" cy="48" r="1.3" fill="' + t.shine + '" opacity=".85"/>'
      + '<path d="M47 42 L47 46 M45 44 L49 44" stroke="' + t.shine + '" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>'
      + '</svg>';
  }
  function stockingSvg(t) {
    return '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">'
      + '<ellipse cx="34" cy="57.5" rx="19" ry="3.1" fill="rgba(0,0,0,.34)"/>'
      + '<path d="M29 8 C31 4.5 39 4.5 41 8" fill="none" stroke="' + t.cuff + '" stroke-width="2.6" stroke-linecap="round"/>'
      + '<path d="M21 17 L43 17 L43 37 C43 43 47 46 51 49 C57 53 58 59 51 61 C43 63 34 60 29 55 C25 51 22 46 21 40 Z" fill="' + t.main + '"/>'
      + '<path d="M42 42 L52 49 C57 53 58 59 51 61 C46 62 41 61 37 59 Z" fill="' + t.toe + '"/>'
      + '<rect x="18" y="12" width="28" height="13" rx="5" fill="' + t.cuff + '"/>'
      + '<path d="M21 19 L43 19" stroke="rgba(0,0,0,.14)" stroke-width="1.4"/>'
      + '<path d="M31 27 L31 41 M24.5 34 L37.5 34 M26.5 29 L35.5 39 M35.5 29 L26.5 39" stroke="' + t.detail + '" stroke-width="2.1" stroke-linecap="round" opacity=".9"/>'
      + '<circle cx="31" cy="34" r="1.7" fill="' + t.cuff + '"/>'
      + '<path d="M44 30 L44 34 M42 32 L46 32" stroke="' + t.detail + '" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>'
      + '</svg>';
  }

  const layer = document.createElement('div');
  layer.id = 'ourSurprises';
  layer.setAttribute('role', 'group');
  layer.setAttribute('aria-label', CFG.hint || '圣诞树上的五份小惊喜');
  layer.setAttribute('aria-hidden', 'true');
  room.appendChild(layer);

  const buttons = items.map((it, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'surprise-spot';
    b.dataset.index = String(i);
    b.dataset.kind = it.kind;
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-label', '打开第 ' + (i + 1) + ' 个小惊喜：' + it.name + '，' + it.title);
    b.title = it.name + ' · 点开看看';
    let svg;
    if (it.kind === 'stocking') svg = stockingSvg(stockingThemes[i % 2 === 1 ? 0 : 1]);
    else svg = giftSvg(giftThemes[(i === 0 ? 0 : i === 2 ? 1 : 2)]);
    b.innerHTML = '<span class="surprise-halo" aria-hidden="true"></span>' + svg + '<span class="surprise-num" aria-hidden="true">' + (i + 1) + '</span>';
    b.style.setProperty('--i', String(i));
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(i, b); });
    layer.appendChild(b);
    return b;
  });

  // Invisible hit target on the tree-top star: no text, no icon, no hint — just a cursor.
  const starSpot = document.createElement('button');
  starSpot.type = 'button';
  starSpot.id = 'starSpot';
  starSpot.className = 'star-spot';
  starSpot.setAttribute('aria-haspopup', 'dialog');
  starSpot.setAttribute('aria-label', '树顶的星星');
  starSpot.addEventListener('pointerdown', (e) => e.stopPropagation());
  starSpot.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (window.NoelStarGallery) window.NoelStarGallery.open(starSpot);
  });
  layer.appendChild(starSpot);
  let lastStar = null;

  // ── surprise dialog ──────────────────────────────────────────────────────
  const dlg = document.createElement('dialog');
  dlg.id = 'surpriseDialog';
  dlg.className = 'surprise-dialog';
  dlg.setAttribute('aria-label', '小惊喜照片');
  dlg.innerHTML = '<div class="surprise-card">'
    + '<button id="surpriseClose" class="surprise-close" type="button" aria-label="关闭小惊喜"><span aria-hidden="true">×</span></button>'
    + '<figure class="surprise-figure" id="surpriseFigure"><img id="surpriseImage" alt=""></figure>'
    + '<div class="surprise-copy">'
    +   '<p class="surprise-kicker"><span id="surpriseKind">一份小惊喜</span><span class="surprise-dot" aria-hidden="true"></span><span id="surpriseIndex">01 / 05</span></p>'
    +   '<h2 id="surpriseTitle" class="surprise-title"></h2>'
    +   '<p id="surpriseText" class="surprise-text"></p>'
    +   '<span class="surprise-flourish" aria-hidden="true"></span>'
    + '</div></div>';
  document.body.appendChild(dlg);
  const img = dlg.querySelector('#surpriseImage');
  const fig = dlg.querySelector('#surpriseFigure');
  const titleEl = dlg.querySelector('#surpriseTitle');
  const textEl = dlg.querySelector('#surpriseText');
  const kindEl = dlg.querySelector('#surpriseKind');
  const indexEl = dlg.querySelector('#surpriseIndex');
  let opener = null;
  img.addEventListener('error', () => fig.classList.add('is-missing'));
  img.addEventListener('load', () => fig.classList.remove('is-missing'));
  function open(i, source) {
    const it = items[i]; if (!it) return;
    opener = source || null;
    // v11.8 · photo-only: no caption, no title, no text — just the picture.
    dlg.classList.add('is-photo-only');
    kindEl.textContent = ''; indexEl.textContent = ''; titleEl.textContent = ''; textEl.textContent = '';
    img.alt = it.name + '里的照片';
    fig.classList.remove('is-missing');
    img.src = it.image || '';
    if (dlg.open) dlg.close();
    dlg.dataset.index = String(i);
    dlg.showModal();
  }
  function close() { if (dlg.open) dlg.close(); }
  dlg.querySelector('#surpriseClose').addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => { if (opener) { try { opener.focus({ preventScroll: true }); } catch (e) {} } opener = null; });
  // Esc on the dialog should only close the dialog, never also exit the top view.
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); });
  items.forEach((it) => { const im = new Image(); im.src = it.image; });

  // ── per-frame 3D projection ──────────────────────────────────────────────
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let lastPositions = [], lastAngle = 0, lastMode = 'hidden';
  function modeOf(e) {
    if (!e || e.phase !== 'complete' || document.body.classList.contains('noel-intro-on')) return 'hidden';
    if (e.topView) return (e.topAmt || 0) > .55 ? 'topview' : 'hidden';
    if (e.expanded) return 'hidden';
    const il = window.__noelInterlude;
    return il && il.done ? 'tree' : 'hidden';
  }
  function update() {
    requestAnimationFrame(update);
    const e = window.__noelEve;
    const mode = modeOf(e);
    const on = mode !== 'hidden';
    if (on !== layer.classList.contains('is-on')) {
      layer.classList.toggle('is-on', on);
      layer.inert = !on;
      layer.setAttribute('aria-hidden', on ? 'false' : 'true');
    }
    if (!on) { lastMode = 'hidden'; return; }
    const b = e.scene && e.scene.viewBox;
    if (!b) return;
    const angle = e.angle || 0;
    if (lastMode === 'hidden') rebaseAnchors(angle);
    const vs = clamp((b.tall || 650) / 652, .76, 1.06);
    for (let i = 0; i < buttons.length; i++) {
      const a = anchors[i];
      const p = window.projectCeremony(b, a.x, a.y, a.z, angle);
      if (!p) continue;
      p.x = clamp(p.x, 25, window.innerWidth - 25);
      const dn = clamp(p.z / 0.26, -1, 1);
      const front = (dn + 1) * .5;
      // back-side surprises stay readable (about 65–70% opacity), just a little dimmer & smaller
      const op = .72 + .28 * sm(.05, .72, front);
      const sc = (.79 + .29 * front) * vs;
      const btn = buttons[i];
      btn.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) translate(-50%,-50%) scale(' + sc.toFixed(3) + ')';
      btn.style.opacity = op.toFixed(3);
      btn.style.zIndex = String(10 + Math.round(dn * 9));
      lastPositions[i] = { x: +p.x.toFixed(1), y: +p.y.toFixed(1), depth: +dn.toFixed(3), opacity: +op.toFixed(3), scale: +sc.toFixed(3) };
    }
    const starP = window.projectCeremony(b, 0, 0, 0, angle);
    if (starP) {
      const hit = Math.max(30, Math.min(62, (b.tall || 650) * .10));
      starSpot.style.width = (hit * 2).toFixed(1) + 'px';
      starSpot.style.height = (hit * 2).toFixed(1) + 'px';
      starSpot.style.transform = 'translate3d(' + starP.x.toFixed(1) + 'px,' + starP.y.toFixed(1) + 'px,0) translate(-50%,-50%)';
      lastStar = { x: +starP.x.toFixed(1), y: +starP.y.toFixed(1), hit: +hit.toFixed(1) };
    }
    lastAngle = angle; lastMode = mode;
  }
  requestAnimationFrame(update);

  window.NoelSurprises = {
    getState() {
      return {
        visible: layer.classList.contains('is-on'), mode: lastMode, count: items.length,
        kinds: items.map((i) => i.kind), images: items.map((i) => i.image), photoOnly: true, shuffle: CFG.shuffle !== false, angle: lastAngle,
        positions: lastPositions.slice(), star: lastStar,
        openIndex: dlg.open ? Number(dlg.dataset.index) : -1,
      };
    },
    open: (i) => open(i, buttons[i] || null),
    close,
    setHandHover: (i) => buttons.forEach((b, k) => b.classList.toggle('is-hand-hover', k === i)),
    items,
  };
})();
