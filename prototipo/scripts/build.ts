import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildClient } from "../src/client-build.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
mkdirSync(root + "dist/assets", { recursive: true });
writeFileSync(root + "dist/assets/app.js", buildClient());
copyFileSync(root + "public/styles.css", root + "dist/assets/styles.css");
copyFileSync(
  root + "public/images/uco-logo.png",
  root + "dist/assets/uco-logo.png",
);
copyFileSync(root + "public/index.html", root + "dist/index.html");
copyFileSync(root + "public/favicon.svg", root + "dist/favicon.svg");
console.log(
  "Interfaz React compilada en dist/. La API y SQLite requieren el servidor Node.",
);
