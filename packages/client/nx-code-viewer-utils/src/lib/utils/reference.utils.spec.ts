// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { ReferenceConfig } from '../types';
import { codeToHtml } from './highlight.runtime';
import { extractCodeContent } from './html.utils';
import { processReferences } from './reference.utils';

function link(config: Partial<ReferenceConfig>): ReferenceConfig {
	return {
		textMatch: /User/g,
		type: 'link',
		link: 'https://x.dev/$1',
		...config,
	};
}

function render(html: string): HTMLElement {
	const element = document.createElement('code');
	element.innerHTML = html;
	return element;
}

describe('processReferences', () => {
	it('shows the code as it was written around a reference', async () => {
		const code = `const a: Array<User> = b && c["&lt;"] || 'x';`;

		for (const lang of ['typescript', 'plaintext']) {
			const html = await codeToHtml(code, { lang, theme: 'nord' });
			const result = processReferences(extractCodeContent(html), [link({})]);

			expect(render(result.html).textContent).toBe(code);
			expect(render(result.html).querySelector('a')?.textContent).toBe('User');
		}
	});

	it('matches a pattern that spans special characters', async () => {
		const html = await codeToHtml('Array<User>', {
			lang: 'plaintext',
			theme: 'nord',
		});
		const result = processReferences(extractCodeContent(html), [
			link({ textMatch: /Array<(\w+)>/g }),
		]);

		const reference = [...result.processedReferences.values()][0];
		expect(reference.matchedText).toBe('Array<User>');
		expect(reference.resolvedLink).toBe('https://x.dev/User');
	});

	it.each([
		[
			'a group that did not match',
			/(User)|(Other)/,
			'https://x.dev/$1/$2',
			'https://x.dev/User/',
		],
		[
			'a number without a group',
			/(User)/,
			'https://x.dev/$1/$2',
			'https://x.dev/User/$2',
		],
		[
			'a digit after a group',
			/(User)/,
			'https://x.dev/$12',
			'https://x.dev/User2',
		],
	])('fills the link with %s', (_, linkMatch, template, expected) => {
		const result = processReferences('<span class="line">User</span>', [
			link({ linkMatch, link: template }),
		]);

		expect([...result.processedReferences.values()][0].resolvedLink).toBe(
			expected
		);
	});

	it('does not fill a captured text again', () => {
		const result = processReferences('<span class="line">$2-b</span>', [
			link({ textMatch: /(\$2)-(b)/g, link: 'https://x.dev/$1/$2' }),
		]);

		expect([...result.processedReferences.values()][0].resolvedLink).toBe(
			'https://x.dev/$2/b'
		);
	});

	it('keeps a class name inside its attribute', () => {
		const result = processReferences('<span class="line">User</span>', [
			link({ cssClass: 'x" onmouseover="alert(1)' }),
		]);

		expect(
			render(result.html).querySelector('a')?.hasAttribute('onmouseover')
		).toBe(false);
	});

	it('takes the first match of a pattern without the global flag', () => {
		const result = processReferences('<span class="line">User User</span>', [
			link({ textMatch: /User/ }),
		]);

		expect(result.processedReferences.size).toBe(1);
	});

	it('blocks a link that is not http', () => {
		const result = processReferences('<span class="line">User</span>', [
			link({ link: 'javascript:alert(1)' }),
		]);

		expect(render(result.html).querySelector('a')?.getAttribute('href')).toBe(
			'#blocked'
		);
	});
});
