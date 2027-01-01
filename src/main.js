import { escapeText as E } from '../views/text.ts'
import { sheetFields, readSheet } from '../views/sheet.ts'
import { dialog, showAlert as alert } from '../views/dialog.ts'
import {
  healthColor as col,
  healthBar as bar,
  conditionChips as chips,
  deathControls,
} from '../views/combat.ts'
import { TPL, ENC, PF, IB } from '../data/monsters.mjs'
import { TYPES, AC, ACT, HNT, nk } from '../data/actions.mjs'
import { FX, CQ } from '../data/conditions.mjs'
import { SPL, SPF } from '../data/spells.mjs'
import { ITEMS, LL } from '../data/items.mjs'
import * as health from '../domain/health.ts'
import * as turns from '../domain/turns.ts'
import * as statistics from '../domain/statistics.ts'
import * as visibility from '../domain/snapshot.ts'
import * as campaign from '../schemas/campaign.mjs'
import * as storage from '../services/storage.mjs'
import * as firebaseService from '../services/firebase.mjs'
import * as gameService from '../services/game.mjs'
import * as syncService from '../services/sync.mjs'
import { bindActions } from '../views/events.ts'
import { header, navigation } from '../views/navigation.ts'

const storageKey = import.meta.env.MODE === 'preview' ? 'test-rcl' : 'rcl'
const IDB = storage.openMirror(storageKey)

const $ = (s) => document.querySelector(s),
  U = () => Math.random().toString(36).slice(2, 8)
let SPD = '',
  AFE = false
function parseAmt(t) {
  t = String(t || '')
    .trim()
    .toLowerCase()
    .replace(/\s/g, '')
  if (!t) return 0
  if (/^\d+$/.test(t)) return +t
  let tot = 0,
    ok = false
  ;(t.match(/[+-]?[^+-]+/g) || []).forEach((p) => {
    const sg = p[0] == '-' ? -1 : 1,
      q = p.replace(/^[+-]/, ''),
      m = q.match(/^(\d*)d(\d+)$/)
    if (m) {
      const n = +(m[1] || 1),
        f = +m[2]
      for (let i = 0; i < n; i++) tot += sg * (1 + Math.floor(Math.random() * f))
      ok = true
    } else if (/^\d+$/.test(q)) {
      tot += sg * +q
      ok = true
    }
  })
  return ok ? Math.max(0, tot) : 0
}
function rollA() {
  const e = $('#ma'),
    v = e.value.trim(),
    src = v && !/^\d+$/.test(v) ? v : SPD
  if (!src) return
  const r = parseAmt(src)
  e.value = r
  const h = $('#sph')
  if (h) h.dataset.r = ' · rolled ' + src + ' = ' + r
  fillH()
}
function fillH() {
  const h = $('#sph')
  if (!h) return
  const k = nk($('#mx').value),
    sp = SPL[k]
  h.textContent = sp
    ? 'Level ' +
      (sp.lv || 'cantrip') +
      (sp.d ? ' · ' + sp.d + ' ' + sp.t : '') +
      (sp.sv ? ' · ' + sp.sv : '') +
      (sp.k ? ' · concentration' : '') +
      (sp.note ? ' · ' + sp.note : '') +
      (h.dataset.r || '')
    : HNT[k] || ''
}
const PFO = (t) => {
  const x = (S.tpl || {})[t],
    b = PF[t] || {}
  return x && x[3] ? { ...b, t: x[3] } : b
}
/* ================= state ================= */
let S

/* which shared game is this, and is this device the DM? */
const QS = new URLSearchParams(location.search),
  HK = (location.hash.match(/dm=([\w-]+)/) || [])[1]
let GAME = null
try {
  GAME = JSON.parse(localStorage.getItem(storageKey + '_game'))
} catch (e) {}
let GID = QS.get('g') || (GAME && GAME.g) || null
if (GID && !/^[\w-]{4,40}$/.test(GID)) GID = null
let KEY = GID ? (QS.get('p') ? null : HK || (GAME && GAME.g == GID ? GAME.k : null) || null) : null
if (GID && KEY) {
  GAME = { g: GID, k: KEY }
  try {
    localStorage.setItem(storageKey + '_game', JSON.stringify(GAME))
  } catch (e) {}
}
const ISPL = !!GID && !KEY
let ET = null
let tab = 'combat',
  mode = ISPL ? 'pl' : 'dm',
  share = false,
  P = null,
  PP = null,
  modal = null,
  info = null,
  dg = null,
  ED = null,
  LOGS = {},
  RCK = ''
try {
  share = localStorage.getItem(storageKey + '_share') == '1'
} catch (e) {}
let UN = [],
  prevS = null,
  VD = {},
  pdone = false

let PI = ''
let NETA = null,
  UID = null,
  ISDM = false,
  CL = {},
  SH = {},
  PL = [],
  pTab = 'b',
  shOpen = false,
  SHM = '',
  shT = null,
  NETERR = '',
  CONN = false,
  INITS = {},
  INA = {},
  dmSync = null,
  LT = 0,
  DEV = ''
try {
  DEV = localStorage.getItem(storageKey + '_dev') || ''
  if (!DEV) {
    DEV = U() + U()
    localStorage.setItem(storageKey + '_dev', DEV)
  }
} catch (e) {}

/* ================= helpers ================= */
const T = () => ({ ...TPL, ...(S.tpl || {}) }),
  EN = () => ({ ...(S.enc || {}), ...ENC })
const gc = (id) => S.cur.cs.find((c) => c.id == id)

const srt = () => turns.initiativeOrder(S.cur.cs)
const pct = (actor) => health.fraction(actor)
const stt = (actor) => health.status(actor)
const skp = (actor) => turns.skipTurn(actor)
const slain = (actor) => turns.slain(actor)
const ib = (t) => {
  const x = (S.tpl || {})[t]
  return x && x[2] != null ? x[2] : IB[t] || 0
}
const sg = (n) => (n < 0 ? '−' : '+') + Math.abs(n)
const pst = (p) =>
  [
    p.pp ? 'Passive Perception ' + p.pp : '',
    p.dc ? 'Spell DC ' + p.dc : '',
    p.sp ? 'Speed ' + p.sp + ' ft' : '',
    p.rs ? E(p.rs) : '',
  ]
    .filter(Boolean)
    .join(' · ')
const agg = (logs) => statistics.aggregate(logs, S.party)
/* ================= saving, undo ================= */
function replaceCampaign(state) {
  S = state
  UN = []
  prevS = JSON.stringify(S.cur)
}
async function saveMirror(json, time, localSaved) {
  const mirrored = await IDB.set(json, time).catch(() => false)
  if (!localSaved && !mirrored) alert('Browser storage failed. Export JSON before closing this tab.')
}
function sv() {
  const c = S.cur
  if (c)
    c.cs.forEach((x) => {
      if (x.type == 'pc' && x.pid) {
        const q = S.party.find((z) => z.id == x.pid)
        if (q) {
          q.hp = x.hp
          q.dead = x.dead ? 1 : 0
        }
      }
    })
  if (c) {
    const act = new Set(
      c.cs
        .filter((x) => x.hp > 0 && !x.dead && !x.fled && x.conds.some((k) => k.n == 'Concentrating'))
        .map((x) => x.id),
    )
    c.cs.forEach((x) => {
      x.conds = x.conds.filter(
        (k) => (!k.cc || act.has(k.cc)) && !(k.n == 'Concentrating' && (x.hp <= 0 || x.dead)),
      )
    })
  }
  if (c) {
    const en = c.cs.filter((x) => x.type == 'en')
    c.won = en.length > 0 && en.every((x) => x.hp <= 0 || x.fled)
  }
  const now = JSON.stringify(c)
  if (now !== prevS) {
    try {
      const p = JSON.parse(prevS)
      if (p && c && p.id == c.id) {
        const dd = c.cs.filter(
          (x) => x.type == 'en' && x.hp <= 0 && ((p.cs.find((y) => y.id == x.id) || {}).hp || 0) > 0,
        )
        if (dd.length) slay(dd)
        const dn = c.cs.filter(
            (x) =>
              x.type == 'pc' && x.hp <= 0 && !x.dead && ((p.cs.find((y) => y.id == x.id) || {}).hp || 0) > 0,
          ),
          dx = c.cs.filter((x) => x.type == 'pc' && x.dead && !(p.cs.find((y) => y.id == x.id) || {}).dead)
        if (dx.length) fell(dx, 1)
        else if (dn.length) fell(dn, 0)
        if (c.won) {
          const r = Math.max(CFXT, FXT) - Date.now()
          if (r > 0) setTimeout(() => render(), r + 80)
        }
      }
    } catch (e) {}
    UN.push(prevS)
    if (UN.length > 25) UN.shift()
    prevS = now
  }
  LT = Date.now()
  const json = JSON.stringify(S)
  const localSaved = storage.writeLocal(storageKey, json, LT)
  bc()
  render()
  saveMirror(json, LT, localSaved)
  pubParty()
  dmPush()
}
function undo() {
  if (!UN.length) return
  prevS = UN.pop()
  S.cur = JSON.parse(prevS)
  if (S.cur && S.battles.length && S.battles[S.battles.length - 1].id == S.cur.id) S.battles.pop()
  sv()
}
/* ================= live sharing ================= */
const hid = (actor) => visibility.hidden(actor)
function hn(id) {
  const c = gc(id)
  c.hn = c.hn ? 0 : 1
  sv()
}

