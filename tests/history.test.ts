import { describe, expect, it } from 'vitest'
import type { VersionId } from '../src/commands'
import { createBlock, type ChainBlock } from '../src/editor/chain'
import {
  canRedo,
  canUndo,
  createHistory,
  historyReducer,
  type EditorSnapshot,
} from '../src/editor/history'

function say(id: string, message: string): ChainBlock {
  return {
    ...createBlock('say', 'impulse'),
    id,
    config: {
      commandId: 'say',
      segments: [{ nodeId: 'say-message', args: { message } }],
    },
  }
}

function snapshot(
  blocks: ChainBlock[],
  target: VersionId = 'java-26.3',
  selectedId: string | null = blocks[0]?.id ?? null,
): EditorSnapshot {
  return { blocks, target, selectedId }
}

describe('editor history', () => {
  it('commits, undoes, and redoes snapshots', () => {
    const first = snapshot([say('a', 'One')])
    const second = snapshot([say('a', 'Two')])

    let state = createHistory(first)
    expect(canUndo(state)).toBe(false)

    state = historyReducer(state, { type: 'commit', snapshot: second, now: 1000 })
    expect(canUndo(state)).toBe(true)

    state = historyReducer(state, { type: 'undo' })
    expect(state.present).toEqual(first)
    expect(canRedo(state)).toBe(true)

    state = historyReducer(state, { type: 'redo' })
    expect(state.present).toEqual(second)
    expect(canRedo(state)).toBe(false)
  })

  it('restores the target and selected block with the chain', () => {
    const first = snapshot([say('a', 'One')], 'java-26.3', 'a')
    const second = snapshot([say('a', 'One')], 'bedrock', null)

    let state = historyReducer(createHistory(first), {
      type: 'commit',
      snapshot: second,
      now: 1000,
    })
    state = historyReducer(state, { type: 'undo' })

    expect(state.present.target).toBe('java-26.3')
    expect(state.present.selectedId).toBe('a')
  })

  it('coalesces rapid edits to the same block', () => {
    const base = snapshot([say('a', 'One')])
    const draft = (message: string) => snapshot([say('a', message)])

    let state = historyReducer(createHistory(base), {
      type: 'commit',
      snapshot: draft('T'),
      key: 'edit:a',
      now: 1000,
    })
    state = historyReducer(state, {
      type: 'commit',
      snapshot: draft('Tw'),
      key: 'edit:a',
      now: 1200,
    })
    expect(state.past).toHaveLength(1)
    expect(state.present).toEqual(draft('Tw'))

    state = historyReducer(state, {
      type: 'commit',
      snapshot: draft('Two'),
      key: 'edit:a',
      now: 2000,
    })
    expect(state.past).toHaveLength(2)
  })

  it('ignores no-op commits and clears redo after a new branch', () => {
    const first = snapshot([say('a', 'One')])
    const second = snapshot([say('a', 'Two')])
    const third = snapshot([say('a', 'Three')])

    let state = historyReducer(createHistory(first), {
      type: 'commit',
      snapshot: { ...first },
      now: 1000,
    })
    expect(state.past).toHaveLength(0)

    state = historyReducer(state, { type: 'commit', snapshot: second, now: 1001 })
    state = historyReducer(state, { type: 'undo' })
    state = historyReducer(state, { type: 'commit', snapshot: third, now: 1002 })

    expect(state.present).toEqual(third)
    expect(canRedo(state)).toBe(false)
    expect(canUndo(state)).toBe(true)
  })

  it('changes selection without adding an undo step', () => {
    const first = snapshot([say('a', 'One'), say('b', 'Two')], 'java-26.3', 'a')
    const edited = snapshot([say('a', 'One!'), say('b', 'Two')], 'java-26.3', 'a')

    let state = historyReducer(createHistory(first), {
      type: 'commit',
      snapshot: edited,
      now: 1000,
    })
    state = historyReducer(state, { type: 'select', selectedId: 'b' })

    expect(state.present.selectedId).toBe('b')
    expect(state.past).toHaveLength(1)

    state = historyReducer(state, { type: 'undo' })
    expect(state.present.selectedId).toBe('a')
  })

  it('resets history when a draft or project is loaded', () => {
    const first = snapshot([say('a', 'One')])
    const second = snapshot([say('b', 'Two')])

    let state = historyReducer(createHistory(first), {
      type: 'commit',
      snapshot: second,
      now: 1000,
    })
    state = historyReducer(state, { type: 'reset', snapshot: first })

    expect(state).toEqual(createHistory(first))
  })
})
