import fs from "node:fs";
import path from "node:path";

const targets = [
  "node_modules/payload/dist/bin/loadEnv.js",
  "node_modules/@payloadcms/next/dist/utilities/loadEnv.js",
];

for (const rel of targets) {
  const full = path.resolve(process.cwd(), rel);
  if (!fs.existsSync(full)) continue;
  const content = fs.readFileSync(full, "utf8");
  if (content.includes("nextEnv.loadEnvConfig ?? nextEnv.default?.loadEnvConfig")) continue;
  const patched = content.replace(
    /nextEnv\.loadEnvConfig\(/g,
    "(nextEnv.loadEnvConfig ?? nextEnv.default?.loadEnvConfig)(",
  );
  if (patched !== content) {
    fs.writeFileSync(full, patched, "utf8");
    console.log(`[patch-payload-env] Patched ${rel}`);
  }
}
