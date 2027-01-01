import { state } from '../state.ts'
import { escapeText } from '../../views/text.ts'

export function criticalEffect(k: string) {
  const d = document.createElement('div')
  d.className = 'cpop'
  d.innerHTML =
    '<div><img src="crit-' +
    k +
    '.gif" alt="" data-fallback=remove>' +
    (state.caption ? '<div class=ccap>' + escapeText(state.caption) + '</div>' : '') +
    '</div>'
  state.caption = ''
  d.addEventListener('click', () => d.remove())
  document.body.appendChild(d)
  setTimeout(() => d.remove(), 4000)
}

export function showFall(d: { name: string }[], dead: number) {
  const w = Math.max(0, state.criticalUntil - Date.now())
  state.defeatUntil = Math.max(state.defeatUntil, Date.now() + w + 3400)
  if (w > 0) return setTimeout(() => animateFall(d, dead), w)
  animateFall(d, dead)
}

export function animateFall(d: { name: string }[], dead: number) {
  const e = document.createElement('div')
  e.className = 'sl fl'
  e.innerHTML = `<img src="${dead ? 'death-screen-v3.gif' : 'reaper-run.gif'}" alt="" style="width:min(60vw,220px);height:auto" data-fallback=large><span>${escapeText(d.map((x) => x.name).join(', '))} ${dead ? 'HAS FALLEN' : 'IS DOWN'}</span>`
  document.body.appendChild(e)
  setTimeout(() => e.remove(), 3400)
}

export function showDefeat(d: { name: string }[]) {
  if (state.criticalUntil > Date.now()) {
    state.caption = d.map((x) => x.name).join(', ') + ' SLAIN'
    return
  }
  state.defeatUntil = Math.max(state.defeatUntil, Date.now() + 3400)
  animateDefeat(d)
}

export function animateDefeat(d: { name: string }[]) {
  const e = document.createElement('div')
  e.className = 'sl'
  e.innerHTML = `<svg viewBox='0 0 64 64' width=110 height=110><circle cx=32 cy=28 r=22 fill=#e8d9b8 /><rect x=20 y=42 width=24 height=16 rx=4 fill=#e8d9b8 /><circle cx=23 cy=28 r=6 fill=#140d0f /><circle cx=41 cy=28 r=6 fill=#140d0f /><path d='M32 35l-3.5 7h7z' fill=#140d0f /><path d='M26 50v8M32 50v8M38 50v8' stroke=#140d0f stroke-width=2 /></svg><span>${escapeText(d.map((x) => x.name).join(', '))} SLAIN</span>`
  document.body.appendChild(e)
  setTimeout(() => e.remove(), 3400)
}
