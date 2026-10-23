import nx from "@nx/eslint-plugin";
import baseConfig from "../../../../eslint.config.mjs";

const packagePrefix = "nx";

export default [
  ...baseConfig,
  {
    files: ["**/*.json"],
    rules: {
      "@nx/dependency-checks": [
        "error",
        {
          // Build, test and Storybook tooling is not part of the published
          // library, so it never belongs in its peerDependencies.
          ignoredFiles: [
            "{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}",
            "{projectRoot}/vite.config.{js,ts,mjs,mts}",
            "{projectRoot}/src/test-setup.ts",
            "{projectRoot}/**/*.spec.ts",
            "{projectRoot}/**/*.stories.ts",
            "{projectRoot}/.storybook/**",
            "{projectRoot}/.postcssrc.json",
          ],
        },
      ],
    },
    languageOptions: {
      parser: await import("jsonc-eslint-parser"),
    },
  },
  ...nx.configs["flat/angular"],
  ...nx.configs["flat/angular-template"],
  {
    files: ["**/*.ts"],
    rules: {
      "@angular-eslint/directive-selector": [
        "error",
        {
          type: "attribute",
          prefix: packagePrefix,
          style: "camelCase",
        },
      ],
      "@angular-eslint/component-selector": [
        "error",
        {
          type: "element",
          prefix: packagePrefix,
          style: "kebab-case",
        },
      ],
    },
  },
  {
    files: ["**/*.html"],
    // Override or add rules here
    rules: {},
  },
];
