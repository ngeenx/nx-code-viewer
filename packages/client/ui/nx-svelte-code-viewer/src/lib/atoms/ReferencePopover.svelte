<script lang="ts">
  import { onDestroy, type Component } from 'svelte';
  import type { CodeViewerTheme } from '@ngeenx/nx-code-viewer-utils';
  import {
    createReferencePopover,
    type ReferencePopover as PopoverHandle,
  } from '@ngeenx/nx-code-viewer-utils/reference-popover';

  interface Props {
    content: string | Component;
    anchorElement: HTMLElement;
    theme?: CodeViewerTheme;
    visible?: boolean;
    matchedText?: string;
    captureGroups?: readonly string[];
    lineNumber?: number;
    onMouseEnter?: () => void;
    onMouseLeave?: () => void;
  }

  let {
    content,
    anchorElement,
    theme = 'dark',
    visible = false,
    matchedText = '',
    captureGroups = [],
    lineNumber = 0,
    onMouseEnter = () => {},
    onMouseLeave = () => {},
  }: Props = $props();

  let hostRef: HTMLElement | null = $state(null);
  let popover: PopoverHandle | null = null;

  const isStringContent = $derived(typeof content === 'string');

  $effect(() => {
    closePopover();

    if (visible && anchorElement) {
      requestAnimationFrame(() => {
        openPopover(anchorElement);
      });
    }
  });

  function openPopover(anchor: HTMLElement): void {
    // Brings the content back, so it goes before the search for it
    closePopover();

    const contentEl = hostRef?.querySelector('.nx-popover-content') as HTMLElement | null;
    if (!contentEl) return;

    popover = createReferencePopover(anchor, {
      content: contentEl,
      theme,
      onMouseEnter: () => onMouseEnter(),
      onMouseLeave: () => onMouseLeave(),
    });
  }

  function closePopover(): void {
    popover?.destroy();
    popover = null;
  }

  onDestroy(() => {
    closePopover();
  });
</script>

<div bind:this={hostRef} class="nx-reference-popover">
  <div class="nx-popover-content">
    {#if isStringContent}
      <span>{content}</span>
    {:else}
      <svelte:component this={content} {matchedText} {captureGroups} {lineNumber} />
    {/if}
  </div>
</div>
