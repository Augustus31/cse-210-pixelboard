import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  // archive/ holds old code that is not in use and is not maintained
  globalIgnores(["dist/", "node_modules/", "archive/", '**/.wrangler/**']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {...globals.browser, ...globals.node},
    },
    rules: {
      camelcase: ["error", { properties: "never" }],
      "max-len": ["error", { code: 100, ignoreUrls: true }],
    },
  },
]);
