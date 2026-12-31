import { describe, expect, it } from 'vitest';
import { getTabIndexForKey } from './tab.utils';

describe('getTabIndexForKey', () => {
	it('goes around the ends of the tablist', () => {
		expect(getTabIndexForKey('ArrowLeft', 0, 3)).toBe(2);
		expect(getTabIndexForKey('ArrowRight', 2, 3)).toBe(0);
	});

	it('jumps to the first and the last tab', () => {
		expect(getTabIndexForKey('Home', 1, 3)).toBe(0);
		expect(getTabIndexForKey('End', 1, 3)).toBe(2);
	});

	it('leaves other keys alone', () => {
		expect(getTabIndexForKey('Enter', 1, 3)).toBeNull();
		expect(getTabIndexForKey('ArrowDown', 1, 3)).toBeNull();
	});
});
