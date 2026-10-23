import nx from '@nx/eslint-plugin';
import baseConfig from '../../../../eslint.config.mjs';

export default [
  ...baseConfig,
  ...nx.configs['flat/react'],
  {
    // eslint-plugin-react 7.x detects the React version through
    // context.getFilename(), which ESLint 10 removed. Naming the version
    // skips that lookup.
    settings: { react: { version: '19.3' } },
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {},
  },
];
