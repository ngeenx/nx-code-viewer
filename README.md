# NX Code Viewer

A feature-rich, multi-framework code viewer component library for displaying source code with syntax highlighting, theming, interactive references, diff viewing, and line widget capabilities. Supports Angular, Vue, React, and Svelte.

## TODOs

- [x] Split styles into separate package
- [x] Add Angular package
  - [x] Add storybook examples
  - [x] Create readme
  - [x] Write unit tests
- [x] Add Vue component
  - [x] Add storybook examples
  - [x] Create readme
  - [x] Write unit tests
- [x] Add React component
  - [x] Add storybook examples
  - [x] Create readme
  - [x] Write unit tests
- [x] Add Svelte component
  - [x] Add storybook examples
  - [x] Create readme
  - [x] Write unit tests
- [ ] Publish first versions
- [ ] Complete documentation
- [ ] Set up CI/CD

## Docs site

The `apps/docs-app` project is a Crylith-powered documentation site that
authors markdown under `apps/docs-app/content/` and embeds cross-framework
live demos sourced from `apps/{react,vue,svelte}-demo/src/demos/`. It
builds with Vite + AnalogJS Angular (SPA mode).

```sh
# Needs a built Crylith checkout in ../nx-unidocs
pnpm install

# Dev server with watchers on content + live demos
pnpm nx serve docs-app

# Production build (outputs dist/apps/docs-app)
pnpm nx build docs-app

# Preview the production output
pnpm nx serve-static docs-app
```

Authoring:

- Add markdown to `apps/docs-app/content/docs/v1/*.md` or
  `apps/docs-app/content/examples/*.md`.
- Embed cross-framework demos with `:::demo{name="..."}`. Demo registry
  and per-framework source bindings live in
  `apps/docs-app/crylith.live-demos.config.ts`.

The `@crylith/*` packages are links to a built checkout of the Crylith
repository in `../nx-unidocs` (see `overrides` in `pnpm-workspace.yaml`).

## Features

- **Syntax Highlighting** - Powered by Shiki with support for 100+ languages and 30+ themes
- **Theme Support** - Light and dark theme variants with 7 custom CSS themes
- **Line Numbers** - With highlighting, focus, and sticky positioning
- **Copy to Clipboard** - Built-in copy button with visual feedback
- **Diff Viewer** - Unified or split diff comparison with syntax highlighting
- **Multi-Code Viewer** - Tabbed interface for multiple code and diff views
- **Reference Links** - Interactive annotations with URL linking, info popovers, and custom components
- **Line Widgets** - Hover and always-visible widgets with insert components
- **Border Styles** - 6 styling options (classic, grid-cross, corner-intersection, none + custom themes)
- **Collapsed Lines** - Collapsible line ranges with expand/collapse indicators
- **Focused Lines** - Blur unfocused lines with group hover effects
- **Enable/Disable Line Hover** - Configurable line hover highlighting

## Project Structure

```txt
packages/
├── client/
│   ├── ui/nx-angular-code-viewer/     # Angular component library
│   ├── ui/nx-vue-code-viewer/         # Vue 3 component library
│   ├── ui/nx-react-code-viewer/       # React component library
│   ├── ui/nx-svelte-code-viewer/      # Svelte 5 component library
│   └── nx-code-viewer-utils/          # Shared types and utilities
└── styles/
    ├── nx-code-viewer-theme/          # Shared theme CSS
    ├── nx-demo-app-theme/             # Demo app shared theme
    └── nx-base-tailwincss-config/     # Shared Tailwind CSS v4 config

apps/
├── angular-demo/                      # Angular demo application
├── vue-demo/                          # Vue demo application
├── react-demo/                        # React demo application
├── svelte-demo/                       # Svelte demo application
└── *-e2e/                             # E2E tests (Playwright)
```

## Tech Stack

- Angular 22, Vue 3, React 19, Svelte 5
- Nx monorepo
- Vite
- Tailwind CSS v4
- Shiki 4 (syntax highlighting)
- Floating UI (popovers)
- Storybook (Angular, Vue, React, Svelte)

