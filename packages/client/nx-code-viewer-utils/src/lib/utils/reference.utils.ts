import type {
	ReferenceConfig,
	ProcessedReference,
	ReferenceType,
	ReferenceLinkTarget,
} from '../types';

export interface ReferenceProcessingResult {
	readonly html: string;
	readonly processedReferences: Map<string, ProcessedReference>;
}

interface TextMatch {
	readonly start: number;
	readonly end: number;
	readonly text: string;
	readonly groups: readonly string[];
	readonly config: ReferenceConfig;
}

interface HtmlToken {
	readonly html: string;
	readonly text: string;
	readonly textStart: number;
	readonly textEnd: number;
}

const MAX_MATCHES_PER_LINE = 1000;

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
	lt: '<',
	gt: '>',
	amp: '&',
	quot: '"',
	apos: "'",
	nbsp: ' ',
};

/**
 * Decodes in one pass, so `&amp;lt;` becomes `&lt;` and not `<`. Shiki writes
 * `<` and `&` as the numeric entities `&#x3C;` and `&#x26;`.
 */
function decodeHtmlEntities(html: string): string {
	return html.replace(
		/&(?:#x([\da-f]+)|#(\d+)|(lt|gt|amp|quot|apos|nbsp));/gi,
		(entity, hex?: string, decimal?: string, name?: string) => {
			if (name) return NAMED_ENTITIES[name.toLowerCase()];
			const code = hex ? parseInt(hex, 16) : parseInt(decimal ?? '', 10);
			return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
		}
	);
}

function encodeHtmlEntities(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function sanitizeUrl(url: string): string {
	try {
		const parsed = new URL(url);
		if (!['https:', 'http:'].includes(parsed.protocol)) return '#blocked';
	} catch {
		return '#blocked';
	}
	return url;
}

function sanitizeTarget(target: ReferenceLinkTarget): ReferenceLinkTarget {
	const allowed: readonly ReferenceLinkTarget[] = [
		'_blank',
		'_self',
		'_parent',
		'_top',
	];
	return allowed.includes(target) ? target : '_blank';
}

function normalizeTypes(
	type: ReferenceConfig['type']
): readonly ReferenceType[] {
	if (Array.isArray(type)) return type as readonly ReferenceType[];
	return [type] as readonly ReferenceType[];
}

/**
 * Fills `$1`, `$2` and so on in one pass, so a captured `$2` is not filled
 * again. As in String.replace, a group that did not match gives an empty
 * string and a number without a group stays as written.
 */
function resolveLink(
	template: string,
	groups: readonly (string | undefined)[]
): string {
	return template.replace(
		/\$(\d)(\d?)/g,
		(text, first: string, second: string) => {
			const both = Number(first + second);
			if (both >= 1 && both <= groups.length) return groups[both - 1] ?? '';
			const one = Number(first);
			if (one >= 1 && one <= groups.length)
				return (groups[one - 1] ?? '') + second;
			return text;
		}
	);
}

function extractLines(html: string): string[] {
	const lines: string[] = [];
	const lineStartMarker = '<span class="line">';
	const lineEndMarker = '</span>';

	let currentPos = 0;
	while (currentPos < html.length) {
		const lineStart = html.indexOf(lineStartMarker, currentPos);
		if (lineStart === -1) break;

		const contentStart = lineStart + lineStartMarker.length;
		let depth = 1;
		let searchPos = contentStart;
		let contentEnd = -1;

		while (searchPos < html.length && depth > 0) {
			const nextOpen = html.indexOf('<span', searchPos);
			const nextClose = html.indexOf('</span>', searchPos);

			if (nextClose === -1) break;

			if (nextOpen !== -1 && nextOpen < nextClose) {
				depth++;
				searchPos = nextOpen + 5;
			} else {
				depth--;
				if (depth === 0) contentEnd = nextClose;
				searchPos = nextClose + 7;
			}
		}

		if (contentEnd !== -1) {
			lines.push(html.slice(contentStart, contentEnd));
			currentPos = contentEnd + lineEndMarker.length;
		} else {
			break;
		}
	}

	if (lines.length === 0 && html.trim()) lines.push(html);
	return lines;
}

function tokenizeLine(lineHtml: string): HtmlToken[] {
	const tokens: HtmlToken[] = [];
	let textPosition = 0;
	let pos = 0;

	while (pos < lineHtml.length) {
		if (lineHtml[pos] === '<') {
			const tagEnd = lineHtml.indexOf('>', pos);
			if (tagEnd === -1) break;

			const tag = lineHtml.slice(pos, tagEnd + 1);
			const isClosingTag = tag.startsWith('</');
			const isSelfClosing = tag.endsWith('/>');

			if (!isClosingTag && !isSelfClosing && tag.startsWith('<span')) {
				const contentStart = tagEnd + 1;
				const closingTag = '</span>';

				let depth = 1;
				let searchPos = contentStart;
				let contentEnd = -1;

				while (searchPos < lineHtml.length && depth > 0) {
					const nextOpen = lineHtml.indexOf('<span', searchPos);
					const nextClose = lineHtml.indexOf(closingTag, searchPos);

					if (nextClose === -1) break;

					if (nextOpen !== -1 && nextOpen < nextClose) {
						depth++;
						searchPos = nextOpen + 5;
					} else {
						depth--;
						if (depth === 0) contentEnd = nextClose;
						searchPos = nextClose + closingTag.length;
					}
				}

				if (contentEnd !== -1) {
					const innerContent = lineHtml.slice(contentStart, contentEnd);
					const fullHtml = lineHtml.slice(pos, contentEnd + closingTag.length);

					if (innerContent.includes('<span')) {
						const nestedTokens = tokenizeLine(innerContent);
						for (const nested of nestedTokens) {
							tokens.push({
								html: nested.html,
								text: nested.text,
								textStart: textPosition + nested.textStart,
								textEnd: textPosition + nested.textEnd,
							});
						}
						textPosition += nestedTokens.reduce(
							(sum, t) => sum + t.text.length,
							0
						);
					} else {
						const text = decodeHtmlEntities(innerContent);
						tokens.push({
							html: fullHtml,
							text,
							textStart: textPosition,
							textEnd: textPosition + text.length,
						});
						textPosition += text.length;
					}

					pos = contentEnd + closingTag.length;
					continue;
				}
			}

			pos = tagEnd + 1;
		} else {
			let textEnd = lineHtml.indexOf('<', pos);
			if (textEnd === -1) textEnd = lineHtml.length;

			if (textEnd > pos) {
				const rawText = lineHtml.slice(pos, textEnd);
				const text = decodeHtmlEntities(rawText);
				tokens.push({
					html: rawText,
					text,
					textStart: textPosition,
					textEnd: textPosition + text.length,
				});
				textPosition += text.length;
			}
			pos = textEnd;
		}
	}

	return tokens;
}

function findMatches(
	plainText: string,
	references: readonly ReferenceConfig[]
): TextMatch[] {
	const allMatches: TextMatch[] = [];

	for (const config of references) {
		const regex = new RegExp(config.textMatch.source, config.textMatch.flags);
		let match: RegExpExecArray | null;
		let matchCount = 0;

		while (
			(match = regex.exec(plainText)) !== null &&
			matchCount++ < MAX_MATCHES_PER_LINE
		) {
			// An empty match has no text to wrap.
			if (match[0].length > 0) {
				allMatches.push({
					start: match.index,
					end: match.index + match[0].length,
					text: match[0],
					groups: match.slice(1),
					config,
				});
			}
			// Without the global flag, exec finds the first match again and again.
			if (!regex.global) break;
			if (match[0].length === 0) regex.lastIndex++;
		}
	}

	allMatches.sort((a, b) => a.start - b.start);

	const nonOverlapping: TextMatch[] = [];
	let lastEnd = -1;

	for (const match of allMatches) {
		if (match.start >= lastEnd) {
			nonOverlapping.push(match);
			lastEnd = match.end;
		}
	}

	return nonOverlapping;
}

function createProcessedReference(
	match: TextMatch,
	lineNumber: number,
	processedReferences: Map<string, ProcessedReference>
): ProcessedReference {
	const id = `ref-${crypto.randomUUID()}`;
	const config = match.config;

	const captureGroups = config.linkMatch
		? (new RegExp(
				config.linkMatch.source,
				config.linkMatch.flags.replace('g', '')
			)
				.exec(match.text)
				?.slice(1) ?? [])
		: match.groups;

	const types = normalizeTypes(config.type);
	let resolvedLink: string | undefined;
	if (types.includes('link') && config.link) {
		resolvedLink = sanitizeUrl(resolveLink(config.link, captureGroups));
	}

	const processed: ProcessedReference = {
		id,
		matchedText: match.text,
		captureGroups,
		resolvedLink,
		target: config.target ?? '_blank',
		types,
		content: config.content,
		cssClass: config.cssClass,
		lineNumber,
		handle: config.handle,
	};

	processedReferences.set(id, processed);
	return processed;
}

function createReferenceElement(
	displayText: string,
	ref: ProcessedReference
): string {
	const cssClasses = ['nx-ref'];
	if (ref.types.includes('link')) cssClasses.push('nx-ref-link');
	if (ref.types.includes('info')) cssClasses.push('nx-ref-info');
	if (ref.cssClass) cssClasses.push(encodeHtmlEntities(ref.cssClass));

	const classAttr = cssClasses.join(' ');
	const dataAttrs = `data-ref-id="${ref.id}" data-ref-types="${ref.types.join(',')}"`;
	const encodedText = encodeHtmlEntities(displayText);

	if (ref.types.includes('link') && ref.resolvedLink) {
		const href = encodeHtmlEntities(ref.resolvedLink);
		const target = sanitizeTarget(ref.target);
		return `<a class="${classAttr}" href="${href}" target="${target}" rel="noopener noreferrer" ${dataAttrs}>${encodedText}</a>`;
	}

	return `<span class="${classAttr}" ${dataAttrs}>${encodedText}</span>`;
}

function wrapTextWithReferences(
	text: string,
	textOffset: number,
	matches: TextMatch[],
	startMatchIndex: number,
	matchToProcessed: Map<number, ProcessedReference>,
	encodeText: (text: string) => string
): string {
	const result: string[] = [];
	let pos = 0;

	for (let i = startMatchIndex; i < matches.length; i++) {
		const match = matches[i];
		const relativeStart = match.start - textOffset;
		const relativeEnd = match.end - textOffset;

		if (relativeEnd <= 0) continue;
		if (relativeStart >= text.length) break;

		if (relativeStart > pos) {
			result.push(encodeText(text.slice(pos, Math.max(pos, relativeStart))));
		}

		const matchStart = Math.max(0, relativeStart);
		const matchEnd = Math.min(text.length, relativeEnd);
		const matchedText = text.slice(matchStart, matchEnd);

		const processed = matchToProcessed.get(i);
		if (processed && matchedText) {
			result.push(createReferenceElement(matchedText, processed));
		} else if (matchedText) {
			result.push(encodeText(matchedText));
		}

		pos = matchEnd;
	}

	if (pos < text.length) {
		result.push(encodeText(text.slice(pos)));
	}

	return result.join('');
}

function processTokenWithMatches(
	token: HtmlToken,
	matches: TextMatch[],
	startMatchIndex: number,
	matchToProcessed: Map<number, ProcessedReference>
): string {
	const spanMatch = token.html.match(/^<span[^>]*>([\s\S]*)<\/span>$/);

	if (!spanMatch) {
		return wrapTextWithReferences(
			token.text,
			token.textStart,
			matches,
			startMatchIndex,
			matchToProcessed,
			encodeHtmlEntities
		);
	}

	const openTagMatch = token.html.match(/^(<span[^>]*>)/);
	const openTag = openTagMatch ? openTagMatch[1] : '<span>';

	const wrappedContent = wrapTextWithReferences(
		token.text,
		token.textStart,
		matches,
		startMatchIndex,
		matchToProcessed,
		encodeHtmlEntities
	);

	return `${openTag}${wrappedContent}</span>`;
}

function injectReferences(
	tokens: HtmlToken[],
	matches: TextMatch[],
	lineNumber: number,
	processedReferences: Map<string, ProcessedReference>
): string {
	if (tokens.length === 0 || matches.length === 0) {
		return tokens.map(t => t.html).join('');
	}

	const matchToProcessed = new Map<number, ProcessedReference>();
	for (let i = 0; i < matches.length; i++) {
		matchToProcessed.set(
			i,
			createProcessedReference(matches[i], lineNumber, processedReferences)
		);
	}

	const result: string[] = [];
	let matchIndex = 0;
	let currentMatch = matches[matchIndex];

	for (const token of tokens) {
		if (!currentMatch || token.textEnd <= currentMatch.start) {
			result.push(token.html);
			continue;
		}

		if (token.textStart >= currentMatch.end) {
			while (currentMatch && token.textStart >= currentMatch.end) {
				matchIndex++;
				currentMatch = matches[matchIndex];
			}
			if (!currentMatch || token.textEnd <= currentMatch.start) {
				result.push(token.html);
				continue;
			}
		}

		result.push(
			processTokenWithMatches(token, matches, matchIndex, matchToProcessed)
		);

		while (currentMatch && currentMatch.end <= token.textEnd) {
			matchIndex++;
			currentMatch = matches[matchIndex];
		}
	}

	return result.join('');
}

function processLine(
	lineHtml: string,
	references: readonly ReferenceConfig[],
	lineNumber: number,
	processedReferences: Map<string, ProcessedReference>
): string {
	const tokens = tokenizeLine(lineHtml);
	const plainText = tokens.map(t => t.text).join('');

	if (!plainText.trim()) return lineHtml;

	const matches = findMatches(plainText, references);
	if (matches.length === 0) return lineHtml;

	return injectReferences(tokens, matches, lineNumber, processedReferences);
}

/**
 * Wraps what the references match in links and info elements, and keeps the
 * highlighting of Shiki around them.
 *
 * @param html - Shiki HTML without the pre and code wrapper
 */
export function processReferences(
	html: string,
	references: readonly ReferenceConfig[]
): ReferenceProcessingResult {
	if (!html || references.length === 0) {
		return { html, processedReferences: new Map() };
	}

	const processedReferences = new Map<string, ProcessedReference>();
	const lines = extractLines(html);
	const processedLines: string[] = [];

	for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
		processedLines.push(
			processLine(
				lines[lineIndex],
				references,
				lineIndex + 1,
				processedReferences
			)
		);
	}

	const resultHtml = processedLines
		.map(line => `<span class="line">${line}</span>`)
		.join('');
	return { html: resultHtml, processedReferences };
}
