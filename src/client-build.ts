/** Compila React/TSX sin exponer fuentes, dependencias o datos del servidor. */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export function buildClient(): Uint8Array {
  // Solo desarrollo y build: la función desplegada lee el JavaScript de dist/.
  const { buildSync } = createRequire(import.meta.url)("esbuild") as typeof import("esbuild");
  const result = buildSync({
    absWorkingDir: fileURLToPath(new URL("../", import.meta.url)),
    entryPoints: ["public/app.tsx"],
    bundle: true,
    format: "esm",
    platform: "browser",
    target: ["es2022"],
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    minify: true,
    write: false,
    logLevel: "silent",
  });
  return result.outputFiles[0].contents;
}
