# Command Block Studio

A cross-browser (Chrome + Firefox) extension for building Minecraft command blocks and chains with dropdowns, a visual on-screen guide, fullscreen editing, and copy/paste support.

> **Status: Phase 6 complete — fullscreen polish, undo/redo, and final verification.** The editor copies plain command lines or Java `/setblock` placement commands, parses pasted commands (including its own placements) back into editable blocks, imports/exports full projects as JSON, and supports undo/redo across chain, target, and selection changes. All 47 tests pass and both Chrome and Firefox builds are clean.

## Requirements

- Node.js 20.19+ or 22.12+ (Vite 7 requirement)
- npm 10+

## Setup

```bash
npm install
```

## Development

```bash
# Chrome-style build/dev server (serves the Chrome manifest at /manifest.json)
npm run dev

# Firefox-style build/dev server
npm run dev:firefox
```

The dev server is useful for styling the editor without loading it as an extension. For actual extension testing, use a build and load the unpacked output.

## Builds

```bash
# Typecheck + Chrome build -> dist/
npm run build

# Typecheck + Firefox build -> dist-firefox/
npm run build:firefox

# Both builds
npm run build:all

# Run command schema tests
npm test

# Regenerate extension icons
npm run icons
```

Each build emits the correct `manifest.json`, `background.js`, `popup.html`, `editor.html`, bundled assets, and icons at the output root.

## Load the extension

### Chrome / Chromium

1. Run `npm run build`.
2. Open `chrome://extensions`.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the `dist` folder.
5. Click the toolbar icon, then **Open editor**.

### Firefox

1. Run `npm run build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on**.
4. Select `dist-firefox/manifest.json`.
5. Click the toolbar icon, then **Open editor**.

Firefox temporary add-ons are removed when the browser closes. A signed build for permanent installation can be submitted to AMO after the feature work is complete.

## Project structure

```
manifests/
  chrome.json          Chrome MV3 manifest
  firefox.json         Firefox MV3 manifest
public/icons/          Generated PNG icons
scripts/
  generate-icons.mjs   Pure-Node icon generator
src/
  background.ts        Opens/focuses the editor tab
  popup/               Toolbar popup launcher
  editor/
    Editor.tsx         Full-page editor shell, chain canvas, and import/export UI
    CommandForm.tsx    Recursive schema-driven command/argument form
    chain.ts           Chain block model, defaults, and previews
    history.ts         Undo/redo snapshots, coalescing, and selection state
    io.ts              Plain/setblock export and command/setblock paste parsing
    project.ts         Project JSON serialization and validation
  shared/
    extension.ts       Cross-browser API adapter
    storage.ts         Draft persistence helper
    clipboard.ts       Clipboard copy helper with dev-preview fallback
  styles/global.css    Shared theme
popup.html             Popup page entry
editor.html            Editor page entry
vite.config.ts         Multi-page build + manifest emission
```

## Command data

`src/commands/schema.ts` defines the command tree/argument model. `src/commands/data/java-26.3.ts` contains 32 Java 26.3 command definitions (including `/compute`, `/posteffect`, `/item fill|override`, and `/execute if|unless slots`). Java 1.21.x is derived from that preset in `src/commands/data/java-1.21.ts` with 26.3-only steps removed and explicit `/item modify|replace` forms; Bedrock has its own curated preset in `src/commands/data/bedrock.ts` with forms such as `/testfor`, `/testforblock`, `/titleraw`, and `/scoreboard players test`. `src/commands/registry.ts` serializes configs to command strings, parses pasted commands back into configs (keeping unknown commands as editable raw text), filters commands and nodes by target, reports incompatibilities, and exposes `availableNodes`/`variants` for the editor form. `npm test` covers round-tripping, multi-token arguments, aliases, nested `execute ... run`, version filtering/presets, compatibility warnings, chain defaults, clipboard export, paste parsing, project JSON, and undo/redo history.

The editor form in `src/editor/CommandForm.tsx` is generated from the schema: step variants, argument dropdowns with free-text fallback, nested commands, and a live serialized preview. Clicking a palette command adds a block; drag its handle to reorder, or use the inspector to set impulse/chain/repeat, conditional, redstone, auto, and tick delay. Drafts autosave to extension storage. The toolbar can copy plain command lines or Java `/setblock` placements (with configurable first position and chain direction), paste commands or tool-generated placements back into the chain, and open a Project JSON dialog to save or reload the whole chain. Bedrock `/setblock` cannot store command text, so the placement format is Java-only with an in-editor notice. Undo/redo covers add, edit, duplicate, delete, reorder, paste, target changes, and project loads; rapid edits to one block are coalesced, and `⌘/Ctrl+Z` / `⌘/Ctrl+Shift+Z` (or `Ctrl+Y`) work outside text fields. The fullscreen button and `⌘/Ctrl+Shift+F` use a platform-aware shortcut label; fullscreen gives the canvas more room and shows an Esc hint in the status bar.

The extension uses no remote scripts and requests only `storage`, `clipboardWrite`, and `tabs` permissions.

## Roadmap

- [x] Phase 1 — Scaffold, manifests, build pipeline, launcher, editor shell, fullscreen button
- [x] Phase 2 — Command schema, 30+ Java 26.3 command definitions, serializer/parser, 13 tests
- [x] Phase 3 — Editor UI: palette, inspector, chain cards, drag reorder, live preview, 21 tests
- [x] Phase 4 — Java 1.21.x and Bedrock presets with incompatibility warnings, 30 tests
- [x] Phase 5 — Clipboard formats, `/setblock` placement generation, paste parser, JSON import-export, 41 tests
- [x] Phase 6 — Fullscreen polish, undo/redo, tests, browser verification, 47 tests
