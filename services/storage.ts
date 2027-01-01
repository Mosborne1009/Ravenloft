import type { Campaign } from '../domain/model.ts'
interface Backup {
  json?: string
  time?: number
}
export type LoadResult =
  | { blocked: true; raw?: string | null; mirror?: string }
  | { blocked?: false; state: Campaign; timestamp: number }
import { emptyCampaign, parseCampaign } from '../schemas/campaign.ts'

// Retain the original k/s JSON string. A separate key in the same transaction
// lets a newer IndexedDB save survive a localStorage quota failure.
export function openMirror(name: string) {
  const database = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('k')
    request.onsuccess = () => resolve(request.result)
    request.onerror = request.onblocked = reject
  }).catch(() => null)

  async function read(): Promise<Backup> {
    const db = await database
    if (!db) return {}
    return new Promise((resolve, reject) => {
      const tx = db.transaction('k')
      const store = tx.objectStore('k')
      const data = store.get('s')
      const time = store.get('t')
      tx.oncomplete = () => resolve({ json: data.result, time: time.result || 0 })
      tx.onabort = reject
    })
  }

  async function set(json: string, time = 0) {
    const db = await database
    if (!db) return false
    return new Promise<boolean>((resolve) => {
      const tx = db.transaction('k', 'readwrite')
      const store = tx.objectStore('k')
      store.put(json, 's')
      store.put(time, 't')
      tx.oncomplete = () => resolve(true)
      tx.onabort = () => resolve(false)
    })
  }
  return { read, get: async () => (await read()).json, set }
}

export function writeLocal(key: string, json: string, time: number) {
  try {
    localStorage.setItem(key, json)
    localStorage.setItem(key + '_t', String(time))
    return true
  } catch {
    return false
  }
}

function hasData(state: Campaign) {
  return (
    state.cur ||
    state.party.length ||
    state.battles.length ||
    [state.tpl, state.enc, state.loot, state.img].some((map) => map && Object.keys(map).length)
  )
}

export async function restore(key: string, mirror: ReturnType<typeof openMirror>): Promise<LoadResult> {
  let raw,
    time = 0
  try {
    raw = localStorage.getItem(key)
    time = Number(localStorage.getItem(key + '_t')) || 0
  } catch {
    /* IndexedDB can still be available. */
  }
  let backup
  try {
    backup = await mirror.read()
  } catch {
    return { blocked: true, raw }
  }
  let primary, secondary
  try {
    if (raw != null) primary = parseCampaign(raw)
    if (
      !Number.isFinite(time) ||
      time < 0 ||
      (backup.time != null && (!Number.isFinite(backup.time) || backup.time < 0))
    ) {
      throw new Error('Invalid save timestamp')
    }
    if (backup.json !== undefined) secondary = parseCampaign(backup.json)
  } catch {
    // Neither copy is disposable when one is unreadable or from a newer app.
    return { blocked: true, raw, mirror: backup.json }
  }

  const useMirror =
    secondary &&
    (!primary || (backup.time ?? 0) > time || (!backup.time && !hasData(primary) && hasData(secondary)))
  const state = useMirror ? secondary! : primary || emptyCampaign()
  const timestamp = useMirror ? (backup.time ?? 0) : primary ? time : 0
  if (primary || secondary) {
    const json = JSON.stringify(state)
    if (raw !== json || time !== timestamp) writeLocal(key, json, timestamp)
    if (backup.json !== json || backup.time !== timestamp) {
      // An unavailable mirror must not hide a valid primary save.
      await mirror.set(json, timestamp).catch(() => false)
    }
  }
  return { state, timestamp }
}
