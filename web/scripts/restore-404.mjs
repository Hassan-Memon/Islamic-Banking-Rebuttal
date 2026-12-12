// Post-build: `next build` writes its own English "This page could not be found" over out/404.html,
// replacing the site's page in public/404.html (Urdu, English, Arabic; links home). Cloudflare serves
// out/404.html for every unknown URL (wrangler.jsonc, not_found_handling), so put ours back.
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const src = fileURLToPath(new URL("../public/404.html", import.meta.url));
for (const rel of ["../out/404.html", "../out/404/index.html"]) {
  const dest = fileURLToPath(new URL(rel, import.meta.url));
  if (existsSync(dest)) copyFileSync(src, dest);
}
console.log("404 page restored from public/404.html");
