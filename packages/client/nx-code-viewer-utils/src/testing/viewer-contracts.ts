import { describe, expect, it } from 'vitest';
import {
	computeDiff,
	escapeHtml,
	getDiffLinePrefix,
	parseCollapsedRanges,
	parseDiff,
	parseDiffCollapsedRanges,
	toSplitViewLines,
	type CodeViewerLanguage,
	type DiffCollapsedRange,
	type DiffLine,
	type DiffViewMode,
	type HighlightOptions,
	type LineRange,
} from '../index';
import { codeTextArb, fileArb, filePairArb, hunkBodyArb } from './arbitraries';
import { fc, SLOW_PROPERTY_RUNS } from './property';
import { textOfHtml } from './text';

// The rules every viewer package keeps. Each package runs them with its own
// render function, so the four frameworks are held to one statement and a
// difference between two of them fails in the one that is wrong.

/** A viewer on the page. */
export interface RenderedViewer<TProps> {
	readonly element: Element;
	/** Changes the inputs of the same component. */
	update(props: TProps): Promise<void>;
	unmount(): void;
}

export type RenderViewer<TProps> = (
	props: TProps
) => Promise<RenderedViewer<TProps>>;

export interface CodeViewerContractProps {
	readonly code: string;
	readonly language: 'plaintext';
	readonly highlightedLines: number[];
	readonly focusedLines: number[];
	readonly collapsedLines: LineRange[];
}

export interface DiffViewerContractProps {
	readonly diff: string;
	readonly oldCode: string;
	readonly newCode: string;
	readonly language: 'plaintext';
	readonly viewMode: DiffViewMode;
	readonly collapsedLines: DiffCollapsedRange[];
}

function textOf(element: Element | null): string {
	return element?.textContent ?? '';
}

function announcedCount(indicator: Element): string {
	return `${/\d+/.exec(indicator.getAttribute('aria-label') ?? '')?.[0]} hidden`;
}

async function withViewer<TProps>(
	render: RenderViewer<TProps>,
	props: TProps,
	check: (viewer: RenderedViewer<TProps>) => Promise<void> | void
): Promise<void> {
	const viewer = await render(props);
	try {
		await check(viewer);
	} finally {
		viewer.unmount();
	}
}

// ─── code viewer ─────────────────────────────────────────────────────────────

/**
 * Of 5000 samples 55 percent fold something, 74 percent mark a line, 74 percent
 * focus one, and 58 percent have more than five lines.
 */
const codePropsArb: fc.Arbitrary<CodeViewerContractProps> = fileArb
	.filter(code => code !== '')
	.chain(code => {
		const last = code.split('\n').length;
		const lineArb = fc.integer({ min: 1, max: last });
		return fc.record({
			code: fc.constant(code),
			language: fc.constant('plaintext' as const),
			highlightedLines: fc.uniqueArray(lineArb, { maxLength: 3 }),
			focusedLines: fc.uniqueArray(lineArb, { maxLength: 3 }),
			// Ranges end inside the code. What an indicator should say for a range
			// past the last line is an open decision: it counts the missing lines.
			collapsedLines: fc.array(fc.tuple(lineArb, lineArb), { maxLength: 2 }),
		});
	});

function expectedCodeRows(props: CodeViewerContractProps): string[] {
	const ranges = parseCollapsedRanges(props.collapsedLines);
	return props.code.split('\n').flatMap((text, index) => {
		const line = index + 1;
		const range = ranges.find(([start, end]) => line >= start && line <= end);
		if (range && line > range[0]) return [];
		const marks = [
			props.highlightedLines.includes(line) ? 'highlighted' : '',
			props.focusedLines.length > 0 && !props.focusedLines.includes(line)
				? 'unfocused'
				: '',
		].join(' ');
		const row = `${text}|${marks}`;
		return range ? [row, `${range[1] - range[0]} hidden`] : [row];
	});
}

function readCodeRows(root: Element): string[] {
	return [...root.querySelectorAll('code .line')]
		.filter(line => !line.classList.contains('collapsed-hidden'))
		.map(line =>
			line.classList.contains('nx-collapse-indicator')
				? announcedCount(line)
				: `${textOf(line)}|${['highlighted', 'unfocused']
						.map(name => (line.classList.contains(name) ? name : ''))
						.join(' ')}`
		);
}

function readNumberRows(root: Element): string[] {
	return [...root.querySelectorAll('.line-numbers-container .line-number')].map(
		row =>
			row.classList.contains('collapse-indicator')
				? announcedCount(row)
				: textOf(row).trim()
	);
}

function expectedNumberRows(props: CodeViewerContractProps): string[] {
	const ranges = parseCollapsedRanges(props.collapsedLines);
	return props.code.split('\n').flatMap((_, index) => {
		const line = index + 1;
		const range = ranges.find(([start, end]) => line >= start && line <= end);
		if (range && line > range[0]) return [];
		return range ? [`${line}`, `${range[1] - range[0]} hidden`] : [`${line}`];
	});
}

