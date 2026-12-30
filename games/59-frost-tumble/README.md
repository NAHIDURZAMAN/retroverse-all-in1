# 59 · Frost Tumble

> **Level:** ⭐⭐⭐ · **Genre:** Single-screen platformer · **Style:** A snowy village at night · **Status:** ✅ Complete

The soot imps want to melt winter away. Mirri the snow hare puffs frost until each imp is packed into a snowball, then kicks it so it tumbles through all the others.

![Frost Tumble gameplay](../../assets/screenshots/59-frost-tumble.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk | `←` / `→` or `A` / `D` | ◀ ▶, or hold the mouse where Mirri should go |
| Jump | `↑` or `W` | ⤒, or hold above Mirri |
| Drop off a ledge | `↓` or `S` | ▼, or hold below Mirri |
| Frost puff / kick | `Space` | ❄, or click close beside Mirri |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Three puffs freeze a sootling or hopper, two freeze a wisp. Snow melts off if you wait.
- Walk into a snowball to push it, press the frost button to kick it. Snowballs are harmless.
- A rolling snowball bowls over imps and starts other snowballs rolling. It breaks after bouncing off the walls.
- Catch the gems that imps leave behind for extra points.
- You have 3 lives. **Old Smokestack**, in stage 10, can only be hurt by five rolling snowballs.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Frost | Hold Space to puff frost. Walk up to a snowball and press it again to kick. |
| 2 | Two by Two | A rolling snowball bowls over every imp it meets. |
| 3 | Snow Stairs | Jump up through the ledges. Press down to drop off them. |
| 4 | Hot Hoppers | Hoppers leap from ledge to ledge. Catch them as they land. |
| 5 | Wisp Window | Wisps float straight through ledges, but two puffs freeze them. |
| 6 | The Long Shelves | Long ledges make long rolls. Line them up! |
| 7 | Chimney Corner | Six hoppers and wisps in a tight corner. |
| 8 | Midnight Thaw | The imps are quick tonight. |
| 9 | Ember Parade | The whole soot family has come out. |
| 10 | Old Smokestack | Frost cannot touch the big one. Roll five snowballs into it! |

**Stars:** ★ clear the stage · ★ never get caught · ★ finish within the time shown for the stage.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
59-frost-tumble/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      stages, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:frost-tumble`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A creature is a small state machine
Every imp is `walk`, `ball`, `roll` or `gone`, and each state has its own rules.

### 2. Stages drawn in text
Nine short strings describe a whole screen: who stands where, and where the ledges are.

### 3. Chain reactions
A rolling ball that hits a resting one starts it rolling too.

### 4. A careful robot
The test robot tries its keys on a copy of the stage first, and chooses other keys if Mirri would be caught.

---

## ✅ Testing

49 automated checks run in real Chrome (`npm test -- 59-frost-tumble`): the rules, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also clears all 10 stages with three stars.

## 💡 Ideas to extend it

- A second hare for two players
- Power-ups for longer or faster puffs
- More bosses

---

[Back to the collection](../../README.md)
