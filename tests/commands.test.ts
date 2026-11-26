import { describe, expect, it } from 'vitest'
import { commandSignatures } from '../src/commands/schema'
import { registry, tokenize } from '../src/commands/registry'

describe('registry', () => {
  it('lists Java 26.3 commands and hides them from older targets', () => {
    expect(registry.list('java-26.3').length).toBeGreaterThanOrEqual(25)
    expect(registry.get('compute', 'java-26.3')).toBeDefined()
    expect(registry.get('compute', 'java-1.21')).toBeUndefined()
    expect(registry.list('java-1.21').length).toBeGreaterThan(0)
  })

  it('resolves aliases', () => {
    expect(registry.get('tp', 'java-26.3')?.id).toBe('teleport')
  })

  it('builds readable signatures from the schema', () => {
    const say = registry.get('say')!
    expect(commandSignatures(say)).toEqual(['/say <Message>'])
  })
})

describe('tokenize', () => {
  it('keeps JSON and quoted values together', () => {
    expect(tokenize('/tellraw @s {"text":"Hi there"}')).toEqual([
      '/tellraw',
      '@s',
      '{"text":"Hi there"}',
    ])
  })
})

describe('serialize', () => {
  it('serializes a text command', () => {
    expect(
      registry.serialize({
        commandId: 'say',
        segments: [{ nodeId: 'say-message', args: { message: 'Hello world' } }],
      }),
    ).toBe('/say Hello world')
  })

  it('serializes multi-token block positions', () => {
    expect(
      registry.serialize({
        commandId: 'setblock',
        segments: [
          {
            nodeId: 'setblock-default',
            args: { pos: '~ ~ ~', block: 'minecraft:poplar_log', mode: 'replace' },
          },
        ],
      }),
    ).toBe('/setblock ~ ~ ~ minecraft:poplar_log replace')
  })

  it('serializes execute modifiers with a nested command', () => {
    expect(
      registry.serialize({
        commandId: 'execute',
        segments: [
          { nodeId: 'execute-as', args: { target: '@s' } },
          { nodeId: 'execute-at', args: { target: '@s' } },
          {
            nodeId: 'execute-if-entity',
            args: { target: '@e[type=minecraft:zombie,limit=1]' },
          },
          {
            nodeId: 'execute-run',
            args: {
              command: {
                commandId: 'say',
                segments: [{ nodeId: 'say-message', args: { message: 'Found one' } }],
              },
            },
          },
        ],
      }),
    ).toBe('/execute as @s at @s if entity @e[type=minecraft:zombie,limit=1] run say Found one')
  })

  it('serializes Java 26.3 compute with context before provider', () => {
    expect(
      registry.serialize({
        commandId: 'compute',
        segments: [
          { nodeId: 'compute-default', args: {} },
          {
            nodeId: 'compute-default-integer',
            args: { provider: '{"type":"minecraft:constant","value":10}' },
          },
        ],
      }),
    ).toBe('/compute default integer {"type":"minecraft:constant","value":10}')
  })

  it('serializes data modify compute chain', () => {
    expect(
      registry.serialize({
        commandId: 'data',
        segments: [
          { nodeId: 'data-modify', args: {} },
          {
            nodeId: 'data-modify-compute',
            args: { targetType: 'storage', target: 'test:data', path: 'Value' },
          },
          { nodeId: 'data-modify-compute-entity', args: { target: '@s' } },
          {
            nodeId: 'data-modify-compute-entity-integer',
            args: { provider: 'minecraft:brewing/uses_default' },
          },
        ],
      }),
    ).toBe(
      '/data modify compute storage test:data Value entity @s integer minecraft:brewing/uses_default',
    )
  })
})

describe('parse', () => {
  const roundTrip = (command: string) => {
    const parsed = registry.parse(command)
    expect(parsed.error).toBeUndefined()
    expect(parsed.partial).toBe(false)
    expect(parsed.config).not.toBeNull()
    return registry.serialize(parsed.config!)
  }

  it('round-trips simple commands', () => {
    expect(roundTrip('/say hello world')).toBe('/say hello world')
    expect(roundTrip('/setblock ~ ~ ~ minecraft:stone replace')).toBe(
      '/setblock ~ ~ ~ minecraft:stone replace',
    )
    expect(roundTrip('/give @s minecraft:diamond 64')).toBe('/give @s minecraft:diamond 64')
    expect(roundTrip('/effect give @s minecraft:speed 30 0 true')).toBe(
      '/effect give @s minecraft:speed 30 0 true',
    )
  })

  it('round-trips execute chains with nested commands', () => {
    expect(
      roundTrip('/execute as @s at @s if entity @e[type=minecraft:zombie,limit=1] run say hi'),
    ).toBe('/execute as @s at @s if entity @e[type=minecraft:zombie,limit=1] run say hi')
  })

  it('round-trips Java 26.3 compute', () => {
    expect(roundTrip('/compute default integer minecraft:brewing/uses_default')).toBe(
      '/compute default integer minecraft:brewing/uses_default',
    )
    expect(roundTrip('/compute block ~ ~-1 ~ float minecraft:cooking/time_coal 100')).toBe(
      '/compute block ~ ~-1 ~ float minecraft:cooking/time_coal 100',
    )
  })

  it('preserves unknown commands for raw export', () => {
    const parsed = registry.parse('/somecustomcommand arg')
    expect(parsed.config).toBeNull()
    expect(parsed.raw).toBe('/somecustomcommand arg')
    expect(parsed.error).toContain('Unknown command')
  })
})
