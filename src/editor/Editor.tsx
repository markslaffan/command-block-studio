import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  VERSION_LABELS,
  commandSignatures,
  registry,
  type VersionId,
} from '../commands'
import { copyText } from '../shared/clipboard'
import { getVersion } from '../shared/extension'
import { loadDraft, saveDraft } from '../shared/storage'
import {
  cloneBlock,
  createBlock,
  isChainBlock,
  makeId,
  previewBlock,
  type ChainBlock,
} from './chain'
import { CommandForm } from './CommandForm'
import {
  canRedo,
  canUndo,
  createHistory,
  historyReducer,
  type EditorSnapshot,
} from './history'
import {
  FACINGS,
  countCommandLines,
  parseCommandLines,
  serializeExport,
  type ExportFormat,
  type Facing,
} from './io'
import { parseProject, serializeProject } from './project'

const TARGETS = Object.keys(VERSION_LABELS) as VersionId[]
const INITIAL_SNAPSHOT: EditorSnapshot = {
  blocks: [],
  target: 'java-26.3',
  selectedId: null,
}
const IS_MAC =
  typeof navigator !== 'undefined' && /Mac|iP(hone|ad|od)/.test(navigator.platform)
const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl'
const FULLSCREEN_SHORTCUT = `${MOD_KEY}⇧F`
const UNDO_SHORTCUT = `${MOD_KEY}Z`
const REDO_SHORTCUT = `${MOD_KEY}⇧Z`

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

interface SortableBlockCardProps {
  block: ChainBlock
  index: number
  selected: boolean
  version: VersionId
  warning?: string
  onSelect: (id: string) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
}

function SortableBlockCard({
  block,
  index,
  selected,
  version,
  warning,
  onSelect,
  onDuplicate,
  onDelete,
}: SortableBlockCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
  })
  const preview = previewBlock(block, version)
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform) ?? undefined,
    transition,
    zIndex: isDragging ? 2 : undefined,
  }
  const stop = (event: MouseEvent) => event.stopPropagation()

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`chain-card${selected ? ' is-selected' : ''}${isDragging ? ' is-dragging' : ''}`}
      onClick={() => onSelect(block.id)}
    >
      <div className="chain-card__head">
        <button
          className="drag-handle"
          type="button"
          {...attributes}
          {...listeners}
          onClick={stop}
          aria-label={`Drag block ${index + 1}`}
          title="Drag to reorder"
        >
          ⠿
        </button>
        <span className="chain-card__index">{index + 1}</span>
        <div className="chain-card__title">
          <strong>/{block.config.commandId}</strong>
          <code className={preview.error ? 'is-error' : ''}>{preview.text}</code>
        </div>
        <div className="chain-card__actions">
          <button
            className="icon-button"
            type="button"
            title="Duplicate block"
            aria-label="Duplicate block"
            onClick={(event) => {
              stop(event)
              onDuplicate(block.id)
            }}
          >
            ⧉
          </button>
          <button
            className="icon-button icon-button--danger"
            type="button"
            title="Delete block"
            aria-label="Delete block"
            onClick={(event) => {
              stop(event)
              onDelete(block.id)
            }}
          >
            ×
          </button>
        </div>
      </div>

      <div className="chain-card__meta">
        <span className={`badge badge--${block.kind}`}>{block.kind}</span>
        {block.conditional && <span className="badge">conditional</span>}
        {block.needsRedstone && <span className="badge">needs redstone</span>}
        {block.kind !== 'impulse' && (
          <span className="badge">{block.auto ? 'auto' : `${block.tickDelay} tick delay`}</span>
        )}
        {warning && (
          <span className="badge badge--warn" title={warning}>
            ⚠ incompatible
          </span>
        )}
        {preview.error && <span className="badge badge--error">incomplete</span>}
      </div>
    </article>
  )
}

