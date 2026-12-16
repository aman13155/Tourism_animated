const express = require("express");
const cors = require("cors");
const path = require("path");
const crypto = require("crypto");
const store = require("./store");
const sec = require("./security");

const PORT = process.env.PORT || 5000;
const MAX_FAILS = 5, LOCK_MS = 15 * 60_000;

const app = express();
app.set("trust proxy", process.env.TRUST_PROXY ? 1 : false);   // set TRUST_PROXY=1 behind nginx/Heroku/etc.
app.disable("x-powered-by");
app.use(sec.securityHeaders);
app.use(express.json({ limit: "50kb" }));

/* ------------------------------ helpers ------------------------------ */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SERVICES = ["permit", "guide", "complaint", "emergency"];
const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const bad = (res, message, status = 400) => res.status(status).json({ message });
const db = () => store.get();

// Every POST must be JSON: a cross-site <form> can't send that without a CORS preflight.
app.use((req, res, next) => (req.method === "POST" && !req.is("application/json")) ? bad(res, "Content-Type must be application/json", 415) : next());

/* ---------------------- audit log (hash-chained) ---------------------- */
// Each entry stores the hash of the previous one, so editing or deleting a past entry is detectable.
const chainHash = (e) => crypto.createHash("sha256").update([e.prev, e.ts, e.actor, e.action, e.ip, e.detail].join("|")).digest("hex");
let auditQueue = Promise.resolve();
function audit(req, actor, action, detail) {
  auditQueue = auditQueue.then(async () => {
    const last = await db().lastAudit();
    const e = {
      ts: new Date().toISOString(), actor: actor || "anonymous", action,
      ip: (req && req.ip) || "", ua: ((req && req.get && req.get("user-agent")) || "").slice(0, 160),
      detail: String(detail || "").slice(0, 300), prev: last ? last.hash : "GENESIS"
    };
    e.hash = chainHash(e);
    await db().addAudit(e);
  }).catch((err) => console.error("audit failed:", err));
  return auditQueue;
}

/* ------------------------- public API (CORS allowed) ------------------------- */
const publicCors = cors({ origin: true, methods: ["POST"], allowedHeaders: ["Content-Type"] });   // no credentials
const authLimit = sec.rateLimit({ windowMs: 15 * 60_000, max: 20, message: "Too many attempts. Please wait 15 minutes." });
const formLimit = sec.rateLimit({ windowMs: 60 * 60_000, max: 40, message: "Too many submissions. Please try again later." });
app.options(["/register", "/login", "/booking", "/support"], publicCors);

app.post("/register", publicCors, authLimit, async (req, res) => {
  const name = str(req.body.name, 100);
  const email = str(req.body.email, 200).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!name) return bad(res, "Please enter your name.");
  if (!EMAIL_RE.test(email)) return bad(res, "Please enter a valid email address.");
  if (password.length < 6 || password.length > 200) return bad(res, "Password must be at least 6 characters.");
  try {
    await db().createUser({ name, email, password: await sec.hashPassword(password) });
  } catch (e) {
    if (e instanceof store.DuplicateError) return bad(res, "An account with this email already exists.", 409);
    throw e;
  }
  res.status(201).json({ message: "User registered successfully!" });
});

app.post("/login", publicCors, authLimit, async (req, res) => {
  const email = str(req.body.email, 200).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const user = email && password ? await db().findUser(email) : null;
  const ok = await sec.verifyPassword(password, user ? user.password : sec.DUMMY_HASH);   // same work either way
  if (!user || !ok) return bad(res, "Invalid email or password.", 401);
  res.json({ message: "Login successful", name: user.name, email: user.email });
});

app.post("/booking", publicCors, formLimit, async (req, res) => {
  const name = str(req.body.name, 100), email = str(req.body.email, 200).toLowerCase(), place = str(req.body.place, 100);
  const date = new Date(req.body.date);
  if (!name) return bad(res, "Please enter your name.");
  if (!EMAIL_RE.test(email)) return bad(res, "Please enter a valid email address.");
  if (!place) return bad(res, "Please choose a destination.");
  if (Number.isNaN(date.getTime())) return bad(res, "Please choose a valid travel date.");
  await db().createBooking({ name, email, place, date });
  res.status(201).json({ message: "Booking successful!" });
});

