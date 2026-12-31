import * as simpleIcons from 'simple-icons';
import { FILE_ICON_PATHS } from './file-icons.data';
import { describe, it, expect } from 'vitest';
import {
  getExtensionFromLanguage,
  getExtensionFromFilename,
  getIconUrl,
  getFileIcon,
  getFileIconUrl,
  LANGUAGE_TO_EXTENSION_MAP,
  FILE_EXTENSION_ICON_MAP,
  FILENAME_ICON_MAP,
} from './icon.utils';

// ─── getExtensionFromLanguage ─────────────────────────────────────────────────

describe('getExtensionFromLanguage', () => {
  it('returns null for empty string', () => {
    expect(getExtensionFromLanguage('')).toBeNull();
  });

  it('returns .ts for typescript', () => {
    expect(getExtensionFromLanguage('typescript')).toBe('.ts');
  });

  it('is case-insensitive', () => {
    expect(getExtensionFromLanguage('TypeScript')).toBe('.ts');
  });

  it('returns .py for python', () => {
    expect(getExtensionFromLanguage('python')).toBe('.py');
  });

  it('returns null for unknown language', () => {
    expect(getExtensionFromLanguage('cobol')).toBeNull();
  });

  it('maps all keys in LANGUAGE_TO_EXTENSION_MAP', () => {
    for (const [lang, ext] of Object.entries(LANGUAGE_TO_EXTENSION_MAP)) {
      expect(getExtensionFromLanguage(lang)).toBe(ext);
    }
  });
});

// ─── getExtensionFromFilename ─────────────────────────────────────────────────

describe('getExtensionFromFilename', () => {
  it('returns null for empty string', () => {
    expect(getExtensionFromFilename('')).toBeNull();
  });

  it('returns .ts for foo.ts', () => {
    expect(getExtensionFromFilename('foo.ts')).toBe('.ts');
  });

  it('returns compound extension .component.ts', () => {
    expect(getExtensionFromFilename('app.component.ts')).toBe('.component.ts');
  });

  it('returns compound extension .module.ts', () => {
    expect(getExtensionFromFilename('app.module.ts')).toBe('.module.ts');
  });

  it('returns compound extension .service.ts', () => {
    expect(getExtensionFromFilename('my.service.ts')).toBe('.service.ts');
  });

  it('returns null for file with no extension', () => {
    expect(getExtensionFromFilename('Makefile')).toBeNull();
  });

  it('returns null for file ending with dot', () => {
    expect(getExtensionFromFilename('trailing.')).toBeNull();
  });

  it('lowercases the extension', () => {
    expect(getExtensionFromFilename('File.TS')).toBe('.ts');
  });
});

// ─── getIconUrl ────────────────────────────────────────────────────────────

describe('getIconUrl', () => {
  it('returns an empty string for an empty or unknown slug', () => {
    expect(getIconUrl('')).toBe('');
    expect(getIconUrl('constructor')).toBe('');
  });

  it('holds the drawing itself', () => {
    const url = getIconUrl('typescript', '3178C6');
    expect(url.startsWith('data:image/svg+xml,')).toBe(true);
    expect(decodeURIComponent(url)).toContain('fill="#3178C6"><path d="M');
  });

  it('leaves the color out when none is given', () => {
    expect(decodeURIComponent(getIconUrl('typescript'))).not.toContain('fill');
  });

  it('matches the installed simple-icons for every icon of the maps', () => {
    const icons = new Map(
      Object.values(simpleIcons).map(icon => [icon.slug, icon.path])
    );
    const slugs = new Set(
      [FILE_EXTENSION_ICON_MAP, FILENAME_ICON_MAP].flatMap(map =>
        Object.values(map).map(icon => icon.slug)
      )
    );
    expect(Object.keys(FILE_ICON_PATHS)).toEqual([...slugs].sort());
    for (const slug of slugs) {
      expect(FILE_ICON_PATHS[slug]).toBe(icons.get(slug));
    }
  });
});

// ─── getFileIcon ──────────────────────────────────────────────────────────────

describe('getFileIcon', () => {
  it('returns null for empty string', () => {
    expect(getFileIcon('')).toBeNull();
  });

  it('returns icon for .ts extension', () => {
    const icon = getFileIcon('.ts');
    expect(icon?.slug).toBe('typescript');
    expect(icon?.hex).toBe('3178C6');
  });

  it('returns icon for .js extension', () => {
    expect(getFileIcon('.js')?.slug).toBe('javascript');
  });

  it('returns icon for special filename package.json', () => {
    expect(getFileIcon('package.json')?.slug).toBe('npm');
  });

  it('is case-insensitive for extension lookup', () => {
    expect(getFileIcon('.TS')?.slug).toBe('typescript');
  });

  it('resolves icon from full filename foo.ts', () => {
    expect(getFileIcon('foo.ts')?.slug).toBe('typescript');
  });

  it('returns null for a file named like a property of every object', () => {
    expect(getFileIcon('constructor')).toBeNull();
    expect(getFileIconUrl('constructor')).toBeNull();
    expect(getExtensionFromLanguage('constructor')).toBeNull();
  });

  it('returns null for unknown extension', () => {
    expect(getFileIcon('.xyz')).toBeNull();
  });

  it('returns angular icon for .component.ts', () => {
    expect(getFileIcon('app.component.ts')?.slug).toBe('angular');
  });

  it('covers all FILE_EXTENSION_ICON_MAP keys', () => {
    for (const ext of Object.keys(FILE_EXTENSION_ICON_MAP)) {
      const icon = getFileIcon(ext);
      expect(icon).not.toBeNull();
    }
  });

  it('finds every special filename in any case', () => {
    for (const name of Object.keys(FILENAME_ICON_MAP)) {
      expect(getFileIcon(name)).toBe(FILENAME_ICON_MAP[name]);
      expect(getFileIcon(name.toUpperCase())).toBe(FILENAME_ICON_MAP[name]);
    }
    expect(getFileIcon('Dockerfile')?.slug).toBe('docker');
  });
});

// ─── getFileIconUrl ───────────────────────────────────────────────────────────

describe('getFileIconUrl', () => {
  it('returns null for unknown extension', () => {
    expect(getFileIconUrl('.xyz')).toBeNull();
  });

  it('returns the icon in its default color for known extension', () => {
    const url = getFileIconUrl('.ts');
    expect(url).toBe(getIconUrl('typescript', '3178C6'));
  });

  it('uses custom color override when provided', () => {
    const url = getFileIconUrl('.ts', 'FF0000');
    expect(url).toBe(getIconUrl('typescript', 'FF0000'));
  });
});
