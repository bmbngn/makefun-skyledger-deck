// SKYLEDGER UI — renders engine state as bright ledger-page DOM and turns
// clicks / keys / drags back into engine calls. Screens: title (hero +
// mode select), branching map, combat, card/relic rewards, shop, rest,
// events, treasure, draft, victory/defeat. Overlays: deck, piles, help,
// pause/settings. The ?shot= states at the bottom freeze real game states
// for the entry screenshots (cover / combat / map / boss).
import { HEROES, CARDS, CARD_BY_ID, RELIC_BY_ID, POTION_BY_ID, ACTS, MODES, ASCENSION, ENEMY_BY_ID } from './data.js';
import * as E from './engine.js';
import { sfx, muted, setMuted } from './audio.js';

export const app = {
  screen: 'title', run: null, combat: null, overlay: null,
  heroSel: 'captain', modeSel: 'standard', ascSel: 1, seedText: '',
  selected: -1, reward: null, shop: null, event: null, eventResult: null,
  draft: null, pickMode: null, message: '', frozen: false, lastFloaters: 0,
  meta: loadMeta(),
};
const root = () => document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function loadMeta() {
  try { return JSON.parse(localStorage.getItem('skyledger-meta') || '{}'); } catch (e) { return {}; }
}
function saveMeta() {
  try { localStorage.setItem('skyledger-meta', JSON.stringify(app.meta)); } catch (e) { /* ignore */ }
}
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2400);
}

// ------------------------------------------------------------- card render
const ART_RULES = [
  [/venom|acid|noxious|corrosive|meltdown|elixir|still|catalyst|fume/i, '🧪'],
  [/thorn|briar|bramble/i, '🌹'], [/block|shield|bulwark|parry|wall|rampart|fortress|aegis|brace|stance|guard/i, '🛡️'],
  [/gold|coin|barter|ledger/i, '🪙'], [/heal|dressing|wind|phoenix|antidote/i, '💚'],
  [/draw|study|sift|page|echo|mirror|cartographer/i, '📖'],
  [/energy|tailwind|momentum|storm|tempest|lantern/i, '⚡'],
  [/anchor|chain|ballast|skyfall|avalanche/i, '⚓'],
  [/dance|flurry|finale|encore|duellist/i, '💃'],
  [/cutlass|slash|cut|hook|piercer|blade|maul|bash|strike|shot|bomb|dart|rain|broadside|crosswind|quake|slam/i, '⚔️'],
  [/root|oak|ironwood/i, '🌳'], [/mist|veil|gust|feather|boot/i, '🪶'],
  [/muscle|tonic|admiral|order|crown/i, '👑'], [/ink/i, '🖋️'], [/debt|wet|static/i, '🧾'],
];
export function cardArt(def) {
  for (const [re, icon] of ART_RULES) if (re.test(def.name)) return icon;
  return def.type === 'attack' ? '⚔️' : def.type === 'power' ? '✨' : '🌀';
}
export function cardHtml(inst, opts) {
  opts = opts || {};
  const def = CARD_BY_ID[inst.id];
  const cost = def.xcost ? 'X' : E.cardCost(inst);
  const text = inst.up ? def.upText : def.text;
  const cls = ['card', def.type, def.rarity === 'rare' ? 'rare' : '',
    opts.big ? 'big' : '', opts.unplayable ? 'unplayable' : '',
    opts.selected ? 'selected' : ''].join(' ');
  const style = opts.style ? ' style="' + opts.style + '"' : '';
  const action = opts.action ? ' data-action="' + opts.action + '" data-arg="' + (opts.arg ?? '') + '"' : '';
  return '<div class="' + cls + '"' + style + action + ' title="' + esc(def.name) + '">' +
    '<div class="cost">' + cost + '</div>' +
    '<div class="cname">' + esc(def.name) + (inst.up ? '+' : '') + '</div>' +
    '<div class="cart">' + cardArt(def) + '</div>' +
    '<div class="ctype">' + def.type + ' · ' + def.rarity + '</div>' +
    '<div class="ctext">' + esc(text) + '</div>' +
    (opts.key ? '<div class="key">[' + opts.key + ']</div>' : '') + '</div>';
}
function relicBarHtml(run) {
  return '<div class="relicbar">' + run.relics.map(id => {
    const r = RELIC_BY_ID[id];
    return '<div class="relic" title="' + esc(r.name + ' — ' + r.text) + '">' + r.icon + '</div>';
  }).join('') + '</div>';
}
function potionBarHtml(run, inCombat) {
  const slots = E.potionSlots(run);
  let h = '<div class="potionbar">';
  for (let i = 0; i < slots; i++) {
    const id = run.potions[i];
    if (id) {
      const p = POTION_BY_ID[id];
      h += '<button class="potion" data-action="potion" data-arg="' + i + '" title="' +
        esc(p.name + ' — ' + p.text + (inCombat ? ' (click to drink)' : '')) + '">' + p.icon + '</button>';
    } else h += '<div class="potion empty" title="Empty potion slot">·</div>';
  }
  return h + '</div>';
}
export function topbarHtml() {
  const run = app.run;
  if (!run) return '';
  const hero = E.heroOf(run);
  const hpPct = Math.max(0, Math.round(100 * run.hp / run.maxHp));
  const modeName = MODES.find(m => m.id === run.mode).name +
    (run.mode === 'ascension' ? ' ' + run.ascension : '') +
    (run.loop ? ' · Loop ' + (run.loop + 1) : '');
  return '<div class="topbar">' +
    '<div class="logo">SKY<b>LEDGER</b></div>' +
    '<div class="stat" title="' + esc(hero.name) + '">' + hero.icon + ' ' + esc(hero.name.split(' ')[0]) + '</div>' +
    '<div class="stat">❤️ <div class="bar"><i style="width:' + hpPct + '%"></i></div> ' + run.hp + '/' + run.maxHp + '</div>' +
    '<div class="stat">🪙 ' + run.gold + '</div>' +
    '<div class="stat">🃏 ' + run.deck.length + '</div>' +
    '<div class="stat" title="' + esc(modeName) + '">' + (run.mode === 'bossrush' ? '👑 Boss ' + (run.bossIndex + 1) + '/6'
      : 'Act ' + run.act + '/4 · Floor ' + run.floor) + '</div>' +
    relicBarHtml(run) + potionBarHtml(run, app.screen === 'combat') +
    '<button class="iconbtn" data-action="deck" title="View deck [D]">🗂️</button>' +
    '<button class="iconbtn" data-action="help" title="Help [H]">?</button>' +
    '<button class="iconbtn" data-action="mute" title="Sound on/off">' + (muted ? '🔇' : '🔊') + '</button>' +
    '<button class="iconbtn" data-action="pause" title="Pause / settings [Esc]">⏸️</button>' +
    '</div>';
}

