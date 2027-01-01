import type { Id } from '../../domain/model.ts'
import { state, select } from '../state.ts'
import { refresh } from '../refresh.ts'
import { findActor } from '../selectors.ts'
import { saveCampaign } from '../persistence.ts'

export function showInfo(id: Id) {
  state.infoTarget = id
  refresh()
}

export function saveNotes() {
  const c = findActor(state.infoTarget)
  c.note = select('#nt').value.trim()
  if (select('#inn')) {
    const n = select('#inn').value.trim(),
      h = +select('#inh').value,
      a = +select('#ina').value
    if (n) c.name = n
    if (h > 0) {
      const f = c.hp >= c.max
      c.max = h
      c.hp = f ? h : Math.min(c.hp, h)
    }
    if (a > 0) c.ac = a
  }
  state.infoTarget = null
  saveCampaign()
}

export function useResistance(id: Id) {
  const c = findActor(id)
  if (c.lr && c.lr > 0) {
    c.lr--
    saveCampaign()
  }
}

export function useLegendaryAction(id: Id) {
  const c = findActor(id)
  if (c.la && c.la > 0) {
    c.la--
    saveCampaign()
  }
}
