/**
 * Security helpers (no extra dependencies):
 *  - security headers incl. a strict Content-Security-Policy
 *  - in-memory rate limiter
 *  - password hashing (scrypt) with constant-time verification
 *  - admin sessions: random token in an HttpOnly/SameSite=Strict cookie, idle + absolute expiry, CSRF token
 */
const crypto = require("crypto");
const { promisify } = require("util");
const scrypt = promisify(crypto.scrypt);

const IS_PROD = process.env.NODE_ENV === "production";

/* ------------------------------- headers ------------------------------- */
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://cdn.jsdelivr.net",          // three.js is loaded from jsDelivr
  "style-src 'self' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://upload.wikimedia.org",
  "connect-src 'self' https://en.wikipedia.org",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join("; ");

function securityHeaders(req, res, next) {
  res.set({
    "Content-Security-Policy": CSP,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Cross-Origin-Opener-Policy": "same-origin"
  });
  if (req.secure) res.set("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  res.removeHeader("X-Powered-By");
  next();
}

/* ----------------------------- rate limiting ----------------------------- */
function rateLimit({ windowMs, max, message, keyFn }) {
  const hits = new Map();
  setInterval(() => { const t = Date.now(); for (const [k, v] of hits) if (v.reset < t) hits.delete(k); }, 60_000).unref();
  return (req, res, next) => {
    const key = (keyFn ? keyFn(req) : req.ip) || "unknown";
    const t = Date.now();
    let h = hits.get(key);
    if (!h || h.reset < t) { h = { count: 0, reset: t + windowMs }; hits.set(key, h); }
    h.count++;
    if (h.count > max) {
      res.set("Retry-After", String(Math.ceil((h.reset - t) / 1000)));
      return res.status(429).json({ message: message || "Too many requests. Please try again later." });
    }
    next();
  };
}

/* ------------------------------- passwords ------------------------------- */
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)).toString("hex");
  return `${salt}:${hash}`;
}
async function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const test = await scrypt(password, salt, 64);
  const known = Buffer.from(hash, "hex");
  return known.length === test.length && crypto.timingSafeEqual(known, test);
}
const DUMMY_HASH = "00000000000000000000000000000000:" + "00".repeat(64); // verified against when a username doesn't exist (equal timing)

function passwordProblem(pw, username) {
  if (typeof pw !== "string" || pw.length < 12) return "Password must be at least 12 characters.";
  if (pw.length > 200) return "Password is too long.";
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return "Password must contain letters and numbers.";
  if (username && pw.toLowerCase().includes(String(username).toLowerCase())) return "Password must not contain the username.";
  return null;
}

/* ------------------------------ admin sessions ------------------------------ */
const IDLE_MS = 20 * 60_000, ABSOLUTE_MS = 8 * 60 * 60_000;
const COOKIE = "kt_admin";
const sessions = new Map();                                   // sha256(token) -> session
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || "").split(";").forEach((p) => {
    const i = p.indexOf("="); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function cookieFlags(req) {
  const secure = req.secure || IS_PROD || req.get("x-forwarded-proto") === "https";
  return `Path=/; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;
}
function createSession(req, res, username) {
  const token = crypto.randomBytes(32).toString("hex");
  const csrf = crypto.randomBytes(24).toString("hex");
  const now = Date.now();
  sessions.set(sha(token), { username, csrf, created: now, last: now });
  res.append("Set-Cookie", `${COOKIE}=${token}; Max-Age=${ABSOLUTE_MS / 1000}; ${cookieFlags(req)}`);
  return csrf;
}
function destroySession(req, res) {
  const t = parseCookies(req)[COOKIE];
  if (t) sessions.delete(sha(t));
  res.append("Set-Cookie", `${COOKIE}=; Max-Age=0; ${cookieFlags(req)}`);
}
function destroyOtherSessions(username, keepToken) {
  for (const [k, s] of sessions) if (s.username === username && k !== sha(keepToken || "")) sessions.delete(k);
}
function currentSession(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token) return null;
  const s = sessions.get(sha(token));
  if (!s) return null;
  const now = Date.now();
  if (now - s.last > IDLE_MS || now - s.created > ABSOLUTE_MS) { sessions.delete(sha(token)); return null; }
  s.last = now;
  return Object.assign({ token }, s);
}
setInterval(() => { const t = Date.now(); for (const [k, s] of sessions) if (t - s.last > IDLE_MS || t - s.created > ABSOLUTE_MS) sessions.delete(k); }, 60_000).unref();

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Requires a valid admin session; state-changing requests also need the CSRF token header. */
function requireAdmin(req, res, next) {
  res.set("Cache-Control", "no-store");
  const s = currentSession(req);
  if (!s) return res.status(401).json({ message: "Please sign in." });
  if (!["GET", "HEAD"].includes(req.method) && !safeEqual(req.get("x-csrf-token") || "", s.csrf)) {
    return res.status(403).json({ message: "Invalid CSRF token." });
  }
  req.session = s;
  next();
}

module.exports = {
  securityHeaders, rateLimit, hashPassword, verifyPassword, DUMMY_HASH, passwordProblem,
  createSession, destroySession, destroyOtherSessions, currentSession, requireAdmin, safeEqual
};