// ------------------------------------------------------------------- title
function titleHtml() {
  const meta = app.meta;
  const heroes = HEROES.map(h =>
    '<button class="hero-card' + (app.heroSel === h.id ? ' sel' : '') + '" data-action="hero" data-arg="' + h.id + '">' +
    '<div class="face">' + h.icon + '</div><div class="title">' + esc(h.title) + '</div>' +
    '<h3>' + esc(h.name) + '</h3><p>' + esc(h.blurb) + '</p>' +
    '<div class="meta"><span>❤️ ' + h.hp + ' HP</span><span>' + RELIC_BY_ID[h.relic].icon + ' ' +
    esc(RELIC_BY_ID[h.relic].name) + '</span><span>' + esc(h.synergy) + '</span></div></button>').join('');
  const modes = MODES.map(m =>
    '<button class="mode-btn' + (app.modeSel === m.id ? ' sel' : '') + '" data-action="mode" data-arg="' + m.id + '">' +
    '<div class="mname">' + m.icon + ' ' + m.name + '</div><div class="mblurb">' + esc(m.blurb) + '</div></button>').join('');
  const asc = app.modeSel === 'ascension'
    ? '<div class="asc-picker">Ascension <button data-action="asc" data-arg="-1">−</button> ' +
      app.ascSel + ' <button data-action="asc" data-arg="1">+</button>' +
      '<span style="font-weight:700;color:var(--ink-soft);font-size:13px">' +
      esc(ASCENSION[app.ascSel - 1]) + ' (stacks)</span></div>' : '';
  const saved = loadSavedRun();
  return '<div class="title-wrap">' +
    '<h1 class="game-title">SKY<b>LEDGER</b></h1>' +
    '<div class="tagline">A roguelike deckbuilder above the clouds — every island a page, every debt a boss fight.</div>' +
    '<div class="content-strip">' +
    '<span class="chip">🃏 77 cards</span><span class="chip">🗺️ 4 acts</span>' +
    '<span class="chip">🧭 3 heroes</span><span class="chip">👑 6 bosses</span>' +
    '<span class="chip">🏺 32 relics</span><span class="chip">🎮 6 modes</span></div>' +
    '<div class="hero-row">' + heroes + '</div>' +
    '<div class="mode-row">' + modes + '</div>' +
    '<div class="start-row">' + asc +
    '<input class="seed-input" id="seed" placeholder="Seed (optional)" value="' + esc(app.seedText) + '">' +
    '<button class="btn coral" data-action="start" style="font-size:20px;padding:14px 34px">▶ Begin the climb</button>' +
    (saved ? '<button class="btn gold" data-action="continue">↩ Continue run</button>' : '') +
    '<button class="btn ghost" data-action="help">How to play</button></div>' +
    '<div class="meta-line">' +
    (meta.wins ? '🏆 Victories: ' + meta.wins + ' · Best score: ' + (meta.best || 0) +
      ' · Runs: ' + (meta.runs || 0) + ' · ' : '') +
    'Keyboard: 1–9 play card · E end turn · D deck · M map · H help</div></div>';
}

// --------------------------------------------------------------------- map
function nodeXY(node) {
  const x = 8 + 84 * ((node.col + 0.5) / node.cols);
  const y = 91 - 81 * (node.row / 7);
  return [x, y];
}
function mapHtml() {
  const run = app.run;
  const act = ACTS[run.act - 1];
  const avail = new Set(E.reachableNodes(run).map(n => n.id));
  let edges = '';
  for (const id of Object.keys(run.map.nodes)) {
    const n = run.map.nodes[id];
    const [x1, y1] = nodeXY(n);
    for (const nid of n.next) {
      const [x2, y2] = nodeXY(run.map.nodes[nid]);
      const taken = run.visited.includes(id) && run.visited.includes(nid);
      edges += '<line x1="' + x1 + '%" y1="' + y1 + '%" x2="' + x2 + '%" y2="' + y2 +
        '%" stroke="' + (taken ? '#e4572e' : '#c9b183') + '" stroke-width="' + (taken ? 4 : 2.5) +
        '" stroke-dasharray="' + (taken ? '0' : '7 6') + '" stroke-linecap="round"/>';
    }
  }
  let nodes = '';
  for (const id of Object.keys(run.map.nodes)) {
    const n = run.map.nodes[id];
    const [x, y] = nodeXY(n);
    const cls = ['map-node', n.type, run.visited.includes(id) ? 'done' : '',
      run.pos === id ? 'here' : '', avail.has(id) ? 'avail' : ''].join(' ');
    nodes += '<div class="' + cls + '" style="left:' + x + '%;top:' + y + '%" ' +
      (avail.has(id) ? 'data-action="node" data-arg="' + id + '"' : '') +
      ' title="' + E.NODE_TYPES[n.type].name + '">' + E.NODE_TYPES[n.type].icon +
      '<small>' + E.NODE_TYPES[n.type].name + '</small></div>';
  }
  const legend = Object.values(E.NODE_TYPES)
    .map(t => '<div>' + t.icon + ' ' + t.name + '</div>').join('');
  const actStrip = ACTS.map(a => {
    const state = a.id < run.act || run.loop > 0 && a.id <= run.act ? 'done' : a.id === run.act ? 'now' : '';
    const dots = a.id === run.act ? '●'.repeat(Math.min(8, run.visited.length)) +
      '○'.repeat(Math.max(0, 8 - run.visited.length)) : a.id < run.act ? '●●●●●●●●' : '○○○○○○○○';
    return '<div class="act-row ' + state + '"><span>' + (a.id === run.act ? '📍' : a.id < run.act ? '✅' : '🏝️') +
      '</span>' + esc(a.name.split('·')[1].trim()) + '<span class="dots">' + dots + '</span></div>';
  }).join('');
  const typeCounts = {};
  for (const c of run.deck) typeCounts[CARD_BY_ID[c.id].type] = (typeCounts[CARD_BY_ID[c.id].type] || 0) + 1;
  return topbarHtml() + '<div class="map-wrap">' +
    '<div class="map-main panel"><h2>' + esc(act.name) + (run.loop ? ' — Loop ' + (run.loop + 1) : '') + '</h2>' +
    '<div class="sub">' + esc(act.sub) + ' · Choose your next island — every path ends at the boss 👑</div>' +
    '<div class="map-board"><svg>' + edges + '</svg>' + nodes + '</div></div>' +
    '<div class="map-side">' +
    '<div class="side-box panel"><h3>The four acts</h3><div class="act-strip">' + actStrip + '</div></div>' +
    '<div class="side-box panel"><h3>Legend</h3><div class="legend">' + legend + '</div></div>' +
    '<div class="side-box panel"><h3>Your ledger</h3><div class="deck-summary">' +
    '🃏 Deck: <b>' + run.deck.length + ' cards</b> (' +
    Object.entries(typeCounts).map(([t, n]) => n + ' ' + t).join(' · ') + ')<br>' +
    '🏺 Relics: <b>' + run.relics.length + '</b> · 🧪 Potions: <b>' + run.potions.length + '</b><br>' +
    '⚔️ Kills: <b>' + run.kills + '</b> · 💀 Elites: <b>' + run.elitesKilled + '</b><br>' +
    '⭐ Score so far: <b>' + run.score + '</b> · 🌱 Seed: <b>' + esc(run.seed) + '</b></div></div>' +
    '</div></div>';
}

