/* Shared API helper. Same-origin when served by server.js, otherwise talks to localhost:5000
   (public forms only — the admin area needs same-origin because it uses a SameSite=Strict cookie). */
(function () {
  var local = location.protocol === "file:" || ["localhost", "127.0.0.1", ""].indexOf(location.hostname) !== -1;
  var base = typeof window.KT_API_URL === "string" ? window.KT_API_URL : (local && location.port !== "5000" ? "http://localhost:5000" : "");

  async function request(path, options) {
    var res = await fetch(base + path, options);
    var data = null;
    try { data = await res.json(); } catch (e) { /* non-JSON response */ }
    return { ok: res.ok, status: res.status, data: data };
  }

  var KT = window.KT = {
    csrf: "",
    sameOrigin: base === "",
    post: function (path, body) {
      var h = { "Content-Type": "application/json" };
      if (KT.csrf) h["x-csrf-token"] = KT.csrf;
      return request(path, { method: "POST", headers: h, body: JSON.stringify(body || {}), credentials: "same-origin" });
    },
    get: function (path) { return request(path, { credentials: "same-origin", cache: "no-store" }); },
    unreachable: "⚠️ Server not reachable. Start it with “npm start” and open http://localhost:5000"
  };
})();
