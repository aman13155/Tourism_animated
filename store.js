/**
 * Data layer. Uses MongoDB when it is reachable; otherwise falls back to a
 * local JSON file (data/db.json) so the site still works without a database.
 * Set REQUIRE_MONGO=1 (recommended in production) to refuse the fallback.
 *
 * Both backends expose exactly the same async interface.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/karnatakaTourism";
const DB_FILE = path.join(__dirname, "data", "db.json");

let backend = null;

/** Error thrown when a unique value (email / username) already exists. */
class DuplicateError extends Error {}

/* ------------------------------ MongoDB ------------------------------ */
async function mongoBackend() {
  const mongoose = require("mongoose");
  mongoose.set("strictQuery", true);

  mongoose.connection.on("disconnected", () => console.warn("⚠️  MongoDB disconnected (driver will keep retrying)"));
  mongoose.connection.on("reconnected", () => console.log("✅ MongoDB reconnected"));
  mongoose.connection.on("error", (e) => console.error("MongoDB error:", e.message));

  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 2500, maxPoolSize: 10 });

  const S = mongoose.Schema;
  const User = mongoose.model("User", new S({
    name: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200 },
    password: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  }));
  const Booking = mongoose.model("Booking", new S({
    name: String, email: String, place: String,
    date: { type: Date, default: Date.now },
    createdAt: { type: Date, default: Date.now }
  }));
  const Support = mongoose.model("Support", new S({
    name: String, email: String, service: String, details: String,
    date: { type: Date, default: Date.now }
  }));
  const Admin = mongoose.model("Admin", new S({
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    mustChange: { type: Boolean, default: false },
    failedAttempts: { type: Number, default: 0 },
    lockUntil: { type: Number, default: 0 },
    lastLoginAt: String,
    createdAt: { type: Date, default: Date.now }
  }));
  const Audit = mongoose.model("Audit", new S({
    ts: { type: String, index: true }, actor: String, action: String, ip: String, ua: String,
    detail: String, prev: String, hash: String
  }, { versionKey: false }));

  await Promise.all([User, Admin, Booking, Support, Audit].map((m) => m.init())); // build indexes up front

  const strip = (d) => { const o = d.toObject ? d.toObject() : d; delete o.password; delete o.passwordHash; delete o.__v; return o; };
  const dup = (e) => { if (e && e.code === 11000) throw new DuplicateError("duplicate"); throw e; };

  return {
    kind: "mongodb",
    async ping() { await mongoose.connection.db.admin().ping(); return true; },
    findUser: (email) => User.findOne({ email }).lean(),
    async createUser(u) { try { await User.create(u); } catch (e) { dup(e); } },
    async createBooking(b) { await Booking.create(b); },
    async createSupport(s) { await Support.create(s); },
    async listUsers() { return (await User.find().sort({ createdAt: -1 }).limit(1000)).map(strip); },
    async listBookings() { return (await Booking.find().sort({ createdAt: -1 }).limit(1000)).map(strip); },
    async listSupport() { return (await Support.find().sort({ date: -1 }).limit(1000)).map(strip); },

    countAdmins: () => Admin.countDocuments(),
    findAdmin: (username) => Admin.findOne({ username }).lean(),
    async createAdmin(a) { try { await Admin.create(a); } catch (e) { dup(e); } },
    async updateAdmin(username, patch) { await Admin.updateOne({ username }, { $set: patch }); },

    async addAudit(e) { await Audit.create(e); },
    async lastAudit() { return Audit.findOne().sort({ _id: -1 }).lean(); },
    async listAudit(limit) { return (await Audit.find().sort({ _id: -1 }).limit(limit).lean()).map(strip); },
    async allAuditAsc() { return Audit.find().sort({ _id: 1 }).lean(); },
    async close() { await mongoose.disconnect(); }
  };
}

/* ------------------------------ JSON file ----------------------------- */
function fileBackend() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  let db = { users: [], bookings: [], support: [], admins: [], audit: [] };
  try { db = { ...db, ...JSON.parse(fs.readFileSync(DB_FILE, "utf8")) }; } catch { /* first run */ }

  let writing = Promise.resolve();
  const save = () => {
    // serialise writes; write to a temp file then rename so a crash can't corrupt the db
    writing = writing.then(async () => {
      const tmp = DB_FILE + ".tmp";
      await fs.promises.writeFile(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
      await fs.promises.rename(tmp, DB_FILE);
    }).catch((e) => console.error("Could not write db.json:", e));
    return writing;
  };
  const id = () => crypto.randomBytes(12).toString("hex");
  const now = () => new Date().toISOString();
  const strip = ({ password, passwordHash, ...rest }) => rest;

  return {
    kind: "json-file",
    async ping() { return true; },
    async findUser(email) { return db.users.find((u) => u.email === email) || null; },
    async createUser(u) {
      if (db.users.some((x) => x.email === u.email)) throw new DuplicateError("duplicate");
      db.users.push({ _id: id(), ...u, createdAt: now() }); await save();
    },
    async createBooking(b) { db.bookings.push({ _id: id(), ...b, createdAt: now() }); await save(); },
    async createSupport(s) { db.support.push({ _id: id(), ...s, date: now() }); await save(); },
    async listUsers() { return db.users.map(strip).reverse(); },
    async listBookings() { return [...db.bookings].reverse(); },
    async listSupport() { return [...db.support].reverse(); },

    async countAdmins() { return db.admins.length; },
    async findAdmin(username) { return db.admins.find((a) => a.username === username) || null; },
    async createAdmin(a) {
      if (db.admins.some((x) => x.username === a.username)) throw new DuplicateError("duplicate");
      db.admins.push({ _id: id(), failedAttempts: 0, lockUntil: 0, mustChange: false, createdAt: now(), ...a }); await save();
    },
    async updateAdmin(username, patch) {
      const a = db.admins.find((x) => x.username === username);
      if (a) { Object.assign(a, patch); await save(); }
    },

    async addAudit(e) { db.audit.push({ _id: id(), ...e }); await save(); },
    async lastAudit() { return db.audit[db.audit.length - 1] || null; },
    async listAudit(limit) { return db.audit.slice(-limit).reverse(); },
    async allAuditAsc() { return db.audit; },
    async close() { await writing; }
  };
}

async function init() {
  if (process.env.USE_FILE_DB === "1") {
    backend = fileBackend();
  } else {
    try {
      backend = await mongoBackend();
    } catch (err) {
      if (process.env.REQUIRE_MONGO === "1") {
        console.error(`❌ MongoDB required but not reachable: ${err.message}`);
        process.exit(1);
      }
      console.warn(`⚠️  MongoDB not reachable (${err.message}).`);
      console.warn("    Falling back to a local JSON file: data/db.json (set REQUIRE_MONGO=1 to disable this).");
      backend = fileBackend();
    }
  }
  console.log(`✅ Storage: ${backend.kind}`);
  return backend;
}

module.exports = { init, get: () => backend, DuplicateError, MONGO_URI };
