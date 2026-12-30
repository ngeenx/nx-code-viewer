/**
 * The tab a key leads to in a tablist, or null for a key that does not move.
 */
export function getTabIndexForKey(
	key: string,
	currentIndex: number,
	tabCount: number
): number | null {
	switch (key) {
		case 'ArrowLeft':
			return currentIndex > 0 ? currentIndex - 1 : tabCount - 1;
		case 'ArrowRight':
			return currentIndex < tabCount - 1 ? currentIndex + 1 : 0;
		case 'Home':
			return 0;
		case 'End':
			return tabCount - 1;
		default:
			return null;
	}
}

/**
 * Moves the focus to another tab of the tablist that holds the given tab.
 * Without it the focus stays on a tab that just left the tab order.
 */
export function focusTab(tab: EventTarget | null, index: number): void {
	if (!(tab instanceof Element)) return;
	tab
		.closest('[role="tablist"]')
		?.querySelectorAll<HTMLElement>('[role="tab"]')
		[index]?.focus();
}