app.post("/support", publicCors, formLimit, async (req, res) => {
  const name = str(req.body.name, 100), email = str(req.body.email, 200).toLowerCase();
  const service = str(req.body.service, 50), details = str(req.body.details, 2000);
  if (!name) return bad(res, "Please enter your name.");
  if (!EMAIL_RE.test(email)) return bad(res, "Please enter a valid email address.");
  if (!SERVICES.includes(service)) return bad(res, "Please select a service.");
  if (!details) return bad(res, "Please add some details.");
  await db().createSupport({ name, email, service, details });
  res.status(201).json({ message: "✅ Support request submitted successfully!" });
});

/* --------------------------- health check --------------------------- */
app.get("/health", async (_req, res) => {
  try { await db().ping(); res.json({ status: "ok", storage: db().kind }); }
  catch (e) { res.status(503).json({ status: "down", storage: db().kind }); }
});

/* ------------------- admin API (same-origin only, no CORS) ------------------- */
const loginLimit = sec.rateLimit({ windowMs: 15 * 60_000, max: 10, message: "Too many sign-in attempts from this address. Try again in 15 minutes." });

app.post("/admin/login", loginLimit, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const username = str(req.body.username, 60).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password.slice(0, 200) : "";
  const generic = () => bad(res, "Invalid credentials, or the account is temporarily locked.", 401);

  const admin = username ? await db().findAdmin(username) : null;
  const locked = admin && admin.lockUntil > Date.now();
  const ok = await sec.verifyPassword(password, admin ? admin.passwordHash : sec.DUMMY_HASH);

  if (!admin || locked || !ok) {
    if (admin && !locked) {
      const fails = (admin.failedAttempts || 0) + 1;
      const patch = { failedAttempts: fails };
      if (fails >= MAX_FAILS) { patch.lockUntil = Date.now() + LOCK_MS; patch.failedAttempts = 0; }
      await db().updateAdmin(username, patch);
      await audit(req, username, fails >= MAX_FAILS ? "login_locked" : "login_failed", `attempt ${fails}`);
    } else {
      await audit(req, username || "unknown", locked ? "login_while_locked" : "login_unknown_user", "");
    }
    return generic();
  }
  await db().updateAdmin(username, { failedAttempts: 0, lockUntil: 0, lastLoginAt: new Date().toISOString() });
  const csrf = sec.createSession(req, res, username);
  await audit(req, username, "login_ok", "");
  res.json({ username, csrf, mustChange: !!admin.mustChange });
});

app.post("/admin/logout", sec.requireAdmin, async (req, res) => {
  await audit(req, req.session.username, "logout", "");
  sec.destroySession(req, res);
  res.json({ message: "Signed out." });
});

app.get("/admin/me", async (req, res) => {          // 200 either way, so the sign-in probe isn't logged as an error
  res.set("Cache-Control", "no-store");
  const s = sec.currentSession(req);
  if (!s) return res.json({ authenticated: false });
  const a = await db().findAdmin(s.username);
  res.json({ authenticated: true, username: s.username, csrf: s.csrf, mustChange: !!(a && a.mustChange), storage: db().kind });
});

app.post("/admin/change-password", sec.requireAdmin, async (req, res) => {
  const current = typeof req.body.current === "string" ? req.body.current : "";
  const next = typeof req.body.next === "string" ? req.body.next : "";
  const u = req.session.username;
  const admin = await db().findAdmin(u);
  if (!admin || !(await sec.verifyPassword(current, admin.passwordHash))) {
    await audit(req, u, "password_change_failed", "wrong current password");
    return bad(res, "Current password is incorrect.", 403);
  }
  const problem = sec.passwordProblem(next, u);
  if (problem) return bad(res, problem);
  if (await sec.verifyPassword(next, admin.passwordHash)) return bad(res, "New password must be different.");
  await db().updateAdmin(u, { passwordHash: await sec.hashPassword(next), mustChange: false });
  sec.destroyOtherSessions(u, req.session.token);          // sign out every other device
  await audit(req, u, "password_changed", "");
  res.json({ message: "Password updated. Other sessions were signed out." });
});

