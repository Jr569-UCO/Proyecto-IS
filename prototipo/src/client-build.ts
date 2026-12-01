/** Compila React/TSX sin exponer fuentes, dependencias o datos del servidor. */
import { buildSync } from "esbuild";
import { fileURLToPath } from "node:url";

export function buildClient(): Uint8Array {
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
