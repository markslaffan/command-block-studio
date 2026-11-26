import {
  RAW_COMMAND_ID,
  findNode,
  findNodePath,
  type ArgDef,
  type ArgValue,
  type CommandConfig,
  type CommandDefinition,
  VERSION_LABELS,
  type CommandNode,
  type Segment,
  type VersionId,
} from './schema'
import { java26Commands } from './data/java-26.3'
import { java121Commands } from './data/java-1.21'
import { bedrockCommands } from './data/bedrock'

export interface SerializeOptions {
  /** Nested commands such as `execute ... run ...` omit the leading slash. */
  leadingSlash?: boolean
}

export interface ParseResult {
  config: CommandConfig | null
  raw: string
  partial?: boolean
  error?: string
}

export function tokenize(input: string): string[] {
  const tokens: string[] = []
  let current = ''
  let quote: '"' | "'" | null = null
  let depth = 0
  let escaped = false

  for (const char of input) {
    if (escaped) {
      current += char
      escaped = false
      continue
    }
    if (char === '\\' && quote) {
      current += char
      escaped = true
      continue
    }
    if (quote) {
      current += char
      if (char === quote) quote = null
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      current += char
      continue
    }
    if (char === '{' || char === '[') {
      depth += 1
      current += char
      continue
    }
    if (char === '}' || char === ']') {
      depth = Math.max(0, depth - 1)
      current += char
      continue
    }
    if (/\s/.test(char) && depth === 0) {
      if (current) tokens.push(current)
      current = ''
      continue
    }
    current += char
  }

  if (current) tokens.push(current)
  return tokens
}

function tokenSpan(arg: ArgDef): number | 'rest' {
  switch (arg.type) {
    case 'blockPos':
      return 3
    case 'rotation':
      return 2
    case 'text':
      return 'rest'
    default:
      return 1
  }
}

function isSupported(node: CommandNode, version: VersionId): boolean {
  return !node.versions || node.versions.includes(version)
}

