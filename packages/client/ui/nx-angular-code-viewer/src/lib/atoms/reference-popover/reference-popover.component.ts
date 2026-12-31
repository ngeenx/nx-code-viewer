import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  Type,
  afterNextRender,
} from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import type { CodeViewerTheme, ViewComponent } from '@ngeenx/nx-code-viewer-utils';

// Loaded with the first popover, so an app without references does not pay for
// the positioning code. The type import is erased at compile time.
import type { ReferencePopover } from '@ngeenx/nx-code-viewer-utils/reference-popover';

/**
 * ReferencePopover Atom Component
 *
 * Displays a floating popover with content when hovering over reference elements.
 * The popover itself is `createReferencePopover` of the utils package.
 * Supports both string content and dynamic Angular components.
 *
 * @example
 * ```html
 * <nx-reference-popover
 *   [content]="'This is a tooltip'"
 *   [anchorElement]="refElement"
 *   [theme]="'dark'"
 *   [visible]="true"
 *   (mouseEnter)="onPopoverMouseEnter()"
 *   (mouseLeave)="onPopoverMouseLeave()" />
 * ```
 */
@Component({
  selector: 'nx-reference-popover',
  imports: [NgComponentOutlet],
  templateUrl: './reference-popover.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'nx-reference-popover' },
})
export class ReferencePopoverComponent {
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private popover: ReferencePopover | null = null;
  private isDestroyed = false;

  /**
   * Content to display - string or Angular component type
   */
  readonly content = input.required<string | ViewComponent>();

  /**
   * The DOM element to position the popover relative to
   */
  readonly anchorElement = input.required<HTMLElement>();

  /**
   * Theme for styling
   */
  readonly theme = input<CodeViewerTheme>('dark');

  /**
   * Whether the popover is visible
   */
  readonly visible = input<boolean>(false);

  /**
   * Matched text from the reference (for component content)
   */
  readonly matchedText = input<string>('');

  /**
   * Capture groups from the reference (for component content)
   */
  readonly captureGroups = input<readonly string[]>([]);

  /**
   * Line number where the reference was found (for component content)
   */
  readonly lineNumber = input<number>(0);

  /**
   * Emitted when mouse enters the popover
   */
  readonly mouseEnter = output<void>();

  /**
   * Emitted when mouse leaves the popover
   */
  readonly mouseLeave = output<void>();

  /**
   * Whether content is a string
   */
  protected readonly isStringContent = computed(() => {
    return typeof this.content() === 'string';
  });

  /**
   * String content (when content is a string)
   */
  protected readonly stringContent = computed(() => {
    const content = this.content();
    return typeof content === 'string' ? content : '';
  });

  /**
   * Component type (when content is a component)
   */
  protected readonly componentType = computed(() => {
    const content = this.content();
    return typeof content !== 'string' ? (content as Type<unknown>) : null;
  });

  /**
   * Inputs to pass to dynamic component
   */
  protected readonly componentInputs = computed(() => ({
    matchedText: this.matchedText(),
    captureGroups: this.captureGroups(),
    lineNumber: this.lineNumber(),
  }));

  constructor() {
    effect(() => {
      const anchor = this.anchorElement();
      const isVisible = this.visible();

      this.closePopover();

      if (isVisible && anchor) {
        afterNextRender(
          () => {
            this.openPopover(anchor).catch(err => {
              // The chunk did not load. The rest of the viewer keeps working.
              console.error(
                '[nx-code-viewer] failed to mount reference popover',
                err
              );
            });
          },
          { injector: this.injector }
        );
      }
    });

    this.destroyRef.onDestroy(() => {
      this.isDestroyed = true;
      this.closePopover();
    });
  }

  private async openPopover(anchor: HTMLElement): Promise<void> {
    const { createReferencePopover } = await import(
      '@ngeenx/nx-code-viewer-utils/reference-popover'
    );

    // Hidden, moved to another anchor or destroyed while the code loaded
    if (this.isDestroyed || !this.visible() || this.anchorElement() !== anchor)
      return;

    // Brings the content back, so it goes before the search for it. Two calls
    // for one anchor can wait for the same import.
    this.closePopover();

    const contentEl = this.elementRef.nativeElement.querySelector(
      '.nx-popover-content'
    ) as HTMLElement | null;
    if (!contentEl) return;

    this.popover = createReferencePopover(anchor, {
      content: contentEl,
      theme: this.theme(),
      onMouseEnter: () => this.mouseEnter.emit(),
      onMouseLeave: () => this.mouseLeave.emit(),
    });
  }

  private closePopover(): void {
    this.popover?.destroy();
    this.popover = null;
  }
}
