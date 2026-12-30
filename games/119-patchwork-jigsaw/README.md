# 119 · Patchwork Jigsaw

> **Level:** ⭐⭐ · **Genre:** Jigsaw puzzle · **Style:** Stitched quilts on a linen sewing table · **Status:** ✅ Complete

Ten quilted pictures, cut into shaped pieces. Every picture, print, stitch and piece is drawn by code.

![Patchwork Jigsaw gameplay](../../assets/screenshots/119-patchwork-jigsaw.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a piece | Arrows or `WASD` | Tap it |
| Put it in place | `Enter`, arrows, `Enter` | Drag it, or tap the piece then the square |
| Turn a piece (levels 7–10) | `E` / `Q` | Tap the chosen piece again, ⟳ Turn, or right click |
| Peek at the picture | `H` | 👁 Peek |
| Tray page | `N` / `B` | ◀ ▶ |
| Put back | `X` or `Backspace` | Drop it outside the quilt |
| Pause, restart, sound | `P` or `Esc`, `R`, `M` | ❚❚, 🔊 |

A piece clicks in only on its own square, the right way up. Dropping it on the wrong square is a **slip**.

## 🗺️ Levels

| # | Quilt | Cut | Pieces | 3★ slips |
|---|---|---|---|---|
| 1 | Red Barn | 3 × 3 | 9 | 2 or fewer |
| 2 | Balloon Morning | 4 × 3 | 12 | 3 or fewer |
| 3 | Lighthouse Point | 4 × 4 | 16 | 3 or fewer |
| 4 | The Sleepy Fox | 5 × 4 | 20 | 4 or fewer |
| 5 | Lily Pond | 5 × 5 | 25 | 5 or fewer |
| 6 | Night Village | 6 × 5 | 30 | 6 or fewer |
| 7 | Sunflower Field | 6 × 5, turned | 30 | 6 or fewer |
| 8 | Windy Hill | 7 × 5, turned | 35 | 6 or fewer |
| 9 | The Great Whale | 7 × 6, turned | 42 | 7 or fewer |
| 10 | Voyage to the Moon | 8 × 6, turned | 48 | 8 or fewer |

**Stars:** ★ finish the picture · ★★ and ★★★ for fewer slips. A peek counts as 2 slips.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
119-patchwork-jigsaw/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, pictures, piece shapes, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:patchwork-jigsaw`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Bézier curves

One tab is three curves. Each cut is made once and used by both neighbours (one side backwards), so pieces always fit.

### 2. Clipping and off-screen canvases

Every piece is cut out of the finished picture with `clip()` once, then drawn like a sprite.

### 3. Seeded randomness

The same seed always paints the same quilt and cuts the same shapes, while the tray order changes each time.

---

## ✅ Testing

Automated checks in headless Chrome finish all 10 quilts with taps and drags (and one with the keyboard) and check that neighbouring pieces share the same cut. Firefox was not installed, so it has not been tested there. Run them with `npm test -- 119-patchwork-jigsaw`.

## 💡 Ideas to extend it

- Your own photo as a picture
- Joining loose pieces on the table before placing them
- Hexagonal pieces

---

[Back to the collection](../../README.md)
