import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildClient } from "../src/client-build.ts";
import { instrumentImages } from "../src/instrument-images.ts";
import { createRequire } from "node:module";

const root = fileURLToPath(new URL("../", import.meta.url));
mkdirSync(root + "dist/assets", { recursive: true });
writeFileSync(root + "dist/assets/app.js", buildClient());
const {buildSync}=createRequire(import.meta.url)("esbuild") as typeof import("esbuild");
buildSync({
  absWorkingDir:root,entryPoints:["src/libsql-worker.mjs"],outfile:"dist/server/libsql-worker.mjs",
  bundle:true,format:"esm",platform:"node",target:["node24"],
  banner:{js:'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);'},
  define:{"process.env.CICT_BUNDLE_REMOTE":'"1"'},
});
copyFileSync(root + "public/styles.css", root + "dist/assets/styles.css");
copyFileSync(
  root + "public/images/uco-logo.png",
  root + "dist/assets/uco-logo.png",
);
mkdirSync(root + "dist/assets/instrumentos", { recursive: true });
for (const path of Object.values(instrumentImages)) {
  copyFileSync(root + path.slice(1), root + "dist" + path);
}
copyFileSync(root + "public/index.html", root + "dist/index.html");
copyFileSync(root + "public/favicon.svg", root + "dist/favicon.svg");
console.log(
  "Interfaz React compilada en dist/. La API y SQLite requieren el servidor Node.",
);
