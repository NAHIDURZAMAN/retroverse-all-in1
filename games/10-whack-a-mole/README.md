# 10 · Whack-a-Mole

> **Level:** ⭐⭐ Intermediate · **Genre:** Arcade reflex · **Status:** ✅ Complete

The moles are digging up the farm. Grab your mallet and bonk them as they pop out of their holes, but spare the bunnies and stay away from the bombs. Fifty levels in 8 tiers take you from a golden sunset through dawn, winter and a firefly-lit night.

![Whack-a-Mole gameplay](../../assets/screenshots/10-whack-a-mole.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

Critters pop out of the holes for a moment and then duck back down. Whack the good ones while they're up. Each level is a timed round: reach the **target score** before the clock runs out to clear it.

| Critter | What to do |
|---|---|
| **Mole** | Whack it: **+10** points |
| **Golden mole** | Rare and quick: **+30** points |
| **Bunny** | Don't hit it! **−20** points and your combo is gone |
| **Bomb** | Don't hit it! **−5 seconds** off the clock |

**Combo:** every hit in a row adds to your combo, and every 5 in a row raise the multiplier (×2, ×3, up to ×4). Swinging at an empty hole, letting a mole escape, or hitting a bunny or bomb resets it.

| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Whack | Click a critter | Tap a critter | The hole's key (see below) |
| Aim | Move the mouse (a pixel mallet follows it) | none | `←` `↑` `→` `↓` move the cursor, `Space` whacks |
| Pause | **Pause** button | **Pause** button | `P` |
| Restart | **Restart** button | **Restart** button | `R` (`Shift`+`R` on 4-column fields, where R is a hole) |

**Hole keys** are laid out like the holes on screen, and appear on little signs once you use the keyboard:

| Field | Keys |
|---|---|
| 3 × 3 | `Q` `W` `E` / `A` `S` `D` / `Z` `X` `C`, or the number pad `7` `8` `9` / `4` `5` `6` / `1` `2` `3` |
| 4 × 3 | `Q` `W` `E` `R` / `A` `S` `D` `F` / `Z` `X` `C` `V` |
| 4 × 4 | `1` `2` `3` `4` on top, then the 4 × 3 keys |

`Esc` goes back one screen · `M` sound on/off · `Enter` starts. The game pauses itself when you switch tabs.

## 🗺️ Levels

Clear a level (reach its target) to unlock the next. Higher scores earn 2 and 3 stars.

| # | Level | Field | Time | Target ★ / ★★ / ★★★ | New |
|---|---|---|---|---|---|
| 1 | First Dig | 3 × 3 | 40 s | 180 / 330 / 480 | Moles |
| 2 | Gold Rush | 3 × 3 | 40 s | 220 / 400 / 580 | Golden moles |
| 3 | Bunny Trouble | 3 × 3 | 45 s | 260 / 480 / 720 | Bunnies (don't hit!), 2 at once |
| 4 | Dusk Patrol | 3 × 3 | 45 s | 280 / 520 / 780 | Dusk: faster moles |
| 5 | Wide Field | 4 × 3 | 45 s | 280 / 520 / 780 | 12 holes |
| 6 | Short Fuse | 4 × 3 | 50 s | 300 / 560 / 860 | Bombs |
| 7 | Night Shift | 4 × 3 | 50 s | 320 / 600 / 920 | Night, fireflies, 3 at once |
| 8 | Full Field | 4 × 4 | 55 s | 340 / 640 / 980 | 16 holes |
| 9 | Firefly Frenzy | 4 × 4 | 55 s | 340 / 660 / 1020 | Faster still |
| 10 | Moonlight Mayhem | 4 × 4 | 60 s | 360 / 720 / 1120 | Up to 4 at once, top speed |

**Levels 11–50** change what you do and how the field behaves:

- **Goals:** catch a number of certain critters, reach a combo, beat the Mole King, outscore a rival farmer (Ned, Flo, Badger, Fox, Sam), or survive the clock. Clearing gives ★; higher scores give ★★ and ★★★. Finishing a goal early adds 10 points per second left.
- **New critters:** helmet mole (two hits), thief mole (−30 if it escapes), clock (+4 s), frost charm (slows critters for 4 s), Mole King.
- **Rules:** hearts, limited swings, tunnelling critters, flickering lamp, groups of critters.
- **Fields:** rings, diamonds, crosses, lanes and zigzags.

Tiers: Beginner 1–6, Easy 7–12, Normal 13–18, Advanced 19–25, Expert 26–31, Master 32–37, Challenge 38–44, Ultimate 45–50.

Stars, best scores and unlocked levels are saved on your device.

## ✨ Features

- Real pixel art: every sprite is drawn from text in the code, on a tiny 160 × 120 canvas, scaled up crisply
- Three times of day (sunset, dusk, night) with a dithered sky, a striped sun, a barn, twinkling stars and fireflies
- Spinning stars over bonked moles, a startled bunny, bomb explosions with a screen shake, floating "+30" text and pixel dust
- A pixel mallet that follows the mouse and swings
- Level intros that explain the goal and introduce new critters; animated stars on the results screen
- READY… GO! countdown, a blinking clock and ticking sound in the last 5 seconds
- 8-bit sound effects generated in code (no sound files)
- Mouse, touch and full keyboard play; respects "reduce motion"

## 📁 Files

```
10-whack-a-mole/
├── index.html   Status bar, field canvas, menu / levels / intro / pause / results screens, help
├── style.css    "Pixel Farm" theme: stepped pixel borders, sunset sky bands, chunky buttons
├── game.js      Levels, sprites, the hole state machine, delta-time loop, drawing, input, sound, saving
└── README.md
```

---

## 🧠 What this game teaches

### 1. Delta time

Snake moved in fixed steps. Here everything moves smoothly, so the loop measures how many **seconds** passed since the last frame (`dt`) and moves everything by that much:

```js
function gameLoop(now) {
  const dt = Math.min(0.1, (now - lastFrameTime) / 1000);   // cap after a tab switch
  lastFrameTime = now;
  update(dt);
  draw();
  requestAnimationFrame(gameLoop);
}
```

A 60 Hz laptop and a 120 Hz phone call `update` a different number of times per second, but a mole that should stay up 1.2 seconds stays up 1.2 seconds on both. A bonus: the tests call `update(1 / 60)` themselves and can "play" 10 seconds in a few milliseconds.

### 2. Spawn schedules and difficulty curves

A countdown decides when the next critter appears. Each level sets the average gap (`spawn`), and the gap shrinks by up to 20% as the round goes on. Some randomness stops it feeling like a metronome:

```js
function nextSpawnDelay() {
  const ramp = 1 - ROUND_RAMP * roundProgress();          // 1 → 0.8 during the round
  return level.spawn * ramp * (0.75 + random() * 0.5);    // ±25%
}
```

Across the 10 levels, the gap, the time a critter stays up, the number of holes and the number of critters at once all change a little at a time. That gradual climb is a **difficulty curve**.

### 3. Weighted random choice

Which critter pops up? Each level gives chances like `{ mole: 0.68, golden: 0.12, bunny: 0.2 }`. Roll a number between 0 and the total, then walk through the list subtracting each weight until the roll runs out:

```js
let roll = random() * total;
for (const [kind, weight] of entries) {
  roll -= weight;
  if (roll < 0) return kind;
}
```

A big weight takes up a big slice of the range, so it's picked more often. The tests pick 20,000 times and check that golden moles come up about 18% of the time.

### 4. A state machine for every hole

Each hole is always in exactly one **state**, with a timer for how long it stays there:

```
hidden → rising → up → sinking → hidden
            └──────┴─── (whack!) → hit → hidden
```

`update` counts the timer down and moves the hole to its next state. Whether a critter can be hit is just a question about its state (`rising`, `up` or `sinking`). Because each hole holds one critter at a time and new critters only go into `hidden` holes, two critters can never share a hole.

### 5. Hit testing on a scaled canvas

The game world is only 160 × 120 pixels, but it's shown much bigger. To find what was clicked, the pointer position is turned back into world pixels:

```js
const rect = canvas.getBoundingClientRect();
const x = (event.clientX - rect.left) / rect.width * VIEW_W;
const y = (event.clientY - rect.top) / rect.height * VIEW_H;
```

Then each hole has a hit box covering its opening and the critter above it. Where boxes overlap, a hole with a critter showing wins.

### 6. Pixel art that stays sharp

Sprites are written as text, one letter per pixel, with a palette that turns letters into colours. One mole drawing becomes a golden mole just by swapping the palette:

```js
const MOLE_ART = [
  '....kkkkkk....',
  '...kbbbbbbk...',
  // …
];
SPRITES.golden = makeSprite(MOLE_ART, PALETTES.golden);
```

Everything is drawn on a small canvas, then copied to the screen canvas scaled by a **whole number** (×3, ×4…) with `imageSmoothingEnabled = false`. Scaling by 3.5 would make some pixels wider than others; whole numbers keep every pixel a perfect square. The CSS `image-rendering: pixelated` does the same for the title and the icons.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (92 checks in Chrome, no console errors):

- [x] A robot with a reaction delay clears all 50 levels; a quicker one gets 3 stars on levels 11–50
- [x] Level data: 50 levels, star thresholds in order, a difficulty curve that never gets easier, a unique key for every hole
- [x] Weighted random matches its weights over 20,000 picks; zero weights are never picked
- [x] Spawning: never more critters than the level allows, never two in one hole, delays within the level's pace
- [x] Hole state machine: rising → up → sinking → hidden; escaped moles break the combo; golden moles stay up for less time
- [x] Whacking: +10 / +30, ×2 on the 5th hit in a row, the ×4 cap, bunny −20 (never below 0), bomb −5 s with a shake, no double hits
- [x] Pause freezes time and critters, P resumes, hiding the tab pauses, Esc goes back
- [x] Clicking at real screen coordinates whacks the right critter; tapping the sky is not a miss; whole-number canvas scale
- [x] Keyboard: letter and number-pad hole keys, arrow cursor + Space, R as a hole key on 4-column fields, Shift+R restart
- [x] Time's up → results; target reached → stars and the next level unlocked; target missed → nothing unlocked
- [x] Saving and loading, broken saves, unknown versions, and out-of-range numbers

## 💡 Ideas to extend it

- An endless mode where the round goes on until you miss three moles
- Power-ups: a big mallet that hits a 3 × 3 area, or a slow-motion clock
- Two players on one keyboard: one side of the field each

---

**Previous:** [09 · Tower of Hanoi](../09-tower-of-hanoi/README.md) · [Back to the collection](../../README.md)

**Next:** [11 · Four in a Row](../11-four-in-a-row/README.md)
