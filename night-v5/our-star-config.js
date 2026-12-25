/* 雪夜来信 · 公众可编辑版：树顶回忆相册（3 张，内容来自「编辑」面板的本地设置） */
(function () {
  'use strict';
  const pub = (window.NoelPublic && window.NoelPublic.state) || {};
  window.NOEL_STAR_GALLERY = {
    kicker: '树顶的星星',
    heading: pub.starHeading || 'Our little memories',
    hint: pub.starHint || '点一张回忆，让它落进左边的相框。',
    items: (pub.starItems || []).map((it) => ({ image: it.image, title: it.title || '', text: it.text || '' }))
  };
})();
