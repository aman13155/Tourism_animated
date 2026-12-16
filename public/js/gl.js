/* =========================================================================
   Karnataka Tourism — 3D scene (plain WebGL, no libraries, works offline)

   • Fixed full-screen background: day sky, glowing sun and
     four layers of Western-Ghats ridges with mouse + scroll parallax.
   • Floating firefly particles.
   • On the home page (element with [data-ring]): a rotating 3D carousel of
     destination photos. Drag, use the arrows, or just scroll.
   If WebGL is unavailable the page falls back to a CSS gradient/slideshow.
   ========================================================================= */
(function () {
  "use strict";

  var canvas = document.getElementById("bg3d");
  if (!canvas) return;

  function fail(err) {
    console.warn("WebGL unavailable – using CSS fallback.", err);
    document.body.classList.add("no-webgl");
  }

  try { start(); } catch (e) { fail(e); }

  function start() {
    var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var ringHost = document.querySelector("[data-ring]");
    var TEX = window.KT_TEXTURES || {};
    var PLACES = [
      { key: "hampi",       name: "Hampi",         tag: "Ruins of the Vijayanagara Empire" },
      { key: "mysore",      name: "Mysore Palace", tag: "The city of palaces, lit up at night" },
      { key: "jog",         name: "Jog Falls",     tag: "One of India's highest waterfalls" },
      { key: "gokarna",     name: "Gokarna",       tag: "Om Beach and a peaceful coastline" },
      { key: "badami",      name: "Badami",        tag: "Sandstone cliffs and ancient temples" },
      { key: "chikmagalur", name: "Chikmagalur",   tag: "Waterfalls in coffee country" },
      { key: "wildlife",    name: "Wild Karnataka", tag: "Tigers, elephants and black panthers" },
      { key: "coorg",       name: "Coorg",         tag: "Misty hills and coffee estates" }
    ];
    var useRing = !!ringHost && PLACES.every(function (p) { return TEX[p.key]; });

    /* ----------------------------- context ----------------------------- */
    var attrs = { antialias: true, alpha: false, powerPreference: "high-performance" };
    var gl = canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs) ||
             canvas.getContext("experimental-webgl", attrs);
    if (!gl) throw new Error("No WebGL context");
    var isGL2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
    var aniso = gl.getExtension("EXT_texture_filter_anisotropic");

    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); cancelAnimationFrame(raf); fail("context lost"); });

    /* ------------------------------ shaders ------------------------------ */
    var PREC = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";

    function compile(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    function program(vs, fs, uniforms, attribs) {
      var p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, PREC + fs));
      (attribs || []).forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var u = {};
      uniforms.forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
      return { p: p, u: u };
    }

    /* Sky + mountains (full-screen triangle) */
    var bg = program(
      "attribute vec2 aPos; varying vec2 vUv;" +
      "void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos, 0.9999, 1.0); }",
      "varying vec2 vUv; uniform float uTime, uAspect, uScroll; uniform vec2 uMouse;" +
      "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }" +
      "float ridge(float x, float s){ return 0.5*sin(x*1.7+s)+0.3*sin(x*3.9+s*2.3)+0.2*sin(x*8.3+s*4.1); }" +
      "void main(){" +
      "  vec2 uv = vUv; float h = uv.y;" +
      "  vec3 top = vec3(0.20,0.50,0.88), mid = vec3(0.58,0.80,0.96), hor = vec3(1.0,0.93,0.72);" +
      "  vec3 col = mix(hor, mid, smoothstep(0.28,0.60,h));" +
      "  col = mix(col, top, smoothstep(0.55,1.0,h));" +
      "  vec2 sp = vec2(0.5+uMouse.x*0.03, 0.41 + uMouse.y*0.01 - uScroll*0.12);" +
      "  vec2 d = (uv-sp)*vec2(uAspect,1.0);" +
      "  col += vec3(1.0,0.62,0.28)*exp(-dot(d,d)*8.0)*0.7;" +
      "  col = mix(col, vec3(1.0,0.87,0.62), (1.0-smoothstep(0.078,0.085,length(d)))*0.95);" +
      "  vec2 sg = uv*vec2(uAspect,1.0)*95.0; vec2 sc = floor(sg); float r = hash(sc);" +
      "  float tw = 0.55+0.45*sin(uTime*2.0+r*60.0);" +
      "  float disc = 1.0 - smoothstep(0.0, 0.22, length(fract(sg)-0.5));" +      /* round stars, not square cells */
      "  col += vec3(step(0.9965,r)*tw*disc*smoothstep(0.5,0.85,h))*0.0;" +
      "  for(int i=0;i<4;i++){" +
      "    float f = float(i);" +
      "    float x = (uv.x-0.5)*uAspect*2.2 + f*7.3 + uMouse.x*(0.10+f*0.18) + uTime*0.01*(f+1.0);" +
      "    float y = 0.36 - f*0.075 + 0.055*ridge(x, f*3.1) + uScroll*(0.04+f*0.11) + uMouse.y*0.004*f;" +
      "    vec3 lc = mix(vec3(0.66,0.80,0.86), vec3(0.34,0.60,0.38), f/3.0);" +
      "    lc = mix(lc, hor*0.8, (1.0-f/3.0)*0.30*smoothstep(0.0,0.35,0.5-h));" +
      "    col = mix(col, lc, (1.0 - smoothstep(y-0.004, y+0.004, uv.y)));" +
      "  }" +
      "  col *= mix(1.0, 0.88, uScroll);" +
      "  vec2 q = uv-0.5; col *= 1.0 - 0.12*dot(q,q);" +
      "  gl_FragColor = vec4(col, 1.0);" +
      "}",
      ["uTime", "uAspect", "uScroll", "uMouse"], ["aPos"]
    );

    /* Textured rounded panels */
    var PANEL_VS =
      "attribute vec2 aPos; uniform mat4 uMVP; varying vec2 vUv; varying vec2 vP;" +
      "void main(){ vP = aPos; vUv = aPos+0.5; gl_Position = uMVP*vec4(aPos, 0.0, 1.0); }";
    var panel = program(PANEL_VS,
      "varying vec2 vUv; varying vec2 vP; uniform sampler2D uTex; uniform float uBright, uGlow, uRatio;" +
      "void main(){" +
      "  vec2 size = vec2(uRatio, 1.0); float r = 0.06;" +
      "  vec2 q = abs(vP)*size - (size*0.5 - r);" +
      "  float d = length(max(q,0.0)) - r;" +
      "  float a = 1.0 - smoothstep(-0.004, 0.004, d);" +
      "  if(a < 0.01) discard;" +
      "  vec3 tex = texture2D(uTex, vUv).rgb; vec3 col;" +
      "  if(gl_FrontFacing){" +
      "    col = tex*uBright + vec3(0.10)*smoothstep(0.55,1.0,vUv.y)*uBright;" +
      "    float border = smoothstep(-0.022,-0.004,d);" +
      "    col = mix(col, vec3(1.0,0.78,0.35)*(0.55+uGlow*0.6), border*(0.30+0.70*uGlow));" +
      "  } else { col = vec3(0.92,0.88,0.78) + tex*0.15; }" +
      "  gl_FragColor = vec4(col, a);" +
      "}",
      ["uMVP", "uTex", "uBright", "uGlow", "uRatio"], ["aPos"]);

    /* Warm glow on the "ground" under the carousel */
    var glow = program(PANEL_VS,
      "varying vec2 vP; uniform float uA;" +
      "void main(){ float d = length(vP)*2.0; float a = 1.0 - smoothstep(0.0,1.0,d); a *= a*uA;" +
      "  gl_FragColor = vec4(vec3(1.0,0.62,0.24)*a, a); }",
      ["uMVP", "uA"], ["aPos"]);

    /* Fireflies */
    var pts = program(
      "attribute vec3 aPos; attribute vec2 aSeed; uniform mat4 uVP; uniform float uTime, uPx; varying float vA;" +
      "void main(){" +
      "  vec3 p = aPos;" +
      "  p.y = mod(aPos.y + uTime*(0.10+0.22*aSeed.x) + 8.0, 16.0) - 8.0;" +
      "  p.x += sin(uTime*0.3 + aSeed.y*6.2831)*0.6;" +
      "  gl_Position = uVP*vec4(p, 1.0);" +
      "  gl_PointSize = (40.0+70.0*aSeed.x)*uPx/gl_Position.w;" +
      "  vA = 0.35 + 0.65*abs(sin(uTime*(0.5+aSeed.x) + aSeed.y*20.0));" +
      "}",
      "varying float vA; void main(){ float d = length(gl_PointCoord-0.5);" +
      "  float a = 1.0 - smoothstep(0.0,0.5,d); a *= a; gl_FragColor = vec4(vec3(1.0,0.78,0.42)*a*vA, a*vA); }",
      ["uVP", "uTime", "uPx"], ["aPos", "aSeed"]
    );

    /* ------------------------------ geometry ------------------------------ */
    function buffer(data) {
      var b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      return b;
    }
    var triBuf = buffer([-1, -1, 3, -1, -1, 3]);                         // full-screen triangle
    var quadBuf = buffer([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]); // CCW

    var N_PTS = window.innerWidth < 700 ? 110 : 240, ptData = [];
    for (var i = 0; i < N_PTS; i++) {
      ptData.push((Math.random() - 0.5) * 30, Math.random() * 16 - 8, -9 + Math.random() * 16, Math.random(), Math.random());
    }
    var ptBuf = buffer(ptData);

    /* ------------------------------ textures ------------------------------ */
    var panels = [];
    function makeTexture(src) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([22, 30, 52, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      var img = new Image();
      img.onload = function () {
        try {
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          if (isGL2) { // NPOT textures can only be mip-mapped in WebGL2
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
          }
        } catch (e) { console.warn("Texture upload failed", e); }
      };
      img.src = src;
      return t;
    }
    if (useRing) PLACES.forEach(function (p) { panels.push({ tex: makeTexture(TEX[p.key]) }); });

    /* ------------------------------ matrices ------------------------------ */
    function mul(a, b) {
      var o = new Float32Array(16);
      for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    }
    function persp(fov, asp, n, f) {
      var t = 1 / Math.tan(fov / 2), o = new Float32Array(16);
      o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
      return o;
    }
    function lookAt(e, c, u) {
      var z = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = norm(cross(u, z)), y = cross(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
        -dot(x, e), -dot(y, e), -dot(z, e), 1]);
    }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
    function T(x, y, z) { var m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; }
    function S(x, y, z) { var m = ident(); m[0] = x; m[5] = y; m[10] = z; return m; }
    function RY(a) { var c = Math.cos(a), s = Math.sin(a), m = ident(); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; }
    function RX(a) { var c = Math.cos(a), s = Math.sin(a), m = ident(); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; }
    function ident() { var m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; }
    function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
    function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

    /* ------------------------------- state ------------------------------- */
    var W = 1, H = 1, dpr = 1, aspect = 1;
    var FOV = 40 * Math.PI / 180, CAM_D = 15, RING_R = 5, PW = 3.0, PH = 1.875;
    var STEP = Math.PI * 2 / PLACES.length;
    var angle = 0, target = 0, hold = 0;       // ring rotation (radians)
    var mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    var scrollY = window.scrollY || 0;
    var time = 0, last = performance.now(), raf = 0, frames = 0;
    var frontIndex = -1;

    var nameEl = document.getElementById("ringName"), tagEl = document.getElementById("ringTag");

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2);
      W = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      H = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      canvas.width = W; canvas.height = H;
      gl.viewport(0, 0, W, H);
      aspect = W / H;
      var hs = clamp(canvas.clientHeight / 900, 0.72, 1);   // short windows → smaller ring so it clears the hero text
      CAM_D = 15 * clamp(0.9 / aspect, 1, 2) / hs;   // pull back on tall/narrow screens so the ring still fits
    }
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", function () { scrollY = window.scrollY || 0; }, { passive: true });
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });

    /* ----------------------- ring interaction (home page) ---------------------- */
    function snap(dir) { target = Math.round(target / STEP) * STEP + dir * STEP; hold = 3; }
    if (useRing) {
      var dragging = false, lastX = 0;
      ringHost.addEventListener("pointerdown", function (e) {
        if (e.target.closest("a, button")) return;
        dragging = true; lastX = e.clientX; hold = 3;
      });
      window.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        target += (e.clientX - lastX) * 0.0065; lastX = e.clientX; hold = 3;
      });
      window.addEventListener("pointerup", function () { dragging = false; });
      window.addEventListener("pointercancel", function () { dragging = false; });
      var prev = document.getElementById("ringPrev"), next = document.getElementById("ringNext");
      if (prev) prev.addEventListener("click", function () { snap(1); });
      if (next) next.addEventListener("click", function () { snap(-1); });
      window.addEventListener("keydown", function (e) {
        if (e.target.matches("input, textarea, select")) return;
        if (e.key === "ArrowLeft") snap(1);
        if (e.key === "ArrowRight") snap(-1);
      });
    }

    /* -------------------------------- render -------------------------------- */
    function frame(now) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!reduceMotion) time += dt;

      // smooth input
      mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3);
      mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3);
      var mx = reduceMotion ? 0 : mouse.sx, my = reduceMotion ? 0 : mouse.sy;
      var vh = window.innerHeight || 1;
      var sp = clamp(scrollY / vh, 0, 1);

      gl.clearColor(0.03, 0.04, 0.09, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);

      /* background */
      gl.useProgram(bg.p);
      gl.uniform1f(bg.u.uTime, time); gl.uniform1f(bg.u.uAspect, aspect);
      gl.uniform1f(bg.u.uScroll, sp); gl.uniform2f(bg.u.uMouse, mx, -my);
      gl.bindBuffer(gl.ARRAY_BUFFER, triBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      /* camera */
      var proj = persp(FOV, aspect, 0.1, 120);
      var view = lookAt([mx * 1.4, 1.5 - my * 0.7, CAM_D], [0, 0.1, 0], [0, 1, 0]);
      var vp = mul(proj, view);

      /* ring */
      if (useRing && scrollY < vh * 1.6) {
        var viewH = 2 * Math.tan(FOV / 2) * CAM_D;
        var frac = (window.innerWidth < 700 ? 0.66 : 0.655) + (1 - clamp(vh / 900, 0.72, 1)) * 0.13;            // where the ring sits in the first screen
        var ringY = (0.5 - frac) * viewH + (scrollY / vh) * viewH + 0.3;
        if (!reduceMotion && hold <= 0) target -= dt * 0.16; else hold -= dt;
        angle += (target - angle) * Math.min(1, dt * 4.5);

        var items = [];
        for (var i = 0; i < panels.length; i++) {
          var a = i * STEP + angle;
          items.push({ i: i, a: a, z: Math.cos(a) * RING_R, facing: Math.cos(a) });
        }
        items.sort(function (p, q) { return p.z - q.z; });                // far → near

        // front-most index → caption
        var fi = ((Math.round(-angle / STEP) % panels.length) + panels.length) % panels.length;
        if (fi !== frontIndex) {
          frontIndex = fi;
          if (nameEl) nameEl.textContent = PLACES[fi].name;
          if (tagEl) tagEl.textContent = PLACES[fi].tag;
        }

        gl.enable(gl.BLEND);
        // ground glow
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(glow.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        var gm = mul(vp, mul(T(0, ringY - 1.35, 0), mul(RX(-Math.PI / 2), S(RING_R * 3.4, RING_R * 3.4, 1))));
        gl.uniformMatrix4fv(glow.u.uMVP, false, gm);
        gl.uniform1f(glow.u.uA, 0.55 * (1 - sp * 0.6));
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        // panels
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(panel.p);
        gl.uniform1i(panel.u.uTex, 0);
        gl.uniform1f(panel.u.uRatio, PW / PH);
        for (var k = 0; k < items.length; k++) {
          var it = items[k], front = Math.max(it.facing, 0), g = Math.pow(front, 10);
          var bob = reduceMotion ? 0 : Math.sin(time * 0.9 + it.i * 1.7) * 0.07;
          var sc = 1 + 0.07 * g;
          var m = mul(T(0, ringY + bob, 0), mul(RY(it.a), mul(T(0, 0, RING_R), S(PW * sc, PH * sc, 1))));
          gl.uniformMatrix4fv(panel.u.uMVP, false, mul(vp, m));
          gl.uniform1f(panel.u.uBright, 0.42 + 0.58 * smooth(-0.1, 0.95, it.facing));
          gl.uniform1f(panel.u.uGlow, g);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, panels[it.i].tex);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }

      /* fireflies */
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(pts.p);
      gl.uniformMatrix4fv(pts.u.uVP, false, vp);
      gl.uniform1f(pts.u.uTime, time);
      gl.uniform1f(pts.u.uPx, dpr * (H / dpr / 900 > 1 ? 1 : 0.9));
      gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      gl.drawArrays(gl.POINTS, 0, N_PTS);
      gl.disableVertexAttribArray(1);

      if (++frames === 2) document.body.setAttribute("data-gl", isGL2 ? "webgl2" : "webgl1");
    }

    resize();
    raf = requestAnimationFrame(frame);
  }
})();
