export const multipliers = [
  ['1', 'Full'],
  ['.5', '½'],
  ['2', '×2'],
  ['0', '0'],
]

export function togglePreference(el: HTMLElement) {
  const cb = el.querySelector<HTMLInputElement>('.mt2')!
  cb.checked = !cb.checked
  el.classList.toggle('on', cb.checked)
}

export function cyclePreference(tag: HTMLElement) {
  const el = tag.closest('.pk')!,
    sel = el.querySelector<HTMLSelectElement>('.mm')!
  let i = multipliers.findIndex((v) => v[0] == sel.value)
  i = (i + 1) % multipliers.length
  sel.value = multipliers[i][0]
  tag.textContent = multipliers[i][1]
}

export function setPreferences(t: string) {
  document.querySelectorAll('.pk').forEach((el) => {
    const on = t === '' ? false : el.classList.contains(t) && !el.classList.contains('dd')
    el.querySelector<HTMLInputElement>('.mt2')!.checked = on
    el.classList.toggle('on', on)
  })
}
