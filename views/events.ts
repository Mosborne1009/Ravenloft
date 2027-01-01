// Route only registered actions. Values in campaign data never become executable expressions.
type Action = (element: HTMLElement, event: Event) => void
type Handlers = Record<string, Action>

export function bindActions(handlers: Record<'click' | 'input' | 'change', Handlers>) {
  for (const [type, actions] of Object.entries(handlers)) {
    document.addEventListener(type, (event) => {
      if (!(event.target instanceof Element)) return
      const element = event.target.closest<HTMLElement>(`[data-${type}]`)
      const name = element?.dataset[type]
      if (element && name && Object.hasOwn(actions, name)) actions[name](element, event)
    })
  }
  // Image errors do not bubble.
  document.addEventListener(
    'error',
    (event) => {
      const image = event.target
      if (!(image instanceof HTMLImageElement)) return
      const kind = image.dataset.fallback
      if (!kind) return
      if (kind === 'remove') return image.remove()
      const icon = document.createElement('div')
      if (kind === 'large') icon.style.fontSize = '80px'
      else icon.className = 'skl'
      icon.textContent = kind === 'save' ? '🙏' : '☠'
      image.replaceWith(icon)
    },
    true,
  )
}
