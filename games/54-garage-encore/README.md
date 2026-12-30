# 54 · Garage Encore

> **Level:** ⭐⭐⭐ · **Genre:** Rhythm · **Style:** Garage band night · **Status:** ✅ Complete

A note highway runs out of a half-open garage. Hold the frets, strum on the beat, keep long notes ringing and play two-fret chords. The more you hit, the more neighbours gather at the door. All ten songs were written for this game, and every sound is made in code.

![Garage Encore gameplay](../../assets/screenshots/54-garage-encore.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Hold a fret | `A` `S` `D` `F` or `1` `2` `3` `4` | Tap a pad (fret and strum in one) |
| Strum | `Space`, `Enter`, `↓` or `↑` | included in the tap |
| Hold note | keep the fret held | keep the finger down |
| Chord | hold both frets, strum once | tap both pads |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A strum that hits nothing, or a note that passes, ends your streak and lowers the **crowd meter**. When it is empty the song stops.
- Every 10 notes in a row raise the power, up to ×4.
- For a single note, lower frets may stay held, like on a real guitar neck.

## 🗺️ Levels

| # | Song | New |
|---|---|---|
| 1 | First Chord | Two frets |
| 2 | Three Strings | A third fret |
| 3 | Let It Ring | Hold notes |
| 4 | Fourth Finger | All four frets |
| 5 | Double Time | Half-beat notes |
| 6 | Power Chords | Two frets at once |
| 7 | Rust and Rhythm | Runs and chords |
| 8 | Late Night Jam | Off-beats |
| 9 | Sold Out | Long streaks |
| 10 | The Encore | Everything, fast |

**Stars:** ★ finish the song · ★ hit 80% of the notes · ★ hit 95%.

## 📁 Files

```
54-garage-encore/
├── index.html   bar, canvas and screens
├── style.css    colours and layout
├── game.js      songs, chart reader, rules, drawing, shell
└── README.md
```

Progress is saved in `localStorage` under `retroverse:garage-encore`.

## 🧠 What this game teaches

1. **Songs as riffs.** `'1 . 13 2/'` is a bar; `order: 'AABA'` builds a song from a few of them.
2. **Fake 3D.** One formula, `0.3 / (1 - 0.7 * p)`, makes far picks small and slow.
3. **Two inputs, one rule.** A strum checks the set of held frets; a tap collects the pads of a chord.

## ✅ Testing

`npm test -- 54-garage-encore` checks the charts, strumming, holds, chords, touch, saving and pausing, and a robot player finishes all ten songs, once carefully (three stars) and once sloppily.
