/* Admin dashboard: sign-in, forced password change, data tables, audit log.
   Every value is inserted with textContent, so user-supplied text can never inject HTML. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (v) { return v ? new Date(v).toLocaleString("en-IN") : "-"; };

  function show(el, text, ok) { el.textContent = text; el.className = "msg " + (ok ? "ok" : "err"); }

  function rows(tableId, data, cols, emptyText) {
    var body = $(tableId).querySelector("tbody");
    body.textContent = "";
    if (!data.length) {
      var tr0 = document.createElement("tr"), td0 = document.createElement("td");
      td0.colSpan = cols.length; td0.className = "empty"; td0.textContent = emptyText || "Nothing here yet.";
      tr0.appendChild(td0); body.appendChild(tr0); return;
    }
    data.forEach(function (row) {
      var tr = document.createElement("tr");
      cols.forEach(function (c) {
        var td = document.createElement("td");
        var v = row[c.key];
        td.textContent = c.format ? c.format(v) : (v == null ? "" : String(v));
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  var SECTIONS = [
    { path: "/admin/users", table: "usersTable", cols: [{ key: "name" }, { key: "email" }, { key: "createdAt", format: fmt }] },
    { path: "/admin/bookings", table: "bookingsTable", cols: [{ key: "name" }, { key: "email" }, { key: "place" }, { key: "date", format: fmt }] },
    { path: "/admin/support", table: "supportTable", cols: [{ key: "name" }, { key: "email" }, { key: "service" }, { key: "details" }, { key: "date", format: fmt }] },
    { path: "/admin/audit", table: "auditTable", cols: [{ key: "ts", format: fmt }, { key: "actor" }, { key: "action" }, { key: "ip" }, { key: "detail" }] }
  ];

  function panels(which) {                      // "login" | "dashboard"
    $("loginPanel").hidden = which !== "login";
    $("dashboard").hidden = which !== "dashboard";
  }

  async function loadAll() {
    for (var i = 0; i < SECTIONS.length; i++) {
      var s = SECTIONS[i];
      var r = await KT.get(s.path);
      if (r.status === 401) return signedOut();
      if (r.status === 403 && r.data && /password/i.test(r.data.message)) { $("pwCard").hidden = false; return; }
      if (!r.ok || !Array.isArray(r.data)) { rows(s.table, [], s.cols, (r.data && r.data.message) || "Could not load."); continue; }
      rows(s.table, r.data, s.cols);
    }
  }

  function signedOut(note) {
    KT.csrf = ""; panels("login");
    if (note) show($("loginMsg"), note, true);
  }

  function enter(info) {
    KT.csrf = info.csrf;
    $("who").textContent = info.username;
    $("storage").textContent = info.storage || "";
    panels("dashboard");
    $("pwCard").hidden = !info.mustChange;
    if (info.mustChange) { show($("pwMsg"), "Choose a new password to continue.", true); return; }
    loadAll();
  }

  async function init() {
    if (!KT.sameOrigin) {
      show($("loginMsg"), "The admin area only works when the site is opened from the server: http://localhost:5000/admin.html", false);
      $("adminLoginForm").querySelector("button").disabled = true; return;
    }
    try {
      var r = await KT.get("/admin/me");
      if (r.ok && r.data.authenticated) enter(r.data); else panels("login");
    } catch (e) { panels("login"); show($("loginMsg"), KT.unreachable, false); }
  }

  $("adminLoginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = e.target.querySelector("button"); btn.disabled = true;
    try {
      var r = await KT.post("/admin/login", { username: e.target.elements.username.value, password: e.target.elements.password.value });
      e.target.elements.password.value = "";
      if (!r.ok) return show($("loginMsg"), (r.data && r.data.message) || "Sign-in failed.", false);
      var me = await KT.get("/admin/me");
      show($("loginMsg"), "", true);
      enter(me.data);
    } catch (err) { show($("loginMsg"), KT.unreachable, false); }
    finally { btn.disabled = false; }
  });

  $("logoutBtn").addEventListener("click", async function () {
    await KT.post("/admin/logout", {});
    signedOut("Signed out.");
  });
  $("refresh").addEventListener("click", loadAll);
  $("togglePw").addEventListener("click", function () { $("pwCard").hidden = !$("pwCard").hidden; });

  $("pwForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var f = e.target.elements;
    if (f.next.value !== f.confirm.value) return show($("pwMsg"), "The new passwords don't match.", false);
    var r = await KT.post("/admin/change-password", { current: f.current.value, next: f.next.value });
    if (!r.ok) return show($("pwMsg"), (r.data && r.data.message) || "Failed.", false);
    e.target.reset(); show($("pwMsg"), "", true); $("pwCard").hidden = true;
    show($("verifyMsg"), r.data.message, true); loadAll();
  });

  $("verifyLog").addEventListener("click", async function () {
    var out = $("verifyMsg"), r = await KT.get("/admin/audit/verify");
    if (!r.ok) return show(out, (r.data && r.data.message) || "Could not verify.", false);
    show(out, r.data.ok ? "✔ Log intact — " + r.data.entries + " entries, hash chain valid." : "✖ Log was altered! Chain broken at entry " + r.data.brokenAt + ".", r.data.ok);
    loadAll();
  });

  init();
})();
