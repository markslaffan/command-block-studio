import { arg, definition, node, type ArgDef, type CommandNode, type CommandDefinition } from '../schema'
import * as D from './dropdowns'

const req = (
  id: string,
  label: string,
  type: ArgDef['type'],
  extra: Partial<ArgDef> = {},
): ArgDef => arg(id, label, type, { required: true, ...extra })

const opt = (
  id: string,
  label: string,
  type: ArgDef['type'],
  extra: Partial<ArgDef> = {},
): ArgDef => arg(id, label, type, { ...extra })

const pick = (
  id: string,
  label: string,
  options: string[],
  extra: Partial<ArgDef> = {},
): ArgDef => req(id, label, 'enum', { options, allowCustom: true, ...extra })

const optionalPick = (
  id: string,
  label: string,
  options: string[],
  extra: Partial<ArgDef> = {},
): ArgDef => opt(id, label, 'enum', { options, allowCustom: true, ...extra })

const target = (id = 'target', label = 'Target'): ArgDef =>
  req(id, label, 'target', { options: D.TARGETS, allowCustom: true, placeholder: '@s' })

const optionalTarget = (id = 'target', label = 'Target'): ArgDef =>
  opt(id, label, 'target', { options: D.TARGETS, allowCustom: true, placeholder: '@s' })

const pos = (id = 'pos', label = 'Position'): ArgDef =>
  req(id, label, 'blockPos', { placeholder: '~ ~ ~' })

const nested = (): ArgDef => req('command', 'Command', 'command')

function conditions(prefix: string): CommandNode[] {
  return [
    node(`${prefix}-entity`, 'entity', { keyword: 'entity', args: [target()] }),
    node(`${prefix}-block`, 'block', {
      keyword: 'block',
      args: [pos(), req('block', 'Block', 'block', { options: D.BLOCKS, allowCustom: true })],
    }),
    node(`${prefix}-score`, 'score', {
      keyword: 'score',
      args: [target(), req('objective', 'Objective', 'objective')],
      children: [
        node(`${prefix}-score-matches`, 'matches', {
          keyword: 'matches',
          args: [req('range', 'Range', 'range', { placeholder: '0..' })],
        }),
      ],
    }),
    node(`${prefix}-data`, 'data', {
      keyword: 'data',
      children: [
        node(`${prefix}-data-block`, 'block', {
          keyword: 'block',
          args: [pos(), req('path', 'NBT path', 'nbt', { placeholder: 'Items[0].id' })],
        }),
        node(`${prefix}-data-entity`, 'entity', {
          keyword: 'entity',
          args: [target(), req('path', 'NBT path', 'nbt')],
        }),
        node(`${prefix}-data-storage`, 'storage', {
          keyword: 'storage',
          args: [req('storage', 'Storage', 'string'), req('path', 'NBT path', 'nbt')],
        }),
      ],
    }),
    node(`${prefix}-items`, 'items', {
      keyword: 'items',
      children: [
        node(`${prefix}-items-block`, 'block', {
          keyword: 'block',
          args: [
            pos(),
            req('slots', 'Slot source', 'slotSource', { options: D.SLOTS, allowCustom: true }),
            req('predicate', 'Item predicate', 'item', {
              options: D.ITEMS,
              allowCustom: true,
            }),
          ],
        }),
        node(`${prefix}-items-entity`, 'entity', {
          keyword: 'entity',
          args: [
            target(),
            req('slots', 'Slot source', 'slotSource', { options: D.SLOTS, allowCustom: true }),
            req('predicate', 'Item predicate', 'item', {
              options: D.ITEMS,
              allowCustom: true,
            }),
          ],
        }),
      ],
    }),
    node(`${prefix}-slots`, 'slots', {
      keyword: 'slots',
      children: [
        node(`${prefix}-slots-block`, 'block', {
          keyword: 'block',
          args: [
            pos(),
            req('slots', 'Slot source', 'slotSource', {
              options: D.SLOT_GROUPS,
              allowCustom: true,
            }),
          ],
        }),
        node(`${prefix}-slots-entity`, 'entity', {
          keyword: 'entity',
          args: [
            target(),
            req('slots', 'Slot source', 'slotSource', {
              options: D.SLOT_GROUPS,
              allowCustom: true,
            }),
          ],
        }),
      ],
    }),
    node(`${prefix}-predicate`, 'predicate', {
      keyword: 'predicate',
      args: [req('predicate', 'Predicate', 'function')],
    }),
  ]
}

