// SKYLEDGER engine — pure game logic, no DOM. The UI (ui.js) renders state
// and forwards clicks; the headless simulator imports this same module and
// plays whole runs with a greedy bot to prove the game is winnable and has
// no softlocks. All randomness flows through one seeded RNG per run, so a
// seed + hero + mode always deals the same sky (Daily Ledger relies on it).

import { HEROES, CARDS, CARD_BY_ID, RELICS, RELIC_BY_ID, POTIONS, ENEMIES, ENEMY_BY_ID, EVENTS } from './data.js';

// --------------------------------------------------------------------- RNG
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function makeRng(seedStr) {
  let a = hashSeed(String(seedStr));
  const rng = function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  rng.shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };
  rng.chance = (p) => rng() < p;
  return rng;
}

// ------------------------------------------------------------------- relics
export function relicStats(run) {
  const s = { startBlock: 0, startPlating: 0, startThorns: 0, startStr: 0, startDex: 0,
    firstTurnEnergy: 0, firstTurnDraw: 0, energyPerTurn: 0, drawPerTurn: 0,
    healAfterCombat: 0, healAfterElite: 0, goldBonus: 0, shopDiscount: 0,
    maxHp: 0, potionSlots: 0, venomBonus: 0, venomTickBonus: 0, dmgBonus: 0,
    retainBlock: false, startVulnAll: 0, startWeakAll: 0, cardRewardExtra: 0,
    restHealBonus: 0, energyEvery3: false, drawOnKill: false, thornsBonus: 0,
    revive: false, treasureRelicChoice: false };
  for (const id of run.relics) {
    const r = RELIC_BY_ID[id]; if (!r) continue;
    for (const k of Object.keys(r.hooks)) {
      if (typeof r.hooks[k] === 'number') s[k] = (s[k] || 0) + r.hooks[k];
      else s[k] = r.hooks[k];
    }
  }
  return s;
}
export function potionSlots(run) { return 3 + relicStats(run).potionSlots; }

// ---------------------------------------------------------------------- run
export function newRun(opts) {
  const hero = HEROES.find(h => h.id === opts.heroId) || HEROES[0];
  const seed = opts.seed || 'sky-' + Math.floor(Math.random() * 1e9);
  const run = {
    heroId: hero.id, mode: opts.mode || 'standard',
    ascension: opts.mode === 'ascension' ? Math.max(1, Math.min(10, opts.ascension || 1)) : 0,
    seed, rng: makeRng(seed + ':' + hero.id + ':' + (opts.mode || 'standard')),
    hp: hero.hp, maxHp: hero.hp, gold: 99,
    deck: hero.deck.map(id => ({ id, up: false })),
    relics: [hero.relic], potions: [],
    act: 1, loop: 0, floor: 0, score: 0, kills: 0, elitesKilled: 0,
    map: null, pos: null, visited: [], bossIndex: 0, reviveUsed: false,
    draftPicks: 0, startedAt: Date.now(),
  };
  if (run.ascension >= 3) run.deck.push({ id: 'debt-note', up: false });
  if (run.mode === 'bossrush') {
    run.bossQueue = ['tollmaster', 'coral-queen', 'foundry-master', 'pirate-queen', 'grand-auditor', 'sky-leviathan'];
    run.gold = 150;
    // No map to grow on: start with a drafted-feeling deck, two extra
    // relics and a full potion belt, then grow from boss rewards.
    for (let i = 0; i < 7; i++) {
      const pool = cardPool(hero.id, i < 2 ? 'rare' : 'uncommon');
      run.deck.push({ id: run.rng.pick(pool).id, up: i === 0 });
    }
    for (const id of rollRelicChoices(run, 2)) gainRelic(run, id);
    run.potions = ['heal-potion', 'energy-potion', 'fire-potion'];
  }
  if (run.mode !== 'bossrush') run.potions = ['heal-potion'];
  run.map = genMap(run.rng, 1);
  return run;
}

export function heroOf(run) { return HEROES.find(h => h.id === run.heroId); }

