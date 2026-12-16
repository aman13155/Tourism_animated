/* =========================================================================
   Karnataka Tourism — three.js scene

   A scroll-driven camera journey through four procedural Karnataka scenes:
     1. Hampi          – stone gopuram, stone chariot, boulder fields (dawn)
     2. Mysore Palace  – domed palace, glowing windows & bulbs (dusk)
     3. Jog Falls      – cliffs, animated waterfalls, spray, forest (mist)
     4. Gokarna        – waves, palms, setting sun (sunset)
   The camera flies along a Catmull-Rom path as you scroll (smoothed), and
   leans with the mouse. Your photos float in the scene as framed pictures.

   Loaded by boot3d.js, which passes in the THREE module. Only the core
   three.js API is used (no add-ons). Inner pages get a calm Mysore-Palace
   "ambient" version of the same scene.
   ========================================================================= */
(function () {
  "use strict";

  window.KT_startScene = function (THREE) {
    var canvas = document.getElementById("bg3d");
    var journey = document.getElementById("journey");
    var FULL = !!journey;
    var TEX = window.KT_TEXTURES || {};
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var small = window.innerWidth < 700;

    var YELLOW = 0xffc20e, RED = 0xd6001c;           // Karnataka flag colours

    /* ------------------------------ renderer ------------------------------ */
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !small, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xf6e2b0, 40, 260);
    var camera = new THREE.PerspectiveCamera(55, 1, 0.1, 700);

    function onResize() {
      var w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w / h < 0.8 ? 70 : 55;           // wider lens on portrait screens
      camera.updateProjectionMatrix();
    }
    window.addEventListener("resize", onResize);
    onResize();

    /* ------------------------------- helpers ------------------------------- */
    function rng(seed) {                              // deterministic random numbers
      var a = seed >>> 0;
      return function () {
        a = (a + 0x6d2b79f5) >>> 0;
        var t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    var rand = rng(2026);
    function mat(color, extra) {
      var o = { color: color, roughness: 0.85, metalness: 0.05, flatShading: true };
      if (extra) for (var k in extra) o[k] = extra[k];
      return new THREE.MeshStandardMaterial(o);
    }
    function mesh(geo, material, x, y, z) {
      var m = new THREE.Mesh(geo, material);
      m.position.set(x || 0, y || 0, z || 0);
      return m;
    }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
    function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

    /* ------------------------------ sky + light ------------------------------ */
    var skyGeo = new THREE.SphereGeometry(500, 24, 16);
    var skyCount = skyGeo.attributes.position.count;
    skyGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(skyCount * 3), 3));
    var sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    scene.add(sky);

    var hemi = new THREE.HemisphereLight(0xffffff, 0x554433, 1.0);
    var sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-30, 40, 30);
    scene.add(hemi, sun);

    // one palette per station: sky top, sky bottom/horizon, fog, sun, ground
    var PAL = [
      { top: 0x3f95e3, bot: 0xfff1c9, fog: 0xf6e2b0, sun: 0xfff0c0, gnd: 0xc9a468, hi: 1.1 },   // Hampi – dawn
      { top: 0x4aa3e8, bot: 0xffe6c4, fog: 0xf3d9b8, sun: 0xfff0c0, gnd: 0x4f8a3f, hi: 1.05 },  // Mysore – dusk
      { top: 0x5fa6b8, bot: 0xe4f4ec, fog: 0xcfe8de, sun: 0xffffff, gnd: 0x3f7a45, hi: 1.05 },   // Jog – mist
      { top: 0x2f9bd8, bot: 0xfff0cf, fog: 0xc4e4ee, sun: 0xfff0c0, gnd: 0xe9d3a1, hi: 1.05 }   // Gokarna – sunset
    ];
    var cA = new THREE.Color(), cB = new THREE.Color(), cTop = new THREE.Color(), cBot = new THREE.Color();
    var ground = mesh(new THREE.PlaneGeometry(1200, 1200), mat(0xb98a55, { flatShading: false }), 0, -0.06, -100);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    function applyPalette(f) {            // f = 0..(PAL.length-1), fractional blends neighbours
      var i = clamp(Math.floor(f), 0, PAL.length - 1), j = Math.min(i + 1, PAL.length - 1), k = smooth(f - i);
      function mix(key, out) { cA.set(PAL[i][key]); cB.set(PAL[j][key]); return out.copy(cA).lerp(cB, k); }
      mix("top", cTop); mix("bot", cBot);
      var pos = skyGeo.attributes.position, col = skyGeo.attributes.color, c = new THREE.Color();
      for (var v = 0; v < skyCount; v++) {
        var h = clamp(pos.getY(v) / 500 * 1.7 + 0.12, 0, 1);
        c.copy(cBot).lerp(cTop, Math.pow(h, 0.75));
        col.setXYZ(v, c.r, c.g, c.b);
      }
      col.needsUpdate = true;
      scene.fog.color.copy(mix("fog", new THREE.Color()));
      sun.color.copy(mix("sun", new THREE.Color()));
      hemi.color.copy(cTop).lerp(new THREE.Color(0xffffff), 0.5);
      ground.material.color.copy(mix("gnd", new THREE.Color()));
      hemi.intensity = lerp(PAL[i].hi, PAL[j].hi, k);
    }

    /* ------------------------------ flag helper ------------------------------ */
    var flags = [];
    function makeFlag() { return new THREE.Group(); }   // flags removed on request; keeps the spires as plain finials

    /* ----------------------------- station: Hampi ----------------------------- */
    function buildHampi() {
      var g = new THREE.Group();
      var stone = mat(0xc9855a), stone2 = mat(0xb5724a), dark = mat(0x2a1a14), gold = mat(0xffc20e, { metalness: 0.6, roughness: 0.35 });
      var tiers = [[14, 3, 10], [12, 2.6, 8.6], [10, 2.4, 7.4], [8.2, 2.2, 6.2], [6.4, 2, 5], [4.8, 1.8, 4], [3.2, 1.6, 3]];
      var y = 0;
      tiers.forEach(function (t, i) {
        g.add(mesh(new THREE.BoxGeometry(t[0], t[1], t[2]), i % 2 ? stone2 : stone, 0, y + t[1] / 2, 0));
        y += t[1];
        g.add(mesh(new THREE.BoxGeometry(t[0] + 0.8, 0.3, t[2] + 0.8), dark, 0, y + 0.15, 0));
        y += 0.3;
        // little pilaster blocks across each tier
        for (var k = -2; k <= 2; k++) g.add(mesh(new THREE.BoxGeometry(0.5, t[1] * 0.8, 0.4), dark, k * t[0] / 6, y - 0.3 - t[1] / 2, t[2] / 2 + 0.05));
      });
      g.add(mesh(new THREE.BoxGeometry(3, 5, 0.5), dark, 0, 2.5, 5.1));              // doorway
      var roof = mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.6, 10), stone2, 0, y + 1.1, 0);
      roof.rotation.z = Math.PI / 2; g.add(roof);
      for (var k = -1; k <= 1; k++) g.add(mesh(new THREE.SphereGeometry(0.45, 8, 6), gold, k * 1.1, y + 2.5, 0));
      var flag = makeFlag(4.2, 2.6); flag.position.set(0.15, y + 7, 0);
      g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 6, 6), mat(0xdddddd), 0, y + 4, 0), flag);

      // stone chariot
      var ch = new THREE.Group(); ch.position.set(17, 0, 11); ch.rotation.y = -0.5;
      ch.add(mesh(new THREE.BoxGeometry(7, 1, 4.6), stone2, 0, 0.5, 0));
      ch.add(mesh(new THREE.BoxGeometry(5, 0.6, 3.4), stone, 0, 1.3, 0));
      ch.add(mesh(new THREE.BoxGeometry(3.6, 3, 2.6), stone, 0, 3.1, 0));
      var cone = mesh(new THREE.ConeGeometry(2.9, 2, 4), stone2, 0, 5.6, 0); cone.rotation.y = Math.PI / 4; ch.add(cone);
      [[-3.4, 2.4], [3.4, 2.4], [-3.4, -2.4], [3.4, -2.4]].forEach(function (p) {
        var w = mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.5, 14), dark, p[0], 1.2, p[1]);
        w.rotation.z = Math.PI / 2; ch.add(w);                                   // wheel axis along x
        var rim = mesh(new THREE.TorusGeometry(1.2, 0.15, 6, 18), stone, p[0], 1.2, p[1]);
        rim.rotation.y = Math.PI / 2; ch.add(rim);
      });
      g.add(ch);

      // boulder fields
      var rockMat = [mat(0x9a7a5a), mat(0x8a6c50), mat(0xa88863)];
      for (var i = 0; i < 46; i++) {
        var a = rand() * Math.PI * 2, r = 18 + rand() * 40, s = 1.5 + rand() * 4.5;
        if (Math.abs(Math.cos(a) * r) < 12 && Math.sin(a) * r > 0) continue;       // keep the approach clear
        var b = mesh(new THREE.IcosahedronGeometry(1, 0), rockMat[i % 3], Math.cos(a) * r, s * 0.45, Math.sin(a) * r - 4);
        b.scale.set(s * (0.8 + rand() * 0.6), s * (0.6 + rand() * 0.5), s * (0.8 + rand() * 0.6));
        b.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        g.add(b);
      }
      return g;
    }

    /* ---------------------------- station: Mysore ---------------------------- */
    var bulbs = null;
    function buildMysore() {
      var g = new THREE.Group();
      var cream = mat(0xf0dfbf, { roughness: 0.7 }), cream2 = mat(0xe6cf9f), dome = mat(0xc2512f, { metalness: 0.4, roughness: 0.45 });
      var gold = mat(0xffc20e, { metalness: 0.7, roughness: 0.3 }), dark = mat(0x3a2a22);
      var lit = new THREE.MeshBasicMaterial({ color: 0xffd98a });

      g.add(mesh(new THREE.BoxGeometry(50, 1.2, 18), cream2, 0, 0.6, 0));
      g.add(mesh(new THREE.BoxGeometry(36, 9, 9), cream, 0, 5.7, 0));
      g.add(mesh(new THREE.BoxGeometry(24, 4.5, 7), cream2, 0, 12.5, 0));
      g.add(mesh(new THREE.BoxGeometry(37.5, 0.8, 10), gold, 0, 10.5, 0));
      // arched windows (two rows) — glowing
      for (var r = 0; r < 2; r++) for (var k = -8; k <= 8; k++) {
        if (Math.abs(k) < 2 && r === 0) continue;
        var win = mesh(new THREE.BoxGeometry(1.3, 2.6, 0.3), lit, k * 2, 3.7 + r * 4, 4.6);
        g.add(win);
        var arch = mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.3, 10), lit, k * 2, 5 + r * 4, 4.6);
        arch.rotation.x = Math.PI / 2; g.add(arch);
      }
      // grand central arch
      g.add(mesh(new THREE.BoxGeometry(5, 5.5, 0.4), dark, 0, 3.6, 4.7));
      // central tower + big dome
      g.add(mesh(new THREE.CylinderGeometry(3.4, 3.8, 8, 8), cream, 0, 19, 0));
      g.add(mesh(new THREE.SphereGeometry(4.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), dome, 0, 23, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.5, 6), gold, 0, 28.6, 0));
      g.add(mesh(new THREE.SphereGeometry(0.5, 8, 6), gold, 0, 30.4, 0));
      // corner pavilions with domes
      [[-20, 6], [20, 6], [-20, -6], [20, -6]].forEach(function (p) {
        g.add(mesh(new THREE.CylinderGeometry(2.2, 2.4, 14, 8), cream, p[0], 8, p[1] * 0.6));
        g.add(mesh(new THREE.SphereGeometry(2.8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dome, p[0], 15, p[1] * 0.6));
        g.add(mesh(new THREE.SphereGeometry(0.35, 6, 5), gold, p[0], 18, p[1] * 0.6));
      });
      // Karnataka flag on the great dome
      var flag = makeFlag(5, 3.2); flag.position.set(0.1, 31.2, 0); g.add(flag);
      g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 4, 6), mat(0xdddddd), 0, 30, 0));
      // lawn + path
      g.add(mesh(new THREE.BoxGeometry(80, 0.2, 34), mat(0x2f6b34, { flatShading: false }), 0, 0.05, 20));
      g.add(mesh(new THREE.BoxGeometry(6, 0.25, 34), mat(0xd9c49a), 0, 0.1, 20));

      // festival bulbs: tiny glowing points tracing the roof lines & dome
      var pts = [], i;
      function line(x0, y0, z0, x1, y1, z1, n) { for (var q = 0; q <= n; q++) pts.push(lerp(x0, x1, q / n), lerp(y0, y1, q / n), lerp(z0, z1, q / n)); }
      line(-18.5, 10.9, 4.9, 18.5, 10.9, 4.9, 60);
      line(-18.5, 1.3, 9.1, 18.5, 1.3, 9.1, 50);
      line(-12.2, 15, 3.6, 12.2, 15, 3.6, 40);
      line(-25, 1.3, 9.1, -25, 1.3, -9, 14); line(25, 1.3, 9.1, 25, 1.3, -9, 14);
      for (i = 0; i < 40; i++) { var an = i / 40 * Math.PI * 2; pts.push(Math.cos(an) * 4.4, 23, Math.sin(an) * 4.4); }
      for (i = 0; i < 30; i++) { var th = i / 30 * Math.PI; pts.push(Math.cos(th) * 4.4, 23 + Math.sin(th) * 4.4, 0); }
      var bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      bulbs = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xffe3a0, size: 0.9, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.add(bulbs);
      return g;
    }

    /* ----------------------------- station: Jog Falls ----------------------------- */
    var streamTex = null, spray = null, sprayData = null;
    function buildJog() {
      var g = new THREE.Group();
      var rock = mat(0x3b4a3a), rock2 = mat(0x2f3b30);
      // gorge walls
      g.add(mesh(new THREE.BoxGeometry(30, 44, 22), rock, -26, 22, -14));
      g.add(mesh(new THREE.BoxGeometry(30, 44, 22), rock2, 26, 22, -14));
      g.add(mesh(new THREE.BoxGeometry(60, 48, 8), rock, 0, 24, -28));
      g.add(mesh(new THREE.BoxGeometry(34, 6, 10), rock2, 0, 40, -22));
      // animated stream texture
      var c = document.createElement("canvas"); c.width = 64; c.height = 256;
      var x = c.getContext("2d");
      x.fillStyle = "rgba(255,255,255,0.55)"; x.fillRect(0, 0, 64, 256);
      for (var i = 0; i < 70; i++) {
        x.fillStyle = "rgba(255,255,255," + (0.35 + rand() * 0.65) + ")";
        x.fillRect(rand() * 64, rand() * 256, 1 + rand() * 3, 20 + rand() * 90);
      }
      streamTex = new THREE.CanvasTexture(c);
      streamTex.wrapS = streamTex.wrapT = THREE.RepeatWrapping; streamTex.repeat.set(1, 2);
      streamTex.colorSpace = THREE.SRGBColorSpace;
      var wm = new THREE.MeshBasicMaterial({ map: streamTex, transparent: true, opacity: 0.9, depthWrite: false });
      [-10.5, -3.5, 3.5, 10.5].forEach(function (px, n) {
        var p = mesh(new THREE.PlaneGeometry(4.2 - (n % 2) * 0.8, 36), wm, px, 21, -23.8);
        g.add(p);
      });
      // river pool + foam
      var pool = mesh(new THREE.CircleGeometry(26, 28), mat(0x2f8f9d, { flatShading: false, roughness: 0.2, metalness: 0.2 }), 0, 0.08, -8);
      pool.rotation.x = -Math.PI / 2; g.add(pool);
      // spray particles
      var N = small ? 160 : 420; sprayData = [];
      var arr = new Float32Array(N * 3);
      for (i = 0; i < N; i++) {
        sprayData.push({ x: (rand() - 0.5) * 28, y: rand() * 38, z: -23 + rand() * 4, v: 6 + rand() * 9, s: (rand() - 0.5) * 1.2 });
        arr[i * 3] = sprayData[i].x; arr[i * 3 + 1] = sprayData[i].y; arr[i * 3 + 2] = sprayData[i].z;
      }
      var sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(arr, 3));
      spray = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.7, transparent: true, opacity: 0.6, depthWrite: false }));
      g.add(spray);
      // forest of cones (instanced)
      var T = small ? 70 : 170, trees = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 5.5, 6), mat(0x1f5a2c), T);
      var d = new THREE.Object3D();
      for (i = 0; i < T; i++) {
        var side = rand() < 0.5 ? -1 : 1, s = 0.7 + rand() * 1.3;
        d.position.set(side * (14 + rand() * 40), 2.7 * s, 24 - rand() * 55);
        d.scale.set(s, s, s); d.updateMatrix(); trees.setMatrixAt(i, d.matrix);
      }
      g.add(trees);
      return g;
    }

    /* ----------------------------- station: Gokarna ----------------------------- */
    var sea = null, seaBase = null;
    function buildGokarna() {
      var g = new THREE.Group();
      var seaGeo = new THREE.PlaneGeometry(300, 160, small ? 36 : 64, small ? 24 : 40);
      seaGeo.rotateX(-Math.PI / 2);
      sea = mesh(seaGeo, mat(0x1b86b5, { roughness: 0.3, metalness: 0.15 }), 0, 0, -95);
      seaBase = Float32Array.from(seaGeo.attributes.position.array);
      g.add(sea);
      var sand = mesh(new THREE.BoxGeometry(300, 0.6, 70), mat(0xe9d3a1, { flatShading: false }), 0, -0.2, 5);
      g.add(sand);
      // sun + glow
      g.add(mesh(new THREE.SphereGeometry(7, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffc27a, fog: false }), 0, 13, -150));
      g.add(mesh(new THREE.SphereGeometry(15, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff8a4a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, fog: false, depthWrite: false }), 0, 13, -150));
      // palms
      var trunk = mat(0x7a5a3a), leaf = mat(0x2f8a3a);
      for (var i = 0; i < 12; i++) {
        var px = (i < 6 ? -1 : 1) * (14 + (i % 6) * 7 + rand() * 4), pz = -2 + rand() * 18, lean = (rand() - 0.5) * 0.35;
        var palm = new THREE.Group(); palm.position.set(px, 0, pz); palm.rotation.z = lean;
        palm.add(mesh(new THREE.CylinderGeometry(0.28, 0.45, 9, 6), trunk, 0, 4.5, 0));
        for (var k = 0; k < 8; k++) {                       // fronds radiate from the crown
          var geo = new THREE.ConeGeometry(0.55, 5, 4); geo.translate(0, 2.5, 0);
          var lf = new THREE.Mesh(geo, leaf); lf.rotation.z = 1.15; lf.scale.set(1, 1, 0.25);
          var holder = new THREE.Group(); holder.position.y = 9; holder.rotation.y = k / 8 * Math.PI * 2;
          holder.add(lf); palm.add(holder);
        }
        g.add(palm);
      }
      // beach rocks
      for (i = 0; i < 10; i++) {
        var s = 1 + rand() * 2.4, r = mesh(new THREE.IcosahedronGeometry(1, 0), mat(0x5b5a55), (rand() - 0.5) * 70, s * 0.4, -14 - rand() * 8);
        r.scale.set(s, s * 0.7, s); r.rotation.y = rand() * 3; g.add(r);
      }
      return g;
    }

    /* ----------------------------- assemble the world ----------------------------- */
    var SPACING = 90, stations = [];
    function place(group, i) { group.position.set(0, 0, -SPACING * i); scene.add(group); stations.push(group); }
    if (FULL) {
      place(buildHampi(), 0); place(buildMysore(), 1); place(buildJog(), 2); place(buildGokarna(), 3);
    } else {
      var m = buildMysore(); m.position.set(0, 0, 0); scene.add(m);
    }

    /* floating framed photos (the "cool shots") */
    var frames = [];
    if (FULL) {
      var FR = [["hampi", -17, 11, 16, 0.4], ["mysore", 29, 13, 18, -0.45], ["jog", -22, 13, 14, 0.4], ["gokarna", 17, 9, 16, -0.4]];
      var loader = new THREE.TextureLoader();
      FR.forEach(function (f, i) {
        if (!TEX[f[0]]) return;
        var tex = loader.load(TEX[f[0]]); tex.colorSpace = THREE.SRGBColorSpace;
        var fg = new THREE.Group();
        fg.add(mesh(new THREE.PlaneGeometry(7.6, 4.9), new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false }), 0, 0, 0));
        fg.add(mesh(new THREE.PlaneGeometry(7.6, 0.45), new THREE.MeshBasicMaterial({ color: RED, toneMapped: false }), 0, -2.225, 0.01));
        fg.add(mesh(new THREE.PlaneGeometry(7.0, 4.375), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0.2, 0.03));
        fg.position.set(f[1], f[2], f[3] - SPACING * i); fg.rotation.y = f[4];
        fg.userData = { y: f[2], ph: i * 1.7 };
        scene.add(fg); frames.push(fg);
      });
    }

    /* ----------------------------- camera path ----------------------------- */
    var posPts = [], tgtPts = [];
    if (FULL) {
      for (var s = 0; s < 4; s++) {
        var z0 = -SPACING * s;
        posPts.push(new THREE.Vector3(s % 2 ? -9 : 9, 7.5, z0 + 34), new THREE.Vector3(s % 2 ? 9 : -9, 5.5, z0 + 12));
        tgtPts.push(new THREE.Vector3(0, s === 1 ? 12 : 8, z0 - 2), new THREE.Vector3(0, s === 1 ? 12 : 8, z0 - 2));
      }
      tgtPts[7].set(0, 12, -SPACING * 3 - 40);                 // finish looking out over the sea
    }
    var posCurve = FULL ? new THREE.CatmullRomCurve3(posPts, false, "catmullrom", 0.5) : null;
    var tgtCurve = FULL ? new THREE.CatmullRomCurve3(tgtPts, false, "catmullrom", 0.5) : null;
    var STATION_T = [1 / 7, 3 / 7, 5 / 7, 1];                  // path position of each close pass

    /* ----------------------------- input ----------------------------- */
    var mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      mouse.x = e.clientX / window.innerWidth * 2 - 1;
      mouse.y = e.clientY / window.innerHeight * 2 - 1;
    }, { passive: true });
    window.addEventListener("deviceorientation", function (e) {   // phone tilt = parallax
      if (e.gamma == null) return;
      mouse.x = clamp(e.gamma / 30, -1, 1); mouse.y = clamp((e.beta - 45) / 30, -1, 1);
    });

    var hero = document.querySelector("[data-ring]");
    var stationEls = document.querySelectorAll(".station");
    var railFill = document.querySelector(".rail-fill");
    var railBtns = document.querySelectorAll(".rail button");
    var heroContent = document.querySelector(".hero-content");

    function totalScroll() { return Math.max(1, (hero ? hero.offsetHeight : 0) + (journey ? journey.offsetHeight : 0) - window.innerHeight); }
    railBtns.forEach(function (b, i) {
      b.addEventListener("click", function () { window.scrollTo({ top: STATION_T[i] * totalScroll(), behavior: reduce ? "auto" : "smooth" }); });
    });

    /* ---- life in the sky: a flock of birds + drifting clouds ---- */
    var birds = [], clouds = [];
    (function () {
      var wingGeo = new THREE.BufferGeometry();
      wingGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1.4, 0, 0.5, 0, 0, -0.5]), 3));
      var birdMat = new THREE.MeshBasicMaterial({ color: 0x3a2418, side: THREE.DoubleSide, fog: true });
      var nBirds = small ? 8 : 16;
      for (var b = 0; b < nBirds; b++) {
        var g = new THREE.Group(), L = new THREE.Mesh(wingGeo, birdMat), R = new THREE.Mesh(wingGeo, birdMat);
        R.scale.x = -1; g.add(L); g.add(R);
        g.userData = { L: L, R: R, a: rand() * 6.28, r: 30 + rand() * 40, h: 22 + rand() * 18, sp: 0.12 + rand() * 0.1, ph: rand() * 6, z: -rand() * (FULL ? SPACING * 3 : 20) };
        g.scale.setScalar(1.4 + rand() * 0.8);
        scene.add(g); birds.push(g);
      }
      var cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, fog: true, depthWrite: false });
      var nCl = small ? 6 : 12;
      for (var c = 0; c < nCl; c++) {
        var cg = new THREE.Group();
        for (var k = 0; k < 4; k++) { var pf = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + rand() * 4, 1), cloudMat); pf.position.set(k * 5 - 8, rand() * 2, rand() * 3); pf.scale.y = 0.55; cg.add(pf); }
        cg.position.set((rand() - 0.5) * 220, 42 + rand() * 22, -rand() * (FULL ? SPACING * 3.4 : 60) - 10);
        cg.userData = { v: 0.8 + rand() * 1.4 };
        scene.add(cg); clouds.push(cg);
      }
    })();
    var lastY = window.scrollY || 0, vel = 0;

    /* ----------------------------- animate ----------------------------- */
    var clock = new THREE.Clock(), time = 0, tSmooth = 0, raf = 0, frames_ = 0;
    var tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3(), look = new THREE.Vector3();

    function update(dt) {
      if (!reduce) time += dt;
      mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3);
      mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3);
      var mx = reduce ? 0 : mouse.sx, my = reduce ? 0 : mouse.sy;
      var p = 0;
      var yNow = window.scrollY || 0;                          // scroll speed drives lean + FOV "warp" punch
      vel += ((yNow - lastY) / Math.max(dt, 0.001) / 1800 - vel) * Math.min(1, dt * 6); lastY = yNow;
      var punch = reduce ? 0 : clamp(vel, -1, 1);

      if (FULL) {
        p = clamp((window.scrollY || 0) / totalScroll(), 0, 1);
        tSmooth += (p - tSmooth) * (reduce ? 1 : 1 - Math.exp(-dt * 3.5));
        posCurve.getPoint(tSmooth, tmpP); tgtCurve.getPoint(tSmooth, tmpT);
        camera.position.set(tmpP.x + mx * 2.6, tmpP.y - my * 1.4 + Math.sin(time * 0.6) * 0.15, tmpP.z);
        look.set(tmpT.x + mx * 3, tmpT.y + my * -1.2, tmpT.z);
        camera.lookAt(look);
        camera.rotation.z += mx * -0.015 + punch * 0.025;

        // which palette? (stations are 1/7..1 along the path)
        var f = 0;
        for (var i = 0; i < 3; i++) if (tSmooth > STATION_T[i]) f = i + clamp((tSmooth - STATION_T[i]) / (STATION_T[i + 1] - STATION_T[i]), 0, 1);
        applyPalette(f);

        // HTML overlay: captions + rail + hero fade
        stationEls.forEach(function (el, k) {
          var d = Math.abs(p - STATION_T[k]), on = d < (k === 3 ? 0.1 : 0.085);
          el.classList.toggle("on", on);
        });
        if (railFill) railFill.style.transform = "scaleY(" + p.toFixed(4) + ")";
        railBtns.forEach(function (b, k) { b.classList.toggle("on", Math.abs(p - STATION_T[k]) < 0.085); });
        if (heroContent) {
          var fade = clamp(1 - p * 9, 0, 1);
          heroContent.style.opacity = fade; heroContent.style.transform = "translateY(" + (-(1 - fade) * 40) + "px) scale(" + (1 - (1 - fade) * 0.08) + ")";
          heroContent.style.pointerEvents = fade < 0.2 ? "none" : "";
        }
      } else {
        var sc = clamp((window.scrollY || 0) / 1500, 0, 1);
        var a = time * 0.07 + mx * 0.35;
        camera.position.set(Math.sin(a) * 46, 11 + my * -2 + sc * 6, Math.cos(a) * 46 + 4);
        camera.lookAt(0, 12 + sc * 2, 0);
        if (frames_ === 0) applyPalette(1);
      }

      var fovT = 55 + Math.abs(punch) * 9;
      if (Math.abs(camera.fov - fovT) > 0.02) { camera.fov += (fovT - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
      sky.position.copy(camera.position);            // keep the sky dome centred on the viewer

      // --- ambient animation ---
      if (bulbs) bulbs.material.opacity = 0.65 + Math.sin(time * 3) * 0.2 + Math.sin(time * 7.3) * 0.1;
      if (streamTex) streamTex.offset.y -= dt * 0.9;
      if (spray) {
        var pa = spray.geometry.attributes.position;
        for (var n = 0; n < sprayData.length; n++) {
          var sd = sprayData[n]; sd.y -= sd.v * dt; sd.x += sd.s * dt;
          if (sd.y < 0.5) { sd.y = 36 + rand() * 4; sd.x = (rand() - 0.5) * 28; }
          pa.setXYZ(n, sd.x, sd.y, sd.z);
        }
        pa.needsUpdate = true;
      }
      if (sea) {
        var sp = sea.geometry.attributes.position;
        for (var q = 0; q < sp.count; q++) {
          var bx = seaBase[q * 3], bz = seaBase[q * 3 + 2];
          sp.setY(q, Math.sin(bx * 0.09 + time * 1.1) * 0.7 + Math.cos(bz * 0.13 + time * 1.4) * 0.6);
        }
        sp.needsUpdate = true;
      }
      flags.forEach(function (fm, idx) {
        var base = fm.userData.base, pos = fm.geometry.attributes.position;
        for (var v = 0; v < pos.count; v++) {
          var bx2 = base[v * 3];
          pos.setZ(v, Math.sin(bx2 * 1.6 - time * 4 + idx * 0.2) * 0.18 * (bx2 / 4 + 0.2));
        }
        pos.needsUpdate = true;
      });
      birds.forEach(function (g) {
        var u = g.userData, an = u.a + time * u.sp;
        g.position.set(Math.cos(an) * u.r, u.h + Math.sin(time * 0.7 + u.ph) * 1.5, u.z + Math.sin(an) * u.r * 0.6);
        g.rotation.y = -an;
        var flap = Math.sin(time * 6 + u.ph) * 0.7;
        u.L.rotation.z = flap; u.R.rotation.z = -flap;
      });
      clouds.forEach(function (cg) { cg.position.x += cg.userData.v * dt; if (cg.position.x > 120) cg.position.x = -120; });
      frames.forEach(function (fr) {
        fr.position.y = fr.userData.y + Math.sin(time * 0.8 + fr.userData.ph) * 0.35;
        fr.rotation.x = Math.sin(time * 0.5 + fr.userData.ph) * 0.03 + my * 0.05;
      });
    }

    function frame() {
      raf = requestAnimationFrame(frame);
      try {
        var dt = Math.min(0.05, clock.getDelta());
        update(dt);
        renderer.render(scene, camera);
        if (++frames_ === 3) document.body.setAttribute("data-three", "ready");
      } catch (err) {
        cancelAnimationFrame(raf);
        console.error("three.js scene stopped:", err);
        document.dispatchEvent(new Event("kt-3d-failed"));
      }
    }
    applyPalette(0);
    frame();
    return true;
  };
})();
