import { sharedBattle } from '../state.ts'
import type { Character } from '../../domain/snapshot.ts'
import {
  playerAlert,
  turnInfo,
  deathView,
  savesView,
  deathPopup,
  banner,
  characterView,
} from './playerStatus.ts'

import { healthStatus } from '../selectors.ts'
import { avatar, playerStrip } from './portraits.ts'
import { escapeText } from '../../views/text.ts'
import { conditionChips } from '../../views/combat.ts'

export function battleList() {
  playerAlert()
  const t = turnInfo(),
    A = t.A,
    i = Math.max(0, t.i),
    R = A.slice(i).concat(A.slice(0, i)),
    D = sharedBattle().cs.filter((c) => c.sk),
    M = sharedBattle().im || {},
    me = t.me,
    row = (c: Character, k: number, live: number) => {
      const rs = c.pc ? (c.dd ? 'Dead' : healthStatus({ hp: c.hp, max: c.max })) : (c.st ?? ''),
        mine = me && me.id == c.id,
        tag =
          live && k == 0 && sharedBattle().turn
            ? `<span class="tg u">UP</span>`
            : live && k == 1 && sharedBattle().turn
              ? `<span class=tg>ON DECK</span>`
              : ''
      return `<div class="ir ${live && k == 0 && sharedBattle().turn ? 'cur' : ''} ${mine ? 'mine' : ''} ${live ? '' : 'dn'}">${avatar(M[c.k], c.n, c.pc ? 'pc' : 'en') || `<span class="av av0 ${c.pc ? 'pc' : 'en'}">${escapeText((c.n || '?')[0])}</span>`}<div class=nm><div><b>${escapeText(c.n)}</b>${mine ? ' <span class=mu>(you)</span>' : ''}${tag}</div><div>${conditionChips(c)}</div>${!c.pc && live && c.f != null ? `<div class=eb><i style="width:${Math.max(c.f > 0 ? 6 : 0, Math.round(c.f * 100))}%;background:${c.st == 'Healthy' ? '#3fa34d' : c.st == 'Bloodied' ? '#d4a72c' : '#c0392b'}"></i></div>` : ''}</div><span class="st ${rs.replace(' ', '')}">${live ? rs : c.pc ? rs : 'Down'}</span></div>`
    }
  return `${deathView()}${savesView(me)}${deathPopup(me)}${banner()}${me ? '<div class=sec>Your character</div>' + characterView(me) : ''}<div class=sec>Round ${sharedBattle().round} · Turn order</div>${playerStrip()}<div class=card>${R.map((c, k) => row(c, k, 1)).join('')}${D.map((c) => row(c, 0, 0)).join('')}</div>`
}