// All data routes need a session AND a changed bootstrap password.
const dataGuard = [sec.requireAdmin, async (req, res, next) => {
  const a = await db().findAdmin(req.session.username);
  if (a && a.mustChange) return bad(res, "Please change your password first.", 403);
  next();
}];
const listRoute = (route, fn, label) => app.get(route, dataGuard, async (req, res) => {
  const rows = await fn();
  await audit(req, req.session.username, "view_" + label, `${rows.length} rows`);
  res.json(rows);
});
listRoute("/admin/users", () => db().listUsers(), "users");
listRoute("/admin/bookings", () => db().listBookings(), "bookings");
listRoute("/admin/support", () => db().listSupport(), "support");

app.get("/admin/audit", dataGuard, async (_req, res) => res.json(await db().listAudit(200)));

app.get("/admin/audit/verify", dataGuard, async (req, res) => {
  const all = await db().allAuditAsc();
  let prev = "GENESIS";
  for (let i = 0; i < all.length; i++) {
    const e = all[i];
    if (e.prev !== prev || chainHash(e) !== e.hash) {
      await audit(req, req.session.username, "audit_verify", `FAILED at entry ${i + 1}`);
      return res.json({ ok: false, entries: all.length, brokenAt: i + 1 });
    }
    prev = e.hash;
  }
  await audit(req, req.session.username, "audit_verify", "ok");
  res.json({ ok: true, entries: all.length });
});

/* ------------------------- static website (public/) ------------------------- */
/* three.js served from our own server (npm install puts it in node_modules); the page falls back to the CDN if absent */
app.use("/vendor/gsap", express.static(path.join(__dirname, "node_modules", "gsap", "dist"), { maxAge: "7d", fallthrough: true }));
app.use("/vendor/three", express.static(path.join(__dirname, "node_modules", "three", "build"), { maxAge: "7d", fallthrough: true }));
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"], index: "index.html" }));

/* ------------------------------- errors ------------------------------- */
app.use((req, res) => {
  if (req.method === "GET" && req.accepts("html")) return res.status(404).sendFile(path.join(__dirname, "public", "index.html"));
  bad(res, "Not found", 404);
});
app.use((err, _req, res, _next) => {
  if (err.type === "entity.parse.failed") return bad(res, "Invalid JSON in request.");
  if (err.type === "entity.too.large") return bad(res, "Request too large.", 413);
  console.error(err);
  bad(res, "Something went wrong on the server.", 500);
});

/* -------------------- first run: make sure an admin exists -------------------- */
async function bootstrapAdmin() {
  if (await db().countAdmins()) return;
  const username = (process.env.ADMIN_USERNAME || "admin").toLowerCase();
  let password = process.env.ADMIN_PASSWORD, generated = false;
  if (password && sec.passwordProblem(password, username)) {
    console.error("❌ ADMIN_PASSWORD is too weak: " + sec.passwordProblem(password, username));
    process.exit(1);
  }
  if (!password) { password = crypto.randomBytes(12).toString("base64url"); generated = true; }
  await db().createAdmin({ username, passwordHash: await sec.hashPassword(password), mustChange: generated });
  await audit(null, "system", "admin_created", username);
  if (generated) {
    console.log("\n┌──────────────────────────────────────────────────────────────┐");
    console.log(`│  First-run admin account created (shown ONCE — save it now)   `);
    console.log(`│  username: ${username}`);
    console.log(`│  password: ${password}`);
    console.log("│  You will be asked to choose a new password at first login.  ");
    console.log("└──────────────────────────────────────────────────────────────┘\n");
  } else {
    console.log(`✅ Admin account "${username}" created from ADMIN_USERNAME / ADMIN_PASSWORD`);
  }
}

if (require.main === module) {
  store.init().then(bootstrapAdmin).then(() => {
    const server = app.listen(PORT, () => console.log(`🚀 Karnataka Tourism running at http://localhost:${PORT}`));
    const stop = async () => { server.close(); await auditQueue; await db().close(); process.exit(0); };
    process.on("SIGINT", stop); process.on("SIGTERM", stop);
  });
}
module.exports = { app, bootstrapAdmin };
