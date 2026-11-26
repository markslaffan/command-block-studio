import {
  findNode,
  findNodePath,
  registry,
  type ArgDef,
  type ArgValue,
  type CommandConfig,
  type CommandDefinition,
  type CommandNode,
  type Segment,
  type VersionId,
} from '../commands'

export type BlockKind = 'impulse' | 'chain' | 'repeat'

export interface ChainBlock {
  id: string
  kind: BlockKind
  conditional: boolean
  needsRedstone: boolean
  auto: boolean
  tickDelay: number
  config: CommandConfig
}

let sequence = 0

export function makeId(): string {
  sequence += 1
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `block-${Date.now()}-${sequence}`
}

function isSupported(node: CommandNode, version: VersionId): boolean {
  return !node.versions || node.versions.includes(version)
}

export function defaultArgValue(arg: ArgDef, version: VersionId = 'java-26.3'): ArgValue {
  if (arg.default !== undefined) return arg.default
  if (
    (arg.type === 'block' || arg.type === 'item') &&
    arg.options?.includes('minecraft:stone')
  ) {
    return 'minecraft:stone'
  }
  if (arg.options?.length) return arg.options[0]

  switch (arg.type) {
    case 'command':
      return createConfig('say', version)
    case 'target':
      return '@s'
    case 'blockPos':
      return '~ ~ ~'
    case 'rotation':
      return '0 0'
    case 'block':
    case 'item':
      return 'minecraft:stone'
    case 'entityType':
      return 'minecraft:armor_stand'
    case 'effect':
      return 'minecraft:speed'
    case 'enchantment':
      return 'minecraft:sharpness'
    case 'sound':
      return 'minecraft:block.note_block.pling'
    case 'particle':
      return 'minecraft:smoke'
    case 'gamerule':
      return 'doFireTick'
    case 'rawJson':
      return '{"text":"Hello"}'
    case 'text':
      return 'Hello'
    case 'integer':
    case 'float':
    case 'number':
      return 0
    case 'boolean':
      return false
    case 'nbt':
      return arg.required ? '{}' : undefined
    case 'function':
      return 'namespace:path'
    case 'objective':
      return 'score'
    case 'range':
      return '0..'
    case 'uuid':
      return '00000000-0000-0000-0000-000000000000'
    case 'bossbar':
      return 'mybar'
    case 'lootTable':
      return 'minecraft:entities/zombie'
    case 'advancement':
      return 'minecraft:story/root'
    case 'scoreboardTeam':
      return 'team'
    case 'dimension':
      return 'minecraft:overworld'
    case 'displaySlot':
      return 'list'
    case 'numberProvider':
      return '0'
    case 'feature':
      return 'minecraft:tree'
    default:
      return arg.placeholder && !arg.placeholder.includes(' ')
        ? arg.placeholder
        : 'value'
  }
}

export function defaultSegment(
  def: CommandDefinition,
  nodeId: string,
  version: VersionId = 'java-26.3',
): Segment {
  const node = findNode(def, nodeId)
  const args: Record<string, ArgValue> = {}
  for (const arg of node?.args ?? []) {
    const value = defaultArgValue(arg, version)
    if (arg.required || value !== undefined) args[arg.id] = value
  }
  return { nodeId, args }
}

export function createConfig(commandId: string, version: VersionId = 'java-26.3'): CommandConfig {
  const def = registry.get(commandId, version)
  if (!def) return { commandId, segments: [] }

  const segments: Segment[] = []
  let available = (def.root.children ?? []).filter((node) => isSupported(node, version))
  let depth = 0

  // Walk down to a leaf that takes arguments so new blocks serialize to a
  // usable command instead of a bare keyword or an incomplete subcommand.
  while (available.length > 0 && depth < 8) {
    const node = available[0]
    segments.push(defaultSegment(def, node.id, version))
    depth += 1

    const children = (node.children ?? []).filter((child) => isSupported(child, version))
    if (children.length === 0) break
    available = children
  }

  return { commandId: def.id, segments }
}

export function createBlock(
  commandId: string,
  kind: BlockKind = 'impulse',
  version: VersionId = 'java-26.3',
): ChainBlock {
  return {
    id: makeId(),
    kind,
    conditional: false,
    needsRedstone: false,
    auto: kind !== 'impulse',
    tickDelay: 0,
    config: createConfig(commandId, version),
  }
}

export function isChainBlock(value: unknown): value is ChainBlock {
  if (!value || typeof value !== 'object') return false
  const block = value as Partial<ChainBlock>
  return (
    typeof block.id === 'string' &&
    typeof block.config === 'object' &&
    block.config !== null &&
    Array.isArray(block.config.segments) &&
    ['impulse', 'chain', 'repeat'].includes(String(block.kind))
  )
}

export function cloneBlock(block: ChainBlock): ChainBlock {
  return JSON.parse(JSON.stringify(block)) as ChainBlock
}

export function segmentLabel(def: CommandDefinition, nodeId: string): string {
  const path = findNodePath(def, nodeId)
  if (!path) return nodeId
  return path.slice(1).map((entry) => entry.keyword ?? entry.label).join(' ') || def.name
}

export function previewBlock(
  block: ChainBlock,
  version: VersionId = 'java-26.3',
): { text: string; error?: string } {
  try {
    return { text: registry.serialize(block.config, version) }
  } catch (error) {
    return {
      text: `/${block.config.commandId} …`,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}
