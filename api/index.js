/* Vercel entry point: runs the Express app as one serverless function. Needs MONGO_URI (e.g. MongoDB Atlas) and REQUIRE_MONGO=1. */
const store = require("../store");
const { app, bootstrapAdmin } = require("../server");
let ready;
module.exports = async (req, res) => {
  try {
    ready = ready || store.init().then(bootstrapAdmin);
    await ready;
  } catch (e) { ready = null; console.error(e); res.statusCode = 503; return res.end("Database unavailable"); }
  return app(req, res);
};