// ------------------------------------------------------------------ combat
function intentHtml(run, e) {
  const m = e.intent;
  if (!m) return '';
  let icon = '⚔️', main = '', cls = '';
  if (m.kind === 'attack' || m.kind === 'drain') {
    const per = Math.floor(E.intentDamage(run, e) / (m.hits || 1));
    main = per + (m.hits > 1 ? '×' + m.hits : '');
    if (m.kind === 'drain') icon = '🩸';
  } else if (m.kind === 'block') { icon = '🛡️'; main = m.amt; cls = 'block'; }
  else if (m.kind === 'buff') { icon = '💪'; main = '+' + m.str + ' STR'; cls = 'buff'; }
  else if (m.kind === 'debuff') { icon = '⬇️'; main = m.weak ? 'Weak ' + m.weak : 'Vuln ' + m.vuln; cls = 'debuff'; }
  else if (m.kind === 'venom') { icon = '🧪'; main = 'Venom ' + m.stacks; cls = 'debuff'; }
  else if (m.kind === 'summon') { icon = '👥'; main = 'Summon'; cls = 'buff'; }
  else if (m.kind === 'charge') { icon = '⚡'; main = 'Charging!'; cls = 'buff'; }
  else if (m.kind === 'curse') { icon = '🧾'; main = 'Curse'; cls = 'debuff'; }
  return '<div class="intent ' + cls + '" title="Intent: ' + esc(m.label) + '">' +
    icon + ' ' + main + ' <small>' + esc(m.label) + '</small></div>';
}
function statusHtml(s, isPlayer) {
  const out = [];
  if (s.str) out.push('<span class="status good">💪 STR ' + s.str + '</span>');
  if (s.dex) out.push('<span class="status good">🪶 DEX ' + s.dex + '</span>');
  if (isPlayer && s.plating) out.push('<span class="status good">🧱 Plating ' + s.plating + '</span>');
  if (isPlayer && s.thorns) out.push('<span class="status good">🌹 Thorns ' + s.thorns + '</span>');
  if (isPlayer && s.retainBlock) out.push('<span class="status good">🌊 Block stays</span>');
  if (s.venom) out.push('<span class="status venom">🧪 Venom ' + s.venom + '</span>');
  if (s.vuln) out.push('<span class="status bad">🎯 Vuln ' + s.vuln + '</span>');
  if (s.weak) out.push('<span class="status bad">💪↓ Weak ' + s.weak + '</span>');
  if (!isPlayer && s.charged) out.push('<span class="status bad">⚡ CHARGED ×2</span>');
  return '<div class="statusrow">' + out.join('') + '</div>';
}
function floatersHtml(combat, target) {
  return combat.floaters.filter(f => f.target === target)
    .map((f, i) => '<div class="floater ' + f.kind + '" style="top:' + (2 + i * 9) + '%">' +
      esc(f.text) + '</div>').join('');
}
function combatHtml() {
  const run = app.run, combat = app.combat, hero = E.heroOf(run), p = combat.player;
  const selInst = app.selected >= 0 ? combat.hand[app.selected] : null;
  const targeting = selInst && E.needsTarget(selInst);
  const incoming = combat.enemies.filter(e => e.hp > 0)
    .reduce((sum, e) => sum + E.intentDamage(run, e), 0);
  const enemies = combat.enemies.map(e => {
    const pct = Math.max(0, Math.round(100 * e.hp / e.maxHp));
    return '<div class="fighter enemy ' + e.tier + (e.hp <= 0 ? ' dead' : '') +
      (targeting && e.hp > 0 ? ' targetable' : '') + '" data-action="enemy" data-arg="' + e.uid + '">' +
      floatersHtml(combat, e.uid) + (e.hp > 0 ? intentHtml(run, e) : '') +
      '<div class="medallion">' + e.icon +
      (e.block > 0 ? '<div class="blockbadge">🛡️ ' + e.block + '</div>' : '') + '</div>' +
      '<div class="fname">' + (e.tier === 'boss' ? '👑 ' : e.tier === 'elite' ? '💀 ' : '') + esc(e.name) + '</div>' +
      '<div class="hpbar"><i style="width:' + pct + '%"></i><span>' + e.hp + ' / ' + e.maxHp + '</span></div>' +
      statusHtml(e, false) + '</div>';
  }).join('');
  const n = combat.hand.length;
  const hand = combat.hand.map((inst, i) => {
    const rot = n > 1 ? (i - (n - 1) / 2) * 4.2 : 0;
    const lift = Math.abs(i - (n - 1) / 2) * 5;
    return cardHtml(inst, {
      action: 'card', arg: i, key: i + 1, selected: app.selected === i,
      unplayable: !E.canPlay(combat, inst),
      style: 'transform:rotate(' + rot + 'deg) translateY(' + lift + 'px);z-index:' + (10 + i),
    });
  }).join('');
  return topbarHtml() + '<div class="combat" id="combat-root">' +
    '<div class="arena">' +
    '<div class="fighter player">' + floatersHtml(combat, 'player') +
    '<div class="medallion" style="border-color:' + hero.color + '">' + hero.icon +
    (p.block > 0 ? '<div class="blockbadge">🛡️ ' + p.block + '</div>' : '') + '</div>' +
    '<div class="fname">' + esc(hero.name) + '</div>' +
    '<div class="hpbar"><i style="width:' + Math.max(0, Math.round(100 * run.hp / run.maxHp)) +
    '%"></i><span>' + run.hp + ' / ' + run.maxHp + '</span></div>' +
    statusHtml(p, true) + '</div>' +
    '<div class="vs-badge">⚔️ Turn ' + combat.turn + '<br>Incoming: <b style="color:var(--red)">' +
    incoming + '</b>' + (p.block ? ' vs 🛡️' + p.block : '') +
    (targeting ? '<br><span style="color:var(--coral)">Pick a target!</span>' : '') + '</div>' +
    '<div class="enemies">' + enemies + '</div></div>' +
    '<div class="handbar">' +
    '<div class="energy-orb" title="Energy"><div><div class="num">' + combat.energy + '/' + combat.maxEnergy +
    '</div><div class="lbl">ENERGY</div></div></div>' +
    '<div class="pile" data-action="pile" data-arg="draw" title="Draw pile"><div class="n">' +
    combat.drawPile.length + '</div><div class="t">Draw</div></div>' +
    '<div class="hand">' + hand + '</div>' +
    '<div class="pile discard" data-action="pile" data-arg="discard" title="Discard + exhaust piles"><div class="n">' +
    combat.discardPile.length + '</div><div class="t">Discard</div></div>' +
    '<div class="endturn"><button class="btn coral" data-action="endturn">End Turn ⏭️</button>' +
    '<div class="turnlbl">[E] end turn · click card, then enemy</div></div>' +
    '</div></div>';
}

