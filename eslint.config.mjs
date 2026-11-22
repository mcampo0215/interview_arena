import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated copy of the monaco-editor browser build.
    "public/monaco/**",
    // Generated Prisma client.
    "src/generated/**",
  ]),
  {
    // Judge suites and reference solutions must never be bundled into the web app.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["**/judge/**", "**/judge"], message: "Hidden tests and reference solutions stay out of src/." }] },
      ],
    },
  },
]);

export default eslintConfig;
