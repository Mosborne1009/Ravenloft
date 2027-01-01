import { escapeText } from './text.ts'

// The body is form markup supplied by the calling view.
export function dialog({ t, b, f, ok }: { t: string; b: string; f?: () => void; ok: string }) {
  const cancel = f ? '<button data-click=dgX>Cancel</button>' : ''
  return `<div class=ov><div class=card role="dialog" aria-modal="true" aria-labelledby="dialog-title">
    <h3 id="dialog-title">${escapeText(t)}</h3>${b}
    <div class=r><button class=p data-click=dgGo>${escapeText(ok)}</button>${cancel}</div>
  </div></div>`
}

export function showAlert(message: string) {
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class=ov id=al><div class=card role=alertdialog>
    <p>${escapeText(message)}</p><button class=p data-click=closeAlert>OK</button>
  </div></div>`,
  )
}
