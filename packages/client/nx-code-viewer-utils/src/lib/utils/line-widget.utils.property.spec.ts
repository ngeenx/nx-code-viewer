import { describe, expect, it } from 'vitest';
import type { LineWidgetConfig } from '../types';
import { codeTextArb, fc } from '../../testing';
import {
	getMatchingWidgets,
	getMatchingWidgetsByDisplay,
	getMatchingWidgetsByPosition,
	hasMatchingWidgetsWithDisplay,
	matchesLine,
} from './line-widget.utils';

interface PatternParts {
	readonly source: string;
	readonly flags: string;
}

// Kept as parts, and built in each run: a global RegExp has a position that
// moves, and a shared one would carry it into the next run.
const patternArb: fc.Arbitrary<PatternParts> = fc.record({
	source: fc.constantFrom('User', 'a', '<', '^ ', 'x1$', '(?:)'),
	flags: fc.constantFrom('', 'g', 'i', 'gi', 'gm'),
});

const widgetArb = fc.record({
	match: fc.oneof(fc.constant(undefined), fc.boolean(), patternArb),
	position: fc.constantFrom('left' as const, 'right' as const),
	display: fc.constantFrom('hover' as const, 'always' as const),
});

function toPattern({ source, flags }: PatternParts): RegExp {
	return new RegExp(source, flags);
}

describe('line widget properties', () => {
	it('answers for a line alone, whichever lines were asked before', () => {
		fc.assert(
			fc.property(
				patternArb,
				fc.array(codeTextArb, { maxLength: 8, size: 'max' }),
				(parts, lines) => {
					const pattern = toPattern(parts);
					const fresh = lines.map(line => toPattern(parts).test(line));
					expect(
						lines.map((line, index) => matchesLine(pattern, line, index + 1))
					).toEqual(fresh);
				}
			)
		);
	});

	it('puts every matching widget on one side and in one display mode', () => {
		fc.assert(
			fc.property(fc.array(widgetArb), codeTextArb, (parts, line) => {
				const widgets = parts.map(({ match, ...rest }): LineWidgetConfig => ({
					...rest,
					match: typeof match === 'object' ? toPattern(match) : match,
					lineComponent: {},
				}));
				const matching = getMatchingWidgets(widgets, line, 1);
				for (const [read, parts] of [
					[getMatchingWidgetsByPosition, ['left', 'right']],
					[getMatchingWidgetsByDisplay, ['hover', 'always']],
				] as const) {
					const split = parts.flatMap(part =>
						read(widgets, line, 1, part as never)
					);
					expect(split).toHaveLength(matching.length);
					expect(new Set(split)).toEqual(new Set(matching));
				}
				for (const display of ['hover', 'always'] as const) {
					expect(hasMatchingWidgetsWithDisplay(widgets, line, 1, display)).toBe(
						matching.some(widget => widget.display === display)
					);
				}
			})
		);
	});
});
