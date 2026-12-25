# 20 · Lantern Keys

> **Level:** ⭐⭐ · **Genre:** Rhythm game · **Style:** Paper lanterns on a night river · **Status:** ✅ Complete

Paper lanterns float down a dark river in time with the music. Tap each one as it reaches the line, and **you** play the melody. Ten old tunes that belong to everyone, from *Twinkle, Twinkle* to Grieg’s *Mountain King*, which gets faster and faster until the very last note.

![Lantern Keys gameplay](../../assets/screenshots/20-lantern-keys.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Lanes 1–4 | `D` `F` `J` `K`, or `←` `↓` `↑` `→`, or `1`–`4` | Tap the lane |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Within 0.06 seconds is **Perfect** (100 points), within 0.14 seconds is **Good** (60 points). A combo adds up to 50 more per note.
- A missed lantern costs light, and so does tapping an empty lane. When the bar at the bottom is empty, the song stops.
- Accuracy counts a Perfect fully and a Good as 60%.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Twinkle, Twinkle | A French nursery tune. Tap each lantern as it reaches the line. |
| 2 | Brother John | Frère Jacques: watch for the quick notes when the bells ring. |
| 3 | Ode to Joy | Beethoven's most famous theme. |
| 4 | Sleigh Bells | Jingle Bells, by James Pierpont. Two lanterns together on some beats! |
| 5 | The Saints | When the Saints Go Marching In: the notes start off the beat. |
| 6 | Greensleeves | An English song in three-time, over 400 years old. |
| 7 | Minuet in G | A dance by Christian Petzold, with lots of quick runs. |
| 8 | For Elise | Beethoven's little piano piece. Keep a light touch. |
| 9 | Canon in D | Pachelbel's canon begins slowly… and then the river speeds up. |
| 10 | The Mountain King | Grieg's troll dance starts on tiptoe and gets faster, and faster, and faster! |

**Stars:** ★ reach the end · ★ 75% accuracy · ★ 92% accuracy.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
20-lantern-keys/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:lantern-keys`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Songs as text

A song is a line of text: `C4 C4 G4 G4 A4 A4 G4:2`. `readSong()` splits it and turns each part into a time, a lane and a pitch.

### 2. From note names to sound

Every piano key has a number (A4 = 69). Twelve keys up is one octave, and that doubles the frequency:

```js
const midiToHz = (midi) => 440 * 2 ** ((midi - 69) / 12);
```

### 3. The clock decides, not the picture

A lantern does not “move down a bit” every frame. Its place is worked out from the time left, so it can never drift off the beat, even on a slow computer:

```js
const y = LINE_Y - (note.time - S.time) / fall * (LINE_Y + 40);
```

### 4. Judging a tap

`tapLane()` looks for the waiting lantern in that lane that is closest in time, and compares the difference with the two timing windows.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

49 automated checks run in real Chrome and Firefox (`npm test -- 20-lantern-keys`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- Long lanterns that must be held
- A song editor
- A calibration screen for wireless headphones

---

**Previous:** [19 · Mancala](../19-mancala/README.md) · **Next:** [21 · Kite Drift](../21-kite-drift/README.md) · [Back to the collection](../../README.md)
