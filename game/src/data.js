// SKYLEDGER — all game content as data: heroes, cards, relics, potions,
// enemies, events, acts. Pure data + tiny constructors; the engine in
// engine.js interprets every effect key used here, so a card is fully
// described by its fx / upFx tables and its two text lines.
//
// Effect keys the engine understands (fx and upFx share the vocabulary):
//   dmg, hits, aoe        damage (aoe = that damage to every enemy)
//   block, plating        block now / block gained every turn
//   str, dex              permanent Strength / Dexterity for the combat
//   vuln, weak, venom     stacks applied to the target (or all with aoeDebuff)
//   draw, discard         draw cards / discard that many random hand cards
//   energy                gain energy this turn
//   thorns                attackers take this much back, per hit
//   heal, gold, maxhp     restore HP / gain gold / raise max HP
//   copy                  add a copy of a random other hand card
//   echo                  add a copy of this card to your hand (cost 0)
//   purge                 clear your Weak/Vulnerable/Venom
//   selfDmg               lose HP (ignores block) as a cost
//   exhaust, retain       card leaves the combat / stays in hand at turn end
//   xcost                 cost "X": spend all energy, repeat fx X times
//   perCardPlayed         bonus damage per card already played this turn
//   perVenom              bonus damage per Venom stack on the target
//   blockAsDmg            deal damage equal to your current Block
//   doubleVenom           double the target's Venom stacks
//   doubleBlock           double your current Block

function C(id, name, cost, type, rarity, hero, text, fx, upText, upFx, flags) {
  return Object.assign(
    { id, name, cost, type, rarity, hero, text, fx, upText, upFx }, flags || {});
}

export const HEROES = [
  {
    id: 'captain', name: 'Aurelia Vane', title: 'The Sky Captain', icon: '🧭',
    hp: 72, color: '#e4572e', accent: '#f2a541',
    blurb: 'Combo fencer of the trade winds. Chains cheap attacks, banks energy, and finishes with a flourish.',
    synergy: 'Combo · energy · multi-hit',
    relic: 'brass-compass',
    deck: ['cutlass', 'cutlass', 'cutlass', 'cutlass', 'parry', 'parry', 'parry', 'parry', 'tailwind', 'riposte'],
  },
  {
    id: 'alchemist', name: 'Veska Morrow', title: 'The Cloud Alchemist', icon: '⚗️',
    hp: 64, color: '#0f7a6d', accent: '#57b8a2',
    blurb: 'Distils storm-venom in a kettle hat. Poisons everything, draws half her deck, and watches it melt.',
    synergy: 'Venom · draw · discard',
    relic: 'venom-vial',
    deck: ['venom-dart', 'venom-dart', 'venom-dart', 'venom-dart', 'mist-veil', 'mist-veil', 'mist-veil', 'mist-veil', 'catalyst', 'quick-study'],
  },
  {
    id: 'warden', name: 'Bram Ironroot', title: 'The Sky Warden', icon: '🛡️',
    hp: 84, color: '#31517d', accent: '#7fa6c9',
    blurb: 'A lighthouse keeper in plate. Grows plating and thorns until attackers break themselves on him.',
    synergy: 'Plating · thorns · block-as-damage',
    relic: 'ironwood-aegis',
    deck: ['maul', 'maul', 'maul', 'maul', 'bulwark', 'bulwark', 'bulwark', 'bulwark', 'rooted', 'spiked-wall'],
  },
];

