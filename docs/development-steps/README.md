# RetroVerse: Step-by-Step Development Plan

> *"From Childhood Memories to Digital Creations."*

This folder splits the big project into small steps. We do **one step at a time**, finish it, test it, and only start the next step after your approval.

---

## The big idea

**One platform holds every game.**

```text
┌──────────────────────── RetroVerse (the platform) ─────────────────────────┐
│  Player profile · Total score · Badges · Recently played                   │
│                                                                            │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐                       │
│  │ Classic  │ │ Nokia /  │ │  Early   │ │  Classic │   ← game categories   │
│  │   PC     │ │  Java    │ │ Android  │ │   Mini   │                       │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘                       │
│                                                                            │
│  Every game:  Level 1 → Level 2 → Level 3 … (unlock, 1–3 stars per level)  │
│  Every result: score card → Share (Facebook, Instagram, LinkedIn,          │
│                Snapchat, WhatsApp, YouTube) or post straight to a Story    │
└────────────────────────────────────────────────────────────────────────────┘
```

1. **Platform:** one home page that lists all the games, by category.
2. **Levels:** every game has levels. You unlock them one by one and earn 1–3 stars on each.
3. **Score:** each game keeps its own best score, and the platform adds everything up into one **total score**.
4. **Share:** after a game, the player gets a score card image they can share on social media or post as a **Story**.
5. **Games:** 120 games, built slowly, easiest first.

---

## The steps

| Step | Name | What we build | Status |
|---|---|---|---|
| **0** | [Environment setup](00-environment-setup.md) | Tools, local server, Git, GitHub, GitHub Pages | ✅ Done |
| **1** | [Platform design](01-platform-design.md) | Decisions on paper: folders, game catalog, score rules, look and feel | ⬜ |
| **2** | [Platform hub](02-platform-hub.md) | The home page: game library, categories, profile, total score | ⬜ |
| **3** | [Levels and scores](03-levels-and-scores.md) | A small shared "platform connector", plus levels and scores in the 5 existing games | ⬜ |
| **4** | [Social sharing](04-social-sharing.md) | Score card images, Share button, Stories, gameplay clips | ⬜ |
| **5** | [Install as an app](05-install-as-app.md) | Works offline, can be installed on phone and PC | ⬜ |
| **6** | [Game production](06-game-production.md) | The 120-game roadmap, one game at a time, easiest first | ⬜ |
| **7** | [Online features (optional, later)](07-online-features.md) | Global leaderboard, accounts, needs a server | ⬜ |

Steps 0–5 build the **platform**. Step 6 is the long road of **games**, and it never stops. Step 7 is optional.

---

## Where we are today (2026-12-26)

| Item | Status |
|---|---|
| Repository | Local folder `my-game-collection/`, on GitHub at [NAHIDURZAMAN/retroverse-all-in1](https://github.com/NAHIDURZAMAN/retroverse-all-in1) |
| Finished games | 150: Tic Tac Toe, Snake, Pong, Brick Breaker, Minesweeper, Rock Paper Scissors, Memory Match, Hangman, Tower of Hanoi, Whack-a-Mole, Four in a Row, 2048, Word Search, Snakes and Ladders, Sudoku, Canyon Rider, Neon Moto Rush, Apex Circuit, Mancala, Lantern Keys, Kite Drift, Maze Serpent, Marble Descent, Cloud Hopper, Moon Garrison, Swarm Garden, Nebula Runner, Galactic Henhouse, Fjord Falcon, Kaleido Break, Pip’s Crossing, Gemfall Foundry, Skyline Stacker, Orchard Gems, Big Top Dash, Reef Riser, Lamplight Solitaire, Silkweaver, Harbor FreeCell, Teahouse Checkers, Bubble Bakery, Lantern Maze, Quarry Blasters, River Pearls, Clubhouse Pool, Moonlight Bowling, Market Slicer, Rocket Postman, Royal Courtyard, Catapult Castaways, Bouncy Burrow, Little Fair, Tiny Builders, Garage Encore, Duckling Parade, Pocket Sprout, Cellar Explorer, Meadow Leaper, Frost Tumble, Jewel Delver, Goldvein Mine, Comet Pinball, Tilt Orb, Ridge Rover, Parking School, Snip & Snack, Thirsty Garden, Gadget Garage, Ruin Sprinter, Tramline Dash, Iron Sparrow, Dune Convoy, Canal Brawlers, Dojo Rivals, Silhouette Duel, Carnival Gallery, Pumpkin Patrol, Hedgerow Defense, Sandglass Palace, Rooftop Courier, Museum Shadows, Relic Warden, Village Football, Spot Kick Hero, Scrapyard Bikers, Dusk Drag, Monsoon Rally, City Cabbie, Island Errands, Siren Chase, Harbor Hero, Frontier Banners, Castle Keepers, Card Citadel, Pebble Flip, Five Stones, Ink Boxes, Mill Masters, Sunset Backgammon, Courtyard Ludo, Carrom Club, Bamboo Dominoes, Lucky Pips, Velvet Hearts, Spade Society, Twenty-One Tides, Desert Pyramids, Three Summits, Jade Tiles, Picture Slide, Warehouse Wombat, Firefly Switch, Mosaic Clues, Sum Gardens, Lantern Loops, Ribbon Link, Pipe Works, Prism Paths, Patchwork Jigsaw, Letter Loom, Morning Crossword, Keyboard Knights, Number Rockets, Echo Chimes, Quick Spark, Crater Lander, Rock Drifter, Sky Shield, Beetle Bramble, Mole Miner, Penguin Push, Glow Trails, Frost Puck, Rally Table, Hoop Yard, Bullseye Meadow, Tavern Darts, Windmill Greens, Powder Slalom, Wave Rider, Willow Pond Fishing, Gully Cricket, Shuttle Court, River Regatta, Cave Copter, Balloon Fiesta, Anthill Trails, Brigade Heroes, Green Acre, Star Prospector (games 06–150 already have levels and stars) |
| Public link (GitHub Pages) | [nahidurzaman.github.io/retroverse-all-in1](https://nahidurzaman.github.io/retroverse-all-in1/) |
| Dev tools | `npm run serve`, `npm test` (Chrome + Firefox), `npm run lint` |
| Platform hub | Not started |
| Levels / total score / sharing | Not started |

---

## Rules for every step

1. Work on **one step only**.
2. Explain the plan before writing code.
3. Build it completely: no placeholders.
4. Test it in Chrome and Firefox (Windows + Linux), desktop and phone sizes.
5. Never break or overwrite finished work.
6. Update the documentation.
7. Mark the step ✅ in the table above.
8. **Wait for your approval** before the next step.

## One important rule about the game list

The master list names famous commercial games (Road Rash, Super Mario, Angry Birds, Subway Surfers…). We build **original games in the same genre**: our own name, characters, art, sound and levels. A famous title is only the *inspiration* for the genre. We never copy a game's name, characters, graphics, music, levels or look. This also keeps the repository safe to publish. Details are in [Step 6](06-game-production.md).
