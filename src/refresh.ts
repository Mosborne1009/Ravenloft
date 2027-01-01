// Controllers may request a redraw without importing the view tree.
let draw: () => void

export function setRenderer(renderer: () => void) {
  draw = renderer
}

export function refresh() {
  draw()
}
