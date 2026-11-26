import { useEffect, useState } from 'react'
import { getURL, getVersion, isExtension, sendMessage } from '../shared/extension'
import { loadDraft } from '../shared/storage'

export function Popup() {
  const [blockCount, setBlockCount] = useState<number | null>(null)
  const version = getVersion()

  useEffect(() => {
    let active = true
    void loadDraft().then((draft) => {
      if (active) setBlockCount(draft.blocks.length)
    })
    return () => {
      active = false
    }
  }, [])

  const openEditor = async () => {
    if (isExtension) {
      try {
        await sendMessage({ type: 'open-editor' })
        window.close()
        return
      } catch {
        // Fall back to opening the page directly.
      }
    }
    window.open(getURL('editor.html'), '_blank', 'noopener')
  }

  return (
    <main className="popup">
      <div className="popup__brand">
        <div className="popup__mark" aria-hidden="true">
          <span>&gt;_</span>
        </div>
        <div>
          <h1>Command Block Studio</h1>
          <p>Visual Minecraft command chain builder</p>
        </div>
      </div>

      <button className="button button--primary popup__cta" onClick={() => void openEditor()}>
        Open editor
        <span aria-hidden="true">↗</span>
      </button>

      <div className="popup__meta">
        <span className="pill">v{version}</span>
        <span className="popup__draft">
          {blockCount === null
            ? 'Loading draft…'
            : blockCount === 0
              ? 'No blocks yet'
              : `${blockCount} block${blockCount === 1 ? '' : 's'} in draft`}
        </span>
      </div>

      <p className="popup__hint">
        The editor opens in a full tab so you get room to build and can go fullscreen.
      </p>
    </main>
  )
}