// ------------------------------------------------- reward / shop / rest etc
function rewardHtml() {
  const r = app.reward, run = app.run;
  let h = topbarHtml() + '<div class="center-wrap">';
  if (r.phase === 'relic') {
    h += '<h2>🏺 Choose a <b>relic</b></h2><div class="sub">Elites and bosses guard the sky’s best luggage.</div>' +
      '<div class="pick-row">' + r.relics.map(id => {
        const rel = RELIC_BY_ID[id];
        return '<button class="relic-pick" data-action="pick-relic" data-arg="' + id + '">' +
          '<div class="ricon">' + rel.icon + '</div><h3>' + esc(rel.name) + '</h3><p>' + esc(rel.text) + '</p></button>';
      }).join('') + '</div><button class="btn ghost" data-action="skip-relic">Skip relic</button>';
  } else {
    h += '<h2>⚔️ Victory! Choose a <b>card</b></h2>' +
      '<div class="reward-loot"><span class="loot-chip">🪙 +' + r.gold + ' gold</span>' +
      (r.potion ? '<span class="loot-chip">' + POTION_BY_ID[r.potion].icon + ' ' +
        esc(POTION_BY_ID[r.potion].name) + '</span>' : '') +
      '<span class="loot-chip">❤️ ' + run.hp + '/' + run.maxHp + '</span></div>' +
      '<div class="pick-row">' + r.cards.map(id =>
        cardHtml({ id, up: false }, { big: true, action: 'pick-card', arg: id })).join('') + '</div>' +
      '<button class="btn ghost" data-action="skip-card">Skip — keep the deck lean</button>';
  }
  return h + '</div>';
}
function shopHtml() {
  const s = app.shop, run = app.run;
  const price = (p) => '<div class="price' + (run.gold < p ? ' cant' : '') + '">🪙 ' + p + '</div>';
  return topbarHtml() + '<div class="center-wrap"><h2>🛒 The <b>Cloud Shop</b></h2>' +
    '<div class="sub">“Everything must go — preferably before the island drifts into Act ' +
    Math.min(4, run.act + 1) + '.” You have 🪙 <b>' + run.gold + '</b>.</div>' +
    '<div class="shop-grid"><div class="shop-row">' + s.cards.map((c, i) =>
      '<div class="shop-item' + (c.sold ? ' sold' : '') + '">' +
      cardHtml({ id: c.id, up: false }, { action: 'buy-card', arg: i }) + price(c.price) + '</div>').join('') +
    '</div><div class="shop-row">' +
    s.relics.map((r, i) => { const rel = RELIC_BY_ID[r.id];
      return '<div class="shop-item' + (r.sold ? ' sold' : '') + '"><button class="shop-small" ' +
        'data-action="buy-relic" data-arg="' + i + '"><div class="ricon">' + rel.icon + '</div><h4>' +
        esc(rel.name) + '</h4><p>' + esc(rel.text) + '</p></button>' + price(r.price) + '</div>'; }).join('') +
    s.potions.map((p, i) => { const pot = POTION_BY_ID[p.id];
      return '<div class="shop-item' + (p.sold ? ' sold' : '') + '"><button class="shop-small" ' +
        'data-action="buy-potion" data-arg="' + i + '"><div class="ricon">' + pot.icon + '</div><h4>' +
        esc(pot.name) + '</h4><p>' + esc(pot.text) + '</p></button>' + price(p.price) + '</div>'; }).join('') +
    '<div class="shop-item' + (s.removed ? ' sold' : '') + '"><button class="shop-small" ' +
    'data-action="buy-remove"><div class="ricon">✂️</div><h4>Card Removal</h4>' +
    '<p>Tear one card out of your ledger forever.</p></button>' + price(s.removePrice) + '</div>' +
    '</div></div><button class="btn" data-action="leave">Leave shop →</button></div>';
}
function restHtml() {
  const run = app.run;
  const healAmt = Math.round(run.maxHp * 0.3) + E.relicStats(run).restHealBonus;
  return topbarHtml() + '<div class="center-wrap"><div class="event-art">🏕️</div>' +
    '<h2>A quiet <b>camp</b> above the clouds</h2>' +
    '<div class="sub">Kettle on, ledger closed. ❤️ ' + run.hp + '/' + run.maxHp + '</div>' +
    '<div class="rest-row">' +
    '<button class="rest-opt" data-action="rest-heal"><div class="ricon">😴</div><h3>Rest</h3>' +
    '<p>Heal <b>' + healAmt + ' HP</b> and dream of solid ground.</p></button>' +
    '<button class="rest-opt" data-action="rest-upgrade"><div class="ricon">⚒️</div><h3>Upgrade</h3>' +
    '<p>Sharpen one card in your deck — upgraded cards hit harder, block more, draw deeper.</p></button>' +
    '</div></div>';
}
function eventHtml() {
  const ev = app.event;
  let h = topbarHtml() + '<div class="center-wrap"><div class="event-art">' + ev.icon + '</div>' +
    '<h2>' + esc(ev.name) + '</h2><div class="sub">' + esc(ev.body) + '</div>';
  if (app.eventResult) {
    h += '<div class="sub" style="font-size:18px;color:var(--ink)">“' + esc(app.eventResult) + '”</div>' +
      '<button class="btn" data-action="leave">Continue →</button>';
  } else {
    h += '<div class="choice-col">' + ev.choices.map((c, i) =>
      '<button class="choice" data-action="event-choice" data-arg="' + i + '">' + esc(c.label) + '</button>').join('') +
      '</div>';
  }
  return h + '</div>';
}
function treasureHtml() {
  const t = app.reward;
  return topbarHtml() + '<div class="center-wrap"><div class="event-art">💎</div>' +
    '<h2>Treasure <b>island!</b></h2>' +
    '<div class="sub">A chest chained to a weather vane, humming faintly.</div>' +
    '<div class="reward-loot"><span class="loot-chip">🪙 +' + t.gold + ' gold</span>' +
    (t.potion ? '<span class="loot-chip">' + POTION_BY_ID[t.potion].icon + ' ' +
      esc(POTION_BY_ID[t.potion].name) + '</span>' : '') + '</div>' +
    (t.relics && t.relics.length
      ? '<div class="pick-row">' + t.relics.map(id => { const rel = RELIC_BY_ID[id];
          return '<button class="relic-pick" data-action="pick-relic" data-arg="' + id + '">' +
            '<div class="ricon">' + rel.icon + '</div><h3>' + esc(rel.name) + '</h3><p>' + esc(rel.text) + '</p></button>';
        }).join('') + '</div>'
      : '<button class="btn" data-action="leave">Take it and go →</button>') + '</div>';
}
function draftHtml() {
  const d = app.draft;
  return topbarHtml() + '<div class="center-wrap"><h2>🃏 Draft your <b>deck</b></h2>' +
    '<div class="sub">Pick ' + (d.picked + 1) + ' of 15 — build a plan, then climb four acts with it.</div>' +
    '<div class="pick-row">' + d.choices.map(id =>
      cardHtml({ id, up: false }, { big: true, action: 'draft-pick', arg: id })).join('') + '</div>' +
    '<div class="sub">Drafted so far: ' + d.deck.map(c => esc(CARD_BY_ID[c.id].name)).join(' · ') + '</div></div>';
}
function pickCardHtml() {
  // generic "choose a card from your deck" (upgrade / remove)
  const run = app.run, mode = app.pickMode;
  const cards = run.deck.map((c, i) => ({ c, i })).filter(({ c }) =>
    mode === 'upgrade' ? !c.up && CARD_BY_ID[c.id].type !== 'curse' : true);
  return topbarHtml() + '<div class="center-wrap"><h2>' +
    (mode === 'upgrade' ? '⚒️ Upgrade a <b>card</b>' : '✂️ Remove a <b>card</b>') + '</h2>' +
    '<div class="sub">' + (mode === 'upgrade' ? 'The upgraded version replaces it in your deck.'
      : 'It is gone from your ledger forever.') + '</div>' +
    '<div class="deck-grid" style="justify-content:center;max-width:1120px;overflow:auto">' +
    cards.map(({ c, i }) => cardHtml(c, { action: 'pick-deck-card', arg: i })).join('') + '</div>' +
    '<button class="btn ghost" data-action="cancel-pick">Cancel</button></div>';
}
function endHtml(won) {
  const run = app.run, hero = E.heroOf(run);
  const score = E.finalScore(run, won);
  return '<div class="center-wrap"><div class="event-art">' + (won ? '🏆' : '💀') + '</div>' +
    '<h2>' + (won ? 'The ledger <b>balances!</b>' : 'The sky <b>collects</b> its debt') + '</h2>' +
    '<div class="sub">' + (won
      ? hero.name + ' stamps the final page. Every island below owes you a drink.'
      : hero.name + ' fell in Act ' + run.act + ', floor ' + run.floor + '. The clouds keep the receipt.') + '</div>' +
    '<div class="score-table">⚔️ Kills ' + run.kills + ' · 💀 Elites ' + run.elitesKilled +
    ' · 🃏 Deck ' + run.deck.length + ' · 🏺 Relics ' + run.relics.length + '<br>' +
    '🪙 Gold ' + run.gold + ' · ❤️ HP ' + Math.max(0, run.hp) + ' · 🌱 Seed ' + esc(run.seed) +
    '<div class="total">⭐ ' + score + ' points</div></div>' +
    '<div style="display:flex;gap:12px"><button class="btn coral" data-action="again">↻ New run</button>' +
    '<button class="btn ghost" data-action="deck">View final deck</button></div></div>';
}

