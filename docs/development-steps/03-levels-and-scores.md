# Step 3: Levels and Scores (connecting games to the platform)

**Goal:** every game reports its scores, levels and stars to the platform, and the 5 existing games get proper level systems.

---

## 3.1 The platform connector (`platform/retroverse.js`)

A **very small** shared file (about 100 lines) that games can use:

```js
RetroVerse.levelComplete("snake", { level: 3, score: 420, stars: 2 });
RetroVerse.gameOver("snake", { score: 420 });
RetroVerse.getProgress("snake");   // → which levels are unlocked, stars, best score
RetroVerse.showShare({ … });       // opens the share panel (Step 4)
```

**Key rule:** a game must still work on its own. If the connector file is missing, for example when the game is opened alone, the calls simply do nothing. That way games stay independent, as the original plan asked.

## 3.2 Upgrade the first 5 games, one at a time

Games 06–15 already have levels, stars and saved progress (localStorage key `retroverse:<game-id>`, format `{ version: 1, unlocked, levels: { "1": { stars, best } } }`). They only need the connector calls. Games 01–05 need the full upgrade:

Each game gets a level select screen, unlockable levels, stars, and connector calls. One game per sub-step, each tested and approved:

| Sub-step | Game | Level idea |
|---|---|---|
| 3.2a | Tic Tac Toe | Levels = harder CPU, then special boards (4×4, "connect 4 in a row" on 5×5), win X games to clear |
| 3.2b | Snake | Levels = target length, faster speed, maze walls |
| 3.2c | Pong | Levels = smarter / faster CPU opponents, smaller paddle |
| 3.2d | Brick Breaker | Already has 5 levels → expand to 10+, stars by lives left and time |
| 3.2e | Minesweeper | Levels = bigger boards and more mines, stars by time |

## 3.3 Results screen (shared look)

At the end of a level: score, stars (animated), "New best!", XP gained, then buttons: **Next level · Retry · Share · Back to RetroVerse**.

## 3.4 Done when

Playing any of the 5 games updates the hub's total score, stars and XP. Every game still works when opened alone, and the old high scores are not lost.

## 3.5 What you learn

Designing a small API, the event / callback pattern, saving progress safely, data migration, level design and difficulty curves.
