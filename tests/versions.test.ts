import { describe, expect, it } from 'vitest'
import {
  VERSION_LABELS,
  bedrockCommands,
  findNode,
  java121Commands,
  java26Commands,
  registry,
  type VersionId,
} from '../src/commands'
import { createBlock, createConfig, previewBlock } from '../src/editor/chain'

const ALL_VERSIONS = Object.keys(VERSION_LABELS) as VersionId[]

describe('version presets', () => {
  it('provides a distinct command set for every target', () => {
    expect(registry.list('java-26.3')).toHaveLength(java26Commands.length)
    expect(registry.list('java-1.21')).toHaveLength(java121Commands.length)
    expect(registry.list('bedrock')).toHaveLength(bedrockCommands.length)

    const java26Ids = new Set(java26Commands.map((def) => def.id))
    const java121Ids = new Set(java121Commands.map((def) => def.id))
    const bedrockIds = new Set(bedrockCommands.map((def) => def.id))

    expect(java26Ids.has('compute')).toBe(true)
    expect(java121Ids.has('compute')).toBe(false)
    expect(java121Ids.has('posteffect')).toBe(false)
    expect(java121Ids.has('item')).toBe(true)
    expect(bedrockIds.has('testfor')).toBe(true)
    expect(bedrockIds.has('compute')).toBe(false)
  })

  it('keeps Java 1.21 item modify/replace without 26.3 fill/override', () => {
    const item = registry.get('item', 'java-1.21')!
    const nodeIds = item.root.children?.map((entry) => entry.id) ?? []

    expect(nodeIds).toContain('item-modify')
    expect(nodeIds).toContain('item-replace')
    expect(nodeIds).not.toContain('item-fill')
    expect(nodeIds).not.toContain('item-override')

    const config = createConfig('item', 'java-1.21')
    expect(config.commandId).toBe('item')
    expect(registry.incompatibilities(config, 'java-1.21')).toEqual([])
    expect(registry.serialize(config, 'java-1.21')).toMatch(/^\/item (modify|replace) /)
  })

  it('drops Java 26.3-only steps from derived Java 1.21 commands', () => {
    const data = registry.get('data', 'java-1.21')!
    expect(findNode(data, 'data-modify-set')).toBeDefined()
    expect(findNode(data, 'data-modify-compute')).toBeUndefined()
    expect(findNode(data, 'data-modify-compute-entity')).toBeUndefined()

    const swing = registry.get('swing', 'java-1.21')!
    const args = findNode(swing, 'swing-default')?.args?.map((arg) => arg.id) ?? []
    expect(args).toContain('hand')
    expect(args).not.toContain('animation')
    expect(args).not.toContain('duration')

    const execute = registry.get('execute', 'java-1.21')!
    expect(findNode(execute, 'execute-if-slots')).toBeUndefined()
  })

  it('uses Bedrock-specific command forms', () => {
    const playsound = registry.get('playsound', 'bedrock')!
    const playsoundArgs = playsound.root.children?.[0]?.args?.map((arg) => arg.id) ?? []
    expect(playsoundArgs).toContain('sound')
    expect(playsoundArgs).not.toContain('source')

    for (const id of ['testfor', 'testforblock', 'titleraw']) {
      expect(registry.get(id, 'bedrock')).toBeDefined()
      expect(registry.get(id, 'java-26.3')).toBeUndefined()
    }

    const scoreboard = registry.get('scoreboard', 'bedrock')!
    expect(findNode(scoreboard, 'scoreboard-players-test')).toBeDefined()
    expect(
      registry.serialize(
        {
          commandId: 'scoreboard',
          segments: [
            {
              nodeId: 'scoreboard-players-test',
              args: { target: '@a', objective: 'score', min: 1, max: 5 },
            },
          ],
        },
        'bedrock',
      ),
    ).toBe('/scoreboard players test @a score 1 5')
  })
})

describe('target-aware config creation', () => {
  it('creates serializable configs for every command in every target', () => {
    for (const version of ALL_VERSIONS) {
      const defs = registry.list(version)
      expect(defs.length).toBeGreaterThan(0)

      for (const def of defs) {
        const config = createConfig(def.id, version)
        expect(config.commandId).toBe(def.id)
        expect(config.segments.length).toBeGreaterThan(0)
        expect(() => registry.serialize(config, version)).not.toThrow()
        expect(registry.incompatibilities(config, version)).toEqual([])
      }
    }
  })

  it('previews a Bedrock block with the Bedrock schema', () => {
    const block = createBlock('say', 'impulse', 'bedrock')
    const preview = previewBlock(block, 'bedrock')

    expect(preview.error).toBeUndefined()
    expect(preview.text).toBe('/say Hello')
    expect(registry.incompatibilities(block.config, 'bedrock')).toEqual([])
  })
})

describe('compatibility warnings', () => {
  it('reports commands that do not exist on the target', () => {
    const config = createConfig('compute', 'java-26.3')
    expect(registry.incompatibilities(config, 'java-1.21')).toEqual([
      '/compute is not available in Java 1.21.x',
    ])
    expect(registry.incompatibilities(config, 'bedrock')).toEqual([
      '/compute is not available in Bedrock',
    ])
  })

  it('reports steps removed from an older version of the same command', () => {
    const issues = registry.incompatibilities(
      {
        commandId: 'data',
        segments: [
          {
            nodeId: 'data-modify-compute',
            args: { targetType: 'storage', target: 'test:data', path: 'Value' },
          },
        ],
      },
      'java-1.21',
    )

    expect(issues.some((issue) => issue.includes('data-modify-compute'))).toBe(true)
  })

  it('reports incompatible nested commands', () => {
    const issues = registry.incompatibilities(
      {
        commandId: 'execute',
        segments: [
          {
            nodeId: 'execute-run',
            args: { command: createConfig('compute', 'java-26.3') },
          },
        ],
      },
      'java-1.21',
    )

    expect(issues).toContain('run: /compute is not available in Java 1.21.x')
  })
})
