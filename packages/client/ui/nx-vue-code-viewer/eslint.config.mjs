import pluginVue from 'eslint-plugin-vue';
import baseConfig from '../../../../eslint.config.mjs';

export default [
  ...baseConfig,
  ...pluginVue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    // vue-eslint-parser hands <script lang="ts"> blocks to this parser.
    languageOptions: {
      parserOptions: { parser: await import('@typescript-eslint/parser') },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },
];
