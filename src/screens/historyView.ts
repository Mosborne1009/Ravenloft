import { state } from '../state.ts'
import { aggregateStats } from '../selectors.ts'
import { escapeText } from '../../views/text.ts'

export function historyView() {
  if (!state.campaign.battles.length) return `<div class="card mu">No saved battles yet.</div>`
  return [...state.campaign.battles]
    .reverse()
    .map((b) => {
      const a = aggregateStats([b.log])
      return `<div class=card><div class=r><b>${new Date(b.date).toLocaleDateString()}</b><span class=mu>${b.rounds} rounds · ${b.log.length} events</span></div>${Object.entries(
        a,
      )
        .map(
          ([n, s]) =>
            `<div class=mu>${escapeText(n)}: ${s.dmg} dmg · ${s.heal} healed · ${s.k} kills · ${s.tk} taken · ${s.dn} downed · ${s.ms} missed</div>`,
        )
        .join(
          '',
        )}<div class=r><button data-click=tlog data-arg="${escapeText(b.id)}">${state.expandedLogs[b.id] ? 'Hide' : 'Full'} log</button><button data-click=delB data-arg="${escapeText(b.id)}">Delete</button></div>${state.expandedLogs[b.id] ? b.log.map((e) => `<pre>R${e.r} ${escapeText(e.src)} → ${escapeText(e.tgt)}: ${e.ty == 'Miss' ? 'missed' : e.ty == 'Death save' ? 'death save: ' + escapeText(e.res || '') : e.amt + ' ' + e.ty}${e.crit ? ' (crit)' : ''}${e.ff ? ' (friendly fire)' : ''}${e.act ? ' · ' + escapeText(e.act) : ''}${e.kill ? ' ☠' : ''}</pre>`).join('') : ''}</div>`
    })
    .join('')
}

export function lifetimeView() {
  const a = aggregateStats(state.campaign.battles.map((b) => b.log)),
    k = Object.keys(a)
  if (!k.length) return `<div class="card mu">Save a battle to see lifetime stats.</div>`
  return k
    .sort((x, y) => a[y].dmg - a[x].dmg)
    .map((n) => {
      const s = a[n]
      return `<div class=card><b>${escapeText(n)}</b><div class=g><span>Damage: ${s.dmg}</span><span>Healing: ${s.heal}</span><span>Kills: ${s.k}</span><span>Spells cast: ${s.sp}</span><span>Highest hit: ${s.hi}</span><span>Crits: ${s.cr}</span><span>Damage taken: ${s.tk}</span><span>Times downed: ${s.dn}</span><span>Misses: ${s.ms}</span>${s.ff ? `<span>Friendly fire: ${s.ff}</span>` : ''}${s.h + s.ms ? `<span>Hit rate: ${Math.round((100 * s.h) / (s.h + s.ms))}%</span>` : ''}</div><div class=mu>${
        Object.entries(s.by)
          .map(([t, v]) => t + ' ' + v)
          .join(' · ') || 'No damage dealt'
      }</div></div>`
    })
    .join('')
}