// ---------------------------------------------------------------------- map
// 7 rows of branching nodes + a boss node. Every node has at least one edge
// forward and (except row 0) at least one edge in, so a path to the boss
// always exists — the simulator asserts this for hundreds of seeds.
export const NODE_TYPES = {
  battle: { icon: '⚔️', name: 'Battle' }, elite: { icon: '💀', name: 'Elite' },
  shop: { icon: '🛒', name: 'Shop' }, rest: { icon: '🏕️', name: 'Rest' },
  event: { icon: '❓', name: 'Event' }, treasure: { icon: '💎', name: 'Treasure' },
  boss: { icon: '👑', name: 'Boss' },
};
export function genMap(rng, act) {
  const rows = [];
  const rowCount = 7;
  for (let r = 0; r < rowCount; r++) {
    const n = r === 0 ? rng.int(2, 3) : rng.int(2, 4);
    const row = [];
    for (let i = 0; i < n; i++) {
      let type;
      if (r === 0) type = 'battle';
      else if (r === rowCount - 1) type = rng.chance(0.6) ? 'rest' : 'shop';
      else {
        const roll = rng();
        if (roll < 0.42) type = 'battle';
        else if (roll < 0.55) type = r >= 2 ? 'elite' : 'battle';
        else if (roll < 0.70) type = 'event';
        else if (roll < 0.80) type = 'shop';
        else if (roll < 0.90) type = 'rest';
        else type = 'treasure';
      }
      row.push({ id: 'a' + act + 'r' + r + 'n' + i, row: r, col: i, cols: n, type, next: [] });
    }
    rows.push(row);
  }
  const boss = { id: 'a' + act + 'boss', row: rowCount, col: 0, cols: 1, type: 'boss', next: [] };
  rows.push([boss]);
  for (let r = 0; r < rows.length - 1; r++) {
    const cur = rows[r], nxt = rows[r + 1];
    for (const node of cur) {
      const x = (node.col + 0.5) / node.cols;
      const sorted = nxt.slice().sort((a, b) =>
        Math.abs((a.col + 0.5) / a.cols - x) - Math.abs((b.col + 0.5) / b.cols - x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.45)) node.next.push(sorted[1].id);
    }
    for (const node of nxt) { // guarantee an incoming edge
      if (!cur.some(c => c.next.includes(node.id))) {
        const x = (node.col + 0.5) / node.cols;
        const from = cur.slice().sort((a, b) =>
          Math.abs((a.col + 0.5) / a.cols - x) - Math.abs((b.col + 0.5) / b.cols - x))[0];
        from.next.push(node.id);
      }
    }
  }
  const nodes = {};
  for (const row of rows) for (const n of row) nodes[n.id] = n;
  return { act, rows: rows.map(r => r.map(n => n.id)), nodes, bossId: boss.id };
}
export function reachableNodes(run) {
  if (!run.pos) return run.map.rows[0].map(id => run.map.nodes[id]);
  return run.map.nodes[run.pos].next.map(id => run.map.nodes[id]);
}

// ---------------------------------------------------------------- card pool
export function cardPool(heroId, rarity) {
  return CARDS.filter(c => (c.hero === 'any' || c.hero === heroId) &&
    (!rarity || c.rarity === rarity) && c.rarity !== 'starter');
}
export function rollCardRewards(run, tier) {
  const rng = run.rng;
  const count = 3 + relicStats(run).cardRewardExtra;
  const out = [], seen = new Set();
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const roll = rng();
    let rarity = 'common';
    const rareP = tier === 'boss' ? 0.45 : tier === 'elite' ? 0.22 : 0.08;
    const uncP = tier === 'boss' ? 0.45 : tier === 'elite' ? 0.48 : 0.34;
    if (roll < rareP) rarity = 'rare'; else if (roll < rareP + uncP) rarity = 'uncommon';
    const pool = cardPool(run.heroId, rarity).filter(c => !seen.has(c.id));
    if (!pool.length) continue;
    const c = rng.pick(pool); seen.add(c.id); out.push(c.id);
  }
  return out;
}
export function rollRelicChoices(run, count) {
  const owned = new Set(run.relics);
  const pool = RELICS.filter(r => !owned.has(r.id));
  run.rng.shuffle(pool);
  return pool.slice(0, count).map(r => r.id);
}
export function gainRelic(run, id) {
  if (run.relics.includes(id)) { run.gold += 40; return; }
  run.relics.push(id);
  const r = RELIC_BY_ID[id];
  if (r && r.hooks.maxHp) { run.maxHp += r.hooks.maxHp; run.hp += r.hooks.maxHp; }
}
export function heal(run, amount) {
  let amt = amount;
  if (run.ascension >= 5) amt = Math.floor(amt * 0.75);
  run.hp = Math.min(run.maxHp, run.hp + amt);
  return amt;
}
export function gainGold(run, amount) {
  const amt = Math.round(amount * (1 + relicStats(run).goldBonus));
  run.gold += amt; return amt;
}

