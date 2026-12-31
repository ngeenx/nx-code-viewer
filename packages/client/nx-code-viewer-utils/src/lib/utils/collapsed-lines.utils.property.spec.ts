import { describe, expect, it } from 'vitest';
import type { LineRange } from '../types';
import { fc } from '../../testing';
import {
	createCollapsedRangesState,
	createDiffCollapsedRangesState,
	diffRangeToKey,
	isDiffLineInCollapsedRange,
	isLineInCollapsedRange,
	parseCollapsedRanges,
	parseDiffCollapsedRanges,
	rangeToKey,
} from './collapsed-lines.utils';

const LAST_LINE = 24;

/**
 * Mostly short ranges, so several stay apart after the merge. Of 5000 samples
 * 47 percent keep two or more, 41 percent hold ranges that merge, 66 percent a
 * reversed one and 51 percent one that is not valid.
 */
const rangesArb: fc.Arbitrary<LineRange[]> = fc.array(
	fc
		.tuple(
			fc.integer({ min: -1, max: LAST_LINE }),
			fc.oneof(
				{ weight: 5, arbitrary: fc.integer({ min: -3, max: 3 }) },
				{ weight: 1, arbitrary: fc.integer({ min: -12, max: 12 }) }
			)
		)
		.map(([start, length]) => [start, Math.min(start + length, LAST_LINE)]),
	{ maxLength: 6, size: 'max' }
);

function linesFrom(first: number): number[] {
	return Array.from({ length: LAST_LINE - first + 1 }, (_, i) => first + i);
}

/** The lines the input names, read straight from the rule for a valid range. */
function namedLines(ranges: readonly LineRange[], first: number): number[] {
	const valid = ranges.filter(([a, b]) => a >= first && b >= first && a !== b);
	return linesFrom(first).filter(line =>
		valid.some(([a, b]) => line >= Math.min(a, b) && line <= Math.max(a, b))
	);
}

interface Info {
	readonly isCollapsed: boolean;
	readonly isFirstLine: boolean;
	readonly hiddenCount: number;
}

/**
 * What a reader needs from a fold: the closed ranges are folded and the open
 * ones are not, and the indicators name as many lines as are hidden.
 */
function expectIndicatorsForHiddenLines(
	lines: readonly number[],
	closed: readonly number[],
	infoOf: (line: number) => Info
): void {
	const infos = lines.map(infoOf);
	expect(lines.filter((_, index) => infos[index].isCollapsed)).toEqual(closed);
	const hidden = infos.filter(info => info.isCollapsed && !info.isFirstLine);
	const announced = infos
		.filter(info => info.isFirstLine)
		.reduce((sum, info) => sum + info.hiddenCount, 0);
	expect(announced).toBe(hidden.length);
}

describe('collapsed lines of code, properties', () => {
	it('folds exactly the lines the ranges name', () => {
		fc.assert(
			fc.property(rangesArb, ranges => {
				const states = createCollapsedRangesState(parseCollapsedRanges(ranges));
				const folded = linesFrom(1).filter(
					line => isLineInCollapsedRange(line, states).isCollapsed
				);
				expect(folded).toEqual(namedLines(ranges, 1));
			})
		);
	});

	it('gives ranges in order that neither touch nor overlap', () => {
		fc.assert(
			fc.property(rangesArb, input => {
				const ranges = parseCollapsedRanges(input);
				for (const [start, end] of ranges) expect(start).toBeLessThan(end);
				for (let i = 1; i < ranges.length; i++) {
					expect(ranges[i][0]).toBeGreaterThan(ranges[i - 1][1] + 1);
				}
			})
		);
	});

	it('changes nothing when the parsed ranges are parsed again', () => {
		fc.assert(
			fc.property(rangesArb, input => {
				const ranges = parseCollapsedRanges(input);
				expect(parseCollapsedRanges(ranges)).toEqual(ranges);
			})
		);
	});

	it('hides no line without an indicator, whichever ranges are open', () => {
		fc.assert(
			fc.property(rangesArb, fc.infiniteStream(fc.boolean()), (input, open) => {
				const states = createCollapsedRangesState(parseCollapsedRanges(input));
				for (const [key, state] of states) {
					const isExpanded = open.next().value;
					states.set(key, { ...state, isExpanded });
					expect(rangeToKey(state.range)).toBe(key);
				}
				const closed = [...states.values()].flatMap(({ range, isExpanded }) =>
					isExpanded ? [] : [range]
				);
				expectIndicatorsForHiddenLines(
					linesFrom(1),
					namedLines(closed, 1),
					line => isLineInCollapsedRange(line, states)
				);
			})
		);
	});
});

describe('collapsed lines of a diff, properties', () => {
	const parse = (ranges: readonly LineRange[]) =>
		parseDiffCollapsedRanges(
			ranges.map(([startIndex, endIndex]) => ({ startIndex, endIndex }))
		);

	it('folds exactly the lines the ranges name', () => {
		fc.assert(
			fc.property(rangesArb, ranges => {
				const states = createDiffCollapsedRangesState(parse(ranges));
				const folded = linesFrom(0).filter(
					line => isDiffLineInCollapsedRange(line, states).isCollapsed
				);
				expect(folded).toEqual(namedLines(ranges, 0));
			})
		);
	});

	it('hides no line without an indicator, whichever ranges are open', () => {
		fc.assert(
			fc.property(rangesArb, fc.infiniteStream(fc.boolean()), (input, open) => {
				const states = createDiffCollapsedRangesState(parse(input));
				for (const [key, state] of states) {
					const isExpanded = open.next().value;
					states.set(key, { ...state, isExpanded });
					expect(diffRangeToKey(state.range)).toBe(key);
				}
				const closed = [...states.values()].flatMap(({ range, isExpanded }) =>
					isExpanded ? [] : [[range.startIndex, range.endIndex] as LineRange]
				);
				expectIndicatorsForHiddenLines(
					linesFrom(0),
					namedLines(closed, 0),
					line => isDiffLineInCollapsedRange(line, states)
				);
			})
		);
	});
});
