import { getURL, onMessage, tabsCreate } from './shared/extension'

onMessage(async (message) => {
  const type =
    typeof message === 'string'
      ? message
      : (message as { type?: string } | null)?.type

  if (type === 'open-editor') {
    await tabsCreate({ url: getURL('editor.html'), active: true })
    return { opened: true }
  }

  return { ignored: true }
})

console.info('[Command Block Studio] background ready')
