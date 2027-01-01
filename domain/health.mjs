export const fraction = actor => actor.max ? actor.hp / actor.max : 0

export function status(actor) {
  if (actor.fled) return 'Fled'
  const hp = fraction(actor)
  return hp > 0.5 ? 'Healthy' : hp > 0.25 ? 'Bloodied' : hp > 0 ? 'Near death' : 'Down'
}

export function deathSave(actor, roll, round) {
  const changes = {}
  if (roll == 's' || roll == '20') {
    changes.ok = (actor.ok || 0) + (roll == '20' ? 2 : 1)
    if (changes.ok >= 3) changes.stab = 1
  } else {
    changes.fl = (actor.fl || 0) + (roll == '1' ? 2 : 1)
    if (changes.fl >= 3) changes.dead = 1
  }
  const label = roll == 's' ? 'Success' : roll == 'f' ? 'Failure'
    : roll == '20' ? 'Natural 20 (two successes)' : 'Natural 1 (two failures)'
  changes.dr = round
  changes.dl = label + (actor.dead || changes.dead ? ' – dead'
    : actor.stab || changes.stab ? ' – stable' : '')
  return {
    changes,
    entry: { r: round, src: actor.name, tgt: actor.name, amt: 0, ty: 'Death save', res: changes.dl }
  }
}

// Return only changed fields so the caller can preserve combatant identity.
export function resolveHit(target, { amount, type, multiplier = 1, critical, action }) {
  if (type === 'Healing') {
    if (target.dead) {
      if (!/revivify|raise dead|resurrection|reincarnat/i.test(action)) return { needsRevival: true }
      const hp = Math.max(1, Math.min(target.max, amount || 1))
      return { amount, kill: false, changes: { dead: 0, fl: 0, ok: 0, stab: 0, hp } }
    }
    const hp = Math.min(target.max, target.hp + amount)
    const changes = hp > 0 ? { hp, ok: 0, fl: 0, stab: 0 } : { hp }
    return { amount, kill: false, changes }
  }

  if (target.dead) return null
  const damage = Math.floor(amount * multiplier)
  const absorbed = Math.min(target.temp, damage)
  const remaining = damage - absorbed
  const hp = Math.max(0, target.hp - remaining)
  const changes = { temp: target.temp - absorbed, hp }
  if (target.hp == 0 && remaining > 0 && target.type === 'pc') {
    changes.fl = (target.fl || 0) + (critical ? 2 : 1)
    if (changes.fl >= 3) changes.dead = 1
  }
  // Concentration and statistics use damage before temporary HP absorption.
  const concentrating = damage > 0 && target.conds.some(effect => /concentrat/i.test(effect.n))
  const dc = concentrating ? Math.min(30, Math.max(10, Math.floor(damage / 2))) : null
  return { changes, amount: damage, kill: target.hp > 0 && hp === 0, dc }
}
