# 06 · Rock Paper Scissors

> **Level:** ⭐ Beginner · **Genre:** Hand game vs AI · **Status:** ✅ Complete

A comic-book showdown against ten rivals. Every rival has a secret strategy. Read the clue, spot the pattern, and play the move that beats it before they beat you.

![Rock Paper Scissors gameplay](../../assets/screenshots/06-rock-paper-scissors.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

**Rock** crushes **Scissors**, **Scissors** cut **Paper**, **Paper** covers **Rock**.

Each level is a match against a new rival. The first to win the shown number of rounds takes the match. Before the match, the rival's card gives you a clue about how they think. Your rival always decides **before** you choose, using only earlier rounds, so nobody can cheat: you win by working out their habit.

| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Play Rock / Paper / Scissors | Click a move button | Tap a move button | `1` / `2` / `3` |
| Pick a move, then play it | Hover | none | `←` `→`, then `Enter` / `Space` |
| Choose a level | Click a card | Tap a card | Arrows + `Enter` |

`P` pause · `R` restart the match · `Esc` back · `M` sound. The match pauses itself when you switch tabs. (Rock is `1`, not `R`, because `R` restarts.)

**Points:** 100 for each round you win, plus 50 more for every win in a row (a streak). Winning the match adds 150 points per star.

**Stars:** a perfect match (no rounds lost) = ★★★. Losing up to about half the target = ★★. Any other win = ★. Your best stars and best score are saved for each level.

## 🏆 Levels

| # | Rival | Style | First to |
|---|---|---|---|
| 1 | Rookie Rocco | Picks completely at random | 3 |
| 2 | Boulder Bess | Plays her favourite move (Rock) most of the time | 3 |
| 3 | Clockwork Kip | Cycles Rock → Paper → Scissors | 3 |
| 4 | Mimic Mo | Copies your last move | 4 |
| 5 | Captain Counter | Plays what would have beaten your last move | 4 |
| 6 | Professor Tally | Counts your moves and counters your favourite | 5 |
| 7 | Madame Hunch | Expects winners to repeat and losers to switch | 5 |
| 8 | Oracle Ozzy | Learns what you play after each pair of moves (Markov chain) | 5 |
| 9 | Shifty Shade | Keeps one trick until it loses, then switches | 6 |
| 10 | Doctor Paradox | Runs every trick at once and trusts the one that works best | 7 |

Level 1 is open. Win a match to unlock the next rival.

### Levels 11–50

The level screen groups all 50 in eight tiers: Beginner (1–6), Easy (7–12), Normal (13–18), Advanced (19–25), Expert (26–31), Master (32–38), Challenge (39–44), Ultimate (45–50). Levels 11–50 add new rival brains (secret sequences, delayed copies, win-stay, never-twice, double bluff, rare-move hunting), new goals (draw, lose on purpose, win streak, win with every move, survive, lead by N, score points) and new rules (Lizard and Spock, no repeats, limited moves, closed moves, choice clock, draws count against you, rival head start, double rounds). The rival card says which apply. In the goal levels, stars depend on how few mistakes you make.

## ✨ Features

- Ten original rivals with their own faces, colours, catchphrases and reactions
- A "Rock! Paper! Scissors! Shoot!" countdown, then comic bursts (POW! BAM! ZAP!), speed lines, sparkles and floating points
- Halftone dots, thick ink outlines and hard offset shadows, all drawn with canvas and CSS (no images)
- Retro sound effects made in code with the Web Audio API
- Level select with locks and stars, a rival intro card, a results screen with animated stars and "New best!"
- Mouse, touch and full keyboard play; layout adapts from small phones to wide screens
- Pauses when you switch tabs; respects "reduce motion"

## 📁 Files

```
06-rock-paper-scissors/
├── index.html   HUD, comic panel canvas, move buttons, menus, help
├── style.css    "Comic Book Showdown" theme: halftone, ink outlines, offset shadows
├── game.js      Rules, rival brains, match state machine, drawing, input, sound, saving
└── README.md
```

---

## 🧠 What this game teaches

### 1. A one-line win check with modular arithmetic

Put the moves on a clock face: `0` Rock, `1` Paper, `2` Scissors. Each move beats the one just before it, so the **difference** between two moves tells you everything:

```js
function outcome(a, b) {
  return (a - b + 3) % 3;   // 0 = draw, 1 = a wins, 2 = b wins
}
```

The `+ 3` matters: in JavaScript `-1 % 3` is `-1`, not `2`, so we add 3 first to keep the number positive. The move that beats `m` is simply `(m + 1) % 3`.

### 2. The strategy pattern

Every rival "brain" is an object with the same shape, `{ pick(memory), learn(memory) }`. The match code just calls `brain.pick()` and never needs to know which rival it's talking to:

```js
const STRATEGIES = {
  copycat:     { pick: m => m.player.length ? lastOf(m.player) : randomMove(m.rng) },
  counterLast: { pick: m => counterOf(PREDICTORS.repeat(m), m) },
  // …
};
```

Adding a new rival means adding one entry to a table, not changing the game.

### 3. Predict, then counter

Most rivals work in two steps. A **predictor** guesses what *you* will play, and the rival plays the move that beats that guess. Professor Tally's predictor is a **frequency table**: count each of your moves and pick the biggest.

```js
const counts = [0, 0, 0];
m.player.forEach(move => counts[move]++);
return pickMax(counts, m.rng);   // your favourite move
```

### 4. A Markov chain: "after A then B, you usually play…"

Oracle Ozzy looks at your **last two moves**, finds every earlier place where you played the same two in a row, and counts what came next. With too little data it falls back to one move of context, then to your favourite. This is a tiny **Markov chain**: the next move depends on the recent ones. People are much worse at being random than they think, so it works surprisingly well (the tests check that it beats a Rock-Rock-Paper habit almost every time).

### 5. Learning which trick works

The final boss runs 4 predictors × 3 answers = 12 candidate moves every round. After each round it scores every candidate *as if it had been played* (+1 win, −1 loss) and trusts the one with the best recent score. Old results fade: `score = score × 0.85 + new`. That's a simple form of **online learning**, and it adapts when you change your habits.

### 6. A state machine with timed phases

A match moves through phases: `choose → countdown → reveal → choose → … → result`. Timed phases store **when they started**, and `update(now)` moves on when enough time has passed. Pausing remembers the moment you paused, and resuming shifts the start time forward by the paused time, so no timer ever "jumps".

### 7. Levels, stars and saving

Progress is one small object, saved as JSON in `localStorage` under `retroverse:rock-paper-scissors`:

```js
{ version: 1, unlocked: 3, levels: { "1": { stars: 3, best: 750 }, "2": { stars: 1, best: 400 } }, soundOn: true }
```

A worse replay never lowers your best stars or score. Loading checks every value (and the version number), so a broken or old save can't crash the game. The RetroVerse platform will read this same format later.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (58 checks, no console errors):

- [x] All 9 move combinations, `beats()`, streak points, star rules
- [x] Every rival brain: random is fair, Bess favours Rock, Kip cycles, Mo copies, Captain counters, Tally counts, Hunch reads wins and losses, Ozzy learns a pattern, Shade switches after losing, the boss beats always-Rock and cycling players
- [x] The rival commits before you choose and can't change its move
- [x] Countdown and reveal timers, pause freezes time and resumes correctly, tab switch pauses
- [x] Keyboard (`1`–`3`, arrows, `Enter`, `P`, `R`, `Esc`, `M`), mouse clicks, no double moves
- [x] Locked levels, unlocking, perfect / worse / lost matches, best stars kept, Champion screen
- [x] Saving, loading, clamping bad values, ignoring old or broken saves

## 💡 Ideas to extend it

- **Rock Paper Scissors Spock Lizard:** five moves, still one formula. Number them Rock 0, Paper 1, Scissors 2, Spock 3, Lizard 4: `a` wins when `(a - b + 5) % 5` is odd
- A "training mode" that shows what the rival predicted after each round
- A two-player mode on one keyboard (hidden picks with `A`/`S`/`D` and `J`/`K`/`L`)

---

**Next:** [07 · Memory Match](../07-memory-match/README.md) · **Previous:** [05 · Minesweeper](../05-minesweeper/README.md) · [Back to the collection](../../README.md)