export const CARDS = [
  // ---- starters (2 per hero, the rest of each starting deck is shared-ish) --
  C('cutlass', 'Cutlass Slash', 1, 'attack', 'starter', 'captain',
    'Deal 6 damage.', { dmg: 6 },
    'Deal 9 damage.', { dmg: 9 }),
  C('parry', 'Parry', 1, 'skill', 'starter', 'captain',
    'Gain 5 Block.', { block: 5 },
    'Gain 8 Block.', { block: 8 }),
  C('tailwind', 'Tailwind', 0, 'skill', 'starter', 'captain',
    'Gain 1 Energy. Draw 1 card.', { energy: 1, draw: 1 },
    'Gain 1 Energy. Draw 2 cards.', { energy: 1, draw: 2 }, { exhaust: true }),
  C('riposte', 'Riposte', 1, 'attack', 'starter', 'captain',
    'Deal 5 damage. Gain 4 Block.', { dmg: 5, block: 4 },
    'Deal 8 damage. Gain 6 Block.', { dmg: 8, block: 6 }),
  C('venom-dart', 'Venom Dart', 1, 'attack', 'starter', 'alchemist',
    'Deal 4 damage. Apply 3 Venom.', { dmg: 4, venom: 3 },
    'Deal 6 damage. Apply 5 Venom.', { dmg: 6, venom: 5 }),
  C('mist-veil', 'Mist Veil', 1, 'skill', 'starter', 'alchemist',
    'Gain 5 Block.', { block: 5 },
    'Gain 8 Block.', { block: 8 }),
  C('catalyst', 'Catalyst', 1, 'skill', 'starter', 'alchemist',
    'Double the target’s Venom.', { doubleVenom: true },
    'Double the target’s Venom. Draw 1.', { doubleVenom: true, draw: 1 }),
  C('quick-study', 'Quick Study', 0, 'skill', 'starter', 'alchemist',
    'Draw 2 cards. Discard 1.', { draw: 2, discard: 1 },
    'Draw 3 cards. Discard 1.', { draw: 3, discard: 1 }),
  C('maul', 'Harbour Maul', 1, 'attack', 'starter', 'warden',
    'Deal 7 damage.', { dmg: 7 },
    'Deal 10 damage.', { dmg: 10 }),
  C('bulwark', 'Bulwark', 1, 'skill', 'starter', 'warden',
    'Gain 6 Block.', { block: 6 },
    'Gain 9 Block.', { block: 9 }),
  C('rooted', 'Rooted', 1, 'power', 'starter', 'warden',
    'Gain 2 Plating.', { plating: 2 },
    'Gain 3 Plating.', { plating: 3 }),
  C('spiked-wall', 'Spiked Wall', 1, 'skill', 'starter', 'warden',
    'Gain 5 Block and 3 Thorns.', { block: 5, thorns: 3 },
    'Gain 7 Block and 5 Thorns.', { block: 7, thorns: 5 }),

  // ---- common: shared ------------------------------------------------------
  C('ledger-strike', 'Ledger Strike', 1, 'attack', 'common', 'any',
    'Deal 8 damage.', { dmg: 8 },
    'Deal 11 damage.', { dmg: 11 }),
  C('paper-shield', 'Paper Shield', 1, 'skill', 'common', 'any',
    'Gain 7 Block.', { block: 7 },
    'Gain 10 Block.', { block: 10 }),
  C('ballast-drop', 'Ballast Drop', 2, 'attack', 'common', 'any',
    'Deal 14 damage.', { dmg: 14 },
    'Deal 18 damage.', { dmg: 18 }),
  C('gust-step', 'Gust Step', 1, 'skill', 'common', 'any',
    'Gain 4 Block. Draw 1 card.', { block: 4, draw: 1 },
    'Gain 6 Block. Draw 1 card.', { block: 6, draw: 1 }),
  C('ink-bomb', 'Ink Bomb', 1, 'attack', 'common', 'any',
    'Deal 5 damage to ALL enemies. Apply 1 Weak to all.', { aoe: 5, weak: 1, aoeDebuff: true },
    'Deal 8 damage to ALL enemies. Apply 1 Weak to all.', { aoe: 8, weak: 1, aoeDebuff: true }),
  C('second-wind', 'Second Wind', 1, 'skill', 'common', 'any',
    'Heal 4 HP.', { heal: 4 },
    'Heal 7 HP.', { heal: 7 }, { exhaust: true }),
  C('coin-toss', 'Coin Toss', 0, 'attack', 'common', 'any',
    'Deal 3 damage. Gain 6 gold.', { dmg: 3, gold: 6 },
    'Deal 5 damage. Gain 10 gold.', { dmg: 5, gold: 10 }, { exhaust: true }),
  C('brace', 'Brace for Weather', 2, 'skill', 'common', 'any',
    'Gain 13 Block.', { block: 13 },
    'Gain 17 Block.', { block: 17 }),
  C('flare-shot', 'Flare Shot', 1, 'attack', 'common', 'any',
    'Deal 6 damage. Apply 2 Vulnerable.', { dmg: 6, vuln: 2 },
    'Deal 9 damage. Apply 2 Vulnerable.', { dmg: 9, vuln: 2 }),
  C('knotwork', 'Knotwork', 1, 'skill', 'common', 'any',
    'Apply 2 Weak.', { weak: 2 },
    'Apply 3 Weak.', { weak: 3 }),

  // ---- common: captain -----------------------------------------------------
  C('double-cut', 'Double Cut', 1, 'attack', 'common', 'captain',
    'Deal 4 damage twice.', { dmg: 4, hits: 2 },
    'Deal 6 damage twice.', { dmg: 6, hits: 2 }),
  C('boarding-hook', 'Boarding Hook', 1, 'attack', 'common', 'captain',
    'Deal 7 damage. Draw 1 card.', { dmg: 7, draw: 1 },
    'Deal 10 damage. Draw 1 card.', { dmg: 10, draw: 1 }),
  C('sail-cloth', 'Sailcloth Guard', 0, 'skill', 'common', 'captain',
    'Gain 4 Block.', { block: 4 },
    'Gain 7 Block.', { block: 7 }),
  C('showboat', 'Showboat', 1, 'skill', 'common', 'captain',
    'Gain 1 Energy. Draw 1 card.', { energy: 1, draw: 1 },
    'Gain 2 Energy. Draw 1 card.', { energy: 2, draw: 1 }, { exhaust: true }),

  // ---- common: alchemist ---------------------------------------------------
  C('acid-rain', 'Acid Rain', 1, 'skill', 'common', 'alchemist',
    'Apply 3 Venom to ALL enemies.', { venom: 3, aoeDebuff: true },
    'Apply 5 Venom to ALL enemies.', { venom: 5, aoeDebuff: true }),
  C('fume-flask', 'Fume Flask', 1, 'attack', 'common', 'alchemist',
    'Deal 5 damage. Apply 2 Weak.', { dmg: 5, weak: 2 },
    'Deal 8 damage. Apply 3 Weak.', { dmg: 8, weak: 3 }),
  C('sift', 'Sift the Clouds', 1, 'skill', 'common', 'alchemist',
    'Draw 3 cards. Discard 2.', { draw: 3, discard: 2 },
    'Draw 4 cards. Discard 2.', { draw: 4, discard: 2 }),
  C('antidote', 'Antidote', 0, 'skill', 'common', 'alchemist',
    'Clear your debuffs. Heal 3 HP.', { purge: true, heal: 3 },
    'Clear your debuffs. Heal 6 HP.', { purge: true, heal: 6 }, { exhaust: true }),

  // ---- common: warden ------------------------------------------------------
  C('shield-bash', 'Shield Bash', 1, 'attack', 'common', 'warden',
    'Deal 5 damage. Gain 5 Block.', { dmg: 5, block: 5 },
    'Deal 8 damage. Gain 8 Block.', { dmg: 8, block: 8 }),
  C('iron-stance', 'Iron Stance', 1, 'skill', 'common', 'warden',
    'Gain 8 Block.', { block: 8 },
    'Gain 11 Block.', { block: 11 }),
  C('thorn-mail', 'Thorn Mail', 1, 'power', 'common', 'warden',
    'Gain 4 Thorns.', { thorns: 4 },
    'Gain 6 Thorns.', { thorns: 6 }),
  C('anchor-chain', 'Anchor Chain', 2, 'attack', 'common', 'warden',
    'Deal 12 damage. Apply 1 Weak.', { dmg: 12, weak: 1 },
    'Deal 16 damage. Apply 2 Weak.', { dmg: 16, weak: 2 }),

  // ---- uncommon: shared ----------------------------------------------------
  C('broadside', 'Broadside', 2, 'attack', 'uncommon', 'any',
    'Deal 9 damage to ALL enemies.', { aoe: 9 },
    'Deal 13 damage to ALL enemies.', { aoe: 13 }),
  C('cartographer', 'Cartographer’s Eye', 1, 'power', 'uncommon', 'any',
    'Draw 1 extra card each turn.', { drawPerTurn: 1 },
    'Draw 1 extra card each turn. Draw 2 now.', { drawPerTurn: 1, draw: 2 }),
  C('muscle-tonic', 'Muscle Tonic', 1, 'power', 'uncommon', 'any',
    'Gain 2 Strength.', { str: 2 },
    'Gain 3 Strength.', { str: 3 }),
  C('feather-boots', 'Feather Boots', 1, 'power', 'uncommon', 'any',
    'Gain 2 Dexterity.', { dex: 2 },
    'Gain 3 Dexterity.', { dex: 3 }),
  C('sky-anchor', 'Sky Anchor', 2, 'skill', 'uncommon', 'any',
    'Gain 10 Block and 2 Plating.', { block: 10, plating: 2 },
    'Gain 14 Block and 3 Plating.', { block: 14, plating: 3 }),
  C('exposed-flank', 'Exposed Flank', 1, 'skill', 'uncommon', 'any',
    'Apply 3 Vulnerable.', { vuln: 3 },
    'Apply 4 Vulnerable.', { vuln: 4 }),
  C('barter', 'Hard Barter', 1, 'skill', 'uncommon', 'any',
    'Gain 25 gold. Draw 1 card.', { gold: 25, draw: 1 },
    'Gain 40 gold. Draw 1 card.', { gold: 40, draw: 1 }, { exhaust: true }),
  C('field-dressing', 'Field Dressing', 2, 'skill', 'uncommon', 'any',
    'Heal 10 HP.', { heal: 10 },
    'Heal 15 HP.', { heal: 15 }, { exhaust: true }),
  C('echo-page', 'Echo Page', 1, 'skill', 'uncommon', 'any',
    'Add a copy of a random card in your hand to your hand.', { copy: 1 },
    'Add 2 copies of random cards in your hand to your hand.', { copy: 2 }, { exhaust: true }),
  C('storm-lantern', 'Storm Lantern', 2, 'power', 'uncommon', 'any',
    'At the start of your turn, gain 1 Energy.', { energyPerTurn: 1 },
    'At the start of your turn, gain 1 Energy. Draw 1 now.', { energyPerTurn: 1, draw: 1 }),

  // ---- uncommon: captain ---------------------------------------------------
  C('flurry', 'Flurry of Sails', 1, 'attack', 'uncommon', 'captain',
    'Deal 3 damage 3 times.', { dmg: 3, hits: 3 },
    'Deal 4 damage 3 times.', { dmg: 4, hits: 3 }),
  C('grand-finale', 'Grand Finale', 2, 'attack', 'uncommon', 'captain',
    'Deal 6 damage, +3 per card played this turn.', { dmg: 6, perCardPlayed: 3 },
    'Deal 9 damage, +4 per card played this turn.', { dmg: 9, perCardPlayed: 4 }),
  C('duellist', 'Duellist’s Pride', 1, 'power', 'uncommon', 'captain',
    'Gain 2 Strength. Retain.', { str: 2 },
    'Gain 3 Strength. Retain.', { str: 3 }, { retain: true }),
  C('crosswind', 'Crosswind Cut', 1, 'attack', 'uncommon', 'captain',
    'Deal 8 damage to ALL enemies.', { aoe: 8 },
    'Deal 11 damage to ALL enemies.', { aoe: 11 }),
  C('momentum', 'Momentum', 0, 'skill', 'uncommon', 'captain',
    'Draw 2 cards.', { draw: 2 },
    'Draw 3 cards.', { draw: 3 }, { exhaust: true }),

  // ---- uncommon: alchemist -------------------------------------------------
  C('venom-coat', 'Venom Coat', 1, 'power', 'uncommon', 'alchemist',
    'Your attacks apply 1 Venom.', { venomOnAttack: 1 },
    'Your attacks apply 2 Venom.', { venomOnAttack: 2 }),
  C('noxious-bloom', 'Noxious Bloom', 2, 'skill', 'uncommon', 'alchemist',
    'Apply 6 Venom to ALL enemies.', { venom: 6, aoeDebuff: true },
    'Apply 9 Venom to ALL enemies.', { venom: 9, aoeDebuff: true }),
  C('distill', 'Distill', 1, 'skill', 'uncommon', 'alchemist',
    'Draw 2 cards. Gain 1 Energy.', { draw: 2, energy: 1 },
    'Draw 3 cards. Gain 1 Energy.', { draw: 3, energy: 1 }, { exhaust: true }),
  C('corrosive-touch', 'Corrosive Touch', 1, 'attack', 'uncommon', 'alchemist',
    'Deal 4 damage, +1 per Venom on the target.', { dmg: 4, perVenom: 1 },
    'Deal 6 damage, +2 per Venom on the target.', { dmg: 6, perVenom: 2 }),
  C('backdraft', 'Backdraft', 2, 'attack', 'uncommon', 'alchemist',
    'Deal 16 damage. Draw 1 card.', { dmg: 16, draw: 1 },
    'Deal 22 damage. Draw 1 card.', { dmg: 22, draw: 1 }),

  // ---- uncommon: warden ----------------------------------------------------
  C('rampart', 'Rampart', 2, 'skill', 'uncommon', 'warden',
    'Double your Block.', { doubleBlock: true },
    'Double your Block. Draw 1 card.', { doubleBlock: true, draw: 1 }),
  C('body-slam', 'Rampart Slam', 1, 'attack', 'uncommon', 'warden',
    'Deal damage equal to your Block.', { blockAsDmg: true },
    'Deal damage equal to your Block. Gain 4 Block.', { blockAsDmg: true, block: 4 }),
  C('bramble-heart', 'Bramble Heart', 1, 'power', 'uncommon', 'warden',
    'Gain 3 Plating and 2 Thorns.', { plating: 3, thorns: 2 },
    'Gain 4 Plating and 3 Thorns.', { plating: 4, thorns: 3 }),
  C('taunt', 'Lighthouse Taunt', 1, 'skill', 'uncommon', 'warden',
    'Gain 9 Block. Apply 2 Weak to ALL enemies.', { block: 9, weak: 2, aoeDebuff: true },
    'Gain 13 Block. Apply 2 Weak to ALL enemies.', { block: 13, weak: 2, aoeDebuff: true }),
  C('quake-step', 'Quake Step', 2, 'attack', 'uncommon', 'warden',
    'Deal 11 damage to ALL enemies. Gain 6 Block.', { aoe: 11, block: 6 },
    'Deal 15 damage to ALL enemies. Gain 8 Block.', { aoe: 15, block: 8 }),

  // ---- rare: shared --------------------------------------------------------
  C('skyfall', 'Skyfall', 3, 'attack', 'rare', 'any',
    'Deal 24 damage to ALL enemies.', { aoe: 24 },
    'Deal 32 damage to ALL enemies.', { aoe: 32 }),
  C('golden-ledger', 'The Golden Ledger', 2, 'power', 'rare', 'any',
    'Gain 2 Strength, 2 Dexterity. Draw 1 extra each turn.', { str: 2, dex: 2, drawPerTurn: 1 },
    'Gain 3 Strength, 3 Dexterity. Draw 1 extra each turn.', { str: 3, dex: 3, drawPerTurn: 1 }),
  C('phoenix-feather', 'Phoenix Feather', 1, 'skill', 'rare', 'any',
    'Heal 14 HP. Raise max HP by 4.', { heal: 14, maxhp: 4 },
    'Heal 20 HP. Raise max HP by 6.', { heal: 20, maxhp: 6 }, { exhaust: true }),
  C('time-ledger', 'Time Ledger', 0, 'skill', 'rare', 'any',
    'Gain 2 Energy. Draw 2 cards.', { energy: 2, draw: 2 },
    'Gain 3 Energy. Draw 3 cards.', { energy: 3, draw: 3 }, { exhaust: true }),
  C('mirror-page', 'Mirror Page', 2, 'skill', 'rare', 'any',
    'Add a 0-cost copy of this card to your hand. Draw 2.', { echo: true, draw: 2 },
    'Add a 0-cost copy of this card to your hand. Draw 3.', { echo: true, draw: 3 }, { exhaust: true }),
  C('tempest', 'Tempest X', 0, 'attack', 'rare', 'any',
    'X cost: deal 5 damage X times.', { dmg: 5, hits: 1, xcost: true },
    'X cost: deal 7 damage X times.', { dmg: 7, hits: 1, xcost: true }, { xcost: true }),

  // ---- rare: captain -------------------------------------------------------
  C('blade-dance', 'Blade Dance', 2, 'attack', 'rare', 'captain',
    'Deal 5 damage 4 times.', { dmg: 5, hits: 4 },
    'Deal 7 damage 4 times.', { dmg: 7, hits: 4 }),
  C('admiral-order', 'Admiral’s Order', 2, 'power', 'rare', 'captain',
    'Gain 1 Energy and draw 1 extra each turn.', { energyPerTurn: 1, drawPerTurn: 1 },
    'Gain 1 Energy and draw 2 extra each turn.', { energyPerTurn: 1, drawPerTurn: 2 }),
  C('sky-piercer', 'Sky Piercer', 2, 'attack', 'rare', 'captain',
    'Deal 18 damage. Apply 3 Vulnerable.', { dmg: 18, vuln: 3 },
    'Deal 26 damage. Apply 3 Vulnerable.', { dmg: 26, vuln: 3 }),
  C('encore', 'Encore', 1, 'skill', 'rare', 'captain',
    'Add a copy of every other card in your hand to your hand.', { copyAll: true },
    'Add a copy of every other card in your hand. Draw 1.', { copyAll: true, draw: 1 }, { exhaust: true }),

  // ---- rare: alchemist -----------------------------------------------------
  C('grand-elixir', 'Grand Elixir', 2, 'skill', 'rare', 'alchemist',
    'Apply 10 Venom to ALL enemies. Draw 2.', { venom: 10, aoeDebuff: true, draw: 2 },
    'Apply 14 Venom to ALL enemies. Draw 2.', { venom: 14, aoeDebuff: true, draw: 2 }),
  C('meltdown', 'Meltdown', 2, 'attack', 'rare', 'alchemist',
    'Deal 10 damage, +2 per Venom on the target.', { dmg: 10, perVenom: 2 },
    'Deal 14 damage, +3 per Venom on the target.', { dmg: 14, perVenom: 3 }),
  C('perpetual-still', 'Perpetual Still', 2, 'power', 'rare', 'alchemist',
    'Venom ticks for +2. Draw 1 extra each turn.', { venomTickBonus: 2, drawPerTurn: 1 },
    'Venom ticks for +3. Draw 1 extra each turn.', { venomTickBonus: 3, drawPerTurn: 1 }),
  C('bottled-storm', 'Bottled Storm', 1, 'attack', 'rare', 'alchemist',
    'Deal 9 damage to ALL enemies. Apply 4 Venom to all.', { aoe: 9, venom: 4, aoeDebuff: true },
    'Deal 13 damage to ALL enemies. Apply 6 Venom to all.', { aoe: 13, venom: 6, aoeDebuff: true }),

  // ---- rare: warden --------------------------------------------------------
  C('living-fortress', 'Living Fortress', 3, 'power', 'rare', 'warden',
    'Gain 5 Plating, 5 Thorns, 2 Dexterity.', { plating: 5, thorns: 5, dex: 2 },
    'Gain 7 Plating, 7 Thorns, 3 Dexterity.', { plating: 7, thorns: 7, dex: 3 }),
  C('avalanche', 'Avalanche Ledger', 3, 'attack', 'rare', 'warden',
    'Deal 30 damage. Gain 10 Block.', { dmg: 30, block: 10 },
    'Deal 42 damage. Gain 14 Block.', { dmg: 42, block: 14 }),
  C('unbreakable', 'Unbreakable', 2, 'power', 'rare', 'warden',
    'Your Block no longer expires. Gain 8 Block.', { retainBlock: true, block: 8 },
    'Your Block no longer expires. Gain 14 Block.', { retainBlock: true, block: 14 }),
  C('thorn-crown', 'Thorn Crown', 2, 'power', 'rare', 'warden',
    'Gain 8 Thorns. Heal 6 HP.', { thorns: 8, heal: 6 },
    'Gain 12 Thorns. Heal 10 HP.', { thorns: 12, heal: 10 }),
];

