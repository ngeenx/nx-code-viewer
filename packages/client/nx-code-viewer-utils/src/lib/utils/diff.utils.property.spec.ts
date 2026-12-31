import { describe, expect, it } from 'vitest';
import type { DiffHunk, DiffLine, ParsedDiff } from '../types';
import {
	fc,
	fileLineArb,
	filePairArb,
	hunkBodyArb,
	linesOfFile,
} from '../../testing';
import {
	computeDiff,
	getDiffLinePrefix,
	getDiffStats,
	parseDiff,
	toSplitViewLines,
} from './diff.utils';

function oldSide(lines: readonly DiffLine[]): DiffLine[] {
	return lines.filter(line => line.type !== 'added');
}

function newSide(lines: readonly DiffLine[]): DiffLine[] {
	return lines.filter(line => line.type !== 'removed');
}

function countUp(start: number, length: number): number[] {
	return Array.from({ length }, (_, index) => start + index);
}

/** Numbers of a side count up from the start of the hunk, without a gap. */
function expectNumbers(hunk: DiffHunk): void {
	const before = oldSide(hunk.lines);
	const after = newSide(hunk.lines);
	expect(before.map(line => line.oldLineNumber)).toEqual(
		countUp(hunk.oldStart, before.length)
	);
	expect(after.map(line => line.newLineNumber)).toEqual(
		countUp(hunk.newStart, after.length)
	);
	expect([hunk.oldCount, hunk.newCount]).toEqual([before.length, after.length]);
	for (const line of hunk.lines) {
		if (line.type === 'added') expect(line.oldLineNumber).toBeUndefined();
		if (line.type === 'removed') expect(line.newLineNumber).toBeUndefined();
	}
}

interface PatchFile {
	readonly name: string;
	readonly hunks: readonly {
		readonly gap: number;
		readonly lines: readonly DiffLine[];
		readonly section: string;
	}[];
}

/** What a tool may choose when it writes the same diff. */
interface PatchStyle {
	readonly gitHeaders: boolean;
	readonly shortCounts: boolean;
	readonly strippedBlankContext: boolean;
	readonly noNewlineMarker: boolean;
	readonly finalNewline: boolean;
	/** The mail signature `git format-patch` ends a patch with. */
	readonly signature: boolean;
	readonly windowsHeaders: boolean;
}

const styleArb: fc.Arbitrary<PatchStyle> = fc.record({
	gitHeaders: fc.boolean(),
	shortCounts: fc.boolean(),
	strippedBlankContext: fc.boolean(),
	noNewlineMarker: fc.boolean(),
	finalNewline: fc.boolean(),
	signature: fc.boolean(),
	windowsHeaders: fc.boolean(),
});

const patchArb: fc.Arbitrary<readonly PatchFile[]> = fc.array(
	fc.record({
		name: fc.constantFrom('src/a.ts', 'my file.sql', 'b/b.md', 'Dockerfile'),
		hunks: fc.array(
			fc.record({
				gap: fc.nat(30),
				lines: hunkBodyArb,
				section: fc.constantFrom('', ' function a() {', ' @@'),
			}),
			{ minLength: 1, maxLength: 3 }
		),
	}),
	{ minLength: 1, maxLength: 3 }
);

/** Writes a patch as git does and says what reading it must give. */
function writePatch(
	files: readonly PatchFile[],
	style: PatchStyle
): { text: string; expected: ParsedDiff } {
	const text: string[] = [];
	const hunks: DiffHunk[] = [];

	for (const file of files) {
		if (style.gitHeaders) {
			text.push(
				`diff --git a/${file.name} b/${file.name}`,
				'index 83db48f..bf269f4 100644'
			);
		}
		// Git ends a name that holds a space with a tab.
		const end =
			(file.name.includes(' ') ? '\t' : '') +
			(style.windowsHeaders ? '\r' : '');
		text.push(`--- a/${file.name}${end}`, `+++ b/${file.name}${end}`);
		let oldNumber = 1;
		let newNumber = 1;

		for (const { gap, lines, section } of file.hunks) {
			oldNumber += gap;
			newNumber += gap;
			const oldStart = oldNumber;
			const newStart = newNumber;
			const oldCount = oldSide(lines).length;
			const newCount = newSide(lines).length;
			const count = (value: number): string =>
				value === 1 && style.shortCounts ? '' : `,${value}`;
			const header = `@@ -${oldStart}${count(oldCount)} +${newStart}${count(newCount)} @@${section}`;

			text.push(header);
			for (const line of lines) {
				const blank = line.type === 'unchanged' && line.content === '';
				text.push(
					blank && style.strippedBlankContext
						? ''
						: getDiffLinePrefix(line.type) + line.content
				);
			}
			if (style.noNewlineMarker) text.push('\\ No newline at end of file');

			hunks.push({
				header,
				oldStart,
				oldCount,
				newStart,
				newCount,
				lines: lines.map(({ type, content }) => ({
					type,
					content,
					...(type !== 'added' && { oldLineNumber: oldNumber++ }),
					...(type !== 'removed' && { newLineNumber: newNumber++ }),
				})),
			});
		}
	}

	if (style.signature) text.push('-- ', '2.50.1');

	const name = files[files.length - 1].name;
	return {
		text: text.join('\n') + (style.finalNewline ? '\n' : ''),
		expected: { hunks, oldFileName: name, newFileName: name },
	};
}

