// Types, Constants and Utilities (from shared utils package)
export * from '@ngeenx/nx-code-viewer-utils';

// Vue-specific types
export * from './lib/types/vue-code-viewer.types';

// Composables
export * from './lib/composables';

// Atoms
export * from './lib/atoms';
// The shared package has a type with the same name. The explicit export keeps
// the component under it; the type stays available as DiffLineData.
export { DiffLine, DiffLine as DiffLineComponent } from './lib/atoms';
export type { DiffLine as DiffLineData } from '@ngeenx/nx-code-viewer-utils';

// Molecules
export * from './lib/molecules';

// Organisms
export * from './lib/organisms';
