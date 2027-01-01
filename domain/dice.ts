// Each signed term is either a constant or a group of dice, such as 2d6+3-d4.
export function parseAmount(input: string, random = Math.random) {
  const expression = String(input || '')
    .toLowerCase()
    .replace(/\s/g, '')
  let total = 0
  for (const term of expression.match(/[+-]?[^+-]+/g) || []) {
    const sign = term.startsWith('-') ? -1 : 1
    const value = term.replace(/^[+-]/, '')
    const dice = value.match(/^(\d*)d(\d+)$/)
    if (dice) {
      const count = Number(dice[1] || 1)
      const sides = Number(dice[2])
      for (let roll = 0; roll < count; roll++) total += sign * (1 + Math.floor(random() * sides))
    } else if (/^\d+$/.test(value)) total += sign * Number(value)
  }
  return Math.max(0, total)
}