// Curse / status cards that events and enemies can shuffle into the deck.
// They are not part of the 72-card reward pool.
export const CURSES = [
  C('debt-note', 'Debt Note', 99, 'curse', 'curse', 'any',
    'Unplayable. At end of turn, lose 2 gold.', { curseGold: 2 },
    'Unplayable.', {}),
  C('wet-page', 'Wet Page', 99, 'curse', 'curse', 'any',
    'Unplayable. Retain.', {},
    'Unplayable.', {}, { retain: true }),
  C('static-cling', 'Static Cling', 1, 'curse', 'curse', 'any',
    'Take 3 damage. Exhaust.', { selfDmg: 3 },
    'Take 3 damage.', { selfDmg: 3 }, { exhaust: true }),
];

export const CARD_BY_ID = {};
for (const c of CARDS.concat(CURSES)) CARD_BY_ID[c.id] = c;

// ------------------------------------------------------------------ relics
// Hook vocabulary read by engine.relicStats(): startBlock, startPlating,
// startThorns, startStr, startDex, firstTurnEnergy, energyPerTurn,
// drawPerTurn, healAfterCombat, healAfterElite, goldBonus (fraction),
// shopDiscount (fraction), maxHp, potionSlots, venomBonus (extra Venom
// whenever you apply it), venomTickBonus, dmgBonus (per attack hit),
// retainBlock, startVulnAll, startWeakAll, cardRewardExtra, restHealBonus,
// energyEvery3 (1 Energy every 3rd turn), drawOnKill, thornsBonus.
function R(id, name, icon, text, hooks) { return { id, name, icon, text, hooks }; }

