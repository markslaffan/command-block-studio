export type VersionId = 'java-1.21' | 'java-26.3' | 'bedrock'

/** Config id used for pasted commands that do not match a schema definition. */
export const RAW_COMMAND_ID = '__raw__'

export const VERSION_LABELS: Record<VersionId, string> = {
  'java-1.21': 'Java 1.21.x',
  'java-26.3': 'Java 26.3',
  bedrock: 'Bedrock',
}

export type ArgType =
  | 'text'
  | 'string'
  | 'integer'
  | 'float'
  | 'boolean'
  | 'number'
  | 'enum'
  | 'target'
  | 'blockPos'
  | 'rotation'
  | 'block'
  | 'item'
  | 'entityType'
  | 'effect'
  | 'enchantment'
  | 'sound'
  | 'particle'
  | 'gamerule'
  | 'objective'
  | 'nbt'
  | 'rawJson'
  | 'function'
  | 'dimension'
  | 'slot'
  | 'slotSource'
  | 'range'
  | 'uuid'
  | 'command'
  | 'numberProvider'
  | 'postEffect'
  | 'feature'
  | 'lootTable'
  | 'advancement'
  | 'scoreboardTeam'
  | 'bossbar'
  | 'displaySlot'

export interface ArgDef {
  id: string
  label: string
  type: ArgType
  required?: boolean
  default?: string
  options?: string[]
  allowCustom?: boolean
  placeholder?: string
  help?: string
  min?: number
  max?: number
}

export interface CommandConfig {
  commandId: string
  segments: Segment[]
  /** Tokens the parser could not map to the schema, preserved verbatim. */
  rawTail?: string
}

export interface Segment {
  nodeId: string
  args: Record<string, ArgValue>
}

export type ArgValue = string | number | boolean | CommandConfig | undefined

export interface CommandNode {
  id: string
  label: string
  keyword?: string
  args?: ArgDef[]
  children?: CommandNode[]
  /** May be selected more than once, e.g. execute `as`/`at` modifiers. */
  repeatable?: boolean
  versions?: VersionId[]
  help?: string
}

export interface CommandDefinition {
  id: string
  name: string
  aliases?: string[]
  category: string
  summary: string
  versions: VersionId[]
  root: CommandNode
}

export function arg(
  id: string,
  label: string,
  type: ArgType,
  extra: Partial<ArgDef> = {},
): ArgDef {
  return { id, label, type, ...extra }
}

export function node(
  id: string,
  label: string,
  extra: Partial<CommandNode> = {},
): CommandNode {
  return { id, label, ...extra }
}

export function definition(
  id: string,
  name: string,
  category: string,
  summary: string,
  children: CommandNode[],
  extra: Partial<Omit<CommandDefinition, 'id' | 'name' | 'category' | 'summary' | 'root'>> = {},
): CommandDefinition {
  return {
    id,
    name,
    category,
    summary,
    versions: ['java-26.3'],
    root: node(`${id}-root`, name, { children }),
    ...extra,
  }
}

export function findNodePath(
  def: CommandDefinition,
  nodeId: string,
): CommandNode[] | undefined {
  const walk = (current: CommandNode, path: CommandNode[]): CommandNode[] | undefined => {
    const nextPath = [...path, current]
    if (current.id === nodeId) return nextPath
    for (const child of current.children ?? []) {
      const found = walk(child, nextPath)
      if (found) return found
    }
    return undefined
  }
  return walk(def.root, [])
}

export function findNode(def: CommandDefinition, nodeId: string): CommandNode | undefined {
  return findNodePath(def, nodeId)?.at(-1)
}

export function commandSignatures(def: CommandDefinition, limit = 8): string[] {
  const variants = def.root.children ?? []
  if (variants.length === 0) return [`/${def.name}`]

  const toSignature = (variant: CommandNode) => {
    const args = (variant.args ?? [])
      .map((a) => (a.required ? `<${a.label}>` : `[${a.label}]`))
      .join(' ')
    const base = variant.keyword ? `${def.name} ${variant.keyword}` : def.name
    return `/${base} ${args}`.trimEnd()
  }

  const signatures = variants.slice(0, limit).map(toSignature)
  if (variants.length > limit) signatures.push(`… +${variants.length - limit} more`)
  return signatures
}