// ------------------------------------------------------------------ enemies
export function enemyPool(act, tier) {
  return ENEMIES.filter(e => e.act === act && e.tier === tier);
}
function makeEnemy(run, defId) {
  const def = ENEMY_BY_ID[defId];
  const rng = run.rng;
  let hp = rng.int(def.hp[0], def.hp[1]);
  const loopScale = 1 + run.loop * 0.35;
  // 0.7 base: data HP is the "ledger value"; playtesting (greedy-bot sims)
  // showed full value made Act I lethal before a deck could form.
  let scale = 0.67 * loopScale;
  if (run.ascension >= 1) scale *= 1.08;
  if (run.ascension >= 4 && def.tier === 'elite') scale *= 1.15;
  if (run.ascension >= 6 && def.tier === 'boss') scale *= 1.12;
  if (run.mode === 'bossrush') scale *= 0.92;
  hp = Math.round(hp * scale);
  return { defId, name: def.name, icon: def.icon, tier: def.tier,
    hp, maxHp: hp, block: 0, str: 0, weak: 0, vuln: 0, venom: 0,
    intent: null, lastMove: -1, repeat: 0, charged: false, uid: Math.floor(rng() * 1e9) };
}
export function pickIntent(run, enemy) {
  const def = ENEMY_BY_ID[enemy.defId];
  let idx = run.rng.int(0, def.moves.length - 1);
  if (idx === enemy.lastMove && enemy.repeat >= 1 && def.moves.length > 1) {
    idx = (idx + 1) % def.moves.length;
  }
  enemy.repeat = idx === enemy.lastMove ? enemy.repeat + 1 : 0;
  enemy.lastMove = idx;
  enemy.intent = def.moves[idx];
  return enemy.intent;
}
// Single source of truth for enemy attack damage, so the intent badge the
// player reads always matches the hit that lands.
export function enemyDamagePerHit(run, enemy) {
  const m = enemy.intent;
  if (!m || (m.kind !== 'attack' && m.kind !== 'drain')) return 0;
  let dmg = Math.round(m.dmg * 0.78) + enemy.str +
    (run.ascension >= 2 ? 1 : 0) + (run.ascension >= 7 ? 1 : 0) + run.loop * 2;
  if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (enemy.charged) dmg *= 2;
  return Math.max(0, dmg);
}
export function intentDamage(run, enemy) {
  const m = enemy.intent;
  if (!m) return 0;
  return enemyDamagePerHit(run, enemy) * (m.hits || 1);
}

