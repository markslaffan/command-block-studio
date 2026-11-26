import { describe, expect, it } from 'vitest'
import { registry } from '../src/commands'
import {
  createBlock,
  createConfig,
  defaultSegment,
  isChainBlock,
  previewBlock,
  segmentLabel,
} from '../src/editor/chain'

describe('createConfig', () => {
  it('uses the requested definition when filling defaults', () => {
    const cases: Array<[string, string]> = [
      ['say', '/say Hello'],
      ['execute', '/execute as @s'],
      ['compute', '/compute default integer 0'],
      ['setblock', '/setblock ~ ~ ~ minecraft:stone replace'],
      ['data', '/data get block ~ ~ ~'],
    ]
    for (const [commandId, expected] of cases) {
      expect(registry.serialize(createConfig(commandId))).toBe(expected)
    }
  })

  it('fills required arguments with schema defaults', () => {
    const say = registry.get('say')!
    expect(defaultSegment(say, 'say-message').args.message).toBe('Hello')
    expect(createConfig('unknown').segments).toEqual([])
  })
})

describe('chain blocks', () => {
  it('creates editable blocks with block metadata', () => {
    const block = createBlock('say')
    expect(block.kind).toBe('impulse')
    expect(block.auto).toBe(false)
    expect(isChainBlock(block)).toBe(true)
    expect(previewBlock(block).text).toBe('/say Hello')
    expect(isChainBlock({ id: 'x', config: {} })).toBe(false)
  })

  it('surfaces serialization errors in the preview', () => {
    const block = createBlock('say')
    const broken = { ...block, config: { commandId: 'nope', segments: [] } }
    const preview = previewBlock(broken)
    expect(preview.text).toBe('/nope …')
    expect(preview.error).toContain('Unknown command')
  })

  it('labels nested segment paths', () => {
    const execute = registry.get('execute')!
    expect(segmentLabel(execute, 'execute-if-entity')).toBe('if entity')
  })
})

describe('registry segment navigation', () => {
  const execute = registry.get('execute')!

  it('offers root variants at the start', () => {
    const ids = registry.availableNodes(execute, []).map((node) => node.id)
    expect(ids).toContain('execute-as')
    expect(ids).toContain('execute-run')
  })

  it('descends into children and keeps repeatable levels available', () => {
    const segments = [
      { nodeId: 'execute-if', args: {} },
      { nodeId: 'execute-if-entity', args: { target: '@e' } },
    ]
    const ids = registry.availableNodes(execute, segments).map((node) => node.id)
    expect(ids).toContain('execute-run')
    expect(ids).toContain('execute-as')
    expect(ids).toContain('execute-if-block')
  })

  it('lets a segment switch to a sibling variant', () => {
    const variants = registry.variants(execute, 'execute-if-entity').map((node) => node.id)
    expect(variants).toContain('execute-if-entity')
    expect(variants).toContain('execute-if-block')
    expect(variants).not.toContain('execute-run')
  })
})
