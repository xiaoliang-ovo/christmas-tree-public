/* v11.7 · the tree-top star's hidden interaction: a slowly orbiting 3D photo ring.
   Clicking a ring photo shows it large on the left with its own title/text on the right.
   All images and words live in our-star-config.js (editable). */
(() => {
  'use strict';
  const CFG = window.NOEL_STAR_GALLERY || {};
  const raw = Array.isArray(CFG.items) ? CFG.items : [];
  const items = raw.map((it, i) => ({
    image: it.image || ('./assets/star-gallery/' + String(i + 1).padStart(2, '0') + '.jpg'),
    video: it.video || '',
    title: it.title || '',
    text: it.text || '',
  }));
  if (!items.length) return;
  const pad2 = (n) => String(n).padStart(2, '0');

  const dlg = document.createElement('dialog');
  dlg.id = 'starDialog';
  dlg.className = 'star-dialog';
  dlg.setAttribute('aria-labelledby', 'starGalleryHeading');
  dlg.innerHTML = '<div class="star-gallery">'
    + '<button id="starGalleryClose" class="star-gallery-close" type="button" aria-label="关闭星光相册"><span aria-hidden="true">×</span></button>'
    + '<header class="star-gallery-head">'
    +   '<p class="star-gallery-kicker" id="starGalleryKicker"></p>'
    +   '<p class="star-gallery-heading" id="starGalleryHeading"></p>'
    + '</header>'
    + '<div class="star-ring-stage" id="starRingStage">'
    +   '<div class="star-ring-glow" aria-hidden="true"></div>'
    +   '<div class="star-ring"><div class="star-ring-inner" id="starRingInner"></div></div>'
    + '</div>'
    + '<p class="star-gallery-hint" id="starGalleryHint"></p>'
    + '<section class="star-showcase" id="starShowcase" aria-live="polite">'
    +   '<figure class="star-preview" id="starPreviewFigure"><img id="starPreview" alt=""><video id="starPreviewVideo" class="star-preview-video" controls playsinline preload="metadata"></video></figure>'
    +   '<div class="star-copy">'
    +     '<p class="star-count"><span id="starIndex">01</span><span class="star-count-sep">/</span><span id="starTotal">' + pad2(items.length) + '</span></p>'
    +     '<h2 class="star-gallery-title" id="starGalleryTitle"></h2>'
    +     '<p class="star-gallery-text" id="starGalleryText"></p>'
    +     '<span class="star-flourish" aria-hidden="true"></span>'
    +   '</div>'
    + '</section>'
    + '</div>';
  document.body.appendChild(dlg);
  dlg.querySelector('#starGalleryKicker').textContent = CFG.kicker || '树顶的星星';
  dlg.querySelector('#starGalleryHeading').textContent = CFG.heading || '星光里的小小放映';
  dlg.querySelector('#starGalleryHint').textContent = CFG.hint || '点一张照片，让它落进左边的相框。';

  const ringInner = dlg.querySelector('#starRingInner');
  const ringStage = dlg.querySelector('#starRingStage');
  const preview = dlg.querySelector('#starPreview');
  const previewVideo = dlg.querySelector('#starPreviewVideo');
  const previewFig = dlg.querySelector('#starPreviewFigure');
  const headingEl = dlg.querySelector('#starGalleryHeading');
  const aspect = items.map(() => 0);
  const titleEl = dlg.querySelector('#starGalleryTitle');
  const textEl = dlg.querySelector('#starGalleryText');
  const indexEl = dlg.querySelector('#starIndex');
  const totalEl = dlg.querySelector('#starTotal');
  const showcase = dlg.querySelector('#starShowcase');

  const cards = items.map((it, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'star-ring-card';
    b.dataset.index = String(i);
    b.style.setProperty('--a', ((i * 360 / items.length).toFixed(2)) + 'deg');
    b.setAttribute('aria-label', '看第 ' + (i + 1) + ' 个回忆' + (it.video ? '（视频）' : '') + (it.title ? '：' + it.title : ''));
    const im = document.createElement('img');
    im.src = it.image; im.alt = ''; im.draggable = false; im.decoding = 'async';
    im.addEventListener('load', () => { if (im.naturalWidth && im.naturalHeight) { aspect[i] = im.naturalWidth / im.naturalHeight; if (i === selected) layoutPreview(); } });
    b.appendChild(im);
    if (it.video) {
      b.classList.add('is-video');
      const badge = document.createElement('span'); badge.className = 'star-ring-play'; badge.setAttribute('aria-hidden', 'true'); badge.textContent = '▶';
      b.appendChild(badge);
    }
    b.addEventListener('click', () => { select(i, true); if (window.matchMedia && matchMedia('(hover: none)').matches) setTimeout(() => { ringPaused = false; }, 800); });
    ringInner.appendChild(b);
    return b;
  });

  let ringRadius = 200, ringAngle = 0, ringPaused = false, ringLast = 0;
  function layoutRing() {
    const mob = window.innerWidth <= 700;
    const n = Math.max(3, items.length);
    const cw = mob ? 98 : 148;
    const ch = Math.round(cw * 1.25);
    ringRadius = Math.max(mob ? 132 : 200, Math.round(cw / 2 / Math.tan(Math.PI / n) + (mob ? 32 : 58)));
    ringInner.style.setProperty('--radius', ringRadius + 'px');
    ringInner.style.setProperty('--card-w', cw + 'px');
    ringInner.style.setProperty('--card-h', ch + 'px');
    applyRing();
  }
  // JS-driven orbit: every photo stays visible around the ring; rear photos turn to face the
  // camera, shrink in perspective and fade; the front one is brightest.
  function applyRing() {
    const n = cards.length; const step = 360 / n;
    for (let i = 0; i < n; i++) {
      const theta = ringAngle + i * step;
      const c = Math.cos(theta * Math.PI / 180);
      const front = (c + 1) * .5;
      const flip = c < 0 ? 180 : 0;
      const el = cards[i];
      el.style.transform = 'rotateY(' + theta.toFixed(2) + 'deg) translateZ(' + ringRadius + 'px) rotateY(' + flip + 'deg)';
      el.style.opacity = (.36 + .64 * Math.pow(front, .66)).toFixed(3);
      el.style.zIndex = String(Math.round(1000 + c * 500));
    }
  }
  function ringTick(now) {
    requestAnimationFrame(ringTick);
    if (!dlg.open) { ringLast = 0; return; }
    if (!ringLast) ringLast = now;
    const dt = Math.min(.05, Math.max(0, (now - ringLast) / 1000)); ringLast = now;
    if (!ringPaused) { ringAngle += 10.5 * dt; if (ringAngle > 360) ringAngle -= 360; }
    applyRing();
  }
  requestAnimationFrame(ringTick);
  ringStage.addEventListener('pointerenter', () => { ringPaused = true; });
  ringStage.addEventListener('pointerleave', () => { ringPaused = false; });
  ringStage.addEventListener('focusin', () => { ringPaused = true; });
  ringStage.addEventListener('focusout', () => { ringPaused = false; });

  let selected = -1;
  function layoutPreview() {
    if (selected < 0) return;
    const a = aspect[selected] || .8;
    const mob = window.innerWidth <= 700;
    const maxH = mob ? Math.min(window.innerHeight * .27, 238) : Math.min(window.innerHeight * .34, 345);
    const maxW = mob ? Math.min(window.innerWidth - 64, 340) : Math.min(window.innerWidth * .45, 560);
    let w = maxH * a, h = maxH;
    if (w > maxW) { w = maxW; h = w / a; }
    previewFig.style.width = Math.round(w) + 'px';
    previewFig.style.height = Math.round(h) + 'px';
    previewFig.style.aspectRatio = 'auto';
  }
  function select(i, fromRing) {
    const n = items.length;
    i = ((i % n) + n) % n;
    if (i === selected) return;
    selected = i;
    const it = items[i];
    previewFig.classList.remove('is-missing');
    preview.src = it.image;
    preview.alt = it.title || (it.video ? '回忆视频' : '回忆照片');
    previewFig.classList.toggle('is-video', !!it.video);
    if (it.video) {
      if (previewVideo.getAttribute('src') !== it.video) previewVideo.setAttribute('src', it.video);
      previewVideo.poster = it.image;
      try { previewVideo.currentTime = 0; } catch (e) {}
      const pl = previewVideo.play(); if (pl && pl.catch) pl.catch(() => {});
    } else {
      previewVideo.pause();
    }
    titleEl.textContent = it.title;
    textEl.textContent = it.text;
    titleEl.hidden = !it.title;
    textEl.hidden = !it.text;
    indexEl.textContent = pad2(i + 1);
    layoutPreview();
    cards.forEach((c, j) => {
      c.classList.toggle('is-current', j === i);
      c.setAttribute('aria-pressed', j === i ? 'true' : 'false');
    });
    showcase.classList.remove('is-swapping');
    void showcase.offsetWidth;
    showcase.classList.add('is-swapping');
    if (fromRing && window.innerWidth <= 700) {
      try { showcase.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    }
  }
  preview.addEventListener('error', () => { previewFig.classList.add('is-missing'); preview.removeAttribute('src'); });
  preview.addEventListener('load', () => { previewFig.classList.remove('is-missing'); if (selected >= 0 && preview.naturalWidth && preview.naturalHeight) { aspect[selected] = preview.naturalWidth / preview.naturalHeight; layoutPreview(); } });
  previewVideo.addEventListener('error', () => previewFig.classList.add('is-missing'));
  previewVideo.addEventListener('loadedmetadata', () => { if (selected >= 0 && items[selected].video && previewVideo.videoWidth) { aspect[selected] = previewVideo.videoWidth / previewVideo.videoHeight; layoutPreview(); } });

  let opener = null;
  function open(source) {
    opener = source || null;
    ringAngle = 0; ringPaused = false; ringLast = 0;
    layoutRing();
    selected = -1;
    select(0, false);
    if (!dlg.open) dlg.showModal();
    applyRing();
  }
  function close() { previewVideo.pause(); if (dlg.open) dlg.close(); }
  dlg.querySelector('#starGalleryClose').addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => { previewVideo.pause(); if (opener) { try { opener.focus({ preventScroll: true }); } catch (e) {} } opener = null; });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      select(selected + (e.key === 'ArrowRight' ? 1 : -1), false);
    }
  });
  window.addEventListener('resize', () => { clearTimeout(window.__noelStarRz); window.__noelStarRz = setTimeout(() => { layoutRing(); layoutPreview(); }, 120); }, { passive: true });
  layoutRing();

  window.NoelStarGallery = {
    open, close, select, items,
    getState() {
      const it = selected >= 0 ? items[selected] : null;
      return {
        open: dlg.open, selected, count: items.length,
        preview: preview.getAttribute('src'), title: titleEl.textContent, text: textEl.textContent,
        index: indexEl.textContent, total: totalEl.textContent,
        heading: headingEl.textContent,
        kind: it ? (it.video ? 'video' : 'image') : '',
        videoSrc: it && it.video ? it.video : '',
        videoReady: previewVideo.readyState,
        videoPlaying: !!(it && it.video && !previewVideo.paused),
        videoTime: it && it.video ? +previewVideo.currentTime.toFixed(2) : 0,
        cardCount: cards.length,
        currentCards: cards.filter((c) => c.classList.contains('is-current')).map((c) => Number(c.dataset.index)),
        ringAngle: +ringAngle.toFixed(2), ringPaused, ringRunning: dlg.open,
      };
    },
  };
})();
