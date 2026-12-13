# Step 1: Platform Design (decisions before code)

**Goal:** decide how the platform works *on paper* first, so later steps don't need to be redone.

**Deliverable:** a `docs/PLATFORM.md` file in the repository that records every decision below.

---

## 1.1 Name and look

- Platform name: **RetroVerse**. *(You confirm.)*
- Logo idea, color palette, fonts (fonts saved inside the repo so the platform also works offline).
- The hub has its own style. Every game keeps its own visual identity.

## 1.2 Folder structure

The master prompt wants games grouped by category. Nothing is published yet, so **now is the safest moment** to reorganize. No public link can break yet.

```text
my-game-collection/
├── index.html                ← RetroVerse hub (home page)
├── platform/
│   ├── hub.css, hub.js       ← the hub page
│   ├── retroverse.js         ← tiny "platform connector" that games use (Step 3)
│   ├── share.js              ← score cards + sharing (Step 4)
│   └── catalog.js            ← list of all games (name, category, folder, levels, thumbnail)
├── games/
│   ├── 01-classic-pc/        e.g. 034-minesweeper/
│   ├── 02-nokia-java/        e.g. 041-snake/
│   ├── 03-early-android/
│   └── 04-classic-mini-games/   e.g. 101-tic-tac-toe/, 103-pong/, 104-brick-breaker/
├── assets/
├── docs/
├── tools/                    ← test scripts
├── README.md
└── LICENSE
```

**Decision needed:** move the 5 finished games into category folders (recommended, done with `git mv` so history is kept), *or* keep their current paths.

## 1.3 Game catalog

One list describes every game, and the hub draws its library from it:

```js
{ id: "snake", number: 41, title: "Snake", category: "nokia-java",
  path: "games/02-nokia-java/041-snake/", levels: 10, thumbnail: "…", status: "done" }
```

## 1.4 Score system (recommended design)

Raw scores can't be compared between games: Minesweeper counts seconds, Tic Tac Toe counts wins. So:

| Thing | Meaning |
|---|---|
| **Game score** | Each game's own best score, shown as the game counts it |
| **Stars** | 1–3 stars per level, based on how well you played |
| **XP (platform score)** | Total score across all games: stars, levels cleared and achievements turned into points |
| **Player level** | XP fills a bar: Rookie → Arcade Kid → … → RetroVerse Legend |
| **Badges** | Fun achievements ("Clear 10 levels", "Play all Nokia games") |

## 1.5 Level rules (every game)

- Each game has levels: about **10 to start**, more can be added later.
- Level 1 is open. You unlock the next level by clearing the one before it.
- Each level gets harder (speed, enemies, puzzle size, time limit).
- Stars per level, saved per player.

## 1.6 Saved data

Everything is saved on the player's own device (`localStorage`). No account and no server. There is one storage key per game plus one for the profile. A version number lets the format change later without losing anyone's progress.

## 1.7 Done when

`docs/PLATFORM.md` is written and you have approved every decision.
