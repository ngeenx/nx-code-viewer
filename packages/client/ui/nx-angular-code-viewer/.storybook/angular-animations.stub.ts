/**
 * Stands in for `@angular/platform-browser/animations` in Storybook builds.
 *
 * The workspace does not install `@angular/animations`, but the Storybook Angular renderer still imports this entry point to check
 * whether a story passed `BrowserAnimationsModule` or `NoopAnimationsModule`.
 * Bundling the real entry fails because its `@angular/animations/browser`
 * peer is missing. These placeholders keep that identity check working: no
 * story imports them, so the check is always false. A story that needs real
 * animations fails loudly instead of rendering without them.
 */
export class BrowserAnimationsModule {}

export class NoopAnimationsModule {}

function unavailable(name: string): never {
  throw new Error(
    `${name} needs @angular/animations, which this workspace does not install.`
  );
}

export function provideAnimations(): never {
  return unavailable('provideAnimations');
}

export function provideNoopAnimations(): never {
  return unavailable('provideNoopAnimations');
}

export function provideAnimationsAsync(): never {
  return unavailable('provideAnimationsAsync');
}