function repeating(nodes: CommandNode[]): CommandNode[] {
  return nodes.map((entry) => ({
    ...entry,
    repeatable: true,
    children: entry.children ? repeating(entry.children) : undefined,
  }))
}

function computeModes(prefix: string): CommandNode[] {
  return [
    node(`${prefix}-integer`, 'integer', {
      keyword: 'integer',
      args: [
        req('provider', 'Integer provider', 'numberProvider', {
          options: D.NUMBER_PROVIDERS,
          allowCustom: true,
        }),
      ],
    }),
    node(`${prefix}-float`, 'float', {
      keyword: 'float',
      args: [
        req('provider', 'Float provider', 'numberProvider', {
          options: D.NUMBER_PROVIDERS,
          allowCustom: true,
        }),
        opt('scale', 'Scale', 'float', { default: '1.0' }),
      ],
    }),
  ]
}

function storeTargets(prefix: string): CommandNode[] {
  return [
    node(`${prefix}-score`, 'score', {
      keyword: 'score',
      args: [target(), req('objective', 'Objective', 'objective')],
    }),
    node(`${prefix}-block`, 'block', {
      keyword: 'block',
      args: [pos(), req('path', 'NBT path', 'nbt')],
    }),
    node(`${prefix}-storage`, 'storage', {
      keyword: 'storage',
      args: [req('storage', 'Storage', 'string'), req('path', 'NBT path', 'nbt')],
    }),
    node(`${prefix}-bossbar`, 'bossbar', {
      keyword: 'bossbar',
      args: [req('bossbar', 'Bossbar', 'bossbar'), pick('value', 'Value', ['value', 'max'])],
    }),
  ]
}