export const RELICS = [
  R('brass-compass', 'Brass Compass', '🧭', 'Gain 1 Energy on the first turn of each combat.', { firstTurnEnergy: 1 }),
  R('venom-vial', 'Venom Vial', '🧪', 'Whenever you apply Venom, apply 1 extra.', { venomBonus: 1 }),
  R('ironwood-aegis', 'Ironwood Aegis', '🪵', 'Start each combat with 3 Plating.', { startPlating: 3 }),
  R('kite-silk', 'Kite Silk', '🪁', 'Start each combat with 8 Block.', { startBlock: 8 }),
  R('storm-bell', 'Storm Bell', '🔔', 'Gain 1 Energy every 3rd turn.', { energyEvery3: true }),
  R('ledger-lens', 'Ledger Lens', '🔍', 'Draw 1 extra card each turn.', { drawPerTurn: 1 }),
  R('anchor-charm', 'Anchor Charm', '⚓', 'Start each combat with 2 Strength.', { startStr: 2 }),
  R('feather-quill', 'Feather Quill', '🪶', 'Start each combat with 2 Dexterity.', { startDex: 2 }),
  R('coral-crown', 'Coral Crown', '🪸', 'Heal 6 HP after each combat.', { healAfterCombat: 6 }),
  R('gilded-abacus', 'Gilded Abacus', '🧮', 'Gain 25% more gold.', { goldBonus: 0.25 }),
  R('merchant-seal', 'Merchant’s Seal', '🪙', 'Shop prices are 20% lower.', { shopDiscount: 0.2 }),
  R('heart-of-oak', 'Heart of Oak', '🌳', 'Raise max HP by 12.', { maxHp: 12 }),
  R('potion-belt', 'Potion Belt', '🎒', 'Gain 2 extra potion slots.', { potionSlots: 2 }),
  R('briar-band', 'Briar Band', '🌹', 'Start each combat with 4 Thorns.', { startThorns: 4 }),
  R('tide-stone', 'Tide Stone', '🌊', 'Your Block no longer expires at turn start.', { retainBlock: true }),
  R('cracked-lantern', 'Cracked Lantern', '🏮', 'All enemies start combat with 2 Vulnerable.', { startVulnAll: 2 }),
  R('fog-horn', 'Fog Horn', '📯', 'All enemies start combat with 2 Weak.', { startWeakAll: 2 }),
  R('extra-page', 'Extra Page', '📄', 'Card rewards offer 1 extra choice.', { cardRewardExtra: 1 }),
  R('warm-blanket', 'Warm Blanket', '🧶', 'Resting heals 15 extra HP.', { restHealBonus: 15 }),
  R('vulture-feather', 'Vulture Feather', '🦅', 'Draw 1 card whenever an enemy dies.', { drawOnKill: true }),
  R('ember-heart', 'Ember Heart', '🔥', 'Your attacks deal 1 extra damage per hit.', { dmgBonus: 1 }),
  R('frost-seal', 'Frost Seal', '❄️', 'Venom ticks for 1 extra damage.', { venomTickBonus: 1 }),
  R('captain-hat', 'Captain’s Hat', '🎩', 'Gain 1 Energy each turn. (Boss relic)', { energyPerTurn: 1 }),
  R('sky-whale-tooth', 'Sky-Whale Tooth', '🐋', 'Raise max HP by 20. Heal 20.', { maxHp: 20 }),
  R('thorn-diadem', 'Thorn Diadem', '👑', 'Thorns deal 2 extra damage.', { thornsBonus: 2 }),
  R('second-compass', 'Second Compass', '🧲', 'Start each combat with 12 Block and 1 Strength.', { startBlock: 12, startStr: 1 }),
  R('alchemist-still', 'Pocket Still', '🍶', 'Whenever you apply Venom, apply 2 extra.', { venomBonus: 2 }),
  R('warden-bell', 'Warden’s Bell', '🛎️', 'Start each combat with 4 Plating and 3 Thorns.', { startPlating: 4, startThorns: 3 }),
  R('elite-trophy', 'Elite Trophy', '🏆', 'Heal 15 HP after defeating an elite or boss.', { healAfterElite: 15 }),
  R('phoenix-egg', 'Phoenix Egg', '🥚', 'Once per run, survive a fatal blow at 1 HP.', { revive: true }),
  R('star-chart', 'Star Chart', '✨', 'Draw 2 extra cards on the first turn.', { firstTurnDraw: 2 }),
  R('golden-key', 'Golden Key', '🗝️', 'Treasure rooms also grant a relic choice of 2.', { treasureRelicChoice: true }),
];
export const RELIC_BY_ID = {};
for (const r of RELICS) RELIC_BY_ID[r.id] = r;

