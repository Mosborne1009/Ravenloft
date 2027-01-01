import * as storage from '../services/storage.ts'
import type { Campaign, Id, Loot } from '../domain/model.ts'
import type { snapshot, Live } from '../domain/snapshot.ts'
import type { createGame } from '../services/game.ts'
import type { createDMSync } from '../services/sync.ts'
import { emptyCampaign } from '../schemas/campaign.ts'
import type { dialog } from '../views/dialog.ts'

export const storageKey = import.meta.env.MODE === 'preview' ? 'test-rcl' : 'rcl'
export const mirrorStore = storage.openMirror(storageKey)
export const select = (selector: string) => document.querySelector<HTMLInputElement>(selector)!
export const randomId = () => Math.random().toString(36).slice(2, 8)
const query = new URLSearchParams(location.search),
  hashKey = (location.hash.match(/dm=([\w-]+)/) || [])[1]
let savedSession: { g: string; k: string } | null = null
try {
  savedSession = JSON.parse(localStorage.getItem(storageKey + '_game') || 'null')
} catch (e) {}
export let gameId = query.get('g') || (savedSession && savedSession.g) || null
if (gameId && !/^[\w-]{4,40}$/.test(gameId)) gameId = null
export let ownerKey = gameId
  ? query.get('p')
    ? null
    : hashKey || (savedSession && savedSession.g == gameId ? savedSession.k : null) || null
  : null
if (gameId && ownerKey) {
  savedSession = { g: gameId, k: ownerKey }
  try {
    localStorage.setItem(storageKey + '_game', JSON.stringify(savedSession))
  } catch (e) {}
}
export const isPlayer = !!gameId && !ownerKey

export function createSession(id: string, key: string) {
  gameId = id
  ownerKey = key
  return { g: id, k: key }
}
declare global {
  interface Window {
    FB_CONFIG?: Record<string, string>
  }
}
interface AppState {
  campaign: Campaign
  editingTemplate: string | null
  editingEncounter: string | null
  activeTab: import('../views/navigation.ts').Tab
  mode: 'dm' | 'pl'
  sharing: boolean
  live: Live | null
  previousLive: Live | null
  actionTarget: Id | null
  infoTarget: Id | null
  dialog: Parameters<typeof dialog>[0] | null
  expandedLogs: Record<string, boolean>
  initiativeKey: string
  undoStack: string[]
  previousBattle: string
  reviewedVictories: Record<string, boolean>
  playerDone: boolean
  initiativeInput: string
  game: ReturnType<typeof createGame> | null
  userId: string | null
  isOwner: boolean
  claims: Record<string, string>
  sheets: Record<string, import('../views/sheet.ts').Sheet>
  roster: { id: Id; n: string }[]
  playerTab: string
  sheetOpen: boolean
  sheetMessage: string
  sheetTimer: number | undefined
  networkError: string
  connected: boolean
  initiatives: Record<string, { v: number; t: number }>
  appliedInitiatives: Record<string, number>
  dmSync: ReturnType<typeof createDMSync> | null
  timestamp: number
  deviceId: string
  spellDice: string
  autoEffect: boolean
  grazing: number
  effectReady: boolean
  graphicReady: boolean
  criticalUntil: number
  defeatUntil: number
  caption: string
  effectId: Id | null
  graphicId: Id | null
  lootDraft: Loot[]
  lootKey: string
}
export const state: AppState = {
  campaign: emptyCampaign(),
  editingTemplate: null,
  editingEncounter: null,
  activeTab: 'combat',
  mode: isPlayer ? 'pl' : 'dm',
  sharing: false,
  live: null,
  previousLive: null,
  actionTarget: null,
  infoTarget: null,
  dialog: null,
  expandedLogs: {},
  initiativeKey: '',
  undoStack: [],
  previousBattle: 'null',
  reviewedVictories: {},
  playerDone: false,
  initiativeInput: '',
  game: null,
  userId: null,
  isOwner: false,
  claims: {},
  sheets: {},
  roster: [],
  playerTab: 'b',
  sheetOpen: false,
  sheetMessage: '',
  sheetTimer: undefined,
  networkError: '',
  connected: false,
  initiatives: {},
  appliedInitiatives: {},
  dmSync: null,
  timestamp: 0,
  deviceId: '',
  spellDice: '',
  autoEffect: false,
  grazing: 0,
  effectReady: false,
  graphicReady: false,
  criticalUntil: 0,
  defeatUntil: 0,
  caption: '',
  effectId: null,
  graphicId: null,
  lootDraft: [],
  lootKey: '\0',
}
try {
  state.sharing = localStorage.getItem(storageKey + '_share') == '1'
} catch {}
try {
  state.deviceId = localStorage.getItem(storageKey + '_dev') || ''
  if (!state.deviceId) {
    state.deviceId = randomId() + randomId()
    localStorage.setItem(storageKey + '_dev', state.deviceId)
  }
} catch (e) {}

export function activeBattle() {
  const battle = state.campaign.cur
  if (!battle) throw new Error('No active encounter')
  return battle
}

export function sharedBattle() {
  const live = state.live
  if (!live?.cs) throw new Error('No shared encounter')
  return live as Live & ReturnType<typeof snapshot>
}

export function connectedGame() {
  if (!state.game) throw new Error('No shared game')
  return state.game
}
