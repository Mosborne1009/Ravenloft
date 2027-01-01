import type { Client } from './firebase.ts'
import type { Id, Party } from '../domain/model.ts'
import type { Live } from '../domain/snapshot.ts'
import type { Sheet } from '../views/sheet.ts'
export interface SaveRecord {
  j: string
  t: number
  d: string
}
interface Events {
  live(value: Live | null): void
  party(value: { id: Id; n: string }[]): void
  claims(value: Record<string, string>): void
  sheets(value: Record<string, Sheet>): void
  initiatives(value: Record<string, { v: number; t: number }>): void
}
type JsonRecord = { j: string } | null
function decode<T>(json: string | undefined, fallback: T): T {
  try {
    return JSON.parse(json ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}

function publisher(client: Client, path: string) {
  let previous: string | undefined
  return (value: unknown) => {
    const j = JSON.stringify(value)
    if (j === previous) return
    previous = j
    client.set(path, { j }).catch(() => {
      if (previous === j) previous = undefined
    })
  }
}

export const initiative = (value: number) => Math.max(-10, Math.min(60, Math.round(value)))

export function createGame(client: Client, gameId: string, owner: boolean) {
  const root = 'games/' + gameId
  const dm = 'dm/' + gameId
  const publishParty = publisher(client, root + '/party')
  const publishLive = publisher(client, root + '/live')

  // Clear legacy grants on first claim too. An earlier client may have left
  // an approval or shared excerpt behind when releasing the character.
  function changeClaim(pid: Id, uid: string | null) {
    return {
      ['claimed/' + pid]: uid,
      ['approved/' + pid]: null,
      ['shared/' + pid]: null,
    }
  }

  function subscribe(events: Events) {
    const stops = [
      client.on<JsonRecord>(root + '/live', (record) => {
        const live = decode<(Live & { off?: number }) | null>(record?.j, null)
        events.live(live?.off ? null : live)
      }),
      client.on<JsonRecord>(root + '/party', (record) => {
        const party = decode(record?.j, [])
        events.party(Array.isArray(party) ? party : [])
      }),
      client.on<Record<string, string> | null>(root + '/claimed', (claims) => events.claims(claims || {})),
    ]
    if (owner) {
      stops.push(
        client.on<Record<string, string> | null>(root + '/sheets', (records) => {
          const sheets: Record<string, Sheet> = {}
          for (const [pid, json] of Object.entries(records || {})) {
            const sheet = decode<Sheet | null>(json, null)
            if (sheet) sheets[pid] = sheet
          }
          events.sheets(sheets)
        }),
      )
      stops.push(
        client.on<Record<string, { v: number; t: number }> | null>(root + '/inits', (values) =>
          events.initiatives(values || {}),
        ),
      )
    }
    return () => stops.forEach((stop) => stop())
  }

  function watchSheet(pid: Id, receive: (value: Sheet) => void, denied: () => void) {
    let active = true
    const stop = client.on<string | null>(
      root + '/sheets/' + pid,
      (json) => {
        if (!active) return
        const sheet = json == null ? {} : decode<Sheet | null>(json, null)
        if (!sheet || typeof sheet !== 'object' || Array.isArray(sheet)) return denied()
        receive(sheet)
      },
      () => {
        if (active) denied()
      },
    )
    return () => {
      active = false
      stop()
    }
  }

  return {
    subscribe,
    watchSheet,
    onConnection: (receive: (value: boolean) => void) => client.on('.info/connected', receive),
    onDM: (receive: (record: SaveRecord | null) => void, denied: () => void) =>
      client.on(dm, receive, denied),
    writeDM: (record: SaveRecord) => client.set(dm, record),
    publishLive,
    publishParty: (party: Party) => publishParty(party.map(({ id, name }) => ({ id, n: name }))),
    claimedByMe: (claims: Record<string, string>) =>
      Object.keys(claims).find((pid) => claims[pid] === client.uid) || null,
    claim(pid: Id, old: Id | null) {
      if (old === pid) return Promise.resolve()
      const changes = changeClaim(pid, client.uid)
      if (old) Object.assign(changes, changeClaim(old, null))
      return client.update(root, changes)
    },
    unclaim: (pid: Id) => client.update(root, changeClaim(pid, null)),
    approve: (pid: Id, uid: string) => client.set(root + '/approved/' + pid, uid),
    release: (pid: Id) => client.update(root, changeClaim(pid, null)),
    saveSheet: (pid: Id, value: Sheet) => client.set(root + '/sheets/' + pid, JSON.stringify(value)),
    resetInitiatives: () => client.remove(root + '/inits'),
    submitInitiative: (pid: Id, value: number) =>
      client.set(root + '/inits/' + pid, { v: initiative(value), t: client.ts() }),
  }
}
