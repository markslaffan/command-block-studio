import { useId } from 'react'
import {
  findNode,
  registry,
  type ArgDef,
  type ArgValue,
  type CommandConfig,
  type CommandNode,
  type Segment,
  type VersionId,
} from '../commands'
import {
  createConfig,
  defaultSegment,
  segmentLabel,
  type BlockKind,
  type ChainBlock,
} from './chain'

interface ConfigEditorProps {
  config: CommandConfig
  onChange: (config: CommandConfig) => void
  version: VersionId
  compact?: boolean
}

interface ArgInputProps {
  arg: ArgDef
  value: ArgValue
  onChange: (value: ArgValue) => void
  version: VersionId
}

const LONG_TYPES = new Set(['text', 'rawJson', 'nbt', 'numberProvider'])

function ArgInput({ arg, value, onChange, version }: ArgInputProps) {
  const listId = useId()

  if (arg.type === 'command') {
    const nested: CommandConfig =
      typeof value === 'object' && value !== null && 'commandId' in value
        ? value
        : createConfig('say', version)
    return (
      <div className="arg-field arg-field--nested">
        <span className="arg-field__label">{arg.label}</span>
        <ConfigEditor config={nested} onChange={onChange} version={version} compact />
      </div>
    )
  }

  const text = value === undefined || value === null ? '' : String(value)
  const numeric = arg.type === 'integer' || arg.type === 'float' || arg.type === 'number'
  const parse = (raw: string): ArgValue => (numeric ? Number(raw) : raw)

  if (arg.type === 'boolean') {
    return (
      <label className="arg-field">
        <span className="arg-field__label">{arg.label}</span>
        <select value={text || 'false'} onChange={(event) => onChange(event.target.value === 'true')}>
          <option value="false">false</option>
          <option value="true">true</option>
        </select>
      </label>
    )
  }

  const input = arg.options?.length ? (
    <>
      <input
        className="input"
        list={listId}
        value={text}
        placeholder={arg.placeholder}
        onChange={(event) => onChange(parse(event.target.value))}
        aria-label={arg.label}
      />
      <datalist id={listId}>
        {arg.options.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>
    </>
  ) : numeric ? (
    <input
      className="input"
      type="number"
      min={arg.min}
      max={arg.max}
      value={text}
      placeholder={arg.placeholder}
      onChange={(event) => onChange(parse(event.target.value))}
      aria-label={arg.label}
    />
  ) : LONG_TYPES.has(arg.type) ? (
    <textarea
      className="input arg-textarea"
      rows={2}
      value={text}
      placeholder={arg.placeholder}
      onChange={(event) => onChange(event.target.value)}
      aria-label={arg.label}
    />
  ) : (
    <input
      className="input"
      value={text}
      placeholder={arg.placeholder}
      onChange={(event) => onChange(event.target.value)}
      aria-label={arg.label}
    />
  )

  return (
    <label className="arg-field">
      <span className="arg-field__label">
        {arg.label}
        {arg.required && <span className="arg-required"> *</span>}
      </span>
      {input}
      {arg.help && <small className="arg-help">{arg.help}</small>}
    </label>
  )
}

export function ConfigEditor({ config, onChange, version, compact = false }: ConfigEditorProps) {
  const def = registry.get(config.commandId, version)
  const commands = registry.list(version)
  const segments = config.segments
  const available = def ? registry.availableNodes(def, segments, version) : []

  const updateArg = (index: number, argId: string, value: ArgValue) => {
    const next = segments.map((segment, position) =>
      position === index
        ? { ...segment, args: { ...segment.args, [argId]: value } }
        : segment,
    )
    onChange({ ...config, segments: next })
  }

  const moveSegment = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= segments.length) return
    const next = [...segments]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange({ ...config, segments: next })
  }

  const changeNode = (index: number, nodeId: string) => {
    if (!def) return
    const next = segments.slice(0, index)
    next.push(defaultSegment(def, nodeId, version))

    // Keep following segments only while they are still reachable.
    const allowed = new Set(registry.availableNodes(def, next, version).map((node) => node.id))
    for (const segment of segments.slice(index + 1)) {
      if (!allowed.has(segment.nodeId)) break
      next.push(segment)
      allowed.clear()
      for (const node of registry.availableNodes(def, next, version)) allowed.add(node.id)
    }
    onChange({ ...config, segments: next })
  }

  const preview = (() => {
    try {
      return { text: registry.serialize(config, version) }
    } catch (error) {
      return { text: `/${config.commandId} …`, error: String(error) }
    }
  })()

  return (
    <div className={`config-editor${compact ? ' config-editor--compact' : ''}`}>
      <label className="field config-command">
        <span>Command</span>
        <select
          value={config.commandId}
          onChange={(event) => onChange(createConfig(event.target.value, version))}
        >
          {!commands.some((command) => command.id === config.commandId) && (
            <option value={config.commandId}>{config.commandId}</option>
          )}
          {commands.map((command) => (
            <option key={command.id} value={command.id}>
              /{command.name}
            </option>
          ))}
        </select>
      </label>

      <div className="segment-list">
        {segments.map((segment, index) => {
          const node: CommandNode | undefined = def ? findNode(def, segment.nodeId) : undefined
          const variants: CommandNode[] = def ? registry.variants(def, segment.nodeId, version) : []
          const choices = variants.length > 0 ? variants : node ? [node] : []
          const labels = choices.map((choice) => ({
            node: choice,
            label: def ? segmentLabel(def, choice.id) : choice.label,
          }))

          return (
            <div className="segment-row" key={`${segment.nodeId}-${index}`}>
              <div className="segment-row__head">
                <span className="segment-row__index">{index + 1}</span>
                <select
                  className="segment-select"
                  value={segment.nodeId}
                  aria-label={`Segment ${index + 1} variant`}
                  onChange={(event) => changeNode(index, event.target.value)}
                >
                  {labels.map(({ node: choice, label }) => (
                    <option key={choice.id} value={choice.id}>
                      {label}
                    </option>
                  ))}
                </select>
                <div className="segment-row__controls">
                  <button
                    className="icon-button"
                    type="button"
                    disabled={index === 0}
                    title="Move step earlier"
                    aria-label="Move step earlier"
                    onClick={() => moveSegment(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    className="icon-button"
                    type="button"
                    disabled={index === segments.length - 1}
                    title="Move step later"
                    aria-label="Move step later"
                    onClick={() => moveSegment(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    className="icon-button icon-button--danger"
                    type="button"
                    title="Remove step"
                    aria-label="Remove step"
                    onClick={() =>
                      onChange({ ...config, segments: segments.filter((_, i) => i !== index) })
                    }
                  >
                    ×
                  </button>
                </div>
              </div>

              {node?.help && <p className="segment-help">{node.help}</p>}

              {(node?.args?.length ?? 0) > 0 && (
                <div className="arg-grid">
                  {node?.args?.map((arg) => (
                    <ArgInput
                      key={arg.id}
                      arg={arg}
                      value={segment.args[arg.id]}
                      version={version}
                      onChange={(value) => updateArg(index, arg.id, value)}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {available.length > 0 && (
        <div className="add-options">
          <span className="eyebrow">Add step</span>
          <div className="chip-row">
            {available.map((node) => (
              <button
                className="chip"
                type="button"
                key={node.id}
                onClick={() =>
                  onChange({
                    ...config,
                    segments: [...segments, defaultSegment(def!, node.id, version)],
                  })
                }
              >
                + {def ? segmentLabel(def, node.id) : node.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="arg-field">
        <span className="arg-field__label">Raw trailing tokens</span>
        <input
          className="input"
          value={config.rawTail ?? ''}
          placeholder="Unparsed text is preserved verbatim"
          onChange={(event) =>
            onChange({ ...config, rawTail: event.target.value || undefined })
          }
          aria-label="Raw trailing tokens"
        />
      </label>

      {!compact && (
        <div className="preview-panel">
          <span className="eyebrow">Live command</span>
          <code className={`preview-code${preview.error ? ' is-error' : ''}`}>
            {preview.text}
          </code>
          {preview.error && <small className="arg-help">{preview.error}</small>}
        </div>
      )}
    </div>
  )
}

interface CommandFormProps {
  block: ChainBlock
  onChange: (block: ChainBlock) => void
  version: VersionId
}

export function CommandForm({ block, onChange, version }: CommandFormProps) {
  const patch = (changes: Partial<ChainBlock>) => onChange({ ...block, ...changes })

  return (
    <div className="command-form">
      <div className="inspector-heading">
        <h3>/{block.config.commandId}</h3>
        <p>Set block behavior, then build the command from its schema.</p>
      </div>

      <div className="form-section">
        <span className="eyebrow">Block behavior</span>
        <div className="field-grid">
          <label className="field">
            <span>Type</span>
            <select
              value={block.kind}
              onChange={(event) => {
                const kind = event.target.value as BlockKind
                patch({ kind, auto: kind === 'impulse' ? false : block.auto })
              }}
            >
              <option value="impulse">Impulse</option>
              <option value="chain">Chain</option>
              <option value="repeat">Repeat</option>
            </select>
          </label>
          <label className="field">
            <span>Tick delay</span>
            <input
              className="input"
              type="number"
              min={0}
              value={block.tickDelay}
              onChange={(event) =>
                patch({ tickDelay: Math.max(0, Number(event.target.value) || 0) })
              }
            />
          </label>
        </div>
        <div className="toggle-grid">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={block.conditional}
              onChange={(event) => patch({ conditional: event.target.checked })}
            />
            Conditional
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={block.needsRedstone}
              onChange={(event) => patch({ needsRedstone: event.target.checked })}
            />
            Needs redstone
          </label>
          {block.kind !== 'impulse' && (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={block.auto}
                onChange={(event) => patch({ auto: event.target.checked })}
              />
              Auto
            </label>
          )}
        </div>
      </div>

      <div className="form-section">
        <span className="eyebrow">Command configuration</span>
        <ConfigEditor
          config={block.config}
          onChange={(config) => patch({ config })}
          version={version}
        />
      </div>
    </div>
  )
}
