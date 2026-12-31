import { describe, expect, it } from 'vitest';
import { codeTextArb, decodeHtml, fc, fileArb } from '../../testing';
import {
	countLines,
	escapeHtml,
	extractCodeContent,
	formatLineNumber,
	generateLineNumbers,
} from './html.utils';

describe('html utils properties', () => {
	it('escapes to HTML that shows the text again and opens nothing', () => {
		fc.assert(
			fc.property(
				fc.oneof(codeTextArb, fc.string({ unit: 'grapheme' })),
				text => {
					const html = escapeHtml(text);
					expect(html).not.toMatch(/[<>"']/);
					expect(decodeHtml(html)).toBe(text);
				}
			)
		);
	});

	it('takes the content out of the wrapper, whatever the lines hold', () => {
		fc.assert(
			fc.property(fileArb, code => {
				const content = code
					.split('\n')
					.map(line => `<span class="line">${escapeHtml(line)}</span>`)
					.join('\n');
				expect(
					extractCodeContent(
						`<pre class="shiki" tabindex="0"><code>${content}</code></pre>`
					)
				).toBe(content);
			})
		);
	});

	it('gives every line of a code one number, all of one width', () => {
		fc.assert(
			fc.property(
				fc.array(codeTextArb, { maxLength: 120, size: 'max' }),
				lines => {
					const code = lines.join('\n');
					const count = countLines(code);
					const labels = generateLineNumbers(count).map(number =>
						formatLineNumber(number, count)
					);
					expect(labels.map(Number)).toEqual(
						code === '' ? [] : lines.map((_, index) => index + 1)
					);
					expect(new Set(labels.map(label => label.length)).size).toBe(
						code === '' ? 0 : 1
					);
				}
			)
		);
	});
});