// ----------------------------------------------------------------- potions
function P(id, name, icon, text, fx) { return { id, name, icon, text, fx }; }
export const POTIONS = [
  P('heal-potion', 'Skyberry Draught', '🍓', 'Heal 12 HP.', { heal: 12 }),
  P('energy-potion', 'Lightning in a Bottle', '⚡', 'Gain 2 Energy.', { energy: 2 }),
  P('str-potion', 'Giant’s Tea', '🍵', 'Gain 2 Strength.', { str: 2 }),
  P('dex-potion', 'Feather Ale', '🍺', 'Gain 2 Dexterity.', { dex: 2 }),
  P('block-potion', 'Stone Soup', '🍲', 'Gain 12 Block.', { block: 12 }),
  P('venom-potion', 'Venom Bomb', '💣', 'Apply 8 Venom to ALL enemies.', { venom: 8, aoeDebuff: true }),
  P('draw-potion', 'Ink of Recall', '🖋️', 'Draw 3 cards.', { draw: 3 }),
  P('thorn-potion', 'Briar Brew', '🌵', 'Gain 6 Thorns.', { thorns: 6 }),
  P('fire-potion', 'Sunfire Flask', '☀️', 'Deal 20 damage to ALL enemies.', { aoe: 20 }),
  P('purge-potion', 'Clearwater', '💧', 'Clear debuffs. Heal 5 HP.', { purge: true, heal: 5 }),
];
export const POTION_BY_ID = {};
for (const p of POTIONS) POTION_BY_ID[p.id] = p;

// -------------------------------------------------------------------- acts
export const ACTS = [
  { id: 1, name: 'Act I · The Paper Isles', sub: 'Ledger-kites and toll-keepers above a sea of cloud',
    sky: ['#fdf3d8', '#f7dfae', '#bfe3dd'], ink: '#5b4326', accent: '#e4572e' },
  { id: 2, name: 'Act II · The Coral Reefs', sub: 'Floating reefs where the sky-whales graze',
    sky: ['#e6f6ef', '#bfe8d8', '#8fd0c2'], ink: '#14532d', accent: '#0f7a6d' },
  { id: 3, name: 'Act III · The Ember Foundries', sub: 'Forge-islands chained over a river of sparks',
    sky: ['#fdeeda', '#f6cfa5', '#e8a37c'], ink: '#6b2d12', accent: '#c2410c' },
  { id: 4, name: 'Act IV · The Crown of Winds', sub: 'The Auditor’s court, where every debt comes due',
    sky: ['#eef0fb', '#d6dcf5', '#aebbe8'], ink: '#27335f', accent: '#4f46e5' },
];

// ----------------------------------------------------------------- enemies
// moves: attack {dmg,hits} · block {amt} · buff {str} · debuff {weak|vuln}
//        venom {stacks on player} · summon {id} · drain {dmg,heal} ·
//        charge (next attack doubled) · curse (shuffle a curse into deck)
function E(id, name, icon, act, tier, hp, moves) { return { id, name, icon, act, tier, hp, moves }; }

