/* Multi-language support (English · ಕನ್ನಡ · हिन्दी).
   Works by matching the exact English text of each text node / placeholder / aria-label in js/i18n-data.js,
   so pages stay plain HTML. Also translates content added later (e.g. trek cards) and exposes KT.t().
   Elements with data-no-i18n (the admin area, the language menu) are left alone. */
(function () {
  "use strict";
  var LANGS = { en: "English", kn: "ಕನ್ನಡ", hi: "हिन्दी" };
  var DICT = window.KT_I18N || {};
  var ATTRS = ["placeholder", "aria-label", "title", "alt"];
  var lang = "en";
  var textNodes = [];                 // { node, orig }  (orig keeps the English, with its whitespace)
  var attrNodes = [];                 // { el, attr, orig }
  var htmlNodes = [];                 // { el, orig }  elements with data-i18n-html
  var origTitle = document.title;

  function norm(s) { return s.replace(/\s+/g, " ").trim(); }
  function tr(key) { var d = DICT[lang]; return (lang !== "en" && d && d[key]) || null; }

  /** Public helper for strings built in JS. Supports {0}, {1} placeholders. */
  function t(key) {
    var out = tr(key) || key;
    for (var i = 1; i < arguments.length; i++) out = out.split("{" + (i - 1) + "}").join(arguments[i]);
    return out;
  }

  function skipped(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      var n = e.nodeName;
      if (n === "SCRIPT" || n === "STYLE" || n === "NOSCRIPT" || n === "TEXTAREA") return true;
      if (e.hasAttribute && (e.hasAttribute("data-no-i18n") || e.hasAttribute("data-i18n-html") || e.hasAttribute("data-split"))) return true;
    }
    return false;
  }

  function setText(rec) {
    var key = norm(rec.orig), v = tr(key);
    if (v) {
      var lead = rec.orig.match(/^\s*/)[0], trail = rec.orig.match(/\s*$/)[0];
      rec.node.nodeValue = lead + v + trail;
    } else if (rec.node.nodeValue !== rec.orig) rec.node.nodeValue = rec.orig;
  }
  function setAttr(rec) {
    var v = tr(norm(rec.orig));
    rec.el.setAttribute(rec.attr, v || rec.orig);
  }
  function setHtml(rec) {
    if (rec.html) { var v = tr(rec.orig); rec.el.innerHTML = v || rec.orig; }   // dictionary is our own trusted content
    else rec.el.textContent = tr(norm(rec.orig)) || rec.orig;
    if (window.KT_split) window.KT_split(rec.el);   // headings are re-split into animated words after every language change
  }

  /** Headings (and data-i18n-html elements) are registered FIRST, so their English text is captured before the
      text-node walker can translate it. */
  function registerHtml(el) {
    if (el.__ktHtml) return;
    if (/^H[12]$/.test(el.nodeName) && !el.hasAttribute("data-split") && !el.hasAttribute("data-no-i18n") && el.closest("main") && !skipped(el.parentNode)) el.setAttribute("data-split", "");
    if (!el.hasAttribute("data-i18n-html") && !el.hasAttribute("data-split")) return;
    el.__ktHtml = true;
    var isHtml = el.hasAttribute("data-i18n-html");
    var r = { el: el, html: isHtml, orig: isHtml ? el.getAttribute("data-i18n-html") : el.textContent }; htmlNodes.push(r); setHtml(r);
  }

  /** Register everything under `root` (once), then translate it. */
  function scan(root) {
    if (root.nodeType === 3) { addText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1 && skipped(root) && !root.hasAttribute("data-i18n-html") && !root.hasAttribute("data-split")) return;
    var first = (root.nodeType === 1 ? [root] : []).concat(Array.prototype.slice.call(root.querySelectorAll("h1, h2, [data-i18n-html]")));
    first.forEach(registerHtml);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n; while ((n = walker.nextNode())) addText(n);
    var els = (root.nodeType === 1 ? [root] : []).concat(Array.prototype.slice.call(root.querySelectorAll("*")));
    els.forEach(function (el) {
      if (skipped(el)) return;
      ATTRS.forEach(function (a) {
        if (el.hasAttribute(a) && !el["__kt_" + a]) {
          el["__kt_" + a] = true;
          var r = { el: el, attr: a, orig: el.getAttribute(a) }; attrNodes.push(r); setAttr(r);
        }
      });
    });
  }
  function addText(n) {
    if (n.__kt || !n.nodeValue.trim() || skipped(n.parentNode)) return;
    n.__kt = true;
    var rec = { node: n, orig: n.nodeValue }; textNodes.push(rec); setText(rec);
  }

  function apply() {
    document.documentElement.lang = lang;
    document.documentElement.setAttribute("data-lang", lang);
    textNodes = textNodes.filter(function (r) { return r.node.isConnected; });
    attrNodes = attrNodes.filter(function (r) { return r.el.isConnected; });
    htmlNodes = htmlNodes.filter(function (r) { return r.el.isConnected; });
    textNodes.forEach(setText); attrNodes.forEach(setAttr); htmlNodes.forEach(setHtml);
    document.title = tr(norm(origTitle)) || origTitle;
    var sel = document.getElementById("langSelect"); if (sel) sel.value = lang;
    document.dispatchEvent(new CustomEvent("kt-lang", { detail: { lang: lang } }));
  }

  function setLang(l) {
    if (!LANGS[l]) l = "en";
    lang = l;
    try { localStorage.setItem("kt_lang", l); } catch (e) {}
    apply();
  }

  function init() {
    var sel = document.getElementById("langSelect");
    if (sel) {
      Object.keys(LANGS).forEach(function (k) { var o = document.createElement("option"); o.value = k; o.textContent = LANGS[k]; sel.appendChild(o); });
      sel.addEventListener("change", function () { setLang(sel.value); });
    }
    var q = new URLSearchParams(location.search).get("lang"), saved = null;
    try { saved = localStorage.getItem("kt_lang"); } catch (e) {}
    var guess = (navigator.language || "en").slice(0, 2).toLowerCase();
    var first = q || saved || (LANGS[guess] ? guess : "en");
    lang = LANGS[first] ? first : "en";
    scan(document.body);
    apply();
    if ("MutationObserver" in window) {
      new MutationObserver(function (muts) {
        muts.forEach(function (m) { m.addedNodes.forEach(function (n) { if (lang !== "en" || true) scan(n); }); });
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  window.KT = window.KT || {};
  window.KT.t = t; window.KT.setLang = setLang; window.KT.lang = function () { return lang; };
  window.KT_t = t;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
