#!/usr/bin/env node
/* Verifies the database works end to end: connect, write, read, delete.  npm run check-db */
const mongoose = require("mongoose");
const { MONGO_URI } = require("../store");

(async () => {
  console.log("Connecting to", MONGO_URI.replace(/\/\/([^@/]+)@/, "//***@"));
  try { await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 4000 }); }
  catch (e) {
    console.error("❌ Cannot connect:", e.message);
    console.error("   • Is MongoDB running?  (mongod, or: docker run -d -p 27017:27017 mongo:7)");
    console.error("   • Use 127.0.0.1 instead of localhost (Node 17+ may resolve localhost to ::1).");
    console.error("   • Atlas: set MONGO_URI=mongodb+srv://user:pass@cluster/dbname and allow your IP.");
    process.exit(1);
  }
  const col = mongoose.connection.db.collection("_healthcheck");
  const { insertedId } = await col.insertOne({ t: new Date() });
  const found = await col.findOne({ _id: insertedId });
  await col.deleteOne({ _id: insertedId });
  console.log(found ? "✅ MongoDB read/write OK (db: " + mongoose.connection.name + ")" : "❌ Wrote a document but could not read it back");
  await mongoose.disconnect(); process.exit(found ? 0 : 1);
})();
