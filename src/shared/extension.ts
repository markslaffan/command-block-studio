/**
 * Small cross-browser WebExtension adapter.
 *
 * Firefox exposes promise-based `browser.*` APIs; Chrome's MV3 `chrome.*` APIs
 * are callback-based in a service worker. This module also degrades gracefully
 * when the pages are opened from Vite's dev server during UI development.
 */

type ExtensionHost = Record<string, any>

declare global {
  // eslint-disable-next-line no-var
  var browser: ExtensionHost | undefined
  // eslint-disable-next-line no-var
  var chrome: ExtensionHost | undefined
}

const globalBrowser = globalThis.browser
const globalChrome = globalThis.chrome

const host: ExtensionHost | undefined =
  globalBrowser !== undefined
    ? globalBrowser
    : globalChrome?.runtime?.id
      ? globalChrome
      : undefined

export const isExtension = Boolean(host?.runtime?.id)

export function getURL(path: string): string {
  if (host?.runtime?.getURL) return host.runtime.getURL(path)
  return `/${path.replace(/^\/+/, '')}`
}

export function getVersion(): string {
  try {
    return host?.runtime?.getManifest?.()?.version ?? '0.1.0-dev'
  } catch {
    return '0.1.0-dev'
  }
}

function invoke<T>(
  namespace: ExtensionHost | undefined,
  method: string,
  ...args: unknown[]
): Promise<T> {
  const fn = namespace?.[method]
  if (typeof fn !== 'function') {
    return Promise.reject(new Error(`Extension API "${method}" is unavailable`))
  }

  // Firefox: browser.* methods return promises.
  if (globalBrowser !== undefined) {
    return Promise.resolve(fn.apply(namespace, args)) as Promise<T>
  }

  // Chrome: chrome.* methods use a final callback.
  return new Promise<T>((resolve, reject) => {
    let settled = false
    const done = (value: T) => {
      if (settled) return
      settled = true
      const lastError = globalChrome?.runtime?.lastError
      if (lastError) reject(new Error(lastError.message))
      else resolve(value)
    }
    try {
      fn.apply(namespace, [...args, done])
    } catch (error) {
      if (!settled) {
        settled = true
        reject(error)
      }
    }
  })
}

export function sendMessage<T>(message: unknown): Promise<T> {
  return invoke<T>(host?.runtime, 'sendMessage', message)
}

export function onMessage(
  handler: (message: unknown, sender: unknown) => unknown | Promise<unknown>,
): () => void {
  const listener = (
    message: unknown,
    sender: unknown,
    sendResponse: (response?: unknown) => void,
  ) => {
    let result: unknown
    try {
      result = handler(message, sender)
    } catch (error) {
      sendResponse({ error: String(error) })
      return
    }

    if (result && typeof (result as Promise<unknown>).then === 'function') {
      void (result as Promise<unknown>).then(sendResponse, (error) =>
        sendResponse({ error: String(error) }),
      )
      return true
    }

    if (result !== undefined) sendResponse(result)
    return undefined
  }

  const emitter = host?.runtime?.onMessage
  if (emitter?.addListener) {
    emitter.addListener(listener)
    return () => emitter.removeListener?.(listener)
  }
  return () => undefined
}

export function tabsCreate(props: { url: string; active?: boolean }): Promise<unknown> {
  return invoke(host?.tabs, 'create', props)
}

export function storageGet<T>(key: string): Promise<T | undefined> {
  return invoke<Record<string, T>>(host?.storage?.local, 'get', key).then(
    (items) => items?.[key],
  )
}

export function storageSet(items: Record<string, unknown>): Promise<void> {
  return invoke<void>(host?.storage?.local, 'set', items)
}
