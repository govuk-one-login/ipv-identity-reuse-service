import { defineConfig, globalIgnores } from "eslint/config";
import playwright from "eslint-plugin-playwright";
import sharedRules from "@govuk-one-login/ipv-trust-and-reuse-eslint-rules";

const playwrightRecommended = playwright.configs["flat/recommended"];

// Advises without failing the build.
const advisoryRules = Object.fromEntries(
  Object.entries(playwrightRecommended.rules ?? {}).map(([rule, level]) => [rule, level === "off" ? "off" : "warn"])
);

export default defineConfig(
  globalIgnores([".aws-sam/", "coverage/", "test-reports/", "dist/"]),
  sharedRules,
  {
    rules: {
      "unicorn/no-this-outside-of-class": "warn",
      "unicorn/prefer-https": "warn",
      "unicorn/prefer-split-limit": "warn",
      "unicorn/consistent-boolean-name": "warn",
      "unicorn/prefer-default-parameters": "warn",
      "unicorn/name-replacements": "warn",
      "unicorn/prefer-ternary": "warn",
      "unicorn/prefer-options-parameter": "warn",
      "unicorn/prefer-minimal-ternary": "warn",
      "unicorn/no-useless-else": "warn",
      "unicorn/no-useless-undefined": "warn",
      "unicorn/consistent-conditional-object-spread": "warn",
      "unicorn/no-optional-chaining-on-undeclared-variable": "warn",
      "unicorn/max-nested-calls": "warn",
      "unicorn/no-top-level-assignment-in-function": "warn",
      "unicorn/consistent-compound-words": "warn",
      "unicorn/logical-assignment-operators": "warn",
      "unicorn/prefer-string-repeat": "warn",
      "unicorn/no-unnecessary-parameters": "warn",
      "unicorn/no-negated-array-predicate": "warn",
      "unicorn/prefer-combined-guards": "warn",
      "unicorn/no-global-object-property-assignment": "warn",
      "unicorn/prefer-set-methods": "warn",
      "unicorn/no-computed-property-existence-check": "warn",
      "unicorn/prefer-early-return": "warn",
      "unicorn/no-declarations-before-early-exit": "warn",
    },
  },
  {
    ...playwrightRecommended,
    files: ["tests/acceptance/browser/**/*.ts"],
    rules: { ...advisoryRules },
  },
  {
    files: ["tests/acceptance/browser/support/global-setup.ts"],
    rules: { "no-console": "off" },
  }
);
