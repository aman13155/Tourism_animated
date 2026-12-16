/* Loads three.js (pinned version from jsDelivr) and starts js/scene3d.js.
   If three.js can't be loaded (offline, blocked CDN) or the scene throws, it falls back to the
   dependency-free WebGL scene in js/gl.js, so the site always has a 3D background. */
(function () {
  "use strict";
  var LOCAL_URL = "/vendor/three/three.module.js";
  var CDN_URL = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
  var base = (document.currentScript && document.currentScript.src || "").replace(/boot3d\.js.*$/, "");
  var done = false;

  function fallback(reason) {
    if (done) return; done = true;
    console.warn("three.js unavailable, using built-in WebGL scene:", reason);
    document.body.setAttribute("data-engine", "gl");
    var old = document.getElementById("bg3d");                 // fresh canvas: three may have claimed the old one
    if (old) { var c = old.cloneNode(false); old.parentNode.replaceChild(c, old); }
    var s = document.createElement("script"); s.src = base + "gl.js"; document.body.appendChild(s);
  }

  document.addEventListener("kt-3d-failed", function () { fallback("runtime error"); });

  var timeout = new Promise(function (_, reject) { setTimeout(function () { reject(new Error("timed out loading three.js")); }, 10000); });
  Promise.race([import(LOCAL_URL).catch(function () { return import(CDN_URL); }), timeout]).then(function (THREE) {
    if (done) return;
    if (typeof window.KT_startScene !== "function") throw new Error("scene3d.js missing");
    window.KT_startScene(THREE);
    done = true;
    document.body.setAttribute("data-engine", "three");
  }).catch(fallback);
})();
