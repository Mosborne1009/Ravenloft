import { select, state } from '../state.ts'
import { TPL } from '../../data/monsters.ts'
import { saveCampaign } from '../persistence.ts'
import { refresh } from '../refresh.ts'
import { openDialog } from '../dialogs.ts'
import { escapeText } from '../../views/text.ts'
import * as campaign from '../../schemas/campaign.ts'
import { showAlert as alert } from '../../views/dialog.ts'

export function saveTemplate() {
  const n = select('#tn').value.trim(),
    h = +select('#th').value,
    a = +select('#ta').value,
    b = +select('#ti').value || 0,
    nt = select('#tnote').value.trim()
  if (!n || !h) return
  state.campaign.tpl = state.campaign.tpl || {}
  if (state.editingTemplate && state.editingTemplate != n && !TPL[state.editingTemplate]) {
    delete state.campaign.tpl[state.editingTemplate]
    if (state.campaign.img && state.campaign.img[state.editingTemplate]) {
      state.campaign.img[n] = state.campaign.img[state.editingTemplate]
      delete state.campaign.img[state.editingTemplate]
    }
  }
  state.campaign.tpl[n] = [h, a || 10, b, nt]
  state.editingTemplate = null
  saveCampaign()
}

export function editTemplate(k: string) {
  state.editingTemplate = k
  refresh()
  const f = document.getElementById('tform')
  f?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function deleteTemplate(k: string) {
  openDialog(
    TPL[k] ? 'Reset to default?' : 'Delete enemy?',
    '<div class=mu>' +
      escapeText(k) +
      (TPL[k]
        ? ' goes back to its built-in numbers.'
        : ' is removed from your library. Saved encounters that use it will skip it.') +
      '</div>',
    () => {
      delete state.campaign.tpl[k]
      state.editingTemplate = null
      saveCampaign()
    },
    'Confirm',
  )
}

export function importLibrary(txt: string) {
  let result
  try {
    result = campaign.mergeLibrary(state.campaign, txt)
  } catch {
    return alert('That is not a valid library file.')
  }
  state.campaign = result.next
  saveCampaign()
  alert('Imported ' + result.count + ' entries.')
}

export function importFile(el: HTMLInputElement) {
  const f = el.files?.[0]
  if (!f) return
  const r = new FileReader()
  r.onload = () => typeof r.result === 'string' && importLibrary(r.result)
  r.readAsText(f)
  el.value = ''
}

export function saveEncounter() {
  const n = select('#en').value.trim(),
    l: [string, number][] = []
  document.querySelectorAll<HTMLInputElement>('.ec').forEach((x) => {
    if (+x.value > 0) l.push([x.dataset.t!, +x.value])
  })
  if (!n || !l.length) return alert('Name it and pick at least one enemy.')
  const lt = state.lootDraft.map((x) => ({ n: x.n, d: x.d || '', e: x.e || '' }))
  state.campaign.enc = state.campaign.enc || {}
  state.campaign.loot = state.campaign.loot || {}
  if (state.editingEncounter && state.editingEncounter != n) {
    delete state.campaign.enc[state.editingEncounter]
    delete state.campaign.loot[state.editingEncounter]
  }
  state.campaign.enc[n] = l
  if (lt.length) state.campaign.loot[n] = lt
  else delete state.campaign.loot[n]
  state.editingEncounter = null
  state.lootKey = '\0'
  saveCampaign()
}

export function editEncounter(k: string) {
  state.editingEncounter = k
  window.scrollTo(0, 0)
  refresh()
}

export function cancelEncounter() {
  state.editingEncounter = null
  state.lootKey = '\0'
  refresh()
}

export function deleteEncounter(k: string) {
  openDialog(
    'Delete this encounter?',
    '',
    () => {
      delete state.campaign.enc[k]
      if (state.campaign.loot) delete state.campaign.loot[k]
      saveCampaign()
    },
    'Delete',
  )
}