// ---------------------------------------------------------------- overlays
function overlayHtml() {
  if (!app.overlay) return '';
  const run = app.run;
  let body = '';
  if (app.overlay === 'deck' || app.overlay === 'draw' || app.overlay === 'discard') {
    let cards, title;
    if (app.overlay === 'deck') { cards = run ? run.deck : []; title = '🗂️ Your deck (' + cards.length + ')'; }
    else if (app.overlay === 'draw') { cards = app.combat.drawPile; title = '🃏 Draw pile (' + cards.length + ', shuffled order hidden)'; }
    else { cards = app.combat.discardPile.concat(app.combat.exhaustPile); title = '🗑️ Discard + exhaust (' + cards.length + ')'; }
    const sorted = cards.slice().sort((a, b) =>
      CARD_BY_ID[a.id].cost - CARD_BY_ID[b.id].cost || a.id.localeCompare(b.id));
    body = '<h2>' + title + '</h2><div class="deck-grid">' +
      sorted.map(c => cardHtml(c, {})).join('') + '</div>';
  } else if (app.overlay === 'help') {
    body = '<h2>📖 How to play SKYLEDGER</h2><div class="help-grid">' +
      '<div><b>Goal.</b> Climb 4 acts of floating islands. Each act’s branching map ends at a 👑 boss. Beat the Grand Auditor to balance the ledger.</div>' +
      '<div><b>Combat.</b> You have 3 ⚡ Energy per turn and draw 5 cards. Click a card, then click an enemy to target it (or drag). <kbd>E</kbd> ends your turn.</div>' +
      '<div><b>Intents.</b> The badge above each enemy is exactly what it will do next: ⚔️ attack, 🛡️ block, 💪 buff, ⬇️ debuff, 🧪 venom, 👥 summon, ⚡ charged double hit.</div>' +
      '<div><b>Block & Plating.</b> 🛡️ Block absorbs damage, then expires. 🧱 Plating grants Block every turn. 🌹 Thorns hurts attackers back per hit.</div>' +
      '<div><b>Venom.</b> 🧪 Ticks at the start of the victim’s turn for its stack count, then drops by 1. Double it with Catalyst!</div>' +
      '<div><b>Vulnerable / Weak.</b> 🎯 Vulnerable takes +50% attack damage. 💪↓ Weak deals −25%. Both tick down each turn.</div>' +
      '<div><b>Build.</b> After fights pick 1 of 3 cards (or skip). Elites 💀 and bosses 👑 drop relics 🏺. Shops 🛒 sell cards/relics/potions and card removal. Rest 🏕️ heals or upgrades.</div>' +
      '<div><b>Modes.</b> Ascension stacks 10 handicaps, Endless loops acts harder, Boss Rush is 6 bosses, Draft builds your deck first, Daily is today’s shared seed.</div>' +
      '<div><b>Keys.</b> <kbd>1</kbd>–<kbd>9</kbd> play card · <kbd>E</kbd> end turn · <kbd>D</kbd> deck · <kbd>M</kbd> map · <kbd>H</kbd> help · <kbd>Esc</kbd> pause/close.</div>' +
      '<div><b>Potions.</b> Click a potion in the top bar during combat to drink it. Slots are limited — use them before you lose them.</div>' +
      '</div>';
  } else if (app.overlay === 'pause') {
    body = '<h2>⏸️ Paused</h2><div class="help-grid">' +
      '<div><b>Sound:</b> <button class="btn ghost" data-action="mute">' + (muted ? '🔇 Off' : '🔊 On') + '</button></div>' +
      '<div><b>Seed:</b> ' + (run ? esc(run.seed) : '—') + ' · <b>Mode:</b> ' + (run ? run.mode : '—') + '</div>' +
      '<div>Your run auto-saves at every island. Closing the tab is safe.</div>' +
      '<div><button class="btn ghost" data-action="abandon">🏳️ Abandon run</button></div></div>';
  }
  return '<div class="overlay" data-action="overlay-bg"><div class="sheet panel">' +
    '<div class="close-row"><span></span><button class="btn ghost" data-action="close-overlay">✕ Close</button></div>' +
    body + '</div></div>';
}

