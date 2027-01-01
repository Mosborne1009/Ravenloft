import { state } from '../state.ts'
import * as visibility from '../../domain/snapshot.ts'

export function publishLive() {
  if (state.dmSync?.active) state.game?.publishLive(visibility.liveView(state.campaign, state.sharing))
}

export function publishParty() {
  if (state.dmSync?.active) state.game?.publishParty(state.campaign.party)
}

export function scheduleSync() {
  state.dmSync?.schedule()
}
