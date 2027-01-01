import type { Id } from '../../domain/model.ts'
import { findActor } from '../selectors.ts'
import { saveCampaign } from '../persistence.ts'
import { gameId, state, storageKey } from '../state.ts'
import { showAlert as alert } from '../../views/dialog.ts'
import { publishLive } from './publish.ts'
import { refresh } from '../refresh.ts'

export function toggleHidden(id: Id) {
  const c = findActor(id)
  c.hn = c.hn ? 0 : 1
  saveCampaign()
}

export function toggleSharing() {
  if (!gameId)
    return alert(
      window.FB_CONFIG
        ? 'Create a shared game on the Party tab first.'
        : 'Sharing isn’t set up in this copy yet.',
    )
  state.sharing = !state.sharing
  try {
    localStorage.setItem(storageKey + '_share', state.sharing ? '1' : '0')
  } catch (e) {}
  publishLive()
  refresh()
}

export function switchMode() {
  state.mode = state.mode == 'dm' ? 'pl' : 'dm'
  refresh()
}
