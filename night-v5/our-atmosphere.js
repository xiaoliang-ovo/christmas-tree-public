/* v9 · 流动极光 + 飘落雪花 (our previous atmosphere effects, layered on the copied sky film)
   Two independent WebGL2 canvases:
   - #ourAurora sits after #land and before #photons (screen blend, only sky area),
   - #ourSnow sits after #air (screen blend, 4200 flakes).
   Nothing here touches the reference film's state or controls. */
(() => {
  'use strict';
  const CFG = window.NOEL_INTERLUDE || {};
  const SNOW_N = Math.max(1, Math.round(Number(CFG.snowCount) || 8400));
  const AURORA_STRENGTH = CFG.aurora == null ? 1.0 : Number(CFG.aurora);
  const stage = document.getElementById('stage');
  const photons = document.getElementById('photons');
  const objects = document.getElementById('objects');
  if (!stage || !photons || !objects) return;
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ── canvases: aurora sits above landscape/below particles; snow above air ──
  const aCanvas = document.createElement('canvas');
  aCanvas.id = 'ourAurora'; aCanvas.className = 'art-layer our-aurora'; aCanvas.setAttribute('aria-hidden', 'true');
  stage.insertBefore(aCanvas, photons);
  const sCanvas = document.createElement('canvas');
  sCanvas.id = 'ourSnow'; sCanvas.className = 'art-layer our-snow'; sCanvas.setAttribute('aria-hidden', 'true');
  stage.insertBefore(sCanvas, objects);

  function compile(gl, type, src) {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  const VS_FULL = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  // The three aurora layers are ported from our v7/v8 FS_BG (same flow / rays / shimmer).
  const FS_AURORA = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uFade;
uniform float uAurora;
out vec4 outColor;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float t = uTime;
  vec3 col = vec3(0.0);

  float top1 = 0.705 + 0.105 * sin(uv.x * 2.5 + t * 0.20 + 0.3) + 0.038 * sin(uv.x * 5.9 - t * 0.13 + 1.4);
  float d1 = uv.y - top1;
  float body1 = smoothstep(-0.085, 0.018, d1) * exp(-max(d1, 0.0) * 1.72);
  body1 *= 0.45 + 0.55 * smoothstep(1.0, 0.62, uv.y);
  float ph1 = uv.x * 31.0 + 2.1 * sin(uv.x * 4.4 + t * 0.18) + 0.55 * sin(uv.y * 3.4 + t * 0.28) + t * 0.52;
  float ray1 = pow(0.5 + 0.5 * sin(ph1), 1.8);
  float ray1w = 0.5 + 0.5 * sin(ph1 * 0.43 + 1.7 + t * 0.11);
  float fine1 = 0.5 + 0.5 * sin(uv.x * 84.0 + 0.8 * sin(uv.y * 2.2 + t * 0.4) - t * 0.78 + 1.2);
  float shimmer1 = 0.56 + 0.44 * sin(uv.x * 4.0 - t * 0.28 + 1.7 + 0.6 * sin(uv.y * 2.3 + t * 0.22));
  float a1 = body1 * (0.07 + 0.60 * ray1 + 0.23 * ray1w + 0.16 * fine1 * ray1) * (0.55 + 0.45 * shimmer1);
  vec3 c1 = mix(vec3(0.065, 0.60, 0.43), vec3(0.21, 0.85, 0.67), ray1);
  c1 = mix(c1, vec3(0.40, 0.42, 0.86), smoothstep(0.70, 0.97, uv.y) * 0.55);
  col += c1 * a1 * 0.88;
  col += vec3(0.26, 0.84, 0.66) * exp(-pow(d1 / 0.010, 2.0)) * 0.22;

  float top2 = 0.58 + 0.105 * sin(uv.x * 2.9 - t * 0.17 + 1.7) + 0.035 * sin(uv.x * 6.8 + t * 0.15 + 0.7) + (uv.x - 0.5) * 0.17;
  float d2 = uv.y - top2;
  float body2 = smoothstep(-0.10, 0.02, d2) * exp(-max(d2, 0.0) * 2.5);
  float ph2 = uv.x * 19.0 + 2.1 * sin(uv.x * 3.8 - t * 0.15 + 0.6) + 0.45 * sin(uv.y * 4.0 - t * 0.25) - t * 0.40;
  float ray2 = pow(0.5 + 0.5 * sin(ph2), 1.8);
  float a2 = body2 * (0.10 + 0.82 * ray2) * (0.50 + 0.50 * sin(uv.x * 4.9 + t * 0.22 + 0.5));
  col += mix(vec3(0.17, 0.11, 0.56), vec3(0.55, 0.28, 0.72), ray2) * a2 * 0.48;
  col += vec3(0.42, 0.32, 0.82) * exp(-pow(d2 / 0.012, 2.0)) * 0.13;

  float top3 = 0.345 + 0.07 * sin(uv.x * 3.8 - t * 0.22 + 2.1) + 0.03 * sin(uv.x * 7.6 + t * 0.14);
  float d3 = uv.y - top3;
  float body3 = smoothstep(-0.09, 0.02, d3) * exp(-max(d3, 0.0) * 3.0);
  float ph3 = uv.x * 22.0 + 1.2 * sin(uv.x * 4.1 - t * 0.2) + 0.35 * sin(uv.y * 3.2 + t * 0.3) + t * 0.35;
  float ray3 = pow(0.5 + 0.5 * sin(ph3), 1.8);
  float a3 = body3 * (0.09 + 0.80 * ray3) * (0.5 + 0.5 * sin(uv.x * 4.3 - t * 0.25));
  col += mix(vec3(0.045, 0.46, 0.36), vec3(0.16, 0.72, 0.55), ray3) * a3 * 0.40;

  // Keep the curtains in the sky: fade out just above the mountain/snow horizon.
  float skyMask = smoothstep(0.34, 0.52, uv.y);
  col *= skyMask * uAurora * uFade;
  outColor = vec4(col, 1.0);
}`;

  const VS_SNOW = `#version 300 es
precision highp float;
layout(location=0) in vec4 aSeed;
layout(location=1) in vec4 aInfo;
uniform float uTime;
uniform float uDpr;
out float vA;
out float vWarm;
void main(){
  float t = uTime;
  float phase = aSeed.z;
  float fall = fract(aSeed.y + t * aSeed.w);
  float sway = sin(t * (0.22 + aSeed.w * 3.5) + phase * 6.283) * aInfo.y + 0.011 * sin(t * 0.17 + phase * 11.0);
  float sx = fract(aSeed.x + t * (0.0016 + aSeed.w * 0.0032) + sway);
  vec2 uv = vec2(sx, fall);
  gl_Position = vec4(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
  float edge = smoothstep(0.0, 0.045, fall) * (1.0 - smoothstep(0.93, 1.0, fall)) * smoothstep(0.0, 0.03, sx) * (1.0 - smoothstep(0.97, 1.0, sx));
  gl_PointSize = clamp(aInfo.x * uDpr * (0.84 + 0.22 * sin(t * 0.65 + phase * 17.0)), 1.0, 34.0);
  float tw = 0.62 + 0.38 * sin(t * (0.55 + aSeed.w * 17.0) + phase * 19.0);
  vA = edge * aInfo.z * tw;
  vWarm = aInfo.w;
}`;

  const FS_SNOW = `#version 300 es
precision highp float;
in float vA;
in float vWarm;
out vec4 outColor;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float flake = exp(-r2 * 4.2) * 0.62 + exp(-r2 * 18.0) * 0.38;
  flake *= 1.0 - smoothstep(0.65, 1.0, sqrt(r2)) * 0.5;
  vec3 col = mix(vec3(0.82, 0.92, 1.0), vec3(1.0, 0.94, 0.83), vWarm);
  outColor = vec4(col * flake * vA, 1.0);
}`;

  let auroraGL = null, snowGL = null, aProg = null, sProg = null;
  let aU = null, sU = null, snowVAO = null;
  let auroraOK = false, snowOK = false;

  try {
    auroraGL = aCanvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (auroraGL) {
      aProg = program(auroraGL, VS_FULL, FS_AURORA);
      aU = { res: auroraGL.getUniformLocation(aProg, 'uRes'), time: auroraGL.getUniformLocation(aProg, 'uTime'), fade: auroraGL.getUniformLocation(aProg, 'uFade'), aurora: auroraGL.getUniformLocation(aProg, 'uAurora') };
      auroraGL.disable(auroraGL.BLEND); auroraGL.disable(auroraGL.DEPTH_TEST); auroraGL.clearColor(0, 0, 0, 1);
      auroraOK = true;
    }
  } catch (err) { console.warn('[noel] aurora layer:', err); auroraOK = false; }

  try {
    snowGL = sCanvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (snowGL) {
      sProg = program(snowGL, VS_SNOW, FS_SNOW);
      sU = { time: snowGL.getUniformLocation(sProg, 'uTime'), dpr: snowGL.getUniformLocation(sProg, 'uDpr') };
      const N = SNOW_N;
      const data = new Float32Array(N * 8);
      const rnd = mulberry32(20261224);
      const nFar = Math.round(N * .6429), nMid = Math.round(N * .2619), nNear = Math.round(N * .0762);
      for (let i = 0; i < N; i++) {
        let size, speed, sway, bright;
        if (i < nFar) { size = 0.55 + rnd() * 0.80; speed = 0.012 + rnd() * 0.018; sway = 0.004 + rnd() * 0.008; bright = 0.22 + rnd() * 0.35; }
        else if (i < nFar + nMid) { size = 1.1 + rnd() * 1.3; speed = 0.025 + rnd() * 0.025; sway = 0.008 + rnd() * 0.012; bright = 0.35 + rnd() * 0.35; }
        else if (i < nFar + nMid + nNear) { size = 2.2 + rnd() * 2.2; speed = 0.045 + rnd() * 0.030; sway = 0.012 + rnd() * 0.020; bright = 0.30 + rnd() * 0.40; }
        else { size = 5.0 + rnd() * 6.0; speed = 0.030 + rnd() * 0.030; sway = 0.012 + rnd() * 0.020; bright = 0.07 + rnd() * 0.12; }
        const o = i * 8;
        data[o] = rnd(); data[o + 1] = rnd(); data[o + 2] = rnd(); data[o + 3] = speed;
        data[o + 4] = size; data[o + 5] = sway; data[o + 6] = bright; data[o + 7] = rnd() < 0.24 ? rnd() : 0;
      }
      snowVAO = snowGL.createVertexArray();
      snowGL.bindVertexArray(snowVAO);
      const buf = snowGL.createBuffer();
      snowGL.bindBuffer(snowGL.ARRAY_BUFFER, buf);
      snowGL.bufferData(snowGL.ARRAY_BUFFER, data, snowGL.STATIC_DRAW);
      snowGL.enableVertexAttribArray(0); snowGL.vertexAttribPointer(0, 4, snowGL.FLOAT, false, 32, 0);
      snowGL.enableVertexAttribArray(1); snowGL.vertexAttribPointer(1, 4, snowGL.FLOAT, false, 32, 16);
      snowGL.bindVertexArray(null);
      snowGL.enable(snowGL.BLEND); snowGL.blendFunc(snowGL.ONE, snowGL.ONE);
      snowGL.disable(snowGL.DEPTH_TEST); snowGL.clearColor(0, 0, 0, 1);
      snowOK = true;
    }
  } catch (err) { console.warn('[noel] snow layer:', err); snowOK = false; }

  let dpr = 1, w = 0, h = 0;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(2, Math.round(stage.clientWidth * dpr));
    h = Math.max(2, Math.round(stage.clientHeight * dpr));
    if (aCanvas.width !== w || aCanvas.height !== h) { aCanvas.width = w; aCanvas.height = h; }
    if (sCanvas.width !== w || sCanvas.height !== h) { sCanvas.width = w; sCanvas.height = h; }
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);

  let t = 0, last = 0;
  function frame(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    t += dt * (reduce.matches ? 0.35 : 1);
    const fade = Math.min(1, t / 1.4);
    if (auroraOK) {
      const gl = auroraGL; gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(aProg);
      gl.uniform2f(aU.res, w, h); gl.uniform1f(aU.time, t); gl.uniform1f(aU.fade, fade); gl.uniform1f(aU.aurora, AURORA_STRENGTH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (snowOK) {
      const gl = snowGL; gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(sProg);
      gl.uniform1f(sU.time, t); gl.uniform1f(sU.dpr, dpr);
      gl.bindVertexArray(snowVAO); gl.drawArrays(gl.POINTS, 0, SNOW_N); gl.bindVertexArray(null);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.NoelAtmosphere = {
    getState() { return { aurora: auroraOK, snow: snowOK, time: +t.toFixed(2), dpr: +dpr.toFixed(2), snowCount: snowOK ? SNOW_N : 0 }; }
  };
})();