export const java26Commands: CommandDefinition[] = [
  definition('say', 'say', 'General', 'Sends a message to chat.', [
    node('say-message', 'message', {
      args: [req('message', 'Message', 'text', { placeholder: 'Hello world' })],
    }),
  ]),

  definition('tellraw', 'tellraw', 'General', 'Sends formatted JSON text to players.', [
    node('tellraw-target', 'target', {
      args: [target(), req('message', 'JSON text', 'rawJson', { placeholder: '{"text":"Hi"}' })],
    }),
  ]),

  definition('title', 'title', 'General', 'Displays titles and subtitles to players.', [
    node('title-title', 'title', {
      keyword: 'title',
      args: [target(), req('message', 'JSON text', 'rawJson')],
    }),
    node('title-subtitle', 'subtitle', {
      keyword: 'subtitle',
      args: [target(), req('message', 'JSON text', 'rawJson')],
    }),
    node('title-actionbar', 'actionbar', {
      keyword: 'actionbar',
      args: [target(), req('message', 'JSON text', 'rawJson')],
    }),
    node('title-times', 'times', {
      keyword: 'times',
      args: [
        target(),
        req('fadeIn', 'Fade in (ticks)', 'integer', { default: '20' }),
        req('stay', 'Stay (ticks)', 'integer', { default: '60' }),
        req('fadeOut', 'Fade out (ticks)', 'integer', { default: '20' }),
      ],
    }),
    node('title-clear', 'clear', { keyword: 'clear', args: [target()] }),
    node('title-reset', 'reset', { keyword: 'reset', args: [target()] }),
  ]),

  definition(
    'execute',
    'execute',
    'Control flow',
    'Runs a command with modifiers, conditions, and stored results.',
    [
      node('execute-as', 'as', {
        keyword: 'as',
        repeatable: true,
        args: [target()],
      }),
      node('execute-at', 'at', {
        keyword: 'at',
        repeatable: true,
        args: [target()],
      }),
      node('execute-positioned', 'positioned', {
        keyword: 'positioned',
        repeatable: true,
        args: [pos()],
      }),
      node('execute-in', 'in', {
        keyword: 'in',
        repeatable: true,
        args: [pick('dimension', 'Dimension', D.DIMENSIONS)],
      }),
      node('execute-anchored', 'anchored', {
        keyword: 'anchored',
        repeatable: true,
        args: [pick('anchor', 'Anchor', ['eyes', 'feet'])],
      }),
      node('execute-facing', 'facing', {
        keyword: 'facing',
        repeatable: true,
        children: [
          node('execute-facing-entity', 'entity', { keyword: 'entity', args: [target()] }),
          node('execute-facing-pos', 'position', { args: [pos()] }),
        ],
      }),
      node('execute-if', 'if', {
        keyword: 'if',
        repeatable: true,
        children: repeating(conditions('execute-if')),
      }),
      node('execute-unless', 'unless', {
        keyword: 'unless',
        repeatable: true,
        children: repeating(conditions('execute-unless')),
      }),
      node('execute-store', 'store', {
        keyword: 'store',
        repeatable: true,
        children: [
          node('execute-store-result', 'result', {
            keyword: 'result',
            children: storeTargets('execute-store-result'),
          }),
          node('execute-store-success', 'success', {
            keyword: 'success',
            children: storeTargets('execute-store-success'),
          }),
        ],
      }),
      node('execute-run', 'run', { keyword: 'run', args: [nested()] }),
    ],
  ),

  definition('summon', 'summon', 'Entities', 'Spawns an entity in the world.', [
    node('summon-default', 'summon', {
      args: [
        req('entity', 'Entity type', 'entityType', {
          options: D.ENTITY_TYPES,
          allowCustom: true,
        }),
        opt('pos', 'Position', 'blockPos', { default: '~ ~ ~', placeholder: '~ ~ ~' }),
        opt('nbt', 'NBT', 'nbt', { placeholder: '{CustomName:{"text":"Boss"}}' }),
      ],
    }),
  ]),

  definition(
    'give',
    'give',
    'Items',
    'Gives an item stack to one or more players.',
    [
      node('give-default', 'give', {
        args: [
          target(),
          req('item', 'Item', 'item', { options: D.ITEMS, allowCustom: true }),
          opt('count', 'Count', 'integer', { default: '1' }),
          opt('components', 'Components / NBT', 'nbt', { placeholder: '{display:{Name:"..."}}' }),
        ],
      }),
    ],
  ),

  definition(
    'teleport',
    'teleport',
    'Entities',
    'Teleports entities to an entity or coordinates.',
    [
      node('tp-entity', 'to entity', {
        args: [target(), target('destination', 'Destination')],
      }),
      node('tp-coords', 'to coordinates', {
        args: [
          target(),
          pos(),
          opt('rotation', 'Rotation', 'rotation', { placeholder: '0 0' }),
        ],
      }),
    ],
    { aliases: ['tp'] },
  ),

  definition('setblock', 'setblock', 'Blocks', 'Places a block at a position.', [
    node('setblock-default', 'setblock', {
      args: [
        pos(),
        req('block', 'Block', 'block', { options: D.BLOCKS, allowCustom: true }),
        optionalPick('mode', 'Mode', D.BLOCK_MODES),
        opt('nbt', 'Block NBT', 'nbt'),
      ],
    }),
  ]),

  definition('fill', 'fill', 'Blocks', 'Fills a region with a block.', [
    node('fill-default', 'fill', {
      args: [
        pos('from', 'From'),
        pos('to', 'To'),
        req('block', 'Block', 'block', { options: D.BLOCKS, allowCustom: true }),
        optionalPick('mode', 'Mode', D.BLOCK_MODES),
        opt('nbt', 'Block NBT', 'nbt'),
      ],
    }),
  ]),

  definition('kill', 'kill', 'Entities', 'Kills entities.', [
    node('kill-default', 'kill', { args: [optionalTarget()] }),
  ]),

  definition('effect', 'effect', 'Entities', 'Gives or clears status effects.', [
    node('effect-give', 'give', {
      keyword: 'give',
      args: [
        target(),
        req('effect', 'Effect', 'effect', { options: D.EFFECTS, allowCustom: true }),
        opt('seconds', 'Seconds', 'integer', { default: '30' }),
        opt('amplifier', 'Amplifier', 'integer', { default: '0' }),
        opt('hideParticles', 'Hide particles', 'boolean', { default: 'false' }),
      ],
    }),
    node('effect-clear', 'clear', {
      keyword: 'clear',
      args: [
        optionalTarget(),
        opt('effect', 'Effect', 'effect', { options: D.EFFECTS, allowCustom: true }),
      ],
    }),
  ]),

  definition('scoreboard', 'scoreboard', 'Scores & data', 'Manages objectives and player scores.', [
    node('scoreboard-objectives', 'objectives', {
      keyword: 'objectives',
      children: [
        node('scoreboard-objectives-add', 'add', {
          keyword: 'add',
          args: [
            req('objective', 'Objective', 'objective'),
            pick('criteria', 'Criteria', D.OBJECTIVE_CRITERIA),
            opt('displayName', 'Display name', 'text'),
          ],
        }),
        node('scoreboard-objectives-remove', 'remove', {
          keyword: 'remove',
          args: [req('objective', 'Objective', 'objective')],
        }),
        node('scoreboard-objectives-list', 'list', { keyword: 'list' }),
        node('scoreboard-objectives-setdisplay', 'setdisplay', {
          keyword: 'setdisplay',
          args: [
            pick('slot', 'Display slot', D.DISPLAY_SLOTS),
            opt('objective', 'Objective', 'objective'),
          ],
        }),
      ],
    }),
    node('scoreboard-players', 'players', {
      keyword: 'players',
      children: [
        node('scoreboard-players-set', 'set', {
          keyword: 'set',
          args: [target(), req('objective', 'Objective', 'objective'), req('value', 'Value', 'integer')],
        }),
        node('scoreboard-players-add', 'add', {
          keyword: 'add',
          args: [target(), req('objective', 'Objective', 'objective'), req('value', 'Value', 'integer')],
        }),
        node('scoreboard-players-remove', 'remove', {
          keyword: 'remove',
          args: [target(), req('objective', 'Objective', 'objective'), req('value', 'Value', 'integer')],
        }),
        node('scoreboard-players-reset', 'reset', {
          keyword: 'reset',
          args: [target(), opt('objective', 'Objective', 'objective')],
        }),
        node('scoreboard-players-get', 'get', {
          keyword: 'get',
          args: [target(), req('objective', 'Objective', 'objective')],
        }),
        node('scoreboard-players-operation', 'operation', {
          keyword: 'operation',
          args: [
            target(),
            req('objective', 'Objective', 'objective'),
            pick('operation', 'Operation', ['=', '+=', '-=', '*=', '/=', '%=', '><', '<', '>']),
            target('source', 'Source'),
            req('sourceObjective', 'Source objective', 'objective'),
          ],
        }),
        node('scoreboard-players-enable', 'enable', {
          keyword: 'enable',
          args: [target(), req('objective', 'Objective', 'objective')],
        }),
        node('scoreboard-players-trigger', 'trigger', {
          keyword: 'trigger',
          args: [req('objective', 'Objective', 'objective'), optionalPick('action', 'Action', ['add', 'set'])],
        }),
      ],
    }),
  ]),

  definition('gamemode', 'gamemode', 'World', 'Changes a player game mode.', [
    node('gamemode-default', 'gamemode', {
      args: [pick('mode', 'Game mode', D.GAMEMODES), optionalTarget()],
    }),
  ]),

  definition('data', 'data', 'Scores & data', 'Gets, merges, modifies, or removes NBT data.', [
    node('data-get', 'get', {
      keyword: 'get',
      children: [
        node('data-get-block', 'block', {
          keyword: 'block',
          args: [pos(), opt('path', 'NBT path', 'nbt')],
        }),
        node('data-get-entity', 'entity', {
          keyword: 'entity',
          args: [target(), opt('path', 'NBT path', 'nbt')],
        }),
        node('data-get-storage', 'storage', {
          keyword: 'storage',
          args: [req('storage', 'Storage', 'string'), opt('path', 'NBT path', 'nbt')],
        }),
      ],
    }),
    node('data-merge', 'merge', {
      keyword: 'merge',
      children: [
        node('data-merge-block', 'block', {
          keyword: 'block',
          args: [pos(), req('nbt', 'NBT', 'nbt')],
        }),
        node('data-merge-entity', 'entity', {
          keyword: 'entity',
          args: [target(), req('nbt', 'NBT', 'nbt')],
        }),
      ],
    }),
    node('data-modify', 'modify', {
      keyword: 'modify',
      children: [
        node('data-modify-set', 'set', {
          keyword: 'set',
          args: [
            pick('targetType', 'Target type', ['block', 'entity', 'storage']),
            req('target', 'Target', 'string', { placeholder: '@s or x y z or namespace:path' }),
            req('path', 'NBT path', 'nbt'),
            req('value', 'Value', 'nbt'),
          ],
        }),
        node('data-modify-merge', 'merge', {
          keyword: 'merge',
          args: [
            pick('targetType', 'Target type', ['block', 'entity', 'storage']),
            req('target', 'Target', 'string'),
            req('path', 'NBT path', 'nbt'),
            req('value', 'Value', 'nbt'),
          ],
        }),
        node('data-modify-compute', 'compute (26.3)', {
          keyword: 'compute',
          versions: ['java-26.3'],
          args: [
            pick('targetType', 'Target type', ['block', 'entity', 'storage']),
            req('target', 'Target', 'string'),
            req('path', 'NBT path', 'nbt'),
          ],
          children: [
            node('data-modify-compute-default', 'default', {
              keyword: 'default',
              children: computeModes('data-modify-compute-default'),
            }),
            node('data-modify-compute-block', 'block', {
              keyword: 'block',
              args: [pos()],
              children: computeModes('data-modify-compute-block'),
            }),
            node('data-modify-compute-entity', 'entity', {
              keyword: 'entity',
              args: [target()],
              children: computeModes('data-modify-compute-entity'),
            }),
          ],
          help: 'Java 26.3 added compute as a data modify source.',
        }),
      ],
    }),
    node('data-remove', 'remove', {
      keyword: 'remove',
      args: [
        pick('targetType', 'Target type', ['block', 'entity', 'storage']),
        req('target', 'Target', 'string'),
        req('path', 'NBT path', 'nbt'),
      ],
    }),
  ]),

  definition('item', 'item', 'Items', 'Fills, overrides, or replaces item slots (26.3).', [
    node('item-fill', 'fill', {
      keyword: 'fill',
      versions: ['java-26.3'],
      args: [
        pick('targetType', 'Target type', ['block', 'entity']),
        req('target', 'Target', 'string', { placeholder: '@s or x y z' }),
        req('slots', 'Slot source', 'slotSource', { options: D.SLOT_GROUPS, allowCustom: true }),
        pick('source', 'Source', ['with', 'from']),
        optionalPick('sourceType', 'Source type', ['block', 'entity']),
        opt('value', 'Item / source slots', 'string', { placeholder: 'minecraft:diamond' }),
      ],
    }),
    node('item-override', 'override', {
      keyword: 'override',
      versions: ['java-26.3'],
      args: [
        pick('targetType', 'Target type', ['block', 'entity']),
        req('target', 'Target', 'string'),
        req('slots', 'Slot source', 'slotSource', { options: D.SLOT_GROUPS, allowCustom: true }),
        pick('source', 'Source', ['with', 'from']),
        optionalPick('sourceType', 'Source type', ['block', 'entity']),
        opt('value', 'Item / source slots', 'string'),
      ],
    }),
  ]),

  definition('function', 'function', 'Control flow', 'Runs a function from a data pack.', [
    node('function-default', 'function', {
      args: [
        req('function', 'Function', 'function', { placeholder: 'namespace:path' }),
        optionalPick('with', 'With', ['storage', 'entity', 'block']),
        opt('source', 'Source', 'string'),
      ],
    }),
  ]),

  definition('playsound', 'playsound', 'World', 'Plays a sound to players.', [
    node('playsound-default', 'playsound', {
      args: [
        req('sound', 'Sound', 'sound', { options: D.SOUNDS, allowCustom: true }),
        pick('source', 'Sound source', D.SOUND_SOURCES),
        optionalTarget(),
        opt('pos', 'Position', 'blockPos', { placeholder: '~ ~ ~' }),
        opt('volume', 'Volume', 'float', { default: '1.0' }),
        opt('pitch', 'Pitch', 'float', { default: '1.0' }),
        opt('seed', 'Seed', 'integer'),
      ],
    }),
  ]),

  definition('particle', 'particle', 'World', 'Spawns particles in the world.', [
    node('particle-default', 'particle', {
      args: [
        req('particle', 'Particle', 'particle', { options: D.PARTICLES, allowCustom: true }),
        pos(),
        opt('delta', 'Delta', 'string', { placeholder: '0 0 0' }),
        opt('speed', 'Speed', 'float', { default: '0' }),
        opt('count', 'Count', 'integer', { default: '1' }),
        optionalPick('mode', 'Mode', D.PARTICLE_MODES),
        optionalTarget('viewer', 'Viewer'),
      ],
    }),
  ]),

  definition('loot', 'loot', 'Items', 'Drops loot from tables, blocks, or entities.', [
    node('loot-give', 'give', {
      keyword: 'give',
      children: [
        node('loot-give-entity', 'entity', {
          keyword: 'entity',
          args: [target()],
        }),
        node('loot-give-table', 'table', {
          keyword: 'table',
          args: [req('table', 'Loot table', 'lootTable')],
        }),
      ],
    }),
    node('loot-spawn', 'spawn', {
      keyword: 'spawn',
      args: [pick('source', 'Source', ['entity', 'block', 'table']), req('sourceValue', 'Source value', 'string'), opt('pos', 'Position', 'blockPos')],
    }),
  ]),

  definition('tag', 'tag', 'Scores & data', 'Adds or removes scoreboard tags.', [
    node('tag-add', 'add', { keyword: 'add', args: [target(), req('tag', 'Tag', 'string')] }),
    node('tag-remove', 'remove', { keyword: 'remove', args: [target(), req('tag', 'Tag', 'string')] }),
    node('tag-list', 'list', { keyword: 'list', args: [optionalTarget()] }),
  ]),

  definition('team', 'team', 'Scores & data', 'Manages scoreboard teams.', [
    node('team-add', 'add', { keyword: 'add', args: [req('team', 'Team', 'scoreboardTeam'), opt('displayName', 'Display name', 'text')] }),
    node('team-remove', 'remove', { keyword: 'remove', args: [req('team', 'Team', 'scoreboardTeam')] }),
    node('team-join', 'join', { keyword: 'join', args: [req('team', 'Team', 'scoreboardTeam'), target()] }),
    node('team-leave', 'leave', { keyword: 'leave', args: [target()] }),
    node('team-list', 'list', { keyword: 'list' }),
  ]),

  definition('bossbar', 'bossbar', 'World', 'Creates and configures boss bars.', [
    node('bossbar-add', 'add', {
      keyword: 'add',
      args: [req('id', 'ID', 'bossbar'), req('name', 'Name', 'rawJson')],
    }),
    node('bossbar-remove', 'remove', { keyword: 'remove', args: [req('id', 'ID', 'bossbar')] }),
    node('bossbar-set', 'set', {
      keyword: 'set',
      args: [
        req('id', 'ID', 'bossbar'),
        pick('property', 'Property', ['name', 'value', 'max', 'visible', 'color', 'style']),
        req('value', 'Value', 'text'),
      ],
    }),
    node('bossbar-get', 'get', {
      keyword: 'get',
      args: [req('id', 'ID', 'bossbar'), pick('property', 'Property', ['name', 'value', 'max', 'visible', 'color', 'style'])],
    }),
    node('bossbar-list', 'list', { keyword: 'list' }),
  ]),

  definition('xp', 'xp', 'Entities', 'Adds, sets, or queries player experience.', [
    node('xp-add', 'add', {
      keyword: 'add',
      args: [target(), req('amount', 'Amount', 'integer'), pick('unit', 'Unit', ['points', 'levels'])],
    }),
    node('xp-set', 'set', {
      keyword: 'set',
      args: [target(), req('amount', 'Amount', 'integer'), pick('unit', 'Unit', ['points', 'levels'])],
    }),
    node('xp-query', 'query', {
      keyword: 'query',
      args: [target(), pick('unit', 'Unit', ['points', 'levels'])],
    }),
  ]),

  definition('gamerule', 'gamerule', 'World', 'Reads or changes a game rule.', [
    node('gamerule-default', 'gamerule', {
      args: [
        pick('rule', 'Game rule', D.GAMERULES),
        opt('value', 'Value', 'text'),
      ],
    }),
  ]),

  definition('time', 'time', 'World', 'Changes or queries the world time.', [
    node('time-set', 'set', {
      keyword: 'set',
      args: [pick('value', 'Value', [...D.TIME_UNITS, '0', '1000', '6000', '12000', '18000'])],
    }),
    node('time-add', 'add', { keyword: 'add', args: [req('amount', 'Ticks', 'integer')] }),
    node('time-query', 'query', {
      keyword: 'query',
      args: [pick('what', 'Query', ['daytime', 'gametime', 'day'])],
    }),
  ]),

  definition('weather', 'weather', 'World', 'Changes the weather.', [
    node('weather-clear', 'clear', { keyword: 'clear', args: [opt('duration', 'Ticks', 'integer')] }),
    node('weather-rain', 'rain', { keyword: 'rain', args: [opt('duration', 'Ticks', 'integer')] }),
    node('weather-thunder', 'thunder', { keyword: 'thunder', args: [opt('duration', 'Ticks', 'integer')] }),
  ]),

  definition('clear', 'clear', 'Items', 'Clears items from player inventories.', [
    node('clear-default', 'clear', {
      args: [
        optionalTarget(),
        opt('item', 'Item', 'item', { options: D.ITEMS, allowCustom: true }),
        opt('count', 'Count', 'integer'),
      ],
    }),
  ]),

  definition('enchant', 'enchant', 'Items', 'Enchants an item in a player hand.', [
    node('enchant-default', 'enchant', {
      args: [
        target(),
        req('enchantment', 'Enchantment', 'enchantment', {
          options: D.ENCHANTMENTS,
          allowCustom: true,
        }),
        opt('level', 'Level', 'integer', { default: '1' }),
      ],
    }),
  ]),

  definition('advancement', 'advancement', 'World', 'Grants, revokes, or tests advancements.', [
    node('advancement-grant', 'grant', { keyword: 'grant', args: [target(), pick('mode', 'Mode', ['only', 'through', 'from', 'to']), req('advancement', 'Advancement', 'advancement')] }),
    node('advancement-revoke', 'revoke', { keyword: 'revoke', args: [target(), pick('mode', 'Mode', ['only', 'through', 'from', 'to']), req('advancement', 'Advancement', 'advancement')] }),
    node('advancement-test', 'test', { keyword: 'test', args: [target(), pick('mode', 'Mode', ['only', 'through', 'from', 'to']), req('advancement', 'Advancement', 'advancement')] }),
  ]),

  definition(
    'compute',
    'compute',
    '26.3 additions',
    'Evaluates a number provider (added in Java 26.3).',
    [
      node('compute-default', 'default context', {
        keyword: 'default',
        versions: ['java-26.3'],
        children: computeModes('compute-default'),
      }),
      node('compute-block', 'block context', {
        keyword: 'block',
        versions: ['java-26.3'],
        args: [pos()],
        children: computeModes('compute-block'),
      }),
      node('compute-entity', 'entity context', {
        keyword: 'entity',
        versions: ['java-26.3'],
        args: [target()],
        children: computeModes('compute-entity'),
      }),
    ],
    { versions: ['java-26.3'] },
  ),

  definition(
    'posteffect',
    'posteffect',
    '26.3 additions',
    'Adds or removes post-processing effects (added in Java 26.3).',
    [
      node('posteffect-add', 'add', {
        keyword: 'add',
        args: [target(), req('effect', 'Post effect', 'postEffect', { options: D.POST_EFFECTS, allowCustom: true })],
      }),
      node('posteffect-clear', 'clear', { keyword: 'clear', args: [target()] }),
      node('posteffect-list', 'list', { keyword: 'list', args: [target()] }),
      node('posteffect-remove', 'remove', {
        keyword: 'remove',
        args: [target(), req('effect', 'Post effect', 'postEffect', { options: D.POST_EFFECTS, allowCustom: true })],
      }),
    ],
    { versions: ['java-26.3'] },
  ),

  definition(
    'swing',
    'swing',
    '26.3 additions',
    'Plays an arm swing animation (animation and duration added in 26.3).',
    [
      node('swing-default', 'swing', {
        args: [
          pick('hand', 'Hand', D.HAND),
          optionalPick('animation', 'Animation', D.SWING_ANIMATIONS),
          opt('duration', 'Duration (ticks)', 'integer'),
        ],
      }),
    ],
  ),
]