export function describeCodeViewerContract(
	render: RenderViewer<CodeViewerContractProps>
): void {
	describe('code viewer contract', () => {
		it('shows every line of the code or counts it in an indicator', () =>
			fc.assert(
				fc.asyncProperty(codePropsArb, props =>
					withViewer(render, props, ({ element }) => {
						expect(readCodeRows(element)).toEqual(expectedCodeRows(props));
						expect(readNumberRows(element)).toEqual(expectedNumberRows(props));
					})
				),
				{ numRuns: SLOW_PROPERTY_RUNS }
			));

		it('shows other inputs as a new viewer would', () =>
			fc.assert(
				fc.asyncProperty(codePropsArb, codePropsArb, (before, after) =>
					withViewer(render, before, async viewer => {
						await viewer.update(after);
						expect(readCodeRows(viewer.element)).toEqual(
							expectedCodeRows(after)
						);
						expect(readNumberRows(viewer.element)).toEqual(
							expectedNumberRows(after)
						);
					})
				),
				{ numRuns: SLOW_PROPERTY_RUNS }
			));
	});
}

// ─── diff viewer ─────────────────────────────────────────────────────────────

/** One changed line. Hunks of this shape share a header when they start alike. */
const changedLineArb: fc.Arbitrary<DiffLine[]> = fc
	.tuple(codeTextArb, codeTextArb)
	.map(([before, after]) => [
		{ type: 'removed', content: before },
		{ type: 'added', content: after },
	]);

/**
 * A patch of several files. Hunks often share a header, as one line changes at
 * the same place of several files do: in 25 percent of 5000 samples.
 */
const patchTextArb: fc.Arbitrary<string> = fc
	.array(
		fc.tuple(fc.constantFrom(1, 9), fc.oneof(changedLineArb, hunkBodyArb)),
		{
			minLength: 1,
			maxLength: 4,
		}
	)
	.map(hunks =>
		hunks
			.flatMap(([start, lines], index) => {
				const count = (other: DiffLine['type']): number =>
					lines.filter(line => line.type !== other).length;
				return [
					`--- a/${index}.ts`,
					`+++ b/${index}.ts`,
					`@@ -${start},${count('added')} +${start},${count('removed')} @@`,
					...lines.map(line => getDiffLinePrefix(line.type) + line.content),
				];
			})
			.join('\n')
	);

function diffHunks(props: {
	diff: string;
	oldCode: string;
	newCode: string;
}): readonly { header: string; lines: readonly DiffLine[] }[] {
	return props.diff
		? parseDiff(props.diff).hunks
		: computeDiff(props.oldCode, props.newCode).hunks;
}

/** Of 5000 samples 51 percent are split, 51 percent fold and 1 percent are equal files. */
const diffPropsArb: fc.Arbitrary<DiffViewerContractProps> = fc
	.oneof(
		filePairArb.map(([oldCode, newCode]) => ({ diff: '', oldCode, newCode })),
		patchTextArb.map(diff => ({ diff, oldCode: '', newCode: '' }))
	)
	.chain(source =>
		fc.constantFrom('unified' as const, 'split' as const).chain(viewMode => {
			// A row is a line in the unified view and a pair in the split view.
			const rows = diffHunks(source).reduce(
				(sum, { lines }) =>
					sum + (viewMode === 'split' ? toSplitViewLines(lines) : lines).length,
				0
			);
			const indexArb = fc.nat(Math.max(rows - 1, 0));
			return fc.record({
				diff: fc.constant(source.diff),
				oldCode: fc.constant(source.oldCode),
				newCode: fc.constant(source.newCode),
				language: fc.constant('plaintext' as const),
				viewMode: fc.constant(viewMode),
				collapsedLines: fc.array(
					fc.record({ startIndex: indexArb, endIndex: indexArb }),
					{ maxLength: 2 }
				),
			});
		})
	);

function describeLine(line: DiffLine | null, prefix: string): string {
	if (!line) return 'empty';
	return [
		line.type,
		line.oldLineNumber ?? '',
		line.newLineNumber ?? '',
		prefix,
		line.content,
	].join('|');
}

/** The rows of each pane: one pane when unified, left and right when split. */
function expectedPanes(props: DiffViewerContractProps): string[][] {
	const ranges = parseDiffCollapsedRanges(props.collapsedLines);
	const panes: string[][] = props.viewMode === 'split' ? [[], []] : [[]];
	let index = 0;

	const show = (cells: readonly string[]): void => {
		const at = index++;
		const range = ranges.find(
			({ startIndex, endIndex }) => at >= startIndex && at <= endIndex
		);
		if (range && at > range.startIndex) return;
		cells.forEach((cell, pane) => {
			panes[pane].push(cell);
			if (range) {
				panes[pane].push(`${range.endIndex - range.startIndex} hidden`);
			}
		});
	};

	for (const { header, lines } of diffHunks(props)) {
		for (const pane of panes) pane.push(header);
		if (props.viewMode === 'split') {
			for (const { left, right } of toSplitViewLines(lines)) {
				show([describeLine(left, ''), describeLine(right, '')]);
			}
		} else {
			for (const line of lines) {
				show([describeLine(line, getDiffLinePrefix(line.type))]);
			}
		}
	}
	return panes;
}

