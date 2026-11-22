// Fails if hidden judge test data appears anywhere in the Next.js build output (client bundles, prerendered
// HTML and RSC payloads, server chunks). Runs automatically after `npm run build`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const suitesDir = path.join(root, "judge", "suites");
const scanDirs = [".next/static", ".next/server"].map((dir) => path.join(root, dir));

const pyDisplay = (value) =>
  Array.isArray(value) ? `[${value.map(pyDisplay).join(", ")}]` : typeof value === "string" ? JSON.stringify(value) : String(value);

const distinctChars = (text) => new Set(text).size;
// Plain alphabet runs (e.g. a hidden input of "abc...xyz") also occur naturally in library code.
const COMMON_RUNS = "abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789";

// Needles: long string arguments and long list arguments of hidden cases, in JSON and Python display forms.
const needles = new Map();
for (const file of readdirSync(suitesDir).filter((name) => name.endsWith(".json"))) {
  const suite = JSON.parse(readFileSync(path.join(suitesDir, file), "utf8"));
  const publicValues = new Set(suite.samples.flatMap((sample) => Object.values(sample.args).map((v) => JSON.stringify(v))));
  for (const [index, hidden] of suite.hidden.entries()) {
    for (const value of Object.values(hidden.args)) {
      if (publicValues.has(JSON.stringify(value))) continue;
      const forms =
        typeof value === "string" ? [value] : Array.isArray(value) && value.length >= 6 ? [JSON.stringify(value), pyDisplay(value)] : [];
      for (const form of forms) {
        const needle = form.slice(0, 48);
        if (needle.length >= 24 && distinctChars(needle) >= 4 && !COMMON_RUNS.includes(needle)) {
          needles.set(needle, `${suite.slug} hidden #${index}`);
        }
      }
    }
  }
}

function* walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (/\.(js|mjs|cjs|html|rsc|json|body|txt|map|segment)$/.test(name) || !path.extname(name)) yield full;
  }
}

const started = Date.now();
let files = 0;
const leaks = [];
for (const dir of scanDirs) {
  for (const file of walk(dir)) {
    files += 1;
    const content = readFileSync(file, "utf8");
    for (const [needle, source] of needles) {
      if (content.includes(needle)) leaks.push(`${path.relative(root, file)} contains ${source}`);
    }
  }
}

if (files === 0) {
  console.error("[check-hidden-leak] no build output found; run `npm run build` first.");
  process.exit(1);
}
if (leaks.length) {
  console.error(`[check-hidden-leak] hidden test data found in build output:\n  ${leaks.slice(0, 20).join("\n  ")}`);
  process.exit(1);
}
console.log(`[check-hidden-leak] ${needles.size} hidden-test fingerprints absent from ${files} build files (${Date.now() - started} ms).`);
