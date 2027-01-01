import { state } from '../state.ts'
import { orderedActors, skipTurn } from '../selectors.ts'
import { saveCampaign } from '../persistence.ts'

export function reorder(xid: string, tid: string, after: boolean) {
  const c = state.campaign.cur
  if (!c) return
  const L0 = orderedActors().filter((x) => !skipTurn(x)),
    n = L0.length
  if (n < 2 || xid == tid) return
  let i0 = L0.findIndex((x) => x.id == c.turn)
  if (i0 < 0) i0 = 0
  const R = L0.slice(i0).concat(L0.slice(0, i0)),
    x = R.find((q) => q.id == xid),
    V = R.filter((q) => q.id != xid),
    ti = V.findIndex((q) => q.id == tid)
  if (!x || ti < 0 || x.id == c.turn) return
  if (ti == 0 && !after && V[0].id == c.turn) {
    V.push(x)
  } else V.splice(ti + (after ? 1 : 0), 0, x)
  const L = V.slice(n - i0).concat(V.slice(0, n - i0)),
    xi = L.indexOf(x)
  x.init = xi > 0 ? L[xi - 1].init : L[1].init
  x.ir = null
  const g = L.filter((q) => q.init == x.init)
  g.forEach((q, k) => (q.ox = g.length - k))
  saveCampaign()
}

export function registerDrag() {
  let D: { id: string; t: string | null; a: boolean; y: number } | null = null,
    tm: number | undefined
  const clr = () =>
    document.querySelectorAll('.dgg,.dtg,.dta').forEach((e) => e.classList.remove('dgg', 'dtg', 'dta'))
  document.addEventListener('pointerdown', (e) => {
    const h = e.target instanceof Element && e.target.closest<HTMLElement>('.dh')
    if (!h) return
    e.preventDefault()
    D = { id: h.dataset.h!, t: null, a: false, y: e.clientY }
    const cd = h.closest('[data-cid]')
    cd?.classList.add('dgg')
    try {
      h.setPointerCapture(e.pointerId)
    } catch (_) {}
    tm = setInterval(() => {
      if (!D) return
      if (D.y < 70) scrollBy(0, -12)
      else if (D.y > innerHeight - 70) scrollBy(0, 12)
    }, 16)
  })
  document.addEventListener('pointermove', (e) => {
    if (!D) return
    D.y = e.clientY
    const el = document.elementFromPoint(e.clientX, e.clientY),
      cd = el && el.closest && el.closest<HTMLElement>('[data-cid]')
    document.querySelectorAll('.dtg,.dta').forEach((q) => q.classList.remove('dtg', 'dta'))
    D.t = null
    if (cd && cd.dataset.cid != D.id && !cd.classList.contains('dn')) {
      const r = cd.getBoundingClientRect()
      D.a = e.clientY > r.top + r.height / 2
      D.t = cd.dataset.cid!
      cd.classList.add('dtg')
      if (D.a) cd.classList.add('dta')
    }
  })
  const end = (ok: boolean) => {
    if (!D) return
    clearInterval(tm)
    const d = D
    D = null
    clr()
    if (ok && d.t) reorder(d.id, d.t, d.a)
  }
  document.addEventListener(
    'touchmove',
    (e) => {
      if (D) e.preventDefault()
    },
    { passive: false },
  )
  document.addEventListener('pointerup', () => end(true))
  document.addEventListener('pointercancel', () => end(false))
}
