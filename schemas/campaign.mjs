// Unversioned JSON is version 0. Keep extra fields, including custom campaign data.
export const schemaVersion = 1

function requireShape(valid) {
  if (!valid) throw new Error('Invalid campaign data')
}

const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value) => typeof value === 'string' && value.length > 0
const id = (value) => (text(value) || Number.isSafeInteger(value)) && /^[\w-]+$/.test(value)
const list = (value, valid) => Array.isArray(value) && value.every(valid)
const dictionary = (value, valid) => record(value) && Object.values(value).every(valid)
const named = (value) => record(value) && text(value.n)
const numeric = (value) =>
  Number.isFinite(value) || (text(value) && value.trim() !== '' && Number.isFinite(Number(value)))

function uniqueRows(rows) {
  const seen = new Set()
  requireShape(Array.isArray(rows))
  for (const row of rows) {
    requireShape(record(row) && id(row.id) && !seen.has(String(row.id)))
    seen.add(String(row.id))
  }
}

function checkLog(log) {
  requireShape(
    list(
      log,
      (event) =>
        record(event) &&
        text(event.ty) &&
        typeof event.src === 'string' &&
        typeof event.tgt === 'string' &&
        Number.isFinite(event.amt) &&
        (event.act == null || typeof event.act === 'string'),
    ),
  )
}

function checkLibrary(state) {
  requireShape(dictionary(state.tpl, (row) => Array.isArray(row) && numeric(row[0]) && numeric(row[1])))
  requireShape(
    dictionary(state.enc, (rows) =>
      list(rows, (row) => Array.isArray(row) && text(row[0]) && numeric(row[1])),
    ),
  )
  if (state.loot != null) requireShape(dictionary(state.loot, (rows) => list(rows, named)))
  if (state.img != null) requireShape(dictionary(state.img, (value) => typeof value === 'string'))
}

function upgradeLegacy(input) {
  const state = {
    ...input,
    schemaVersion,
    tpl: input.tpl ?? {},
    enc: input.enc ?? {},
    cur: input.cur ?? null,
  }
  if (record(state.cur) && Array.isArray(state.cur.cs)) {
    state.cur = {
      turn: null,
      ...state.cur,
      cs: state.cur.cs.map((actor) => ({ temp: 0, init: 0, conds: [], ...actor })),
    }
  }
  return state
}

export function migrateCampaign(input) {
  requireShape(record(input))
  const version = Object.hasOwn(input, 'schemaVersion') ? input.schemaVersion : 0
  if (version !== 0 && version !== schemaVersion) throw new Error('Unsupported campaign version')
  const state = version === 0 ? upgradeLegacy(input) : input
  checkLibrary(state)
  uniqueRows(state.party)
  for (const member of state.party) {
    requireShape(text(member.name) && numeric(member.max) && (member.hp == null || numeric(member.hp)))
  }
  uniqueRows(state.battles)
  for (const battle of state.battles) checkLog(battle.log)

  const current = state.cur
  if (current !== null) {
    requireShape(
      record(current) &&
        id(current.id) &&
        Number.isInteger(current.round) &&
        current.round >= 1 &&
        (current.turn == null || id(current.turn)),
    )
    uniqueRows(current.cs)
    for (const actor of current.cs) {
      requireShape(text(actor.name) && ['pc', 'en'].includes(actor.type))
      requireShape([actor.max, actor.hp, actor.temp, actor.init].every(numeric))
      requireShape(list(actor.conds, (effect) => named(effect) && (effect.d == null || numeric(effect.d))))
      if (actor.loot != null) requireShape(list(actor.loot, named))
    }
    if (current.spare != null) requireShape(list(current.spare, named))
    checkLog(current.log)
  }
  return state
}

export const parseCampaign = (json) => migrateCampaign(JSON.parse(json))
export const emptyCampaign = () => migrateCampaign({ party: [], battles: [] })

export function mergeLibrary(state, json) {
  const data = JSON.parse(json)
  requireShape(
    record(data) && record(data.monsters ?? {}) && record(data.enc ?? {}) && record(data.loot ?? {}),
  )
  const tpl = { ...state.tpl }
  let count = 0
  for (const [name, row] of Object.entries(data.monsters ?? {})) {
    requireShape(Array.isArray(row) && numeric(row[0]) && row[0] > 0)
    tpl[name] = [+row[0], +row[1] || 10, +row[2] || 0, row[3] || '']
    count++
  }
  const next = { ...state, tpl, enc: { ...state.enc, ...data.enc } }
  if (data.loot) next.loot = { ...state.loot, ...data.loot }
  checkLibrary(next)
  return { next, count: count + Object.keys(data.enc ?? {}).length }
}
