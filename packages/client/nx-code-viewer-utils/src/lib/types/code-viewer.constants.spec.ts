import { describe, expect, it } from 'vitest';
import { resolveShikiTheme } from './code-viewer.constants';

describe('resolveShikiTheme', () => {
	const pair = { dark: 'nord', light: 'min-light' } as const;

	it('pins the one theme in both modes, over a pair', () => {
		expect(resolveShikiTheme('dark', 'dracula', pair)).toBe('dracula');
		expect(resolveShikiTheme('light', 'dracula', pair)).toBe('dracula');
	});

	it('takes the theme of the mode from a pair', () => {
		expect(resolveShikiTheme('dark', undefined, pair)).toBe('nord');
		expect(resolveShikiTheme('light', undefined, pair)).toBe('min-light');
	});

	it('fills a missing half of a pair with the built in theme', () => {
		expect(resolveShikiTheme('light', undefined, { dark: 'nord' })).toBe(
			'github-light'
		);
		expect(resolveShikiTheme('dark', undefined, { light: 'min-light' })).toBe(
			'github-dark'
		);
		expect(resolveShikiTheme('light')).toBe('github-light');
	});
});