function argToString(value: ArgValue, arg: ArgDef): string {
  if (value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (typeof value === 'number') return String(value)

  const text = String(value).trim()
  if (
    arg.type === 'string' &&
    /\s/.test(text) &&
    !text.startsWith('{') &&
    !text.startsWith('[')
  ) {
    return `"${text.replace(/"/g, '\\"')}"`
  }
  return text
}

function parseValue(arg: ArgDef, raw: string): ArgValue {
  switch (arg.type) {
    case 'integer':
    case 'float':
    case 'number': {
      const parsed = Number(raw)
      return Number.isFinite(parsed) ? parsed : raw
    }
    case 'boolean':
      return raw === 'true'
    default:
      return raw
  }
}

export class CommandRegistry {
  private readonly definitions: CommandDefinition[]

  constructor(definitions: CommandDefinition[]) {
    this.definitions = definitions
  }

  list(version?: VersionId): CommandDefinition[] {
    if (!version) return [...this.definitions]
    return this.definitions.filter((def) => def.versions.includes(version))
  }

  get(idOrAlias: string, version?: VersionId): CommandDefinition | undefined {
    const needle = idOrAlias.replace(/^\//, '').toLowerCase()
    return this.definitions.find((def) => {
      if (version && !def.versions.includes(version)) return false
      return (
        def.id.toLowerCase() === needle ||
        def.name.toLowerCase() === needle ||
        def.aliases?.some((alias) => alias.toLowerCase() === needle)
      )
    })
  }

  /** Human-readable reasons a saved config cannot run on the target version. */
  incompatibilities(config: CommandConfig, version: VersionId): string[] {
    if (config.commandId === RAW_COMMAND_ID) return []
    const def = this.get(config.commandId, version)
    if (!def) {
      return [`/${config.commandId} is not available in ${VERSION_LABELS[version]}`]
    }

    const issues: string[] = []
    for (const segment of config.segments) {
      const node = findNode(def, segment.nodeId)
      if (!node) {
        issues.push(`Unknown step "${segment.nodeId}" in /${def.name}`)
        continue
      }
      if (!isSupported(node, version)) {
        issues.push(`"${node.label}" is not available in ${VERSION_LABELS[version]}`)
      }
      for (const value of Object.values(segment.args)) {
        if (value && typeof value === 'object' && 'commandId' in value) {
          issues.push(
            ...this.incompatibilities(value, version).map((issue) => `run: ${issue}`),
          )
        }
      }
    }
    return [...new Set(issues)]
  }

  /** Siblings at the same tree level, used to switch a segment's variant. */
  variants(
    def: CommandDefinition,
    nodeId: string,
    version: VersionId = 'java-26.3',
  ): CommandNode[] {
    const path = findNodePath(def, nodeId)
    const parent = path?.at(-2)
    const candidates = parent ? parent.children ?? [] : def.root.children ?? []
    return candidates.filter((node) => isSupported(node, version))
  }

  /**
   * Nodes that may be appended after (or inserted before) the given segments.
   * Repeatable nodes keep their parent level available, which is how chains
   * like `execute ... if ... unless ... run ...` are built.
   */
  availableNodes(
    def: CommandDefinition,
    segments: Segment[],
    version: VersionId = 'java-26.3',
    beforeIndex = segments.length,
  ): CommandNode[] {
    let available = (def.root.children ?? []).filter((node) => isSupported(node, version))
    const limit = Math.max(0, Math.min(beforeIndex, segments.length))

    for (let index = 0; index < limit; index += 1) {
      const segment = segments[index]
      const node = findNode(def, segment.nodeId)
      const path = findNodePath(def, segment.nodeId)
      if (!node || !path || !isSupported(node, version)) continue

      const direct = available.find((entry) => entry.id === node.id)
      if (direct) {
        const children = (direct.children ?? []).filter((child) => isSupported(child, version))
        available = direct.repeatable ? [...children, ...available] : children
      } else {
        const parent = path.at(-2)
        const siblings = (parent?.children ?? []).filter((child) => isSupported(child, version))
        const repeatable = path.some((entry) => entry.repeatable && entry.id !== def.root.id)
        available = repeatable ? [...siblings, ...available] : siblings
      }

      available = [...new Map(available.map((entry) => [entry.id, entry])).values()]
    }

    return available
  }

  serialize(
    config: CommandConfig,
    version: VersionId = 'java-26.3',
    options: SerializeOptions = {},
  ): string {
    if (config.commandId === RAW_COMMAND_ID) {
      const body = (config.rawTail ?? '').trim()
      return options.leadingSlash === false ? body : `/${body}`
    }

    const def = this.get(config.commandId, version)
    if (!def) throw new Error(`Unknown command "${config.commandId}" for ${version}`)

    const parts: string[] = [def.name]
    const emittedNodes = new Set<string>()

    for (const segment of config.segments) {
      const node = findNode(def, segment.nodeId)
      const path = findNodePath(def, segment.nodeId)
      if (!node || !path) throw new Error(`Unknown node "${segment.nodeId}" in /${def.name}`)
      if (!isSupported(node, version)) {
        throw new Error(`Node "${node.label}" is not available in ${version}`)
      }

      // A leaf selection (e.g. execute `if entity`) still emits its parent
      // keywords unless an earlier segment already emitted them.
      for (const ancestor of path.slice(0, -1)) {
        if (ancestor.keyword && !emittedNodes.has(ancestor.id)) {
          parts.push(ancestor.keyword)
          emittedNodes.add(ancestor.id)
        }
      }
      if (node.keyword && !emittedNodes.has(node.id)) {
        parts.push(node.keyword)
        emittedNodes.add(node.id)
      }

      for (const arg of node.args ?? []) {
        const value = segment.args[arg.id]

        if (arg.type === 'command') {
          if (!value) {
            if (arg.required) throw new Error(`Missing ${arg.label} in /${def.name}`)
            continue
          }
          if (typeof value === 'object' && 'commandId' in value) {
            parts.push(
              this.serialize(value, version, { leadingSlash: false }),
            )
          } else {
            parts.push(String(value))
          }
          continue
        }

        if (value === undefined || value === '') {
          if (arg.required) throw new Error(`Missing ${arg.label} in /${def.name}`)
          continue
        }
        parts.push(argToString(value, arg))
      }
    }

    if (config.rawTail) parts.push(config.rawTail)
    const body = parts.join(' ')
    return options.leadingSlash === false ? body : `/${body}`
  }

  parse(input: string, version: VersionId = 'java-26.3'): ParseResult {
    const raw = input.trim()
    if (!raw) {
      return { config: null, raw, error: 'Empty command' }
    }

    const tokens = tokenize(raw)
    if (!tokens.length) return { config: null, raw, error: 'Empty command' }
    tokens[0] = tokens[0].replace(/^\//, '')

    const def = this.get(tokens[0], version)
    if (!def) {
      return { config: null, raw, error: `Unknown command "${tokens[0]}"` }
    }

    const config: CommandConfig = { commandId: def.id, segments: [] }
    let index = 1
    let available = def.root.children ?? []
    let error: string | undefined

    while (index < tokens.length) {
      const keyword = tokens[index]
      let matched =
        available.find((candidate) => candidate.keyword === keyword && isSupported(candidate, version)) ??
        available.find((candidate) => candidate.keyword === undefined && isSupported(candidate, version))

      if (!matched) break

      if (matched.keyword) index += 1
      const segment: CommandConfig['segments'][number] = {
        nodeId: matched.id,
        args: {},
      }

      const childKeywords = new Set(
        (matched.children ?? []).map((child) => child.keyword).filter(Boolean) as string[],
      )

      for (const arg of matched.args ?? []) {
        if (arg.type === 'command') {
          if (index >= tokens.length) {
            if (arg.required) {
              error = `Missing ${arg.label} in /${def.name}`
              break
            }
            continue
          }
          const nestedText = tokens.slice(index).join(' ')
          const nested = this.parse(nestedText, version)
          segment.args[arg.id] = nested.config ?? nestedText
          index = tokens.length
          break
        }

        const span = tokenSpan(arg)
        const next = tokens[index]
        if (next === undefined || childKeywords.has(next)) {
          if (arg.required && next === undefined && span !== 'rest') {
            error = `Missing ${arg.label} in /${def.name}`
            break
          }
          continue
        }

        if (span === 'rest') {
          segment.args[arg.id] = tokens.slice(index).join(' ')
          index = tokens.length
        } else if (span > 1) {
          segment.args[arg.id] = tokens.slice(index, index + span).join(' ')
          index += span
        } else {
          segment.args[arg.id] = parseValue(arg, next)
          index += 1
        }
      }

      config.segments.push(segment)
      if (error) break

      const nextAvailable = [...(matched.children ?? [])]
      if (matched.repeatable) {
        for (const parentNode of available) {
          if (!nextAvailable.some((entry) => entry.id === parentNode.id)) {
            nextAvailable.push(parentNode)
          }
        }
      }
      available = nextAvailable
    }

    const rawTail = tokens.slice(index).join(' ')
    if (rawTail) config.rawTail = rawTail

    return {
      config,
      raw,
      partial: Boolean(rawTail) || Boolean(error),
      error,
    }
  }
}

export const registry = new CommandRegistry([
  ...java26Commands,
  ...java121Commands,
  ...bedrockCommands,
])
