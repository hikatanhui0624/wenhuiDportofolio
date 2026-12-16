/* Adapted from bycat works, MIT. See licenses/bycat.txt and licenses/noise.txt. */
/* Terrain — a live topographic map drawn by fragment shaders.
   The height field is domain-warped noise; scrolling travels across it, the
   pointer lifts a soft hill under itself, and every fifth contour is an
   index line, as on a real survey map. No textures, so it runs from file://.

   Two passes keep it cheap: the noise (the expensive part) is rendered into a
   small float texture at about a third of the screen's CSS resolution — the
   field is smooth, so bilinear sampling loses nothing — and a light full-
   resolution pass turns that height into crisp contours. Without float render
   targets it falls back to a single pass at a lower pixel ratio.
   API: Terrain.mount(canvas, opts) -> { set(palette, dur), travel(y), destroy() } */
(function () {
  'use strict';

  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

  var NOISE = [
    // simplex noise (Ashima / Stefan Gustavson, MIT)
    'vec3 perm(vec3 x){return mod(((x*34.)+1.)*x,289.);}',
    'float snoise(vec2 v){const vec4 C=vec4(.211324865405187,.366025403784439,-.577350269189626,.024390243902439);',
    'vec2 i=floor(v+dot(v,C.yy));vec2 x0=v-i+dot(i,C.xx);vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);',
    'vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod(i,289.);',
    'vec3 p=perm(perm(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));',
    'vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);m=m*m;m=m*m;',
    'vec3 x=2.*fract(p*C.www)-1.;vec3 h=abs(x)-.5;vec3 ox=floor(x+.5);vec3 a0=x-ox;',
    'm*=1.79284291400159-.85373472095314*(a0*a0+h*h);',
    'vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;return 130.*dot(m,g);}',
    'float fbm(vec2 p){float s=0.,a=.5;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<3;i++){s+=a*snoise(p);p=r*p*2.03+11.7;a*=.5;}return s;}',
    'float height(vec2 q){',
    '  vec2 w=vec2(fbm(q*.55+vec2(uSeed,uT*.012)),fbm(q*.55+vec2(5.2-uSeed,1.3-uT*.01)));',
    '  return fbm(q*.8+w*.45);}',
    // map a CSS-pixel position (y down) to noise space; u is the map's scale
    'vec2 mapq(vec2 css){float u=max(min(uView.x,uView.y),max(uView.x,uView.y)*.62);return (css+vec2(0.,uY))/u*1.25;}'
  ].join('\n');

  // pass 1: height only, into a small float texture
  var FRAG_H = [
    'precision highp float;',
    'uniform vec2 uView;uniform vec2 uSize;uniform float uT;uniform float uY;uniform float uSeed;',
    NOISE,
    'void main(){vec2 css=gl_FragCoord.xy/uSize*uView;css.y=uView.y-css.y;gl_FragColor=vec4(height(mapq(css)),0.,0.,1.);}'
  ].join('\n');

  // pass 2 (or the single-pass fallback): contours, cursor hill, colour
  function fragC(single) {
    return [
      '#extension GL_OES_standard_derivatives : enable',
      'precision highp float;',
      'uniform vec2 uRes;uniform vec2 uView;uniform float uT;uniform float uY;uniform vec3 uMouse;uniform float uSeed;uniform sampler2D uH;',
      'uniform vec3 uPaper;uniform vec3 uInk;uniform vec3 uHi;uniform float uAlpha;uniform float uLevels;uniform float uHiAmt;uniform float uRise;',
      single ? NOISE : '',
      'float iso(float v,float px){float f=fract(v);float d=min(f,1.-f)/max(fwidth(v),1e-4);return 1.-smoothstep(px-.6,px+.6,d);}',
      'void main(){',
      '  float dpr=uRes.x/uView.x;',
      '  vec2 css=gl_FragCoord.xy/dpr;css.y=uView.y-css.y;',
      single ? '  float h=height(mapq(css));' : '  float h=texture2D(uH,gl_FragCoord.xy/uRes).r;',
      '  float u=max(min(uView.x,uView.y),max(uView.x,uView.y)*.62);',
      '  vec2 md=(css-uMouse.xy)/u;',
      '  float hill=uMouse.z*.8*exp(-dot(md,md)/.03);',
      '  h+=hill;',
      '  float v=h*uLevels;',
      '  float l1=iso(v,.55*dpr);',
      '  float l5=iso(v/5.,1.05*dpr);',
      '  float line=max(l1*.62,l5)*smoothstep(h-.12,h,uRise);',
      // contours that sit on the cursor hill pick up the highlight colour
      '  float near=smoothstep(.05,.5,hill)*uHiAmt;',
      '  vec3 lc=mix(uInk,uHi,near);',
      '  float front=(1.-smoothstep(0.,.09,abs(h-uRise+.04)))*step(uRise,1.55);',
      '  lc=mix(lc,uHi,front);',
      '  float shade=(h*.5+.5);',
      '  vec3 base=uPaper*(1.-.035*(1.-shade));',
      '  float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);',
      '  vec3 col=mix(base,lc,line*uAlpha*(1.+near*1.2+front*1.6));',
      '  col+=(g-.5)*.022;',
      '  gl_FragColor=vec4(col,1.);',
      '}'
    ].join('\n');
  }

  function hex(c) { c = c.replace('#', ''); return [parseInt(c.slice(0, 2), 16) / 255, parseInt(c.slice(2, 4), 16) / 255, parseInt(c.slice(4, 6), 16) / 255]; }

  function mount(canvas, opts) {
    opts = opts || {};
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('OES_standard_derivatives')) return null;

    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; }
    function prog(frag, names) {
      var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, frag);
      if (!vs || !fs) return null;
      var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs);
      gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
      var U = { pr: pr }; names.forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      return U;
    }

    // a float render target the GPU can also filter, if there is one
    function target() {
      var types = [];
      if (gl.getExtension('OES_texture_float') && gl.getExtension('OES_texture_float_linear')) { gl.getExtension('WEBGL_color_buffer_float'); types.push(gl.FLOAT); }
      var hf = gl.getExtension('OES_texture_half_float');
      if (hf && gl.getExtension('OES_texture_half_float_linear')) { gl.getExtension('EXT_color_buffer_half_float'); types.push(hf.HALF_FLOAT_OES); }
      for (var i = 0; i < types.length; i++) {
        var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4, 4, 0, gl.RGBA, types[i], null);
        var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (ok) return { tex: tex, fb: fb, type: types[i], w: 4, h: 4 };
        gl.deleteFramebuffer(fb); gl.deleteTexture(tex);
      }
      return null;
    }

    var CU = ['uRes', 'uView', 'uT', 'uY', 'uMouse', 'uSeed', 'uH', 'uPaper', 'uInk', 'uHi', 'uAlpha', 'uLevels', 'uHiAmt', 'uRise'];
    var rt = opts.single ? null : target();
    var PH = rt && prog(FRAG_H, ['uView', 'uSize', 'uT', 'uY', 'uSeed']);
    var PC = PH && prog(fragC(false), CU);
    if (!PC) { rt = PH = null; PC = prog(fragC(true), CU); }
    if (!PC) return null;

    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.DITHER);

    var reduce = opts.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = matchMedia('(pointer: fine)').matches;
    var pal = { paper: hex(opts.paper || '#EEEBE2'), ink: hex(opts.ink || '#1B1D14'), hi: hex(opts.hi || '#F2D400'), alpha: opts.alpha == null ? .16 : opts.alpha, levels: opts.levels || 9, hiAmt: opts.hiAmt == null ? 1 : opts.hiAmt };
    var from = null, to = null, t0 = 0, dur = 0;
    var seed = opts.seed || 0;
    // pixel ratio of the contour pass; the single-pass fallback starts lower
    var maxDpr = opts.maxDpr || (rt ? 1.5 : 1.25), scale = 1, dpr = 1, W = 0, H = 0;
    var cellPx = opts.cell || 3;   // CSS px per height texel
    var mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, z: 0, tz: 0 };
    var rise = { v: opts.rise == null ? 2 : opts.rise };
    var travelY = 0, travelT = 0, start = performance.now(), raf = 0, visible = !document.hidden, alive = true;

    function resize() {
      dpr = Math.max(.5, Math.min(window.devicePixelRatio || 1, maxDpr) * scale);
      W = innerWidth; H = canvas.clientHeight || innerHeight;
      var cw = Math.max(1, Math.round(W * dpr)), ch = Math.max(1, Math.round(H * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      if (rt) {
        var tw = Math.max(2, Math.ceil(W / cellPx)), th = Math.max(2, Math.ceil(H / cellPx));
        if (tw !== rt.w || th !== rt.h) { rt.w = tw; rt.h = th; gl.bindTexture(gl.TEXTURE_2D, rt.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, rt.type, null); }
      }
      if (reduce) draw(performance.now());
    }
    var rzT = 0;
    function onResize() { clearTimeout(rzT); rzT = setTimeout(resize, 120); }
    function onMove(e) {
      mouse.tx = e.clientX; mouse.ty = e.clientY; mouse.tz = 1;
      if (mouse.x < -999) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
      wake();
    }
    function onLeave() { mouse.tz = 0; }
    if (fine && !reduce) { addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('pointerleave', onLeave); }
    addEventListener('resize', onResize);
    function onVis() { visible = !document.hidden; wake(); }
    document.addEventListener('visibilitychange', onVis);

    function mixc(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
    function cur(now) {
      if (!to) return pal;
      var k = Math.min(1, (now - t0) / dur); k = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      var p = { paper: mixc(from.paper, to.paper, k), ink: mixc(from.ink, to.ink, k), hi: mixc(from.hi, to.hi, k), alpha: from.alpha + (to.alpha - from.alpha) * k, levels: to.levels, hiAmt: from.hiAmt + (to.hiAmt - from.hiAmt) * k };
      if (k >= 1) { pal = to; to = null; }
      return p;
    }
    var lastNow = 0;
    function draw(now) {
      var p = cur(now);
      // frame-rate independent easing
      var dt = Math.min(64, lastNow ? now - lastNow : 16.7) / 16.7; lastNow = now;
      var e = function (a) { return 1 - Math.pow(1 - a, dt); };
      mouse.x += (mouse.tx - mouse.x) * e(.085); mouse.y += (mouse.ty - mouse.y) * e(.085); mouse.z += (mouse.tz - mouse.z) * e(.04);
      travelT += (travelY - travelT) * e(.1);
      var t = reduce ? 0 : (now - start) / 1000;
      if (rt) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.viewport(0, 0, rt.w, rt.h);
        gl.useProgram(PH.pr);
        gl.uniform2f(PH.uView, W, H); gl.uniform2f(PH.uSize, rt.w, rt.h);
        gl.uniform1f(PH.uT, t); gl.uniform1f(PH.uY, travelT); gl.uniform1f(PH.uSeed, seed);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rt.tex);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(PC.pr);
      gl.uniform2f(PC.uRes, canvas.width, canvas.height); gl.uniform2f(PC.uView, W, H);
      gl.uniform1f(PC.uT, t); gl.uniform1f(PC.uY, travelT); gl.uniform1f(PC.uSeed, seed); gl.uniform1i(PC.uH, 0);
      gl.uniform3f(PC.uMouse, mouse.x, mouse.y, mouse.z);
      gl.uniform3fv(PC.uPaper, p.paper); gl.uniform3fv(PC.uInk, p.ink); gl.uniform3fv(PC.uHi, p.hi);
      gl.uniform1f(PC.uAlpha, p.alpha); gl.uniform1f(PC.uLevels, p.levels); gl.uniform1f(PC.uHiAmt, p.hiAmt);
      gl.uniform1f(PC.uRise, rise.v);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /* pacing: at most ~60 fps while something moves (no point in 120 on
       ProMotion screens), ~20 fps once only the slow drift is left.
       Governor: if frames keep arriving late, lower the pixel ratio. */
    var lastDraw = 0, lastActive = performance.now(), lastRise = rise.v, lastTick = 0, slow = 0, fast = 0;
    function wake() { if (!raf && alive && visible && !reduce) raf = requestAnimationFrame(loop); }
    function loop(now) {
      raf = 0; if (!alive || !visible || reduce) return;
      raf = requestAnimationFrame(loop);
      var moving = Math.abs(travelY - travelT) > .3 || Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > .5 || Math.abs(mouse.tz - mouse.z) > .01 || to || rise.v !== lastRise;
      lastRise = rise.v;
      if (moving) lastActive = now;
      var gap = now - lastTick; lastTick = now;
      if (!opts.fixed && gap > 0 && gap < 250 && now - lastActive < 400) {
        // a frame that took over ~1.5 vsyncs at 60 Hz counts as slow
        if (gap > 26) { slow++; fast = 0; } else { fast++; if (fast > 30) slow = Math.max(0, slow - 1); }
        if (slow > 20 && scale > .6) { scale = Math.max(.6, scale * .8); slow = 0; resize(); }
      }
      var minGap = now - lastActive > 2500 ? 48 : 14;
      if (now - lastDraw < minGap) return;
      lastDraw = now;
      draw(now);
    }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); alive = false; document.documentElement.classList.add('no-gl'); });
    resize();
    wake();

    return {
      set: function (o, ms) {
        var base = to || pal;
        var nx = { paper: o.paper ? hex(o.paper) : base.paper, ink: o.ink ? hex(o.ink) : base.ink, hi: o.hi ? hex(o.hi) : base.hi, alpha: o.alpha == null ? base.alpha : o.alpha, levels: o.levels || base.levels, hiAmt: o.hiAmt == null ? base.hiAmt : o.hiAmt };
        from = cur(performance.now()); to = nx; t0 = performance.now(); dur = ms == null ? 900 : Math.max(1, ms);
        if (reduce) { pal = nx; to = null; draw(performance.now()); } else wake();
      },
      rise: rise,
      travel: function (y) { travelY = y; if (reduce) { travelT = y; draw(performance.now()); } },
      jump: function (y) { travelY = travelT = y; },
      redraw: function () { draw(performance.now()); },
      destroy: function () { alive = false; removeEventListener('resize', onResize); removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis); }
    };
  }
  window.Terrain = { mount: mount };
})();
