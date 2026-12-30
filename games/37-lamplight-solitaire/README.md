# 37 · Lamplight Solitaire

> **Level:** ⭐⭐⭐ · **Genre:** Card patience · **Style:** Brass and sea blue by lamplight · **Status:** ✅ Complete

Klondike, the best-known patience game, played at a lighthouse keeper’s desk. Turn over the hidden cards and build all four suits from the ace upwards.

![Lamplight Solitaire gameplay](../../assets/screenshots/37-lamplight-solitaire.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in current desktop and phone browsers.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move cards | `←` `→` `↑` `↓`, then `Space` / `Enter` | Drag, or tap the card and then the target |
| Send a card on quickly | `F` | Tap the card twice |
| Draw / deal | `D` | Tap the pile |
| Undo | `U` or `Z` | Undo button |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Build columns downwards in **alternating colours**. A run of face-up cards moves together.
- Only the highest rank of the level (usually a king) may fill an empty column.
- Send each suit to its home pile, ace first. When nothing is hidden any more, the cards fly home by themselves.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

Every level is a fixed deal that has been solved in advance, so it can always be won.

| # | Name | What to expect |
|---|---|---|
| 1 | First Light | A small deck: ace to 6. Build down in alternating colours, and send each suit home from the ace up. Only a 6 may fill an empty column. |
| 2 | Low Tide | Ace to 8 across five columns. Uncover the face-down cards as early as you can. |
| 3 | Harbour Bell | Ace to 10 across six columns. An empty column is precious: it holds a 10. |
| 4 | Keeper’s Desk | The full classic deck: ace to king, seven columns, one card per draw. |
| 5 | Three Tides | The full deck, but only three trips through the draw pile. |
| 6 | Fog Bank | A smaller deck, but now you draw three cards at a time. Only the top one can be played. |
| 7 | Night Watch | Full deck, three cards per draw. Plan which card you will leave on top. |
| 8 | Single Flame | One card per draw, but only one trip through the pile. Every card counts. |
| 9 | Storm Warning | Three cards per draw and only three trips through the pile. |
| 10 | The Long Night | Three cards per draw, two trips. The keeper’s hardest deal. |

**Stars:** ★ clear the table · ★ finish within the move limit · ★ finish within the tighter limit without a hint. Undo counts as a move.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
37-lamplight-solitaire/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, controls, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:lamplight-solitaire`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

- **A position as data, moves as short strings.** `applyMove(state, "t2:4>t5")` returns a new position and never changes the old one, so undo is just a list of old positions.
- **A solver.** The stored deals were checked with a depth-first search that remembers positions it has already seen (`stateKey`).
- **Seeded shuffles.** A Fisher–Yates shuffle with a seeded random generator gives the same deal every time.

---

## ✅ Testing

63 automated checks run in real Chrome (`npm test -- 37-lamplight-solitaire`): the rules, all screens, keyboard, tap and drag input, pausing, saving and damaged saves. The stored solution of **every level** is replayed to prove that it can be won with 3 stars.

---

**Previous:** [36 · Reef Riser](../36-reef-riser/README.md) · **Next:** [38 · Silkweaver](../38-silkweaver/README.md) · [Back to the collection](../../README.md)
