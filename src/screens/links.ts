import { gameId, state, ownerKey } from '../state.ts'
import { escapeText } from '../../views/text.ts'

export function gameLinks() {
  if (!window.FB_CONFIG)
    return `<div class=card><h3>Sharing</h3><div class=mu>Sharing is disabled in this local build.</div></div>`
  if (!gameId)
    return `<div class=card><h3>Sharing</h3><div class=mu>Create a shared game to get a link for your players and to keep your own devices in sync.</div><button class=p data-click=mkGame>Create shared game</button></div>`
  const base = location.origin + location.pathname
  return `<div class=card><h3>Sharing</h3><div class=mu>${state.networkError ? escapeText(state.networkError) : state.game ? (state.connected ? 'Connected ✔' : 'Offline. Changes will sync when you’re back online.') : 'Connecting…'}</div><label>Player link (send this to your party)</label><div class=r><input id=lk1 readonly value="${escapeText(base + '?g=' + gameId + '&p=1')}" style="flex:1"><button data-click=cp data-arg="lk1">Copy</button></div><label>Your DM link (keep it private; open it on your other devices)</label><div class=r><input id=lk2 readonly value="${escapeText(base + '?g=' + gameId + '#dm=' + ownerKey)}" style="flex:1"><button data-click=cp data-arg="lk2">Copy</button></div></div>`
}
