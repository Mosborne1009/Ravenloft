import type { Id } from '../../domain/model.ts'
import { openDialog } from '../dialogs.ts'
import { state, select } from '../state.ts'
import { saveCampaign, replaceCampaign } from '../persistence.ts'
import { refresh } from '../refresh.ts'
import * as campaign from '../../schemas/campaign.ts'
import { showAlert as alert } from '../../views/dialog.ts'

export function deleteBattle(id: Id) {
  openDialog(
    'Delete this battle?',
    '',
    () => {
      state.campaign.battles = state.campaign.battles.filter((b) => b.id != id)
      saveCampaign()
    },
    'Delete',
  )
}

export function toggleLog(id: Id) {
  state.expandedLogs[id] = !state.expandedLogs[id]
  refresh()
}

export function exportCampaign() {
  select('#bk').value = JSON.stringify(state.campaign)
  select('#bk').select()
}

export function importCampaign() {
  let next
  try {
    next = campaign.parseCampaign(select('#bk').value)
  } catch {
    return alert('This backup is invalid or from an unsupported version. No changes were made.')
  }
  openDialog(
    'Replace all current data with this backup?',
    '',
    () => {
      replaceCampaign(next)
      saveCampaign()
    },
    'Import',
  )
}
