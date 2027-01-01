import { activeBattle } from '../state.ts'
import { orderedActors, skipTurn } from '../selectors.ts'
import { actorCard } from './cards.ts'

export function lineup() {
  const s = orderedActors()
  let i = s.findIndex((c) => c.id == activeBattle().turn)
  if (i < 0) i = 0
  const r = s.slice(i).concat(s.slice(0, i)),
    a = r.filter((c) => !skipTurn(c)),
    d = r.filter(skipTurn)
  return (
    a.map(actorCard).join('') +
    (d.length ? `<h3 style="margin-top:18px">☠ Down, out &amp; fled</h3>` + d.map(actorCard).join('') : '')
  )
}

export function graphicsControls() {
  return `<div class=card><h3>Natural 20 / Natural 1</h3><div class=mu>For rolls outside a fight: skill checks, saves, anything. Plays on your screen and on every player’s phone.</div><input id=gfc placeholder="Who rolled? (optional)" style="margin:8px 0"><div class=r><button class=p data-click=gfx data-arg="hit">🎉 Natural 20</button><button data-click=gfx data-arg="fail">💀 Natural 1</button></div></div>`
}
