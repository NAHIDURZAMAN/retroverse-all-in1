# 104 · Velvet Hearts

> **Level:** ⭐⭐⭐ · **Genre:** Trick-taking card game with AI · **Style:** Plum velvet, gold trim and ivory cards · **Status:** ✅ Complete

Sit down at the velvet table with Marigold, Fenwick and Odile and play the classic card game of **hearts**. Take as few penalty points as you can, or take them all and shoot the moon.

![Velvet Hearts gameplay](../../assets/screenshots/104-velvet-hearts.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a card | `←` `→`, then `Space` | Click it; on touch, tap twice |
| Pass the three chosen cards | `↑` | Pass button |
| Next deal | `Space` | Next deal button |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Everyone gets 13 cards. From level 2 you first pass 3 cards: left, right, across, then none.
- The 2♣ leads. Follow suit if you can; the highest card of the led suit takes the trick.
- Each heart is 1 point and the Q♠ is 13. No points may be played on the first trick.
- Hearts cannot be led until one has been discarded.
- **Shooting the moon:** take all 26 points and the others get 26 instead.
- On some levels the J♦ takes 10 points **off** your score.
- Lowest total after the last deal wins.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Sitting | One deal to learn the table. Lowest score wins, so duck the hearts and the queen of spades. |
| 2 | Pass the Posy | Now you pass three cards before each deal. Send your troubles to a neighbour. |
| 3 | Tea and Tricks | Fenwick and friends have started paying attention. |
| 4 | The Jack's Gift | Catch the jack of diamonds and it takes 10 points off your score. |
| 5 | Sharp Company | Odile has been practising. Watch who runs out of a suit. |
| 6 | Cold Welcome | You arrive late and start with 4 points. Keep your hand clean. |
| 7 | Moon Watch | Take every point in one deal and the others get 26 instead. They will try to stop you. |
| 8 | Across the Velvet | Four deals: pass left, right, across, then keep your cards. |
| 9 | Uphill Evening | A 4 point start against you, and the jack of diamonds is in play. |
| 10 | The Velvet Table | All three are experts who count every card. Good luck. |

**Stars:** ★ finish with the lowest score (ties count) · ★ win with few points · ★ win with very few points without using a hint. The limits for each level are shown before you start.

Clearing a level unlocks the next one. Stars and best scores are saved on your device. The game is played for points only: there is no money and no betting.

## 📁 Files

```
104-velvet-hearts/
├── index.html   the bar above the table, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, cards, rules, computer players, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:velvet-hearts`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### 1. A card is just a number

`suit * 13 + rank`. Sorting a hand is a plain number sort, and `suitOf` and `rankOf` are one line each.

### 2. Computer players that don’t cheat

Each player only gets a **view**: its own hand, the cards on the table, the cards already played and who has run out of which suit.

### 3. Imagining the hidden cards (Monte Carlo)

The expert deals the unseen cards to the others at random, many times, respecting who is out of a suit. For each imagined deal it tries every legal card, plays the deal to the end with simple rules, and keeps the card that did best on average.

### 4. One table, two layouts

On a phone held upright the canvas becomes tall and your hand is laid out in two rows, so the cards stay large enough to tap.

---

## ✅ Testing

Automated checks run in real Chrome (`node tools/test/run.js velvet-hearts`): the rules, scoring, passing, all screens, keyboard, mouse and touch input, pausing, saving and damaged saves. A **robot player** plays every level until it wins, to show that each one can be won. Deals are random, so the later levels need both skill and patience.
