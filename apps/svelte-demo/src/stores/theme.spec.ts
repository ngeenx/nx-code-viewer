import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The store keeps module-level state seeded from localStorage at import
 * time, so each test loads a fresh copy after arranging storage.
 */
async function loadStore() {
  vi.resetModules();
  return import('./theme.svelte');
}

/**
 * Node 26 defines its own global localStorage, undefined unless started
 * with --localstorage-file, and it shadows the jsdom one. The store runs
 * in the browser, so the tests give it a plain in-memory Storage.
 */
function memoryStorage(): Storage {
  const values = new Map<string, string>();

  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: index => [...values.keys()][index] ?? null,
    removeItem: key => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, String(value));
    },
  };
}

describe('useTheme', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('starts dark, with the default custom theme and the auto Shiki theme', async () => {
    const { useTheme } = await loadStore();
    const theme = useTheme();

    expect(theme.theme).toBe('dark');
    expect(theme.customTheme).toBe('default');
    expect(theme.shikiTheme).toBe('auto');
    expect(theme.getCustomThemeClass()).toBe('');
    expect(theme.getResolvedShikiTheme()).toBeUndefined();
  });

  it('toggles between dark and light and remembers the choice', async () => {
    const { useTheme } = await loadStore();
    const theme = useTheme();

    theme.toggleTheme();
    expect(theme.theme).toBe('light');
    expect(localStorage.getItem('code-viewer-theme')).toBe('light');

    theme.toggleTheme();
    expect(theme.theme).toBe('dark');
  });

  it('maps a custom theme to its class and a Shiki theme to its name', async () => {
    const { useTheme } = await loadStore();
    const theme = useTheme();

    theme.setCustomTheme('dracula');
    theme.setShikiTheme('nord');

    expect(theme.getCustomThemeClass()).toBe('theme-dracula');
    expect(theme.getResolvedShikiTheme()).toBe('nord');
    expect(localStorage.getItem('code-viewer-custom-theme')).toBe('dracula');
    expect(localStorage.getItem('code-viewer-shiki-theme')).toBe('nord');
  });

  it('restores stored choices and ignores values it does not know', async () => {
    localStorage.setItem('code-viewer-theme', 'light');
    localStorage.setItem('code-viewer-custom-theme', 'not-a-theme');
    localStorage.setItem('code-viewer-shiki-theme', 'github-dark');

    const { useTheme } = await loadStore();
    const theme = useTheme();

    expect(theme.theme).toBe('light');
    expect(theme.customTheme).toBe('default');
    expect(theme.shikiTheme).toBe('github-dark');
  });
});
