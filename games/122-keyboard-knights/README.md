# 122 · Keyboard Knights

> **Level:** ⭐⭐ · **Genre:** Typing defense · **Style:** Storybook parchment, wax and spilled ink · **Status:** ✅ Complete

Someone spilled the royal inkwell, and the blots are marching on the castle. Each one carries a word: type it to burst the blot.

![Keyboard Knights gameplay](../../assets/screenshots/122-keyboard-knights.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Type a word | letter keys | tap the drawn keys |
| Sound the horn | `Enter` or `Space` | the horn bar |
| Let go of a word | `Backspace` or `Tab` | ⌫ |
| Pause | `Esc` | ❚❚ |
| Sound on / off | `0` (`M` in menus) | 🔊 |

- The first letter picks the blot: no two blots on screen start with the same letter.
- **Scouts** are small and fast. **Wax shields** need two words. The **Great Blot** needs six, and costs all three hearts if it arrives.
- Clearing 8 words charges the horn, which pushes every blot back up the hill.
- The drawn keyboard shows the next key to press.
- Every letter is for typing while you play, so `P`, `R` and `M` are letters then. Restart from the pause screen.

## 🗺️ Levels

| # | Name | What is new |
|---|---|---|
| 1 | The Home Row | Home row letters only |
| 2 | The Top Row | E R T I O and friends |
| 3 | The Bottom Row | C V B N M |
| 4 | Swift Scouts | Fast blots |
| 5 | Wax Shields | Two-word blots and the horn |
| 6 | The Market Road | Longer words |
| 7 | Misty Marsh | Scouts and shields |
| 8 | Dragon Weather | Tricky letters |
| 9 | The Long Night | A great many blots |
| 10 | The Great Blot | A boss at the end |

**Stars:** ★ hold the castle · ★ lose no hearts · ★ type with at least 92% accuracy

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
122-keyboard-knights/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:keyboard-knights`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### One key, one target

A word is only chosen if no blot on screen starts with the same letter. That small rule means a single key press always knows which blot you meant.

### Measuring accuracy

The game counts right and wrong key presses: `right / (right + wrong)`.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 122-keyboard-knights`): typing, shields, the horn, hearts, screens and saving. A **robot typist** plays all 10 levels: at 3 keys a second (about 36 words a minute) it wins every level with three stars, and slower typists (1.5 to 2.2 keys a second) still win.

## 💡 Ideas to extend it

- A word list of your own
- A typing speed report after each level

---

**Previous:** [121 · Morning Crossword](../121-morning-crossword/README.md) · **Next:** [123 · Number Rockets](../123-number-rockets/README.md) · [Back to the collection](../../README.md)
