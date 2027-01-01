// Playwright's characterization tests predate module scope. Install their
// bindings only in disposable builds, never in the published application.
export const readOnly = [
  'S',
  'sv',
  'ds',
  'gc',
  'dm',
  '$',
  'gz',
  'ap',
  'agg',
  'srt',
  'setI',
  'nx',
  'FX',
  'undo',
  'render',
  'exp',
  'imp',
  'dgGo',
  'startRC',
  'beginB',
  'fxEarly',
  'T',
  'TPL',
  'ib',
  'PFO',
  'EN',
  'SPL',
  'SPF',
  'HNT',
  'nk',
  'ITEMS',
  'LL',
  'LT',
  'IDB',
  'UN',
  'dg',
  'dmSync',
  'NETA',
  'DEV',
  'PL',
  'claim',
  'CL',
  'watchMySheet',
  'SH',
  'myPid',
  'sheetError',
  'unclaim',
  'nb',
  'addAll',
]
export const writable = ['P', 'tab', 'FXI', 'FXID']

export function browserBindings() {
  const properties = [...readOnly, ...writable].map((name) => {
    const set = writable.includes(name) ? `, set: value => { ${name} = value }` : ''
    return `${name}: { get: () => ${name}${set} }`
  })
  return `Object.defineProperties(window, { snap: { value: () => visibility.snapshot(S.cur,S.party) }, ${properties.join(',')}, __browserFixture: { value: true } })`
}
