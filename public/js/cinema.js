/* Cinematic layer: title-card intro, staged hero, scroll parallax, heading wipes, ticker, mouse tilt.
   Pure CSS classes + the CSSOM (no inline style attributes, so the strict CSP stays intact).
   Everything is skipped for visitors who ask for reduced motion. */
(function () {
  "use strict";
  var root = document.documentElement;
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hero = document.querySelector(".hero[data-ring]");
  var splitIO = null;

  /* Kinetic type: headings become masked words that rise into place, staggered. Whole words only, so Kannada and
     Devanagari clusters are never cut apart. i18n.js calls this again after every language change. */
  window.KT_split = function (el) {
    if (calm || !el) return;
    var plain = el.textContent.replace(/\s+/g, " ").trim();
    var counter = { n: 0 };
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var parts = c.nodeValue.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span"), wi = document.createElement("span");
            w.className = "w"; wi.className = "wi"; w.setAttribute("aria-hidden", "true");
            wi.textContent = p; wi.style.setProperty("--i", counter.n++); w.appendChild(wi); frag.appendChild(w);
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1) walk(c);
      });
    })(el);
    el.setAttribute("aria-label", plain);
    el.classList.add("split"); el.classList.remove("in");
    if (el.matches(".hero h1")) { if (root.classList.contains("cine-go")) requestAnimationFrame(function () { el.classList.add("in"); }); }
    else if (splitIO) splitIO.observe(el); else requestAnimationFrame(function () { el.classList.add("in"); });
  };

  function go() { root.classList.remove("cine-wait"); root.classList.add("cine-go"); var hh = document.querySelector(".hero h1"); if (hh) hh.classList.add("in"); }

  /* ---------- 1. Title-card intro (home page, once per visit) ---------- */
  if (calm) { go(); }
  else if (root.classList.contains("cine-wait") && hero) {
    try { sessionStorage.setItem("kt_intro", "1"); } catch (e) {}
    var ov = document.createElement("div"); ov.className = "intro"; ov.setAttribute("aria-hidden", "true");
    var top = document.createElement("div"), bot = document.createElement("div"), card = document.createElement("div");
    top.className = "intro-panel top"; bot.className = "intro-panel bot"; card.className = "intro-card";
    ["ಕ", "ರ್ನಾ", "ಟ", "ಕ"].forEach(function (ch, i) {
      var s = document.createElement("span"); s.textContent = ch; s.style.setProperty("--i", i); card.appendChild(s);
    });
    var tag = document.createElement("p"); tag.textContent = "Karnataka Tourism"; card.appendChild(tag);
    ov.appendChild(top); ov.appendChild(bot); ov.appendChild(card);
    document.body.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add("play"); });
    setTimeout(function () { ov.classList.add("open"); go(); }, 1900);            // panels split, hero starts
    setTimeout(function () { ov.remove(); }, 3300);
  } else { go(); }

  if (calm) return;

  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var rafPending = false, tasks = [];
  function onScroll() { if (!rafPending) { rafPending = true; requestAnimationFrame(function () { rafPending = false; tasks.forEach(function (t) { t(); }); }); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { setupHScroll(); onScroll(); });

  /* ---------- scroll progress bar (bottom edge) ---------- */
  var bar = document.createElement("div"), fill = document.createElement("i");
  bar.className = "progress"; bar.setAttribute("aria-hidden", "true"); bar.appendChild(fill); document.body.appendChild(bar);
  tasks.push(function () {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    fill.style.setProperty("--p", max > 0 ? clamp((window.scrollY || 0) / max, 0, 1).toFixed(4) : 0);
  });

  /* ---------- kinetic statement: lines light up as you scroll ---------- */
  var st = document.querySelector(".statement");
  if (st) {
    st.classList.add("live");
    var beats = st.querySelectorAll(".beat");
    tasks.push(function () {
      if (root.classList.contains("gsap")) return;                   // gsap-fx.js drives this instead
      var r = st.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, st.offsetHeight - window.innerHeight), 0, 1);
      beats.forEach(function (b, i) { b.classList.toggle("on", p >= i / beats.length - 0.02 + 0.06); });
    });
  }

  /* ---------- Top Destinations: vertical scroll drives a sideways film strip ---------- */
  var dest = document.getElementById("destinations"), travel = 0, strip = null;
  function setupHScroll() {
    if (!dest) return;
    var ok = window.matchMedia("(min-width: 900px)").matches && fine && window.innerHeight >= 620;
    dest.classList.toggle("hscroll", ok);
    strip = dest.querySelector(".card-container");
    if (!ok) { dest.style.removeProperty("height"); strip.style.removeProperty("transform"); return; }
    dest.querySelectorAll(".reveal").forEach(function (e) { e.classList.add("in"); });
    var inner = dest.querySelector(".section-inner");
    travel = Math.max(0, strip.scrollWidth - inner.clientWidth);
    dest.style.setProperty("height", (window.innerHeight + travel) + "px");
  }
  if (dest) {
    setupHScroll();
    tasks.push(function () {
      if (!dest.classList.contains("hscroll") || root.classList.contains("gsap")) return;
      var r = dest.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, dest.offsetHeight - window.innerHeight), 0, 1);
      strip.style.setProperty("transform", "translate3d(" + (-p * travel).toFixed(1) + "px,0,0)");
    });
    window.addEventListener("load", function () { setupHScroll(); onScroll(); });
  }
  onScroll();

  /* ---------- cursor ring that grows over things you can click ---------- */
  if (fine) {
    var ring = document.createElement("div"); ring.className = "cursor"; ring.setAttribute("aria-hidden", "true"); document.body.appendChild(ring);
    var cx = -100, cy = -100, tx2 = -100, ty2 = -100, running = false;
    function loop() { cx += (tx2 - cx) * 0.2; cy += (ty2 - cy) * 0.2; ring.style.setProperty("transform", "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)"); if (Math.abs(tx2 - cx) + Math.abs(ty2 - cy) > 0.3) requestAnimationFrame(loop); else running = false; }
    window.addEventListener("pointermove", function (e) {
      tx2 = e.clientX; ty2 = e.clientY; ring.classList.add("show");
      ring.classList.toggle("hot", !!e.target.closest && !!e.target.closest("a, button, .card, .chip, select, summary, label"));
      if (!running) { running = true; requestAnimationFrame(loop); }
    }, { passive: true });
    document.addEventListener("pointerleave", function () { ring.classList.remove("show"); });
  }

  /* ---------- 2. Heading words rise in as they scroll into view ---------- */
  if ("IntersectionObserver" in window) {
    splitIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); splitIO.unobserve(e.target); } });
    }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" });
  }
  // i18n.js ran before this file, so headings it already registered are split now (later ones are split by i18n.js itself)
  document.querySelectorAll("[data-split]").forEach(function (h) { window.KT_split(h); });

  /* ---------- 3. Place-name ticker under the hero (home) ---------- */
  if (hero) {
    var names = ["Hampi", "Mysuru", "Jog Falls", "Gokarna", "Coorg", "Badami", "Belur", "Mullayanagiri", "Dandeli", "Kudremukh"];
    var band = document.createElement("div"); band.className = "ticker"; band.setAttribute("aria-hidden", "true");
    var track = document.createElement("div"); track.className = "ticker-track";
    for (var r = 0; r < 4; r++) names.forEach(function (n) { var s = document.createElement("span"); s.textContent = n; track.appendChild(s); });
    band.appendChild(track); hero.parentNode.insertBefore(band, hero.nextSibling);
    band.classList.add("live");                                      // JS drives it: it speeds up (and reverses) with your scrolling
    var tx0 = 0, lastSY = window.scrollY || 0, vis = true;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }).observe(band);
    (function tick() {
      var sy = window.scrollY || 0, dy = Math.max(-40, Math.min(40, sy - lastSY)); lastSY = sy;
      if (vis) {
        tx0 -= 0.7 + dy * 0.3;
        var one = track.scrollWidth / 4; if (one > 0) { tx0 = tx0 % one; }
        track.style.setProperty("transform", "translate3d(" + (tx0 > 0 ? tx0 - one : tx0).toFixed(1) + "px,0,0)");
      }
      requestAnimationFrame(tick);
    })();
  }

  /* ---------- 4. Hero parallax + mouse tilt ---------- */
  var card2 = document.querySelector(".hero-content");
  if (card2) {
    var ty = 0, rx = 0, ry = 0, tx = 0, tz = 0, ticking = false;
    function paint() {
      ticking = false;
      card2.style.setProperty("--py", ty.toFixed(1) + "px");
      card2.style.setProperty("--rx", rx.toFixed(2) + "deg");
      card2.style.setProperty("--ry", ry.toFixed(2) + "deg");
      card2.style.setProperty("--fade", tz.toFixed(3));
    }
    function queue() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
    window.addEventListener("scroll", function () {
      if (root.classList.contains("gsap")) return;
      var y = window.scrollY || 0, h = window.innerHeight;
      ty = Math.min(y, h) * -0.28; tz = Math.max(0, 1 - y / (h * 0.7)); queue();
    }, { passive: true });
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      window.addEventListener("pointermove", function (e) {
        var nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5;
        ry = nx * 7; rx = -ny * 5; queue();
      }, { passive: true });
    }
  }
})();
