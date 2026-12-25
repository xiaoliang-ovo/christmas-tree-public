'use strict';

class ChristmasEve {
  constructor() {
    this.el = (id) => document.getElementById(id);
    this.stage = this.el('stage');
    this.scene = new SnowScene(this.el('land'), this.el('photons'), this.el('air'));
    this.galaxy = new GalaxyExperience(this.stage);
    this.galaxyMode = 'meteor';
    this.photo = '';
    this.photoTicket = 0;
    this.photoPending = false;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.music = new WinterMusic();
    this.musicDesiredOn = true; // v11.22 · default on; audio unlocks at the first gesture (browser autoplay policy)
    this.musicStarting = false;
    this.tone = 'gold';
    this.scatter = 0;
    this.expanded = false;
    this.topView = false;
    this.topAmt = 0;
    this.allowExpand = false;
    this.interludeAt = null;
    this.interlude = null;
    this.baseCx = 0;
    this.made = false;
    window.__noelInterlude = null;
    this.streamLight = 1;
    this.palmRest = null;
    this.closeSince = null;
    this.nextOpen = 0;
    this.topPalmRest = null;
    this.handHoverKey = '';
    this.handCursor = null;
    this.handPinchLatch = false;
    this.phase = 'gather';
    this.meteors = new MeteorField();
    this.nearMemory = null;
    this.keyFocus = null;
    this.chargePoint = null;
    this.drops = [];
    this.ornaments = [];
    this.angle = 0.36;
    this.spin = 0;
    this.skyTurn = 0;
    this.skySpin = 0;
    this.skyLast = -Infinity;
    this.crown = null;
    this.held = null;
    this.hover = null;
    this.hand = null;
    this.trail = [];
    this.fires = [];
    this.fireCount = 0;
    this.fields = { ...personalDefaults };
    this.start = performance.now();
    this.previous = 0;
    this.notice = '';
    this.noticeTitle = '';
    this.noticeUntil = 0;
    this.renderTime = 0;
    this.camera = new HandCamera(this.el('camera'), {
      status: (mode, msg) => this.cameraStatus(mode, msg),
      found: () => this.camera.found(),
      lost: (trackingGap) => this.handLost(trackingGap),
      point: (p, now) => this.handPoint(p, now),
      grab: (p) => this.handGrab(p),
      placingCrown: () => this.phase === 'crown',
      release: () => {
        if (!this.galaxy.release('hand')) this.drop('hand');
        this.skyFinger = null;
      },
      fireEnabled: () => this.phase === 'complete' && (!this.expanded || this.topView) && !this.modalOpen() && !this.mouse,
      charge: (p) => this.chargeHand(p),
      swipe: (dx) => {
        if (this.phase !== 'complete' || this.held || this.modalOpen() || this.mouse) return;
        this.autoExpandAt = null;
        if (this.topView) {
          // v11.27 · final topview: palm swipe turns the photo orbit (and the tree, which shares its angle).
          this.angle += dx * 4.7;
          this.spin = 0;
        } else if (this.expanded) this.turnSky(dx);
        else {
          this.angle += dx * 4.7;
          this.spin = dx * 5;
        }
      },
      galaxyPose: (open, closed, p, now, pinching) => this.readPalm(open, closed, p, now, pinching),
      burst: (p) => {
        if (this.phase !== 'complete' || this.held || this.modalOpen() || this.mouse) return;
        if (this.expanded && !this.topView) return;
        const px = p.x * this.w, py = p.y * this.h;
        if (this.topView ? this.inTopTree(px, py) : this.inTree(px, py)) return;
        this.autoExpandAt = null;
        this.fire(p.x, p.y);
        this.note('放下两指，再比 V 可以再放一朵。');
      },
    });
    this.dialog = this.el('greeting');
    this.controls = this.el('objects');
    this.buildItems();
    this.example = this.el('sky-example');
    const film = this.example && new URLSearchParams(location.search).get('film') !== '0';
    this.draftKey = this.example
      ? (film ? 'christmas-sky-film-11' : 'christmas-sky-trial-11')
      : 'christmas-eve-light-11';
    this.restore();
    this.bind();
    this.initHandUI();
    this.startDefaultMusic();
    this.resize();
    this.sync();
    // The film shortcut plays the same formation as a hand-placed star.
    // Start the final pause only after the renderer has actually finished.
    const launchFilm = () => {
      if (this.example && this.phase === 'complete') {
        if (film) this.beginFormation();
        this.autoExpandAt = film ? Infinity : this.now() + .95;
        for (const event of ['pointerdown', 'keydown'])
          window.addEventListener(event, () => { this.autoExpandAt = null; }, { once: true, capture: true });
      }
    };
    // v11: the film waits for the foggy-window opening; tapping the star calls launchFilm().
    if (window.NoelIntro && window.NoelIntro.active) window.NoelIntro.after(launchFilm);
    else launchFilm();
    this.resizeWatcher = new ResizeObserver(() => this.resize());
    this.resizeWatcher.observe(this.stage);
    requestAnimationFrame((now) => this.frame(now));
  }
  now() {
    return (performance.now() - this.start) / 1000;
  }
  restore() {
    try {
      let data;
      if (this.example) {
        let previous;
        try { previous = sessionStorage.getItem(this.draftKey); } catch {}
        data = previous ? JSON.parse(previous) : {
          ...TreeLetter.unpack(JSON.parse(this.example.textContent)), stage:'complete', crowned:true
        };
      } else data = JSON.parse(
        sessionStorage.getItem(this.draftKey) ??
          sessionStorage.getItem('christmas-eve-light-06') ??
          sessionStorage.getItem('christmas-eve-light-05') ??
          sessionStorage.getItem('christmas-eve-light-04') ??
          sessionStorage.getItem('christmas-eve-light-03') ??
          sessionStorage.getItem('christmas-eve-light-02') ??
          'null'
      );
      if (!data) return;
      this.drops = (data.drops || [])
        .filter((d) => Night.palette[d.color] && Number.isFinite(d.y) && d.from)
        .map((d) => ({ ...d, time: -10 }));
      this.tone = crownTones.some((v) => v.id === data.tone) ? data.tone : 'gold';
      this.galaxyMode = data.galaxyMode === 'constellation' ? 'constellation' : 'meteor';
      if (typeof data.photo === 'string' && data.photo.startsWith('data:image/jpeg;base64,'))
        this.photo = data.photo;
      this.made = !!data.crowned;
      // Continue a legacy draft at its next step. Keep the old keepsakes in
      // the artwork and its serialized letter without offering a new round.
      if (data.stage === 'adorn') this.phase = 'crown';
      else if (['gather', 'crown'].includes(data.stage)) this.phase = data.stage;
      else if (data.crowned) this.phase = data.editing ? 'gather' : 'complete';
      if (this.phase === 'complete') this.crown = { time: -15, x: 0.505, y: 0.083 };
      this.streamLight = this.phase === 'gather' ? 1 : 0;
      this.ornaments = (data.ornaments || [])
        .filter((o) => Night.ornamentKinds.has(o.id) && [o.x, o.y, o.z].every(Number.isFinite))
        .map((o) => ({ ...o, time: -20 }));
      this.angle = Number.isFinite(data.angle) ? data.angle : 0.36;
      for (const key of ['to', 'wish', 'from'])
        if (typeof data.fields?.[key] === 'string') this.fields[key] = data.fields[key];
    } catch {
      /* Storage can be disabled in a private window. */
    }
  }
  save() {
    try {
      sessionStorage.setItem(
        this.draftKey,
        JSON.stringify({
          drops: this.drops,
          ornaments: this.ornaments,
          crowned: this.made || !!this.crown,
          stage: ['forming', 'complete'].includes(this.phase) ? 'complete' : this.phase,
          tone: this.tone,
          angle: this.angle,
          fields: this.fields,
          galaxyMode: this.galaxyMode,
          photo: this.photo,
        })
      );
      return true;
    } catch {
      return false;
    }
  }
  buildItems() {
    this.labels = new Map();
    for (const m of this.meteors.all) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'light-object';
      button.hidden = true;
      button.dataset.id = m.id;
      button.dataset.kind = m.kind;
      button.dataset.group = m.group;
      button.tabIndex = -1;
      button.setAttribute(
        'aria-label',
        m.group === 'star'
          ? '固定树顶星，进入下一步'
          : m.group === 'tone'
            ? '树顶星选用' + m.spec.name
            : '拾取' + m.spec.name + '星屑'
      );
      const caption = document.createElement('span');
      caption.textContent = m.spec.name;
      button.append(caption);
      button.style.setProperty('--tint', m.spec.rgb.join(','));
      button.addEventListener('click', (e) => {
        if (e.detail === 0) this.quickSend(m.id);
      });
      button.addEventListener('focus', () => {
        if (button.matches(':focus-visible')) {
          this.keyFocus = m.id;
          this.hover = m.id;
        }
      });
      button.addEventListener('blur', () => {
        if (this.keyFocus === m.id) this.keyFocus = null;
        if (this.hover === m.id) this.hover = null;
      });
      this.labels.set(m.id, button);
      this.controls.append(button);
    }
  }
  items() {
    return this.meteors.active;
  }
  available(id) {
    const m = this.meteors.byId.get(id);
    return m && m.visible && this.items().includes(m) ? m : null;
  }
  updateObjects(dt) {
    const b = this.scene.box;
    if (!b) return;
    const lock = this.keyFocus || this.hover;
    this.meteors.update(b, dt, this.reduced.matches ? 0.2 : 1, lock, this.held?.id);
    const focusable = new Set();
    for (const m of this.items()) {
      const btn = this.labels.get(m.id),
        hidden = !m.visible || this.held?.id === m.id;
      if (btn.hidden !== hidden) btn.hidden = hidden;
      if (hidden) continue;
      const guide = m.group === 'light' && m.id === lock && this.hoverPoint ? this.hoverPoint : m;
      btn.style.transform =
        'translate3d(' + guide.x.toFixed(1) + 'px,' + guide.y.toFixed(1) + 'px,0) translate(-50%,-50%)';
      const mode = m.id === lock ? 'near' : 'idle';
      if (btn.dataset.mode !== mode) btn.dataset.mode = mode;
      const tabIndex = focusable.has(m.kind) ? -1 : 0;
      if (btn.tabIndex !== tabIndex) btn.tabIndex = tabIndex;
      focusable.add(m.kind);
    }
  }
  resize() {
    const { width, height } = this.stage.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.65, Math.sqrt(3000000 / (width * height)));
    if (this.w === width && this.h === height && this.pixel === dpr) return;
    this.w = width;
    this.h = height;
    this.pixel = dpr;
    this.scene.resize(width, height, dpr);
    if (this.interlude) this.interlude.baseCx = this.scene.box.cx;
    else this.baseCx = this.scene.box.cx;
    this.updateObjects(0);
  }
  bind() {
    this.stage.addEventListener('pointerdown', (e) => this.pointerDown(e));
    this.stage.addEventListener('pointermove', (e) => this.pointerMove(e));
    this.stage.addEventListener('pointerup', (e) => this.pointerUp(e));
    this.stage.addEventListener('pointercancel', () => this.cancelPointer());
    this.stage.addEventListener('lostpointercapture', (e) => {
      if (e.pointerId === this.mouse?.id) this.cancelPointer();
    });
    this.stage.addEventListener('contextmenu', (e) => {
      if (this.expanded && this.mouse) e.preventDefault();
    });
    window.addEventListener('blur', () => this.cancelPointer());
    this.stage.addEventListener('pointerleave', () => {
      if (!this.held && !this.mouse) this.hover = null;
    });
    this.el('camera-toggle').addEventListener('click', () =>
      this.camera.state === 'off' ? this.camera.start() : this.camera.stop()
    );
    this.el('monitor-action').addEventListener('click', () => {
      if (this.camera.state === 'preview') this.camera.retryRecognition();
      else if (this.camera.state === 'off') this.camera.start();
      else if (this.camera.state === 'permission' || this.camera.state === 'connecting') this.camera.stop();
    });
    this.el('toggle-preview').addEventListener('click', () => this.previewCamera(this.el('hand-monitor').dataset.open !== 'true'));
    this.el('sound').addEventListener('click', async () => {
      const btn = this.el('sound');
      const next = !this.musicDesiredOn;
      btn.disabled = true;
      try {
        await this.music.enable(next);
        this.musicDesiredOn = next;
        this.syncMusicButton();
      } catch {
        try { await this.music.enable(false); } catch (e) {}
        this.musicDesiredOn = this.music.on;
        this.syncMusicButton();
        this.note('浏览器暂时无法播放音乐');
      } finally {
        btn.disabled = false;
      }
    });
    this.el('next-stage').addEventListener('click', () => this.advance());
    this.el('back-stage').addEventListener('click', () => this.setPhase('gather'));
    this.el('open-galaxy').addEventListener('click', () => this.advanceView());
    this.el('replay-tree').addEventListener('click', () => {
      if (this.phase === 'complete') this.beginFormation();
    });
    for (const button of document.querySelectorAll('[data-photo-pick]'))
      button.addEventListener('click', () => this.el('galaxy-photo').click());
    for (const button of document.querySelectorAll('[data-photo-remove]'))
      button.addEventListener('click', () => {
        ++this.photoTicket;
        this.photoPending = false;
        this.setPhoto('');
      });
    this.el('galaxy-photo').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const ticket = ++this.photoTicket;
      this.photoPending = true;
      this.updateGiftOptions();
      try {
        const photo = await GalaxyExperience.readPhoto(file);
        if (ticket === this.photoTicket) this.setPhoto(photo);
      } catch (error) {
        if (ticket === this.photoTicket) this.photoStatus(error.message || '这张照片暂时无法打开，请换一张图片。');
      } finally {
        if (ticket === this.photoTicket) {
          this.photoPending = false;
          this.updateGiftOptions();
        }
      }
    });
    this.el('close-letter').addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.dialog.close();
    });
    this.dialog.addEventListener('close', () => {
      this.stage.dataset.sheet = 'closed';
      this.save();
    });
    for (const key of ['to', 'wish', 'from'])
      this.el('field-' + key).addEventListener('input', (e) => {
        this.fields[key] = e.target.value;
        this.el('export-status').textContent = '';
        this.save();
      });
    this.el('save-html').addEventListener('click', () => this.giftAction('file'));
    this.el('preview-letter').addEventListener('click', () => this.giftAction('preview'));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.cancelPointer();
        this.camera.gestures.reset();
        this.handLost();
        this.save();
      }
    });
    window.addEventListener('pagehide', () => {
      this.save();
      this.camera.stop();
      this.music.enable(false);
    });
    document.addEventListener('keydown', (e) => {
      const openModal = document.querySelector('dialog[open]');
      if (e.key === 'Escape' && this.expanded && !this.dialog.open && !openModal) {
        this.cancelPointer();
        this.advanceView();
      } else if (e.key === 'Escape' && this.held) {
        this.cancelPointer();
        this.handLost();
      }
    });
  }
  syncMusicButton() {
    const btn = this.el('sound');
    const on = !!this.musicDesiredOn;
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? '关闭音乐' : '开启音乐');
    btn.title = on ? '关闭音乐' : '开启音乐';
  }
  // v11.22 · default music: UI is on from the start; the actual audio starts at the first gesture
  // because browsers block sound before interaction (the fog wipe is the first pointerdown).
  ensureDefaultMusic() {
    if (!this.musicDesiredOn || this.music.on || this.musicStarting) return;
    this.musicStarting = true;
    this.music.enable(true).then(() => {
      if (this.musicDesiredOn) this.syncMusicButton();
    }).catch(() => {
      // still blocked or unavailable: listeners stay ready for the next gesture
    }).finally(() => { this.musicStarting = false; });
  }
  startDefaultMusic() {
    this.syncMusicButton();
    const kick = (e) => {
      if (!this.musicDesiredOn || this.music.on) return;
      if (e && e.target && e.target.closest && e.target.closest('#sound')) return;
      this.ensureDefaultMusic();
    };
    window.addEventListener('pointerdown', kick, { capture: true, passive: true });
    window.addEventListener('keydown', kick, { capture: true });
    window.addEventListener('touchstart', kick, { capture: true, passive: true });
  }
  cameraStatus(mode, message) {
    const monitor = this.el('hand-monitor');
    const hasStream = !!this.camera.stream && mode !== 'off';
    const retry = mode === 'off' && !!message;
    monitor.dataset.state = mode;
    monitor.dataset.live = String(hasStream);
    const btn = this.el('camera-toggle');
    btn.setAttribute('aria-pressed', String(mode !== 'off'));
    this.el('camera-label').textContent =
      mode === 'off' ? '开启手势' : ['permission', 'connecting', 'loading'].includes(mode) ? '取消开启' : '关闭手势';
    this.el('camera-status').textContent = message;
    this.el('camera-status').dataset.state = mode;
    this.stage.dataset.camera = mode;
    this.el('monitor-title').textContent = {
      permission: '等待授权', connecting: '等待摄像头画面', loading: '正在载入手势', search: '请伸出一只手', tracked: '手势已连接', preview: '镜像取景中',
    }[mode] || '手势取景';
    this.el('monitor-action-label').textContent = mode === 'permission' || mode === 'connecting' ? '取消请求'
      : mode === 'preview' ? '重试手势识别' : retry ? '重试摄像头' : '开启摄像头';
    this.el('monitor-panel').hidden = hasStream && mode !== 'preview' && mode !== 'connecting';
    this.el('monitor-message').textContent = mode === 'permission' ? '请在浏览器提示中选择允许'
      : message || '镜像画面仅在本机显示';
    this.el('toggle-preview').hidden = !hasStream || mode === 'connecting';
    if (!hasStream || mode === 'preview' || this.previewStream !== this.camera.stream) {
      this.previewStream = hasStream ? this.camera.stream : null;
      this.previewCamera(true);
    }
    if (mode !== 'tracked' && mode !== 'search') { this.hideHandCursor(); this.clearHandHover(); }
    this.refreshHint();
  }
  previewCamera(open) {
    this.el('hand-monitor').dataset.open = String(open);
    this.el('camera').setAttribute('aria-hidden', String(!open || !this.camera.stream));
    const toggle = this.el('toggle-preview');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '收起手势小窗' : '查看手势小窗';
  }
  updateGiftOptions() {
    for (const button of document.querySelectorAll('[data-photo-pick]'))
      button.textContent = this.photoPending ? '正在准备照片…' : this.photo ? '更换分享照片' : '选照片随祝福分享';
    for (const button of document.querySelectorAll('[data-photo-remove]')) button.hidden = !this.photo && !this.photoPending;
    const thumbnail = this.el('photo-thumbnail');
    if (this.photo && thumbnail.getAttribute('src') !== this.photo) thumbnail.src = this.photo;
    if (!this.photo) thumbnail.removeAttribute('src');
    thumbnail.hidden = !this.photo;
    for (const id of ['save-html', 'preview-letter'])
      this.el(id).disabled = this.photoPending || !!this.saving;
  }
  photoStatus(text) {
    if (this.dialog.open) this.el('export-status').textContent = text;
    else this.note(text);
  }
  setPhoto(photo) {
    this.photo = photo;
    this.refreshHint();
    this.updateGiftOptions();
    const saved = this.save();
    const message = photo ? '照片将随祝福一起分享。' : '分享照片已移除。';
    this.photoStatus(saved ? message : '浏览器未能暂存修改。可在离开本页前保存作品。');
  }
  modalOpen() {
    return !!(this.dialog?.open || document.getElementById('surpriseDialog')?.open || document.getElementById('starDialog')?.open);
  }
  initHandUI() {
    if (this.handCursor) return;
    const cur = document.createElement('div');
    cur.id = 'handCursor'; cur.className = 'hand-cursor'; cur.setAttribute('aria-hidden', 'true');
    (document.querySelector('.room') || document.body).appendChild(cur);
    this.handCursor = cur;
  }
  showHandCursor(pt) {
    if (!this.handCursor) this.initHandUI();
    this.handCursor.classList.add('is-on');
    this.handCursor.style.transform = 'translate3d(' + pt.x.toFixed(1) + 'px,' + pt.y.toFixed(1) + 'px,0)';
  }
  hideHandCursor() {
    if (!this.handCursor) return;
    this.handCursor.classList.remove('is-on', 'is-hot');
    this.handCursor.style.transform = 'translate3d(-99px,-99px,0)';
  }
  eggReach() {
    return Math.max(50, Math.min(108, this.handReach() * .9));
  }
  eggAt(pt) {
    const s = window.NoelSurprises && window.NoelSurprises.getState();
    if (!s || !s.visible) return -1;
    const R = this.eggReach(); let best = -1, bd = R;
    for (let i = 0; i < s.positions.length; i++) {
      const q = s.positions[i]; if (!q) continue;
      const d = Math.hypot(pt.x - q.x, pt.y - q.y);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  topPhotoAt(pt) {
    const st = window.NoelTopEggs && window.NoelTopEggs.getState();
    if (!st || !st.open) return -1;
    const mob = this.w <= 620, bw = mob ? 76 : 118, bh = mob ? 96 : 148, pad = mob ? 8 : 14;
    let best = -1, bd = Infinity;
    for (const c of st.cards) {
      const hw = bw * (c.scale || 1) * .5 + pad, hh = bh * (c.scale || 1) * .5 + pad;
      if (Math.abs(pt.x - c.x) > hw || Math.abs(pt.y - c.y) > hh) continue;
      const d = Math.hypot(pt.x - c.x, pt.y - c.y);
      if (d < bd) { bd = d; best = c.index; }
    }
    return best;
  }
  pinchTargetAt(pt) {
    if (this.phase !== 'complete' || this.modalOpen()) return null;
    if (!this.expanded) {
      const st = window.NoelSurprises && window.NoelSurprises.getState();
      if (!st || !st.visible || st.mode !== 'tree') return null;
      const i = this.eggAt(pt);
      return i >= 0 ? { kind: 'egg', index: i } : null;
    }
    if (this.topView) {
      if (window.NoelTopEggs && window.NoelTopEggs.getState().open) {
        const i = this.topPhotoAt(pt);
        return i >= 0 ? { kind: 'photo', index: i } : null;
      }
      const st = window.NoelSurprises && window.NoelSurprises.getState();
      if (st && st.visible && st.mode === 'topview') {
        const i = this.eggAt(pt);
        return i >= 0 ? { kind: 'egg', index: i } : null;
      }
    }
    return null;
  }
  updateHandHover(pt) {
    const t = (!this.held && !this.chargePoint) ? this.pinchTargetAt(pt) : null;
    const key = t ? t.kind + ':' + t.index : '';
    if (key === this.handHoverKey) return;
    this.handHoverKey = key;
    if (window.NoelSurprises && window.NoelSurprises.setHandHover) window.NoelSurprises.setHandHover(t && t.kind === 'egg' ? t.index : -1);
    if (window.NoelTopEggs && window.NoelTopEggs.setHandHover) window.NoelTopEggs.setHandHover(t && t.kind === 'photo' ? t.index : -1);
    if (this.handCursor) this.handCursor.classList.toggle('is-hot', !!t);
  }
  clearHandHover() {
    if (window.NoelSurprises && window.NoelSurprises.setHandHover) window.NoelSurprises.setHandHover(-1);
    if (window.NoelTopEggs && window.NoelTopEggs.setHandHover) window.NoelTopEggs.setHandHover(-1);
    if (this.handCursor) this.handCursor.classList.remove('is-hot');
    this.handHoverKey = '';
  }
  openEggFromHand(i) {
    window.NoelSurprises.open(i);
    this.music.chime('color', i % 4);
    this.clearHandHover();
  }
  showTopEggs() {
    if (!window.NoelTopEggs || this.phase !== 'complete' || !this.topView) return false;
    const wasOpen = window.NoelTopEggs.getState().open;
    const ok = window.NoelTopEggs.show();
    if (ok && !wasOpen) this.music.chime('color', 2);
    this.refreshHint();
    return ok;
  }
  cameraActive() {
    return this.camera.state === 'tracked' || this.camera.state === 'search';
  }
  handLost(trackingGap = false) {
    this.galaxy.release('hand');
    this.skyFinger = null;
    this.skySpin = 0;
    const crownHeld = this.held?.source === 'hand' && this.held.kind === 'crown';
    if (trackingGap && crownHeld && this.held.atSocket) this.landCrown(this.held);
    else if (this.held?.source === 'hand') this.held = null;
    if (trackingGap && crownHeld && this.phase === 'crown')
      this.note('松手时没看清，再捏住一颗彩星即可。');
    if (this.hand) this.hover = null;
    this.hand = null;
    this.target = null;
    this.nearMemory = null;
    this.chargePoint = null;
    this.palmRest = null;
    this.closeSince = null;
    this.topPalmRest = null;
    this.handPinchLatch = false;
    this.clearHandHover();
    this.hideHandCursor();
    if (this.camera?.state === 'tracked') this.camera.finding();
    this.refreshHint();
  }
  position(p) {
    return { x: p.x * this.w, y: p.y * this.h };
  }
  handReach() {
    return Night.clamp(Math.min(this.h, this.w) * 0.11, 59, 149);
  }
  handCandidate(pt, reach) {
    return this.meteors.nearest(pt.x, pt.y, reach, this.hover);
  }
  chargeHand(p) {
    if (!p) {
      if (this.chargePoint) {
        this.chargePoint = null;
        this.refreshHint();
      }
      return false;
    }
    if (this.expanded && !this.topView) return false;
    if (this.topView ? this.inTopTree(p.x * this.w, p.y * this.h) : this.inTree(p.x * this.w, p.y * this.h)) return false;
    if (this.held) return false;
    const first = !this.chargePoint;
    this.chargePoint = { ...this.position(p), progress:p.progress };
    this.hover = null;
    if (first) this.refreshHint();
    return true;
  }
  handPoint(p, now) {
    if (this.modalOpen() || this.mouse) { this.hideHandCursor(); this.clearHandHover(); return; }
    if (this.camera && this.camera.gestures && !this.camera.gestures.pinched) this.handPinchLatch = false;
    const pt = this.position(p);
    this.showHandCursor(pt);
    if (!this.hand) this.hand = { ...pt };
    this.target = { ...pt, now };
    this.updateHandHover(pt);
    if (this.expanded) {
      if (this.topView) return;
      this.galaxy.point(pt.x, pt.y);
      if (!this.galaxy.tide.held) {
        // A pointing finger and an open palm may both rotate the sky, but
        // readPalm applies no more than one of them in a recognition frame.
        const prior = this.skyFinger;
        this.skyFinger = { ...p, now, dx: 0 };
        if (prior && now - prior.now < 160) {
          const dx = p.x - prior.x, dy = p.y - prior.y;
          if (Math.abs(dx) > Math.max(.004, Math.abs(dy)) && Math.abs(dx) < .13)
            this.skyFinger.dx = dx;
        }
      }
      return;
    }
    if (this.held?.source === 'hand') {
      this.moveHeld(pt.x, pt.y);
      return;
    }
    if (this.chargePoint || this.held) return;
    this.hoverPoint = pt;
    const near = this.handCandidate(pt, this.handReach());
    if (near) {
      this.hover = near.id;
      this.nearMemory = { id: near.id, time: now };
    } else if (this.nearMemory && now - this.nearMemory.time < 260 && this.available(this.nearMemory.id)) {
      const m = this.available(this.nearMemory.id);
      this.hover = Math.hypot(pt.x - m.x, pt.y - m.y) < this.handReach() * 1.65 ? m.id : null;
    } else this.hover = null;
  }
  handGrab(p) {
    if (this.dialog.open || this.mouse || this.held || this.chargePoint || this.modalOpen() || this.handPinchLatch) return false;
    const pt = this.position(p),
      reach = this.handReach();
    if (this.expanded) {
      this.skyFinger = null;
      this.skySpin = 0;
      this.closeSince = null;
      if (this.topView) {
        const t = this.pinchTargetAt(pt);
        if (!t) return false;
        this.openEggFromHand(t.index);
        this.handPinchLatch = true;
        return true;
      }
      return this.galaxy.grab(pt.x, pt.y, 'hand');
    }
    let m = this.handCandidate(pt, reach * 1.1);
    // The thumb can shift the measured point away from a just-highlighted cluster.
    if (!m && this.nearMemory && performance.now() - this.nearMemory.time < 210) {
      const recent = this.available(this.nearMemory.id);
      if (recent && Math.hypot(pt.x - recent.x, pt.y - recent.y) < reach * 1.35) m = recent;
    }
    if (!m) {
      const t = this.pinchTargetAt(pt);
      if (t && t.kind === 'egg') {
        this.openEggFromHand(t.index);
        this.handPinchLatch = true;
        return true;
      }
      return false;
    }
    if (m.group === 'star') {
      this.quickSend(m.id);
      return true;
    }
    return this.hold(m.id, pt.x, pt.y, 'hand');
  }
  inTopTree(x, y) {
    const b = this.scene.viewBox || this.scene.box;
    const section = (y - b.top) / b.tall;
    if (section < -.12 || section > 1.1) return false;
    return Math.abs(x - b.cx) < b.tall * (b.xScale || 1) * (.12 + .40 * Math.max(0, Math.min(1, section)));
  }
  inTree(x, y) {
    const b = this.scene.box,
      section = (y - b.top) / b.tall;
    return (
      section > -0.1 && section < 1.09 &&
      Math.abs(x - b.cx) < b.tall * (b.xScale || 1) * (0.105 + 0.35 * Night.clamp(section))
    );
  }
  turnSky(dx) {
    if (this.galaxy.tide.held || this.dialog.open) return;
    const time = this.now(), step = dx * 2.55;
    const dt = Night.clamp(time - this.skyLast, .014, .075);
    this.skyTurn += step;
    this.skySpin = Night.clamp(step / dt * .58, -1.35, 1.35);
    this.skyLast = time;
  }
  triggerShake() {
    if (this.reduced.matches) return;
    const st = this.stage;
    st.classList.remove('is-shaking');
    void st.offsetWidth;
    st.classList.add('is-shaking');
    clearTimeout(this.shakeTimer);
    this.shakeTimer = setTimeout(() => st.classList.remove('is-shaking'), 640);
  }
  syncViewControl() {
    this.stage.classList.toggle('is-topview', !!this.topView);
    const b = this.el('open-galaxy');
    b.textContent = !this.expanded ? '展开星河' : this.topView ? '返回星河' : '俯视星树';
    b.setAttribute('aria-pressed', String(!!this.expanded));
  }
  enterTopView() {
    if (this.phase !== 'complete' || !this.expanded || this.dialog.open) return;
    if (this.interlude) {
      if (this.interlude.baseCx != null) this.scene.box.cx = this.interlude.baseCx;
      this.interlude = null;
    }
    window.__noelInterlude = null;
    this.allowExpand = true;
    this.topView = true;
    this.topPalmRest = null;
    this.closeSince = null;
    this.noticeUntil = 0;
    this.syncViewControl();
    this.refreshHint();
  }
  exitTopView() {
    this.topView = false;
    this.topPalmRest = null;
    this.closeSince = null;
    this.syncViewControl();
    this.refreshHint();
  }
  advanceView() {
    if (this.phase !== 'complete') return;
    if (!this.expanded) { this.setScatter(true); return; }
    if (this.topView) this.exitTopView(); else this.enterTopView();
  }
  setScatter(open) {
    if (this.phase !== 'complete' || this.dialog.open) return;
    if (open && !this.allowExpand) return;
    if (!open && this.interlude) {
      if (this.interlude.baseCx != null) this.scene.box.cx = this.interlude.baseCx;
      this.interlude = null;
      window.__noelInterlude = null;
    }
    this.galaxy.reset();
    this.skyFinger = null;
    this.skySpin = 0;
    this.skyLast = -Infinity;
    this.autoExpandAt = null;
    this.expanded = !!open;
    if (open) this.triggerShake();
    this.topView = false;
    this.closeSince=null;
    this.noticeUntil=0;
    if (!open) this.nextOpen=performance.now()+750;
    this.el('formed-wish').hidden = true;
    this.spin = 0;
    this.palmRest = null;
    this.topPalmRest = null;
    this.closeSince = null;
    this.chargePoint = null;
    this.syncViewControl();
    this.updateGiftOptions();
    this.refreshHint();
  }
  readPalm(open, closed, p, now, pinching) {
    if (this.phase !== 'complete' || this.modalOpen() || this.mouse || this.held) {
      this.palmRest = null;
      this.closeSince = null;
      this.topPalmRest = null;
      return false;
    }
    if (this.expanded) {
      if (this.topView) {
        // v11.27 · final topview: fist gathers/closes the photo ring; open palm opens it.
        // No fist exit from topview anymore — topview is the final scene.
        if (closed) {
          this.topPalmRest = null;
          if (this.lastFold === undefined || now - this.lastFold > 165) this.closeSince = null;
          this.lastFold = now;
          this.closeSince ??= now;
          if (now - this.closeSince >= 130 && window.NoelTopEggs && window.NoelTopEggs.getState().open) {
            window.NoelTopEggs.hide();
            this.closeSince = null;
            this.refreshHint();
          }
          return true;
        }
        this.closeSince = null;
        if (window.NoelTopEggs && window.NoelTopEggs.getState().open) {
          this.topPalmRest = null;
          return false;
        }
        if (!open || pinching) { this.topPalmRest = null; return false; }
        const pt = this.position(p);
        const r = this.topPalmRest;
        const tolerance = Night.clamp(Math.min(this.w, this.h) * .079, 39, 96);
        if (!r || now - r.seen > 170 || Math.hypot(pt.x - r.origin.x, pt.y - r.origin.y) > tolerance) {
          this.topPalmRest = { origin: pt, t: now };
        }
        this.topPalmRest.current = pt;
        this.topPalmRest.seen = now;
        if (now - this.topPalmRest.t >= 400) {
          this.topPalmRest = null;
          this.showTopEggs();
          return true;
        }
        return false;
      }
      if (!closed) {
        if (!open && !pinching && this.skyFinger?.now === now && this.skyFinger.dx && !this.camera.gestures.pinched)
          this.turnSky(this.skyFinger.dx);
        this.closeSince = null;
        return false;
      }
      if (this.lastFold === undefined || now-this.lastFold>165) this.closeSince=null;
      this.lastFold=now;
      this.closeSince ??= now;
      if (now-this.closeSince >= 130) {
        this.advanceView();
        this.nextOpen=now+1100;
      }
      return true;
    }
    // A palm can rest anywhere. A lateral sweep rotates without starting the dwell.
    if (!open || now < this.nextOpen) {
      this.palmRest = null;
      return closed;
    }
    const pt=this.position(p);
    const r=this.palmRest;
    const tolerance=Night.clamp(Math.min(this.w,this.h)*.079,39,96);
    if (!r || now-r.seen>170 || Math.hypot(pt.x-r.origin.x,pt.y-r.origin.y)>tolerance) {
      this.palmRest={origin:pt,t:now};
    }
    this.palmRest.current=pt;
    this.palmRest.seen=now;
    if (now-this.palmRest.t>=400) {
      this.setScatter(true);
      return true;
    }
    return false;
  }
  nearest(x, y) {
    return (
      this.meteors.nearest(x, y, Night.clamp(Math.min(this.w, this.h) * 0.043, 26, 43), null)?.id || null
    );
  }
  eventPoint(e) {
    const r = this.stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  pointerDown(e) {
    if (
      e.button !== 0 ||
      !e.isPrimary ||
      this.galaxy.tide.held ||
      this.held?.source === 'hand' ||
      this.dialog.open ||
      this.phase === 'forming'
    )
      return;
    const p = this.eventPoint(e),
      id = this.nearest(p.x, p.y) || e.target.closest('.light-object')?.dataset.id;
    this.mouse = { id: e.pointerId, x: p.x, y: p.y, startX: p.x, startY: p.y, dist: 0 };
    this.clearHandHover();
    this.hideHandCursor();
    this.stage.setPointerCapture(e.pointerId);
    if (this.expanded && !this.topView) this.galaxy.press(p.x, p.y);
    this.skySpin = 0;
    this.skyFinger = null;
    const m = this.available(id);
    if (m?.group === 'star') this.mouse.control = id;
    else if (m) this.hold(id, p.x, p.y, 'mouse');
    if (id || this.phase === 'complete') e.preventDefault();
  }
  pointerMove(e) {
    const p = this.eventPoint(e);
    if (!e.isPrimary || this.galaxy.source === 'hand') return;
    if (this.expanded && (!this.hand || this.mouse)) this.galaxy.point(p.x, p.y);
    if (!this.mouse) {
      this.hoverPoint = p;
      if (e.pointerType === 'mouse' && !this.held && !this.hand)
        this.hover = this.nearest(p.x, p.y) || e.target.closest('.light-object')?.dataset.id;
      return;
    }
    if (e.pointerId !== this.mouse.id) return;
    const dx = p.x - this.mouse.x;
    this.mouse.dist = Math.max(this.mouse.dist, Math.hypot(p.x - this.mouse.startX, p.y - this.mouse.startY));
    if (this.held?.source === 'mouse') this.moveHeld(p.x, p.y);
    else if (this.expanded && !this.galaxy.tide.held && this.mouse.dist >= 7) {
      this.galaxy.cancelWait();
      const offset = this.mouse.turning ? dx : p.x - this.mouse.startX;
      this.mouse.turning = true;
      this.turnSky(offset / this.w);
    } else if (this.phase === 'complete' && !this.expanded && this.mouse.dist > 4) {
      const turn = (dx / this.scene.box.tall) * 2.55;
      this.angle += turn;
      this.spin = Night.clamp(turn * 4, -0.9, 0.9);
    }
    this.mouse.x = p.x;
    this.mouse.y = p.y;
  }
  pointerUp(e) {
    if (!this.mouse || this.mouse.id !== e.pointerId) return;
    const p = this.eventPoint(e),
      clicked = this.mouse.dist < 7 && Math.hypot(p.x - this.mouse.startX, p.y - this.mouse.startY) < 9;
    if (this.expanded) {
      this.galaxy.point(p.x, p.y);
      if (!this.galaxy.release('pointer')) {
        if (clicked) {
          if (this.topView) {
            if (window.NoelTopEggs && this.inTopTree(p.x, p.y)) this.showTopEggs();
            else this.exitTopView();
          } else this.enterTopView();
        }
        else if (p.x !== this.mouse.x)
          this.turnSky((p.x - (this.mouse.turning ? this.mouse.x : this.mouse.startX)) / this.w);
      }
    } else if (this.mouse.control) {
      if (clicked) this.quickSend(this.mouse.control);
    } else if (this.held?.source === 'mouse') {
      if (clicked) this.quickSend(this.held.id);
      else {
        this.moveHeld(p.x, p.y);
        this.drop('mouse');
      }
    } else if (this.phase === 'complete' && clicked) {
      if (this.inTree(p.x, p.y)) this.setScatter(true);
      else this.fire(p.x / this.w, p.y / this.h);
    }
    if (this.stage.hasPointerCapture(e.pointerId)) this.stage.releasePointerCapture(e.pointerId);
    this.mouse = null;
    this.save();
  }
  cancelPointer() {
    this.galaxy.release('pointer');
    this.skySpin = 0;
    if (this.held?.source === 'mouse') this.held = null;
    this.mouse = null;
    this.hover = null;
    this.refreshHint();
  }
  hold(id, x, y, source) {
    const m = this.available(id);
    if (!m) return false;
    this.held = {
      id,
      kind: m.group === 'tone' ? 'crown' : m.kind,
      tone: m.group === 'tone' ? m.spec.id : null,
      x,
      y,
      drawX: m.group === 'light' ? x : m.x,
      drawY: m.group === 'light' ? y : m.y,
      startX: x,
      startY: y,
      travel: 0,
      vx: 0,
      vy: 0,
      last: this.now(),
      lastMotion: -Infinity,
      born: this.now(),
      source,
    };
    this.hover = id;
    this.spin = 0;
    this.refreshHint();
    return true;
  }
  moveHeld(x, y) {
    const h = this.held,
      t = this.now(),
      dt = t - h.last;
    const dx = x - h.x,
      dy = y - h.y;
    if (dt > 0.001 && Math.hypot(dx, dy) > 1.3) {
      const blend = dt > 0.16 ? 1 : 0.54;
      h.vx = Night.mix(h.vx, dx / dt, blend);
      h.vy = Night.mix(h.vy, dy / dt, blend);
      h.lastMotion = t;
    }
    h.x = x;
    h.y = y;
    h.last = t;
    h.travel = Math.max(h.travel, Math.hypot(x - h.startX, y - h.startY));
    if (h.kind === 'crown') {
      const b = this.scene.box;
      const atSocket = h.travel>9 && this.fits('crown',x,y);
      if (atSocket) h.socketTime = t;
      if (!!h.atSocket !== atSocket) {
        h.atSocket = atSocket;
        this.refreshHint();
      }
    }
  }
  fits(kind, x, y) {
    const { cx, top, tall, xScale = 1 } = this.scene.box,
      yy = (y - top) / tall,
      xx = Math.abs(x - cx) / (tall * xScale);
    if (kind === 'crown') return Math.hypot(xx / .165, (yy-.025) / .228) < 1 || this.inTree(x,y);
    return yy > -0.085 && yy < 1.14 && xx < 0.145 + 0.33 * Night.clamp(yy);
  }
  drop(source) {
    const h = this.held;
    if (!h || h.source !== source) return;
    const b = this.scene.box;
    let x = h.x,
      y = h.y;
    if (
      !this.fits(h.kind, x, y) &&
      this.now() - h.lastMotion < 0.22 &&
      Math.hypot(h.vx, h.vy) > b.tall * 0.33
    ) {
      for (const dt of [0.08, 0.16, 0.26, 0.38]) {
        const xx = x + h.vx * dt,
          yy = y + h.vy * dt;
        if (this.fits(h.kind, xx, yy)) {
          x = xx;
          y = yy;
          break;
        }
      }
    }
    if (h.kind === 'crown') {
      // A stationary pinch is also a selection. Release may stray when the
      // fingers spread, so the last stable grab is enough to finish by hand.
      if (source==='hand' || this.fits('crown',x,y) || this.now()-h.socketTime < .38)
        return this.landCrown(h);
      this.note('拖到树上松开，或轻点喜欢的星星。');
    } else if (this.fits(h.kind, x, y)) {
      this.place(h.kind, x, y, { x: h.x / this.w, y: h.y / this.h });
    } else this.note('带近树身，再张开指尖');
    this.held = null;
    this.hover = null;
    this.nearMemory = null;
    this.refreshHint();
  }
  landCrown(star) {
    if (this.phase!=='crown') return;
    this.tone=star.tone || star.spec.id;
    this.beginFormation({x:(star.drawX ?? star.x)/this.w, y:(star.drawY ?? star.y)/this.h});
  }
  quickSend(id) {
    const m = this.available(id);
    if (!m) return;
    if (m.group === 'star') {
      this.advance();
      return;
    }
    if (m.group === 'tone') {
      this.landCrown(m);
      return;
    }
    const b = this.scene.box,
      i = this.drops.length + this.ornaments.length;
    const height = m.kind === 'crown' ? 0 : [0.57, 0.34, 0.76, 0.48, 0.66, 0.26][i % 6];
    const point = this.held?.id === id ? this.held : m;
    const from = { x: point.x / this.w, y: point.y / this.h };
    this.place(
      m.kind,
      b.cx + Math.sin(1.34 + i * 1.71) * b.tall * (b.xScale || 1) * height * 0.17,
      b.top + b.tall * height,
      from
    );
    this.held = null;
    this.hover = null;
    this.nearMemory = null;
    this.refreshHint();
  }
  place(id, x, y, from) {
    const b = this.scene.box,
      t = this.now(),
      height = Night.clamp((y - b.top) / b.tall, 0.07, 0.94);
    const color = Night.palette.findIndex((p) => p.id === id);
    if (color < 0) return;
    this.drops.push({
      color,
      y: height,
      side: Night.clamp((x - b.cx) / (b.tall * 0.18), -1, 1),
      from,
      seed: (this.drops.length * 23 + color * 17) % 104,
      time: t,
    });
    this.music.chime('color', color);
    this.note(Night.palette[color].name + '已融入树身。');
    this.sync();
    this.save();
  }
  fire(x, y) {
    const t = this.now();
    this.fires = this.fires.filter((f) => t - f.time < f.life).slice(-23);
    this.fires.push(makeSkyFire(x, y, t, this.fireCount++, Math.random()));
    this.music.chime('fire');
  }
  note(text, title = '') {
    this.noticeTitle = title;
    this.notice = text;
    this.noticeUntil = this.now() + 2.15;
    this.refreshHint();
  }
  setPhase(phase) {
    this.galaxy.reset();
    this.skyFinger = null;
    this.skyTurn = this.skySpin = 0;
    this.phase = phase;
    this.el('formed-wish').hidden = true;
    this.held = null;
    this.hover = null;
    this.nearMemory = null;
    this.keyFocus = null;
    this.chargePoint = null;
    this.palmRest = null;
    this.spin = 0;
    this.noticeUntil = 0;
    this.expanded = false;
    this.topView = false;
    this.topAmt = 0;
    this.scatter = 0;
    this.sync();
    this.save();
  }
  advance() {
    if (this.phase === 'gather') this.setPhase('crown');
    else if (this.phase === 'crown') this.landCrown(this.available('tone-'+this.tone) || this.items()[0]);
  }
  interludePlan() {
    const cfg = window.NOEL_INTERLUDE || { text: '圣诞快乐' };
    if (typeof window.NoelInterludePlan === 'function') return window.NoelInterludePlan(cfg);
    const text = String(cfg.text == null ? '圣诞快乐' : cfg.text).replace(/\r/g, '');
    const chars = Array.from(text).filter((ch) => !/\s/.test(ch));
    const n = Math.max(1, chars.length);
    const step = Math.max(0.36, Math.min(1.05, 3.6 / n));
    const charDuration = 1.5, firstStart = 0.85;
    const allDone = firstStart + (n - 1) * step + charDuration;
    return { text, chars, n, step, charDuration, firstStart, allDone, duration: Math.max(5.8, allDone + 1.15), holdAfter: 1.15, lead: 1.8 };
  }
  startInterlude(t) {
    const plan = this.interludePlan();
    this.interludeAt = null;
    this.interlude = {
      start: t, done: false, duration: plan.duration, allDone: plan.allDone, doneAt: plan.allDone + 0.15,
      text: plan.text, plan, baseCx: this.baseCx || this.scene.box.cx, restored: false,
    };
    this.scene.box.cx = this.interlude.baseCx;
    this.el('formed-wish').hidden = true;
    this.wishUntil = 0;
    this.refreshHint();
  }
  stepInterlude(t) {
    const it = this.interlude;
    const el = t - it.start;
    const dur = Math.max(0.9, Math.min(1.6, it.duration * 0.30));
    const k = Night.clamp(el / dur);
    const e = k * k * (3 - 2 * k);
    const targetCx = this.w * (this.w < 620 ? 0.77 : 0.735);
    this.scene.box.cx = Night.mix(it.baseCx, targetCx, e);
    if (!it.done && el >= it.doneAt) { it.done = true; this.allowExpand = true; this.refreshHint(); }
    if (this.expanded && this.scatter > 0.985) {
      this.scene.box.cx = it.baseCx;
      it.restored = true;
      this.interlude = null;
      this.allowExpand = true;
      window.__noelInterlude = null;
      this.refreshHint();
      return;
    }
    window.__noelInterlude = {
      active: true, done: it.done, elapsed: el, duration: it.duration, allDone: it.allDone, doneAt: it.doneAt,
      text: it.text, plan: it.plan, w: this.w, h: this.h, cx: this.scene.box.cx,
      top: this.scene.box.top, tall: this.scene.box.tall, xScale: this.scene.box.xScale || 1,
      expanded: this.expanded, scatter: this.scatter, restored: it.restored,
    };
  }
  beginFormation(from = null) {
    this.topView = false; this.topAmt = 0;
    if (this.interlude && this.interlude.baseCx != null) this.scene.box.cx = this.interlude.baseCx;
    this.interlude = null;
    this.interludeAt = null;
    this.allowExpand = false;
    this.autoExpandAt = null;
    window.__noelInterlude = null;
    this.fires.length = 0;
    this.trail.length = 0;
    this.wishUntil = 0;
    const arrival=from && !this.reduced.matches ? .43 : 0;
    this.crown = { time: this.now()+arrival, from, arrival, x: this.scene.box.cx / this.w, y: this.scene.box.top / this.h };
    this.made = true;
    this.music.chime('crown');
    this.setPhase('forming');
  }
  sync() {
    this.meteors.setStage(this.phase);
    const crown = this.labels.get('crown');
    crown.querySelector('span').textContent = '选顶星';
    crown.setAttribute('aria-label', '选好颜色，选择顶星');
    for (const btn of this.labels.values()) btn.hidden = true;
    this.updateObjects(0);
    this.stage.dataset.phase = this.phase;
    const next = this.el('next-stage'),
      back = this.el('back-stage');
    next.hidden = !['gather', 'crown'].includes(this.phase);
    next.textContent = { gather: '选好颜色 →', crown: '安放'+crownTones.find(v=>v.id===this.tone).name+'星 ✧' }[this.phase] || '';
    back.hidden = this.phase !== 'crown';
    back.textContent = '再选颜色';
    document.querySelector('.bottom').hidden = this.phase !== 'complete';
    this.syncViewControl();
    this.updateGiftOptions();
    this.refreshHint();
  }
  refreshHint() {
    const cam = this.cameraActive();
    // When a star is in hand the fallback would name a different colour.
    if (this.phase === 'crown') this.el('next-stage').hidden = !!this.held;
    let line =
      {
        gather: cam ? '捏起星屑，在树身松手。选好后，捏树尖的星选顶星。' : '靠近星屑看颜色，轻点或拖向树身。',
        crown: cam ? '捏住喜欢的彩星，移到树上松手。轻捏一下也会自动归位。' : '将任意一颗彩星拖到树上，或直接点亮它。',
        forming: '',
        complete: this.topView
          ? (window.NoelTopEggs && window.NoelTopEggs.getState().open
              ? (cam ? '彩蛋绕树转 · 左右挥转照片 · 握拳收起' : '斜俯视 · 彩蛋绕树转 · 点空白回星河')
              : (cam ? '斜俯视 · 张掌看彩蛋 · 比 V 烟花' : '斜俯视 · 点树身看彩蛋 · 点空白回星河'))
          : this.expanded
            ? (cam ? '挥手转动，捏住星光，松手散开，轻点俯视星树。' : '横拖转动，长按聚星，松手散开，轻点俯视星树。')
            : cam
              ? '张掌停半秒展开星河 · 挥手转树 · 比 V 烟花 · 捏彩蛋'
              : '拖动转树，点树展开星河，点两侧夜空放烟花。',
      }[this.phase] || '';
    if (this.phase === 'complete' && this.interlude && !this.expanded) {
      line = this.interlude.done ? '轻点右边的圣诞树 · 展开星河' : '星光正写成一句话…';
    }
    if (this.held) {
      const spec = this.held.tone ? crownTones.find(c=>c.id===this.held.tone) : Night.byKind.get(this.held.kind);
      const aim = this.held.kind === 'crown' ? '移到树尖的微光' : '移向树身';
      line = spec.name + ' · ' + aim + (cam ? '，松开指尖。' : '，松开鼠标。');
      if (this.held.atSocket) line = '已对准，松开就能点亮整棵树。';
    } else if (this.chargePoint) line = '保持 V 手势，烟花即将绽放。';
    else if (this.noticeUntil > this.now()) line = this.notice;
    if (this.el('hint').textContent !== line) this.el('hint').textContent = line;
  }
  state(t) {
    const span = this.reduced.matches ? 1.8 : 9;
    const growth = this.crown ? Night.smooth(0, span, t - this.crown.time) : 0;
    const now = performance.now();
    const palm = this.topView ? this.topPalmRest : this.palmRest;
    const palmCue = palm && now - palm.seen < 210
      ? { ...palm.current, progress: Night.clamp((now - palm.t) / 400) }
      : null;
    return {
      time: t,
      decorating: ['gather', 'crown'].includes(this.phase),
      scatter: this.scatter,
      expanded: this.expanded,
      topView: this.topView,
      topAmt: this.topAmt,
      tide: this.galaxy.tide,
      galaxyMode: this.galaxyMode,
      palmCue,
      tone: this.held?.tone || this.tone,
      streamLight: this.streamLight,
      growth,
      angle: this.angle,
      skyTurn: this.skyTurn,
      drops: this.drops,
      crown: this.crown,
      ornaments: this.ornaments,
      motion: this.reduced.matches ? 0.2 : 1,
      items: this.items(),
      hover: this.keyFocus || this.hover,
      hoverPoint: this.hoverPoint,
      charge: this.chargePoint,
      held: this.held
        ? { id: this.held.id, kind: this.held.kind, x: this.held.drawX, y: this.held.drawY, atSocket:this.held.atSocket }
        : null,
      hand: this.hand,
      trail: this.trail,
      fires: this.fires,
      festivalOff: !!(this.interlude && !this.expanded),
      landCx: this.interlude ? this.baseCx : null,
    };
  }
  frame(now) {
    requestAnimationFrame((n) => this.frame(n));
    if (document.hidden || !this.w) return;
    const t = this.now();
    if (t - this.renderTime < (this.dialog.open ? 0.25 : 0.014)) return;
    const dt = Math.min(0.08, Math.max(0.001, t - this.previous));
    this.previous = t;
    const h = this.held;
    if (this.hand && this.target) {
      const f = 1 - Math.exp(-dt * 34);
      this.hand.x = Night.mix(this.hand.x, this.target.x, f);
      this.hand.y = Night.mix(this.hand.y, this.target.y, f);
    }
    if (h) {
      const f = 1 - Math.exp(-dt * (h.source === 'hand' ? 32 : 50));
      const pull=h.atSocket ? .80 : 0;
      h.drawX = Night.mix(h.drawX, Night.mix(h.x,this.scene.box.cx,pull), f);
      h.drawY = Night.mix(h.drawY, Night.mix(h.y,this.scene.box.top,pull), f);
      if (t - (this.lastTrail || 0) > 0.019) {
        const rgb = (h.tone ? crownTones.find(c=>c.id===h.tone) : Night.byKind.get(h.kind))?.rgb || Night.gold;
        this.trail.push({
          time: t,
          x: h.drawX + (Math.random() - 0.5) * 5,
          y: h.drawY + (Math.random() - 0.5) * 5,
          phase: Math.random() * 6,
          size: Math.random(),
          rgb,
        });
        this.lastTrail = t;
      }
    }
    this.trail = this.trail.filter((d) => t - d.time < 0.49);
    this.fires = this.fires.filter((f) => t - f.time < f.life);
    if (this.expanded) {
      if (this.reduced.matches || this.galaxy.tide.held || this.dialog.open)
        this.skySpin = 0;
      else if (t - this.skyLast > .065) {
        if (!this.mouse) this.skyTurn += this.skySpin * dt;
        this.skySpin *= Math.exp(-dt * (this.mouse ? 24 : 7.4));
      }
    } else if (this.phase === 'complete' && !h && !this.mouse) {
      this.angle += this.spin * dt;
      this.spin *= Math.exp(-dt * 5.5);
      if (!this.expanded) this.angle += 0.055 * dt * (this.reduced.matches ? 0.25 : 1);
    }
    if (this.topView) this.angle += 0.065 * dt * (this.reduced.matches ? 0.25 : 1);
    const goal = this.topView ? 0 : this.expanded ? 1 : 0;
    this.scatter = Night.mix(this.scatter, goal, 1 - Math.exp(-dt * (this.reduced.matches ? 9 : this.expanded ? 1.68 : 2.05)));
    if (Math.abs(this.scatter - goal) < 0.001) this.scatter = goal;
    const dustGoal =
      this.phase === 'gather' ? 1 : this.phase === 'crown' ? 0.032 : 0;
    this.streamLight = Night.mix(this.streamLight, dustGoal, 1 - Math.exp(-dt * 1.85));
    this.updateObjects(dt);
    const topGoal = this.topView ? 1 : 0;
    this.topAmt = Night.mix(this.topAmt, topGoal, 1 - Math.exp(-dt * (this.reduced.matches ? 10 : 3.2)));
    if (Math.abs(this.topAmt - topGoal) < 0.001) this.topAmt = topGoal;
    window.__noelTopView = { amt: this.topAmt, active: this.topView, w: this.w, h: this.h, time: t, angle: this.angle };
    const state = this.state(t);
    if (this.phase === 'forming' && state.growth >= 0.99999) {
      this.phase = 'complete';
      this.noticeUntil = 0;
      this.sync();
      this.save();
      const wish = this.el('formed-wish');
      wish.textContent = this.fields.wish || personalDefaults.wish;
      wish.hidden = false;
      this.wishUntil = t + 5.4;
      this.autoExpandAt = null;
      this.allowExpand = false;
      this.interlude = null;
      const ilc = window.NOEL_INTERLUDE || {};
      this.interludeAt = t + (ilc.lead == null ? 1.8 : Number(ilc.lead));
      window.__noelInterlude = null;
    }
    if (this.autoExpandAt != null && t >= this.autoExpandAt && this.phase === 'complete')
      this.setScatter(true);
    if (this.phase === 'complete' && !this.expanded && this.interludeAt != null && !this.interlude && t >= this.interludeAt)
      this.startInterlude(t);
    if (this.interlude) this.stepInterlude(t);
    if (this.wishUntil && t >= this.wishUntil) {
      this.el('formed-wish').hidden = true;
      this.wishUntil = 0;
    }
    if (this.noticeUntil && t >= this.noticeUntil) {
      this.noticeUntil = 0;
      this.refreshHint();
    }
    this.scene.draw(state);
    this.galaxy.draw(this.scene, state);
    this.renderTime = t;
  }
  openLetter() {
    if (this.phase !== 'complete') return;
    this.galaxy.reset();
    this.held = null;
    this.hover = null;
    this.chargePoint = null;
    this.nearMemory = null;
    this.spin = 0;
    this.el('formed-wish').hidden = true;
    for (const key of ['to', 'wish', 'from']) this.el('field-' + key).value = this.fields[key];
    this.el('export-status').textContent = '保存后，朋友可以用浏览器打开收到的 HTML 文件。';
    this.dialog.showModal();
    this.stage.dataset.sheet = 'open';
  }
  async giftAction(kind) {
    if (this.saving || this.photoPending) return;
    const tile = kind === 'preview' ? window.open('about:blank', '_blank') : null;
    if (tile) tile.opener = null;
    this.saving = true;
    this.updateGiftOptions();
    const status = this.el('export-status');
    try {
      const gift = TreeLetter.capture(this);
      if (kind === 'file') {
        await TreeLetter.download(gift, gift.n[0]);
        status.textContent = '网页已保存，可以把 HTML 文件发给朋友。';
      } else if (kind === 'preview') {
        if (!tile) throw Error('浏览器未能打开预览窗口。请允许本站弹出窗口，再点「看收件效果」。');
        const url = await TreeLetter.previewUrl(gift, tile);
        tile.location.replace(url);
      }
    } catch (e) {
      if (tile && !tile.closed) tile.close();
      status.textContent = e.message || '网页暂未生成，请再试一次。';
    } finally {
      this.saving = false;
      this.updateGiftOptions();
    }
  }
}

const winterEve = new ChristmasEve();
window.__noelEve = winterEve;