const vic = () => statistics.victory(S.cur, S.party)
function bc() {
  if (dmSync?.active) NETA.publishLive(visibility.liveView(S, share))
}
function tg() {
  if (!GID)
    return alert(
      window.FB_CONFIG
        ? 'Create a shared game on the Party tab first.'
        : 'Sharing isn’t set up in this copy yet.',
    )
  share = !share
  try {
    localStorage.setItem(storageKey + '_share', share ? '1' : '0')
  } catch (e) {}
  bc()
  render()
}
function md() {
  mode = mode == 'dm' ? 'pl' : 'dm'
  render()
}
/* ================= dialogs ================= */
function dlg(t, b, f, ok) {
  dg = { t, b, f, ok: ok || 'OK' }
  render()
}
function dgGo() {
  const f = dg && dg.f
  dg = null
  if (f) f()
  render()
}
function dgX() {
  dg = null
  render()
}
/* ================= combat actions ================= */
function nb(enc) {
  S.cur = { id: U(), date: Date.now(), round: 1, turn: null, cs: [], log: [] }
  S.chest = null
  ;(EN()[enc] || []).forEach(([t, n]) => {
    for (let i = 0; i < n; i++) addEn(t, 1)
  })
  S.cur.spare = []
  ;((S.loot || {})[enc] || []).forEach((x) => {
    const t = S.cur.cs.find((c) => c.name == x.e),
      it = { n: x.n, d: x.d || '' }
    if (t) (t.loot = t.loot || []).push(it)
    else S.cur.spare.push(it)
  })
  sv()
}
function newB(enc) {
  if (S.cur) dlg('Discard the current battle without saving?', '', () => nb(enc), 'Discard')
  else nb(enc)
}
function addEn(t, q) {
  if (!T()[t]) return
  const [h, a] = T()[t],
    cs = S.cur.cs,
    n = cs.filter((c) => c.base == t).length,
    pf = PFO(t)
  if (n == 1) cs.find((c) => c.base == t).name = t + ' 1'
  const c = {
    id: U(),
    base: t,
    name: n ? t + ' ' + (n + 1) : t,
    type: 'en',
    max: h,
    hp: h,
    temp: 0,
    ac: a,
    init: 0,
    dx: 0,
    conds: [],
  }
  if (pf.lr) c.lr = pf.lr
  if (pf.la) c.lm = c.la = pf.la
  cs.push(c)
  if (!q) sv()
}
function addAll() {
  const ids = S.cur.cs.filter((x) => x.type == 'pc').map((x) => x.pid)
  S.party
    .filter((p) => !ids.includes(p.id))
    .forEach((p) => {
      const el = $('#h' + p.id),
        h = Math.max(0, +(el ? el.value : p.hp == null ? p.max : p.hp) || 0)
      S.cur.cs.push({
        id: U(),
        pid: p.id,
        name: p.name,
        type: 'pc',
        max: p.max,
        hp: Math.min(h, p.max),
        temp: 0,
        ac: p.ac,
        init: 0,
        conds: [],
      })
    })
  sv()
}
function addPC(pid) {
  const p = S.party.find((x) => x.id == pid),
    h = Math.max(0, +$('#h' + pid).value || 0)
  S.cur.cs.push({
    id: U(),
    pid,
    name: p.name,
    type: 'pc',
    max: p.max,
    hp: Math.min(h, p.max),
    temp: 0,
    ac: p.ac,
    init: 0,
    conds: [],
  })
  sv()
}
function setI(id, v) {
  const c = gc(id)
  c.init = +v || 0
  c.ox = 0
  if (S.cur.rc && c.type == 'pc') c.rdy = true
  sv()
}
function setD(id, v) {
  gc(id).dx = +v || 0
  sv()
}
function nx() {
  if (!S.cur) return
  const next = turns.nextTurn(S.cur)
  if (!next) return
  Object.assign(S.cur, next)
  sv()
}
function endB() {
  dlg(
    'End and save this battle?',
    '',
    () => {
      const c = S.cur
      S.battles.push({ id: c.id, date: c.date, rounds: c.round, names: c.cs.map((x) => x.name), log: c.log })
      S.cur = null
      sv()
    },
    'End & Save',
  )
}
function goHome() {
  const c = S.cur
  S.battles.push({ id: c.id, date: c.date, rounds: c.round, names: c.cs.map((x) => x.name), log: c.log })
  S.cur = null
  tab = 'combat'
  sv()
}
function vrev() {
  VD[S.cur.id] = true
  render()
}
function th(id) {
  dlg(
    'Temp HP',
    `<input id=dv type=number inputmode=numeric placeholder='Amount'><div class=mu>Keeps the higher of old and new.</div>`,
    () => {
      const v = +$('#dv').value
      if (v > 0) {
        const c = gc(id)
        c.temp = Math.max(c.temp, v)
        sv()
      }
    },
    'Add',
  )
}
function cdq(n) {
  const e = $('#dv'),
    v = e.value.trim()
  e.value = v ? v.replace(/,\s*$/, '') + ', ' + n : n
}
function cd(id) {
  dlg(
    'Add conditions',
    `<input id=dv placeholder='Slow:3, Poisoned, Blessed:10'><div class=mu>Blank duration = permanent. Or tap one:</div><div class=r style='flex-wrap:wrap;gap:4px'>${CQ.map((n) => `<button type=button style='padding:3px 8px' data-click=cdq data-arg="${E(n)}">${n}</button>`).join('')}</div>`,
    () => {
      const c = gc(id)
      $('#dv')
        .value.split(',')
        .forEach((x) => {
          const [n, d] = x.split(':')
          if (n.trim()) c.conds.push({ n: n.trim(), d: d && +d > 0 ? +d : null })
        })
      sv()
    },
    'Add',
  )
}
function ci(id, i) {
  const c = gc(id),
    k = c.conds[i],
    fx = FX[k.n.toLowerCase().replace('’', String.fromCharCode(39))] || 'No preset description.'
  dlg(
    k.n,
    `<p>${E(fx)}</p><div class=mu>${k.d != null ? k.d + ' rounds left' : 'Permanent'}${k.s ? ' · from ' + E(k.s) : ''}${k.x ? ' · ' + E(k.x) : ''}</div>`,
    () => {
      c.conds.splice(i, 1)
      sv()
    },
    'Remove',
  )
}
function rm(id) {
  dlg(
    'Remove from combat?',
    '',
    () => {
      S.cur.cs = S.cur.cs.filter((c) => c.id != id)
      sv()
    },
    'Remove',
  )
}
function ds(id, roll) {
  const actor = gc(id)
  const { changes, entry } = health.deathSave(actor, roll, S.cur.round)
  Object.assign(actor, changes)
  S.cur.log.push(entry)
  sv()
}
function dm(id) {
  modal = id
  render()
}
function cm() {
  modal = null
  render()
}
function fillT() {
  const v = $('#mx').value,
    a = AC[v.trim().toLowerCase()]
  if (a) $('#mt').value = a.t
  const sp = SPF(v),
    sl = SPL[nk(v)]
  if (!a && HNT[nk(v)]) $('#mt').value = 'Other'
  $('#sph').dataset.r = ''
  SPD = sl ? sl.d : ''
  if (AFE && !sp) {
    $('#ef').value = ''
    $('#er').value = ''
    AFE = false
  }
  if (sp || sl || HNT[nk(v)] || a) $('#ek').checked = false
  if (sl) {
    if (TYPES.includes(sl.t)) $('#mt').value = sl.t
    $('#ek').checked = sl.k
  }
  if (sp) {
    $('#ef').value = sp[1]
    $('#er').value = sp[2] == null ? '' : sp[2]
    $('#ek').checked = !!sp[3]
    AFE = true
  }
  fillH()
}
let GZ = 0
function gz() {
  if (!(parseAmt($('#ma').value) > 0))
    return alert(
      'Enter the graze damage in Amount: the ability modifier you used for the attack (no other bonuses).',
    )
  GZ = 1
  try {
    ap()
  } finally {
    GZ = 0
  }
}
function ap() {
  const ids = [...document.querySelectorAll('.mt2:checked')].map((x) => x.value)
  if (!ids.length) return alert('Pick at least one target.')
  const m = {}
  document.querySelectorAll('.mm').forEach((x) => (m[x.dataset.i] = +x.value))
  const cs = modal == 'env' ? null : gc(modal),
    src = modal == 'env' ? 'Environment/Unknown' : cs.name,
    amt = parseAmt($('#ma').value),
    ty = $('#mt').value,
    ffm = !!($('#mf') && $('#mf').checked),
    act = $('#mx').value.trim() + (GZ ? ' (graze)' : ''),
    cr = $('#mc').checked && !GZ,
    ef = GZ ? '' : $('#ef').value.trim(),
    er = +$('#er').value,
    ek = GZ ? false : $('#ek').checked,
    nt = []
  if (ef) {
    if (ek && cs) {
      S.cur.cs.forEach((x) => {
        x.conds = x.conds.filter((k) => k.cc != cs.id && !(x.id == cs.id && k.n == 'Concentrating'))
      })
      cs.conds.push({ n: 'Concentrating', d: null, s: cs.name, x: act || ef })
    }
    ids.forEach((id) => {
      const t = gc(id)
      t.conds = t.conds.filter((k) => !(k.n == ef && k.s == src))
      t.conds.push({ n: ef, d: er > 0 ? er : null, s: src, cc: ek && cs ? cs.id : null, x: act || null })
    })
  }
  if (ek && cs && !ef) {
    S.cur.cs.forEach((x) => {
      x.conds = x.conds.filter((k) => k.cc != cs.id && !(x.id == cs.id && k.n == 'Concentrating'))
    })
    cs.conds.push({ n: 'Concentrating', d: null, s: cs.name, x: act || 'spell' })
  }
  if (amt > 0 || (!ef && !(ek && cs)))
    ids.forEach((id) => {
      const target = gc(id)
      const hit = health.resolveHit(target, {
        amount: amt,
        type: ty,
        multiplier: m[id] ?? 1,
        critical: cr,
        action: act,
      })
      if (!hit) return
      if (hit.needsRevival) {
        nt.push(
          target.name + ' is dead. Healing spells can’t help; Revivify (within 1 minute) or Raise Dead can.',
        )
        return
      }
      Object.assign(target, hit.changes)
      if (hit.dc) nt.push(target.name + ': concentration check, Con save DC ' + hit.dc)
      const friendly = ffm || (cs && target.id != cs.id && target.type == cs.type)
      S.cur.log.push({
        r: S.cur.round,
        src,
        tgt: target.name,
        amt: hit.amount,
        ty,
        crit: cr,
        act,
        kill: hit.kill,
        gz: GZ ? 1 : 0,
        ff: ty != 'Healing' && friendly ? 1 : 0,
      })
    })
  if (cr && ty != 'Healing' && amt > 0) {
    CFXT = Date.now() + 4000
    S.cur.fx = { id: U(), k: 'hit' }
  }
  modal = null
  sv()
  if (cr && ty != 'Healing' && amt > 0) critFx('hit')
  if (nt.length) alert(nt.join(' | '))
}
function miss(cf) {
  const cs = gc(modal),
    ids = [...document.querySelectorAll('.mt2:checked')].map((x) => gc(x.value).name)
  S.cur.log.push({
    r: S.cur.round,
    src: cs.name,
    tgt: ids.join(', ') || '—',
    amt: 0,
    ty: 'Miss',
    act: ($('#mx').value.trim() + (cf === 1 ? ' (critical fail)' : '')).trim(),
  })
  if (cf === 1) S.cur.fx = { id: U(), k: 'fail' }
  modal = null
  sv()
  if (cf === 1) critFx('fail')
}
function critFx(k) {
  const d = document.createElement('div')
  d.className = 'cpop'
  d.innerHTML =
    '<div><img src="crit-' +
    k +
    '.gif" alt="" data-fallback=remove>' +
    (CAP ? '<div class=ccap>' + E(CAP) + '</div>' : '') +
    '</div>'
  CAP = ''
  d.addEventListener('click', () => d.remove())
  document.body.appendChild(d)
  setTimeout(() => d.remove(), 4000)
}
function inf(id) {
  info = id
  render()
}
function svN() {
  const c = gc(info)
  c.note = $('#nt').value.trim()
  if ($('#inn')) {
    const n = $('#inn').value.trim(),
      h = +$('#inh').value,
      a = +$('#ina').value
    if (n) c.name = n
    if (h > 0) {
      const f = c.hp >= c.max
      c.max = h
      c.hp = f ? h : Math.min(c.hp, h)
    }
    if (a > 0) c.ac = a
  }
  info = null
  sv()
}
function lr(id) {
  const c = gc(id)
  if (c.lr > 0) {
    c.lr--
    sv()
  }
}
function la(id) {
  const c = gc(id)
  if (c.la > 0) {
    c.la--
    sv()
  }
}
function rollE() {
  if (!S.cur) return
  const es = S.cur.cs.filter((c) => c.type == 'en')
  if (!es.length) return alert('No enemies in the fight yet.')
  es.forEach((c) => {
    const b = ib(c.base),
      r = 1 + Math.floor(Math.random() * 20)
    c.ir = { r, b }
    c.init = r + b
    c.dx = b
    c.ox = 0
  })
  sv()
  dlg(
    'Enemy initiative',
    [...es]
      .sort((a, b) => b.init - a.init)
      .map(
        (c, i) =>
          `<div class=r style='border-bottom:1px solid var(--ln);padding:5px 0'><span>${E(c.name)}</span><span><span style='display:inline-block;animation:dr .6s both;animation-delay:${i * 0.08}s'>🎲</span> <b style='color:${c.ir.r == 20 ? '#e0b43c' : c.ir.r == 1 ? '#e0483c' : 'inherit'}'>${c.ir.r}</b> ${sg(c.ir.b)} = <b style='font-size:1.15em'>${c.init}</b></span></div>`,
      )
      .join('') +
      `<div class=mu style='margin-top:6px'>Gold = natural 20, red = natural 1. Ties break by the bonus. You can still edit any Init on the cards.</div>`,
  )
}
function startRC() {
  if (!S.cur.cs.some((c) => c.type == 'pc')) return alert('Add your party members to the fight first.')
  S.cur.cs.forEach((c) => {
    if (c.type == 'pc') c.rdy = false
  })
  S.cur.rc = true
  INA = {}
  INITS = {}
  if (NETA && ISDM) NETA.resetInitiatives().catch(() => {})
  if (S.cur.cs.some((c) => c.type == 'en')) rollE()
  else sv()
}
function beginB() {
  S.cur.rc = false
  nx()
}
function cancelRC() {
  S.cur.rc = false
  sv()
}
function lootItems() {
  const c = S.cur,
    o = []
  if (!c) return o
  c.cs.forEach((x) => {
    if (x.type == 'en' && slain(x)) (x.loot || []).forEach((i) => o.push({ ...i, f: x.name }))
  })
  ;(c.spare || []).forEach((i) => o.push({ ...i, f: '' }))
  return o
}
function lootCardH() {
  if (!S.cur) return ''
  const n = lootItems().length,
    h = S.cur.cs.filter((x) => x.type == 'en' && !slain(x) && (x.loot || []).length).length
  if (!n && !h) return ''
  return `<div class=card><div class=r><b>🧰 Loot (${n})</b><button data-click=lootD>View</button></div>${h ? `<div class=mu>${h} foe${h == 1 ? '' : 's'} still carry${h == 1 ? 'es' : ''} loot.</div>` : ''}</div>`
}
function lootD() {
  const it = lootItems()
  dlg(
    'Loot (DM only)',
    it.length
      ? it
          .map(
            (x) =>
              `<div style='margin:8px 0'><b>${E(x.n)}</b> <span class=mu>· ${x.f ? 'from ' + E(x.f) : 'not tied to an enemy'}</span><div class=mu>${E(x.d || '')}</div></div>`,
          )
          .join('')
      : '<div class=mu>Nothing has dropped yet.</div>',
    null,
    'Close',
  )
}
function lootBlock() {
  const it = lootItems()
  return it.length
    ? `<div style='text-align:left;margin-top:10px'><b>🧰 Loot (DM only)</b>${it.map((x) => `<div class=mu>• ${E(x.n)} — ${x.f ? 'from ' + E(x.f) : 'not tied to an enemy'}</div>`).join('')}</div>`
    : ''
}
function fell(d, dead) {
  const w = Math.max(0, CFXT - Date.now())
  FXT = Math.max(FXT, Date.now() + w + 3400)
  if (w > 0) return setTimeout(() => fell0(d, dead), w)
  fell0(d, dead)
}
function fell0(d, dead) {
  const e = document.createElement('div')
  e.className = 'sl fl'
  e.innerHTML = `<img src="${dead ? 'death-screen-v3.gif' : 'reaper-run.gif'}" alt="" style="width:min(60vw,220px);height:auto" data-fallback=large><span>${E(d.map((x) => x.name).join(', '))} ${dead ? 'HAS FALLEN' : 'IS DOWN'}</span>`
  document.body.appendChild(e)
  setTimeout(() => e.remove(), 3400)
}
let FXI = false,
  GXI = false
