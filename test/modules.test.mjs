import { reconcileBattle } from '../domain/reconcile.ts'
import { readFileSync } from 'node:fs'
import { dirname, resolve, relative } from 'node:path'
import ts from 'typescript'
import { expect, test } from 'vitest'
import { parseAmount } from '../domain/dice.ts'

test('the application import graph has no circular dependencies', () => {
  const visited = new Set()
  function visit(file, path) {
    if (path.includes(file)) throw new Error([...path, file].map((f) => relative('.', f)).join(' -> '))
    if (visited.has(file)) return
    const source = readFileSync(file, 'utf8')
    const { importedFiles } = ts.preProcessFile(source)
    for (const { fileName } of importedFiles) {
      if (fileName.startsWith('.') && fileName.endsWith('.ts'))
        visit(resolve(dirname(file), fileName), [...path, file])
    }
    visited.add(file)
  }
  visit(resolve('src/main.ts'), [])
  expect(visited.has(resolve('src/render.ts'))).toBe(true)
})

test('amounts support signed dice terms, modifiers and a zero floor', () => {
  expect(parseAmount('2D6 + 3 - d4', () => 0.5)).toBe(8)
  expect(parseAmount('1d8 - 20', () => 0)).toBe(0)
  expect(parseAmount(' 17 ')).toBe(17)
  expect(parseAmount('')).toBe(0)
})

test('saving a battle reconciles party HP, concentration and victory together', () => {
  const party = [{ id: 'hero', hp: 9 }]
  const caster = { type: 'pc', id: 'a', pid: 'hero', hp: 0, conds: [{ n: 'Concentrating' }] }
  const enemy = { type: 'en', id: 'b', hp: 1, fled: true, conds: [{ n: 'Held', cc: 'a' }, { n: 'Poisoned' }] }
  const battle = { cs: [caster, enemy] }
  reconcileBattle(battle, party)
  expect(party[0]).toEqual({ id: 'hero', hp: 0, dead: 0 })
  expect(caster.conds).toEqual([])
  expect(enemy.conds).toEqual([{ n: 'Poisoned' }])
  expect(battle.won).toBe(true)
  battle.cs = [caster]
  reconcileBattle(battle, party)
  expect(battle.won).toBe(false)
})
