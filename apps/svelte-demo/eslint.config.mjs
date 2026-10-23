import baseConfig from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    files: ['**/*.svelte'],
    languageOptions: {
      parser: await import('svelte-eslint-parser'),
      // svelte-eslint-parser hands <script lang="ts"> blocks to this parser.
      parserOptions: { parser: await import('@typescript-eslint/parser') },
    },
  },
];
