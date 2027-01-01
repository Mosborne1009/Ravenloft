import { select, isPlayer, storageKey, mirrorStore, state } from './state.ts'
import * as campaign from '../schemas/campaign.ts'
import * as storage from '../services/storage.ts'
import { replaceCampaign } from './persistence.ts'
import { render } from './render.ts'
import { startNetwork } from './multiplayer/multiplayer.ts'
import { registerActions } from './actions.ts'
import { registerDrag } from './combat/drag.ts'
import { setRenderer } from './refresh.ts'
setRenderer(render)
registerActions()
registerDrag()
try {
  navigator.storage?.persist?.()
} catch (e) {}

export function recovery(raw?: string | null, mirror?: string | null) {
  const app = select('#app')
  app.innerHTML =
    '<div class=card><h2>Campaign could not be loaded</h2><p>Storage could not be read or a save uses an unsupported format. No campaign was replaced. Keep these files private. Open a fresh browser profile to import a compatible backup.</p></div>'
  for (const [label, value] of Object.entries({ local: raw, mirror })) {
    if (value == null) continue
    const link = document.createElement('a')
    link.download = 'campaign-' + label + '.json'
    link.href = URL.createObjectURL(new Blob([value], { type: 'application/json' }))
    link.textContent = 'Download ' + label + ' copy'
    app.append(link, document.createElement('br'))
  }
}
const loaded: storage.LoadResult = isPlayer
  ? { state: campaign.emptyCampaign(), timestamp: 0 }
  : await storage.restore(storageKey, mirrorStore).catch(() => ({ blocked: true as const }))
if (loaded.blocked) recovery(loaded.raw, loaded.mirror)
else {
  replaceCampaign(loaded.state)
  state.timestamp = loaded.timestamp
  render()
  startNetwork()
}
