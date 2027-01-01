import { connectedGame } from '../state.ts'
import type { Id } from '../../domain/model.ts'
import { state } from '../state.ts'
import { saveCampaign } from '../persistence.ts'
import { refresh } from '../refresh.ts'
import { showAlert as alert } from '../../views/dialog.ts'
import { readSheet, sheetFields } from '../../views/sheet.ts'
import { openDialog } from '../dialogs.ts'
export const claimedId = () => state.game?.claimedByMe(state.claims) || null

export function syncSheets() {
  let ch = false
  for (const pid in state.sheets) {
    const s = state.sheets[pid],
      p = state.campaign.party.find((x) => x.id == pid)
    if (!p || !s) continue
    ;(['max', 'ac', 'pp', 'dc', 'sp'] as const).forEach((k) => {
      if (s[k] != null && s[k] !== '' && p[k] !== s[k]) {
        p[k] = Number(s[k])
        ch = true
      }
    })
    if (s.rs != null && p.rs !== s.rs) {
      p.rs = String(s.rs)
      ch = true
    }
  }
  if (ch) saveCampaign()
}
export let sheetStop: (() => void) | null = null,
  sheetReady = false,
  sheetError = false

export function watchMySheet() {
  sheetStop?.()
  sheetStop = null
  sheetReady = false
  clearTimeout(state.sheetTimer)
  if (document.activeElement?.id?.startsWith('sh_')) (document.activeElement as HTMLElement).blur()
  state.sheets = {}
  state.sheetMessage = ''
  sheetReady = false
  sheetError = false
  const pid = claimedId()
  if (!pid) return
  const denied = () => {
    if (pid !== claimedId()) return
    sheetReady = false
    ;(document.activeElement as HTMLElement)?.blur()
    clearTimeout(state.sheetTimer)
    state.sheets = {}
    sheetReady = false
    sheetError = true
    refresh()
  }
  sheetStop = connectedGame().watchSheet(
    pid,
    (value) => {
      if (pid !== claimedId()) return
      state.sheets[pid] = value
      sheetReady = true
      sheetError = false
      refresh()
    },
    denied,
  )
}

export async function approveSheet(pid: Id) {
  const uid = state.claims[pid]
  if (
    !uid ||
    !state.isOwner ||
    !confirm(
      'Give the current claimant access to all existing notes and inventory? Verify their identity first.',
    )
  )
    return
  try {
    await connectedGame().approve(pid, uid)
    alert('Approved. Ask the player to tap Check access.')
  } catch {
    alert('Unable to approve sheet access.')
  }
}

export async function claim(pid: Id) {
  if (!pid || !state.game) return
  if (state.claims[pid] && state.claims[pid] != state.userId)
    return alert('That character is already claimed. Ask the DM to release it.')
  const old = claimedId()
  try {
    await connectedGame().claim(pid, old)
  } catch (e) {
    alert('Could not claim that character. It may already be taken.')
  }
}

export async function unclaim() {
  const pid = claimedId()
  if (!pid) return
  try {
    await connectedGame().unclaim(pid)
  } catch {
    alert('Could not release this character. Check your connection and reload before retrying.')
  }
}

export function playerMessage(v: string) {
  claim(v)
}

export async function submitInitiative() {
  const el = document.querySelector<HTMLInputElement>('#pi')!,
    v = +el.value,
    mp = claimedId()
  if (el.value === '' || isNaN(v)) return alert('Enter your initiative number.')
  if (!mp) return alert('Pick your character first.')
  try {
    await connectedGame().submitInitiative(mp, v)
  } catch (e) {
    alert('Could not send. Check your connection and try again.')
  }
}

export function saveSheet() {
  if (!state.isOwner && !sheetReady) return
  const pid = claimedId()
  if (!pid || !state.game) return
  const o = readSheet('player', pid, state.sheets[pid])
  state.sheets[pid] = o
  clearTimeout(state.sheetTimer)
  state.sheetTimer = setTimeout(() => {
    connectedGame()
      .saveSheet(pid, o)
      .then(
        () => {
          state.sheetMessage = 'Saved ✔'
        },
        () => {
          state.sheetMessage = 'Could not save'
        },
      )
  }, 300)
}

export function selectPlayerTab(t: string) {
  state.playerTab = t
  refresh()
}

export function releaseCharacter(pid: Id) {
  openDialog(
    'Release this character?',
    '',
    () => {
      connectedGame()
        .release(pid)
        .catch(() => alert('Could not release.'))
    },
    'Release',
  )
}

export function editSheet(pid: Id) {
  const sheet = state.sheets[pid] || {}
  const name = state.campaign.party.find((x) => x.id == pid)?.name || 'Character'
  openDialog(
    name + ' – sheet',
    sheetFields('dm', sheet),
    async () => {
      try {
        await connectedGame().saveSheet(pid, readSheet('dm', pid, sheet))
      } catch {
        alert('Could not save.')
      }
    },
    'Save',
  )
}

export function continuePlayer() {
  state.playerDone = true
  refresh()
}
