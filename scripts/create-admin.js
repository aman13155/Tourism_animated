#!/usr/bin/env node
/* Create an admin, or reset an admin's password:  npm run create-admin -- <username> <password>
   (password must be 12+ chars with letters and numbers). */
const store = require("../store");
const sec = require("../security");

(async () => {
  const [username, password] = [String(process.argv[2] || "").toLowerCase(), process.argv[3]];
  if (!username || !password) { console.error("Usage: npm run create-admin -- <username> <password>"); process.exit(1); }
  const problem = sec.passwordProblem(password, username);
  if (problem) { console.error("❌ " + problem); process.exit(1); }
  const db = await store.init();
  const passwordHash = await sec.hashPassword(password);
  if (await db.findAdmin(username)) {
    await db.updateAdmin(username, { passwordHash, mustChange: false, failedAttempts: 0, lockUntil: 0 });
    console.log(`✅ Password reset for admin "${username}"`);
  } else {
    await db.createAdmin({ username, passwordHash, mustChange: false });
    console.log(`✅ Admin "${username}" created`);
  }
  await db.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