export function Editor() {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [history, dispatchHistory] = useReducer(
    historyReducer,
    INITIAL_SNAPSHOT,
    createHistory,
  )
  const { blocks, target, selectedId } = history.present
  const [query, setQuery] = useState('')
  const [selectedCommandId, setSelectedCommandId] = useState('say')
  const [hydrated, setHydrated] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [format, setFormat] = useState<ExportFormat>('commands')
  const [origin, setOrigin] = useState('~ ~ ~')
  const [facing, setFacing] = useState<Facing>('east')
  const [dialog, setDialog] = useState<'paste' | 'project' | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [pasteText, setPasteText] = useState('')
  const [pasteAppend, setPasteAppend] = useState(false)
  const [projectText, setProjectText] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const extensionVersion = getVersion()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const commit = useCallback(
    (patch: Partial<EditorSnapshot>, key?: string) => {
      dispatchHistory({
        type: 'commit',
        snapshot: { ...history.present, ...patch },
        key,
        now: Date.now(),
      })
    },
    [history.present],
  )
  const undo = useCallback(() => dispatchHistory({ type: 'undo' }), [])
  const redo = useCallback(() => dispatchHistory({ type: 'redo' }), [])
  const selectBlock = useCallback(
    (id: string) => dispatchHistory({ type: 'select', selectedId: id }),
    [],
  )

  useEffect(() => {
    const selected = blocks.find((block) => block.id === selectedId)
    if (selected) setSelectedCommandId(selected.config.commandId)
  }, [blocks, selectedId])

  useEffect(() => {
    let cancelled = false
    void loadDraft().then((draft) => {
      if (cancelled) return
      const restored = draft.blocks.filter(isChainBlock)
      const version = TARGETS.includes(draft.version) ? draft.version : INITIAL_SNAPSHOT.target
      dispatchHistory({
        type: 'reset',
        snapshot: {
          blocks: restored,
          target: version,
          selectedId: restored[0]?.id ?? null,
        },
      })
      setHydrated(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!hydrated) return
    const timer = window.setTimeout(() => {
      void saveDraft({ version: target, blocks, updatedAt: Date.now() }).then(() =>
        setSavedAt(Date.now()),
      )
    }, 400)
    return () => window.clearTimeout(timer)
  }, [blocks, target, hydrated])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      // Fullscreen can be blocked by the browser; ignore it in dev previews.
    }
  }, [])

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      const modified = event.metaKey || event.ctrlKey

      if (modified && event.shiftKey && key === 'f') {
        event.preventDefault()
        void toggleFullscreen()
        return
      }

      // Let inputs keep their native text-level undo behavior.
      if (!modified || isTextEntry(event.target)) return

      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      } else if (key === 'y') {
        event.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [redo, toggleFullscreen, undo])

  const addBlock = useCallback(
    (commandId: string) => {
      const block = createBlock(commandId, blocks.length === 0 ? 'impulse' : 'chain', target)
      commit({ blocks: [...blocks, block], selectedId: block.id })
      setSelectedCommandId(block.config.commandId)
    },
    [blocks, commit, target],
  )

  const updateBlock = useCallback(
    (block: ChainBlock) => {
      commit(
        { blocks: blocks.map((entry) => (entry.id === block.id ? block : entry)) },
        `edit:${block.id}`,
      )
    },
    [blocks, commit],
  )

  const duplicateBlock = useCallback(
    (id: string) => {
      const index = blocks.findIndex((block) => block.id === id)
      if (index < 0) return
      const copy = { ...cloneBlock(blocks[index]), id: makeId() }
      commit({
        blocks: [...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)],
        selectedId: copy.id,
      })
    },
    [blocks, commit],
  )

  const deleteBlock = useCallback(
    (id: string) => {
      const index = blocks.findIndex((block) => block.id === id)
      if (index < 0) return
      const next = blocks.filter((block) => block.id !== id)
      commit({
        blocks: next,
        selectedId:
          selectedId === id ? (next[Math.min(index, next.length - 1)]?.id ?? null) : selectedId,
      })
    },
    [blocks, commit, selectedId],
  )

  const onDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (!over || active.id === over.id) return
      const oldIndex = blocks.findIndex((block) => block.id === active.id)
      const newIndex = blocks.findIndex((block) => block.id === over.id)
      if (oldIndex < 0 || newIndex < 0) return
      commit({ blocks: arrayMove(blocks, oldIndex, newIndex) })
    },
    [blocks, commit],
  )

  const commands = registry.list(target)
  const categories = [...new Set(commands.map((command) => command.category))]
  const needle = query.trim().toLowerCase()
  const filtered = commands.filter((command) =>
    `${command.name} ${command.summary} ${command.category}`.toLowerCase().includes(needle),
  )
  const selectedBlock = blocks.find((block) => block.id === selectedId) ?? null
  const placeholder = registry.get(selectedCommandId, target) ?? commands[0]

  const warningRows = blocks.flatMap((block, index) =>
    registry
      .incompatibilities(block.config, target)
      .map((issue) => ({ blockId: block.id, label: `Block ${index + 1}: ${issue}` })),
  )
  const warningByBlock = new Map<string, string>()
  for (const row of warningRows) {
    if (!warningByBlock.has(row.blockId)) warningByBlock.set(row.blockId, row.label)
  }
  const selectedWarnings = selectedBlock
    ? registry.incompatibilities(selectedBlock.config, target)
    : []

  const { exportText, exportError } = useMemo(() => {
    try {
      return {
        exportText: serializeExport(blocks, target, format, { origin, facing }),
        exportError: null as string | null,
      }
    } catch (error) {
      return {
        exportText: '',
        exportError: error instanceof Error ? error.message : String(error),
      }
    }
  }, [blocks, target, format, origin, facing])

  const handleCopy = useCallback(async () => {
    if (!exportText || exportError) return
    const copied = await copyText(exportText)
    const unit = format === 'commands' ? 'command line' : 'placement line'
    setNotice(
      copied
        ? `Copied ${blocks.length} ${unit}${blocks.length === 1 ? '' : 's'}`
        : 'Copy failed — expand Export preview and copy manually',
    )
  }, [blocks.length, exportError, exportText, format])

  const openPaste = useCallback(() => {
    setPasteText('')
    setPasteAppend(false)
    setDialogError(null)
    setDialog('paste')
  }, [])

  const openProject = useCallback(() => {
    setProjectText(serializeProject(target, blocks))
    setDialogError(null)
    setDialog('project')
  }, [blocks, target])

  const closeDialog = useCallback(() => {
    setDialog(null)
    setDialogError(null)
  }, [])

  const applyPaste = useCallback(() => {
    const result = parseCommandLines(pasteText, target)
    if (result.blocks.length === 0) {
      setDialogError('No command lines found in that text')
      return
    }
    const first = result.blocks[0]
    commit({
      blocks: pasteAppend ? [...blocks, ...result.blocks] : result.blocks,
      selectedId: first.id,
    })
    setSelectedCommandId(first.config.commandId)
    setDialog(null)
    setPasteText('')
    setDialogError(null)
    const rawCount = result.errors.length
    setNotice(
      `Imported ${result.blocks.length} block${result.blocks.length === 1 ? '' : 's'}` +
        (rawCount ? ` · ${rawCount} warning${rawCount === 1 ? '' : 's'}` : ''),
    )
  }, [blocks, commit, pasteAppend, pasteText, target])

  const applyProject = useCallback(() => {
    try {
      const payload = parseProject(projectText)
      const first = payload.blocks[0]
      commit({
        target: payload.version,
        blocks: payload.blocks,
        selectedId: first?.id ?? null,
      })
      setSelectedCommandId(first?.config.commandId ?? 'say')
      setDialog(null)
      setDialogError(null)
      setNotice(
        `Loaded project with ${payload.blocks.length} block${payload.blocks.length === 1 ? '' : 's'}`,
      )
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : String(error))
    }
  }, [commit, projectText])

  const copyProject = useCallback(async () => {
    const copied = await copyText(projectText)
    setDialogError(copied ? null : 'Copy failed — select the JSON and copy manually')
  }, [projectText])

  return (
    <div className={`app${isFullscreen ? ' app--fullscreen' : ''}`}>
      <header className="topbar">
        <div className="brand">
          <div className="brand__mark" aria-hidden="true">
            <span>&gt;_</span>
          </div>
          <div>
            <h1>Command Block Studio</h1>
            <p>Visual chain editor</p>
          </div>
        </div>

        <div className="topbar__actions">
          <label className="field field--inline">
            <span>Target</span>
            <select
              value={target}
              onChange={(event) => commit({ target: event.target.value as VersionId })}
              aria-label="Target Minecraft version"
            >
              {TARGETS.map((id) => (
                <option key={id} value={id}>
                  {VERSION_LABELS[id]}
                </option>
              ))}
            </select>
          </label>

          <label className="field field--inline">
            <span>Export</span>
            <select
              value={format}
              onChange={(event) => setFormat(event.target.value as ExportFormat)}
              aria-label="Export format"
            >
              <option value="commands">Plain commands</option>
              <option value="setblock">Setblock placements</option>
            </select>
          </label>

          <div className="toolbar-group" role="group" aria-label="History">
            <button
              className="button button--icon"
              type="button"
              disabled={!canUndo(history)}
              title={`Undo (${UNDO_SHORTCUT})`}
              aria-label="Undo"
              onClick={undo}
            >
              ↶
            </button>
            <button
              className="button button--icon"
              type="button"
              disabled={!canRedo(history)}
              title={`Redo (${REDO_SHORTCUT})`}
              aria-label="Redo"
              onClick={redo}
            >
              ↷
            </button>
          </div>

          <button
            className="button"
            disabled={!blocks.length || Boolean(exportError)}
            title={
              exportError ??
              (format === 'setblock'
                ? 'Copy Java /setblock placement commands'
                : 'Copy one command line per block')
            }
            onClick={() => void handleCopy()}
          >
            Copy
          </button>
          <button className="button" onClick={openPaste} title="Paste commands into the chain">
            Paste
          </button>
          <button className="button" onClick={openProject} title="Export or import project JSON">
            Project JSON
          </button>
          <button
            className="button button--primary"
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-pressed={isFullscreen}
            title={`${isFullscreen ? 'Exit' : 'Enter'} fullscreen (${FULLSCREEN_SHORTCUT})`}
          >
            {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            <kbd>{FULLSCREEN_SHORTCUT}</kbd>
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="panel panel--palette" aria-label="Command palette">
          <div className="panel__header">
            <h2>Commands</h2>
            <span className="pill">{VERSION_LABELS[target]} · {commands.length}</span>
          </div>
          <div className="panel__body">
            <input
              className="input"
              type="search"
              placeholder="Search commands…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search commands"
            />
            <p className="panel__note">Click a command to add it to the chain.</p>
            <div className="command-groups">
              {categories.map((category) => {
                const entries = filtered.filter((command) => command.category === category)
                if (entries.length === 0) return null
                return (
                  <div className="command-group" key={category}>
                    <h3>{category}</h3>
                    {entries.map((command) => (
                      <button
                        className="command-card"
                        key={command.id}
                        onClick={() => addBlock(command.id)}
                        type="button"
                        title={`Add /${command.name} to the chain`}
                      >
                        <span className="command-card__name">/{command.name}</span>
                        <span className="command-card__summary">{command.summary}</span>
                      </button>
                    ))}
                  </div>
                )
              })}
              {filtered.length === 0 && <p className="empty-text">No matching commands.</p>}
            </div>
          </div>
        </aside>

        <section className="canvas" aria-label="Command chain canvas">
          <div className="canvas__toolbar">
            <div>
              <h2>Chain canvas</h2>
              <p>Drag blocks to reorder. Click one to edit its command.</p>
            </div>
            <div className="canvas__toolbar-actions">
              <span className="pill pill--muted">{blocks.length} blocks</span>
              {blocks.length > 0 && (
                <button
                  className="button button--small"
                  type="button"
                  onClick={() => commit({ blocks: [], selectedId: null })}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {warningRows.length > 0 && (
            <div className="compat-banner" role="status">
              <span className="eyebrow">
                ⚠ {warningRows.length} compatibility {warningRows.length === 1 ? 'warning' : 'warnings'} with {VERSION_LABELS[target]}
              </span>
              <ul>
                {warningRows.slice(0, 4).map((row) => (
                  <li key={`${row.blockId}-${row.label}`}>{row.label}</li>
                ))}
                {warningRows.length > 4 && <li>…and {warningRows.length - 4} more</li>}
              </ul>
            </div>
          )}

          <details className="export-details">
            <summary>
              <span className="eyebrow">
                Export preview · {format === 'commands' ? 'Plain commands' : 'Setblock placements'} ·{' '}
                {blocks.length} {blocks.length === 1 ? 'line' : 'lines'}
              </span>
            </summary>
            {format === 'setblock' && !exportError && (
              <div className="export-options">
                <label className="field">
                  <span>First position</span>
                  <input
                    className="input"
                    value={origin}
                    onChange={(event) => setOrigin(event.target.value)}
                    aria-label="First placement position"
                    placeholder="~ ~ ~"
                  />
                </label>
                <label className="field">
                  <span>Chain direction</span>
                  <select
                    value={facing}
                    onChange={(event) => setFacing(event.target.value as Facing)}
                    aria-label="Chain direction"
                  >
                    {FACINGS.map((direction) => (
                      <option key={direction} value={direction}>
                        {direction}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {exportError ? (
              <div className="compat-panel" role="status">
                {exportError}
              </div>
            ) : (
              <pre>{exportText || 'Add a block to build the export.'}</pre>
            )}
          </details>

          <div className="canvas__surface canvas__surface--scroll">
            {blocks.length === 0 ? (
              <div className="empty-chain">
                <div className="ghost-node ghost-node--add">
                  <span className="ghost-node__plus" aria-hidden="true">
                    +
                  </span>
                  <div>
                    <strong>Start your chain</strong>
                    <small>Pick a command from the palette on the left.</small>
                  </div>
                </div>
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext
                  items={blocks.map((block) => block.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="chain-list">
                    {blocks.map((block, index) => (
                      <div className="chain-item" key={block.id}>
                        <SortableBlockCard
                          block={block}
                          index={index}
                          selected={block.id === selectedId}
                          version={target}
                          warning={warningByBlock.get(block.id)}
                          onSelect={selectBlock}
                          onDuplicate={duplicateBlock}
                          onDelete={deleteBlock}
                        />
                        {index < blocks.length - 1 && (
                          <div className="connector connector--compact" aria-hidden="true">
                            <span className="connector__line" />
                            <span className="connector__label">
                              {blocks[index + 1].conditional ? 'conditional' : 'always'}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>
        </section>

        <aside className="panel panel--inspector" aria-label="Block inspector">
          <div className="panel__header">
            <h2>Inspector</h2>
            {selectedBlock && (
              <span className="pill pill--muted">
                Block {blocks.findIndex((block) => block.id === selectedBlock.id) + 1}
              </span>
            )}
          </div>
          <div className="panel__body">
            {selectedBlock ? (
              <>
                {selectedWarnings.length > 0 && (
                  <div className="compat-panel">
                    <span className="eyebrow">Version warnings</span>
                    <ul>
                      {selectedWarnings.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <CommandForm block={selectedBlock} onChange={updateBlock} version={target} />
              </>
            ) : (
              <>
                <p className="panel__note">
                  Select a chain block to edit its mode, conditions, delay, and command arguments.
                </p>
                <div className="inspector-heading">
                  <h3>/{placeholder?.name ?? selectedCommandId}</h3>
                  <p>{placeholder?.summary ?? 'No compatible commands for this target.'}</p>
                  <span className="pill pill--muted">{placeholder?.category ?? 'Unknown'}</span>
                </div>
                {placeholder && (
                  <div className="signature-list">
                    <span className="eyebrow">Variants from schema</span>
                    {commandSignatures(placeholder, 6).map((signature, index) => (
                      <code key={`${signature}-${index}`}>{signature}</code>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </div>

      {dialog && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event: MouseEvent<HTMLDivElement>) => {
            if (event.target === event.currentTarget) closeDialog()
          }}
        >
          <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
            <header className="dialog__head">
              <h2 id="dialog-title">
                {dialog === 'paste' ? 'Paste commands' : 'Project JSON'}
              </h2>
              <button
                className="icon-button"
                type="button"
                aria-label="Close dialog"
                onClick={closeDialog}
              >
                ×
              </button>
            </header>

            <div className="dialog__body">
              {dialog === 'paste' ? (
                <>
                  <p className="panel__note">
                    Paste one command per line, or paste the /setblock placements exported by this
                    tool. Lines that do not match the {VERSION_LABELS[target]} schema stay as
                    editable raw commands.
                  </p>
                  <textarea
                    className="input textarea"
                    value={pasteText}
                    onChange={(event) => setPasteText(event.target.value)}
                    placeholder={'/say Hello\n/execute as @s run say Hi'}
                    aria-label="Command text to import"
                    spellCheck={false}
                  />
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={pasteAppend}
                      onChange={(event) => setPasteAppend(event.target.checked)}
                    />
                    Append to current chain
                  </label>
                </>
              ) : (
                <>
                  <p className="panel__note">
                    Project JSON includes the target, chain order, block behavior, and command
                    configs. Copy it to save, or replace the text to load another project.
                  </p>
                  <textarea
                    className="input textarea"
                    value={projectText}
                    onChange={(event) => setProjectText(event.target.value)}
                    aria-label="Project JSON"
                    spellCheck={false}
                  />
                </>
              )}
              {dialogError && <div className="compat-panel">{dialogError}</div>}
            </div>

            <footer className="dialog__actions">
              <button className="button" type="button" onClick={closeDialog}>
                Cancel
              </button>
              {dialog === 'paste' ? (
                <button
                  className="button button--primary"
                  type="button"
                  onClick={applyPaste}
                  disabled={countCommandLines(pasteText) === 0}
                >
                  Import {countCommandLines(pasteText)} line
                  {countCommandLines(pasteText) === 1 ? '' : 's'}
                </button>
              ) : (
                <>
                  <button className="button" type="button" onClick={() => void copyProject()}>
                    Copy JSON
                  </button>
                  <button className="button button--primary" type="button" onClick={applyProject}>
                    Load JSON
                  </button>
                </>
              )}
            </footer>
          </section>
        </div>
      )}

      <footer className="statusbar">
        <span className="status-dot" aria-hidden="true" />
        {notice ??
          `Phase 6 undo/redo · ${VERSION_LABELS[target]} · ${blocks.length} blocks`}
        <span className="statusbar__separator">•</span>
        {savedAt ? `Autosaved ${new Date(savedAt).toLocaleTimeString()}` : 'Autosave on'}
        <span className="statusbar__separator">•</span>
        Extension v{extensionVersion}
        <span className="statusbar__separator">•</span>
        {isFullscreen ? 'Fullscreen · Esc to exit' : `Fullscreen shortcut: ${FULLSCREEN_SHORTCUT}`}
      </footer>
    </div>
  )
}
