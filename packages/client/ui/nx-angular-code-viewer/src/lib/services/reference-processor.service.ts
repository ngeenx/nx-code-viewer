import { Injectable } from '@angular/core';
import {
  processReferences,
  type ReferenceConfig,
  type ReferenceProcessingResult,
} from '@ngeenx/nx-code-viewer-utils';

export type { ReferenceProcessingResult } from '@ngeenx/nx-code-viewer-utils';

/**
 * Wraps what the references match in highlighted HTML in links and info
 * elements.
 *
 * @example
 * ```typescript
 * const result = referenceProcessor.processReferences(highlightedHtml, [
 *   {
 *     textMatch: /@angular\/\w+/g,
 *     linkMatch: /@angular\/(\w+)/g,
 *     type: 'link',
 *     link: 'https://angular.io/api/$1'
 *   }
 * ]);
 * ```
 */
@Injectable({
  providedIn: 'root',
})
export class ReferenceProcessorService {
  /**
   * @param html - Shiki HTML without the pre and code wrapper
   */
  processReferences(
    html: string,
    references: readonly ReferenceConfig[]
  ): ReferenceProcessingResult {
    return processReferences(html, references);
  }
}