// ------------------------------------------------------------------- combat
export function startCombat(run, tier, forcedBossId) {
  const rng = run.rng;
  const stats = relicStats(run);
  let enemyIds = [];
  if (tier === 'boss') {
    const bossId = forcedBossId ||
      (run.mode === 'bossrush' ? run.bossQueue[run.bossIndex]
        : rng.pick(enemyPool(run.act, 'boss')).id);
    enemyIds = [bossId];
    if (run.act >= 3 && run.mode !== 'bossrush' && rng.chance(0.5)) {
      enemyIds.push(rng.pick(enemyPool(run.act, 'normal')).id);
    }
    if (run.ascension >= 10 && bossId === 'grand-auditor') enemyIds.push('star-auditor');
  } else if (tier === 'elite') {
    enemyIds = [rng.pick(enemyPool(run.act, 'elite')).id];
    if (run.act >= 3 && rng.chance(0.4)) enemyIds.push(rng.pick(enemyPool(run.act, 'normal')).id);
  } else {
    const n = rng.chance(0.18) ? 3 : rng.chance(0.55) ? 2 : 1;
    for (let i = 0; i < n; i++) enemyIds.push(rng.pick(enemyPool(run.act, 'normal')).id);
  }
  const combat = {
    tier, turn: 0, over: false, won: false,
    enemies: enemyIds.map(id => makeEnemy(run, id)),
    drawPile: rng.shuffle(run.deck.map(c => ({ id: c.id, up: c.up }))),
    hand: [], discardPile: [], exhaustPile: [],
    energy: 0, maxEnergy: 3, cardsPlayed: 0, log: [], floaters: [],
    player: { block: stats.startBlock, plating: stats.startPlating,
      thorns: stats.startThorns, str: stats.startStr, dex: stats.startDex,
      weak: run.ascension >= 9 ? 1 : 0, vuln: 0, venom: 0,
      retainBlock: stats.retainBlock, drawPerTurn: stats.drawPerTurn,
      energyPerTurn: stats.energyPerTurn, venomOnAttack: 0,
      venomTickBonus: stats.venomTickBonus },
  };
  for (const e of combat.enemies) {
    e.vuln += stats.startVulnAll; e.weak += stats.startWeakAll;
    pickIntent(run, e);
  }
  beginPlayerTurn(run, combat, true);
  return combat;
}

function drawCards(run, combat, n) {
  for (let i = 0; i < n; i++) {
    if (combat.hand.length >= 10) break;
    if (!combat.drawPile.length) {
      if (!combat.discardPile.length) break;
      combat.drawPile = run.rng.shuffle(combat.discardPile.splice(0));
    }
    combat.hand.push(combat.drawPile.pop());
  }
}
export function beginPlayerTurn(run, combat, first) {
  const stats = relicStats(run);
  combat.turn++;
  combat.cardsPlayed = 0;
  const p = combat.player;
  if (p.venom > 0) { // venom ticks at the start of the victim's turn
    damagePlayer(run, combat, p.venom + stats.venomTickBonus, true);
    p.venom = Math.max(0, p.venom - 1);
    if (combat.over) return;
  }
  if (!p.retainBlock) p.block = 0;
  if (p.plating > 0) p.block += p.plating;
  combat.energy = combat.maxEnergy + p.energyPerTurn +
    (first ? stats.firstTurnEnergy : 0) +
    (stats.energyEvery3 && combat.turn % 3 === 0 ? 1 : 0);
  drawCards(run, combat, 5 + p.drawPerTurn + (first ? stats.firstTurnDraw : 0));
}