describe('computeDiff properties', () => {
	it('gives both files back, line by line', () => {
		fc.assert(
			fc.property(filePairArb, ([oldCode, newCode]) => {
				const lines = computeDiff(oldCode, newCode).hunks.flatMap(
					hunk => hunk.lines
				);
				expect(oldSide(lines).map(line => line.content)).toEqual(
					linesOfFile(oldCode)
				);
				expect(newSide(lines).map(line => line.content)).toEqual(
					linesOfFile(newCode)
				);
			})
		);
	});

	it('numbers the lines of each file from one, as its header says', () => {
		fc.assert(
			fc.property(filePairArb, ([oldCode, newCode]) => {
				for (const hunk of computeDiff(oldCode, newCode).hunks) {
					expectNumbers(hunk);
					expect(hunk.header).toBe(
						`@@ -${hunk.oldStart},${hunk.oldCount} +${hunk.newStart},${hunk.newCount} @@`
					);
				}
			})
		);
	});

	it('shows no change between a file and itself', () => {
		fc.assert(
			fc.property(filePairArb, ([code]) => {
				const stats = getDiffStats(computeDiff(code, code));
				expect([stats.added, stats.removed]).toEqual([0, 0]);
			})
		);
	});
});

describe('parseDiff properties', () => {
	it('reads back the patch a tool wrote', () => {
		fc.assert(
			fc.property(patchArb, styleArb, (files, style) => {
				const { text, expected } = writePatch(files, style);
				expect(parseDiff(text)).toEqual(expected);
			})
		);
	});

	it('takes any text, and shows no line the text does not hold', () => {
		const patchLineArb = fc.oneof(
			fileLineArb,
			fc
				.tuple(fc.constantFrom('+', '-', ' ', '--- ', '+++ '), fileLineArb)
				.map(parts => parts.join('')),
			fc
				.tuple(fc.nat(9), fc.nat(9), fc.nat(9), fc.nat(9))
				.map(([a, b, c, d]) => `@@ -${a},${b} +${c},${d} @@`)
		);
		fc.assert(
			fc.property(
				fc.array(patchLineArb, { size: 'max', maxLength: 20 }),
				text => {
					const shown = parseDiff(text.join('\n')).hunks.flatMap(
						hunk => hunk.lines
					);
					for (const line of shown) {
						expect(
							text.includes(getDiffLinePrefix(line.type) + line.content) ||
								(line.content === '' && text.includes(''))
						).toBe(true);
					}
				}
			)
		);
	});
});

describe('toSplitViewLines properties', () => {
	it('keeps every line of each file once, in order, on its side', () => {
		fc.assert(
			fc.property(hunkBodyArb, lines => {
				const rows = toSplitViewLines(lines);
				const left = rows.flatMap(row => (row.left ? [row.left] : []));
				const right = rows.flatMap(row => (row.right ? [row.right] : []));
				expect(left).toEqual(oldSide(lines));
				expect(right).toEqual(newSide(lines));
			})
		);
	});

	it('puts an unchanged line on both sides of one row and leaves no row empty', () => {
		fc.assert(
			fc.property(hunkBodyArb, lines => {
				for (const { left, right } of toSplitViewLines(lines)) {
					expect(left ?? right).not.toBeNull();
					if (left?.type === 'unchanged' || right?.type === 'unchanged') {
						expect(left).toBe(right);
					}
				}
			})
		);
	});

	it('pairs a removed block with the added block after it, first with first', () => {
		fc.assert(
			fc.property(
				fc.array(fileLineArb, { minLength: 1, maxLength: 6 }),
				fc.array(fileLineArb, { minLength: 1, maxLength: 6 }),
				(removed, added) => {
					const rows = toSplitViewLines([
						...removed.map(content => ({ type: 'removed' as const, content })),
						...added.map(content => ({ type: 'added' as const, content })),
					]);
					expect(
						rows.map(row => [row.left?.content, row.right?.content])
					).toEqual(
						Array.from(
							{ length: Math.max(removed.length, added.length) },
							(_, index) => [removed[index], added[index]]
						)
					);
				}
			)
		);
	});
});

describe('getDiffStats properties', () => {
	it('counts every line of every hunk once', () => {
		fc.assert(
			fc.property(patchArb, styleArb, (files, style) => {
				const { expected } = writePatch(files, style);
				const lines = files.flatMap(file =>
					file.hunks.flatMap(hunk => hunk.lines)
				);
				const count = (type: DiffLine['type']): number =>
					lines.filter(line => line.type === type).length;
				expect(getDiffStats(expected)).toEqual({
					added: count('added'),
					removed: count('removed'),
					unchanged: count('unchanged'),
				});
			})
		);
	});
});
