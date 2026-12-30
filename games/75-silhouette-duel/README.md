# 75 · Silhouette Duel

> **Level:** ⭐⭐⭐ · **Genre:** Weapon duel of timing · **Style:** Black paper against a painted sky · **Status:** ✅ Complete

Two shadows face each other before a great moon. Nobody walks and nobody has a health bar: you read the wind-up, answer at the last moment, and when the rival loses balance you strike once. There is no blood: a beaten fighter kneels.

![Silhouette Duel gameplay](../../assets/screenshots/75-silhouette-duel.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Button / tap |
|---|---|---|
| Parry high | `↑` or `W` | ▲ High / tap the upper middle |
| Parry low | `↓` or `S` | ▼ Low / tap the lower middle |
| Step back | `←` or `A` | ← Back / tap the left side |
| Strike | `→`, `D`, `Space` or `Enter` | ✦ Strike / tap the right side |

`P` pause · `R` restart · `Esc` back · `M` sound.

- A ring closes on the moment the blow lands. Its arrow says **high** (▲) or **low** (▼); a red **✕** cannot be parried, so step back.
- A parry at the last moment is **perfect** and takes 2 balance; a slightly early one takes 1. Too early or the wrong height, and the hit lands.
- Stepping back is always safe, but from a light blow it lets the rival recover some balance.
- With no balance left the rival reels: **strike** to take one of their ◆ marks. Striking at any other time leaves you open.
- You have 3 hearts. Later rivals hold blows back and feint: the arrow changes halfway.

## 🗺️ Levels

| # | Rival | What to expect |
|---|---|---|
| 1 | The Reed Walker | Parry high (↑) or low (↓) just as the ring closes. When the rival reels, strike! |
| 2 | The Heron | Pairs of blows. Each one needs its own parry. |
| 3 | The Ox | A red ring cannot be parried. Step back (←). |
| 4 | The Twins of One | Fast double taps follow each other closely. |
| 5 | The Patient Moon | Some blows are held back. Watch the ring, not the clock. |
| 6 | The Paper Fox | Feints: the ring can change its mind. Wait for the arrow to settle. |
| 7 | The Tide | Long phrases of three. Keep your rhythm. |
| 8 | The Crow | Quick, held and false blows, mixed together. |
| 9 | The Iron Gate | Heavy blows hide among light ones. |
| 10 | The Shadow Master | Everything at once. Breathe, watch, answer. |

**Stars:** ★ win the duel · ★ lose no more than one heart · ★ make the number of perfect parries shown for that rival.

Winning unlocks the next rival. Stars and best scores are saved on your device.

## 📁 Files

```
75-silhouette-duel/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving, the main loop and input
└── README.md
```

Progress is saved in `localStorage` under `retroverse:silhouette-duel`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Timing windows
A press is judged by how many seconds are left until the blow lands. Two numbers per rival, `good` and `perfect`, make the difficulty curve.

### 2. Levels as tiny scripts
A rival is a list of phrases such as `'hlh'` or `'fx'`. One letter is one blow, so new rivals take one line.

### 3. Telling without colour
The ring shows the kind of blow with a shape as well as a colour, and the weapon is raised differently for each.

## ✅ Testing

Automated checks cover the parry windows, feints, openings, stars, all controls and saving (`npm test -- 75-silhouette-duel`). A robot with good timing wins every duel with three stars, a shaky one (up to 0.09 s off) still wins, and pressing everything at once never does.

---

**Previous:** [74 · Dojo Rivals](../74-dojo-rivals/README.md) · [Back to the collection](../../README.md)