function readDiffRow(row: Element): string {
	if (row.classList.contains('empty-line')) return 'empty';
	if (row.classList.contains('diff-collapsed-indicator')) {
		return announcedCount(row);
	}
	const type = ['added', 'removed', 'unchanged'].find(name =>
		row.classList.contains(name)
	);
	return [
		type,
		textOf(row.querySelector('.line-number.old')).trim(),
		textOf(row.querySelector('.line-number.new')).trim(),
		textOf(row.querySelector('.prefix')),
		textOf(row.querySelector('.content')),
	].join('|');
}

function readPanes(root: Element, viewMode: DiffViewMode): string[][] {
	const rows = '.diff-line, .diff-collapsed-indicator, .empty-line';
	const panes =
		viewMode === 'split'
			? ['.split-pane.left', '.split-pane.right']
			: ['.hunk'];
	return panes.map(pane =>
		[...root.querySelectorAll('.hunk')].flatMap(hunk => [
			textOf(hunk.querySelector('.hunk-header')),
			...[
				...(pane === '.hunk'
					? hunk
					: hunk.querySelector(pane))!.querySelectorAll(rows),
			].map(readDiffRow),
		])
	);
}

export function describeDiffViewerContract(
	render: RenderViewer<DiffViewerContractProps>
): void {
	describe('diff viewer contract', () => {
		it('shows every line of the diff or counts it in an indicator', () =>
			fc.assert(
				fc.asyncProperty(diffPropsArb, props =>
					withViewer(render, props, ({ element }) => {
						expect(readPanes(element, props.viewMode)).toEqual(
							expectedPanes(props)
						);
					})
				),
				{ numRuns: SLOW_PROPERTY_RUNS }
			));

		it('shows other inputs as a new viewer would', () =>
			fc.assert(
				fc.asyncProperty(diffPropsArb, diffPropsArb, (before, after) =>
					withViewer(render, before, async viewer => {
						await viewer.update(after);
						expect(readPanes(viewer.element, after.viewMode)).toEqual(
							expectedPanes(after)
						);
					})
				),
				{ numRuns: SLOW_PROPERTY_RUNS }
			));
	});
}

// ─── highlighter ─────────────────────────────────────────────────────────────

export interface HighlighterContract {
	highlightLines(options: HighlightOptions): Promise<string[]>;
	/** The whole code as HTML, or null when it could not be highlighted. */
	highlight(options: HighlightOptions): Promise<string | null>;
	/** What stands in until the highlighted code is there. */
	fallback(code: string): string;
}

/** Small grammars, so the specs do not wait for a large one to load. */
const languageArb = fc.constantFrom<CodeViewerLanguage[]>(
	'plaintext',
	'json',
	'shell'
);

const highlightedCodeArb = fc
	.array(codeTextArb, { minLength: 1, maxLength: 6 })
	.map(lines => lines.join('\n'))
	.filter(code => code !== '');

function textOfLines(html: string): string[] {
	return html
		.split('<span class="line">')
		.slice(1)
		.map(line => textOfHtml(line).replace(/\n$/, ''));
}

export function describeHighlighterContract(
	create: () => HighlighterContract
): void {
	describe('highlighter contract', () => {
		it('keeps the text of every line, in every form of the output', () =>
			fc.assert(
				fc.asyncProperty(
					highlightedCodeArb,
					languageArb,
					fc.constantFrom('dark' as const, 'light' as const),
					async (code, language, theme) => {
						const highlighter = create();
						const options = { code, language, theme };
						const lines = code.split('\n');
						const highlighted = await highlighter.highlightLines(options);
						expect(highlighted.map(textOfHtml)).toEqual(lines);
						expect(
							textOfLines((await highlighter.highlight(options)) ?? '')
						).toEqual(lines);
						expect(textOfLines(highlighter.fallback(code))).toEqual(lines);
					}
				),
				{ numRuns: SLOW_PROPERTY_RUNS }
			));

		it('gives the plain lines for an unknown language or a stopped run', async () => {
			const code = 'a < b\n"c"';
			const plain = code.split('\n').map(escapeHtml);
			const highlighter = create();
			const stopped = new AbortController();
			stopped.abort();

			expect(
				await highlighter.highlightLines({
					code,
					language: 'no-such-language' as CodeViewerLanguage,
					theme: 'dark',
				})
			).toEqual(plain);
			expect(
				await highlighter.highlightLines({
					code,
					language: 'json',
					theme: 'dark',
					signal: stopped.signal,
				})
			).toEqual(plain);
		});
	});
}
