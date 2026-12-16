/* Renders the trek list with search + district/type filters. Text is inserted via textContent only. */
(function () {
  "use strict";
  var DATA = window.KT_TREKS;
  var grid = document.getElementById("trekGrid");
  if (!DATA || !grid) return;

  var q = document.getElementById("trekSearch"), dsel = document.getElementById("trekDistrict");
  var count = document.getElementById("trekCount"), chips = document.querySelectorAll(".chip");
  var type = "all";
  var NS = "http://www.w3.org/2000/svg";

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function svg(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }

  /* Generated mountain illustration, unique per trek (used when there is no photo). */
  function art(name, kinds) {
    var h = hash(name), hue = [150, 160, 170, 140, 180][h % 5];   // all Western-Ghats greens/teals
    var s = svg("svg", { viewBox: "0 0 320 170", preserveAspectRatio: "xMidYMid slice", role: "img", "aria-label": name + " illustration" });
    var gid = "g" + h;
    var defs = svg("defs", {}), lg = svg("linearGradient", { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
    lg.appendChild(svg("stop", { offset: "0", "stop-color": "hsl(" + hue + ",45%,18%)" }));
    lg.appendChild(svg("stop", { offset: "1", "stop-color": "hsl(" + ((hue + 25) % 360) + ",35%,72%)" }));
    defs.appendChild(lg); s.appendChild(defs);
    s.appendChild(svg("rect", { width: 320, height: 170, fill: "url(#" + gid + ")" }));
    s.appendChild(svg("circle", { cx: 40 + (h % 240), cy: 42 + (h % 20), r: 15, fill: "rgba(255,240,200,.85)" }));
    for (var layer = 0; layer < 3; layer++) {
      var pts = "0,170", x = 0, hh = h >>> layer;
      while (x <= 340) { pts += " " + x + "," + (95 + layer * 18 - ((hh = Math.imul(hh, 1103515245) + 12345 >>> 0) % 55)); x += 38 + (hh % 20); }
      pts += " 320,170";
      s.appendChild(svg("polygon", { points: pts, fill: "hsla(" + (hue + 10) + ",35%," + (30 - layer * 9) + "%," + (0.75 + layer * 0.12) + ")" }));
    }
    if (kinds.indexOf("waterfall") !== -1) s.appendChild(svg("rect", { x: 150, y: 70, width: 7, height: 100, fill: "rgba(255,255,255,.7)", rx: 3 }));
    if (kinds.indexOf("fort") !== -1) s.appendChild(svg("path", { d: "M236 78h40v-14h-6v8h-6v-8h-6v8h-6v-8h-6v8h-4z", fill: "rgba(20,10,10,.8)" }));
    return s;
  }

  function card(t) {
    var c = el("article", "card trek");
    var media = el("div", "trek-media");
    var photo = t.img || t.photo;
    if (photo) {
      var im = document.createElement("img");
      im.alt = t.n + " — " + t.d + " district"; im.loading = "lazy";
      im.src = (t.img ? "images/treks/" : "images/") + photo;   // img = your own file in images/treks/
      im.addEventListener("error", function () { media.textContent = ""; media.appendChild(art(t.n, t.t)); });
      media.appendChild(im);
    } else media.appendChild(art(t.n, t.t));
    media.appendChild(el("span", "badge", t.d));
    c.appendChild(media);
    c.appendChild(el("h3", "", t.n));
    c.appendChild(el("p", "", t.s));
    var more = el("p", "wiki"); c.appendChild(more);
    c.__wiki = { trek: t, media: media, more: more };
    var tags = el("div", "tags"); t.t.forEach(function (k) { tags.appendChild(el("span", "tag", k)); });
    c.appendChild(tags);
    var a = el("a", "", "Check slots on the official portal ↗");   // translated by i18n.js
    a.href = DATA.portal; a.target = "_blank"; a.rel = "noopener noreferrer";
    c.appendChild(a);
    return c;
  }

  // district dropdown
  var districts = Array.from(new Set(DATA.treks.map(function (t) { return t.d; }))).sort();
  districts.forEach(function (d) { var o = el("option", "", d + " (" + DATA.treks.filter(function (t) { return t.d === d; }).length + ")"); o.value = d; dsel.appendChild(o); });

  function render() {
    var term = q.value.trim().toLowerCase(), d = dsel.value;
    var list = DATA.treks.filter(function (t) {
      return (!d || t.d === d) && (type === "all" || t.t.indexOf(type) !== -1) &&
        (!term || (t.n + " " + t.d + " " + t.s).toLowerCase().indexOf(term) !== -1);
    });
    grid.textContent = "";
    list.forEach(function (t, i) {
      var w = el("div", "reveal in"); w.appendChild(card(t)); grid.appendChild(w);
    });
    count.textContent = KT.t("{0} of {1} treks", list.length, DATA.treks.length);
    if (!list.length) grid.appendChild(el("p", "sub", "No treks match — try clearing the filters."));
    // new cards need tilt handlers
    if (window.KT_bindTilt) window.KT_bindTilt(grid);
    if (window.KT_watchCards) window.KT_watchCards();
  }

  /* ---- Photos + information from Wikipedia (loaded in the visitor's browser, cached for a week) ----
     Free-licensed images with attribution. Only accepted when the article actually mentions Karnataka. */
  var CACHE_KEY = "kt_wiki_v1", cache = {};
  try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"); } catch (e) {}
  function saveCache() { try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) {} }
  var API = "https://en.wikipedia.org/";
  function getJSON(u) { return fetch(u, { headers: { Accept: "application/json" } }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  function lookup(trek) {
    var name = trek.n.replace(/ [–-] .*$/, "").replace(/ via .*$/, "").replace(/ Trek$/, "").replace("Tadiayandmole", "Tadiandamol").replace("Devrayanadurga", "Devarayanadurga");
    var key = trek.w || null;
    var pick = key ? Promise.resolve(key) :
      getJSON(API + "w/api.php?action=query&list=search&srlimit=1&format=json&origin=*&srsearch=" + encodeURIComponent(name + " Karnataka"))
        .then(function (j) { return j.query.search[0] && j.query.search[0].title; });
    return pick.then(function (title) {
      if (!title) throw new Error("none");
      return getJSON(API + "api/rest_v1/page/summary/" + encodeURIComponent(title.replace(/ /g, "_")));
    }).then(function (j) {
      var text = (j.extract || "") + " " + (j.description || "");
      if (!/Karnataka|Kodagu|Coorg|Chikmagalur|Shivamogga|Tumakuru|Ramanagara|Kolar|Udupi|Dakshina Kannada|Kalaburagi|Chamarajanagar|Bengaluru/i.test(text)) throw new Error("not about Karnataka");
      var img = j.thumbnail && j.thumbnail.source;
      if (img) img = img.replace(/\/\d+px-/, "/960px-");                   // sharper than the default 320px thumbnail
      return { img: img, extract: (j.extract || "").slice(0, 320), url: j.content_urls && j.content_urls.desktop && j.content_urls.desktop.page, title: j.title };
    });
  }

  function enrich(card) {
    var w = card.__wiki; if (!w || w.done) return; w.done = true;
    var k = w.trek.n, hit = cache[k], fresh = hit && Date.now() - hit.t < 7 * 864e5;
    (fresh ? Promise.resolve(hit.v) : lookup(w.trek).then(function (v) { cache[k] = { t: Date.now(), v: v }; saveCache(); return v; }))
      .then(function (v) {
        if (!v) return;
        if (v.img && !w.trek.img && !w.trek.photo) {
          var im = document.createElement("img"); im.alt = w.trek.n + " — photo from Wikipedia"; im.referrerPolicy = "no-referrer";
          im.addEventListener("load", function () { var old = w.media.querySelector("svg"); if (old) old.remove(); w.media.insertBefore(im, w.media.firstChild); });
          im.src = v.img;
        }
        if (v.extract) {
          w.more.textContent = v.extract + (v.extract.length >= 320 ? "…" : "") + " ";
          if (v.url) { var a = el("a", "", "Photo & summary: Wikipedia"); a.href = v.url; a.target = "_blank"; a.rel = "noopener noreferrer"; w.more.appendChild(a); }
        }
      }).catch(function () { /* no article / offline: keep the illustration */ });
  }
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); enrich(e.target); } });
  }, { rootMargin: "200px" }) : null;
  window.KT_watchCards = function () { grid.querySelectorAll(".card.trek").forEach(function (c) { if (io) io.observe(c); else enrich(c); }); };

  document.addEventListener("kt-lang", function () { if (typeof render === "function") render(); });
  q.addEventListener("input", render); dsel.addEventListener("change", render);
  chips.forEach(function (ch) {
    ch.addEventListener("click", function () {
      type = ch.getAttribute("data-type");
      chips.forEach(function (o) { o.setAttribute("aria-pressed", String(o === ch)); });
      render();
    });
  });
  var qs = new URLSearchParams(location.search);               // links from the home-page themes: treks.html?type=fort
  if (qs.get("type")) {
    type = qs.get("type");
    chips.forEach(function (o) { o.setAttribute("aria-pressed", String(o.getAttribute("data-type") === type)); });
  }
  if (qs.get("q")) q.value = qs.get("q").slice(0, 60);
  render();
})();
