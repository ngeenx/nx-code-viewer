import { memo, useEffect, type ComponentType } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import React from 'react';
import type { CodeViewerTheme } from '@ngeenx/nx-code-viewer-utils';
import { createReferencePopover } from '@ngeenx/nx-code-viewer-utils/reference-popover';

interface ReferencePopoverProps {
  content: string | ComponentType<any>;
  anchorElement: HTMLElement;
  theme?: CodeViewerTheme;
  visible?: boolean;
  matchedText?: string;
  captureGroups?: readonly string[];
  lineNumber?: number;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export const ReferencePopover = memo(function ReferencePopover({
  content,
  anchorElement,
  theme = 'dark',
  visible = false,
  matchedText = '',
  captureGroups = [],
  lineNumber = 0,
  onMouseEnter,
  onMouseLeave,
}: ReferencePopoverProps) {
  const isStringContent = typeof content === 'string';

  useEffect(() => {
    if (!visible || !anchorElement) return;

    let root: Root | null = null;
    const contentContainer = document.createElement('div');
    contentContainer.className = 'nx-popover-content';

    if (isStringContent) {
      contentContainer.textContent = content as string;
    } else {
      const ContentComponent = content as ComponentType<any>;
      root = createRoot(contentContainer);
      root.render(
        React.createElement(ContentComponent, {
          matchedText,
          captureGroups,
          lineNumber,
        })
      );
    }

    const popover = createReferencePopover(anchorElement, {
      content: contentContainer,
      theme,
      onMouseEnter,
      onMouseLeave,
    });

    return () => {
      popover.destroy();
      // React refuses to unmount a root while it still runs effects
      queueMicrotask(() => root?.unmount());
    };
  }, [visible, anchorElement, theme, content, matchedText, captureGroups, lineNumber, isStringContent, onMouseEnter, onMouseLeave]);

  // No visible DOM needed - the popover is appended to the body
  return <div className="nx-reference-popover" />;
});
