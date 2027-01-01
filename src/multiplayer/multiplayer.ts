import { connectedGame } from '../state.ts'
import type { Campaign } from '../../domain/model.ts'
import { gameId, ownerKey, createSession, state, storageKey } from '../state.ts'
import { refresh } from '../refresh.ts'
import { showAlert as alert } from '../../views/dialog.ts'
import { replaceCampaign, saveMirror, saveCampaign } from '../persistence.ts'
import * as storage from '../../services/storage.ts'
import * as gameService from '../../services/game.ts'
import { claimedId, watchMySheet, syncSheets } from './sheets.ts'
import * as firebaseService from '../../services/firebase.ts'
import * as syncService from '../../services/sync.ts'
import { publishParty, publishLive } from './publish.ts'

export function randomKey(n: number) {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789',
    b = new Uint8Array(n)
  crypto.getRandomValues(b)
  return [...b].map((x) => a[x % a.length]).join('')
}

export async function createGame() {
  if (gameId) return
  const session = createSession(randomKey(10), randomKey(24))
  state.sharing = true
  try {
    localStorage.setItem(storageKey + '_game', JSON.stringify(session))
    localStorage.setItem(storageKey + '_share', '1')
  } catch (e) {}
  try {
    history.replaceState(null, '', '?g=' + gameId + '#dm=' + ownerKey)
  } catch (e) {}
  refresh()
  await startNetwork()
}

export function copyLink(id: string) {
  const e = document.getElementById(id) as HTMLInputElement | null
  if (!e) return
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(e.value).then(
      () => alert('Copied.'),
      () => e.select(),
    )
  else e.select()
}

export function adoptCampaign(incoming: Campaign, timestamp: number) {
  replaceCampaign(incoming)
  state.timestamp = timestamp
  const json = JSON.stringify(state.campaign)
  const saved = storage.writeLocal(storageKey, json, state.timestamp)
  saveMirror(json, state.timestamp, saved)
  refresh()
}

export function applyInitiatives() {
  if (!state.campaign.cur || !state.campaign.cur.rc) return
  let ch = false
  for (const pid in state.initiatives) {
    const e = state.initiatives[pid]
    if (!e || state.appliedInitiatives[pid] === e.t) continue
    state.appliedInitiatives[pid] = e.t
    const c = state.campaign.cur.cs.find((x) => x.type == 'pc' && x.pid == pid),
      v = +e.v
    if (!c || isNaN(v)) continue
    c.init = gameService.initiative(v)
    c.rdy = true
    ch = true
  }
  if (ch) saveCampaign()
}

export function subscribeGame() {
  connectedGame().subscribe({
    live(value) {
      state.live = value
      if (state.mode === 'pl') refresh()
    },
    party(value) {
      state.roster = value
      refresh()
    },
    claims(value) {
      const previous = claimedId()
      state.claims = value
      if (!state.isOwner && previous !== claimedId()) watchMySheet()
      refresh()
    },
    sheets(value) {
      state.sheets = value
      if (state.dmSync?.active) syncSheets()
      refresh()
    },
    initiatives(value) {
      state.initiatives = value
      if (state.dmSync?.active) applyInitiatives()
    },
  })
}

export async function startNetwork() {
  if (!window.FB_CONFIG || !gameId || state.game) return
  try {
    if (!window.FB_CONFIG.databaseURL) {
      state.networkError = 'The shared game configuration has no database URL.'
      return
    }
    const client = await firebaseService.connectFirebase(window.FB_CONFIG)
    state.userId = client.uid
    state.isOwner = await firebaseService.registerOwner(client, gameId, ownerKey)
    if (ownerKey && !state.isOwner) {
      state.networkError =
        'This device couldn’t register as the DM. This DM link doesn’t match this game, or the database rules haven’t been published yet.'
    }
    state.game = gameService.createGame(client, gameId, state.isOwner)
    connectedGame().onConnection((value) => {
      state.connected = !!value
      refresh()
    })
    if (state.isOwner) {
      state.dmSync = syncService.createDMSync(state.game, {
        local: () => ({ state: state.campaign, time: state.timestamp, device: state.deviceId }),
        adopt: adoptCampaign,
        publish() {
          publishParty()
          publishLive()
        },
        subscribe: subscribeGame,
        pause(reason) {
          state.networkError = 'DM sync paused. ' + reason + ' Export your local game before reloading.'
          refresh()
          alert(state.networkError)
        },
      })
      state.dmSync.start()
    } else subscribeGame()
  } catch (error) {
    const code = String((error as { code?: string })?.code || '')
    state.networkError =
      'Couldn’t connect to the shared game. ' +
      (code.startsWith('auth/')
        ? 'Check that Anonymous sign-in is turned on in Firebase.'
        : 'Check your connection and reload.') +
      (code ? ' (' + code.slice(0, 80) + ')' : '')
  } finally {
    refresh()
  }
}
