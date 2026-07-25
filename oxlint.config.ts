import { defineConfig } from "oxlint";

export default defineConfig({
  plugins: ["import", "typescript", "unicorn", "oxc", "vitest"],

  categories: {
    correctness: "error",
    suspicious: "error",
    perf: "error",
  },

  rules: {
    eqeqeq: "error",
    "no-var": "error",
    "prefer-const": "error",
    "typescript/no-explicit-any": "error",
    "typescript/ban-ts-comment": "error",
    "import/no-cycle": "error",
    "unicorn/prefer-node-protocol": "error",
    "eslint/no-underscore-dangle": "off",
  },

  ignorePatterns: ["node_modules/", "dist/", "coverage/", "packages/db/src/schema/auth.ts"],

  overrides: [
    {
      files: ["**/*.test.ts", "**/*.spec.ts"],
      rules: {
        "typescript/no-explicit-any": "off",
      },
    },
  ],
});
