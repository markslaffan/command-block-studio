import { storageGet, storageSet } from './extension'

export type TargetVersion = 'java-1.21' | 'java-26.3' | 'bedrock'

export interface Draft {
  version: TargetVersion
  blocks: unknown[]
  updatedAt: number
}

export const DRAFT_KEY = 'cbs:draft:v1'

export const DEFAULT_DRAFT: Draft = {
  version: 'java-26.3',
  blocks: [],
  updatedAt: 0,
}

export async function loadDraft(): Promise<Draft> {
  try {
    const saved = await storageGet<Draft>(DRAFT_KEY)
    if (saved && typeof saved === 'object') {
      return { ...DEFAULT_DRAFT, ...saved }
    }
  } catch {
    // Dev preview: extension storage is not available.
  }
  return DEFAULT_DRAFT
}

export async function saveDraft(draft: Draft): Promise<void> {
  try {
    await storageSet({ [DRAFT_KEY]: draft })
  } catch {
    // Dev preview: extension storage is not available.
  }
}
