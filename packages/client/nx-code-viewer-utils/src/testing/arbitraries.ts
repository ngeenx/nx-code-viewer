import type { DiffLine } from '../lib/types';
import { fc } from './property';

/**
 * Text that looks like code: words from a small alphabet, so lines repeat,
 * next to the characters HTML, diffs and patterns give a meaning to. Of 5000
 * samples 46 percent hold an HTML character, 15 percent text shaped like an
 * entity, 31 percent something past ASCII, and 21 percent are blank.
 */
export const codeTextArb: fc.Arbitrary<string> = fc
	.array(
		fc.oneof(
			{
				weight: 3,
				arbitrary: fc.constantFrom('a', 'User', 'const', 'x1', ' ', '  ', '\t'),
			},
			{
				weight: 2,
				arbitrary: fc.constantFrom(
					'<',
					'>',
					'&',
					'"',
					"'",
					'&lt;',
					'&#x3C;',
					'</span>',
					'$1',
					'{',
					'}',
					'\\'
				),
			},
			{
				weight: 1,
				arbitrary: fc.constantFrom('é', '😀', '\u00a0', '__proto__'),
			}
		),
		{ maxLength: 6 }
	)
	.map(parts => parts.join(''));

/** A line of a file, often blank or shaped like a part of a diff. */
export const fileLineArb: fc.Arbitrary<string> = fc.oneof(
	{ weight: 4, arbitrary: codeTextArb },
	{ weight: 3, arbitrary: fc.constantFrom('a', 'b', 'c', '') },
	{
		weight: 2,
		arbitrary: fc.constantFrom(
			'-- comment',
			'++ counter',
			'- item',
			'+ item',
			'@@ -1 +1 @@',
			'-- a/file.ts',
			'\\ No newline at end of file',
			'diff --git a/x b/x'
		),
	}
);

/** Files with and without a newline at the end. */
export const fileArb: fc.Arbitrary<string> = fc
	.tuple(fc.array(fileLineArb, { maxLength: 12, size: 'max' }), fc.boolean())
	.map(([lines, newline]) => lines.join('\n') + (newline ? '\n' : ''));

/**
 * An old file and an edited copy of it, so most pairs share lines. Two
 * unrelated files almost never do. Of 5000 samples 65 percent give added,
 * removed and unchanged lines, 47 percent differ in the newline at the end, and
 * 7 percent have one empty side.
 */
export const filePairArb: fc.Arbitrary<readonly [string, string]> = fc.oneof(
	{
		weight: 4,
		arbitrary: fc
			.tuple(
				fc.array(
					fc.record({
						line: fileLineArb,
						edit: fc.constantFrom('keep', 'keep', 'drop', 'replace', 'insert'),
						other: fileLineArb,
					}),
					{ maxLength: 12, size: 'max' }
				),
				fc.boolean(),
				fc.boolean()
			)
			.map(([steps, oldNewline, newNewline]) => {
				const oldLines = steps.map(step => step.line);
				const newLines = steps.flatMap(({ line, edit, other }) => {
					if (edit === 'drop') return [];
					if (edit === 'replace') return [other];
					return edit === 'insert' ? [line, other] : [line];
				});
				return [
					oldLines.join('\n') + (oldNewline ? '\n' : ''),
					newLines.join('\n') + (newNewline ? '\n' : ''),
				] as const;
			}),
	},
	{ weight: 1, arbitrary: fc.tuple(fileArb, fileArb) }
);

/**
 * The lines of one hunk in any order of kinds, without line numbers. Of 5000
 * samples 13 percent hold a line that looks like a file header, 24 percent a
 * blank context line, and 40 percent a removed block before an added one.
 */
export const hunkBodyArb: fc.Arbitrary<readonly DiffLine[]> = fc.array(
	fc.record({
		type: fc.constantFrom('added', 'removed', 'unchanged'),
		content: fileLineArb,
	}),
	{ minLength: 1, maxLength: 10, size: 'max' }
);
