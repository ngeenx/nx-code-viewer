import { InjectionToken, type Type } from '@angular/core';
import type {
	ActiveInsertWidget as BaseActiveInsertWidget,
	LineWidgetClickEvent as BaseLineWidgetClickEvent,
	LineWidgetConfig as BaseLineWidgetConfig,
	LineWidgetContext,
} from '@ngeenx/nx-code-viewer-utils';

/**
 * Injection token for providing line widget context to dynamically created components
 *
 * @example
 * ```typescript
 * @Component({...})
 * export class BookmarkWidgetComponent {
 *   private readonly context = inject(LINE_WIDGET_CONTEXT);
 *
 *   onClick() {
 *     console.log(`Bookmark line ${this.context.lineNumber}`);
 *   }
 * }
 * ```
 */
export const LINE_WIDGET_CONTEXT = new InjectionToken<LineWidgetContext>(
	'LINE_WIDGET_CONTEXT'
);

/**
 * Injection token for providing a close callback to insert widget components
 *
 * @example
 * ```typescript
 * @Component({...})
 * export class CommentFormComponent {
 *   private readonly context = inject(LINE_WIDGET_CONTEXT);
 *   private readonly close = inject(LINE_WIDGET_CLOSE);
 *
 *   onCancel() {
 *     this.close();
 *   }
 * }
 * ```
 */
export const LINE_WIDGET_CLOSE = new InjectionToken<() => void>(
	'LINE_WIDGET_CLOSE'
);

/** A line widget drawn with Angular components */
export type LineWidgetConfig<
	TLine = unknown,
	TInsert = unknown,
> = BaseLineWidgetConfig<Type<TLine>, Type<TInsert>>;

/** Input type for lineWidgets property on code/diff viewers */
export type LineWidgetsInput = readonly LineWidgetConfig[];

/** Event emitted when a line widget is clicked */
export type LineWidgetClickEvent = BaseLineWidgetClickEvent<LineWidgetConfig>;

/** State tracking which insert widget is currently active */
export type ActiveInsertWidget = BaseActiveInsertWidget<LineWidgetConfig>;