export function render() {
  const run = app.run;
  document.body.className = (app.frozen ? 'frozen ' : '') + (run ? 'act' + run.act : '');
  let h = '';
  switch (app.screen) {
    case 'title': h = titleHtml(); break;
    case 'map': h = mapHtml(); break;
    case 'combat': h = combatHtml(); break;
    case 'reward': h = rewardHtml(); break;
    case 'shop': h = shopHtml(); break;
    case 'rest': h = restHtml(); break;
    case 'event': h = eventHtml(); break;
    case 'treasure': h = treasureHtml(); break;
    case 'draft': h = draftHtml(); break;
    case 'pick': h = pickCardHtml(); break;
    case 'victory': h = endHtml(true); break;
    case 'defeat': h = endHtml(false); break;
    default: h = titleHtml();
  }
  root().innerHTML = h + overlayHtml();
}

// ------------------------------------------------------------ save / load
const SAVE_KEY = 'skyledger-save';
function saveRun() {
  if (!app.run || app.frozen) return;
  const r = app.run;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      heroId: r.heroId, mode: r.mode, ascension: r.ascension, seed: r.seed,
      hp: r.hp, maxHp: r.maxHp, gold: r.gold, deck: r.deck, relics: r.relics,
      potions: r.potions, act: r.act, loop: r.loop, floor: r.floor, score: r.score,
      kills: r.kills, elitesKilled: r.elitesKilled, pos: r.pos, visited: r.visited,
      bossIndex: r.bossIndex, reviveUsed: r.reviveUsed,
      map: r.map, screen: app.screen === 'combat' ? 'map' : app.screen,
    }));
  } catch (e) { /* ignore */ }
}
function loadSavedRun() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