function floater(combat, target, text, kind) {
  combat.floaters.push({ target, text, kind: kind || 'dmg', n: combat.floaters.length });
}
export function damageEnemy(run, combat, enemy, raw, ignoreBlock) {
  if (enemy.hp <= 0) return 0;
  let dmg = raw;
  if (!ignoreBlock && enemy.block > 0) {
    const absorbed = Math.min(enemy.block, dmg);
    enemy.block -= absorbed; dmg -= absorbed;
    if (absorbed > 0) floater(combat, enemy.uid, '🛡' + absorbed, 'block');
  }
  enemy.hp -= dmg;
  if (dmg > 0) floater(combat, enemy.uid, '-' + dmg, ignoreBlock ? 'venom' : 'dmg');
  if (enemy.hp <= 0) {
    enemy.hp = 0; run.kills++; run.score += enemy.tier === 'boss' ? 300 : enemy.tier === 'elite' ? 120 : 25;
    if (enemy.tier === 'elite') run.elitesKilled++;
    floater(combat, enemy.uid, '✦', 'kill');
    if (relicStats(run).drawOnKill && !combat.over) drawCards(run, combat, 1);
  }
  checkCombatEnd(run, combat);
  return dmg;
}
export function damagePlayer(run, combat, raw, ignoreBlock) {
  if (combat.over) return 0;
  let dmg = raw;
  const p = combat.player;
  if (!ignoreBlock && p.block > 0) {
    const absorbed = Math.min(p.block, dmg);
    p.block -= absorbed; dmg -= absorbed;
    if (absorbed > 0) floater(combat, 'player', '🛡' + absorbed, 'block');
  }
  if (dmg > 0) {
    run.hp -= dmg;
    floater(combat, 'player', '-' + dmg, ignoreBlock ? 'venom' : 'hurt');
  }
  if (run.hp <= 0) {
    const stats = relicStats(run);
    if (stats.revive && !run.reviveUsed) {
      run.reviveUsed = true; run.hp = 1;
      combat.log.push('The Phoenix Egg cracks — you survive at 1 HP!');
      floater(combat, 'player', '🥚 REVIVED', 'heal');
    } else {
      run.hp = 0; combat.over = true; combat.won = false;
    }
  }
  return dmg;
}
function checkCombatEnd(run, combat) {
  if (!combat.over && combat.enemies.every(e => e.hp <= 0)) {
    combat.over = true; combat.won = true;
  }
}
function applyVenom(run, combat, enemy, stacks) {
  const total = stacks + relicStats(run).venomBonus;
  enemy.venom += total;
  floater(combat, enemy.uid, '🧪' + total, 'venom');
}

