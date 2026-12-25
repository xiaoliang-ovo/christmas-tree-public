/* 雪夜来信 · 公众可编辑版：树上的五份小惊喜（照片来自「编辑」面板的本地设置） */
(function () {
  'use strict';
  const pub = (window.NoelPublic && window.NoelPublic.state) || {};
  const kinds = ['gift', 'stocking', 'gift', 'stocking', 'gift'];
  window.NOEL_SURPRISES = {
    hint: '圣诞树上的五份小惊喜',
    shuffle: true,
    items: kinds.map((kind, i) => ({ kind, image: pub.surpriseImages && pub.surpriseImages[i] }))
  };
})();
