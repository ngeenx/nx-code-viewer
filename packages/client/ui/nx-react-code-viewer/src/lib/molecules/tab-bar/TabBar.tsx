import { memo, useCallback } from 'react';
import {
  focusTab,
  getTabIndexForKey,
  type CodeViewerTheme,
  type MultiCodeViewerTabItem,
} from '@ngeenx/nx-code-viewer-utils';
import { TabHeader } from '../../atoms/tab-header';

interface TabBarProps {
  tabs: readonly MultiCodeViewerTabItem[];
  activeTabId: string;
  theme?: CodeViewerTheme;
  onTabChange?: (tabId: string) => void;
}

export const TabBar = memo(function TabBar({
  tabs,
  activeTabId,
  theme = 'dark',
  onTabChange,
}: TabBarProps) {
  const handleTabClick = useCallback((tabId: string) => {
    if (tabId !== activeTabId) {
      onTabChange?.(tabId);
    }
  }, [activeTabId, onTabChange]);

  const handleTabKeydown = useCallback((event: React.KeyboardEvent, currentIndex: number) => {
    const newIndex = getTabIndexForKey(
      event.key,
      currentIndex,
      tabs.length
    );

    if (newIndex !== null) {
      event.preventDefault();
      onTabChange?.(tabs[newIndex].id);
      focusTab(event.target, newIndex);
    }
  }, [tabs, onTabChange]);

  return (
    <div className="nx-tab-bar">
      <div role="tablist" className={`tab-list ${theme}`}>
        {tabs.map((tab, i) => (
          <TabHeader
            key={tab.id}
            tabId={tab.id}
            fileName={tab.fileName}
            fileExtension={tab.fileExtension || ''}
            isActive={tab.id === activeTabId}
            theme={theme}
            onTabClick={handleTabClick}
            onTabKeydown={(e) => handleTabKeydown(e, i)}
          />
        ))}
      </div>
    </div>
  );
});