export const ENEMIES = [
  // Act I — the Paper Isles
  E('toll-gull', 'Toll Gull', '🐦', 1, 'normal', [26, 32], [
    { kind: 'attack', dmg: 6, label: 'Peck' }, { kind: 'attack', dmg: 4, hits: 2, label: 'Double Peck' },
    { kind: 'debuff', weak: 1, label: 'Screech' }]),
  E('paper-golem', 'Paper Golem', '📜', 1, 'normal', [34, 42], [
    { kind: 'attack', dmg: 8, label: 'Fold Slam' }, { kind: 'block', amt: 8, label: 'Refold' },
    { kind: 'attack', dmg: 11, label: 'Heavy Crease' }]),
  E('kite-bandit', 'Kite Bandit', '🪁', 1, 'normal', [28, 34], [
    { kind: 'attack', dmg: 7, label: 'Slash' }, { kind: 'buff', str: 2, label: 'Catch Wind' },
    { kind: 'attack', dmg: 5, hits: 2, label: 'Twin Strings' }]),
  E('ink-squid', 'Ink Squid', '🦑', 1, 'normal', [30, 38], [
    { kind: 'attack', dmg: 6, label: 'Ink Jet' }, { kind: 'debuff', vuln: 2, label: 'Blind' },
    { kind: 'attack', dmg: 9, label: 'Tentacle' }]),
  E('ledger-mite', 'Ledger Mite', '🐜', 1, 'normal', [22, 28], [
    { kind: 'attack', dmg: 5, label: 'Nibble' }, { kind: 'summon', id: 'ledger-mite', label: 'Call Kin' },
    { kind: 'attack', dmg: 7, label: 'Bite' }]),
  E('cloud-sheep', 'Storm Sheep', '🐑', 1, 'normal', [36, 44], [
    { kind: 'attack', dmg: 9, label: 'Static Ram' }, { kind: 'charge', label: 'Charge Wool' },
    { kind: 'attack', dmg: 7, label: 'Headbutt' }]),
  E('customs-owl', 'Customs Owl', '🦉', 1, 'elite', [68, 78], [
    { kind: 'attack', dmg: 10, label: 'Stamp Down' }, { kind: 'debuff', weak: 2, label: 'Audit' },
    { kind: 'attack', dmg: 6, hits: 3, label: 'Triple Stamp' }, { kind: 'buff', str: 2, label: 'Raise Tariff' }]),
  E('balloon-brute', 'Balloon Brute', '🎈', 1, 'elite', [82, 92], [
    { kind: 'attack', dmg: 13, label: 'Sandbag' }, { kind: 'block', amt: 12, label: 'Inflate' },
    { kind: 'attack', dmg: 8, hits: 2, label: 'Double Drop' }]),
  E('tollmaster', 'The Tollmaster', '🧾', 1, 'boss', [118, 118], [
    { kind: 'attack', dmg: 12, label: 'Exact Change' }, { kind: 'curse', label: 'Issue Debt Note' },
    { kind: 'attack', dmg: 7, hits: 3, label: 'Count the Coins' }, { kind: 'buff', str: 2, label: 'Raise the Toll' },
    { kind: 'block', amt: 14, label: 'Ledger Shield' }]),

  // Act II — the Coral Reefs
  E('reef-eel', 'Reef Eel', '🐍', 2, 'normal', [42, 50], [
    { kind: 'attack', dmg: 9, label: 'Shock Bite' }, { kind: 'venom', stacks: 3, label: 'Sting' },
    { kind: 'attack', dmg: 6, hits: 2, label: 'Coil Strike' }]),
  E('coral-knight', 'Coral Knight', '🦀', 2, 'normal', [52, 60], [
    { kind: 'attack', dmg: 11, label: 'Pincer' }, { kind: 'block', amt: 12, label: 'Shell Up' },
    { kind: 'attack', dmg: 14, label: 'Crush' }]),
  E('jelly-drifter', 'Jelly Drifter', '🪼', 2, 'normal', [38, 46], [
    { kind: 'venom', stacks: 4, label: 'Drift Sting' }, { kind: 'attack', dmg: 8, label: 'Pulse' },
    { kind: 'debuff', weak: 2, label: 'Numb' }]),
  E('sky-whale-calf', 'Sky-Whale Calf', '🐋', 2, 'normal', [58, 68], [
    { kind: 'attack', dmg: 13, label: 'Tail Sweep' }, { kind: 'charge', label: 'Deep Breath' },
    { kind: 'attack', dmg: 10, label: 'Song Slam' }]),
  E('barnacle-swarm', 'Barnacle Swarm', '🐚', 2, 'normal', [34, 42], [
    { kind: 'attack', dmg: 5, hits: 3, label: 'Scrape' }, { kind: 'buff', str: 2, label: 'Grow' },
    { kind: 'attack', dmg: 10, label: 'Clamp' }]),
  E('pearl-thief', 'Pearl Thief', '🦪', 2, 'normal', [44, 52], [
    { kind: 'attack', dmg: 10, label: 'Shiv' }, { kind: 'debuff', vuln: 2, label: 'Distract' },
    { kind: 'drain', dmg: 8, heal: 8, label: 'Steal Vigour' }]),
  E('reef-matriarch', 'Reef Matriarch', '🐙', 2, 'elite', [104, 116], [
    { kind: 'attack', dmg: 8, hits: 3, label: 'Eight Arms' }, { kind: 'summon', id: 'jelly-drifter', label: 'Release Young' },
    { kind: 'venom', stacks: 5, label: 'Ink Venom' }, { kind: 'attack', dmg: 16, label: 'Constrict' }]),
  E('tide-serpent', 'Tide Serpent', '🌊', 2, 'elite', [96, 108], [
    { kind: 'attack', dmg: 15, label: 'Wave Crash' }, { kind: 'charge', label: 'Gather Tide' },
    { kind: 'attack', dmg: 9, hits: 2, label: 'Twin Currents' }, { kind: 'debuff', weak: 2, label: 'Undertow' }]),
  E('coral-queen', 'The Coral Queen', '👑', 2, 'boss', [178, 178], [
    { kind: 'attack', dmg: 15, label: 'Royal Pincer' }, { kind: 'summon', id: 'coral-knight', label: 'Summon Guard' },
    { kind: 'attack', dmg: 9, hits: 3, label: 'Reef Barrage' }, { kind: 'buff', str: 2, label: 'Crown Glow' },
    { kind: 'venom', stacks: 5, label: 'Queen’s Kiss' }]),

  // Act III — the Ember Foundries
  E('cinder-imp', 'Cinder Imp', '👺', 3, 'normal', [52, 62], [
    { kind: 'attack', dmg: 11, label: 'Ember Toss' }, { kind: 'attack', dmg: 6, hits: 3, label: 'Spark Shower' },
    { kind: 'buff', str: 3, label: 'Stoke' }]),
  E('forge-golem', 'Forge Golem', '🔩', 3, 'normal', [72, 84], [
    { kind: 'attack', dmg: 16, label: 'Hammerfall' }, { kind: 'block', amt: 16, label: 'Quench' },
    { kind: 'charge', label: 'Heat Up' }]),
  E('ash-harpy', 'Ash Harpy', '🦅', 3, 'normal', [56, 66], [
    { kind: 'attack', dmg: 8, hits: 2, label: 'Talons' }, { kind: 'debuff', vuln: 2, label: 'Ash Cloud' },
    { kind: 'attack', dmg: 15, label: 'Dive' }]),
  E('slag-hound', 'Slag Hound', '🐺', 3, 'normal', [60, 70], [
    { kind: 'attack', dmg: 13, label: 'Molten Bite' }, { kind: 'venom', stacks: 4, label: 'Slag Drool' },
    { kind: 'attack', dmg: 9, hits: 2, label: 'Snap Snap' }]),
  E('bellows-bat', 'Bellows Bat', '🦇', 3, 'normal', [48, 58], [
    { kind: 'attack', dmg: 10, label: 'Gust Bite' }, { kind: 'debuff', weak: 2, label: 'Soot Screech' },
    { kind: 'drain', dmg: 10, heal: 10, label: 'Drink Heat' }]),
  E('chain-wraith', 'Chain Wraith', '⛓️', 3, 'normal', [64, 74], [
    { kind: 'attack', dmg: 14, label: 'Chain Lash' }, { kind: 'curse', label: 'Bind a Debt' },
    { kind: 'attack', dmg: 8, hits: 2, label: 'Double Chain' }]),
  E('furnace-knight', 'Furnace Knight', '♨️', 3, 'elite', [138, 152], [
    { kind: 'attack', dmg: 18, label: 'Brand' }, { kind: 'block', amt: 18, label: 'Iron Door' },
    { kind: 'attack', dmg: 10, hits: 3, label: 'Forge Tempo' }, { kind: 'buff', str: 3, label: 'Overheat' }]),
  E('ember-dragon', 'Ember Dragon', '🐉', 3, 'elite', [128, 142], [
    { kind: 'attack', dmg: 12, hits: 2, label: 'Wing Buffet' }, { kind: 'charge', label: 'Inhale' },
    { kind: 'venom', stacks: 6, label: 'Sulphur Breath' }, { kind: 'attack', dmg: 20, label: 'Tail Sweep' }]),
  E('foundry-master', 'The Foundry Master', '🏭', 3, 'boss', [238, 238], [
    { kind: 'attack', dmg: 19, label: 'Pour the Crucible' }, { kind: 'summon', id: 'cinder-imp', label: 'Call Apprentices' },
    { kind: 'attack', dmg: 11, hits: 3, label: 'Hammer Chorus' }, { kind: 'buff', str: 3, label: 'Feed the Furnace' },
    { kind: 'block', amt: 20, label: 'Slag Wall' }]),

  // Act IV — the Crown of Winds
  E('wind-herald', 'Wind Herald', '🌬️', 4, 'normal', [74, 86], [
    { kind: 'attack', dmg: 15, label: 'Gale Cut' }, { kind: 'debuff', weak: 2, label: 'Headwind' },
    { kind: 'attack', dmg: 9, hits: 3, label: 'Three Gusts' }]),
  E('star-auditor', 'Star Auditor', '🔭', 4, 'normal', [80, 92], [
    { kind: 'attack', dmg: 16, label: 'Red Ink' }, { kind: 'curse', label: 'File a Debt' },
    { kind: 'debuff', vuln: 3, label: 'Expose Error' }]),
  E('crown-guard', 'Crown Guard', '💂', 4, 'normal', [92, 104], [
    { kind: 'attack', dmg: 17, label: 'Halberd' }, { kind: 'block', amt: 18, label: 'Shield Wall' },
    { kind: 'attack', dmg: 12, hits: 2, label: 'Drill Strike' }]),
  E('tempest-monk', 'Tempest Monk', '🧘', 4, 'normal', [78, 90], [
    { kind: 'attack', dmg: 8, hits: 3, label: 'Palm Storm' }, { kind: 'buff', str: 3, label: 'Meditate' },
    { kind: 'drain', dmg: 12, heal: 12, label: 'Steal Breath' }]),
  E('gilded-sphinx', 'Gilded Sphinx', '🦁', 4, 'normal', [96, 108], [
    { kind: 'attack', dmg: 18, label: 'Riddle’s Price' }, { kind: 'debuff', weak: 2, label: 'Hard Question' },
    { kind: 'charge', label: 'Ponder' }]),
  E('debt-collector', 'Debt Collector', '💼', 4, 'normal', [84, 96], [
    { kind: 'attack', dmg: 15, label: 'Collect' }, { kind: 'drain', dmg: 12, heal: 12, label: 'Garnish' },
    { kind: 'curse', label: 'Compound Interest' }]),
  E('storm-inquisitor', 'Storm Inquisitor', '⚖️', 4, 'elite', [172, 188], [
    { kind: 'attack', dmg: 20, label: 'Verdict' }, { kind: 'debuff', vuln: 3, label: 'Cross-Examine' },
    { kind: 'attack', dmg: 12, hits: 3, label: 'Sentence' }, { kind: 'buff', str: 3, label: 'Raise the Stakes' }]),
  E('crown-chimera', 'Crown Chimera', '🦄', 4, 'elite', [162, 178], [
    { kind: 'attack', dmg: 11, hits: 3, label: 'Three Heads' }, { kind: 'venom', stacks: 7, label: 'Serpent Tail' },
    { kind: 'charge', label: 'Lion’s Roar' }, { kind: 'attack', dmg: 22, label: 'Chimera Charge' }]),
  E('grand-auditor', 'The Grand Auditor', '📕', 4, 'boss', [320, 320], [
    { kind: 'attack', dmg: 22, label: 'Final Reckoning' }, { kind: 'curse', label: 'Balance the Books' },
    { kind: 'attack', dmg: 13, hits: 3, label: 'Audit Trail' }, { kind: 'summon', id: 'star-auditor', label: 'Call Clerks' },
    { kind: 'buff', str: 3, label: 'Compound Power' }, { kind: 'block', amt: 24, label: 'Vault Door' }]),
  // Extra boss variants for Boss Rush / Endless
  E('pirate-queen', 'The Pirate Queen', '🏴‍☠️', 4, 'boss', [262, 262], [
    { kind: 'attack', dmg: 10, hits: 4, label: 'Broadside' }, { kind: 'debuff', weak: 2, label: 'Boarding Party' },
    { kind: 'attack', dmg: 24, label: 'Cannonball' }, { kind: 'buff', str: 3, label: 'Hoist Colours' }]),
  E('sky-leviathan', 'The Sky Leviathan', '🐳', 4, 'boss', [356, 356], [
    { kind: 'attack', dmg: 25, label: 'World-Swallowing Bite' }, { kind: 'charge', label: 'Draw Breath' },
    { kind: 'attack', dmg: 14, hits: 3, label: 'Fin Tempest' }, { kind: 'venom', stacks: 8, label: 'Abyssal Mist' },
    { kind: 'block', amt: 26, label: 'Ancient Hide' }]),
];
export const ENEMY_BY_ID = {};
for (const e of ENEMIES) ENEMY_BY_ID[e.id] = e;

