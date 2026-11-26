import {
  arg,
  definition,
  node,
  type ArgDef,
  type CommandDefinition,
  type CommandNode,
} from '../schema'
import { java26Commands } from './java-26.3'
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

const EXCLUDED_COMMANDS = new Set(['compute', 'posteffect', 'item'])
const DROPPED_ARGS: Record<string, Set<string>> = {
  'swing-default': new Set(['animation', 'duration']),
}

function droppedNode(id: string): boolean {
  return (
    id.startsWith('data-modify-compute') ||
    /^execute-(if|unless)-slots/.test(id) ||
    id.startsWith('compute-') ||
    id.startsWith('posteffect-')
  )
}

function forJava121(source: CommandNode): CommandNode | undefined {
  if (droppedNode(source.id)) return undefined
  const children = source.children
    ?.map(forJava121)
    .filter((child): child is CommandNode => Boolean(child))
  const dropped = DROPPED_ARGS[source.id]
  return {
    ...source,
    versions: ['java-1.21'],
    args: source.args?.filter((entry) => !dropped?.has(entry.id)),
    children: children?.length ? children : undefined,
  }
}

const derived: CommandDefinition[] = java26Commands
  .filter((def) => !EXCLUDED_COMMANDS.has(def.id))
  .map((def) => ({
    ...def,
    versions: ['java-1.21'],
    aliases: def.aliases ? [...def.aliases] : undefined,
    root: forJava121(def.root)!,
  }))

const itemDefinition = definition(
  'item',
  'item',
  'Items',
  'Replaces or modifies inventory slots in blocks and entities.',
  [
    node('item-modify', 'modify', {
      keyword: 'modify',
      children: [
        node('item-modify-entity', 'entity', {
          keyword: 'entity',
          args: [
            req('target', 'Target', 'target', { options: D.TARGETS, allowCustom: true }),
            req('slot', 'Slot', 'slot', { options: D.SLOTS, allowCustom: true }),
            req('modifier', 'Item modifier', 'function', { placeholder: 'example:modifier' }),
          ],
        }),
        node('item-modify-block', 'block', {
          keyword: 'block',
          args: [
            req('pos', 'Position', 'blockPos', { placeholder: '~ ~ ~' }),
            req('slot', 'Slot', 'slot', { options: D.SLOTS, allowCustom: true }),
            req('modifier', 'Item modifier', 'function'),
          ],
        }),
      ],
    }),
    node('item-replace', 'replace', {
      keyword: 'replace',
      children: [
        node('item-replace-entity', 'entity', {
          keyword: 'entity',
          args: [
            req('target', 'Target', 'target', { options: D.TARGETS, allowCustom: true }),
            req('slot', 'Slot', 'slot', { options: D.SLOTS, allowCustom: true }),
          ],
          children: [
            node('item-replace-entity-with', 'with', {
              keyword: 'with',
              args: [
                req('item', 'Item', 'item', { options: D.ITEMS, allowCustom: true }),
                opt('count', 'Count', 'integer', { default: '1' }),
              ],
            }),
            node('item-replace-entity-from', 'from', {
              keyword: 'from',
              args: [
                pick('sourceType', 'Source type', ['block', 'entity']),
                req('source', 'Source', 'string', { placeholder: '@s or x y z' }),
                req('sourceSlot', 'Source slot', 'slot', { options: D.SLOTS, allowCustom: true }),
                opt('modifier', 'Modifier', 'function'),
              ],
            }),
          ],
        }),
        node('item-replace-block', 'block', {
          keyword: 'block',
          args: [
            req('pos', 'Position', 'blockPos', { placeholder: '~ ~ ~' }),
            req('slot', 'Slot', 'slot', { options: D.SLOTS, allowCustom: true }),
          ],
          children: [
            node('item-replace-block-with', 'with', {
              keyword: 'with',
              args: [
                req('item', 'Item', 'item', { options: D.ITEMS, allowCustom: true }),
                opt('count', 'Count', 'integer', { default: '1' }),
              ],
            }),
            node('item-replace-block-from', 'from', {
              keyword: 'from',
              args: [
                pick('sourceType', 'Source type', ['block', 'entity']),
                req('source', 'Source', 'string'),
                req('sourceSlot', 'Source slot', 'slot', { options: D.SLOTS, allowCustom: true }),
                opt('modifier', 'Modifier', 'function'),
              ],
            }),
          ],
        }),
      ],
    }),
  ],
  { versions: ['java-1.21'] },
)

export const java121Commands: CommandDefinition[] = [...derived, itemDefinition]
