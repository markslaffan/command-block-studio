import { describe, expect, it } from 'vitest'
import { registry, type VersionId } from '../src/commands'
import { createBlock, type BlockKind, type ChainBlock } from '../src/editor/chain'
import {
  parseCommandLines,
  parseSetblockLine,
  placementCoordinates,
  serializePlainCommands,
  serializeSetblockPlacements,
} from '../src/editor/io'
import { parseProject, serializeProject } from '../src/editor/project'

function sayBlock(message: string, kind: BlockKind = 'impulse', version: VersionId = 'java-26.3'): ChainBlock {
  return {
    ...createBlock('say', kind, version),
    config: {
      commandId: 'say',
      segments: [{ nodeId: 'say-message', args: { message } }],
    },
  }
}

function setblockBlock(version: VersionId = 'java-26.3'): ChainBlock {
  return {
    ...createBlock('setblock', 'impulse', version),
    config: {
      commandId: 'setblock',
      segments: [
        {
          nodeId: 'setblock-default',
          args: { pos: '~ ~ ~', block: 'minecraft:stone', mode: 'replace' },
        },
      ],
    },
  }
}

describe('plain command export', () => {
  it('writes one serialized command per block', () => {
    const output = serializePlainCommands(
      [sayBlock('Hello world'), setblockBlock()],
      'java-26.3',
    )
    expect(output).toBe('/say Hello world\n/setblock ~ ~ ~ minecraft:stone replace')
  })

  it('serializes raw pasted commands verbatim', () => {
    const result = parseCommandLines('/somecustomcommand arg', 'java-26.3')
    expect(result.errors[0]).toContain('raw text')
    expect(registry.serialize(result.blocks[0].config, 'java-26.3')).toBe(
      '/somecustomcommand arg',
    )
  })
})

describe('setblock placement export', () => {
  it('places Java command blocks with metadata and advances coordinates', () => {
    const second = sayBlock('Hi', 'chain', 'java-1.21')
    second.conditional = true
    second.auto = true

    const lines = serializeSetblockPlacements(
      [sayBlock('Hello world', 'impulse', 'java-1.21'), second],
      'java-1.21',
    ).split('\n')

    expect(lines[0]).toBe(
      '/setblock ~ ~ ~ minecraft:command_block[facing=east]{Command:"say Hello world",auto:1b} replace',
    )
    expect(lines[1]).toBe(
      '/setblock ~1 ~ ~ minecraft:chain_command_block[facing=east,conditional=true]{Command:"say Hi",auto:1b} replace',
    )
  })

  it('supports absolute origins and every facing direction', () => {
    expect(placementCoordinates('10 64 -5', 'west', 2)).toBe('8 64 -5')
    expect(placementCoordinates('~ ~ ~', 'up', 3)).toBe('~ ~3 ~')
    expect(placementCoordinates('~2 ~ ~-1', 'south', 1)).toBe('~2 ~ ~')
  })

  it('escapes quotes and backslashes in command text', () => {
    const block = {
      ...createBlock('say', 'impulse', 'java-26.3'),
      config: {
        commandId: 'say',
        segments: [
          { nodeId: 'say-message', args: { message: 'Say "hi" \\ wave' } },
        ],
      },
    }
    const line = serializeSetblockPlacements([block], 'java-26.3')
    expect(line).toContain('Command:"say Say \\"hi\\" \\\\ wave"')
    expect(parseSetblockLine(line, 'java-26.3')).not.toBeNull()
  })

  it('rejects Bedrock because its /setblock cannot store Command text', () => {
    expect(() => serializeSetblockPlacements([sayBlock('')], 'bedrock')).toThrow(
      /Bedrock \/setblock cannot store command text/,
    )
  })
})

describe('paste parsing', () => {
  it('parses command lines into editable blocks with chain metadata', () => {
    const result = parseCommandLines(
      '/say Hello\n/tellraw @s {"text":"Hi there"}',
      'java-26.3',
    )

    expect(result.errors).toEqual([])
    expect(result.blocks).toHaveLength(2)
    expect(result.blocks[0].kind).toBe('impulse')
    expect(result.blocks[1].kind).toBe('chain')
    expect(registry.serialize(result.blocks[0].config, 'java-26.3')).toBe('/say Hello')
    expect(registry.serialize(result.blocks[1].config, 'java-26.3')).toBe(
      '/tellraw @s {"text":"Hi there"}',
    )
  })

  it('round-trips its own setblock placements', () => {
    const blocks = [
      sayBlock('Hello world', 'impulse', 'java-26.3'),
      sayBlock('Hi', 'chain', 'java-26.3'),
    ]
    blocks[1].conditional = true
    blocks[1].needsRedstone = true

    const text = serializeSetblockPlacements(blocks, 'java-26.3', {
      origin: '0 64 0',
      facing: 'south',
    })
    const result = parseCommandLines(text, 'java-26.3')

    expect(result.errors).toEqual([])
    expect(result.blocks.map((block) => registry.serialize(block.config, 'java-26.3'))).toEqual([
      '/say Hello world',
      '/say Hi',
    ])
    expect(result.blocks[1].kind).toBe('chain')
    expect(result.blocks[1].conditional).toBe(true)
    expect(result.blocks[1].needsRedstone).toBe(true)
  })

  it('skips blank lines and comments', () => {
    const result = parseCommandLines('\n# generated\n/say Hello\n\n', 'java-26.3')
    expect(result.blocks).toHaveLength(1)
  })
})

describe('project JSON', () => {
  it('exports and imports projects with fresh block ids', () => {
    const blocks = [sayBlock('Hello', 'impulse', 'bedrock')]
    const json = serializeProject('bedrock', blocks)
    const payload = parseProject(json)

    expect(payload.version).toBe('bedrock')
    expect(payload.blocks).toHaveLength(1)
    expect(payload.blocks[0].id).not.toBe(blocks[0].id)
    expect(registry.serialize(payload.blocks[0].config, 'bedrock')).toBe('/say Hello')
  })

  it('rejects unrelated JSON', () => {
    expect(() => parseProject('{"format":"other"}')).toThrow(/not a Command Block Studio/)
    expect(() => parseProject('not json')).toThrow(/not valid JSON/)
  })
})
