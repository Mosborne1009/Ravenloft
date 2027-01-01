import { escapeText } from '../../views/text.ts'
export const victoryStart: Record<string, number> = {}

export function victoryView(
  v: ReturnType<typeof import('../../domain/statistics.ts').victory>,
  btn: string,
  key: string,
) {
  const t0 = victoryStart[key] || (victoryStart[key] = Date.now()),
    el = Date.now() - t0,
    d = (ms: number) => `animation-delay:${2200 + ms - el}ms`
  return `<div class=ov style='align-items:flex-start;animation:fd .9s ease both;${d(0)}'><div class=card style='text-align:center;max-width:460px;background:radial-gradient(circle at 50% 0,#4a3a12,#140d0f 65%);border-color:#c9a24a'><div style='font-size:56px;animation:dr 1.4s both;${d(100)}'>⚔️</div><h1 style='font-size:34px;color:#e0b43c;text-shadow:0 0 18px #c43a44;animation:vp 1.6s both;${d(500)}'>${v.en ? 'VICTORY' : 'ROUTED'}</h1><div class=mu>${v.rounds} round${v.rounds == 1 ? '' : 's'} · ${v.en} foe${v.en == 1 ? '' : 's'} defeated${v.fl ? ' · ' + v.fl + ' fled' : ''}</div>${v.rows.map((r) => `<div class=r style='border-top:1px solid var(--ln);padding:6px 0'><b>${escapeText(r.n)}</b><span class=mu>${r.d} dmg · ${r.h} healed · ${r.k} kills${r.hi ? ' · best hit ' + r.hi : ''}${r.c ? ' · ' + r.c + ' crits' : ''}</span></div>`).join('') || '<div class=mu>No attacks were logged.</div>'}${btn}</div></div>`
}
