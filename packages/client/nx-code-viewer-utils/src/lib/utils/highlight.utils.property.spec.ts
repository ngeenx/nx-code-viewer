import { describe, expect, it } from 'vitest';
import type { LineRange } from '../types';
import { fc } from '../../testing';
import { isLineHighlighted, parseHighlightedLines } from './highlight.utils';

const LINES = Array.from({ length: 30 }, (_, index) => index + 1);
const lineArb = fc.integer({ min: 1, max: 30 });
const inputArb: fc.Arbitrary<(number | LineRange)[]> = fc.array(
	fc.oneof(lineArb, fc.tuple(lineArb, lineArb)),
	{ maxLength: 6, size: 'max' }
);

describe('highlighted lines properties', () => {
	it('marks a line exactly when an entry names it, in either direction', () => {
		fc.assert(
			fc.property(inputArb, input => {
				const set = parseHighlightedLines(input);
				const named = LINES.filter(line =>
					input.some(entry =>
						typeof entry === 'number'
							? entry === line
							: (line - entry[0]) * (line - entry[1]) <= 0
					)
				);
				expect(LINES.filter(line => isLineHighlighted(line, set))).toEqual(
					named
				);
				expect(set.size).toBe(named.length);
			})
		);
	});
});