// ------------------------------------------------------------------ events
// Choice effects: gold, hp (negative hurts), heal, maxhp, card (random of
// rarity), relic, potion, upgrade (random card), remove (random starter/
// curse), curse, fight (elite), nothing. `text` is shown after choosing.
export const EVENTS = [
  { id: 'sky-shrine', name: 'Shrine of the Ninth Wind', icon: '⛩️',
    body: 'A shrine floats alone, its prayer slips tied with gold thread. The wind here smells of rain and old coins.',
    choices: [
      { label: 'Leave an offering (−30 gold)', fx: { gold: -30, relic: true }, text: 'The slips flutter. Something heavy and kind settles in your pack.' },
      { label: 'Pray for strength', fx: { maxhp: 6, heal: 6 }, text: 'You feel taller. The ledger of your body gains a page.' },
      { label: 'Steal the slips', fx: { gold: 70, curse: 'debt-note' }, text: 'Gold thread, gold coins — and a note in your own handwriting you do not remember writing.' } ] },
  { id: 'whale-song', name: 'The Whale’s Song', icon: '🐋',
    body: 'A sky-whale drifts alongside, singing in a register that makes your teeth hum. Its eye is the size of a door.',
    choices: [
      { label: 'Sing back', fx: { heal: 18 }, text: 'The harmony knits something in your chest back together.' },
      { label: 'Trade a story', fx: { card: 'uncommon' }, text: 'It exhales a page of techniques from a drowned library.' },
      { label: 'Ride its wake', fx: { gold: 45 }, text: 'You surf the slipstream and scoop coins from a wreck it passes.' } ] },
  { id: 'lost-postman', name: 'The Lost Postman', icon: '📮',
    body: 'An elderly postman rows a bathtub between islands, delivering letters to addresses that no longer exist.',
    choices: [
      { label: 'Help sort the mail', fx: { potion: true, gold: 20 }, text: 'He pays you in stamps and a bottle that fizzes.' },
      { label: 'Read a dead letter', fx: { upgrade: true }, text: 'A duellist’s last letter. You learn the move she never got to use.' },
      { label: 'Row on', fx: {}, text: 'He waves. The bathtub creaks away into the cloud.' } ] },
  { id: 'mirror-lake', name: 'Mirror Lake', icon: '🪞',
    body: 'A lake hangs upside-down beneath an island. Your reflection is smiling, and it is holding a card you do not own.',
    choices: [
      { label: 'Reach through', fx: { card: 'rare', hp: -8 }, text: 'The water is colder than winter. The card is warm.' },
      { label: 'Study yourself', fx: { remove: true }, text: 'You leave your weakest habit in the reflection. It keeps it.' },
      { label: 'Drink', fx: { heal: 12, curse: 'wet-page' }, text: 'Sweet — but one page of your ledger is soaked through.' } ] },
  { id: 'gambling-gulls', name: 'The Gambling Gulls', icon: '🎲',
    body: 'Three gulls run a dice game on a toll sign. They accept gold, secrets, and occasionally fingers.',
    choices: [
      { label: 'Bet 40 gold', fx: { gamble: 40 }, text: 'The dice are hollow. So, somehow, is the result.' },
      { label: 'Bet a secret', fx: { gold: 60, curse: 'static-cling' }, text: 'They pay well. Your hair stands on end for days.' },
      { label: 'Flip the sign', fx: { fight: 'elite' }, text: 'The gulls unionise instantly. Their champion descends.' } ] },
  { id: 'abandoned-forge', name: 'Abandoned Forge', icon: '⚒️',
    body: 'A forge-island, cold for a decade. One coal still glows in the heart of the furnace, patient as a cat.',
    choices: [
      { label: 'Reforge a card', fx: { upgrade: true, hp: -5 }, text: 'Sparks bite your hands. The card comes out singing.' },
      { label: 'Take the coal', fx: { relic: true }, text: 'It is warm, and it has opinions about metallurgy.' },
      { label: 'Rest by the warmth', fx: { heal: 14 }, text: 'You sleep better than you have in weeks.' } ] },
  { id: 'tax-collector', name: 'The Polite Tax Collector', icon: '🎩',
    body: 'A collector in a pressed suit floats on a ledger the size of a raft. “Just the sky-tax, if you please.”',
    choices: [
      { label: 'Pay the tax (−50 gold)', fx: { gold: -50, card: 'uncommon' }, text: 'He stamps your receipt with a technique from the treasury.' },
      { label: 'Argue the ledger', fx: { fight: 'elite' }, text: 'He sighs, folds his ledger into a shield, and draws a pen like a sword.' },
      { label: 'Forge an exemption', fx: { gold: 30, curse: 'debt-note' }, text: 'It works. It will not work forever.' } ] },
  { id: 'star-fall', name: 'Fallen Star', icon: '🌠',
    body: 'A star has crashed through three islands and come to rest, still glowing, in a crater of fused cloud.',
    choices: [
      { label: 'Chip a shard', fx: { relic: true, hp: -6 }, text: 'It burns a new constellation into your palm.' },
      { label: 'Wish on it', fx: { maxhp: 8 }, text: 'The wish takes root somewhere behind your ribs.' },
      { label: 'Sell the location', fx: { gold: 90 }, text: 'A merchant pays on the spot and asks no questions.' } ] },
  { id: 'old-duellist', name: 'The Old Duellist', icon: '🤺',
    body: 'A one-armed duellist practices forms on a rooftop, moving like weather. She nods at your deck. “Show me.”',
    choices: [
      { label: 'Spar with her', fx: { hp: -10, upgrade: true }, text: 'You lose, beautifully, and learn more than winning teaches.' },
      { label: 'Ask for a lesson', fx: { card: 'uncommon', gold: -25 }, text: 'Worth every coin. Your footwork will never be the same.' },
      { label: 'Watch in silence', fx: { heal: 8 }, text: 'Some things heal just by being witnessed.' } ] },
  { id: 'cloud-market', name: 'The Cloud Market', icon: '🏮',
    body: 'A market that exists only inside one slow cloud: stalls of bottled weather, pickled lightning, second-hand shadows.',
    choices: [
      { label: 'Buy bottled weather (−35 gold)', fx: { gold: -35, potion: true, potion2: true }, text: 'Two bottles, one of which is humming.' },
      { label: 'Sell a memory', fx: { gold: 80, remove: true }, text: 'You cannot recall what you sold. That was the point.' },
      { label: 'Trade shadows', fx: { card: 'rare', curse: 'wet-page' }, text: 'Your new shadow knows a card your old one didn’t.' } ] },
  { id: 'sleeping-giant', name: 'The Sleeping Giant', icon: '😴',
    body: 'An island that breathes. Treasure glints in the giant’s ear like a golden earring. His snore moves the clouds.',
    choices: [
      { label: 'Climb for the earring', fx: { relic: true, hp: -12 }, text: 'He rolls over. You barely do not become a pancake.' },
      { label: 'Nap in his palm', fx: { heal: 20 }, text: 'The safest sleep in the sky.' },
      { label: 'Pick his pocket', fx: { gold: 110, fight: 'elite' }, text: 'The pocket had a guardian. Of course it did.' } ] },
  { id: 'ledger-of-names', name: 'The Ledger of Names', icon: '📖',
    body: 'A book chained to a lectern lists every traveller who ever crossed the sky. Your name is there — with a balance owing.',
    choices: [
      { label: 'Pay your balance (−60 gold)', fx: { gold: -60, maxhp: 10, heal: 10 }, text: 'The ink dries. Your shoulders drop an inch.' },
      { label: 'Tear out your page', fx: { remove: true, curse: 'debt-note' }, text: 'Freedom, of a sort. The book remembers anyway.' },
      { label: 'Read the other names', fx: { card: 'rare' }, text: 'One name teaches you how they survived. You take notes.' } ] },
];

