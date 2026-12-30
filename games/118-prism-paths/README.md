# 118 · Prism Paths

> **Level:** ⭐⭐ · **Genre:** Light-guiding puzzle · **Style:** Midnight observatory with brass and glass · **Status:** ✅ Complete

The old observatory has gone dark. Place mirrors and prisms so every crystal receives light of exactly its own colour, across ten original rooms.

![Prism Paths gameplay](../../assets/screenshots/118-prism-paths.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move the cursor | `←` `↑` `→` `↓` or `WASD` | |
| Place, turn, take back | `Space` or `Enter` | Tap a square again and again |
| Remove a piece | `X`, `Delete` or `Backspace` | Right click |
| Mirror / prism | `1` / `2`, or `Q` to switch | Buttons under the room |
| Undo / clear | `Z` or `U` / `C` | ↶ Undo / ✕ Clear |
| Pause, restart, sound | `P` or `Esc`, `R`, `M` | ❚❚, 🔊 |

- A **mirror** turns a beam. A **prism** turns it and also lets it carry straight on.
- Beams pass through crystals. Stones and lamps stop them.
- **Coloured glass** lets only its colour through. Red + green = yellow; all three = white.
- A small dot on a crystal shows the wrong colour that is arriving. Every crystal carries a letter, so colour is never the only clue.

## 🗺️ Levels

| # | Room | Lamps | Mirrors / prisms given | 3★ pieces |
|---|---|---|---|---|
| 1 | First Light | 1 | 3 / 0 | 1 |
| 2 | Two Lanterns | 1 | 4 / 0 | 2 |
| 3 | Corner to Corner | 1 | 5 / 0 | 3 |
| 4 | The Long Gallery | 1 | 6 / 0 | 4 |
| 5 | The Splitting Prism | 1 | 4 / 1 | 3 |
| 6 | Stained Glass | 1 | 4 / 1 | 3 |
| 7 | Red and Green | 2 | 6 / 0 | 4 |
| 8 | Brass Fittings | 1 | 5 / 1 | 4 |
| 9 | Three Flames | 3 | 6 / 1 | 5 |
| 10 | The White Heart | 3 | 6 / 1 | 5 |

**Stars:** ★ light every crystal · ★★ use at most one piece more than needed · ★★★ use the fewest pieces.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
118-prism-paths/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, light rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:prism-paths`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Following a beam

Each beam is a small state: square, direction and colour. A list of states still to visit handles splitting, and a set of visited states stops endless loops.

### 2. Colours as bits

Red is 1, green 2 and blue 4. Mixing is `a | b` and coloured glass is `a & b`.

### 3. Proving a puzzle is fair

A search only needs to try pieces on squares that light already crosses, which makes finding the fewest pieces quick.

---

## ✅ Testing

Automated checks in headless Chrome solve all 10 rooms through the real tap controls (each earns 3 stars), and a search confirms the fewest pieces for rooms 1–8. Rooms 9 and 10 were checked with the same search when they were designed, but the tests do not repeat it because it takes longer. Firefox was not installed, so it has not been tested there. Run them with `npm test -- 118-prism-paths`.

## 💡 Ideas to extend it

- Mirrors at other angles
- Beams that move or blink
- A room editor

---

[Back to the collection](../../README.md)
