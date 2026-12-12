# KARTU REMBULAN — The Moonlit Deck

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Wanxt27/best-roguelike-deckbuilder-game-20261212-1600-entry/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Wanxt27/best-roguelike-deckbuilder-game-20261212-1600-entry/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder set in a moonlit Indonesian night archipelago.
You are the keeper of a floating lighthouse. Storm spirits — reef crabs,
lantern jellyfish, ink octopuses, drowned sailors' ghosts — are climbing
the islands to snuff your light. Draft mantra cards, hoard relics, read
every enemy intent, and choose your path across a branching map until the
**Leviathan Rembulan** rises on the final floor.

## How to play

- **Map:** pick a glowing room each floor — Battle, Elite (win a relic),
  Rest (heal or upgrade a card), Shop (cards, relic, card removal), or
  Event (unknown waters). Every path ends at the Boss on floor 13.
- **Combat:** you draw 5 cards and get **3 Energy** per turn (the big blue
  orb). Click a card (or press `1`–`9`), then click an enemy to target it.
  `E` / Enter ends the turn.
- **Intents:** the badge above each enemy shows exactly what it will do
  next — sword = attack damage, shield = block, arrows = buff/debuff.
  Plan your block and kills around them.
- **Deckbuilding:** win battles to draft 1 of 3 cards (common / uncommon /
  rare, each with an upgraded `+` version), buy cards and relics in shops,
  burn weak cards to keep the deck lean, and upgrade at rest sites.
- **Status effects:** Vulnerable (+50% damage taken), Weak (−25% damage
  dealt), Poison (ticks every turn), Strength, Thorns, Regen, Block.
- **Relics & potions:** 8 passive relics (extra energy, extra draw,
  thorns, gold, …) and 3 clickable potions in the top bar.
- **Keys:** `H` help · `P` pause · `M` mute · `Esc` cancel selection.
  Runs are seeded; death and victory screens report your run stats.

## Features

- 28 original mantra cards (Attack / Skill / Power) with procedural
  SVG art, rarity frames, and full upgrade paths
- 11 storm-spirit enemy types with distinct intent patterns, 2 elites,
  and a 210-HP boss with a six-move cycle
- Branching 13-floor map with battles, elites, rests, shops, and events
- Animated night-sea scene: moon, sweeping lighthouse beam, island
  silhouettes, moon-glitter water, waves, and fireflies — all procedural
- Floating damage numbers, hit/lunge animations, status chips, block
  shields, draw/discard/exhaust piles with counts
- Procedural WebAudio sound effects (mutable), zero network requests,
  zero external assets — plain static files under `game/`

## Run it

Serve `game/` with any static HTTP server and open `index.html` in
desktop Chrome. `?shot=1` … `?shot=4` load frozen showcase presets
(opening combat, mid-game statuses, the map, the boss fight).
