import type { VersionId } from '../commands'
import type { ChainBlock } from './chain'

export interface EditorSnapshot {
  blocks: ChainBlock[]
  target: VersionId
  selectedId: string | null
}

export interface HistoryState {
  past: EditorSnapshot[]
  present: EditorSnapshot
  future: EditorSnapshot[]
  lastKey: string | null
  lastAt: number
}

export type HistoryAction =
  | { type: 'reset'; snapshot: EditorSnapshot }
  | { type: 'commit'; snapshot: EditorSnapshot; key?: string; now?: number }
  | { type: 'select'; selectedId: string | null }
  | { type: 'undo' }
  | { type: 'redo' }

export const MAX_HISTORY = 100
export const COALESCE_MS = 600

export function createHistory(snapshot: EditorSnapshot): HistoryState {
  return {
    past: [],
    present: snapshot,
    future: [],
    lastKey: null,
    lastAt: 0,
  }
}

function sameSnapshot(a: EditorSnapshot, b: EditorSnapshot): boolean {
  return (
    a.target === b.target &&
    a.selectedId === b.selectedId &&
    JSON.stringify(a.blocks) === JSON.stringify(b.blocks)
  )
}

export function canUndo(state: HistoryState): boolean {
  return state.past.length > 0
}

export function canRedo(state: HistoryState): boolean {
  return state.future.length > 0
}

export function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  switch (action.type) {
    case 'reset':
      return createHistory(action.snapshot)

    case 'commit': {
      if (sameSnapshot(state.present, action.snapshot)) return state

      const now = action.now ?? 0
      const coalesce =
        Boolean(action.key) &&
        state.lastKey === action.key &&
        now >= state.lastAt &&
        now - state.lastAt < COALESCE_MS &&
        state.past.length > 0

      return {
        past: coalesce
          ? state.past
          : [...state.past, state.present].slice(-MAX_HISTORY),
        present: action.snapshot,
        future: [],
        lastKey: action.key ?? null,
        lastAt: now,
      }
    }

    case 'select': {
      if (state.present.selectedId === action.selectedId) return state
      return {
        ...state,
        present: { ...state.present, selectedId: action.selectedId },
        lastKey: null,
        lastAt: 0,
      }
    }

    case 'undo': {
      if (!canUndo(state)) return state
      const previous = state.past[state.past.length - 1]
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future].slice(0, MAX_HISTORY),
        lastKey: null,
        lastAt: 0,
      }
    }

    case 'redo': {
      if (!canRedo(state)) return state
      const next = state.future[0]
      return {
        past: [...state.past, state.present].slice(-MAX_HISTORY),
        present: next,
        future: state.future.slice(1),
        lastKey: null,
        lastAt: 0,
      }
    }
  }
}
