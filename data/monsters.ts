// Templates contain [max HP, armor class]. Campaign overrides stay in the app.

export const TPL: Record<string,[number,number]> = {
  "Zombie": [22,8],
  "Wolf": [11,13],
  "Dire Wolf": [37,14],
  "Skeleton": [13,13],
  "Ghoul": [22,12],
  "Strahd Zombie": [22,8],
  "Vampire Spawn": [82,15],
  "Werewolf": [58,11],
  "Strahd von Zarovich": [144,16],
  "Swarm of Bats": [22,12],
  "Barovian Witch": [22,10],
  "Animated Armor": [33,18],
  "Bandit": [11,12],
  "Doru": [27,12]
}

export const ENC: Record<string,[string,number][]> = {

}

// Monster features and initiative bonuses.

export const PF: Record<string,{t?:string,lr?:number,la?:number,lair?:boolean}> = {
  "Zombie": {"t":"Undead Fortitude: when reduced to 0 HP, Con save DC 5 + damage taken (not vs radiant or a crit) to drop to 1 HP instead. Slam +3, 1d6+1 bludgeoning."},
  "Wolf": {"t":"Pack Tactics: advantage on attacks if an ally is adjacent to the target. Bite +4, 1d6+2 piercing; Str DC 11 or knocked prone."},
  "Dire Wolf": {"t":"Pack Tactics. Bite +5, 2d6+3 piercing; Str DC 13 or knocked prone."},
  "Skeleton": {"t":"Vulnerable to bludgeoning; immune to poison. Shortsword or shortbow +4, 1d6+2."},
  "Ghoul": {"t":"Claws +4, 2d4+2 slashing: Con DC 10 or paralyzed for 1 minute (elves and undead are immune); repeats the save at the end of each of its turns. Bite +2, 2d6+2 piercing."},
  "Vampire Spawn": {"t":"Two attacks per turn. Claws +6, 2d4+3 slashing (can grapple instead of damage). Bite +6, 1d6+3 piercing plus 2d6 necrotic on a grappled, restrained, or incapacitated target; it heals that much and the target’s max HP drops by the necrotic damage. Regenerates 10 HP per turn, but not in sunlight, running water, or after radiant damage. Sunlight and running water hurt it."},
  "Werewolf": {"t":"Immune to nonmagical, non-silvered weapon damage. Bite (wolf or hybrid form): Con DC 12 or cursed with lycanthropy."},
  "Swarm of Bats": {"t":"Resistant to bludgeoning, piercing, slashing. Flies, no opportunity attacks, senses by echolocation. Bites +4, 2d4 piercing (1d4 at half HP or less)."},
  "Animated Armor": {"t":"Looks like inert armor until it moves. Antimagic Susceptibility: incapacitated in an antimagic field. Two slams +4, 1d6+2 bludgeoning."},
  "Bandit": {"t":"Scimitar +3, 1d6+1. Light crossbow +3, 1d8+1."},
  "Strahd von Zarovich": {"t":"Legendary Resistance and legendary actions; lair actions on initiative 20 in his lair. Charm, bite, and spellcasting details: check your book and add them in notes.","lr":3,"la":3,"lair":true},
  "Strahd Zombie": {"t":"Not in the SRD. Add your own notes."},
  "Barovian Witch": {"t":"Not in the SRD. Add your own notes."},
  "Doru": {"t":"Placeholder stats. Add your own notes."}
}

export const IB: Record<string,number> = {
  "Zombie": -2,
  "Wolf": 2,
  "Dire Wolf": 2,
  "Skeleton": 2,
  "Ghoul": 2,
  "Strahd Zombie": -2,
  "Vampire Spawn": 3,
  "Werewolf": 1,
  "Strahd von Zarovich": 4,
  "Swarm of Bats": 2,
  "Barovian Witch": 0,
  "Animated Armor": 0,
  "Bandit": 1,
  "Doru": 0
}
