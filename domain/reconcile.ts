import type { Battle, Party } from './model.ts'

// Run before recording undo history or publishing either view of the battle.
export function reconcileBattle(battle: Battle, party: Party) {
  const concentrating = new Set(
    battle.cs
      .filter(
        (actor) =>
          actor.hp > 0 &&
          !actor.dead &&
          !actor.fled &&
          actor.conds.some((effect) => effect.n === 'Concentrating'),
      )
      .map((actor) => actor.id),
  )
  for (const actor of battle.cs) {
    if (actor.type === 'pc' && actor.pid) {
      const member = party.find((member) => member.id == actor.pid)
      if (member) {
        member.hp = actor.hp
        member.dead = actor.dead ? 1 : 0
      }
    }
    actor.conds = actor.conds.filter(
      (effect) =>
        (!effect.cc || concentrating.has(effect.cc)) &&
        !(effect.n === 'Concentrating' && (actor.hp <= 0 || actor.dead)),
    )
  }
  const enemies = battle.cs.filter((actor) => actor.type === 'en')
  battle.won = enemies.length > 0 && enemies.every((enemy) => enemy.hp <= 0 || enemy.fled)
}
