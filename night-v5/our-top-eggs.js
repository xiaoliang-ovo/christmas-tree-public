/* v11.23 · topview: click the tree body → the five egg photos appear in a 3D ring around the tree.
   The orbit uses the SAME angle/viewBox/projectCeremony as the tree, so it turns in sync with the tree.
   Photos are the five shuffled surprise photos (window.NoelSurprises.items). Gesture hook ready: show()/hide(). */
(() => {
  'use strict';
  const room = document.querySelector('.room');
  if (!room) return;
  const host = document.createElement('div');
  host.id = 'topEggOrbit'; host.className = 'top-egg-orbit';
  host.setAttribute('aria-hidden', 'true'); host.inert = true;
  const anchor = document.getElementById('ourSurprises');
  // v11.24 · put the photo orbit ABOVE the gift/stocking layer (same z-index, later in DOM) so the
  // rotating photos are never covered by the small tree icons; topbar (.top z2) stays above both.
  if (anchor && anchor.parentNode === room) room.insertBefore(host, anchor.nextSibling); else room.appendChild(host);

  const TAU = Math.PI * 2;
  let cards = [], builtKey = '', open = false, lastCards = [], lastAngle = 0;
  function list() { return (window.NoelSurprises && window.NoelSurprises.items) || []; }

  function build() {
    const its = list();
    if (!its.length) return false;
    const key = its.map((it) => it.image).join('|');
    if (key === builtKey && cards.length === its.length) return true;
    builtKey = key; host.innerHTML = ''; cards = [];
    its.forEach((it, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'top-egg-card'; b.dataset.index = String(i);
      b.setAttribute('aria-label', '第 ' + (i + 1) + ' 个彩蛋照片');
      const im = document.createElement('img'); im.src = it.image; im.alt = ''; im.draggable = false; im.decoding = 'async';
      b.appendChild(im);
      const num = document.createElement('span'); num.className = 'top-egg-num'; num.setAttribute('aria-hidden', 'true'); num.textContent = String(i + 1);
      b.appendChild(num);
      b.addEventListener('click', (ev) => { ev.stopPropagation(); if (window.NoelSurprises && typeof window.NoelSurprises.open === 'function') window.NoelSurprises.open(i); });
      host.appendChild(b); cards.push(b);
    });
    return true;
  }

  function apply(e) {
    const b = e.scene && e.scene.viewBox;
    if (!b || !cards.length) return;
    const W = b.w || window.innerWidth, mob = W < 620;
    const R = mob ? .33 : (W < 1000 ? .49 : .62);
    const ringY = mob ? .52 : .68;
    const spread = b.spread || 1, th = e.angle || 0;
    const arr = [];
    for (let i = 0; i < cards.length; i++) {
      const beta = i * TAU / cards.length;
      const p = window.projectCeremony(b, Math.cos(beta) * R, ringY, Math.sin(beta) * R, th);
      if (!p) continue;
      const depth = p.z / (R * spread || 1);
      const front = Math.max(0, Math.min(1, (depth + 1) * .5));
      const sc = mob ? .84 + .22 * front : .76 + .30 * front;
      const op = .46 + .54 * Math.pow(front, .66);
      const yaw = Math.sin(beta + th) * (mob ? 10 : 16);
      const el = cards[i];
      el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) translate(-50%,-50%) rotateY(' + yaw.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
      el.style.opacity = op.toFixed(3);
      el.style.zIndex = String(1000 + Math.round(front * 100));
      arr.push({ index: i, x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(3), front: +front.toFixed(3), scale: +sc.toFixed(3), opacity: +op.toFixed(3) });
    }
    lastCards = arr; lastAngle = +th.toFixed(3);
  }

  function show() {
    const e = window.__noelEve;
    if (!e || !e.topView || (e.topAmt || 0) < .5) return false;
    if (!build()) return false;
    if (!open) { open = true; host.classList.add('is-on'); host.inert = false; host.setAttribute('aria-hidden', 'false'); document.body.classList.add('top-eggs-on'); }
    apply(e);
    return true;
  }
  function hide() {
    if (!open) return;
    open = false; host.classList.remove('is-on'); host.inert = true; host.setAttribute('aria-hidden', 'true'); document.body.classList.remove('top-eggs-on');
  }
  function tick() {
    requestAnimationFrame(tick);
    const e = window.__noelEve;
    if (!e) return;
    if (!e.topView || (e.topAmt || 0) < .5) { if (open) hide(); return; }
    if (open) apply(e);
  }
  requestAnimationFrame(tick);
  window.NoelTopEggs = {
    show, hide,
    setHandHover(i) { cards.forEach((el, k) => el.classList.toggle('is-hand-hover', k === i)); },
    getState() { return { open, count: cards.length, angle: lastAngle, cards: lastCards.slice(), images: list().map((it) => it.image) }; },
  };
})();
