import { AC } from './actions.ts'

export const ITEMS: Record<string,string> = {
  "Potion of Healing": "Drink to regain 2d4+2 HP.",
  "Potion of Greater Healing": "Drink to regain 4d4+4 HP.",
  "Potion of Superior Healing": "Drink to regain 8d4+8 HP.",
  "Potion of Supreme Healing": "Drink to regain 10d4+20 HP.",
  "Potion of Fire Resistance": "Resistance to fire damage for 1 hour.",
  "Potion of Invisibility": "Invisible for 1 hour, ends early if you attack or cast a spell.",
  "Potion of Speed": "Hasted for 1 minute.",
  "Antitoxin": "Advantage on saves against poison for 1 hour.",
  "Holy Water": "Thrown flask: 2d6 radiant damage to a fiend or undead it splashes.",
  "Alchemist’s Fire": "Thrown flask: 1d4 fire damage each turn until put out (Dex DC 10).",
  "Acid Vial": "Thrown: 2d6 acid damage on a hit.",
  "Healer’s Kit": "10 uses. Stabilize a creature at 0 HP without a check.",
  "Silvered Weapon": "Counts as silvered against creatures resistant to nonmagical weapons, like werewolves.",
  "Holy Symbol": "Spellcasting focus for clerics and paladins.",
  "Bag of Holding": "Holds up to 500 lb in an extradimensional space; weighs 15 lb.",
  "Cloak of Protection": "+1 AC and +1 to saving throws. Requires attunement.",
  "Ring of Protection": "+1 AC and +1 to saving throws. Requires attunement.",
  "Cloak of Elvenkind": "Advantage on Stealth; others have disadvantage on Perception checks to see you. Requires attunement.",
  "Cloak of Displacement": "Attackers have disadvantage against you until you take damage. Requires attunement.",
  "Boots of Elvenkind": "Your steps make no sound. Advantage on Stealth checks that rely on moving silently.",
  "Gauntlets of Ogre Power": "Strength becomes 19. Requires attunement.",
  "Headband of Intellect": "Intelligence becomes 19. Requires attunement.",
  "Amulet of Health": "Constitution becomes 19. Requires attunement.",
  "Goggles of Night": "Darkvision out to 60 ft (or extends existing darkvision by 60 ft).",
  "Ring of Resistance": "Resistance to one damage type, set by its gem. Requires attunement.",
  "Wand of Magic Missiles": "7 charges, regains some at dawn. Each charge casts Magic Missile; spend more for extra darts.",
  "Wand of Fireballs": "7 charges, regains some at dawn. Spend 3 charges to cast Fireball (DC 15); more charges raise the level.",
  "Flame Tongue": "Command word ignites the blade: +2d6 fire damage on hits. Requires attunement.",
  "Gold Pieces": "Coins. Put the amount in the name, like “120 gp”.",
  "Gemstone": "A valuable gem. Put its worth in the name."
}

export const LL = Object.keys(ITEMS).concat(Object.values(AC).filter(a => a.s).map(a => 'Scroll of ' + a.n))