## Development

```sh
# Install dependencies
pnpm install

# Run demo apps
pnpm nx serve angular-demo     # port 4222
pnpm nx serve vue-demo          # port 4223
pnpm nx serve svelte-demo       # port 4224
pnpm nx serve react-demo        # port 4200

# Run Storybook
pnpm nx storybook nx-angular-code-viewer  # port 4442
pnpm nx storybook nx-vue-code-viewer      # port 4443
pnpm nx storybook nx-svelte-code-viewer   # port 4444
pnpm nx storybook nx-react-code-viewer    # port 4445

# Build libraries
pnpm nx build nx-angular-code-viewer
pnpm nx build nx-vue-code-viewer
pnpm nx build nx-react-code-viewer

# Run tests
pnpm nx test nx-angular-code-viewer
pnpm nx test nx-vue-code-viewer
pnpm nx test nx-react-code-viewer
pnpm nx test nx-svelte-code-viewer
pnpm nx test nx-code-viewer-utils

# Everything a change should pass. The Next.js and Nuxt demos install on
# their own, and the plugins belong to the shared submodule.
pnpm nx run-many -t build lint test typecheck \
  --exclude='*-plugin,nextjs-demo,nuxt-demo'

# After the build, which empties the folder the Storybooks are written to
pnpm nx run-many -t build-storybook
```

`nx-code-viewer-utils` serves every framework, so it imports none of them.
Lint refuses such an import, because it would end up in all four bundles.

### Property tests

A rule that holds for every input has a `*.property.spec.ts` next to the code,
written with [fast-check](https://fast-check.dev) and run by the `test` target.
Settings and generators come from `@ngeenx/nx-code-viewer-utils/testing`, which
is not published. `viewer-contracts.ts` there holds the rules all four viewers
keep, and each package runs them on its own components, so a change to one viewer
that the others do not follow fails.

The runs and the seed are fixed, so a test run always checks the same inputs.
Look for new ones with other values, and call Vitest directly, since Nx may
answer from its cache:

```sh
cd packages/client/nx-code-viewer-utils
PBT_RUNS=20000 PBT_SEED=$RANDOM pnpm vitest run property --testTimeout=200000
```

- A failing property is a finding. Write its smallest input as a plain test
  first, then fix the code. Do not weaken, skip or retry the property.
- Break the code in one line and see a new property fail before you commit it.
- Write beside a generator how often it reaches the cases that matter.

## Maintenance

Dependencies are maintained with Upkeep, from the policy in
`upkeep.config.json`. The CLI comes from the sibling `../ngeen-platform`
checkout; `mise install` brings the scanners.

```sh
pnpm nx run @nx-code-viewer/source:upkeep           # weekly: every check
pnpm nx run @nx-code-viewer/source:upkeep-release   # before a release
pnpm nx run @nx-code-viewer/source:upkeep-report    # the latest report

# Update one group of the policy on its own branch, verified by the gates
node ../ngeen-platform/dist/packages/devtools/ngn-upkeep-cli-bin/upkeep.cjs \
  run --kind action --jobs deps.update-group --group nx --yes
```

- Update the `nx` group before `angular`: an older Nx cannot read a newer
  Angular toolchain. Keep Angular on the version Crylith uses, since the docs
  app shares its packages.
- After an update of `simple-icons`, or a new entry in the icon maps, run
  `node tools/scripts/generate-file-icons.mts`. A spec fails until it ran.
- `renovate.json` and `osv-scanner.toml` are generated from the policy.
- A security override is a range in `pnpm-workspace.yaml` with a dated entry
  under `exceptions`. Remove both when the parent package moves on.
- Crylith and ngeen read `dist` of this checkout. Build the libraries here,
  then install and build there.

## License

[MIT](LICENSE). The file icons come from
[Simple Icons](https://simpleicons.org) (CC0 1.0).
