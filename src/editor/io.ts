import {
  RAW_COMMAND_ID,
  registry,
  tokenize,
  type CommandConfig,
  type VersionId,
} from '../commands'
import { createBlock, previewBlock, type BlockKind, type ChainBlock } from './chain'

export type ExportFormat = 'commands' | 'setblock'
export type Facing = 'north' | 'east' | 'south' | 'west' | 'up' | 'down'

export interface PlacementOptions {
  origin?: string
  facing?: Facing
}

export interface PasteResult {
  blocks: ChainBlock[]
  errors: string[]
}

const BLOCK_IDS: Record<BlockKind, string> = {
  impulse: 'command_block',
  chain: 'chain_command_block',
  repeat: 'repeating_command_block',
}

const FACING_STEPS: Record<Facing, [number, number, number]> = {
  north: [0, 0, -1],
  east: [1, 0, 0],
  south: [0, 0, 1],
  west: [-1, 0, 0],
  up: [0, 1, 0],
  down: [0, -1, 0],
}

export const FACINGS = Object.keys(FACING_STEPS) as Facing[]

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)))
}

function offsetCoordinate(token: string, delta: number): string {
  if (/^~$/.test(token)) return delta === 0 ? '~' : `~${delta}`

  const relative = /^~(-?\d+(?:\.\d+)?)$/.exec(token)
  if (relative) {
    const value = Number(relative[1]) + delta
    return value === 0 ? '~' : `~${value}`
  }

  const absolute = Number(token)
  if (token.trim() !== '' && Number.isFinite(absolute)) {
    return formatNumber(absolute + delta)
  }

  // Keep unusual relative expressions (e.g. ^-1) untouched.
  return token
}

export function placementCoordinates(origin: string, facing: Facing, index: number): string {
  const parts = origin.trim().split(/\s+/)
  const coordinates = [parts[0] ?? '~', parts[1] ?? '~', parts[2] ?? '~']
  const [dx, dy, dz] = FACING_STEPS[facing]
  return coordinates
    .map((part, axis) => offsetCoordinate(part, [dx, dy, dz][axis] * index))
    .join(' ')
}

function snbtString(value: string): string {
  return JSON.stringify(value)
}

export function serializePlainCommands(blocks: ChainBlock[], version: VersionId): string {
  return blocks.map((block) => previewBlock(block, version).text).join('\n')
}

export function serializeSetblockPlacements(
  blocks: ChainBlock[],
  version: VersionId,
  options: PlacementOptions = {},
): string {
  if (version === 'bedrock') {
    throw new Error(
      'Bedrock /setblock cannot store command text. Use plain commands for Bedrock.',
    )
  }

  const origin = options.origin?.trim() || '~ ~ ~'
  const facing = options.facing ?? 'east'

  return blocks
    .map((block, index) => {
      const states = [
        `facing=${facing}`,
        ...(block.conditional ? ['conditional=true'] : []),
      ].join(',')
      const command = previewBlock(block, version).text.replace(/^\//, '')
      const auto = !block.needsRedstone && (block.kind === 'impulse' || block.auto)
      const nbt = `{Command:${snbtString(command)},auto:${auto ? '1b' : '0b'}}`
      return `/setblock ${placementCoordinates(origin, facing, index)} minecraft:${BLOCK_IDS[block.kind]}[${states}]${nbt} replace`
    })
    .join('\n')
}

export function serializeExport(
  blocks: ChainBlock[],
  version: VersionId,
  format: ExportFormat,
  options: PlacementOptions = {},
): string {
  if (format === 'setblock') return serializeSetblockPlacements(blocks, version, options)
  return serializePlainCommands(blocks, version)
}

export function rawConfig(text: string): CommandConfig {
  return {
    commandId: RAW_COMMAND_ID,
    segments: [],
    rawTail: text.replace(/^\//, '').trim(),
  }
}

function blockFromConfig(config: CommandConfig, kind: BlockKind, version: VersionId): ChainBlock {
  const block = createBlock('say', kind, version)
  return { ...block, config }
}

function readSnbtCommand(nbt: string): string | undefined {
  const match = /Command:"((?:\\.|[^"\\])*)"/.exec(nbt)
  if (!match) return undefined
  try {
    return JSON.parse(`"${match[1]}"`) as string
  } catch {
    return match[1].replace(/\\"/g, '"')
  }
}

function readSnbtAuto(nbt: string): boolean | undefined {
  const match = /(?:^|,)auto:([01])b?(?=,|$)/.exec(nbt)
  if (!match) return undefined
  return match[1] === '1'
}

/** Recognizes the /setblock lines emitted by serializeSetblockPlacements. */
export function parseSetblockLine(line: string, version: VersionId): ChainBlock | null {
  const tokens = tokenize(line)
  if (tokens.length < 5 || tokens[0].replace(/^\//, '') !== 'setblock') return null

  const match =
    /^(minecraft:)?(command_block|chain_command_block|repeating_command_block)(?:\[([^\]]*)\])?(?:\{(.*)\})?$/.exec(
      tokens[4],
    )
  if (!match) return null

  const nbt = match[4] ?? ''
  const command = readSnbtCommand(nbt)
  if (command === undefined) return null

  const names = match[2]
  const kind: BlockKind = names.includes('chain')
    ? 'chain'
    : names.includes('repeating')
      ? 'repeat'
      : 'impulse'
  const states = new Map(
    (match[3] ?? '')
      .split(',')
      .filter(Boolean)
      .map((entry) => entry.split('=') as [string, string]),
  )
  const auto = readSnbtAuto(nbt)
  const parsed = registry.parse(command, version)

  return {
    ...blockFromConfig(parsed.config ?? rawConfig(command), kind, version),
    conditional: states.get('conditional') === 'true',
    needsRedstone: auto === false,
    auto: auto !== false,
  }
}

export function countCommandLines(text: string): number {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#')).length
}

export function parseCommandLines(text: string, version: VersionId): PasteResult {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))

  const errors: string[] = []
  const blocks = lines.flatMap((line, index): ChainBlock[] => {
    const setblock = parseSetblockLine(line, version)
    if (setblock) return [setblock]

    const parsed = registry.parse(line, version)
    const kind: BlockKind = index === 0 ? 'impulse' : 'chain'
    const config = parsed.config ?? rawConfig(line)

    if (!parsed.config) {
      errors.push(`Kept "${line.replace(/^\//, '')}" as raw text`)
    } else if (parsed.error) {
      errors.push(`Block ${index + 1}: ${parsed.error}`)
    }

    return [blockFromConfig(config, kind, version)]
  })

  return { blocks, errors }
}
