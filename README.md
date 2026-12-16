# Karnataka Tourism (3D)

## Run it
```
npm install
npm start
```
Then open **http://localhost:5000** (the server also serves the website).

- MongoDB is used if it is running (`MONGO_URI`, default `mongodb://127.0.0.1:27017/karnatakaTourism`).
  If it isn't, the site automatically stores data in `data/db.json`, so it works with zero setup.
- `ADMIN_KEY=yourkey npm start` protects the admin pages (the browser will ask for the key).
- `PORT=8080 npm start` changes the port.

## Structure
```
server.js, store.js     backend (Express 5 + MongoDB / JSON fallback)
public/                 the website (only this folder is served)
  js/gl.js              3D scene: WebGL sky, mountains, fireflies, rotating photo carousel
  js/hero-textures.js   the carousel photos, pre-encoded so 3D also works from file://
  js/app.js             nav menu, scroll reveal, 3D card tilt
  js/forms.js, api.js, admin.js
```

## three.js version (new)
`js/boot3d.js` loads **three.js r160 from jsDelivr** (needs internet) and starts `js/scene3d.js`:
a scroll-driven camera flight through procedural Hampi → Mysore Palace → Jog Falls → Gokarna scenes,
mouse parallax, animated waterfalls/waves, floating framed photos, a clickable scroll rail.
To work fully offline, download `three.module.js` into `public/js/` and change `THREE_URL` in `boot3d.js` to `"./three.module.js"`.
If three.js can't load, the site automatically falls back to the built-in WebGL scene below.

## Built-in WebGL fallback
- Fixed WebGL background on every page: dusk sky, sun, twinkling stars, 4 parallax mountain ridges (mouse + scroll), fireflies.
- Home page: 3D carousel of 8 destinations. Drag it, use ‹ › / arrow keys, or scroll. It scrolls away with the hero.
- 3D tilt + glare on destination cards, 3D flip-up scroll reveals.
- No libraries, no CDN. Falls back to a CSS slideshow if WebGL isn't available. Respects "reduce motion".

## Admin & security
- Admin page: `/admin.html`. First run creates `admin` with a **random password printed once** in the console; you must change it at first login.
  Or set `ADMIN_USERNAME` / `ADMIN_PASSWORD` (12+ chars, letters + numbers) before the first start. Reset any time: `npm run create-admin -- <username> <password>`.
- Passwords: scrypt + per-user salt, constant-time compare (unknown users cost the same time as wrong passwords).
- Sessions: random 256-bit token in an `HttpOnly; SameSite=Strict` cookie (`Secure` in production), 20-min idle / 8-h absolute expiry, CSRF token on every admin write, other sessions revoked on password change.
- Brute force: 5 wrong passwords lock the account for 15 min (persisted in the DB); per-IP rate limits on admin login (10/15 min), user login/register (20/15 min) and forms (40/h).
- Accountability: every admin sign-in, failure, lock-out, data view and password change is written to a **hash-chained audit log** (each entry contains the hash of the previous one). "Verify audit log" on the dashboard detects edited or deleted entries.
- Headers: strict Content-Security-Policy (no inline scripts), nosniff, frame-ancestors none, Referrer-Policy, Permissions-Policy, HSTS over HTTPS. Admin routes have no CORS. Public JSON endpoints require `Content-Type: application/json`.
- Admin lists never include password hashes.
- Behind a reverse proxy set `TRUST_PROXY=1` and serve over HTTPS. See `.env.example`.

## MongoDB
`npm run check-db` connects, writes, reads and deletes a test document and explains any failure.
`GET /health` reports the storage in use. `REQUIRE_MONGO=1` stops the server from silently falling back to `data/db.json`.
Atlas: `MONGO_URI=mongodb+srv://USER:PASS@cluster/karnatakaTourism`.

## Treks page
`/treks.html` lists all 37 Aranya Vihaara treks (12 districts) from `public/js/treks-data.js` with search, district and type filters and the booking rules.
Add your own photos to `public/images/treks/` and set `img: "file.jpg"` on the trek.

## Languages (English · ಕನ್ನಡ · हिन्दी)
Use the language menu in the header (or `?lang=kn` / `?lang=hi`). The choice is remembered and defaults to the browser language.
Translations live in `public/js/i18n-data.js`, keyed by the exact English text on the page; `public/js/i18n.js` applies them
(including text added later by JavaScript). To add a language, add a block to `KT_I18N`, and an entry to `LANGS` in `i18n.js`.
The admin area deliberately stays English. **Please have a native speaker review the Kannada and Hindi wording** before launch.
Trek one-line descriptions and Wikipedia summaries stay in English.

## Photos and information from Wikipedia
On the Treks page each card looks up its place on Wikipedia (in the visitor's browser) and shows the photo, a short summary and a
"Photo & summary: Wikipedia" credit link. Results are cached for 7 days in localStorage; if nothing is found (or Wikipedia is
unreachable) the card keeps its generated illustration. Wikipedia/Wikimedia images carry free licences that require attribution;
the credit link provides it. To pin an exact article for a trek, add `w: "Article_Title"` to its entry in `public/js/treks-data.js`.
For your own licensed photos, drop files into `public/images/treks/` and set `img` on the trek. Google Images is not used
(its images are copyrighted and it has no licence-safe API for this).

## three.js
`npm install` installs three.js and the server serves it at `/vendor/three/`. If that file is missing the page tries the jsDelivr CDN,
then the built-in WebGL scene. The scene has scroll-driven camera travel, mouse parallax, waterfalls, sea, a flock of birds,
drifting clouds and a speed-based camera lean/FOV punch.

## Animation (GSAP)
`npm install` adds `gsap`; `public/js/gsap-fx.js` loads it from `/vendor/gsap` (or jsDelivr) and drives heading word reveals, the scrubbed destinations strip, statement beats, magnetic buttons and hero drift. If GSAP cannot load, `cinema.js` animations run instead.

## Deploy to Vercel
1. Create a free MongoDB Atlas cluster; allow access from anywhere (0.0.0.0/0) and copy the connection string.
2. Push this folder to GitHub, then on vercel.com choose Add New > Project > import it (or run `npx vercel`).
3. Add environment variables: `MONGO_URI`, `REQUIRE_MONGO=1`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` (a long unique password), `NODE_ENV=production`.
4. Deploy. Note: serverless has no persistent disk, so the JSON-file fallback database does not work there; Atlas is required. Login lockout counters live in the database; per-IP rate limits are per instance.
