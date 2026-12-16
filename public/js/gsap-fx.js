/* GSAP layer: word-by-word heading reveals, scrubbed destination film strip, statement beats, magnetic buttons.
   GSAP + ScrollTrigger come from /vendor/gsap (npm package "gsap"), then jsDelivr. If neither loads, nothing here
   runs and cinema.js keeps working on its own CSS/JS animations. Skipped for prefers-reduced-motion. */
(function () {
  "use strict";
  var root = document.documentElement;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var VER = "3.12.5", base = "https://cdn.jsdelivr.net/npm/gsap@" + VER + "/dist/";

  function load(src) {
    return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  function ready() { return window.gsap && window.ScrollTrigger; }
  function getGsap() {
    if (ready()) return Promise.resolve();
    return load("/vendor/gsap/gsap.min.js").then(function () { return load("/vendor/gsap/ScrollTrigger.min.js"); })
      .catch(function () { return load(base + "gsap.min.js").then(function () { return load(base + "ScrollTrigger.min.js"); }); });
  }

  getGsap().then(function () { if (ready()) init(); else console.warn("GSAP unavailable; using built-in animations"); })
    .catch(function (e) { console.warn("GSAP unavailable; using built-in animations", e && e.message); });

  function init() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);
    root.classList.add("gsap");                                   // CSS now stops its own word/strip transitions

    /* ---- 1. Headings: words rise out of a mask, staggered. Replaces cinema.js KT_split's reveal timing. ---- */
    var origSplit = window.KT_split;
    function reveal(el) {
      var words = el.querySelectorAll(".wi");
      if (!words.length) return;
      if (el._ktST) { el._ktST.kill(); el._ktST = null; }
      gsap.killTweensOf(words);
      gsap.set(words, { yPercent: 120, rotate: 5, transformOrigin: "0 100%" });
      var play = function () { gsap.to(words, { yPercent: 0, rotate: 0, duration: 1.15, ease: "power4.out", stagger: { each: 0.07, from: "start" } }); el.classList.add("in"); };
      if (el.matches(".hero h1")) {
        if (root.classList.contains("cine-go")) play();
        else new MutationObserver(function (m, o) { if (root.classList.contains("cine-go")) { o.disconnect(); play(); } }).observe(root, { attributes: true, attributeFilter: ["class"] });
      } else {
        el._ktST = ST.create({ trigger: el, start: "top 88%", once: true, onEnter: play });
      }
    }
    window.KT_split = function (el) { if (origSplit) origSplit(el); if (el && el.classList && el.classList.contains("split")) reveal(el); };
    document.querySelectorAll(".split").forEach(reveal);

    /* ---- 2. Statement beats light up while you scroll through the pinned block ---- */
    var st = document.querySelector(".statement");
    if (st) {
      var beats = st.querySelectorAll(".beat");
      ST.create({ trigger: st, start: "top top", end: "bottom bottom", onUpdate: function (s) {
        beats.forEach(function (b, i) { b.classList.toggle("on", s.progress >= i / beats.length - 0.02 + 0.06); });
      } });
    }

    /* ---- 3. Destinations: vertical scroll scrubs the card strip sideways (smoothed, resize-safe) ---- */
    var dest = document.getElementById("destinations");
    if (dest) {
      var mm = gsap.matchMedia();
      mm.add("(min-width: 900px) and (hover: hover) and (pointer: fine) and (min-height: 620px)", function () {
        var strip = dest.querySelector(".card-container"), inner = dest.querySelector(".section-inner");
        if (!strip || !inner) return;
        gsap.to(strip, { x: function () { return -Math.max(0, strip.scrollWidth - inner.clientWidth); }, ease: "none",
          scrollTrigger: { trigger: dest, start: "top top", end: "bottom bottom", scrub: 0.8, invalidateOnRefresh: true } });
        gsap.from(strip.querySelectorAll(".card"), { opacity: 0, y: 60, scale: 0.96, duration: 0.9, ease: "power3.out", stagger: 0.08,
          scrollTrigger: { trigger: dest, start: "top 70%", once: true } });
      });
    }

    /* ---- 4. Magnetic buttons: they lean toward the pointer ---- */
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      document.querySelectorAll(".btn, .ring-btn").forEach(function (b) {
        var qx = gsap.quickTo(b, "x", { duration: 0.5, ease: "power3.out" }), qy = gsap.quickTo(b, "y", { duration: 0.5, ease: "power3.out" });
        b.addEventListener("pointermove", function (e) { var r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * 0.25); qy((e.clientY - r.top - r.height / 2) * 0.35); });
        b.addEventListener("pointerleave", function () { qx(0); qy(0); });
      });
    }

    /* ---- 5. Hero content drifts up and fades as you scroll away (scrubbed) ---- */
    var hc = document.querySelector(".hero-content");
    if (hc) gsap.to(hc, { yPercent: -12, opacity: 0.15, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });

    window.addEventListener("load", function () { ST.refresh(); });
    document.addEventListener("kt-lang", function () { setTimeout(function () { ST.refresh(); }, 60); });
  }
})();
