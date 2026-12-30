<script lang="ts">
  import {
    focusTab,
    getTabIndexForKey,
    type CodeViewerTheme,
    type MultiCodeViewerTabItem,
  } from '@ngeenx/nx-code-viewer-utils';
  import TabHeader from '../atoms/TabHeader.svelte';

  interface Props {
    tabs: readonly MultiCodeViewerTabItem[];
    activeTabId: string;
    theme?: CodeViewerTheme;
    onTabChange?: (tabId: string) => void;
  }

  let {
    tabs,
    activeTabId,
    theme = 'dark',
    onTabChange = () => {},
  }: Props = $props();

  function onTabClick(tabId: string): void {
    if (tabId !== activeTabId) {
      onTabChange(tabId);
    }
  }

  function onTabKeydown(event: KeyboardEvent, currentIndex: number): void {
    const newIndex = getTabIndexForKey(
      event.key,
      currentIndex,
      tabs.length
    );

    if (newIndex !== null) {
      event.preventDefault();
      onTabChange(tabs[newIndex].id);
      focusTab(event.target, newIndex);
    }
  }
</script>

<div class="nx-tab-bar">
  <div role="tablist" class="tab-list {theme}">
    {#each tabs as tab, i (tab.id)}
      <TabHeader
        tabId={tab.id}
        fileName={tab.fileName}
        fileExtension={tab.fileExtension || ''}
        isActive={tab.id === activeTabId}
        {theme}
        {onTabClick}
        onTabKeydown={(event) => onTabKeydown(event, i)}
      />
    {/each}
  </div>
</div>
