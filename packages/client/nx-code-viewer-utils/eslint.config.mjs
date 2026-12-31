import baseConfig from '../../../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      // Every viewer bundles this package. An import of one framework here
      // ends up in the bundles of the others.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(@angular|react|react-dom|vue|@vue|svelte)(/|$)',
              message: 'This package serves every framework. Put the import in the viewer package of the framework.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          ignoredFiles: [
            '{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}',
            '{projectRoot}/vite.config.{js,ts,mjs,mts}',
            '{projectRoot}/vitest.config.{js,ts,mjs,mts}',
            '{projectRoot}/**/*.spec.ts',
            // Helpers of the specs, left out of the build.
            '{projectRoot}/src/testing/**/*.ts',
          ],
        },
      ],
    },
    languageOptions: {
      parser: await import('jsonc-eslint-parser'),
    },
  },
];
