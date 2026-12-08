# Command Block Studio

A cross-browser (Chrome + Firefox) extension for building Minecraft command blocks and chains with dropdowns, a visual on-screen guide, fullscreen editing, and copy/paste support.

![Command Block Studio editor screenshot](store/screenshot-1280x800.png)

## Features

- Visual command-block chain editor with drag-to-reorder blocks.
- Dropdown-driven command builder for common commands, with raw-text fallback for unsupported/custom commands.
- Targets: **Java 1.21.x**, **Java 26.3**, and **Bedrock**.
- Block settings: impulse/chain/repeat, conditional, needs redstone, auto, and tick delay.
- Live command preview and target compatibility warnings.
- Copy plain command lines or Java `/setblock` placement commands.
- Paste command lines or tool-generated `/setblock` placements back into editable blocks.
- Project JSON import/export and autosaved drafts.
- Undo/redo and fullscreen editing.
- No remote scripts, no analytics, no account.

> Bedrock `/setblock` cannot store command text, so Bedrock uses plain command export.

## Install

### Download a release

Prebuilt extension ZIPs are published on the [Releases page](https://github.com/markslaffan/command-block-studio/releases).

- **Chrome / Chromium:** download `command-block-studio-chrome-v*.zip`, extract it, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the extracted `dist` folder.
- **Firefox:** download `command-block-studio-firefox-v*.zip`, extract it, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `dist-firefox/manifest.json`.

Firefox temporary add-ons are removed when Firefox closes. Permanent Firefox installation requires a signed AMO build.

### Build from source

Requirements:

- Node.js 20.19+ or 22.12+ (Vite 7 requirement)
- npm 10+

```bash
npm install
npm run build:all
```

Build outputs:

- `dist/` — Chrome/Chromium MV3 extension
- `dist-firefox/` — Firefox MV3 extension

## Development

```bash
# Chrome-style dev server
npm run dev

# Firefox-style dev server
npm run dev:firefox

# Typecheck
npm run typecheck

# Tests
npm test

# Build Chrome
npm run build

# Build Firefox
npm run build:firefox

# Build both
npm run build:all

# Regenerate icons
npm run icons
```

The dev server is useful for UI work. For actual extension behavior, load the built `dist/` or `dist-firefox/` folder as an unpacked/temporary extension.

## Usage

1. Click the Command Block Studio toolbar icon.
2. Open the editor.
3. Choose a target version (Java 1.21.x, Java 26.3, or Bedrock).
4. Add commands from the palette and edit them in the inspector.
5. Drag blocks to reorder the chain.
6. Copy plain commands or Java `/setblock` placements, or export/import Project JSON.

Keyboard shortcuts:

- `Ctrl/⌘ + Shift + F` — Toggle fullscreen
- `Ctrl/⌘ + Z` — Undo
- `Ctrl/⌘ + Shift + Z` or `Ctrl+Y` — Redo

## Project structure

```text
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
  commands/
    schema.ts          Command tree/argument model
    registry.ts        Serialization, parsing, filtering, and compatibility checks
    data/              Java/Bedrock command presets and dropdown data
  shared/
    extension.ts       Cross-browser API adapter
    storage.ts         Draft persistence helper
    clipboard.ts       Clipboard copy helper with dev-preview fallback
  styles/global.css    Shared theme
docs/
  store-listing.md     Store-ready Chrome/Firefox listing copy and privacy notes
store/
  screenshot-1280x800.png
popup.html             Popup page entry
editor.html            Editor page entry
vite.config.ts         Multi-page build + manifest emission
```

## Permissions & privacy

The extension requests only:

- `storage` — save/restore local drafts.
- `clipboardWrite` — copy commands/JSON when you click Copy.
- `tabs` — open/focus the editor tab.

Command Block Studio does not collect, transmit, or sell personal data. It has no analytics, no remote scripts, and no external network requests for user data. Drafts are stored locally in browser extension storage. See [docs/store-listing.md](docs/store-listing.md#privacy-policy).

## Store submission

Copy-paste-ready Chrome Web Store and Firefox Add-ons listing text, permission justifications, and privacy notes are in [docs/store-listing.md](docs/store-listing.md).

## Status

All planned phases are complete. Current test suite: 47 passing tests.

## License

No license file is currently included in this repository.
