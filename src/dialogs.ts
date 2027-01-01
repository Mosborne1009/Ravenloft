import { state } from './state.ts'
import { refresh } from './refresh.ts'

export function openDialog(t: string, b: string, f?: (() => void) | null, ok?: string) {
  state.dialog = { t, b, f: f ?? undefined, ok: ok || 'OK' }
  refresh()
}

export function confirmDialog() {
  const f = state.dialog && state.dialog.f
  state.dialog = null
  if (f) f()
  refresh()
}

export function cancelDialog() {
  state.dialog = null
  refresh()
}
