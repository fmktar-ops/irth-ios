// Copies the built IRTH website into www/ for the iPhone app, and adds the iOS bridge to the copy only.
// Usage: node scripts/prepare-www.mjs [path-to-website-folder]
// The website folder itself is only read, never changed.
import fs from "fs";
import path from "path";
import crypto from "crypto";

const SITE = path.resolve(process.argv[2] || process.env.IRTH_SITE || "../irth");
const OUT = path.resolve("www");
const BASE = "https://fmktar-ops.github.io";

// Large films and PDF guides are loaded from the website when opened, so they are not copied.
const SKIP = [/\.mp4$/i, /\.pdf$/i, /^index_readable/i, /\.md$/i, /^firestore\.rules$/, /^sw(\.src)?\.js$/, /^manifest\.json$/, /^\./, /^CNAME$/, /^node_modules$/, /^2-/];

if (!fs.existsSync(path.join(SITE, "index.html"))) {
  console.error("Website not found at " + SITE + " (expected index.html).");
  process.exit(1);
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

let copied = 0;
for (const f of fs.readdirSync(SITE)) {
  if (SKIP.some(r => r.test(f))) continue;
  const src = path.join(SITE, f);
  if (!fs.statSync(src).isFile()) continue;
  fs.copyFileSync(src, path.join(OUT, f));
  copied++;
}

let bridge = fs.readFileSync(path.resolve("src/ios-bridge.js"), "utf8");
// Screen-recording builds only (IRTH_TOUR=1 in the tour workflow): add the automatic screen tour.
if (process.env.IRTH_TOUR === "1") { bridge += "\n" + (process.env.IRTH_TOUR_PLAN ? "window.IRTH_TOUR_PLAN=" + JSON.stringify(process.env.IRTH_TOUR_PLAN) + ";\n" : "") + fs.readFileSync(path.resolve("scripts/tour.js"), "utf8"); console.log("tour added (recording build)"); }
const hash = "'sha256-" + crypto.createHash("sha256").update(bridge, "utf8").digest("base64") + "'";
let html = fs.readFileSync(path.join(OUT, "index.html"), "utf8");

// Content-Security-Policy of the iOS copy: allow the bridge script, and films loaded from the website.
html = html.replace(/(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(")/, (m, a, csp, z) => {
  csp = csp.replace(/script-src ([^;]*)/, (s, v) => "script-src " + hash + " " + v);
  csp = csp.replace(/media-src ([^;]*)/, (s, v) => "media-src " + v + " " + BASE);
  return a + csp + z;
});
if (!html.includes(hash)) { console.error("Could not update the Content-Security-Policy."); process.exit(1); }

// The service worker is for the website only; the app already has every file inside it.
html = html.replace(/<link rel="manifest"[^>]*>/, "");
// iOS app only: no pinch zoom and no automatic zoom when a text field is focused (the website keeps zoom for accessibility).
html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">');
if (!/maximum-scale=1\.0/.test(html)) throw new Error("viewport meta not replaced");
if (!html.includes("</body>")) { console.error("index.html has no </body>."); process.exit(1); }
html = html.replace(/<\/body>(?![\s\S]*<\/body>)/, "<script>" + bridge + "</script>\n</body>");
fs.writeFileSync(path.join(OUT, "index.html"), html);

const size = fs.readdirSync(OUT).reduce((s, f) => s + fs.statSync(path.join(OUT, f)).size, 0);
console.log("www ready: " + copied + " files, " + (size / 1048576).toFixed(1) + " MB, bridge " + hash);
