import type { Id } from '../../domain/model.ts'
import { select, state, randomId } from '../state.ts'
import { saveCampaign } from '../persistence.ts'
import { openDialog } from '../dialogs.ts'
import { escapeText } from '../../views/text.ts'

export function addMember() {
  const n = select('#pn').value.trim(),
    m = +select('#pm').value,
    a = +select('#pa').value
  if (!n || !m) return
  state.campaign.party.push({
    id: randomId(),
    name: n,
    max: m,
    ac: a || 10,
    pp: +select('#pp').value || 0,
    dc: +select('#pd').value || 0,
    sp: +select('#ps').value || 0,
    rs: select('#pr').value.trim(),
  })
  saveCampaign()
}

export function editMember(id: Id) {
  const p = state.campaign.party.find((x) => x.id == id)
  if (!p) return
  openDialog(
    'Edit character',
    `<label>Name<input id=e1 value="${escapeText(p.name)}"></label><label>Max HP<input id=e2 type=number value="${p.max}"></label><label>AC<input id=e3 type=number value="${p.ac}"></label><label>Passive Perception<input id=e4 type=number value="${p.pp || ''}"></label><label>Spell save DC<input id=e5 type=number value="${p.dc || ''}"></label><label>Speed (ft)<input id=e6 type=number value="${p.sp || ''}"></label><label>Resistances / notes<input id=e7 value="${escapeText(p.rs || '')}"></label>`,
    () => {
      p.name = select('#e1').value.trim() || p.name
      p.max = +select('#e2').value || p.max
      p.ac = +select('#e3').value || p.ac
      p.pp = +select('#e4').value || 0
      p.dc = +select('#e5').value || 0
      p.sp = +select('#e6').value || 0
      p.rs = select('#e7').value.trim()
      saveCampaign()
    },
    'Save',
  )
}

export function removeMember(id: Id) {
  openDialog(
    'Remove this character?',
    '',
    () => {
      state.campaign.party = state.campaign.party.filter((p) => p.id != id)
      saveCampaign()
    },
    'Remove',
  )
}

export function setHP(id: Id) {
  const p = state.campaign.party.find((x) => x.id == id)!,
    v = Math.max(0, Math.min(p.max, Math.floor(+select('#ph' + id).value || 0)))
  p.hp = v
  if (v > 0) p.dead = 0
  if (state.campaign.cur)
    state.campaign.cur.cs.forEach((x) => {
      if (x.pid == id) {
        x.hp = v
        if (v > 0) {
          x.dead = 0
          x.ok = 0
          x.fl = 0
          x.stab = 0
        }
      }
    })
  saveCampaign()
}

export function restAll() {
  openDialog(
    'Long rest?',
    'Everyone in the party returns to full HP and death saves reset.',
    () => {
      state.campaign.party.forEach((p) => {
        p.hp = p.max
        p.dead = 0
      })
      if (state.campaign.cur)
        state.campaign.cur.cs.forEach((x) => {
          if (x.type == 'pc') {
            x.hp = x.max
            x.dead = 0
            x.ok = 0
            x.fl = 0
            x.stab = 0
            x.temp = 0
          }
        })
      saveCampaign()
    },
    'Rest',
  )
}
