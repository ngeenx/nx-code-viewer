import type { Preview } from '@analogjs/storybook-angular';

// styles.css, Tailwind with the theme package, loads through the "styles"
// option of the Storybook targets in project.json
import './custom-themes.css';

const storybookDarkThemeBackgroundColor = 'oklch(14.1% 0.005 285.823)';
const storybookLightThemeBackgroundColor = 'oklch(1 0 0)';

const stroybookThemeOptions = {
  dark: { name: 'dark', value: storybookDarkThemeBackgroundColor },
  light: { name: 'light', value: storybookLightThemeBackgroundColor },
};

const preview: Preview = {
  parameters: {
    options: {
      storySort: {
        order: ['Atoms', 'Molecules', 'Organisms'],
      },
    },
    backgrounds: {
      options: stroybookThemeOptions,
    },
  },
  initialGlobals: {
    backgrounds: { value: 'light' },
  },
};

export default preview;
