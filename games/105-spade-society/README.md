# 105 · Spade Society

> **Level:** ⭐⭐⭐ · **Genre:** Trick-taking card game with AI · **Style:** Midnight blue, deep teal and brass · **Status:** ✅ Complete

Partnership **spades** in an old card club. You and Juniper sit across from each other and take on Barnaby and Sable.

![Spade Society gameplay](../../assets/screenshots/105-spade-society.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Change your bid | `←` `→` | − and + buttons |
| Confirm the bid | `Space` | Bid button |
| Play a card | `←` `→`, then `Space` | Click it; on touch, tap twice |
| Next deal | `Space` | Next deal button |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Everyone gets 13 cards and bids how many tricks they expect to take. Partners’ bids are added.
- Follow suit if you can. Spades beat every other suit, and cannot be led until one has been played.
- Making the team bid scores 10 per trick; missing it loses 10 per trick.
- Each extra trick is a **bag** worth 1 point. When the bags reach the level’s limit you lose 100.
- **Nil** (from level 4): bid zero and take no trick for +100, or lose 100. A nil bidder’s tricks count as bags.
- The higher score after the last deal wins. If the scores are level, one more deal is played.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Open Invitation | One deal. Say how many tricks you will take, then take them together with Juniper. The rivals start at −30. |
| 2 | Guest Pass | Two deals. Your bid and Juniper’s are added together. |
| 3 | Trump Room | Barnaby and Sable know when to trump. Spades beat everything else. |
| 4 | Nil Night | Now you may bid nil: take no trick at all for 100 points, or lose 100 trying. |
| 5 | Bag Check | Extra tricks are bags. Here only 5 bags cost you 100 points, so bid honestly. |
| 6 | Uphill Club | The rivals start 40 points ahead. |
| 7 | Quiet Partner | Juniper is daydreaming tonight. You will have to carry the team. |
| 8 | Sharp Suits | Sable counts every card, and Juniper has woken up. |
| 9 | Members Only | Two experts, a 50 point start against you, and a tight bag limit. |
| 10 | The Chair's Table | Five deals against the best players in the club. |

**Stars:** ★ beat the rivals · ★ win by a good margin · ★ win by a big margin without using a hint. The margins for each level are shown before you start.

Clearing a level unlocks the next one. Stars and best scores are saved on your device. The game is played for points only: there is no money and no betting.

## 📁 Files

```
105-spade-society/
├── index.html   the bar above the table, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, cards, rules, computer players, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:spade-society`:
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

Automated checks run in real Chrome (`node tools/test/run.js spade-society`): the rules, bidding and scoring, all screens, keyboard, mouse and touch input, pausing, saving and damaged saves. A **robot player** plays every level until it wins, to show that each one can be won.
