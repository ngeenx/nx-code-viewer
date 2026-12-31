import { describe, expect, it } from 'vitest';
import type { CodeViewerLanguage } from '../types';
import { fc } from '../../testing';
import {
	FILE_EXTENSION_ICON_MAP,
	getExtensionFromFilename,
	getExtensionFromLanguage,
	getFileIcon,
	getFileIconUrl,
} from './icon.utils';
import { getLanguageDisplayName, resolveLanguageAlias } from './language.utils';

/** Any name, with the ones every JavaScript object answers to among them. */
const nameArb = fc.oneof(
	fc.string(),
	fc.constantFrom(...Object.getOwnPropertyNames(Object.prototype)),
	fc.constantFrom('ts', 'Dockerfile', '.env', 'typescript', 'sh')
);

/** A file name without an extension of its own. */
const stemArb = fc
	.string({ unit: fc.constantFrom('a', 'B', '-', '_', '.', ' '), minLength: 1 })
	.map(stem => `n${stem}`);

describe('lookups by name, properties', () => {
	it('answers any language with text or nothing', () => {
		fc.assert(
			fc.property(nameArb, name => {
				const language = name as CodeViewerLanguage;
				expect(typeof resolveLanguageAlias(language)).toBe('string');
				expect(typeof getLanguageDisplayName(language)).toBe('string');
				expect(['string', 'object']).toContain(
					typeof getExtensionFromLanguage(name)
				);
			})
		);
	});

	it('answers any file name with a whole icon or nothing', () => {
		fc.assert(
			fc.property(nameArb, name => {
				const icon = getFileIcon(name);
				if (icon === null) {
					expect(getFileIconUrl(name)).toBeNull();
				} else {
					expect(icon).toEqual({
						slug: expect.any(String),
						hex: expect.any(String),
					});
					expect(getFileIconUrl(name)).toMatch(/^data:image\/svg\+xml,/);
				}
			})
		);
	});

	it('gives a file the icon of its extension, in any case of letters', () => {
		fc.assert(
			fc.property(
				stemArb,
				fc.constantFrom(...Object.keys(FILE_EXTENSION_ICON_MAP)),
				fc.boolean(),
				(stem, extension, upper) => {
					const name = stem + (upper ? extension.toUpperCase() : extension);
					expect(getExtensionFromFilename(name)).toBe(extension);
					expect(getFileIcon(name)).toBe(FILE_EXTENSION_ICON_MAP[extension]);
				}
			)
		);
	});
});
