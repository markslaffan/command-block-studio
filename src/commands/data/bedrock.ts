import {
  arg,
  definition,
  node,
  type ArgDef,
  type CommandDefinition,
  type CommandNode,
} from '../schema'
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

const BEDROCK_TARGETS = ['@s', '@a', '@e', '@p', '@r']
const DIMENSIONS = ['overworld', 'nether', 'end']
const DISPLAY_SLOTS = ['list', 'sidebar', 'belowname']
const PARTICLES = [
  'minecraft:explosion',
  'minecraft:flame',
  'minecraft:smoke',
  'minecraft:heart',
  'minecraft:water_splash',
  'minecraft:redstone',
  'minecraft:villager_happy',
  'minecraft:note',
]

const target = (id = 'target', label = 'Target'): ArgDef =>
  req(id, label, 'target', { options: BEDROCK_TARGETS, allowCustom: true, placeholder: '@a' })

const optionalTarget = (id = 'target', label = 'Target'): ArgDef =>
  opt(id, label, 'target', { options: BEDROCK_TARGETS, allowCustom: true, placeholder: '@a' })

const pos = (id = 'pos', label = 'Position'): ArgDef =>
  req(id, label, 'blockPos', { placeholder: '~ ~ ~' })

const nested = (): ArgDef => req('command', 'Command', 'command')

function bedrock(
  id: string,
  name: string,
  category: string,
  summary: string,
  children: CommandNode[],
  extra: Partial<Omit<CommandDefinition, 'id' | 'name' | 'category' | 'summary' | 'root'>> = {},
): CommandDefinition {
  return definition(id, name, category, summary, children, {
    versions: ['bedrock'],
    ...extra,
  })
}

const repeatable = (nodes: CommandNode[]): CommandNode[] =>
  nodes.map((entry) => ({ ...entry, repeatable: true }))

function conditions(prefix: string): CommandNode[] {
  return [
    node(`${prefix}-entity`, 'entity', { keyword: 'entity', args: [target()] }),
    node(`${prefix}-block`, 'block', {
      keyword: 'block',
      args: [pos(), req('block', 'Block', 'block', { options: D.BLOCKS, allowCustom: true })],
    }),
    node(`${prefix}-score`, 'score', {
      keyword: 'score',
      args: [
        target(),
        req('objective', 'Objective', 'objective'),
        pick('operation', 'Comparison', ['=', '<', '>', '<=', '>=', '!=']),
        req('value', 'Value', 'integer'),
      ],
    }),
  ]
}

