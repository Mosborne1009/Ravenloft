import { parseCampaign } from '../schemas/campaign.mjs'

// Resolve the first DM snapshot before subscribing to party and sheet changes.
// Validation also applies to older records so a newer local save cannot
// overwrite a shared format this client doesn't understand.
export function createDMSync(game, hooks, clock = globalThis) {
  let ready = false
  let paused = false
  let timer
  function pause(reason) {
    if (paused) return
    paused = true
    clock.clearTimeout(timer)
    hooks.pause(reason)
  }

  function schedule() {
    if (!ready || paused) return
    clock.clearTimeout(timer)
    timer = clock.setTimeout(() => {
      const { state, time, device } = hooks.local()
      game
        .writeDM({ j: JSON.stringify(state), t: time, d: device })
        .catch(() => pause('The shared save could not be written.'))
    }, 600)
  }

  function receive(record) {
    if (paused) return
    let incoming
    if (record != null) {
      try {
        if (!Number.isFinite(record.t) || record.t < 0) throw new Error()
        incoming = parseCampaign(record.j)
      } catch {
        return pause('The shared save is invalid or from an unsupported version.')
      }
    }
    const first = !ready
    const { time, device } = hooks.local()
    const newer = incoming && record.t > time && (first || record.d !== device)
    if (!first && !newer) return
    ready = true
    if (newer) {
      clock.clearTimeout(timer)
      hooks.adopt(incoming, record.t)
    } else {
      schedule()
    }
    hooks.publish()
    if (first) hooks.subscribe()
  }

  return {
    get active() {
      return ready && !paused
    },
    schedule,
    start: () => game.onDM(receive, () => pause('The shared save could not be read.')),
  }
}
