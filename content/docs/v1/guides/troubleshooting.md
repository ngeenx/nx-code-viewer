---
title: Troubleshooting
description: Diagnose the most common setup, rendering, and hydration problems.
sidebar:
  group: Guides
  icon: triangle-alert
  order: 5
---

# Troubleshooting

Common problems people hit when they first wire the viewer up, and
the fix that usually unblocks them.

If your issue isn't here, open a GitHub issue with a minimal
reproduction. The maintainers will either patch the underlying
problem or extend this page.

## Snippet renders, but the chrome is missing

**Symptom**: the code is highlighted, but there's no border, no
header strip, no rounded corners, no scrollbar styling. It just
looks like a plain `<pre>` block with color.

**Cause**: the chrome stylesheet didn't load.

**Fix**: import it once at the root of your app's stylesheet:

```css
@import '@ngeenx/nx-code-viewer-theme';
```

The package only ships CSS variables; nothing JavaScript-side
depends on it. If the import path errors, check that the package
is installed and your bundler resolves bare package specifiers
(Vite, webpack, Rollup, esbuild all do by default).

## Hydration mismatch warning

**Symptom**: the browser console logs a hydration mismatch warning
on a server-rendered page. The viewer may flicker on first paint.

**Cause**: `shikiTheme` resolves to different values on the server
and the client. The server doesn't have access to `localStorage` or
`prefers-color-scheme`; if the client reads one of those
synchronously, the first client render disagrees with the SSR
output.

**Fix**: either pin `shikiTheme` to a constant string during SSR, or
move the viewer into a client-only boundary. See
[Framework Integration](/docs/v1/guides) for the
patterns per framework.

## Reference popover doesn't open

**Symptom**: hovering a referenced token does nothing, or its text shows
without a box at the end of the page.

**Cause**: the reference has no `info` type, or the theme stylesheet that
holds the styles of the popover is missing.

**Fix**:

1. Give the reference `type: 'info'`, or `['link', 'info']` for a link with
   a popover.
2. Import `@ngeenx/nx-code-viewer-theme` in the styles of your app. See
   [Installation](/docs/v1/get-started/installation).

## Copy button does nothing

**Symptom**: clicking the copy button shows the "copied" state but
nothing lands on the clipboard.

**Cause**: the Clipboard API requires a secure context (HTTPS or
localhost). Browsers silently fail when the page is served over
plain HTTP.

**Fix**: serve the page over HTTPS in production. For local
development, `http://localhost` works in every modern browser; only
remote `http://` origins are blocked.

If the page is HTTPS but copying still fails, check your CSP for a
missing `clipboard-write` permission (some strict CSPs disable it).

## Theme flicker on first paint

**Symptom**: the snippet renders unstyled for a frame, then snaps
into the themed chrome.

**Cause**: the chrome stylesheet is in a non-critical CSS chunk that
the browser loads after the initial HTML.

**Fix**:

- Import the stylesheet in your app's root entry, not lazily inside
  a route module. This puts it in the initial CSS bundle.
- If you use a CSS-in-JS framework, make sure the import sits in
  the global stylesheet, not a component-local one.

## Shiki theme name not recognised

**Symptom**: console warns
`Shiki theme "<name>" not found, falling back to "github-light"`.

**Cause**: the name doesn't match any
[Shiki bundled theme](https://shiki.style/themes), or the casing is
wrong (Shiki theme names are kebab-case).

**Fix**: pick a name from the Shiki themes list and pass it
verbatim. Common typos: `github-dark` not `githubDark`,
`one-dark-pro` not `onedark-pro`.

## Language not highlighting

**Symptom**: the snippet renders, but all the tokens are the same
color no syntax highlighting at all.

**Cause**: the `language` input doesn't match any Shiki bundled
grammar, or you typed a display name instead of a Shiki id.

**Fix**: check the
[Shiki languages list](https://shiki.style/languages). Use the
short id, e.g. `ts` or `typescript`, not `TypeScript`.

If you want to register a custom grammar, see
[Syntax Highlighting](/docs/v1/get-started/syntax-highlighting).

## "Cannot find module 'lucide-angular'"

**Symptom**: the Angular binding build fails referencing
lucide-angular.

**Cause**: an older alpha required lucide-angular as a peer for the
copy-button icon. Current versions inline the icon as SVG, so the
peer is gone.

**Fix**: upgrade to `@ngeenx/nx-angular-code-viewer@^0.1.0-alpha.5`
or later.

## Snippet width overflows the parent

**Symptom**: the viewer pushes outside the page and creates a
horizontal scrollbar on the whole document.

**Cause**: long lines without word wrap and no width constraint on
the parent.

**Fix**: enable word wrap, or constrain the parent's width:

```ts
<nx-code-viewer
  [code]="sample"
  language="typescript"
  [wordWrap]="true" />
```

Or wrap the host in a `min-width: 0` container so flex/grid
parents don't expand to fit the content.

## Live demos (iframe) show blank

**Symptom**: in a docs site that uses `:::demo` directives, the
iframe loads but the page is empty.

**Cause**: the live-demo bundle didn't build, or the iframe is
pointing at the wrong path.

**Fix**:

1. Run `pnpm crylith build-live-demos` (or your project's equivalent).
2. Check the network tab: the iframe should request a static
   `index.html` under `/.crylith-demos/<demo-id>/...`.
3. If the iframe URL is correct but the body is blank, check the
   iframe's console for a runtime error.

## Dev-server changes to themes don't apply

**Symptom**: edits to a `theme-*` CSS file aren't reflected in the
live-demo iframes, even after the dev server reloads.

**Cause**: live-demo iframes are separate Vite builds. The host
docs-app's HMR pipeline doesn't reach inside them.

**Fix**: rebuild the live demos:

```bash
pnpm nx run docs-app:build-live-demos --skip-nx-cache
```

The `--skip-nx-cache` matters because Nx's cache hash doesn't
include the theme package by default; without it the rebuild is
short-circuited and the iframes keep their stale styles.

## Bundle size larger than expected

**Symptom**: the viewer adds several MB to your client bundle.

**Cause**: by default Shiki ships every bundled grammar and theme.
For most docs sites that's fine; for landing pages it's overkill.

**Fix**: import Shiki's `getSingletonHighlighter` with an explicit
language and theme list. See [Syntax Highlighting](/docs/v1/get-started/syntax-highlighting)
for the fine-grained import patterns.

## Still stuck?

If none of the above fits, open an issue with:

1. The framework binding and version (`pnpm list @ngeenx/nx-*-code-viewer`).
2. A minimal reproduction (Codesandbox / StackBlitz preferred).
3. The full browser console output.
4. The result of `pnpm list shiki @ngeenx/nx-code-viewer-utils`.

Issues with reproductions get answered fastest.