export const bedrockCommands: CommandDefinition[] = [
  bedrock('say', 'say', 'General', 'Sends a plain-text message to chat.', [
    node('say-message', 'message', {
      args: [req('message', 'Message', 'text', { placeholder: 'Hello world' })],
    }),
  ]),

  bedrock('tellraw', 'tellraw', 'General', 'Sends a JSON text message to players.', [
    node('tellraw-target', 'target', {
      args: [
        target(),
        req('message', 'JSON text', 'rawJson', {
          default: '{"rawtext":[{"text":"Hello"}]}',
        }),
      ],
    }),
  ]),

  bedrock('title', 'title', 'General', 'Displays plain-text titles to players.', [
    node('title-title', 'title', { keyword: 'title', args: [target(), req('message', 'Title', 'text')] }),
    node('title-subtitle', 'subtitle', {
      keyword: 'subtitle',
      args: [target(), req('message', 'Subtitle', 'text')],
    }),
    node('title-actionbar', 'actionbar', {
      keyword: 'actionbar',
      args: [target(), req('message', 'Action bar', 'text')],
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

  bedrock('titleraw', 'titleraw', 'General', 'Displays a JSON title to players.', [
    node('titleraw-title', 'title', {
      keyword: 'title',
      args: [target(), req('message', 'JSON text', 'rawJson')],
    }),
    node('titleraw-subtitle', 'subtitle', {
      keyword: 'subtitle',
      args: [target(), req('message', 'JSON text', 'rawJson')],
    }),
    node('titleraw-actionbar', 'actionbar', {
      keyword: 'actionbar',
      args: [target(), req('message', 'JSON text', 'rawJson')],
    }),
    node('titleraw-clear', 'clear', { keyword: 'clear', args: [target()] }),
    node('titleraw-reset', 'reset', { keyword: 'reset', args: [target()] }),
  ]),

  bedrock(
    'execute',
    'execute',
    'Control flow',
    'Runs a command with modifiers and conditions (new syntax).',
    [
      node('execute-as', 'as', { keyword: 'as', repeatable: true, args: [target()] }),
      node('execute-at', 'at', { keyword: 'at', repeatable: true, args: [target()] }),
      node('execute-positioned', 'positioned', {
        keyword: 'positioned',
        repeatable: true,
        args: [pos()],
      }),
      node('execute-in', 'in', {
        keyword: 'in',
        repeatable: true,
        args: [pick('dimension', 'Dimension', DIMENSIONS)],
      }),
      node('execute-rotated', 'rotated', {
        keyword: 'rotated',
        repeatable: true,
        args: [req('rotation', 'Yaw pitch', 'rotation', { placeholder: '0 0' })],
      }),
      node('execute-facing', 'facing', {
        keyword: 'facing',
        repeatable: true,
        children: [
          node('execute-facing-entity', 'entity', { keyword: 'entity', args: [target()] }),
          node('execute-facing-pos', 'position', { args: [pos()] }),
        ],
      }),
      node('execute-align', 'align', {
        keyword: 'align',
        repeatable: true,
        args: [pick('axes', 'Axes', D.AXES)],
      }),
      node('execute-anchored', 'anchored', {
        keyword: 'anchored',
        repeatable: true,
        args: [pick('anchor', 'Anchor', ['eyes', 'feet'])],
      }),
      node('execute-if', 'if', {
        keyword: 'if',
        repeatable: true,
        children: repeatable(conditions('execute-if')),
      }),
      node('execute-unless', 'unless', {
        keyword: 'unless',
        repeatable: true,
        children: repeatable(conditions('execute-unless')),
      }),
      node('execute-run', 'run', { keyword: 'run', args: [nested()] }),
    ],
    { aliases: [] },
  ),

  bedrock('teleport', 'teleport', 'Entities', 'Teleports entities.', [
    node('tp-entity', 'to entity', { args: [target(), target('destination', 'Destination')] }),
    node('tp-coords', 'to coordinates', {
      args: [target(), pos(), opt('rotation', 'Rotation', 'rotation', { placeholder: '0 0' })],
    }),
  ], { aliases: ['tp'] }),

  bedrock('setblock', 'setblock', 'Blocks', 'Places a block at a position.', [
    node('setblock-default', 'setblock', {
      args: [
        pos(),
        req('block', 'Block', 'block', { options: D.BLOCKS, allowCustom: true }),
        opt('mode', 'Mode', 'enum', { options: D.BLOCK_MODES, allowCustom: true }),
      ],
    }),
  ]),

  bedrock('fill', 'fill', 'Blocks', 'Fills a region with a block.', [
    node('fill-default', 'fill', {
      args: [
        pos('from', 'From'),
        pos('to', 'To'),
        req('block', 'Block', 'block', { options: D.BLOCKS, allowCustom: true }),
        opt('mode', 'Mode', 'enum', { options: D.BLOCK_MODES, allowCustom: true }),
      ],
    }),
  ]),

  bedrock('summon', 'summon', 'Entities', 'Spawns an entity in the world.', [
    node('summon-default', 'summon', {
      args: [
        req('entity', 'Entity type', 'entityType', {
          options: D.ENTITY_TYPES,
          allowCustom: true,
        }),
        opt('pos', 'Position', 'blockPos', { default: '~ ~ ~', placeholder: '~ ~ ~' }),
        opt('nbt', 'Components', 'nbt'),
      ],
    }),
  ]),

  bedrock('give', 'give', 'Items', 'Gives an item to players.', [
    node('give-default', 'give', {
      args: [
        target(),
        req('item', 'Item', 'item', { options: D.ITEMS, allowCustom: true }),
        opt('count', 'Count', 'integer', { default: '1' }),
        opt('data', 'Data value', 'integer'),
      ],
    }),
  ]),

  bedrock('kill', 'kill', 'Entities', 'Kills entities.', [
    node('kill-default', 'kill', { args: [optionalTarget()] }),
  ]),

  bedrock('effect', 'effect', 'Entities', 'Gives or clears status effects.', [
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

  bedrock('scoreboard', 'scoreboard', 'Scores', 'Manages objectives and scores.', [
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
            pick('slot', 'Display slot', DISPLAY_SLOTS),
            opt('objective', 'Objective', 'objective'),
            opt('sortOrder', 'Sort order', 'enum', { options: ['ascending', 'descending'] }),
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
        node('scoreboard-players-list', 'list', { keyword: 'list', args: [optionalTarget()] }),
        node('scoreboard-players-test', 'test', {
          keyword: 'test',
          args: [
            target(),
            req('objective', 'Objective', 'objective'),
            req('min', 'Minimum', 'integer'),
            req('max', 'Maximum', 'integer'),
          ],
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
        node('scoreboard-players-random', 'random', {
          keyword: 'random',
          args: [
            target(),
            req('objective', 'Objective', 'objective'),
            req('min', 'Minimum', 'integer'),
            req('max', 'Maximum', 'integer'),
          ],
        }),
      ],
    }),
  ]),

  bedrock('gamemode', 'gamemode', 'World', 'Changes a player game mode.', [
    node('gamemode-default', 'gamemode', {
      args: [pick('mode', 'Game mode', D.GAMEMODES), optionalTarget()],
    }),
  ]),

  bedrock('time', 'time', 'World', 'Changes or queries the world time.', [
    node('time-set', 'set', {
      keyword: 'set',
      args: [pick('value', 'Value', [...D.TIME_UNITS, '0', '1000', '6000', '12000'])],
    }),
    node('time-add', 'add', { keyword: 'add', args: [req('amount', 'Ticks', 'integer')] }),
    node('time-query', 'query', {
      keyword: 'query',
      args: [pick('what', 'Query', ['daytime', 'gametime', 'day'])],
    }),
  ]),

  bedrock('weather', 'weather', 'World', 'Changes the weather.', [
    node('weather-clear', 'clear', { keyword: 'clear', args: [opt('duration', 'Ticks', 'integer')] }),
    node('weather-rain', 'rain', { keyword: 'rain', args: [opt('duration', 'Ticks', 'integer')] }),
    node('weather-thunder', 'thunder', {
      keyword: 'thunder',
      args: [opt('duration', 'Ticks', 'integer')],
    }),
  ]),

  bedrock('gamerule', 'gamerule', 'World', 'Reads or changes a game rule.', [
    node('gamerule-default', 'gamerule', {
      args: [pick('rule', 'Game rule', D.GAMERULES), opt('value', 'Value', 'text')],
    }),
  ]),

  bedrock('clear', 'clear', 'Items', 'Clears items from inventories.', [
    node('clear-default', 'clear', {
      args: [optionalTarget(), opt('item', 'Item', 'item', { options: D.ITEMS, allowCustom: true }), opt('data', 'Data value', 'integer')],
    }),
  ]),

  bedrock('enchant', 'enchant', 'Items', 'Enchants an item in a player hand.', [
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

  bedrock('replaceitem', 'replaceitem', 'Items', 'Replaces an item in a slot (Bedrock only).', [
    node('replaceitem-default', 'replaceitem', {
      args: [
        pick('targetType', 'Target type', ['block', 'entity']),
        req('target', 'Target', 'string', { placeholder: '@s or x y z' }),
        req('slot', 'Slot', 'slot', { options: D.SLOTS, allowCustom: true }),
        req('item', 'Item', 'item', { options: D.ITEMS, allowCustom: true }),
        opt('count', 'Count', 'integer', { default: '1' }),
      ],
    }),
  ]),

  bedrock('tag', 'tag', 'Scores', 'Adds or removes tags.', [
    node('tag-add', 'add', { keyword: 'add', args: [target(), req('tag', 'Tag', 'string')] }),
    node('tag-remove', 'remove', {
      keyword: 'remove',
      args: [target(), req('tag', 'Tag', 'string')],
    }),
    node('tag-list', 'list', { keyword: 'list', args: [optionalTarget()] }),
  ]),

  bedrock('particle', 'particle', 'World', 'Spawns particles in the world.', [
    node('particle-default', 'particle', {
      args: [
        req('particle', 'Particle', 'particle', { options: PARTICLES, allowCustom: true }),
        pos(),
        opt('delta', 'Delta', 'string', { placeholder: '0 0 0' }),
        opt('speed', 'Speed', 'float', { default: '0' }),
        opt('count', 'Count', 'integer', { default: '1' }),
        opt('mode', 'Mode', 'enum', { options: D.PARTICLE_MODES, allowCustom: true }),
        optionalTarget('viewer', 'Viewer'),
      ],
    }),
  ]),

  bedrock('playsound', 'playsound', 'World', 'Plays a sound to players.', [
    node('playsound-default', 'playsound', {
      args: [
        req('sound', 'Sound', 'sound', { options: D.SOUNDS, allowCustom: true }),
        optionalTarget(),
        opt('pos', 'Position', 'blockPos', { placeholder: '~ ~ ~' }),
        opt('volume', 'Volume', 'float', { default: '1.0' }),
        opt('pitch', 'Pitch', 'float', { default: '1.0' }),
        opt('minVolume', 'Minimum volume', 'float', { default: '0.0' }),
      ],
    }),
  ]),

  bedrock('function', 'function', 'Control flow', 'Runs a behavior pack function.', [
    node('function-default', 'function', {
      args: [req('function', 'Function', 'function', { placeholder: 'namespace:path' })],
    }),
  ]),

  bedrock('xp', 'xp', 'Entities', 'Adds, sets, or queries experience.', [
    node('xp-add', 'add', {
      keyword: 'add',
      args: [target(), req('amount', 'Amount', 'integer'), pick('unit', 'Unit', ['levels', 'points'])],
    }),
    node('xp-set', 'set', {
      keyword: 'set',
      args: [target(), req('amount', 'Amount', 'integer'), pick('unit', 'Unit', ['levels', 'points'])],
    }),
    node('xp-query', 'query', {
      keyword: 'query',
      args: [target(), pick('unit', 'Unit', ['levels', 'points'])],
    }),
  ]),

  bedrock('testfor', 'testfor', 'Detection', 'Counts entities matching a selector.', [
    node('testfor-default', 'testfor', { args: [target()] }),
  ]),

  bedrock('testforblock', 'testforblock', 'Detection', 'Checks the block at a position.', [
    node('testforblock-default', 'testforblock', {
      args: [pos(), req('block', 'Block', 'block', { options: D.BLOCKS, allowCustom: true })],
    }),
  ]),
]
