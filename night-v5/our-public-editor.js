/* 雪夜来信 · 公众可编辑版：编辑按钮 + 编辑面板 + 图片本地压缩 + 设置导入导出。 */
(function () {
  'use strict';
  const P = window.NoelPublic;
  if (!P) return;
  const byId = (id) => document.getElementById(id);
  const defaultIntro = './assets/intro/ref-window-feather.png';

  function make(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  const tools = document.querySelector('.tools');
  const editBtn = make('button', 'icon-button public-edit-btn', '✎');
  editBtn.type = 'button';
  editBtn.id = 'public-edit-btn';
  editBtn.title = '编辑文字和照片';
  editBtn.setAttribute('aria-label', '编辑这棵圣诞树的文字和照片');
  editBtn.addEventListener('click', openEditor);
  if (tools) tools.insertBefore(editBtn, tools.firstChild);
  const guide = document.querySelector('.field-guide');
  if (guide) {
    const editLink = make('button', 'public-edit-link', '✎ 编辑文字和照片');
    editLink.type = 'button';
    editLink.addEventListener('click', openEditor);
    guide.appendChild(editLink);
  }

  const dlg = document.createElement('dialog');
  dlg.id = 'publicEditor';
  dlg.className = 'pe-dialog';
  dlg.setAttribute('aria-labelledby', 'peTitle');
  dlg.innerHTML = [
    '<div class="pe-shell">',
    '  <header class="pe-head">',
    '    <div>',
    '      <p class="pe-kicker">PUBLIC EDITABLE EDITION</p>',
    '      <h2 id="peTitle">编辑你的圣诞树</h2>',
    '      <p class="pe-sub">所有修改只保存在你这台设备的浏览器里，不会上传。改完点「保存并刷新」；也能导出设置文件发给别人导入。</p>',
    '    </div>',
    '    <button class="pe-x" type="button" data-pe-close aria-label="关闭编辑">×</button>',
    '  </header>',
    '  <div class="pe-body">',
    '    <section class="pe-section">',
    '      <h3>页面文字</h3>',
    '      <p class="pe-desc">这里的文字会出现在页面左上角、开场白和最终画面。第一行「To：称呼」会被当作称呼，手写逐笔出现。</p>',
    '      <label class="pe-field"><span>左上角标题（建议 6–12 个字）</span><input type="text" data-pe="title" maxlength="40"></label>',
    '      <label class="pe-field"><span>开场手写标题</span><input type="text" data-pe="greeting" maxlength="40"></label>',
    '      <label class="pe-field"><span>逐笔书写的祝福</span><textarea data-pe="interlude" rows="5" maxlength="600"></textarea><span class="pe-note">第一行「To：称呼」，之后每行一句。换行会保留。</span></label>',
    '      <label class="pe-field"><span>最终画面右侧的落款（建议英文手写体）</span><input type="text" data-pe="signature" maxlength="24"></label>',
    '    </section>',
    '    <section class="pe-section">',
    '      <h3>树顶的回忆相册</h3>',
    '      <p class="pe-desc">点开树顶的星星后看到的 3 张回忆。每张都有照片、可选的标题和一段话；在下面换掉占位图即可。</p>',
    '      <div class="pe-field"><span>相册标题</span><input type="text" data-pe="starHeading" maxlength="80"></div>',
    '      <div class="pe-field"><span>相册提示语</span><input type="text" data-pe="starHint" maxlength="120"></div>',
    '      <div class="pe-grid3" id="peStarCards"></div>',
    '    </section>',
    '    <section class="pe-section">',
    '      <h3>树上的五份小惊喜</h3>',
    '      <p class="pe-desc">五个礼盒与圣诞袜里藏着的照片。默认是占位图，换成你想给 TA 看的 5 张照片。</p>',
    '      <div class="pe-surprises" id="peSurpriseCards"></div>',
    '    </section>',
    '    <section class="pe-section">',
    '      <h3>开场窗照</h3>',
    '      <p class="pe-desc">打开页面时那扇起雾的窗。可上传一张竖图（会裁成 1170×1340 比例并压到约 900×1031）；也可以保留默认的星空圣诞树图。</p>',
    '      <div class="pe-intro-row">',
    '        <img class="pe-intro-img" id="peIntroImg" alt="开场窗照预览">',
    '        <div class="pe-intro-side">',
    '          <p class="pe-note">建议选择竖图。擦开雾气后，画面任何位置都可以点击继续（不一定要点中星星）。</p>',
    '          <div class="pe-inline">',
    '            <label class="pe-file">换一张窗照<input type="file" id="peIntroFile" accept="image/*"></label>',
    '            <button class="pe-btn" type="button" id="peIntroReset">用回默认图</button>',
    '          </div>',
    '        </div>',
    '      </div>',
    '    </section>',
    '  </div>',
    '  <div class="pe-actions">',
    '    <p class="pe-msg" id="peMsg" role="status" aria-live="polite"></p>',
    '    <div class="pe-actions-left">',
    '      <button class="pe-btn" type="button" id="peExport">导出设置</button>',
    '      <label class="pe-linkbtn" style="position:relative">导入设置<input type="file" id="peImport" accept="application/json,.json" style="position:absolute;width:1px;height:1px;opacity:0"></label>',
    '      <button class="pe-linkbtn" type="button" id="peReset">恢复默认</button>',
    '    </div>',
    '    <div class="pe-actions-right">',
    '      <button class="pe-btn" type="button" data-pe-close>关闭</button>',
    '      <button class="pe-btn pe-btn-primary" type="button" id="peSave">保存并刷新</button>',
    '    </div>',
    '  </div>',
    '</div>'
  ].join('\n');
  document.body.appendChild(dlg);

  const fields = {};
  for (const k of ['title', 'greeting', 'interlude', 'signature', 'starHeading', 'starHint']) {
    fields[k] = dlg.querySelector('[data-pe="' + k + '"]');
  }
  const msg = byId('peMsg');
  const introImg = byId('peIntroImg');
  const introFile = byId('peIntroFile');
  const introReset = byId('peIntroReset');
  const starCards = [];
  const surpriseCards = [];
  let draft = null;

  function setMsg(text, kind) {
    msg.textContent = text || '';
    if (kind) msg.dataset.kind = kind; else delete msg.dataset.kind;
  }

  for (let i = 0; i < 3; i++) {
    const card = make('div', 'pe-card');
    const pic = make('img', 'pe-thumb'); pic.alt = '';
    const fileLabel = make('label', 'pe-file', '换照片');
    const file = document.createElement('input'); file.type = 'file'; file.accept = 'image/*'; file.setAttribute('aria-label', '更换第 ' + (i + 1) + ' 张回忆照片');
    fileLabel.appendChild(file);
    const titleField = make('label', 'pe-field'); titleField.appendChild(make('span', null, '标题（可留空）'));
    const titleInput = document.createElement('input'); titleInput.type = 'text'; titleInput.maxLength = 60; titleField.appendChild(titleInput);
    const textField = make('label', 'pe-field'); textField.appendChild(make('span', null, '回忆文字'));
    const textInput = document.createElement('textarea'); textInput.rows = 4; textInput.maxLength = 500; textField.appendChild(textInput);
    card.append(pic, fileLabel, titleField, textField);
    byId('peStarCards').appendChild(card);
    const ref = { pic, file, titleInput, textInput };
    starCards.push(ref);
    file.addEventListener('change', async function () {
      const f = file.files && file.files[0];
      if (!f) return;
      setMsg('正在处理第 ' + (i + 1) + ' 张回忆照片…');
      try {
        draft.starItems[i].image = await compressImage(f, 'photo');
        pic.src = draft.starItems[i].image;
        setMsg('照片已换好，点「保存并刷新」生效。');
      } catch (err) { setMsg('这张图读不出来，换一张 JPG / PNG 试试。', 'error'); }
      file.value = '';
    });
    titleInput.addEventListener('input', function () { if (draft) draft.starItems[i].title = titleInput.value; });
    textInput.addEventListener('input', function () { if (draft) draft.starItems[i].text = textInput.value; });
  }

  for (let i = 0; i < 5; i++) {
    const cell = make('div', 'pe-surj');
    const pic = make('img'); pic.alt = '';
    const fileLabel = make('label', 'pe-file', '换照片');
    const file = document.createElement('input'); file.type = 'file'; file.accept = 'image/*'; file.setAttribute('aria-label', '更换第 ' + (i + 1) + ' 张惊喜照片');
    fileLabel.appendChild(file);
    cell.append(pic, fileLabel);
    byId('peSurpriseCards').appendChild(cell);
    const ref = { pic, file };
    surpriseCards.push(ref);
    file.addEventListener('change', async function () {
      const f = file.files && file.files[0];
      if (!f) return;
      setMsg('正在处理第 ' + (i + 1) + ' 张惊喜照片…');
      try {
        draft.surpriseImages[i] = await compressImage(f, 'photo');
        pic.src = draft.surpriseImages[i];
        setMsg('照片已换好，点「保存并刷新」生效。');
      } catch (err) { setMsg('这张图读不出来，换一张 JPG / PNG 试试。', 'error'); }
      file.value = '';
    });
  }

  introFile.addEventListener('change', async function () {
    const f = introFile.files && introFile.files[0];
    if (!f) return;
    setMsg('正在处理开场窗照…');
    try {
      draft.introPhoto = await compressImage(f, 'intro');
      introImg.src = draft.introPhoto;
      setMsg('开场窗照已换好，点「保存并刷新」生效。');
    } catch (err) { setMsg('这张图读不出来，换一张竖图 JPG / PNG 试试。', 'error'); }
    introFile.value = '';
  });
  introReset.addEventListener('click', function () {
    if (!draft) return;
    draft.introPhoto = '';
    introImg.src = defaultIntro;
    setMsg('开场窗照已换回默认图，点「保存并刷新」生效。');
  });

  function fill() {
    fields.title.value = draft.title;
    fields.greeting.value = draft.greeting;
    fields.interlude.value = draft.interlude;
    fields.signature.value = draft.signature;
    fields.starHeading.value = draft.starHeading;
    fields.starHint.value = draft.starHint;
    starCards.forEach(function (r, i) { r.pic.src = draft.starItems[i].image; r.titleInput.value = draft.starItems[i].title; r.textInput.value = draft.starItems[i].text; });
    surpriseCards.forEach(function (r, i) { r.pic.src = draft.surpriseImages[i]; });
    introImg.src = draft.introPhoto || defaultIntro;
  }
  function collect() {
    for (const k of Object.keys(fields)) draft[k] = fields[k].value;
    starCards.forEach(function (r, i) { draft.starItems[i].title = r.titleInput.value; draft.starItems[i].text = r.textInput.value; });
  }
  function openEditor() {
    if (dlg.open) return;
    draft = P.clone(P.state);
    fill();
    setMsg('');
    try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
    setTimeout(function () { try { fields.title.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  window.NoelPublicEditor = { open: openEditor };

  dlg.addEventListener('click', function (e) {
    if (e.target === dlg) dlg.close();
  });
  dlg.querySelectorAll('[data-pe-close]').forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
  byId('peSave').addEventListener('click', function () {
    if (!draft) return;
    collect();
    const res = P.save(draft);
    if (!res.ok) { setMsg(res.error || '保存失败', 'error'); return; }
    setMsg('已保存，正在刷新…');
    setTimeout(function () { location.reload(); }, 240);
  });
  byId('peReset').addEventListener('click', function () {
    if (!window.confirm('恢复默认内容？你这台浏览器里改过的文字和照片会被清除。')) return;
    P.reset();
    location.reload();
  });
  byId('peExport').addEventListener('click', function () {
    if (!draft) return;
    collect();
    const clean = P.normalize(draft);
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '我的圣诞树设置.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 30000);
    setMsg('设置已导出。朋友可以在同一页面点「导入设置」载入这份文件。');
  });
  byId('peImport').addEventListener('change', async function () {
    const f = this.files && this.files[0];
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      const res = P.save(parsed);
      if (!res.ok) { setMsg(res.error || '导入失败', 'error'); return; }
      setMsg('已导入，正在刷新…');
      setTimeout(function () { location.reload(); }, 300);
    } catch (err) { setMsg('导入失败：请选这个页面导出的 JSON 设置文件。', 'error'); }
    this.value = '';
  });

  function loadImg(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = function () { URL.revokeObjectURL(url); resolve(im); };
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image')); };
      im.src = url;
    });
  }
  function canvasData(img, sx, sy, sw, sh, tw, th) {
    const c = document.createElement('canvas'); c.width = tw; c.height = th;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);
    let q = 0.84;
    let url = c.toDataURL('image/jpeg', q);
    while (url.length > 420000 && q > 0.5) { q -= 0.08; url = c.toDataURL('image/jpeg', q); }
    return url;
  }
  async function compressImage(file, mode) {
    if (!file || !/^image\//.test(file.type || '')) throw new Error('not-image');
    const img = await loadImg(file);
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('image');
    if (mode === 'intro') {
      const tw = 900, th = 1031, ta = tw / th;
      let sw = img.naturalWidth, sh = img.naturalHeight;
      if (sw / sh > ta) sw = sh * ta; else sh = sw / ta;
      const sx = (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) / 2;
      return canvasData(img, sx, sy, sw, sh, tw, th);
    }
    const max = 1100;
    const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const tw = Math.max(1, Math.round(img.naturalWidth * sc)), th = Math.max(1, Math.round(img.naturalHeight * sc));
    return canvasData(img, 0, 0, img.naturalWidth, img.naturalHeight, tw, th);
  }

  if (new URLSearchParams(location.search).has('edit')) setTimeout(openEditor, 900);
})();
