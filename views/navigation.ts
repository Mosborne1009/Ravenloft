const tabs = {
  combat: 'Combat',
  prep: 'Prep',
  party: 'Party',
  hist: 'History',
  life: 'Stats',
}
export type Tab = keyof typeof tabs

export function navigation(active: Tab) {
  const buttons = Object.entries(tabs).map(
    ([key, label]) =>
      `<button class="${active === key ? 'on' : ''}" data-click="navigate" data-arg="${key}" aria-current="${active === key ? 'page' : 'false'}">${label}</button>`,
  )
  return `<nav class="tabs" aria-label="Campaign">${buttons.join('')}</nav>`
}

export function header(player: boolean, playerOnly: boolean, sharing: boolean) {
  const share = player ? '' : `<button data-click="tg">${sharing ? '● Sharing' : 'Share live'}</button> `
  const mode =
    player && playerOnly ? '' : `<button data-click="md">${player ? 'DM view' : 'Player view'}</button>`
  return `<div class=r><h1><img src="logo-96.png" alt="" class="brand">Critical Cowboy</h1><span>${share}${mode}</span></div>`
}
