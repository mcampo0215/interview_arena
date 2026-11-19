// Copies the installed monaco-editor browser build into public/ so the editor is
// self-hosted (no CDN). Runs automatically before `npm run dev` and `npm run build`.
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "monaco-editor", "min", "vs");
const target = join(root, "public", "monaco");
const marker = join(target, "VERSION");

const { version } = JSON.parse(readFileSync(join(root, "node_modules", "monaco-editor", "package.json"), "utf8"));

if (!existsSync(source)) {
  console.error(`[copy-monaco] Missing ${source}. Run npm install first.`);
  process.exit(1);
}

if (existsSync(marker) && readFileSync(marker, "utf8").trim() === version) {
  console.log(`[copy-monaco] monaco-editor ${version} already in public/monaco`);
  process.exit(0);
}

rmSync(target, { recursive: true, force: true });
cpSync(source, join(target, "vs"), { recursive: true });
writeFileSync(marker, `${version}\n`);
console.log(`[copy-monaco] Copied monaco-editor ${version} to public/monaco`);
