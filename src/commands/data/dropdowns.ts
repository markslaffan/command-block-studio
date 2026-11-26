/** Static, commonly used values. Free-text entry is allowed everywhere. */

export const TARGETS = ['@s', '@e', '@a', '@p', '@r', '@n']

export const GAMEMODES = ['survival', 'creative', 'adventure', 'spectator']

export const DIMENSIONS = [
  'minecraft:overworld',
  'minecraft:the_nether',
  'minecraft:the_end',
]

export const FACING = ['north', 'south', 'east', 'west', 'up', 'down']

export const BLOCK_FACING = [
  'north',
  'south',
  'east',
  'west',
  'up',
  'down',
]

export const BLOCKS = [
  'minecraft:air',
  'minecraft:stone',
  'minecraft:cobblestone',
  'minecraft:dirt',
  'minecraft:grass_block',
  'minecraft:sand',
  'minecraft:oak_log',
  'minecraft:poplar_log',
  'minecraft:glass',
  'minecraft:chest',
  'minecraft:hopper',
  'minecraft:command_block',
  'minecraft:chain_command_block',
  'minecraft:repeating_command_block',
  'minecraft:redstone_block',
  'minecraft:white_concrete',
  'minecraft:red_wool',
  'minecraft:water',
]

export const ITEMS = [
  'minecraft:stone',
  'minecraft:diamond',
  'minecraft:diamond_sword',
  'minecraft:iron_ingot',
  'minecraft:golden_apple',
  'minecraft:oak_log',
  'minecraft:poplar_log',
  'minecraft:chest',
  'minecraft:command_block',
  'minecraft:chain_command_block',
  'minecraft:repeating_command_block',
  'minecraft:redstone',
  'minecraft:torch',
  'minecraft:bucket',
  'minecraft:book',
]

export const ENTITY_TYPES = [
  'minecraft:player',
  'minecraft:armor_stand',
  'minecraft:zombie',
  'minecraft:skeleton',
  'minecraft:creeper',
  'minecraft:item',
  'minecraft:villager',
  'minecraft:pig',
  'minecraft:cow',
  'minecraft:sheep',
  'minecraft:minecart',
  'minecraft:falling_block',
  'minecraft:arrow',
]

export const EFFECTS = [
  'minecraft:speed',
  'minecraft:slowness',
  'minecraft:haste',
  'minecraft:mining_fatigue',
  'minecraft:strength',
  'minecraft:instant_health',
  'minecraft:instant_damage',
  'minecraft:jump_boost',
  'minecraft:nausea',
  'minecraft:regeneration',
  'minecraft:resistance',
  'minecraft:fire_resistance',
  'minecraft:water_breathing',
  'minecraft:invisibility',
  'minecraft:blindness',
  'minecraft:night_vision',
  'minecraft:levitation',
  'minecraft:fatigue',
]

export const ENCHANTMENTS = [
  'minecraft:sharpness',
  'minecraft:protection',
  'minecraft:unbreaking',
  'minecraft:fortune',
  'minecraft:silk_touch',
  'minecraft:knockback',
  'minecraft:fire_aspect',
  'minecraft:efficiency',
  'minecraft:mending',
  'minecraft:looting',
]

export const SOUNDS = [
  'minecraft:entity.player.levelup',
  'minecraft:block.note_block.pling',
  'minecraft:entity.experience_orb.pickup',
  'minecraft:entity.generic.explode',
  'minecraft:block.anvil.use',
  'minecraft:entity.villager.yes',
  'minecraft:ui.button.click',
]

export const PARTICLES = [
  'minecraft:smoke',
  'minecraft:flame',
  'minecraft:cloud',
  'minecraft:explosion',
  'minecraft:heart',
  'minecraft:crit',
  'minecraft:happy_villager',
  'minecraft:redstone',
  'minecraft:block',
  'minecraft:dust',
]

export const GAMERULES = [
  'doFireTick',
  'mobGriefing',
  'keepInventory',
  'doMobSpawning',
  'doTorchFire',
  'showDeathMessages',
  'randomTickSpeed',
  'spawnRadius',
  'doDaylightCycle',
  'doWeatherCycle',
  'announceAdvancements',
  'disableElytraMovementCheck',
]

export const SLOTS = [
  'hotbar.0',
  'hotbar.8',
  'inventory.0',
  'armor.head',
  'armor.chest',
  'armor.legs',
  'armor.feet',
  'offhand',
  'container.0',
  'container.*',
]

export const SLOT_GROUPS = ['hotbar.*', 'inventory.*', 'armor.*', 'container.*']

export const POST_EFFECTS = [
  'minecraft:spider',
  'minecraft:blur',
  'minecraft:rain',
  'minecraft:underwater',
  'minecraft:powder_snow',
]

export const OBJECTIVE_CRITERIA = [
  'dummy',
  'trigger',
  'deathCount',
  'playerKillCount',
  'totalKillCount',
  'health',
  'air',
  'food',
  'level',
  'xp',
]

export const DISPLAY_SLOTS = ['list', 'sidebar', 'belowName', 'sidebar.team.red']

export const HAND = ['mainhand', 'offhand']

export const SWING_ANIMATIONS = ['none', 'whack', 'stab']

export const COMPUTE_CONTEXTS = ['default', 'block', 'entity']

export const NUMBER_PROVIDERS = [
  '0',
  '1',
  '{"type":"minecraft:constant","value":1}',
  '{"type":"minecraft:uniform","min":1,"max":10}',
  '{"type":"minecraft:score","target":"this","score":"score"}',
]

export const SOUND_SOURCES = [
  'master',
  'music',
  'record',
  'weather',
  'block',
  'entity',
  'player',
]

export const PARTICLE_MODES = ['normal', 'forced']

export const BLOCK_MODES = ['replace', 'destroy', 'keep', 'outline']

export const TIME_UNITS = ['day', 'night', 'noon', 'midnight']

export const AXES = ['x', 'y', 'z', 'xy', 'xz', 'yz']
