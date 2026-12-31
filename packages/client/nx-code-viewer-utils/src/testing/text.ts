const ENTITIES: Readonly<Record<string, string>> = {
	lt: '<',
	gt: '>',
	amp: '&',
	quot: '"',
	apos: "'",
};

/** The text a browser shows for escaped text. */
export function decodeHtml(html: string): string {
	return html.replace(
		/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,
		(entity, hex?: string, decimal?: string, name?: string) => {
			if (name) return ENTITIES[name] ?? entity;
			return String.fromCodePoint(
				hex ? parseInt(hex, 16) : parseInt(decimal ?? '', 10)
			);
		}
	);
}

/** The text of the HTML the highlighter writes: tags dropped, then decoded. */
export function textOfHtml(html: string): string {
	return decodeHtml(html.replace(/<[^>]*>/g, ''));
}

/**
 * The lines a diff compares. The newline at the end of a file ends its last
 * line and does not start another one.
 */
export function linesOfFile(text: string): string[] {
	const lines = text.split('\n');
	if (lines[lines.length - 1] === '') lines.pop();
	return lines;
}
