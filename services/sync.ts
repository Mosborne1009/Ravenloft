import { parseCampaign } from '../schemas/campaign.ts'

// Resolve the first DM snapshot before subscribing to party and sheet changes.
// Validation also applies to older records so a newer local save cannot
// overwrite a shared format this client doesn't understand.
import type { Campaign } from '../domain/model.ts'
import type { createGame, SaveRecord } from './game.ts'
interface Hooks {
  local(): { state: Campaign; time: number; device: string }
  pause(reason: string): void
  adopt(state: Campaign, time: number): void
  publish(): void
  subscribe(): void
}
export function createDMSync(
  game: Pick<ReturnType<typeof createGame>, 'writeDM' | 'onDM'>,
  hooks: Hooks,
  clock = globalThis,
) {
  let ready = false
  let paused = false
  let timer: ReturnType<typeof setTimeout> | undefined
  function pause(reason: string) {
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

  function receive(record: SaveRecord | null) {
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
    const newer = record && incoming && record.t > time && (first || record.d !== device)
    if (!first && !newer) return
    ready = true
    if (newer && incoming && record) {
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
