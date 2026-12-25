/* v10.4 · final-scene backdrop in the reference style: pure black sky + warm golden dust base (rotating with the tree) + large 6-arm snowflakes + bokeh. */
(() => {
  'use strict';
  const stage = document.getElementById('stage');
  const photons = document.getElementById('photons');
  const overlay = document.getElementById('topOverlay');
  if (!stage || !photons) return;

  const wrap = document.createElement('div');
  wrap.id = 'ourFinalBase'; wrap.className = 'our-final-base'; wrap.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas'); canvas.id = 'ourFinalDust'; wrap.appendChild(canvas);
  stage.insertBefore(wrap, photons);

  const flakes = document.createElement('canvas'); flakes.id = 'topFlakes'; flakes.setAttribute('aria-hidden', 'true');
  if (overlay) overlay.insertBefore(flakes, overlay.firstChild); else stage.appendChild(flakes);
  const fctx = flakes.getContext('2d');

  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPose; // x, z, size, phase
layout(location=1) in vec4 aTint; // rgb, alpha
uniform vec2 uRes, uCenter;
uniform float uDpr, uTime, uAngle, uRx, uRy;
out vec3 vColor; out float vA;
void main(){
  float cs=cos(uAngle), sn=sin(uAngle);
  float rx=aPose.x*cs + aPose.y*sn;
  float rz=aPose.y*cs - aPose.x*sn;
  vec2 p=uCenter + vec2(rx*uRx, rz*uRy);
  p.y += sin(uTime*.55 + aPose.w*17.0)*1.5;
  gl_Position=vec4(p.x/uRes.x*2.-1., 1.-p.y/uRes.y*2., 0., 1.);
  float tw=.62+.38*sin(uTime*(.5+aPose.w*2.1)+aPose.w*31.0);
  gl_PointSize=clamp(aPose.z*uDpr*(.8+.2*tw),1.,18.);
  vColor=aTint.rgb; vA=aTint.a*(.55+.45*tw);
}`;
  const FS = `#version 300 es
precision highp float;
in vec3 vColor; in float vA; out vec4 outColor;
void main(){
  vec2 p=gl_PointCoord*2.-1.; float r2=dot(p,p);
  if(r2>1.) discard;
  float core=exp(-r2*8.0); float halo=exp(-r2*2.2)*.32;
  float a=(core+halo)*vA;
  if(a<.002) discard;
  outColor=vec4(vColor*a,a);
}`;
  let prog=null, U=null, vao=null, buf=null, pointCount=0;
  if (gl) {
    const sh=(t,s)=>{const q=gl.createShader(t);gl.shaderSource(q,s);gl.compileShader(q);if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q));return q;};
    try {
      prog=gl.createProgram(); gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS)); gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS)); gl.linkProgram(prog);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
      U={}; for(const n of ['uRes','uCenter','uDpr','uTime','uAngle','uRx','uRy']) U[n]=gl.getUniformLocation(prog,n);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.disable(gl.DEPTH_TEST); gl.clearColor(0,0,0,0);
      const rnd=(()=>{let a=0x5EED1234;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();
      const arr=[]; const add=(x,z,size,r,g,b,al,ph)=>arr.push(x,z,size,ph,r,g,b,al);
      const golds=[[1,.80,.45],[1,.90,.62],[1,.94,.78],[1,.72,.42],[1,.86,.55],[.96,.73,.52],[.72,.82,1],[.85,.90,1],[1,.78,.80]];
      for(let i=0;i<32000;i++){
        const r=Math.sqrt(rnd()), th=rnd()*Math.PI*2;
        const col=golds[Math.floor(rnd()*golds.length)];
        const big=rnd()<.04;
        add(Math.cos(th)*r, Math.sin(th)*r, big?2.4+rnd()*2.8:.6+Math.pow(rnd(),1.8)*2.1, col[0], col[1], col[2], (big?.55:.10)+rnd()*.45, rnd());
      }
      for(let i=0;i<620;i++){
        const r=Math.sqrt(rnd())*.98, th=rnd()*Math.PI*2;
        add(Math.cos(th)*r, Math.sin(th)*r, 2.2+rnd()*3.0, 1, .93+rnd()*.05, .72+rnd()*.22, .55+rnd()*.4, rnd());
      }
      vao=gl.createVertexArray(); gl.bindVertexArray(vao);
      buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,16);
      gl.bindVertexArray(null); pointCount=Math.round(arr.length/8);
    } catch(e) { console.warn('[noel] final dust', e); prog=null; }
  }

  // 6-arm snowflake sprites + bokeh
  function makeFlake(seed){
    const s=128, c=document.createElement('canvas'); c.width=c.height=s;
    const x=c.getContext('2d'); x.translate(s/2,s/2); x.strokeStyle='rgba(212,230,255,1)'; x.fillStyle='rgba(232,242,255,1)'; x.lineWidth=2.1; x.lineCap='round';
    for(let i=0;i<6;i++){ x.save(); x.rotate(i*Math.PI/3);
      x.beginPath(); x.moveTo(0,0); x.lineTo(0,-s*.44);
      for(const t of [.30,.50,.65]){ const len=s*(.115*(1-t*.55)); x.moveTo(0,-s*.44*t); x.lineTo(-len,-s*(.44*t+.10)); x.moveTo(0,-s*.44*t); x.lineTo(len,-s*(.44*t+.10)); }
      x.stroke(); x.restore();
    }
    x.beginPath(); x.arc(0,0,s*.045,0,Math.PI*2); x.fill();
    return c;
  }
  const sprites=[makeFlake(1),makeFlake(2),makeFlake(3)];
  const rnd2=(()=>{let a=0xC0FFEE77;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();
  let flakeList=[], bokehList=[], grainList=[];
  function buildFlakes(w,h){
    const mob=w<620;
    const n=mob?5:6;   // ~5 big six-arm flakes on screen at once
    flakeList=Array.from({length:n},(_,i)=>{
      const size=mob?(9+rnd2()*13):(15+rnd2()*24);   // smaller than before
      return {x:.06+rnd2()*.88, y:rnd2(), size, sp:i%3, speed:.008+rnd2()*.024, sway:.008+rnd2()*.024, ph:rnd2()*6.28, spin:(rnd2()-.5)*.55, rot:rnd2()*6.28, al:.24+rnd2()*.5};
    });
    bokehList=Array.from({length:mob?6:10},()=>({x:rnd2(),y:rnd2()*1.1-.05,r:(mob?14:26)+rnd2()*(mob?26:66),a:.035+rnd2()*.085,ph:rnd2()*6.28, sp:rnd2()<.4?'warm':'cool', speed:.0015+rnd2()*.004}));
    grainList=Array.from({length:mob?520:1050},()=>({x:rnd2(),y:rnd2(),r:.55+rnd2()*2.15,speed:.025+rnd2()*.065,sway:.004+rnd2()*.018,ph:rnd2()*6.28,al:.28+rnd2()*.62}));
  }
  let w=0,h=0,dpr=1,last=0,t=0,builtW=0;
  function resize(){
    w=stage.clientWidth||innerWidth; h=stage.clientHeight||innerHeight; dpr=Math.min(devicePixelRatio||1.5,1.5);
    const pw=Math.round(w*dpr), ph=Math.round(h*dpr);
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
    if(flakes.width!==pw||flakes.height!==ph){flakes.width=pw;flakes.height=ph;}
    if(builtW!==w){buildFlakes(w,h);builtW=w;}
  }
  function drawFlakes(){
    fctx.setTransform(dpr,0,0,dpr,0,0); fctx.clearRect(0,0,w,h);
    for(const b of bokehList){
      const x=b.x*w+Math.sin(t*.3+b.ph)*12, y=(b.y + t*b.speed)%1.15*h;
      const g=fctx.createRadialGradient(x,y,0,x,y,b.r);
      if(b.sp==='warm'){g.addColorStop(0,'rgba(255,195,105,'+b.a+')');g.addColorStop(.55,'rgba(255,170,70,'+(b.a*.35)+')');g.addColorStop(1,'rgba(255,170,70,0)');}
      else {g.addColorStop(0,'rgba(130,170,255,'+b.a+')');g.addColorStop(.55,'rgba(90,130,220,'+(b.a*.35)+')');g.addColorStop(1,'rgba(70,100,200,0)');}
      fctx.fillStyle=g; fctx.beginPath(); fctx.arc(x,y,b.r,0,6.283); fctx.fill();
    }
    // warm glow at the base centre
    const gx=w*.5, gy=h*.665, gr=Math.min(w,h)*.26;
    let bg=fctx.createRadialGradient(gx,gy,0,gx,gy,gr);
    bg.addColorStop(0,'rgba(255,198,100,.20)'); bg.addColorStop(.35,'rgba(255,178,75,.09)'); bg.addColorStop(1,'rgba(255,178,75,0)');
    fctx.globalCompositeOperation='lighter'; fctx.fillStyle=bg; fctx.fillRect(gx-gr,gy-gr,gr*2,gr*2);
    fctx.globalCompositeOperation='lighter'; fctx.fillStyle='rgba(228,240,255,1)';
    for(const g of grainList){
      const gy=((g.y+t*g.speed)%1.12-.06)*h, gx=g.x*w+Math.sin(t*.7+g.ph)*g.sway*w;
      fctx.globalAlpha=g.al; fctx.beginPath(); fctx.arc(gx,gy,g.r,0,6.283); fctx.fill();
    }
    for(const f of flakeList){
      const y=((f.y+t*f.speed)%1.14-.07)*h, x=f.x*w+Math.sin(t*.31+f.ph)*f.sway*w;
      fctx.save(); fctx.translate(x,y); fctx.rotate(f.rot+t*f.spin); fctx.globalAlpha=f.al; fctx.drawImage(sprites[f.sp],-f.size/2,-f.size/2,f.size,f.size); fctx.restore();
    }
    fctx.globalCompositeOperation='source-over'; fctx.globalAlpha=1;
  }
  function frame(now){
    requestAnimationFrame(frame);
    const S=window.__noelTopView||{amt:0};
    const amt=Math.max(0,Math.min(1,S.amt||0));
    wrap.style.opacity=amt.toFixed(3);
    if(amt<.002) return;
    if(!last) last=now;
    const dt=Math.min(.05,Math.max(0,(now-last)/1000)); last=now; t+=dt;
    if(Math.round(stage.clientWidth)!==w||Math.round(stage.clientHeight)!==h||!w) resize();
    if(prog&&vao){
      gl.viewport(0,0,canvas.width,canvas.height); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(prog);
      const ang=window.__noelEve?window.__noelEve.angle:0;
      gl.uniform2f(U.uRes,w,h); gl.uniform2f(U.uCenter,w*.5,h*.665); gl.uniform1f(U.uDpr,dpr);
      gl.uniform1f(U.uTime,t); gl.uniform1f(U.uAngle,ang);
      gl.uniform1f(U.uRx,w*.66); gl.uniform1f(U.uRy,Math.min(h*.27,w*.52));
      gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS,0,pointCount); gl.bindVertexArray(null);
    }
    drawFlakes();
  }
  requestAnimationFrame(frame);
  window.NoelFinalBase={getState(){return {points:pointCount, w,h, flakes:flakeList.length, grains:grainList.length, maxFlake:Math.max(...flakeList.map(f=>f.size))};}};
})();
