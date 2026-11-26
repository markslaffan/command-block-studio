import { VERSION_LABELS, type VersionId } from '../commands'
import { isChainBlock, makeId, type ChainBlock } from './chain'

const PROJECT_FORMAT = 'command-block-studio'
const PROJECT_SCHEMA = 1

export interface ProjectPayload {
  version: VersionId
  blocks: ChainBlock[]
}

export function serializeProject(version: VersionId, blocks: ChainBlock[]): string {
  return JSON.stringify(
    {
      format: PROJECT_FORMAT,
      schema: PROJECT_SCHEMA,
      version,
      exportedAt: Date.now(),
      blocks,
    },
    null,
    2,
  )
}

export function parseProject(text: string): ProjectPayload {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Project JSON is not valid JSON')
  }

  if (!data || typeof data !== 'object') throw new Error('Project JSON must be an object')
  const payload = data as Record<string, unknown>
  if (payload.format !== PROJECT_FORMAT) throw new Error('This is not a Command Block Studio project')

  const version = payload.version
  if (typeof version !== 'string' || !(version in VERSION_LABELS)) {
    throw new Error('Project has an unknown target version')
  }
  if (!Array.isArray(payload.blocks)) throw new Error('Project has no block list')

  const blocks = payload.blocks.filter(isChainBlock).map((block) => ({
    ...block,
    id: makeId(),
  }))

  return { version: version as VersionId, blocks }
}
