// Post-build fix for Next 16 static export: segment prefetch payloads are written as nested
// folders (__next.books/$d$book/$d$section/__PAGE__.txt) but the client requests the dot-joined
// name (__next.books.$d$book.$d$section.__PAGE__.txt). Copy each file to the requested name.
// Harmless if a future Next version writes the flat names itself (existing files are kept).
import { copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL("../out", import.meta.url));
let copied = 0;

function filesUnder(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? filesUnder(p) : [p];
  });
}

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      for (const file of filesUnder(p)) {
        const flat = join(dir, `${name}.${relative(p, file).split(sep).join(".")}`);
        if (!existsSync(flat)) {
          copyFileSync(file, flat);
          copied++;
        }
      }
    } else {
      walk(p);
    }
  }
}

walk(OUT);
console.log(`flatten-segments: ${copied} prefetch files copied`);
