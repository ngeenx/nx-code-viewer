import baseConfig from '../../../../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    files: ['**/*.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          // Imported by a .svelte file, which the rule does not read.
          ignoredDependencies: ['tippy.js'],
          // Build, test and Storybook tooling is not part of the published
          // library, so it never belongs in its peerDependencies.
          ignoredFiles: [
            '{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}',
            '{projectRoot}/vite.config.{js,ts,mjs,mts}',
            '{projectRoot}/svelte.config.js',
            '{projectRoot}/src/test-setup.ts',
            '{projectRoot}/**/*.spec.ts',
            '{projectRoot}/**/*.stories.{ts,svelte}',
            '{projectRoot}/.storybook/**',
          ],
        },
      ],
    },
    languageOptions: {
      parser: await import('jsonc-eslint-parser'),
    },
  },
  {
    files: ['**/*.svelte'],
    languageOptions: {
      parser: await import('svelte-eslint-parser'),
      // svelte-eslint-parser hands <script lang="ts"> blocks to this parser.
      parserOptions: { parser: await import('@typescript-eslint/parser') },
    },
  },
];
