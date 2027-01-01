import { activeBattle } from '../state.ts'
import type { Id, Actor, Member, Loot } from '../../domain/model.ts'
import { state, randomId, select } from '../state.ts'
import { encounters, templates, monsterFeatures } from '../selectors.ts'
import { saveCampaign } from '../persistence.ts'
import { openDialog } from '../dialogs.ts'
import { refresh } from '../refresh.ts'

export function startEncounter(enc: string) {
  state.campaign.cur = { id: randomId(), date: Date.now(), round: 1, turn: null, cs: [], log: [] }
  state.campaign.chest = null
  ;(encounters()[enc] || []).forEach(([t, n]) => {
    for (let i = 0; i < n; i++) addEnemy(t, true)
  })
  const spare: Loot[] = []
  activeBattle().spare = spare
  ;((state.campaign.loot || {})[enc] || []).forEach((x) => {
    const t = activeBattle().cs.find((c) => c.name == x.e),
      it = { n: x.n, d: x.d || '' }
    if (t) (t.loot = t.loot || []).push(it)
    else spare.push(it)
  })
  saveCampaign()
}

export function confirmEncounter(enc: string) {
  if (state.campaign.cur)
    openDialog('Discard the current battle without saving?', '', () => startEncounter(enc), 'Discard')
  else startEncounter(enc)
}

export function addEnemy(t: string, batch = false) {
  if (!templates()[t]) return
  const [h, a] = templates()[t],
    cs = activeBattle().cs,
    n = cs.filter((c) => c.base == t).length,
    pf = monsterFeatures(t)
  if (n == 1) cs.find((c) => c.base == t)!.name = t + ' 1'
  const c: Actor = {
    id: randomId(),
    base: t,
    name: n ? t + ' ' + (n + 1) : t,
    type: 'en',
    max: h,
    hp: h,
    temp: 0,
    ac: a,
    init: 0,
    dx: 0,
    conds: [],
  }
  if (pf.lr) c.lr = pf.lr
  if (pf.la) c.lm = c.la = pf.la
  cs.push(c)
  if (!batch) saveCampaign()
}
function insertPlayer(member: Member, pid: Id, hp: number) {
  activeBattle().cs.push({
    id: randomId(),
    pid,
    name: member.name,
    type: 'pc',
    max: member.max,
    hp: Math.max(0, Math.min(hp || 0, member.max)),
    temp: 0,
    ac: member.ac,
    init: 0,
    conds: [],
  })
}

export function addAll() {
  const ids = activeBattle()
    .cs.filter((actor) => actor.type === 'pc')
    .map((actor) => actor.pid)
  for (const member of state.campaign.party) {
    if (ids.includes(member.id)) continue
    const input = select('#h' + member.id)
    insertPlayer(member, member.id, Number(input?.value ?? member.hp ?? member.max))
  }
  saveCampaign()
}

export function addPlayer(pid: Id) {
  const member = state.campaign.party.find((member) => member.id == pid)
  if (!member) return
  insertPlayer(member, pid, Number(select('#h' + pid).value))
  saveCampaign()
}
function archiveBattle(returnHome: boolean) {
  const battle = state.campaign.cur
  if (!battle) return
  state.campaign.battles.push({
    id: battle.id,
    date: battle.date,
    rounds: battle.round,
    names: battle.cs.map((actor) => actor.name),
    log: battle.log,
  })
  state.campaign.cur = null
  if (returnHome) state.activeTab = 'combat'
  saveCampaign()
}

export function endBattle() {
  openDialog('End and save this battle?', '', () => archiveBattle(false), 'End & Save')
}

export function goHome() {
  archiveBattle(true)
}

export function reviewVictory() {
  state.reviewedVictories[activeBattle().id] = true
  refresh()
}