let CFXT = 0,
  FXT = 0,
  CAP = '',
  FXID = null,
  GXID = null
function slay(d) {
  if (CFXT > Date.now()) {
    CAP = d.map((x) => x.name).join(', ') + ' SLAIN'
    return
  }
  FXT = Math.max(FXT, Date.now() + 3400)
  slay0(d)
}
function slay0(d) {
  const e = document.createElement('div')
  e.className = 'sl'
  e.innerHTML = `<svg viewBox='0 0 64 64' width=110 height=110><circle cx=32 cy=28 r=22 fill=#e8d9b8 /><rect x=20 y=42 width=24 height=16 rx=4 fill=#e8d9b8 /><circle cx=23 cy=28 r=6 fill=#140d0f /><circle cx=41 cy=28 r=6 fill=#140d0f /><path d='M32 35l-3.5 7h7z' fill=#140d0f /><path d='M26 50v8M32 50v8M38 50v8' stroke=#140d0f stroke-width=2 /></svg><span>${E(d.map((x) => x.name).join(', '))} SLAIN</span>`
  document.body.appendChild(e)
  setTimeout(() => e.remove(), 3400)
}
/* ================= party, history, backup ================= */
function addP() {
  const n = $('#pn').value.trim(),
    m = +$('#pm').value,
    a = +$('#pa').value
  if (!n || !m) return
  S.party.push({
    id: U(),
    name: n,
    max: m,
    ac: a || 10,
    pp: +$('#pp').value || 0,
    dc: +$('#pd').value || 0,
    sp: +$('#ps').value || 0,
    rs: $('#pr').value.trim(),
  })
  sv()
}
function edP(id) {
  const p = S.party.find((x) => x.id == id)
  dlg(
    'Edit character',
    `<label>Name<input id=e1 value="${E(p.name)}"></label><label>Max HP<input id=e2 type=number value="${p.max}"></label><label>AC<input id=e3 type=number value="${p.ac}"></label><label>Passive Perception<input id=e4 type=number value="${p.pp || ''}"></label><label>Spell save DC<input id=e5 type=number value="${p.dc || ''}"></label><label>Speed (ft)<input id=e6 type=number value="${p.sp || ''}"></label><label>Resistances / notes<input id=e7 value="${E(p.rs || '')}"></label>`,
    () => {
      p.name = $('#e1').value.trim() || p.name
      p.max = +$('#e2').value || p.max
      p.ac = +$('#e3').value || p.ac
      p.pp = +$('#e4').value || 0
      p.dc = +$('#e5').value || 0
      p.sp = +$('#e6').value || 0
      p.rs = $('#e7').value.trim()
      sv()
    },
    'Save',
  )
}
function rmP(id) {
  dlg(
    'Remove this character?',
    '',
    () => {
      S.party = S.party.filter((p) => p.id != id)
      sv()
    },
    'Remove',
  )
}
function delB(id) {
  dlg(
    'Delete this battle?',
    '',
    () => {
      S.battles = S.battles.filter((b) => b.id != id)
      sv()
    },
    'Delete',
  )
}
function tlog(id) {
  LOGS[id] = !LOGS[id]
  render()
}
function exp() {
  $('#bk').value = JSON.stringify(S)
  $('#bk').select()
}
function imp() {
  let next
  try {
    next = campaign.parseCampaign($('#bk').value)
  } catch {
    return alert('This backup is invalid or from an unsupported version. No changes were made.')
  }
  dlg(
    'Replace all current data with this backup?',
    '',
    () => {
      replaceCampaign(next)
      sv()
    },
    'Import',
  )
}
/* ================= prep ================= */
function addT() {
  const n = $('#tn').value.trim(),
    h = +$('#th').value,
    a = +$('#ta').value,
    b = +$('#ti').value || 0,
    nt = $('#tnote').value.trim()
  if (!n || !h) return
  S.tpl = S.tpl || {}
  if (ET && ET != n && !TPL[ET]) {
    delete S.tpl[ET]
    if ((S.img || {})[ET]) {
      S.img[n] = S.img[ET]
      delete S.img[ET]
    }
  }
  S.tpl[n] = [h, a || 10, b, nt]
  ET = null
  sv()
}
function editT(k) {
  ET = k
  render()
  const f = document.getElementById('tform')
  f?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
function delT(k) {
  dlg(
    TPL[k] ? 'Reset to default?' : 'Delete enemy?',
    '<div class=mu>' +
      E(k) +
      (TPL[k]
        ? ' goes back to its built-in numbers.'
        : ' is removed from your library. Saved encounters that use it will skip it.') +
      '</div>',
    () => {
      delete S.tpl[k]
      ET = null
      sv()
    },
    'Confirm',
  )
}
function impL(txt) {
  let result
  try {
    result = campaign.mergeLibrary(S, txt)
  } catch {
    return alert('That is not a valid library file.')
  }
  S = result.next
  sv()
  alert('Imported ' + result.count + ' entries.')
}
function impF(el) {
  const f = el.files[0]
  if (!f) return
  const r = new FileReader()
  r.onload = () => impL(r.result)
  r.readAsText(f)
  el.value = ''
}
function saveE() {
  const n = $('#en').value.trim(),
    l = []
  document.querySelectorAll('.ec').forEach((x) => {
    if (+x.value > 0) l.push([x.dataset.t, +x.value])
  })
  if (!n || !l.length) return alert('Name it and pick at least one enemy.')
  const lt = LB.map((x) => ({ n: x.n, d: x.d || '', e: x.e || '' }))
  S.enc = S.enc || {}
  S.loot = S.loot || {}
  if (ED && ED != n) {
    delete S.enc[ED]
    delete S.loot[ED]
  }
  S.enc[n] = l
  if (lt.length) S.loot[n] = lt
  else delete S.loot[n]
  ED = null
  LBk = '\0'
  sv()
}
function editE(k) {
  ED = k
  window.scrollTo(0, 0)
  render()
}
function cancelE() {
  ED = null
  LBk = '\0'
  render()
}
function delE(k) {
  dlg(
    'Delete this encounter?',
    '',
    () => {
      delete S.enc[k]
      if (S.loot) delete S.loot[k]
      sv()
    },
    'Delete',
  )
}
function lootDesc(n) {
  const t = n.trim().replace(/'/g, '’'),
    k = t.toLowerCase()
  for (const i in ITEMS) if (i.toLowerCase() == k) return ITEMS[i]
  let m = t.match(/^scroll of (.+)$/i)
  if (m) {
    const a = AC[m[1].trim().toLowerCase().replace(/’/g, "'")]
    return (
      'One-use scroll of ' +
      m[1].trim() +
      (a && a.t && a.t != 'Healing' ? ' (' + a.t.toLowerCase() + ' damage)' : '') +
      '. Needs the spell on your class list, or an Arcana check to cast it.'
    )
  }
  m = t.match(/\+([123])\b/)
  if (m)
    return (
      '+' +
      m[1] +
      ' to attack and damage rolls if a weapon, or +' +
      m[1] +
      ' AC if armor or a shield. Counts as magical.'
    )
  return ''
}
let LB = [],
  LBk = '\0'
const instL = (t, n) => (n == 1 ? [t] : Array.from({ length: n }, (_, i) => t + ' ' + (i + 1)))
function lbSel() {
  const e = document.getElementById('le')
  if (!e) return
  const v = e.value,
    o = []
  document.querySelectorAll('.ec').forEach((x) => {
    const n = +x.value
    if (n > 0) o.push(...instL(x.dataset.t, n))
  })
  e.innerHTML =
    '<option value="">Anywhere (not tied to an enemy)</option>' +
    o.map((x) => `<option>${E(x)}</option>`).join('')
  if (o.includes(v)) e.value = v
}
function lbR() {
  const e = document.getElementById('lbl')
  if (!e) return
  e.innerHTML = LB.length
    ? LB.map(
        (x, i) =>
          `<div class=r style='border-top:1px solid var(--ln);padding:4px 0'><span><b>${E(x.n)}</b> <span class=mu>· ${x.e ? 'from ' + E(x.e) : 'not tied to an enemy'}</span><div class=mu>${E(x.d || '')}</div></span><button data-click=lbX data-arg="${E(i)}">✕</button></div>`,
      ).join('')
    : '<div class=mu>No loot yet.</div>'
}
function lbX(i) {
  LB.splice(i, 1)
  lbR()
}
function addLoot() {
  const li = document.getElementById('li'),
    n = li.value.trim()
  if (!n) return
  LB.push({ n, d: lootDesc(n), e: document.getElementById('le').value })
  li.value = ''
  lbR()
}
function fillLoot() {
  LB.forEach((x) => {
    if (!x.d) x.d = lootDesc(x.n)
  })
  lbR()
}
/* ================= accounts: claims, sheets, party list ================= */
const myPid = () => NETA?.claimedByMe(CL) || null
function syncSheets() {
  let ch = false
  for (const pid in SH) {
    const s = SH[pid],
      p = S.party.find((x) => x.id == pid)
    if (!p || !s) continue
    ;['max', 'ac', 'pp', 'dc', 'sp'].forEach((k) => {
      if (s[k] != null && s[k] !== '' && p[k] !== s[k]) {
        p[k] = s[k]
        ch = true
      }
    })
    if (s.rs != null && p.rs !== s.rs) {
      p.rs = s.rs
      ch = true
    }
  }
  if (ch) sv()
}
function pubParty() {
  if (dmSync?.active) NETA.publishParty(S.party)
}
let sheetStop = null,
  sheetReady = false,
  sheetError = false
function watchMySheet() {
  sheetStop?.()
  sheetStop = null
  sheetReady = false
  clearTimeout(shT)
  if (document.activeElement?.id?.startsWith('sh_')) document.activeElement.blur()
  SH = {}
  SHM = ''
  sheetReady = false
  sheetError = false
  const pid = myPid()
  if (!pid) return
  const denied = () => {
    if (pid !== myPid()) return
    sheetReady = false
    document.activeElement?.blur()
    clearTimeout(shT)
    SH = {}
    sheetReady = false
    sheetError = true
    render()
  }
  sheetStop = NETA.watchSheet(
    pid,
    (value) => {
      if (pid !== myPid()) return
      SH[pid] = value
      sheetReady = true
      sheetError = false
      render()
    },
    denied,
  )
}
async function approveSheet(pid) {
  const uid = CL[pid]
  if (
    !uid ||
    !ISDM ||
    !confirm(
      'Give the current claimant access to all existing notes and inventory? Verify their identity first.',
    )
  )
    return
  try {
    await NETA.approve(pid, uid)
    alert('Approved. Ask the player to tap Check access.')
  } catch {
    alert('Unable to approve sheet access.')
  }
}
async function claim(pid) {
  if (!pid || !NETA) return
  if (CL[pid] && CL[pid] != UID) return alert('That character is already claimed. Ask the DM to release it.')
  const old = myPid()
  try {
    await NETA.claim(pid, old)
  } catch (e) {
    alert('Could not claim that character. It may already be taken.')
  }
}
async function unclaim() {
  const pid = myPid()
  if (!pid) return
  try {
    await NETA.unclaim(pid)
  } catch {
    alert('Could not release this character. Check your connection and reload before retrying.')
  }
}
function pme(v) {
  claim(v)
}
async function psub() {
  const el = document.getElementById('pi'),
    v = +el.value,
    mp = myPid()
  if (el.value === '' || isNaN(v)) return alert('Enter your initiative number.')
  if (!mp) return alert('Pick your character first.')
  try {
    await NETA.submitInitiative(mp, v)
  } catch (e) {
    alert('Could not send. Check your connection and try again.')
  }
}
function shSave() {
  if (!ISDM && !sheetReady) return
  const pid = myPid()
  if (!pid || !NETA) return
  const o = readSheet('player', pid, SH[pid])
  SH[pid] = o
  clearTimeout(shT)
  shT = setTimeout(() => {
    NETA.saveSheet(pid, o).then(
      () => {
        SHM = 'Saved ✔'
      },
      () => {
        SHM = 'Could not save'
      },
    )
  }, 300)
}
function ptab(t) {
  pTab = t
  render()
}
function relC(pid) {
  dlg(
    'Release this character?',
    '',
    () => {
      NETA.release(pid).catch(() => alert('Could not release.'))
    },
    'Release',
  )
}
function dmSheet(pid) {
  const sheet = SH[pid] || {}
  const name = S.party.find((x) => x.id == pid)?.name || 'Character'
  dlg(
    name + ' – sheet',
    sheetFields('dm', sheet),
    async () => {
      try {
        await NETA.saveSheet(pid, readSheet('dm', pid, sheet))
      } catch {
        alert('Could not save.')
      }
    },
    'Save',
  )
}
function pcont() {
  pdone = true
  render()
}
/* ================= shared game (Firebase) ================= */
function rid(n) {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789',
    b = new Uint8Array(n)
  crypto.getRandomValues(b)
  return [...b].map((x) => a[x % a.length]).join('')
}
async function mkGame() {
  if (GID) return
  GID = rid(10)
  KEY = rid(24)
  GAME = { g: GID, k: KEY }
  share = true
  try {
    localStorage.setItem(storageKey + '_game', JSON.stringify(GAME))
    localStorage.setItem(storageKey + '_share', '1')
  } catch (e) {}
  try {
    history.replaceState(null, '', '?g=' + GID + '#dm=' + KEY)
  } catch (e) {}
  render()
  await netStart()
}
function cp(id) {
  const e = document.getElementById(id)
  if (!e) return
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(e.value).then(
      () => alert('Copied.'),
      () => e.select(),
    )
  else e.select()
}
function dmPush() {
  dmSync?.schedule()
}
function dmAdopt(state, timestamp) {
  replaceCampaign(state)
  LT = timestamp
  const json = JSON.stringify(S)
  const saved = storage.writeLocal(storageKey, json, LT)
  saveMirror(json, LT, saved)
  render()
}
function applyInits() {
  if (!S.cur || !S.cur.rc) return
  let ch = false
  for (const pid in INITS) {
    const e = INITS[pid]
    if (!e || INA[pid] === e.t) continue
    INA[pid] = e.t
    const c = S.cur.cs.find((x) => x.type == 'pc' && x.pid == pid),
      v = +e.v
    if (!c || isNaN(v)) continue
    c.init = gameService.initiative(v)
    c.rdy = true
    ch = true
  }
  if (ch) sv()
}
function subscribeGame() {
  NETA.subscribe({
    live(value) {
      P = value
      if (mode === 'pl') render()
    },
    party(value) {
      PL = value
      render()
    },
    claims(value) {
      const previous = myPid()
      CL = value
      if (!ISDM && previous !== myPid()) watchMySheet()
      render()
    },
    sheets(value) {
      SH = value
      if (dmSync.active) syncSheets()
      render()
    },
    initiatives(value) {
      INITS = value
      if (dmSync.active) applyInits()
    },
  })
}

async function netStart() {
  if (!window.FB_CONFIG || !GID || NETA) return
  try {
    if (!window.FB_CONFIG.databaseURL) {
      NETERR = 'The shared game configuration has no database URL.'
      return
    }
    const client = await firebaseService.connectFirebase(window.FB_CONFIG)
    UID = client.uid
    ISDM = await firebaseService.registerOwner(client, GID, KEY)
    if (KEY && !ISDM) {
      NETERR =
        'This device couldn’t register as the DM. This DM link doesn’t match this game, or the database rules haven’t been published yet.'
    }
    NETA = gameService.createGame(client, GID, ISDM)
    NETA.onConnection((value) => {
      CONN = !!value
      render()
    })
    if (ISDM) {
      dmSync = syncService.createDMSync(NETA, {
        local: () => ({ state: S, time: LT, device: DEV }),
        adopt: dmAdopt,
        publish() {
          pubParty()
          bc()
        },
        subscribe: subscribeGame,
        pause(reason) {
          NETERR = 'DM sync paused. ' + reason + ' Export your local game before reloading.'
          render()
          alert(NETERR)
        },
      })
      dmSync.start()
    } else subscribeGame()
  } catch (error) {
    const code = String(error?.code || '')
    NETERR =
      'Couldn’t connect to the shared game. ' +
      (code.startsWith('auth/')
        ? 'Check that Anonymous sign-in is turned on in Firebase.'
        : 'Check your connection and reload.') +
      (code ? ' (' + code.slice(0, 80) + ')' : '')
  } finally {
    render()
  }
}
function linksH() {
  if (!window.FB_CONFIG)
    return `<div class=card><h3>Sharing</h3><div class=mu>Sharing is disabled in this local build.</div></div>`
  if (!GID)
    return `<div class=card><h3>Sharing</h3><div class=mu>Create a shared game to get a link for your players and to keep your own devices in sync.</div><button class=p data-click=mkGame>Create shared game</button></div>`
  const base = location.origin + location.pathname
  return `<div class=card><h3>Sharing</h3><div class=mu>${NETERR ? E(NETERR) : NETA ? (CONN ? 'Connected ✔' : 'Offline. Changes will sync when you’re back online.') : 'Connecting…'}</div><label>Player link (send this to your party)</label><div class=r><input id=lk1 readonly value="${E(base + '?g=' + GID + '&p=1')}" style="flex:1"><button data-click=cp data-arg="lk1">Copy</button></div><label>Your DM link (keep it private; open it on your other devices)</label><div class=r><input id=lk2 readonly value="${E(base + '?g=' + GID + '#dm=' + KEY)}" style="flex:1"><button data-click=cp data-arg="lk2">Copy</button></div></div>`
}
/* ================= views ================= */
function card(c) {
  const id = c.id,
    gone = slain(c)
  return (
    `<div class="card ${S.cur.turn == id ? 'turn' : ''} ${skp(c) ? 'dn' : ''}" data-cid="${id}"><div class=r><b>${skp(c) || S.cur.rc || S.cur.turn == id ? '' : `<span class=dh data-h="${id}" title="Drag to reorder">☰</span> `}${avH((S.img || {})[imgK(c)], c.name, c.type)}${E(c.name)}${hid(c) ? ' <span title="Hidden from players">🙈</span>' : ''}</b><span class=mu>AC ${c.ac}${c.ir ? ` · 🎲${c.ir.r}${sg(c.ir.b)}` : ''}</span><span><label style="margin:0;display:inline">Init <input type=number value=${c.init} data-change=setI data-arg="${E(id)}"></label> <label style="margin:0;display:inline">Dex <input type=number value=${c.dx || 0} data-change=setD data-arg="${E(id)}" style="width:56px"></label></span></div>${bar(c)}${deathControls(c, S.cur)}<div class=r><span>${c.hp}/${c.max}${c.temp ? ` <span class=mu>+${c.temp} temp</span>` : ''}</span><span>${chips(c, 1)}</span></div>` +
    (c.lr != null
      ? `<div class=r><span class=mu>Legendary Resistance: ${c.lr}</span><button data-click=lr data-arg="${E(id)}">Use one</button></div>`
      : '') +
    (c.note ? `<div class=mu>📝 ${E(c.note)}</div>` : '') +
    (c.fled ? `<div class=mu>🏃 Fled the fight</div>` : '') +
    (c.type == 'en' && gone && (c.loot || []).length
      ? `<div class=mu>🧰 Loot: ${c.loot.map((x) => E(x.n)).join(', ')}</div>`
      : '') +
    (c.lm
      ? `<div class=r><span class=mu>Legendary actions: ${c.la}/${c.lm} (reset each round)</span><button data-click=la data-arg="${E(id)}">Use one</button></div>`
      : '') +
    `<div class=r>${gone || c.fled ? '' : `<button class=p data-click=dm data-arg="${E(id)}">Act</button>`}<button data-click=inf data-arg="${E(id)}">Info</button>${c.type == 'en' && !gone ? `<button data-click=hn data-arg="${E(id)}">${c.hn ? 'Reveal' : 'Hide name'}</button>` : ''}${gone || c.fled ? '' : `<button data-click=th data-arg="${E(id)}">Temp HP</button><button data-click=cd data-arg="${E(id)}">Cond</button>`}${gone ? '' : c.fled ? `<button data-click=rtn data-arg="${E(id)}">Return</button>` : `<button data-click=dsg data-arg="${E(id)}">Disengage</button><button data-click=flee data-arg="${E(id)}">Flee</button>`}<button data-click=rm data-arg="${E(id)}">✕</button></div></div>`
  )
}

function reorder(xid, tid, after) {
  const c = S.cur,
    L0 = srt().filter((x) => !skp(x)),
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
  sv()
}
;(function () {
  let D = null,
    tm = null
  const clr = () =>
    document.querySelectorAll('.dgg,.dtg,.dta').forEach((e) => e.classList.remove('dgg', 'dtg', 'dta'))
  document.addEventListener('pointerdown', (e) => {
    const h = e.target.closest && e.target.closest('.dh')
    if (!h) return
    e.preventDefault()
    D = { id: h.dataset.h, t: null, a: false, y: e.clientY }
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
      cd = el && el.closest && el.closest('[data-cid]')
    document.querySelectorAll('.dtg,.dta').forEach((q) => q.classList.remove('dtg', 'dta'))
    D.t = null
    if (cd && cd.dataset.cid != D.id && !cd.classList.contains('dn')) {
      const r = cd.getBoundingClientRect()
      D.a = e.clientY > r.top + r.height / 2
      D.t = cd.dataset.cid
      cd.classList.add('dtg')
      if (D.a) cd.classList.add('dta')
    }
  })
  const end = (ok) => {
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
})()
const imgK = (actor) => visibility.portraitKey(actor)
function avH(src, n, cls) {
  return src ? `<img class="av ${cls || ''}" src="${src}" alt="">` : ''
}
function tileH(o) {
  return `<div class="tl ${o.en ? 'en' : 'pc'} ${o.cur ? 'cur' : ''} ${o.dn ? 'dn' : ''}" ${o.id ? `data-click=scrollActor data-arg="${E(o.id)}"` : ''}><div class=ph>${o.src ? `<img src="${o.src}" alt="">` : E((o.n || '?').trim()[0] || '?')}</div><div class=hp><i style="width:${Math.round(o.p * 100)}%;background:${o.c || col(o.p)}"></i></div><span>${E(o.n)}</span></div>`
}
function stripH() {
  const s = srt().filter((c) => !skp(c))
  if (!s.length) return ''
  let i = s.findIndex((c) => c.id == S.cur.turn)
  if (i < 0) i = 0
  const r = s.slice(i).concat(s.slice(0, i)),
    M = S.img || {}
  return `<div class=stp>${r.map((c, k) => tileH({ src: M[imgK(c)], n: c.name, en: c.type == 'en', cur: k == 0 && !!S.cur.turn, p: pct(c), id: c.id })).join('')}</div>`
}
function pstripH() {
  const M = P.im || {},
    s = P.cs.filter((c) => !c.sk)
  if (!s.length) return ''
  let i = s.findIndex((c) => c.id == P.turn)
  if (i < 0) i = 0
  const r = s.slice(i).concat(s.slice(0, i))
  return `<div class=stp>${r.map((c, k) => tileH({ src: M[c.k], n: c.n, en: !c.pc, cur: k == 0 && !!P.turn, p: c.pc ? (c.max ? c.hp / c.max : 0) : c.f != null ? Math.max(c.f, c.f > 0 ? 0.06 : 0) : c.st == 'Healthy' ? 1 : c.st == 'Bloodied' ? 0.4 : 0.1, c: c.pc ? '' : c.st == 'Healthy' ? '#3fa34d' : c.st == 'Bloodied' ? '#d4a72c' : '#c0392b' })).join('')}</div>`
}
function pickImg(k) {
  const f = document.createElement('input')
  f.type = 'file'
  f.accept = 'image/*'
  f.onchange = () => {
    const fl = f.files[0]
    if (!fl) return
    const rd = new FileReader()
    rd.onload = () => {
      const im = new Image()
      im.onload = () => {
        const z = 96,
          cv = document.createElement('canvas')
        cv.width = cv.height = z
        const m = Math.min(im.width, im.height),
          x = im.width > im.height ? (im.width - m) / 2 : 0,
          y = im.height > im.width ? (im.height - m) * 0.2 : 0
        cv.getContext('2d').drawImage(im, x, y, m, m, 0, 0, z, z)
        S.img = S.img || {}
        S.img[k] = cv.toDataURL('image/jpeg', 0.75)
        sv()
      }
      im.src = rd.result
    }
    rd.readAsDataURL(fl)
  }
  f.click()
}
function delImg(k) {
  if (S.img) delete S.img[k]
  sv()
}
function dsg(id) {
  const c = gc(id)
  c.conds = c.conds.filter((k) => k.n != 'Disengaged')
  c.conds.push({ n: 'Disengaged', d: 1, s: c.name })
  sv()
}
function flee(id) {
  dlg(
    'Flee the fight?',
    '<div class=mu>They leave combat and are skipped. Use Return to bring them back.</div>',
    () => {
      gc(id).fled = 1
      sv()
    },
    'Flee',
  )
}
function rtn(id) {
  gc(id).fled = 0
  sv()
}
function lineupH() {
  const s = srt()
  let i = s.findIndex((c) => c.id == S.cur.turn)
  if (i < 0) i = 0
  const r = s.slice(i).concat(s.slice(0, i)),
    a = r.filter((c) => !skp(c)),
    d = r.filter(skp)
  return (
    a.map(card).join('') +
    (d.length ? `<h3 style="margin-top:18px">☠ Down, out &amp; fled</h3>` + d.map(card).join('') : '')
  )
}
function gfxH() {
  return `<div class=card><h3>Natural 20 / Natural 1</h3><div class=mu>For rolls outside a fight: skill checks, saves, anything. Plays on your screen and on every player’s phone.</div><input id=gfc placeholder="Who rolled? (optional)" style="margin:8px 0"><div class=r><button class=p data-click=gfx data-arg="hit">🎉 Natural 20</button><button data-click=gfx data-arg="fail">💀 Natural 1</button></div></div>`
}
function gfx(k) {
  const c = (($('#gfc') || {}).value || '').trim()
  S.gfx = { id: U(), k, c }
  CAP = c ? c + ' · ' + (k == 'hit' ? 'NATURAL 20' : 'NATURAL 1') : k == 'hit' ? 'NATURAL 20' : 'NATURAL 1'
  sv()
  critFx(k)
}
function combat() {
  const chest = lootCardH()
  if (!S.cur)
    return (
      chest +
      gfxH() +
      `<div class=card><h3>Start a battle</h3><div class=g>${Object.keys(EN())
        .map((k) => `<button data-click=newB data-k="${E(k)}">${E(k)}</button>`)
        .join('')}</div><div class=r><button data-click=emptyBattle>Empty battle</button></div></div>`
    )
  const c = S.cur,
    t = c.cs.find((x) => x.id == c.turn),
    inIds = c.cs.map((x) => x.pid),
    free = S.party.filter((p) => !inIds.includes(p.id)),
    pcs = c.cs.filter((x) => x.type == 'pc')
  const ready = c.rc
    ? `<div class=card style='border-color:#c9a24a'><h3>⚔ Ready check · ${pcs.filter((x) => x.rdy).length}/${pcs.length}</h3><div class=stp style='flex-wrap:wrap;justify-content:center'>${pcs
        .map((x) => {
          const im = (S.img || {})[imgK(x)]
          return `<div class="tl big pc ${x.rdy ? '' : 'dn'}" style='cursor:default'><div class=ph>${im ? `<img src="${im}" alt="">` : E((x.name || '?')[0])}${x.rdy ? '<div class=ov2>✔</div>' : ''}</div><span><b>${E(x.name)}</b></span><span>${x.rdy ? 'Init ' + x.init : 'waiting…'}</span></div>`
        })
        .join(
          '',
        )}</div><div class=r><button class=p data-click=beginB>Begin battle</button><button data-click=cancelRC>Cancel</button></div><div class=mu>Players enter their own totals in Player view. You can also type a player’s Init on their card.</div></div>`
    : ''
  const lair = c.cs.some((x) => (PFO(x.base) || {}).lair)
    ? `<div class='card mu'>🏰 Lair actions on initiative 20 if fighting in the lair. Legendary actions at the end of other creatures’ turns.</div>`
    : ''
  const call =
    !c.rc && !c.turn && pcs.length ? `<button class=p data-click=startRC>⚔ Call for initiative</button>` : ''
  const roll = !c.turn ? `<button data-click=rollE>🎲 Roll enemy initiative</button>` : ''
  return (
    ready +
    chest +
    lair +
    `<div class=card><div class=r><b>Round ${c.round}</b><span class=mu>${t ? 'Turn: ' + E(t.name) : 'Set initiative, then Next Turn'}</span></div><div class=r>${call}${roll}<button class=p data-click=nx>Next Turn</button><button data-click=dm data-arg="env">Environment</button><button data-click=undo>↶ Undo</button><button data-click=endB>End &amp; Save</button></div></div>${stripH()}${lineupH()}<div class=card><h3>Add to fight</h3>${free.length > 1 ? `<div class=r><button class=p data-click=addAll>Add all (${free.length})</button><span class=mu>uses the HP shown for each</span></div>` : ''}${free.map((p) => `<div class=r><span>${E(p.name)}</span><span>HP <input type=number id="h${p.id}" value=${p.hp == null ? p.max : Math.min(p.hp, p.max)}> <button data-click=addPC data-arg="${E(p.id)}">Add</button></span></div>`).join('') || '<div class=mu>All party members are in (or add some on the Party tab).</div>'}<div class=r><select id=et style="flex:1">${Object.keys(
      T(),
    )
      .map((k) => `<option>${E(k)}</option>`)
      .join('')}</select><button data-click=addEnemy>Add enemy</button></div></div>`
  )
}
function modalH() {
  const c = S.cur,
    s = modal == 'env' ? { name: 'Environment / hazard' } : gc(modal),
    p = modal != 'env' && PFO(s.base)
  return `<div class=ov><div class=card><h3>${E(s.name)} acts</h3>${p ? `<div class=mu style='margin-bottom:6px'>${E(p.t)}</div>` : ''}<label>Action / spell<input id=mx list=al data-input=fillT autocomplete=off placeholder="Type to search or write your own"></label><div id=sph class=mu style='margin:-2px 0 6px'></div><datalist id=al>${Object.values(
    AC,
  )
    .map((a) => a.n)
    .concat(Object.values(SPL).map((x) => x.n))
    .concat(Object.keys(ACT))
    .filter((n, i, a) => a.indexOf(n) == i)
    .map((n) => `<option value="${E(n)}">`)
    .join(
      '',
    )}</datalist><label>Target(s)</label><div class=pbar><button type=button data-click=pkAll data-arg="pc">All party</button><button type=button data-click=pkAll data-arg="en">All enemies</button><button type=button data-click=pkAll data-arg="">Clear</button></div><div class=pgrid>${c.cs
    .filter((x) => !x.fled && (!slain(x) || (x.dead && x.type == 'pc')))
    .map((x) => {
      const im = S.img && S.img[imgK(x)],
        p = x.max ? Math.max(0, x.hp) / x.max : 0
      return `<div class="pk ${x.type == 'pc' ? 'pc' : 'en'} ${x.dead ? 'dd' : ''}" data-pk=${x.id} data-click=pkTog><input type=checkbox class=mt2 value=${x.id} hidden><select class=mm data-i=${x.id} hidden><option value=1>Full</option><option value=.5>½</option><option value=2>×2</option><option value=0>0</option></select><div class=pkc>✓</div><div class=pkv data-click=cycleTarget>Full</div><div class=pkp>${im ? `<img src="${im}" alt="">` : E((x.name || '?').trim()[0] || '?')}</div>${x.dead ? '' : `<div class=pkh><i style="width:${Math.round(p * 100)}%;background:${p > 0.5 ? '#3fbf5a' : p > 0.25 ? '#e0b43c' : '#d4404a'}"></i></div>`}<div class=pkn>${E(x.name)}<small>${x.dead ? '☠ needs Revivify' : x.hp + '/' + x.max}</small></div></div>`
    })
    .join(
      '',
    )}</div><div class=g><label>Amount (each) <button type=button data-click=rollA style='padding:2px 8px;margin-left:6px'>🎲 Roll</button><input type=text inputmode=text id=ma placeholder='12 or 3d6+2'></label><label>Type (Healing heals)<select id=mt>${TYPES.map((x) => `<option>${x}</option>`).join('')}</select></label></div><label><input type=checkbox id=mc> Critical hit</label><label><input type=checkbox id=mf> Friendly fire <span class=mu>(damage to an ally: not counted as damage dealt, hits, kills or crits. Hitting someone on your own side is flagged automatically.)</span></label><h3 style='font-size:14px;margin:12px 0 4px'>Effect on the targets (optional)</h3><div class=mu style='margin-bottom:4px'>Choose a spell like Bless or Hunter’s Mark above and this fills in. Leave Amount blank for a pure effect. Targets can include the caster.</div><div class=fl><label>Condition / effect<input id=ef list=cfl autocomplete=off placeholder='Blessed, Hunter’s Mark…'></label><label>Rounds (blank = until removed)<input id=er type=number inputmode=numeric></label></div><datalist id=cfl>${Object.keys(
    FX,
  )
    .map((k) => `<option value="${E(k)}">`)
    .join(
      '',
    )}</datalist><label style='color:var(--tx);display:flex;gap:8px;align-items:center'><input type=checkbox id=ek> Caster is concentrating (effect ends with it)</label><div class=r><button class=p data-click=ap>Apply</button>${modal == 'env' ? '' : `<button data-click=miss title='Log a missed attack'>Missed</button><button data-click=criticalFail title='Natural 1: log a critical fail'>Crit fail</button><button data-click=gz title='Missed, but a Graze weapon (Greatsword, Glaive) still deals your ability modifier. Put that number in Amount.'>Graze</button>`}<button data-click=cm>Cancel</button></div></div></div>`
}
function infH() {
  const c = gc(info),
    p = PFO(c.base),
    pc = S.party.find((x) => x.id == c.pid),
    st = pc && pst(pc)
  return `<div class=ov><div class=card><h3>${E(c.name)}</h3>${st ? `<div class=mu style='margin-bottom:6px'>${st}</div>` : ''}${p.t ? `<p>${E(p.t)}</p>` : '<p class=mu>No profile. Use notes below.</p>'}<div class=r><span>${avH((S.img || {})[imgK(c)], c.name, c.type) || '<span class=mu>No portrait</span>'}</span><span><button data-k="${E(imgK(c))}" data-click=pickImg>📷 ${(S.img || {})[imgK(c)] ? 'Change' : 'Add'} portrait</button>${(S.img || {})[imgK(c)] ? ` <button data-k="${E(imgK(c))}" data-click=delImg>Remove</button>` : ''}</span></div>${c.type == 'en' ? `<div class=fl><label>Name<input id=inn value="${E(c.name)}"></label><label>Max HP<input id=inh type=number inputmode=numeric value=${c.max}></label><label>AC<input id=ina type=number inputmode=numeric value=${c.ac}></label></div>` : ''}<label>DM notes<textarea id=nt rows=3>${E(c.note || '')}</textarea></label><div class=r><button class=p data-click=svN>Save</button><button data-click=closeInfo>Close</button></div></div></div>`
}
const VAN = {}
function vicH(v, btn, key) {
  const t0 = VAN[key] || (VAN[key] = Date.now()),
    el = Date.now() - t0,
    d = (ms) => `animation-delay:${2200 + ms - el}ms`
  return `<div class=ov style='align-items:flex-start;animation:fd .9s ease both;${d(0)}'><div class=card style='text-align:center;max-width:460px;background:radial-gradient(circle at 50% 0,#4a3a12,#140d0f 65%);border-color:#c9a24a'><div style='font-size:56px;animation:dr 1.4s both;${d(100)}'>⚔️</div><h1 style='font-size:34px;color:#e0b43c;text-shadow:0 0 18px #c43a44;animation:vp 1.6s both;${d(500)}'>${v.en ? 'VICTORY' : 'ROUTED'}</h1><div class=mu>${v.rounds} round${v.rounds == 1 ? '' : 's'} · ${v.en} foe${v.en == 1 ? '' : 's'} defeated${v.fl ? ' · ' + v.fl + ' fled' : ''}</div>${v.rows.map((r) => `<div class=r style='border-top:1px solid var(--ln);padding:6px 0'><b>${E(r.n)}</b><span class=mu>${r.d} dmg · ${r.h} healed · ${r.k} kills${r.hi ? ' · best hit ' + r.hi : ''}${r.c ? ' · ' + r.c + ' crits' : ''}</span></div>`).join('') || '<div class=mu>No attacks were logged.</div>'}${btn}</div></div>`
}
function prep() {
  const ed = ED && S.enc && S.enc[ED] ? ED : null,
    cnt = {}
  if (ed)
    S.enc[ed].forEach(([t, n]) => {
      cnt[t] = n
    })
  const et = ET && T()[ET] ? ET : null,
    tv = et ? T()[et] : [],
    isB = et && TPL[et] && !(S.tpl || {})[et],
    isO = et && TPL[et] && (S.tpl || {})[et]
  const key = ed || ''
  if (LBk !== key) {
    LB = ed ? ((S.loot || {})[ed] || []).map((x) => ({ n: x.n, d: x.d || '', e: x.e || '' })) : []
    LBk = key
  }
  const inst = []
  Object.entries(cnt).forEach(([t, n]) => {
    if (n > 0) inst.push(...instL(t, n))
  })
  return (
    `<div class=card id=tform><h3>${et ? 'Editing enemy: ' + E(et) : 'Custom enemy'}</h3><div class=fl><label>Name<input id=tn value="${E(et || '')}"></label><label>HP<input id=th type=number inputmode=numeric value="${et ? tv[0] : ''}"></label><label>AC<input id=ta type=number inputmode=numeric value="${et ? tv[1] : ''}"></label><label>Initiative bonus<input id=ti type=number inputmode=numeric value="${et ? tv[2] || 0 : ''}"></label></div><label>Notes (attacks, traits, DCs)<textarea id=tnote rows=4>${et ? E(PFO(et).t || '') : ''}</textarea></label><div class=r><button class=p data-click=addT>${et ? 'Save changes' : 'Save enemy'}</button>${et ? `<button data-k="${E(et)}" data-click=pickImg>📷 ${(S.img || {})[et] ? 'Change' : 'Add'} portrait</button>${(S.img || {})[et] ? `<button data-k="${E(et)}" data-click=delImg>Remove portrait</button>` : ''}${isB ? '' : `<button data-k="${E(et)}" data-click=delT>${isO ? 'Reset to default' : 'Delete enemy'}</button>`}<button data-click=cancelTemplate>Cancel</button>` : ''}</div><div class=mu>Enter stats from your book once; they’re kept for every battle.</div></div><div class=card><h3>Enemy library</h3><input id=tq placeholder='Search enemies…' data-input=filterTemplates>${Object.keys(
      T(),
    )
      .sort()
      .map((k) => {
        const v = T()[k]
        return `<div class='r tr' data-n="${E(k)}"><span>${avH((S.img || {})[k], k, 'en')}<b>${E(k)}</b> <span class=mu>HP ${v[0]} · AC ${v[1]}</span></span><button data-k="${E(k)}" data-click=editT>Edit</button></div>`
      })
      .join(
        '',
      )}</div><div class=card><h3>Import monster library</h3><div class=mu>Choose a library file (.json) from Claude. It adds monsters and encounters and syncs to your other devices.</div><input type=file accept='.json,application/json' data-change=impF></div>` +
    `<div class=card><h3>${ed ? `Editing: ${E(ed)}` : 'Build an encounter'}</h3>${ed ? `<input id=en value="${E(ed)}" placeholder="Encounter name">` : `<input id=en placeholder="e.g. S1 – Death House: Cellar">`}<div class=g style="margin-top:8px">${Object.keys(
      T(),
    )
      .map(
        (k) =>
          `<label style="display:flex;justify-content:space-between;align-items:center;color:var(--tx)">${E(k)} <input type=number class=ec data-t="${E(k)}" min=0 value=${cnt[k] || 0} data-input=lbSel></label>`,
      )
      .join(
        '',
      )}</div><h3 style='margin-top:14px'>Loot</h3><div id=lbl></div><div class=fl style='margin-top:6px'><label>Item<input id=li list=ldl autocomplete=off placeholder='Search items or "Scroll of Fireball"'></label><label>Dropped by<select id=le><option value="">Anywhere (not tied to an enemy)</option>${inst.map((x) => `<option>${E(x)}</option>`).join('')}</select></label></div><div class=r><button data-click=addLoot>Add loot</button><button data-click=fillLoot>Autofill descriptions</button></div><datalist id=ldl>${LL.map((x) => `<option value="${E(x)}">`).join('')}</datalist><div class=mu>Pick the enemy the item comes from. In battle, the loot shows on that enemy’s card once it is slain (DM only). Set the enemy counts above first so they appear in the list.</div>${ed ? `<div class=r><button class=p data-click=saveE>Save changes</button><button data-click=cancelE>Cancel</button></div>` : `<button class=p data-click=saveE>Save encounter</button>`}</div>` +
    Object.entries(S.enc || {})
      .map(
        ([k, v]) =>
          `<div class=card><div class=r><b>${E(k)}</b><span><button data-click=editE data-k="${E(k)}">Edit</button> <button data-click=delE data-k="${E(k)}">Delete</button></span></div><div class=mu>${v.map((x) => x[1] + '× ' + E(x[0])).join(', ')}${((S.loot || {})[k] || []).length ? ' · 🧰 ' + S.loot[k].length + ' loot' : ''}</div></div>`,
      )
      .join('')
  )
}
function setHP(id) {
  const p = S.party.find((x) => x.id == id),
    v = Math.max(0, Math.min(p.max, Math.floor(+$('#ph' + id).value || 0)))
  p.hp = v
  if (v > 0) p.dead = 0
  if (S.cur)
    S.cur.cs.forEach((x) => {
      if (x.pid == id) {
        x.hp = v
        if (v > 0) {
          x.dead = 0
          x.ok = 0
          x.fl = 0
          x.stab = 0
        }
      }
    })
  sv()
}
function restAll() {
  dlg(
    'Long rest?',
    'Everyone in the party returns to full HP and death saves reset.',
    () => {
      S.party.forEach((p) => {
        p.hp = p.max
        p.dead = 0
      })
      if (S.cur)
        S.cur.cs.forEach((x) => {
          if (x.type == 'pc') {
            x.hp = x.max
            x.dead = 0
            x.ok = 0
            x.fl = 0
            x.stab = 0
            x.temp = 0
          }
        })
      sv()
    },
    'Rest',
  )
}
function party() {
  const on = NETA && ISDM,
    rows = on
      ? S.party
          .map((p) => {
            const u = CL[p.id],
              sh = SH[p.id] || {}
            return `<div class=r><span><b>${E(p.name)}</b> <span class=mu>• ${u ? 'claimed' : 'unclaimed'}${sh.cls ? ' · ' + E(sh.cls) + (sh.lvl ? ' ' + sh.lvl : '') : ''}</span></span><span><button data-click=dmSheet data-arg="${E(p.id)}">Sheet</button>${u ? ` <button data-click=approveSheet data-arg="${E(p.id)}">Approve sheet</button><button data-click=relC data-arg="${E(p.id)}">Release</button>` : ''}</span></div>`
          })
          .join('')
      : ''
  return (
    `<div class=card><h3>Add character</h3><div class=fl><label>Name<input id=pn></label><label>Max HP<input id=pm type=number inputmode=numeric></label><label>AC<input id=pa type=number inputmode=numeric></label><label>Passive Perception<input id=pp type=number inputmode=numeric></label><label>Spell save DC<input id=pd type=number inputmode=numeric></label><label>Speed (ft)<input id=ps type=number inputmode=numeric></label></div><label>Resistances / notes<input id=pr></label><button class=p data-click=addP>Add</button></div>` +
    (S.party.length
      ? `<div class=card><h3>Party health</h3>${S.party
          .map((p) => {
            const h = p.hp == null ? p.max : Math.min(p.hp, p.max),
              f = p.max ? h / p.max : 0
            return `<div style='margin:8px 0'><div class=r><span><b>${E(p.name)}</b> ${p.dead ? '<span class=mu>☠ dead</span>' : ''}</span><span>HP <input type=number inputmode=numeric id=ph${p.id} value=${p.dead ? 0 : h} style='width:64px'> / ${p.max} <button data-click=setHP data-arg="${E(p.id)}">Set</button></span></div><div style='height:8px;background:#0b0c10;border-radius:4px;overflow:hidden'><i style='display:block;height:100%;width:${Math.round(f * 100)}%;background:${col(f)}'></i></div></div>`
          })
          .join(
            '',
          )}<div class=r><button class=p data-click=restAll>Long rest: everyone to full HP</button></div><div class=mu>Current HP carries from fight to fight and updates as you apply damage and healing.</div></div>`
      : '') +
    S.party
      .map((p) => {
        const s = pst(p)
        return `<div class=card><div class=r><span>${avH((S.img || {})[p.name], p.name, 'pc')}<b>${E(p.name)}</b> <span class=mu>${p.max} max HP · AC ${p.ac}</span>${s ? `<div class=mu>${s}</div>` : ''}</span><span><button data-k="${E(p.name)}" data-click=pickImg>📷</button> <button data-click=edP data-arg="${E(p.id)}">Edit</button> <button data-click=rmP data-arg="${E(p.id)}">✕</button></span></div></div>`
      })
      .join('') +
    linksH() +
    (on
      ? `<div class=card><h3>Players &amp; sheets</h3>${rows || '<div class=mu>Add characters first.</div>'}<div class=mu>Players claim a character from their phone. Their sheet stats update your party automatically.</div></div>`
      : '') +
    `<div class=card><h3>Backup</h3><textarea id=bk rows=4 placeholder="Export fills this box; paste a backup here to import"></textarea><div class=r><button data-click=exp>Export JSON</button><button data-click=imp>Import JSON</button></div></div>`
  )
}
function hist() {
  if (!S.battles.length) return `<div class="card mu">No saved battles yet.</div>`
  return [...S.battles]
    .reverse()
    .map((b) => {
      const a = agg([b.log])
      return `<div class=card><div class=r><b>${new Date(b.date).toLocaleDateString()}</b><span class=mu>${b.rounds} rounds · ${b.log.length} events</span></div>${Object.entries(
        a,
      )
        .map(
          ([n, s]) =>
            `<div class=mu>${E(n)}: ${s.dmg} dmg · ${s.heal} healed · ${s.k} kills · ${s.tk} taken · ${s.dn} downed · ${s.ms} missed</div>`,
        )
        .join(
          '',
        )}<div class=r><button data-click=tlog data-arg="${E(b.id)}">${LOGS[b.id] ? 'Hide' : 'Full'} log</button><button data-click=delB data-arg="${E(b.id)}">Delete</button></div>${LOGS[b.id] ? b.log.map((e) => `<pre>R${e.r} ${E(e.src)} → ${E(e.tgt)}: ${e.ty == 'Miss' ? 'missed' : e.ty == 'Death save' ? 'death save: ' + E(e.res || '') : e.amt + ' ' + e.ty}${e.crit ? ' (crit)' : ''}${e.ff ? ' (friendly fire)' : ''}${e.act ? ' · ' + E(e.act) : ''}${e.kill ? ' ☠' : ''}</pre>`).join('') : ''}</div>`
    })
    .join('')
}
function life() {
  const a = agg(S.battles.map((b) => b.log)),
    k = Object.keys(a)
  if (!k.length) return `<div class="card mu">Save a battle to see lifetime stats.</div>`
  return k
    .sort((x, y) => a[y].dmg - a[x].dmg)
    .map((n) => {
      const s = a[n]
      return `<div class=card><b>${E(n)}</b><div class=g><span>Damage: ${s.dmg}</span><span>Healing: ${s.heal}</span><span>Kills: ${s.k}</span><span>Spells cast: ${s.sp}</span><span>Highest hit: ${s.hi}</span><span>Crits: ${s.cr}</span><span>Damage taken: ${s.tk}</span><span>Times downed: ${s.dn}</span><span>Misses: ${s.ms}</span>${s.ff ? `<span>Friendly fire: ${s.ff}</span>` : ''}${s.h + s.ms ? `<span>Hit rate: ${Math.round((100 * s.h) / (s.h + s.ms))}%</span>` : ''}</div><div class=mu>${
        Object.entries(s.by)
          .map(([t, v]) => t + ' ' + v)
          .join(' · ') || 'No damage dealt'
      }</div></div>`
    })
    .join('')
}

function claimUI() {
  const o = PL.filter((x) => !CL[x.id] || CL[x.id] == UID)
  return `<label>Who are you playing?<select data-change=pme><option value=''>Choose your character</option>${o.map((x) => `<option value="${x.id}">${E(x.n)}</option>`).join('')}</select></label>${PL.length ? '' : '<div class=mu>Waiting for the DM to set up the party…</div>'}`
}
function readyH() {
  const rc = P.rc,
    mp = myPid(),
    me = rc.find((x) => x.id == mp),
    pick = mp
      ? `<div class=r><span>Playing <b>${E((rc.find((x) => x.id == mp) || PL.find((x) => x.id == mp) || {}).n || '')}</b></span><button data-click=unclaim>Not me</button></div>`
      : claimUI()
  return `<div class=card style='border-color:#c9a24a;text-align:center'><h3>⚔ Roll for initiative!</h3><div class=mu>The DM has called for initiative.</div></div><div class=card>${pick}<div class=r><input id=pi type=number inputmode=numeric placeholder='Your initiative total' value="${E(PI)}" data-input=initiativeDraft style='flex:1'><button class=p data-click=psub>Submit</button></div>${me && me.ok ? '<div style="color:#3fa34d">✔ Locked in. You can resubmit to change it.</div>' : ''}</div><div class=card><h3>Party</h3>${rc.map((x) => `<div class=r><span>${x.ok ? '<b style="color:#3fa34d">✔</b>' : '<span class=mu>⏳</span>'} ${E(x.n)}</span><span class=mu>${x.ok ? 'Ready' : 'Waiting…'}</span></div>`).join('')}</div>`
}
const waitH = (m) =>
  `<div class=card style='text-align:center;padding:20px 10px'><div style="width:220px;height:220px;margin:0 auto 12px;border-radius:26px;overflow:hidden;background:#fdfbf9;border:3px solid #c9a24a;box-shadow:0 0 24px #8b1a2288"><img src="corgi-run.gif" alt="" width=220 height=220 style="display:block"></div><div class=mu>${m}</div></div>`
function sheetH() {
  if (!NETA)
    return `<div class='card mu'>${NETERR ? E(NETERR) : 'Character sheets need the shared game. Check your connection.'}</div>`
  const pid = myPid()
  if (!pid) return `<div class=card><h3>Your character</h3>${claimUI()}</div>`
  if (!ISDM && !sheetReady)
    return `<div class=card>${sheetError ? 'Ask the DM to approve this sheet, then check access.' : 'Checking sheet access…'} <button data-click=checkAccess>Check access</button>${claimUI()}</div>`
  const s = SH[pid] || {},
    n = (PL.find((x) => x.id == pid) || {}).n || 'Your character'
  return `<div class=card><h3>${E(n)}</h3><div class=mu>Your sheet. The DM can see and edit it, and your stats feed the combat tracker.</div>${sheetFields('player', s)}<div class=r><span class=mu>${E(SHM)}</span><button data-click=unclaim>Switch character</button></div></div>`
}
let PAL = '',
  DEADX = false,
  DSV = null,
  DSC = 0,
  DPOP = 0,
  DPV = null
function myC() {
  const pid = myPid()
  if (!pid || !P || !P.cs) return null
  const n = (PL.find((x) => x.id == pid) || {}).n
  return P.cs.find((c) => c.pc && c.n == n) || null
}
function turnInfo() {
  const A = P.cs.filter((c) => !c.sk),
    i = A.findIndex((c) => c.id == P.turn),
    me = myC()
  let d = null
  if (me && i >= 0) {
    const j = A.findIndex((c) => c.id == me.id)
    if (j >= 0) d = (j - i + A.length) % A.length
  }
  return { A, i, me, d }
}
function paAlert() {
  const t = turnInfo(),
    st = t.d === 0 ? 'up' : t.d === 1 ? 'deck' : ''
  if (st !== PAL) {
    PAL = st
  }
  document.title =
    st == 'up'
      ? "⚔ YOU'RE UP! – Critical Cowboy"
      : st == 'deck'
        ? "🔜 You're on deck – Critical Cowboy"
        : 'Critical Cowboy'
}
function bannerH() {
  const t = turnInfo(),
    cur = t.A[t.i]
  if (!P.turn || !cur) return ''
  if (!t.me)
    return `<div class=ban><small>Open <b style='display:inline;font-size:inherit'>My sheet</b> and choose your character to get “you’re up” alerts.</small></div>`
  const dwn = t.me.hp <= 0
  if (dwn && t.d === 0)
    return `<div class="ban up"><img class=tok src="reaper-run.gif" alt="" data-fallback=skull><b>${t.me.dr == P.round ? 'Death save rolled' : 'Death saving throw'}</b><small>${t.me.dr == P.round ? 'The roll is made. The result stays secret.' : 'Your fate is in the dice. The result stays secret.'}</small></div>`
  if (dwn && t.d === 1)
    return `<div class="ban deck"><b>🔜 You’re on deck</b><small>Your turn is a death saving throw. The result stays secret.</small></div>`
  if (t.d === 0)
    return `<div class="ban up"><b>⚔ YOU’RE UP, ${E(t.me.n)}!</b><small>Round ${P.round} · tell the DM what you do</small></div>`
  if (t.d === 1)
    return `<div class="ban deck"><b>🔜 You’re on deck</b><small>${E(cur.n)} is up now. You’re next, so get ready!</small></div>`
  if (t.d === 2)
    return `<div class=ban><b>Almost up</b><small>${E(cur.n)} is up. You’re 2 turns away.</small></div>`
  if (t.d > 2) return `<div class=ban><b>${E(cur.n)}’s turn</b><small>You’re ${t.d} turns away.</small></div>`
  return `<div class=ban><b>${E(cur.n)}’s turn</b></div>`
}
function meH(me) {
  if (!me) return ''
  const img = (P.im || {})[me.k],
    sx = stt({ hp: me.hp, max: me.max })
  return `<div class="card mec"><div class=me>${img ? `<img src="${img}" alt="">` : `<div class=m0>${E((me.n || '?')[0])}</div>`}<div style='flex:1;min-width:0'><big>${E(me.n)}</big><div class=r><span>HP <b>${me.hp}/${me.max}</b>${me.t ? ` <span class=mu>+${me.t} temp</span>` : ''}</span><span class="st ${sx.replace(' ', '')}">${sx}</span></div>${bar({ hp: me.hp, max: me.max })}<div>${chips(me, 0)}</div></div></div></div>`
}
function deathH() {
  const me = myC()
  if (!me || !me.dd) {
    DEADX = false
    return ''
  }
  if (DEADX) return ''
  return `<div class=dscr><div class=dfl><img src="death-screen-v3.gif" alt="" data-fallback=skull></div><h1>YOU HAVE FALLEN</h1><div class=mu>Rest, ${E(me.n)}. The mists of Barovia claim another soul.</div><button class=p data-click=dismissDeath>Continue watching</button></div>`
}
function battleList() {
  paAlert()
  const t = turnInfo(),
    A = t.A,
    i = Math.max(0, t.i),
    R = A.slice(i).concat(A.slice(0, i)),
    D = P.cs.filter((c) => c.sk),
    M = P.im || {},
    me = t.me,
    row = (c, k, live) => {
      const rs = c.pc ? (c.dd ? 'Dead' : stt({ hp: c.hp, max: c.max })) : c.st,
        mine = me && me.id == c.id,
        tag =
          live && k == 0 && P.turn
            ? `<span class="tg u">UP</span>`
            : live && k == 1 && P.turn
              ? `<span class=tg>ON DECK</span>`
              : ''
      return `<div class="ir ${live && k == 0 && P.turn ? 'cur' : ''} ${mine ? 'mine' : ''} ${live ? '' : 'dn'}">${avH(M[c.k], c.n, c.pc ? 'pc' : 'en') || `<span class="av av0 ${c.pc ? 'pc' : 'en'}">${E((c.n || '?')[0])}</span>`}<div class=nm><div><b>${E(c.n)}</b>${mine ? ' <span class=mu>(you)</span>' : ''}${tag}</div><div>${chips(c, 0)}</div>${!c.pc && live && c.f != null ? `<div class=eb><i style="width:${Math.max(c.f > 0 ? 6 : 0, Math.round(c.f * 100))}%;background:${c.st == 'Healthy' ? '#3fa34d' : c.st == 'Bloodied' ? '#d4a72c' : '#c0392b'}"></i></div>` : ''}</div><span class="st ${rs.replace(' ', '')}">${live ? rs : c.pc ? rs : 'Down'}</span></div>`
    }
  return `${deathH()}${dsvH(me)}${dpopH(me)}${bannerH()}${me ? '<div class=sec>Your character</div>' + meH(me) : ''}<div class=sec>Round ${P.round} · Turn order</div>${pstripH()}<div class=card>${R.map((c, k) => row(c, k, 1)).join('')}${D.map((c) => row(c, 0, 0)).join('')}</div>`
}
const PKV = [
  ['1', 'Full'],
  ['.5', '½'],
  ['2', '×2'],
  ['0', '0'],
]
function pkTog(el) {
  const cb = el.querySelector('.mt2')
  cb.checked = !cb.checked
  el.classList.toggle('on', cb.checked)
}
function pkCyc(tag) {
  const el = tag.closest('.pk'),
    sel = el.querySelector('.mm')
  let i = PKV.findIndex((v) => v[0] == sel.value)
  i = (i + 1) % PKV.length
  sel.value = PKV[i][0]
  tag.textContent = PKV[i][1]
}
function pkAll(t) {
  document.querySelectorAll('.pk').forEach((el) => {
    const on = t === '' ? false : el.classList.contains(t) && !el.classList.contains('dd')
    el.querySelector('.mt2').checked = on
    el.classList.toggle('on', on)
  })
}
function dsvH(me) {
  if (!me || me.dd) {
    DSV = null
    return ''
  }
  const cur = [me.sb || 0, me.hp > 0 ? 1 : 0],
    was = DSV
  DSV = cur
  if (was && (cur[0] > was[0] || (was[1] === 0 && cur[1] === 1))) {
    DSC = Date.now()
    setTimeout(() => {
      DSC = 0
      if (ISPL || mode == 'pl') render()
    }, 6200)
  }
  if (!DSC) return ''
  return `<div class=dscr data-click=dismissSave><img src="death-save.gif" alt="" data-fallback=save><h1>YOU HOLD ON</h1><div class=mu>The dice favor you tonight, ${E(me.n)}.</div></div>`
}
function dpopH(me) {
  const dn = !!(me && me.hp <= 0 && !me.dd),
    was = DPV
  DPV = me ? (dn ? 0 : 1) : null
  if (dn && was === 1) {
    DPOP = Date.now()
    setTimeout(() => {
      DPOP = 0
      if (ISPL || mode == 'pl') render()
    }, 4200)
  }
  if (!DPOP || !dn) return ''
  return `<div class=dpop data-click=dismissDrop><img src="reaper-run.gif" alt="" data-fallback=skull><h1>YOU’RE DOWN</h1><div class=mu>Death saving throws begin on your turn.</div></div>`
}
function statsH() {
  const mp = myPid(),
    n = mp ? (PL.find((x) => x.id == mp) || {}).n : ''
  const L = (P && P.ls) || {}
  if (!P)
    return `<div class="card mu" style='text-align:center;padding:24px'>Stats show up once the DM is sharing the game.</div>`
  const blk = (k, s, me) =>
    `<div class=card${me ? " style='border-color:#c9a24a'" : ''}><b>${E(k)}${me ? ' (you)' : ''}</b><div class=g><span>Damage: ${s.dmg}</span><span>Healing: ${s.heal}</span><span>Kills: ${s.k}</span><span>Spells cast: ${s.sp}</span><span>Highest hit: ${s.hi}</span><span>Crits: ${s.cr}</span><span>Damage taken: ${s.tk}</span><span>Times downed: ${s.dn}</span><span>Misses: ${s.ms}</span>${s.ff ? `<span>Friendly fire: ${s.ff}</span>` : ''}${s.h + s.ms ? `<span>Hit rate: ${Math.round((100 * s.h) / (s.h + s.ms))}%</span>` : ''}</div><div class=mu>${
      Object.entries(s.by || {})
        .map(([t, v]) => t + ' ' + v)
        .join(' · ') || 'No damage dealt yet'
    }</div></div>`
  const ks = Object.keys(L).sort((a, b) => L[b].dmg - L[a].dmg)
  let h = n
    ? L[n]
      ? blk(n, L[n], 1)
      : `<div class="card mu">No stats for ${E(n)} yet. They appear after your first attack, spell or heal.</div>`
    : `<div class=card><h3>Which character are you?</h3>${claimUI()}</div>`
  if (ks.filter((k) => k != n).length)
    h +=
      `<h3 style='margin-top:14px'>Party</h3>` +
      ks
        .filter((k) => k != n)
        .map((k) => blk(k, L[k], 0))
        .join('')
  return (
    h + `<div class=mu style='text-align:center'>Across every battle so far, including the current one.</div>`
  )
}
function player() {
  return (
    playerBase() +
    (shOpen
      ? `<div class=ov data-click=backdrop><div style='width:100%;max-width:420px'>${sheetH()}<div class=r style='justify-content:center'><button class=p data-click=closeSheet>Close</button></div></div></div>`
      : '')
  )
}
function playerBase() {
  const nav = `<div class=r style='justify-content:center;gap:8px'><button class="${pTab == 'b' ? 'p' : ''}" data-click=ptab data-arg="b">Battle${P && P.rc ? ' ❗' : ''}</button><button class="${shOpen ? 'p' : ''}" data-click=openSheet>My sheet</button><button class="${pTab == 't' ? 'p' : ''}" data-click=ptab data-arg="t">My stats</button></div>`
  if (pTab == 't') return nav + statsH()
  if (P && P.rc) return nav + readyH()

  if (!P)
    return (
      nav +
      (NETERR || !window.FB_CONFIG || !GID
        ? `<div class="card mu" style='text-align:center;padding:30px'>${NETERR ? E(NETERR) : !window.FB_CONFIG ? 'Live view isn’t set up in this copy yet.' : 'Create a shared game on the Party tab to use the live view.'}</div>`
        : waitH(NETA ? 'Waiting for the DM to start sharing…' : 'Connecting…'))
    )
  if (!P.victory && !P.none) {
    pdone = false
    delete VAN.p
  }
  const pend =
      P.cs &&
      PP &&
      PP.cs &&
      P.cs.some((c) => !c.pc && c.st == 'Down' && (PP.cs.find((x) => x.id == c.id) || {}).st != 'Down'),
    vhold = pend || (FXI && P.fx && P.fx.id !== FXID) || Math.max(CFXT, FXT) > Date.now()
  if (P.victory && !pdone && !vhold)
    return (
      nav +
      vicH(
        P.victory,
        `<div class=r style='justify-content:center;margin-top:12px'><button class=p data-click=pcont>Continue</button></div>`,
        'p',
      )
    )
  if (P.none || (P.victory && !vhold)) return nav + waitH('Waiting for the next battle…')
  return nav + battleList()
}
function fxEarly() {
  if (!P) return
  if (FXI && P.fx && P.fx.id !== FXID) {
    FXID = P.fx.id
    CFXT = Date.now() + 4000
    critFx(P.fx.k)
  }
  if (GXI && P.gfx && P.gfx.id !== GXID) {
    const g = P.gfx
    GXID = g.id
    CAP = (g.c ? g.c + ' · ' : '') + (g.k == 'hit' ? 'NATURAL 20' : 'NATURAL 1')
    CFXT = Date.now() + 4000
    critFx(g.k)
  }
}
function render() {
  const a = document.activeElement,
    pl = mode == 'pl'
  /* don't redraw under a player who is typing */
  if (pl && a && a.id && a.id.indexOf('sh_') == 0) {
    fxEarly()
    return
  }
  const k = P && P.rc ? JSON.stringify(P.rc) : ''
  if (pl && a && a.id == 'pi' && k === RCK) {
    fxEarly()
    return
  }
  RCK = k
  if (pl && P) {
    if (!GXI) {
      GXI = 1
      GXID = P.gfx ? P.gfx.id : null
    } else if (P.gfx && P.gfx.id !== GXID) {
      GXID = P.gfx.id
      const g = P.gfx
      CAP = g.c
        ? g.c + ' · ' + (g.k == 'hit' ? 'NATURAL 20' : 'NATURAL 1')
        : g.k == 'hit'
          ? 'NATURAL 20'
          : 'NATURAL 1'
      CFXT = Date.now() + 4000
      critFx(g.k)
    }
  }
  if (pl && P && P.cs) {
    let fxk = null
    if (!FXI) {
      FXI = 1
      FXID = P.fx ? P.fx.id : null
    } else if (P.fx && P.fx.id !== FXID) {
      FXID = P.fx.id
      fxk = P.fx.k
      CFXT = Date.now() + 4000
    }
    if (PP && PP.cs) {
      const d = P.cs.filter((c) => {
        const o = !c.pc && c.st == 'Down' && PP.cs.find((x) => x.id == c.id)
        return o && o.st != 'Down'
      })
      if (d.length) slay(d.map((c) => ({ name: c.n })))
    }
    PP = P
    if (fxk) critFx(fxk)
    if (P.victory && !pdone) {
      const r = Math.max(CFXT, FXT) - Date.now()
      if (r > 0) setTimeout(() => render(), r + 80)
    }
  }
  let h =
    header(pl, ISPL, Boolean(share && GID)) +
    (pl ? player() : { combat, prep, party, hist, life }[tab]()) +
    (modal && S.cur && (modal == 'env' || gc(modal)) ? modalH() : '') +
    (pl ? '' : navigation(tab))
  if (info && S.cur && gc(info)) h += infH()
  if (dg) h += dialog(dg)
  if (!pl && S.cur && S.cur.won && !VD[S.cur.id] && Date.now() >= Math.max(CFXT, FXT))
    h += vicH(
      vic(),
      lootBlock() +
        `<div class=r style='justify-content:center;margin-top:12px'><button data-click=vrev>Review battle</button><button class=p data-click=goHome>Save &amp; go home</button></div>`,
      'd' + S.cur.id,
    )
  $('#app').innerHTML = h
  lbR()
}
bindActions({
  click: {
    md: () => md(),
    tg: () => tg(),
    addAll: () => addAll(),
    addEnemy: () => addEn($('#et').value),
    addLoot: () => addLoot(),
    addP: () => addP(),
    addPC: (el) => addPC(el.dataset.arg),
    addT: () => addT(),
    ap: () => ap(),
    approveSheet: (el) => approveSheet(el.dataset.arg),
    backdrop: (el, event) => {
      if (el === event.target) {
        shOpen = false
        render()
      }
    },
    beginB: () => beginB(),
    cancelE: () => cancelE(),
    cancelRC: () => cancelRC(),
    cancelTemplate: () => {
      ET = null
      render()
    },
    cd: (el) => cd(el.dataset.arg),
    cdq: (el) => cdq(el.dataset.arg),
    checkAccess: () => {
      watchMySheet()
      render()
    },
    ci: (el) => ci(el.dataset.arg, Number(el.dataset.extra)),
    closeAlert: (el) => el.closest('#al').remove(),
    closeInfo: () => {
      info = null
      render()
    },
    closeSheet: () => {
      shOpen = false
      render()
    },
    cm: () => cm(),
    cp: (el) => cp(el.dataset.arg),
    criticalFail: () => miss(1),
    cycleTarget: (el) => pkCyc(el),
    delB: (el) => delB(el.dataset.arg),
    delE: (el) => delE(el.dataset.k),
    delImg: (el) => delImg(el.dataset.k),
    delT: (el) => delT(el.dataset.k),
    dgGo: () => dgGo(),
    dgX: () => dgX(),
    dismissDeath: () => {
      DEADX = true
      render()
    },
    dismissDrop: () => {
      DPOP = 0
      render()
    },
    dismissSave: () => {
      DSC = 0
      render()
    },
    dm: (el) => dm(el.dataset.arg),
    dmSheet: (el) => dmSheet(el.dataset.arg),
    ds: (el) => ds(el.dataset.arg, el.dataset.extra),
    dsg: (el) => dsg(el.dataset.arg),
    edP: (el) => edP(el.dataset.arg),
    editE: (el) => editE(el.dataset.k),
    editT: (el) => editT(el.dataset.k),
    endB: () => endB(),
    exp: () => exp(),
    fillLoot: () => fillLoot(),
    flee: (el) => flee(el.dataset.arg),
    gfx: (el) => gfx(el.dataset.arg),
    goHome: () => goHome(),
    gz: () => gz(),
    hn: (el) => hn(el.dataset.arg),
    imp: () => imp(),
    inf: (el) => inf(el.dataset.arg),
    la: (el) => la(el.dataset.arg),
    lbX: (el) => lbX(Number(el.dataset.arg)),
    lootD: () => lootD(),
    lr: (el) => lr(el.dataset.arg),
    miss: () => miss(),
    mkGame: () => mkGame(),
    navigate: (el) => {
      tab = el.dataset.arg
      render()
    },
    newB: (el) => newB(el.dataset.k),
    emptyBattle: () => newB(''),
    nx: () => nx(),
    openSheet: () => {
      shOpen = true
      render()
    },
    pcont: () => pcont(),
    pickImg: (el) => pickImg(el.dataset.k),
    pkAll: (el) => pkAll(el.dataset.arg),
    pkTog: (el) => pkTog(el),
    psub: () => psub(),
    ptab: (el) => ptab(el.dataset.arg),
    relC: (el) => relC(el.dataset.arg),
    restAll: () => restAll(),
    rm: (el) => rm(el.dataset.arg),
    rmP: (el) => rmP(el.dataset.arg),
    rollA: () => rollA(),
    rollE: () => rollE(),
    rtn: (el) => rtn(el.dataset.arg),
    saveE: () => saveE(),
    scrollActor: (el) =>
      document
        .querySelector('[data-cid="' + CSS.escape(el.dataset.arg) + '"]')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    setHP: (el) => setHP(el.dataset.arg),
    startRC: () => startRC(),
    svN: () => svN(),
    th: (el) => th(el.dataset.arg),
    tlog: (el) => tlog(el.dataset.arg),
    unclaim: () => unclaim(),
    undo: () => undo(),
    vrev: () => vrev(),
  },
  change: {
    impF: (el) => impF(el),
    pme: (el) => pme(el.value),
    setD: (el) => setD(el.dataset.arg, el.value),
    setI: (el) => setI(el.dataset.arg, el.value),
    shSave: () => shSave(),
  },
  input: {
    fillT: () => fillT(),
    filterTemplates: (el) => {
      const q = el.value.toLowerCase()
      document
        .querySelectorAll('.tr')
        .forEach((e) => (e.style.display = e.dataset.n.toLowerCase().includes(q) ? '' : 'none'))
    },
    initiativeDraft: (el) => {
      PI = el.value
    },
    lbSel: () => lbSel(),
  },
})
try {
  navigator.storage?.persist?.()
} catch (e) {}
function recovery(raw, mirror) {
  const app = $('#app')
  app.innerHTML =
    '<div class=card><h2>Campaign could not be loaded</h2><p>Storage could not be read or a save uses an unsupported format. No campaign was replaced. Keep these files private. Open a fresh browser profile to import a compatible backup.</p></div>'
  for (const [label, value] of Object.entries({ local: raw, mirror })) {
    if (value == null) continue
    const link = document.createElement('a')
    link.download = 'campaign-' + label + '.json'
    link.href = URL.createObjectURL(new Blob([value], { type: 'application/json' }))
    link.textContent = 'Download ' + label + ' copy'
    app.firstChild.append(link, document.createElement('br'))
  }
}

// Finish both reads before enabling edits or starting the DM listener.
const loaded = ISPL
  ? { state: campaign.emptyCampaign(), timestamp: 0 }
  : await storage.restore(storageKey, IDB).catch(() => ({ blocked: true }))
if (loaded.blocked) recovery(loaded.raw, loaded.mirror)
else {
  replaceCampaign(loaded.state)
  LT = loaded.timestamp
  render()
  netStart()
}