// ------------------------------------------------------------------- flow
export function startRun() {
  const seedInput = document.getElementById('seed');
  app.seedText = seedInput ? seedInput.value.trim() : app.seedText;
  let seed = app.seedText;
  if (app.modeSel === 'daily') {
    const d = new Date();
    seed = 'daily-' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  app.run = E.newRun({ heroId: app.heroSel, mode: app.modeSel, ascension: app.ascSel, seed: seed || undefined });
  app.meta.runs = (app.meta.runs || 0) + 1; saveMeta();
  app.selected = -1; app.overlay = null;
  sfx.power();
  if (app.modeSel === 'draft') {
    app.draft = { picked: 0, deck: [], choices: E.rollCardRewards(app.run, 'elite') };
    app.screen = 'draft';
  } else if (app.modeSel === 'bossrush') {
    beginCombat('boss');
  } else {
    app.screen = 'map';
    toast('Act I — choose your first island ⚔️');
  }
  saveRun(); render();
}
function beginCombat(tier) {
  app.combat = E.startCombat(app.run, tier);
  app.screen = 'combat'; app.selected = -1; app.lastFloaters = 0;
  sfx.turn();
}
function afterCombatWon() {
  const run = app.run, tier = app.combat.tier;
  E.afterCombat(run, tier);
  const rewards = E.combatRewards(run, tier);
  E.gainGold(run, rewards.gold);
  if (rewards.potion && run.potions.length < E.potionSlots(run)) run.potions.push(rewards.potion);
  else rewards.potion = null;
  app.reward = Object.assign(rewards, { tier, phase: rewards.relics.length ? 'relic' : 'card' });
  app.screen = 'reward';
  sfx.win();
  saveRun();
}
function finishReward() {
  const run = app.run, tier = app.reward.tier;
  app.reward = null;
  if (tier === 'boss') {
    const next = E.advanceAct(run);
    if (next === 'victory') { endRun(true); return; }
    if (run.mode === 'bossrush') { beginCombat('boss'); saveRun(); render(); return; }
    toast('Act ' + run.act + ' — ' + ACTS[run.act - 1].name.split('·')[1].trim() + ' 🏝️');
  }
  app.screen = 'map';
  saveRun(); render();
}
function endRun(won) {
  const score = E.finalScore(app.run, won);
  if (won) app.meta.wins = (app.meta.wins || 0) + 1;
  app.meta.best = Math.max(app.meta.best || 0, score);
  saveMeta(); clearSave();
  app.screen = won ? 'victory' : 'defeat';
  if (won) sfx.win(); else sfx.lose();
  render();
}
function enterNode(node) {
  const run = app.run;
  run.pos = node.id; run.visited.push(node.id); run.floor++;
  run.score += 15;
  sfx.click();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') beginCombat(node.type);
  else if (node.type === 'shop') { app.shop = E.genShop(run); app.screen = 'shop'; }
  else if (node.type === 'rest') app.screen = 'rest';
  else if (node.type === 'event') { app.event = E.rollEvent(run); app.eventResult = null; app.screen = 'event'; }
  else if (node.type === 'treasure') {
    const gold = run.rng.int(45, 80);
    E.gainGold(run, gold);
    const potion = run.rng.chance(0.6) ? run.rng.pick(['heal-potion', 'energy-potion', 'fire-potion', 'draw-potion']) : null;
    if (potion && run.potions.length < E.potionSlots(run)) run.potions.push(potion);
    app.reward = { gold, potion: run.potions.includes(potion) ? potion : null,
      relics: E.relicStats(run).treasureRelicChoice ? E.rollRelicChoices(run, 2) : [], tier: 'treasure' };
    app.screen = 'treasure';
    sfx.gold();
  }
  saveRun(); render();
}
function checkCombatAfterAction() {
  const combat = app.combat;
  if (combat.floaters.length > app.lastFloaters) {
    const kinds = combat.floaters.slice(app.lastFloaters).map(f => f.kind);
    if (kinds.includes('hurt')) { sfx.hurt(); shake(); }
    else if (kinds.includes('dmg') || kinds.includes('kill')) sfx.hit();
    else if (kinds.includes('venom')) sfx.venom();
    else if (kinds.includes('heal')) sfx.heal();
    else if (kinds.includes('gold')) sfx.gold();
    else if (kinds.includes('block')) sfx.block();
    app.lastFloaters = combat.floaters.length;
  }
  if (combat.over) {
    if (combat.won) setTimeout(() => { afterCombatWon(); render(); }, app.frozen ? 0 : 650);
    else setTimeout(() => endRun(false), app.frozen ? 0 : 800);
  }
}
function shake() {
  const el = document.getElementById('combat-root');
  if (el && !app.frozen) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
}
function tryPlayCard(index, targetUid) {
  const combat = app.combat, inst = combat.hand[index];
  if (!inst) return;
  if (!E.canPlay(combat, inst)) { toast('Not enough energy ⚡'); return; }
  if (E.needsTarget(inst) && targetUid === undefined &&
      combat.enemies.filter(e => e.hp > 0).length > 1) {
    app.selected = app.selected === index ? -1 : index;
    sfx.click(); render(); return;
  }
  const def = CARD_BY_ID[inst.id];
  if (E.playCard(app.run, combat, index, targetUid)) {
    app.selected = -1;
    sfx.card();
    if (def.type === 'power') sfx.power();
    render(); checkCombatAfterAction();
  }
}

// ----------------------------------------------------------------- actions
export function handleAction(action, arg, el) {
  const run = app.run;
  switch (action) {
    case 'hero': app.heroSel = arg; sfx.click(); render(); break;
    case 'mode': app.modeSel = arg; sfx.click(); render(); break;
    case 'asc': app.ascSel = Math.max(1, Math.min(10, app.ascSel + Number(arg))); render(); break;
    case 'start': startRun(); break;
    case 'continue': {
      const s = loadSavedRun();
      if (!s) break;
      app.run = Object.assign({}, s, { rng: E.makeRng(s.seed + ':resume:' + s.floor + ':' + s.act) });
      app.screen = s.screen === 'reward' || s.screen === 'shop' ? 'map' : (s.screen || 'map');
      if (app.screen === 'draft') app.screen = 'map';
      toast('Run resumed 🌱 ' + s.seed);
      render(); break;
    }
    case 'again': app.screen = 'title'; app.run = null; app.combat = null; render(); break;
    case 'abandon': clearSave(); app.screen = 'title'; app.run = null; app.overlay = null; render(); break;
    case 'node': enterNode(run.map.nodes[arg]); break;
    case 'card': tryPlayCard(Number(arg)); break;
    case 'enemy':
      if (app.selected >= 0) tryPlayCard(app.selected, Number(arg));
      break;
    case 'endturn': {
      if (app.screen !== 'combat' || app.combat.over) break;
      app.selected = -1;
      E.endTurn(run, app.combat);
      sfx.turn(); render(); checkCombatAfterAction();
      break;
    }
    case 'potion': {
      if (app.screen !== 'combat') { toast('Potions are drunk in combat 🧪'); break; }
      if (E.usePotion(run, app.combat, Number(arg))) { sfx.heal(); render(); checkCombatAfterAction(); }
      break;
    }
    case 'pile': app.overlay = arg; render(); break;
    case 'deck': app.overlay = 'deck'; render(); break;
    case 'help': app.overlay = 'help'; render(); break;
    case 'pause': app.overlay = 'pause'; render(); break;
    case 'mute': setMuted(!muted); render(); break;
    case 'close-overlay': app.overlay = null; render(); break;
    case 'overlay-bg': if (el && el.classList.contains('overlay')) { app.overlay = null; render(); } break;
    case 'pick-card':
      run.deck.push({ id: arg, up: false });
      toast('Added ' + CARD_BY_ID[arg].name + ' 🃏'); sfx.card();
      finishReward(); break;
    case 'skip-card': finishReward(); break;
    case 'pick-relic': {
      E.gainRelic(run, arg);
      toast(RELIC_BY_ID[arg].icon + ' ' + RELIC_BY_ID[arg].name + ' acquired!'); sfx.power();
      if (app.screen === 'treasure') { app.reward = null; app.screen = 'map'; saveRun(); render(); }
      else { app.reward.phase = 'card'; saveRun(); render(); }
      break;
    }
    case 'skip-relic': app.reward.phase = 'card'; render(); break;
    case 'buy-card': {
      const item = app.shop.cards[Number(arg)];
      if (run.gold < item.price) { toast('Not enough gold 🪙'); break; }
      run.gold -= item.price; item.sold = true;
      run.deck.push({ id: item.id, up: false }); sfx.gold(); saveRun(); render(); break;
    }
    case 'buy-relic': {
      const item = app.shop.relics[Number(arg)];
      if (run.gold < item.price) { toast('Not enough gold 🪙'); break; }
      run.gold -= item.price; item.sold = true;
      E.gainRelic(run, item.id); sfx.power(); saveRun(); render(); break;
    }
    case 'buy-potion': {
      const item = app.shop.potions[Number(arg)];
      if (run.gold < item.price) { toast('Not enough gold 🪙'); break; }
      if (run.potions.length >= E.potionSlots(run)) { toast('Potion slots full 🧪'); break; }
      run.gold -= item.price; item.sold = true;
      run.potions.push(item.id); sfx.gold(); saveRun(); render(); break;
    }
    case 'buy-remove': {
      if (run.gold < app.shop.removePrice) { toast('Not enough gold 🪙'); break; }
      app.pickMode = 'remove'; app.screen = 'pick'; render(); break;
    }
    case 'pick-deck-card': {
      const idx = Number(arg);
      if (app.pickMode === 'upgrade') {
        run.deck[idx].up = true;
        toast('Upgraded ' + CARD_BY_ID[run.deck[idx].id].name + '+ ⚒️');
        app.screen = 'map';
      } else {
        const removed = run.deck.splice(idx, 1)[0];
        run.gold -= app.shop.removePrice; app.shop.removed = true;
        toast('Removed ' + CARD_BY_ID[removed.id].name + ' ✂️');
        app.screen = 'shop';
      }
      app.pickMode = null; sfx.power(); saveRun(); render(); break;
    }
    case 'cancel-pick':
      app.screen = app.pickMode === 'remove' ? 'shop' : 'rest';
      app.pickMode = null; render(); break;
    case 'rest-heal': {
      const amt = Math.round(run.maxHp * 0.3) + E.relicStats(run).restHealBonus;
      E.heal(run, amt); sfx.heal();
      toast('Rested +' + amt + ' HP 😴');
      app.screen = 'map'; saveRun(); render(); break;
    }
    case 'rest-upgrade': app.pickMode = 'upgrade'; app.screen = 'pick'; render(); break;
    case 'event-choice': {
      const choice = app.event.choices[Number(arg)];
      const out = E.applyEventChoice(run, choice);
      app.eventResult = choice.text;
      if (out.fight) {
        toast('⚔️ Ambush!');
        setTimeout(() => { beginCombat(out.fight); render(); }, 900);
      }
      sfx.click(); saveRun(); render(); break;
    }
    case 'draft-pick': {
      const d = app.draft;
      d.deck.push({ id: arg, up: false }); d.picked++;
      sfx.card();
      if (d.picked >= 15) {
        run.deck = d.deck;
        app.draft = null; app.screen = 'map';
        toast('Draft complete — 15 cards, 4 acts 🃏');
      } else {
        d.choices = E.rollCardRewards(run, d.picked % 5 === 4 ? 'boss' : 'elite');
      }
      saveRun(); render(); break;
    }
    case 'leave': app.screen = 'map'; app.shop = null; app.event = null; app.reward = null; saveRun(); render(); break;
  }
}

export function handleKey(key) {
  if (app.overlay) {
    if (key === 'Escape' || key.toLowerCase() === 'd' || key.toLowerCase() === 'h') {
      app.overlay = null; render();
    }
    return;
  }
  const k = key.toLowerCase();
  if (key === 'Escape') { app.overlay = 'pause'; render(); return; }
  if (k === 'h') { app.overlay = 'help'; render(); return; }
  if (k === 'd' && app.run) { app.overlay = 'deck'; render(); return; }
  if (k === 'm' && app.run && app.screen === 'combat') { toast('Finish the fight first ⚔️'); return; }
  if (app.screen === 'combat') {
    if (k === 'e') { handleAction('endturn'); return; }
    const n = parseInt(key, 10);
    if (n >= 1 && n <= 9 && app.combat.hand[n - 1]) tryPlayCard(n - 1);
  }
  if (app.screen === 'title' && key === 'Enter') startRun();
}

// ------------------------------------------------------- screenshot states
// ?shot=cover|combat|map|boss freezes a real, rich mid-run state built by
// the engine itself (seeded), so screenshots are honest renders of play.
export function setupShot(name) {
  app.frozen = true;
  document.body.classList.add('frozen');
  if (name === 'cover') {
    app.screen = 'title'; app.heroSel = 'captain'; app.modeSel = 'standard';
    render(); return;
  }
  const heroId = name === 'map' ? 'alchemist' : name === 'boss' ? 'warden' : 'captain';
  const run = E.newRun({ heroId, mode: 'standard', seed: 'skyledger-shot-' + name });
  app.run = run;
  // a believable mid-run ledger: extra cards, relics, potions, gold
  const extra = name === 'boss'
    ? ['living-fortress', 'rampart', 'body-slam', 'skyfall', 'bramble-heart', 'quake-step']
    : name === 'map'
      ? ['noxious-bloom', 'venom-coat', 'grand-elixir', 'distill', 'acid-rain']
      : ['flurry', 'grand-finale', 'blade-dance', 'duellist', 'broadside', 'momentum'];
  extra.forEach((id, i) => run.deck.push({ id, up: i % 2 === 0 }));
  run.relics.push('kite-silk', 'ledger-lens', 'ember-heart', 'coral-crown', 'storm-bell', 'gilded-abacus');
  run.potions = ['heal-potion', 'energy-potion', 'fire-potion'];
  run.gold = name === 'boss' ? 212 : 148;
  run.kills = name === 'boss' ? 41 : 17; run.elitesKilled = name === 'boss' ? 5 : 2;
  run.score = name === 'boss' ? 2840 : 1120;

  if (name === 'map') {
    run.act = 3; run.floor = 15;
    run.map = E.genMap(run.rng, 3);
    // walk a plausible path down the first four rows
    let node = run.map.nodes[run.map.rows[0][0]];
    run.visited = [node.id];
    for (let r = 0; r < 3; r++) {
      node = run.map.nodes[node.next[0]];
      run.visited.push(node.id);
    }
    run.pos = node.id;
    run.hp = 47; run.maxHp = 70;
    app.screen = 'map'; render(); return;
  }
  if (name === 'boss') {
    run.act = 4; run.floor = 27; run.hp = 63; run.maxHp = 96;
    app.combat = E.startCombat(run, 'boss', 'grand-auditor');
    const c = app.combat;
    c.enemies.push(Object.assign(E.startCombat(run, 'battle').enemies[0],
      { defId: 'star-auditor', name: 'Star Auditor', icon: '🔭', tier: 'normal', hp: 54, maxHp: 86 }));
    const boss = c.enemies[0];
    boss.hp = 186; boss.venom = 6; boss.vuln = 2; boss.block = 12;
    boss.intent = ENEMY_BY_ID['grand-auditor'].moves[2]; // Audit Trail 13×3
    c.enemies[1].intent = ENEMY_BY_ID['star-auditor'].moves[0];
    c.player.block = 18; c.player.plating = 6; c.player.thorns = 5; c.player.str = 2;
    c.turn = 4; c.energy = 3;
    c.hand = [{ id: 'living-fortress', up: true }, { id: 'body-slam', up: true },
      { id: 'avalanche', up: false }, { id: 'rampart', up: false },
      { id: 'quake-step', up: true }, { id: 'bulwark', up: true }];
    c.drawPile = run.deck.slice(0, 9); c.discardPile = run.deck.slice(9, 15);
    app.screen = 'combat'; render(); return;
  }
  // combat: Act II, three enemies with readable intents and statuses
  run.act = 2; run.floor = 11; run.hp = 54; run.maxHp = 72;
  app.combat = E.startCombat(run, 'battle');
  const c = app.combat;
  const mk = (defId, hp, maxHp, intentIdx, extra) => {
    const def = ENEMY_BY_ID[defId];
    return Object.assign({ defId, name: def.name, icon: def.icon, tier: def.tier,
      hp, maxHp, block: 0, str: 0, weak: 0, vuln: 0, venom: 0, charged: false,
      intent: def.moves[intentIdx], uid: Math.floor(run.rng() * 1e9) }, extra || {});
  };
  c.enemies = [
    mk('coral-knight', 41, 56, 0, { block: 12, vuln: 2 }),
    mk('reef-eel', 33, 46, 1, { venom: 5 }),
    mk('jelly-drifter', 28, 42, 0, { weak: 1 }),
  ];
  c.player.block = 11; c.player.plating = 2; c.player.str = 2; c.player.dex = 1;
  c.turn = 3; c.energy = 3;
  c.hand = [{ id: 'flurry', up: true }, { id: 'grand-finale', up: false },
    { id: 'parry', up: true }, { id: 'tailwind', up: false },
    { id: 'broadside', up: false }, { id: 'duellist', up: true }];
  c.drawPile = run.deck.slice(0, 8); c.discardPile = run.deck.slice(8, 13);
  app.screen = 'combat'; render();
}
