import { describe, expect, it } from 'vitest';
import type { ReferenceConfig } from '../types';
import { codeTextArb, fc, textOfHtml } from '../../testing';
import { escapeHtml } from './html.utils';
import { processReferences } from './reference.utils';

/** A token as the highlighter writes it: bare, in a span, or in two spans. */
interface Token {
	readonly text: string;
	readonly wrap: 'none' | 'span' | 'nested';
	readonly numeric: boolean;
}

const tokenArb: fc.Arbitrary<Token> = fc.record({
	text: codeTextArb,
	wrap: fc.constantFrom('none', 'span', 'nested'),
	numeric: fc.boolean(),
});

const linesArb = fc.array(fc.array(tokenArb, { maxLength: 5, size: 'max' }), {
	minLength: 1,
	maxLength: 4,
});

function writeToken({ text, wrap, numeric }: Token): string {
	// Shiki writes numeric entities, the fallback for plain text named ones.
	const html = numeric
		? text.replace(/&/g, '&#x26;').replace(/</g, '&#x3C;')
		: escapeHtml(text);
	if (wrap === 'none') return html;
	const span = `<span style="color:#81A1C1">${html}</span>`;
	return wrap === 'span' ? span : `<span class="group">${span}</span>`;
}

function writeHtml(lines: readonly (readonly Token[])[]): string {
	return lines
		.map(line => `<span class="line">${line.map(writeToken).join('')}</span>`)
		.join('\n');
}

/**
 * Of 5000 pairs of lines and references 78 percent find something, 36 percent
 * three or more, 19 percent a match over several tokens, 34 percent a match
 * with an HTML character, and 22 percent a link that is blocked.
 */
const referencesArb: fc.Arbitrary<ReferenceConfig[]> = fc.array(
	fc.record({
		textMatch: fc
			.tuple(
				fc.constantFrom(
					'User',
					'a',
					'a+User',
					'[<&"]',
					'(x)(1)?',
					' +',
					'.+',
					'x*'
				),
				fc.constantFrom('g', '', 'gi')
			)
			.map(([source, flags]) => new RegExp(source, flags)),
		type: fc.constantFrom(
			'link' as const,
			'info' as const,
			['link', 'info'] as const
		),
		link: fc.constantFrom(
			'https://x.dev/$1?a=1&b="2"',
			'https://x.dev/',
			'javascript:alert(1)'
		),
		cssClass: fc.constantFrom(undefined, 'mine', '"><img src=x>'),
	}),
	{ minLength: 1, maxLength: 3 }
);

/** The elements of the references in a line, by id, with their text joined. */
function shownReferences(html: string): Map<string, string> {
	const shown = new Map<string, string>();
	for (const [, , id, inner] of html.matchAll(
		/<(a|span) class="nx-ref[^>]*data-ref-id="([^"]*)"[^>]*>([^<]*)<\/\1>/g
	)) {
		shown.set(id, (shown.get(id) ?? '') + textOfHtml(inner));
	}
	return shown;
}

function linesOf(html: string): string[] {
	return html.split('<span class="line">').slice(1);
}

describe('processReferences properties', () => {
	it('keeps the text of every line', () => {
		fc.assert(
			fc.property(linesArb, referencesArb, (lines, references) => {
				const { html } = processReferences(writeHtml(lines), references);
				expect(linesOf(html).map(textOfHtml)).toEqual(
					lines.map(line => line.map(token => token.text).join(''))
				);
			})
		);
	});

	it('shows each reference on its line, around the text it matched', () => {
		fc.assert(
			fc.property(linesArb, referencesArb, (lines, references) => {
				const result = processReferences(writeHtml(lines), references);
				const shown = linesOf(result.html).map(shownReferences);
				for (const [id, reference] of result.processedReferences) {
					expect(shown[reference.lineNumber - 1].get(id)).toBe(
						reference.matchedText
					);
				}
				expect(shown.reduce((sum, line) => sum + line.size, 0)).toBe(
					result.processedReferences.size
				);
			})
		);
	});

	it('finds what matchAll finds, with the same groups', () => {
		fc.assert(
			fc.property(
				linesArb,
				fc.constantFrom(
					/User/g,
					/(a)|(x)/g,
					/x*/g,
					/[<&]/g,
					/(\w+)(?=<)/g,
					/(?<=&)(\w)(\w)?/g
				),
				(lines, textMatch) => {
					const result = processReferences(writeHtml(lines), [
						{ textMatch, type: 'info' },
					]);
					const found = [...result.processedReferences.values()].map(
						reference => [
							reference.lineNumber,
							reference.matchedText,
							reference.captureGroups,
						]
					);
					expect(found).toEqual(
						lines.flatMap((line, index) => {
							const text = line.map(token => token.text).join('');
							// A blank line holds nothing to refer to.
							if (!text.trim()) return [];
							// An empty match has no text to wrap.
							return [...text.matchAll(textMatch)]
								.filter(match => match[0] !== '')
								.map(match => [index + 1, match[0], match.slice(1)]);
						})
					);
				}
			)
		);
	});

	it('gives the same result in any order of patterns that share no text', () => {
		const references: ReferenceConfig[] = [
			{ textMatch: /User/g, type: 'info' },
			{ textMatch: /[<&"]/g, type: 'info', cssClass: 'mark' },
			{ textMatch: /x1?/g, type: 'link', link: 'https://x.dev/' },
		];
		const withoutIds = (html: string): string =>
			html.replace(/data-ref-id="[^"]*"/g, '');
		fc.assert(
			fc.property(
				linesArb,
				fc.shuffledSubarray(references, { minLength: references.length }),
				(lines, shuffled) => {
					const html = writeHtml(lines);
					expect(withoutIds(processReferences(html, shuffled).html)).toBe(
						withoutIds(processReferences(html, references).html)
					);
				}
			)
		);
	});

	it('writes no tag or attribute that a reference brought along', () => {
		fc.assert(
			fc.property(linesArb, referencesArb, (lines, references) => {
				const { html } = processReferences(writeHtml(lines), references);
				const tags = html.match(/<[^>]*>/g) ?? [];
				for (const tag of tags) {
					expect(tag).toMatch(
						/^(<\/(a|span)>|<span (class="(line|group)"|style="color:#81A1C1")>|<(a|span) class="nx-ref[^"<>]*"( href="(https:\/\/x\.dev\/[^"<>]*|#blocked)" target="_blank" rel="noopener noreferrer")? data-ref-id="[\w-]+" data-ref-types="[a-z,]+">)$/
					);
				}
			})
		);
	});
});