// Resolve one effect table (a card's fx, or a potion's) against a target.
export function resolveFx(run, combat, fx, target, cardInst) {
  const p = combat.player;
  const stats = relicStats(run);
  const living = () => combat.enemies.filter(e => e.hp > 0);
  const targets = fx.aoe !== undefined || fx.aoeDebuff ? living()
    : (target && target.hp > 0 ? [target] : living().slice(0, 1));

  if (fx.str) p.str += fx.str;
  if (fx.dex) p.dex += fx.dex;
  if (fx.plating) p.plating += fx.plating;
  if (fx.thorns) p.thorns += fx.thorns;
  if (fx.retainBlock) p.retainBlock = true;
  if (fx.drawPerTurn) p.drawPerTurn += fx.drawPerTurn;
  if (fx.energyPerTurn) p.energyPerTurn += fx.energyPerTurn;
  if (fx.venomOnAttack) p.venomOnAttack += fx.venomOnAttack;
  if (fx.venomTickBonus) p.venomTickBonus += fx.venomTickBonus;
  if (fx.doubleBlock) p.block *= 2;
  if (fx.block) p.block += fx.block + p.dex;
  if (fx.purge) { p.weak = 0; p.vuln = 0; p.venom = 0; }
  if (fx.heal) { const h = heal(run, fx.heal); floater(combat, 'player', '+' + h + ' HP', 'heal'); }
  if (fx.maxhp) { run.maxHp += fx.maxhp; run.hp += fx.maxhp; }
  if (fx.gold) { const g = gainGold(run, fx.gold); floater(combat, 'player', '+' + g + 'g', 'gold'); }
  if (fx.energy) combat.energy += fx.energy;
  if (fx.selfDmg) damagePlayer(run, combat, fx.selfDmg, true);

  for (const e of targets) {
    if (fx.doubleVenom && e.venom > 0) { e.venom *= 2; floater(combat, e.uid, '🧪×2', 'venom'); }
    if (fx.vuln) { e.vuln += fx.vuln; floater(combat, e.uid, '🎯' + fx.vuln, 'debuff'); }
    if (fx.weak) { e.weak += fx.weak; floater(combat, e.uid, '💪↓' + fx.weak, 'debuff'); }
    if (fx.venom) applyVenom(run, combat, e, fx.venom);
  }

  const isAttack = fx.dmg !== undefined || fx.aoe !== undefined || fx.blockAsDmg;
  if (isAttack) {
    const hits = fx.hits || 1;
    for (let h = 0; h < hits; h++) {
      for (const e of living().filter(x => targets.includes(x))) {
        let base = fx.aoe !== undefined ? fx.aoe : fx.blockAsDmg ? p.block : fx.dmg;
        if (fx.perCardPlayed) base += fx.perCardPlayed * Math.max(0, combat.cardsPlayed - 1);
        if (fx.perVenom) base += fx.perVenom * e.venom;
        let dmg = base + (fx.blockAsDmg ? 0 : p.str + stats.dmgBonus);
        if (p.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
        damageEnemy(run, combat, e, Math.max(0, dmg), false);
        if (p.venomOnAttack > 0 && e.hp > 0) applyVenom(run, combat, e, p.venomOnAttack);
      }
      if (combat.over) break;
    }
  }

  if (fx.copy) {
    const others = combat.hand.filter(c => c !== cardInst);
    for (let i = 0; i < fx.copy && others.length; i++) {
      const src = run.rng.pick(others);
      combat.hand.push({ id: src.id, up: src.up });
    }
  }
  if (fx.copyAll) {
    const others = combat.hand.filter(c => c !== cardInst);
    for (const c of others) if (combat.hand.length < 10) combat.hand.push({ id: c.id, up: c.up });
  }
  if (fx.echo && cardInst) combat.hand.push({ id: cardInst.id, up: cardInst.up, free: true });
  if (fx.draw) drawCards(run, combat, fx.draw);
  if (fx.discard) {
    for (let i = 0; i < fx.discard && combat.hand.length; i++) {
      const idx = run.rng.int(0, combat.hand.length - 1);
      combat.discardPile.push(combat.hand.splice(idx, 1)[0]);
    }
  }
}

export function cardCost(inst) {
  if (inst.free) return 0;
  const def = CARD_BY_ID[inst.id];
  return def.cost >= 99 ? 99 : def.cost;
}
export function canPlay(combat, inst) {
  const def = CARD_BY_ID[inst.id];
  if (def.type === 'curse' && def.cost >= 99) return false;
  if (def.xcost) return combat.energy > 0;
  return cardCost(inst) <= combat.energy;
}
export function needsTarget(inst) {
  const def = CARD_BY_ID[inst.id];
  const fx = inst.up ? def.upFx : def.fx;
  if (fx.aoe !== undefined || fx.aoeDebuff) return false;
  return fx.dmg !== undefined || fx.vuln || fx.weak || fx.venom || fx.doubleVenom || fx.blockAsDmg;
}

export function playCard(run, combat, handIndex, targetUid) {
  if (combat.over) return false;
  const inst = combat.hand[handIndex];
  if (!inst || !canPlay(combat, inst)) return false;
  const def = CARD_BY_ID[inst.id];
  const fx = inst.up ? def.upFx : def.fx;
  combat.hand.splice(handIndex, 1);
  combat.cardsPlayed++;
  const target = combat.enemies.find(e => e.uid === targetUid && e.hp > 0) ||
    combat.enemies.find(e => e.hp > 0);
  if (def.xcost) {
    const x = combat.energy;
    combat.energy = 0;
    for (let i = 0; i < x && !combat.over; i++) resolveFx(run, combat, fx, target, inst);
  } else {
    combat.energy -= cardCost(inst);
    resolveFx(run, combat, fx, target, inst);
  }
  combat.log.push('Played ' + def.name + (inst.up ? '+' : ''));
  if (def.type === 'power' || fx.exhaust || def.exhaust) combat.exhaustPile.push(inst);
  else combat.discardPile.push(inst);
  return true;
}

export function usePotion(run, combat, potionIndex, targetUid) {
  const id = run.potions[potionIndex];
  if (!id || combat.over) return false;
  const def = POTIONS.find(p => p.id === id);
  run.potions.splice(potionIndex, 1);
  const target = combat.enemies.find(e => e.uid === targetUid && e.hp > 0) ||
    combat.enemies.find(e => e.hp > 0);
  resolveFx(run, combat, def.fx, target, null);
  combat.log.push('Drank ' + def.name);
  return true;
}

// Enemy phase, then the next player turn. Venom ticks before an enemy acts;
// Weak/Vulnerable tick down at the end of the afflicted side's turn.
export function endTurn(run, combat) {
  if (combat.over) return;
  const p = combat.player;
  const stats = relicStats(run);
  // curses bite at end of turn
  for (const inst of combat.hand) {
    const fx = CARD_BY_ID[inst.id].fx;
    if (fx.curseGold) run.gold = Math.max(0, run.gold - fx.curseGold);
  }
  combat.hand = combat.hand.filter(inst => {
    const def = CARD_BY_ID[inst.id];
    if (def.retain) return true;
    combat.discardPile.push(inst);
    return false;
  });
  if (p.weak > 0) p.weak--;
  if (p.vuln > 0) p.vuln--;

  for (const e of combat.enemies) {
    if (combat.over) break;
    if (e.hp <= 0) continue;
    if (e.venom > 0) {
      damageEnemy(run, combat, e, e.venom + p.venomTickBonus, true);
      e.venom = Math.max(0, e.venom - 1);
      if (e.hp <= 0 || combat.over) continue;
    }
    e.block = 0;
    const m = e.intent;
    if (m) {
      if (m.kind === 'attack' || m.kind === 'drain') {
        const dmg = enemyDamagePerHit(run, e);
        if (e.charged) e.charged = false;
        const hits = m.hits || 1;
        for (let h = 0; h < hits && !combat.over && e.hp > 0; h++) {
          let d = dmg;
          if (p.vuln > 0) d = Math.floor(d * 1.5);
          damagePlayer(run, combat, Math.max(0, d), false);
          if (p.thorns > 0 && e.hp > 0) {
            damageEnemy(run, combat, e, p.thorns + stats.thornsBonus, false);
          }
        }
        if (m.kind === 'drain' && e.hp > 0) e.hp = Math.min(e.maxHp, e.hp + m.heal);
      } else if (m.kind === 'block') e.block += m.amt;
      else if (m.kind === 'buff') { e.str += m.str; floater(combat, e.uid, '💪+' + m.str, 'buff'); }
      else if (m.kind === 'debuff') {
        if (m.weak) p.weak += m.weak;
        if (m.vuln) p.vuln += m.vuln;
        floater(combat, 'player', '⬇ debuff', 'debuff');
      } else if (m.kind === 'venom') {
        p.venom += m.stacks; floater(combat, 'player', '🧪' + m.stacks, 'venom');
      } else if (m.kind === 'summon') {
        if (combat.enemies.filter(x => x.hp > 0).length < 4) {
          const s = makeEnemy(run, m.id);
          pickIntent(run, s);
          combat.enemies.push(s);
          floater(combat, s.uid, 'summoned!', 'buff');
        } else e.str += 2;
      } else if (m.kind === 'charge') {
        e.charged = true; floater(combat, e.uid, '⚡ CHARGED', 'buff');
      } else if (m.kind === 'curse') {
        combat.discardPile.push({ id: 'debt-note', up: false });
        run.deck.push({ id: 'debt-note', up: false });
        floater(combat, 'player', '🧾 Debt Note!', 'debuff');
      }
    }
    if (e.weak > 0) e.weak--;
    if (e.vuln > 0) e.vuln--;
    if (e.hp > 0) pickIntent(run, e);
  }
  checkCombatEnd(run, combat);
  if (!combat.over) beginPlayerTurn(run, combat, false);
}

// ------------------------------------------------------------- post-combat
export function combatRewards(run, tier) {
  const rng = run.rng;
  const goldBase = tier === 'boss' ? rng.int(90, 120) : tier === 'elite' ? rng.int(55, 80) : rng.int(18, 32);
  return {
    gold: goldBase,
    cards: rollCardRewards(run, tier),
    potion: rng.chance(tier === 'battle' ? 0.35 : 0.6) ? rng.pick(POTIONS).id : null,
    relics: tier === 'elite' || tier === 'boss' ? rollRelicChoices(run, 3) : [],
  };
}
export function afterCombat(run, tier) {
  const stats = relicStats(run);
  if (stats.healAfterCombat) heal(run, stats.healAfterCombat);
  if ((tier === 'elite' || tier === 'boss') && stats.healAfterElite) heal(run, stats.healAfterElite);
  run.score += 40 + run.act * 10;
}

// -------------------------------------------------------------------- shop
export function genShop(run) {
  const rng = run.rng;
  const stats = relicStats(run);
  const disc = (1 - stats.shopDiscount) * (run.ascension >= 8 ? 1.15 : 1);
  const cards = rollCardRewards(run, 'elite').concat(rollCardRewards(run, 'battle')).slice(0, 5)
    .map(id => ({ id, price: Math.round((CARD_BY_ID[id].rarity === 'rare' ? 150 :
      CARD_BY_ID[id].rarity === 'uncommon' ? 90 : 55) * disc * rng.int(90, 115) / 100) }));
  const relics = rollRelicChoices(run, 2)
    .map(id => ({ id, price: Math.round(160 * disc * rng.int(90, 115) / 100) }));
  const potions = [rng.pick(POTIONS), rng.pick(POTIONS)]
    .map(p => ({ id: p.id, price: Math.round(50 * disc) }));
  return { cards, relics, potions, removePrice: Math.round(75 * disc) };
}

// ------------------------------------------------------------------- event
export function rollEvent(run) { return run.rng.pick(EVENTS); }
export function applyEventChoice(run, choice) {
  const fx = choice.fx, rng = run.rng, out = { fight: null };
  if (fx.gold) { if (fx.gold > 0) gainGold(run, fx.gold); else run.gold = Math.max(0, run.gold + fx.gold); }
  if (fx.hp) run.hp = Math.max(1, run.hp + fx.hp);
  if (fx.heal) heal(run, fx.heal);
  if (fx.maxhp) { run.maxHp += fx.maxhp; run.hp += fx.maxhp; }
  if (fx.card) {
    const pool = cardPool(run.heroId, fx.card);
    if (pool.length) run.deck.push({ id: rng.pick(pool).id, up: false });
  }
  if (fx.relic) { const c = rollRelicChoices(run, 1); if (c.length) gainRelic(run, c[0]); }
  if (fx.potion && run.potions.length < potionSlots(run)) run.potions.push(rng.pick(POTIONS).id);
  if (fx.potion2 && run.potions.length < potionSlots(run)) run.potions.push(rng.pick(POTIONS).id);
  if (fx.upgrade) {
    const cand = run.deck.filter(c => !c.up && CARD_BY_ID[c.id].type !== 'curse');
    if (cand.length) rng.pick(cand).up = true;
  }
  if (fx.remove) {
    const idx = run.deck.findIndex(c => CARD_BY_ID[c.id].rarity === 'starter' || CARD_BY_ID[c.id].type === 'curse');
    if (idx >= 0) run.deck.splice(idx, 1);
  }
  if (fx.curse) run.deck.push({ id: fx.curse, up: false });
  if (fx.gamble) {
    if (run.gold >= fx.gamble) {
      run.gold -= fx.gamble;
      if (rng.chance(0.5)) gainGold(run, fx.gamble * 2);
    }
  }
  if (fx.fight) out.fight = fx.fight;
  return out;
}

// --------------------------------------------------------------- act flow
export function advanceAct(run) {
  run.score += 500;
  if (run.mode === 'bossrush') {
    run.bossIndex++;
    heal(run, Math.round(run.maxHp * 0.35));
    return run.bossIndex >= run.bossQueue.length ? 'victory' : 'next-boss';
  }
  if (run.act >= 4) {
    if (run.mode === 'endless') {
      run.loop++; run.act = 1;
      run.map = genMap(run.rng, 1); run.pos = null; run.visited = [];
      heal(run, 20);
      return 'next-act';
    }
    return 'victory';
  }
  run.act++;
  run.map = genMap(run.rng, run.act);
  run.pos = null; run.visited = [];
  heal(run, Math.round(run.maxHp * 0.35));
  return 'next-act';
}
export function finalScore(run, won) {
  return run.score + (won ? 2000 : 0) + run.gold + run.hp * 5 +
    run.deck.length * 10 + run.relics.length * 60 + run.floor * 30;
}
