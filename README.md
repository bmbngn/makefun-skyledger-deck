# makefun-skyledger-deck

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/bmbngn/makefun-skyledger-deck/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/bmbngn/makefun-skyledger-deck/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**SKYLEDGER** — entry for the make.fun bounty **Make the best roguelike
deckbuilder game**. A bright-sky roguelike deckbuilder: parchment ledger
pages, teal ink, coral seals, floating islands. Every island is a page,
every debt a boss fight.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests: `game/index.html` plus plain ES modules
under `game/src/`. Keyboard + mouse: click a card then an enemy (or drag),
`1`–`9` play a card, `E` end turn, `D` deck, `M` map, `H` help, `Esc` pause.

## What's inside

- **77 cards** (attack / skill / power, 3 rarities + starters, cost 0–3 and
  X, every card upgradeable) with real keywords: multi-hit, block, plating,
  strength, dexterity, vulnerable, weak, venom, draw, discard, exhaust,
  retain, energy gain, thorns, heal, gold, copy/echo.
- **3 heroes** with distinct decks, starting relics and synergies: Aurelia
  the combo Sky Captain, Veska the venom-and-draw Cloud Alchemist, Bram the
  plating-and-thorns Sky Warden.
- **4 acts** (Paper Isles → Coral Reefs → Ember Foundries → Crown of Winds),
  each a branching map of battle / elite / shop / rest / event / treasure
  nodes ending at a boss.
- **24 enemies, 8 elites, 6 bosses**, all with readable intents (attack,
  block, buff, debuff, venom, summon, charge, curse) that change each turn.
- **32 relics, 10 potions**, shops with card removal, rest sites (heal or
  upgrade), 12 story events with real consequences, treasure islands,
  1-of-3 card rewards, deck/draw/discard viewers.
- **6 modes**: Standard, Ascension (10 stacking handicaps), Endless,
  Boss Rush (6 bosses), Draft (build a 15-card deck), Daily seeded run —
  plus custom seeds, deterministic seeded RNG, run auto-save, meta progress,
  synthesized WebAudio SFX and wind ambience, floating damage numbers.

## Structure

- `game/src/data.js` — all content as data: heroes, cards, relics, potions,
  enemies, events, acts, ascension, modes.
- `game/src/engine.js` — pure game logic (seeded RNG, map generation,
  combat resolution, rewards, shop, events); no DOM, so it can be
  simulated headless.
- `game/src/ui.js` — screens and rendering (title, map, combat, rewards,
  shop, rest, events, overlays, screenshot states).
- `game/src/audio.js` — WebAudio synth SFX + wind; no audio files.
- `game/src/main.js` — boot, event delegation, drag-to-target, keyboard.
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the
  output dir and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — 1280×800 renders of the game's own `?shot=` states.
