# Store Listing (Chrome Web Store + Firefox Add-ons)

Store-ready copy for **Command Block Studio** (v0.1.1).

## Shared

- **Name:** Command Block Studio
- **Short name:** CmdBlock Studio
- **Version:** 0.1.1
- **Homepage / support URL:** https://github.com/markslaffan/command-block-studio
- **Privacy policy URL:** https://github.com/markslaffan/command-block-studio/blob/main/docs/store-listing.md#privacy-policy
- **Screenshot:** `store/screenshot-1280x800.png` (1280×800 PNG)

### Short description (Chrome, <= 132 chars)

Build Minecraft command block chains with dropdowns, a visual editor, fullscreen mode, and copy/paste for Java and Bedrock.

### Summary (Firefox, <= 250 chars)

Build Minecraft command blocks and chains with dropdown-driven commands, a visual editor, fullscreen mode, undo/redo, and copy/paste for Java and Bedrock targets.

### Full description

Command Block Studio is a visual editor for Minecraft commands and command-block chains. Open it from the toolbar and build commands without hand-typing every argument.

**Features**
- Visual command-block chain editor with drag-to-reorder blocks.
- Dropdown-driven command builder with raw-text fallback for unsupported or custom commands.
- Targets: Java 1.21.x, Java 26.3, and Bedrock.
- Block settings: impulse/chain/repeat, conditional, needs redstone, auto, and tick delay.
- Live command preview and target compatibility warnings.
- Copy plain command lines or Java `/setblock` placement commands.
- Paste command lines or tool-generated `/setblock` placements back into editable blocks.
- Project JSON import/export for saving and sharing chains.
- Fullscreen editing, undo/redo, and autosaved drafts.
- Works as a Chrome/Chromium extension and a Firefox add-on.

**Notes**
- Java `/setblock` placement export can embed command text. Bedrock `/setblock` cannot store command text, so Bedrock uses plain command export.
- Command parsing is schema-driven for common commands; unknown commands are kept as editable raw text.

### Category

- Chrome Web Store: **Developer Tools** (alternative: Productivity)
- Firefox Add-ons: **Developer Tools** / **Other**

### Tags / keywords

minecraft, command block, commands, minecraft commands, bedrock, java, datapack, redstone, developer tools

## Permissions justification

| Permission | Why it is needed |
|---|---|
| `storage` | Saves the current draft/project locally so your chain is restored when you reopen the editor. |
| `clipboardWrite` | Copies generated command lines, `/setblock` placements, and project JSON to the clipboard when you click Copy. |
| `tabs` | Opens/focuses the full-page editor tab when you launch Command Block Studio from the toolbar popup. |

The extension does not request host permissions, does not inject content scripts, and does not run remote code.

## Privacy policy

Command Block Studio does not collect, transmit, sell, or share personal data.

- **Data storage:** Drafts and editor state are stored locally using the browser extension storage API.
- **Clipboard:** Clipboard access is used only when you explicitly choose a copy action.
- **Network:** The extension does not send your commands or projects to any server. It does not include analytics, ads, or third-party trackers.
- **Remote code:** The extension bundles all code locally and does not load remote scripts.
- **Accounts:** No account or sign-in is required.

If this policy changes, the repository and store listing will be updated.

## Chrome Web Store submission notes

- **Package:** Upload the ZIP built from `dist/` (or the `command-block-studio-chrome-v0.1.1.zip` release asset).
- **Single purpose:** Build and export Minecraft command-block chains/commands.
- **Permission justification (copy/paste):**
  - `storage`: Save and restore the user's command-block draft locally.
  - `clipboardWrite`: Copy generated commands or project JSON when the user clicks Copy.
  - `tabs`: Open or focus the extension's editor page in a browser tab.
- **Data use disclosure:** No personal data collected; data is stored locally and not transmitted.

## Firefox Add-ons (AMO) submission notes

- **Package:** Upload the ZIP built from `dist-firefox/` (or the `command-block-studio-firefox-v0.1.1.zip` release asset).
- **Manifest settings:** Gecko minimum version is `142.0`; `data_collection_permissions.required` is `["none"]`.
- **Permission justification (copy/paste):**
  - `storage`: Save and restore the user's command-block draft locally.
  - `clipboardWrite`: Copy generated commands or project JSON when the user clicks Copy.
  - `tabs`: Open or focus the extension's editor page in a browser tab.
- **Data collection:** None (`required: ["none"]`).
- **Notes for reviewer:** The editor runs locally in extension pages. No remote scripts, no external network requests for user data, and no content scripts.