// Ascension: cumulative difficulty steps (index 0 = level 1).
export const ASCENSION = [
  'Enemies have +8% HP',
  'Enemies deal +1 damage',
  'Start with a Debt Note curse',
  'Elites have +15% HP',
  'Healing is 25% weaker',
  'Bosses have +12% HP',
  'Enemies deal +1 more damage',
  'Shop prices +15%',
  'Start each combat with 1 Weak',
  'The Grand Auditor summons a clerk immediately',
];

export const MODES = [
  { id: 'standard', name: 'Standard Run', icon: '🧭', blurb: 'Four acts, one ledger, no mercy.' },
  { id: 'ascension', name: 'Ascension', icon: '🪜', blurb: 'Ten stacking handicaps. Climb as high as you dare.' },
  { id: 'endless', name: 'Endless Sky', icon: '♾️', blurb: 'Acts repeat, harder forever. Score is survival.' },
  { id: 'bossrush', name: 'Boss Rush', icon: '👑', blurb: 'Six bosses back to back, rewards between.' },
  { id: 'draft', name: 'Draft', icon: '🃏', blurb: 'Draft a 15-card deck, then climb.' },
  { id: 'daily', name: 'Daily Ledger', icon: '📅', blurb: 'Today’s seeded run — same sky for everyone.' },
];
