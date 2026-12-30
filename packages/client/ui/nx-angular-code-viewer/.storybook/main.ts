import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin';
import type { StorybookConfig } from '@analogjs/storybook-angular';
import { fileURLToPath } from 'node:url';
import { UserConfig, mergeConfig } from 'vite';

const config: StorybookConfig = {
  stories: ['../**/*.@(stories.@(js|ts))'],
  addons: [],
  framework: {
    name: '@analogjs/storybook-angular',
    options: {},
  },
  async viteFinal(config: UserConfig) {
    const { default: tailwindcss } = await import('@tailwindcss/postcss');
    const { default: postcssImport } = await import('postcss-import');

    return mergeConfig(config, {
      plugins: [nxViteTsPaths()],
      resolve: {
        alias: [
          {
            // @angular/animations is not installed; see the stub.
            find: /^@angular\/platform-browser\/animations$/,
            replacement: fileURLToPath(
              new URL('./angular-animations.stub.ts', import.meta.url)
            ),
          },
        ],
      },
      css: {
        postcss: {
          plugins: [postcssImport(), tailwindcss()],
        },
      },
    });
  },
};

export default config;
