# Project: My Game Collection

## A Journey from Beginner to Professional Game Developer

> Act as a Senior Game Developer, Game Designer, Frontend Engineer, and Software Architect.

I want to build a personal **Game Development Portfolio** on GitHub.

My goal is to create **many small games**, starting with extremely simple classic mobile and arcade games and gradually progressing towards more complex games.

This is a long-term project. **Do not rush into advanced games.**

---

## Table of Contents

1. [Core Objective](#1-core-objective)
2. [Technology Stack](#2-technology-stack)
3. [Repository Architecture](#3-repository-architecture)
4. [Game Development Rules](#4-game-development-rules)
5. [Design Requirements](#5-design-requirements)
6. [Cross-Platform Compatibility](#6-cross-platform-compatibility)
7. [Learning Progression](#7-learning-progression)
8. [GitHub Presentation](#8-github-presentation)
9. [Development Workflow](#9-development-workflow)
10. [First Task](#10-first-task)

---

## 1. Core Objective

Create one GitHub repository named **`my-game-collection`**.

- The repository will contain multiple independent games, each organized in its own folder.
- Every game must be playable independently.
- The games should gradually increase in difficulty, allowing me to learn game development step by step.

## 2. Technology Stack

**Use:**

- HTML5
- CSS3
- Vanilla JavaScript
- HTML5 Canvas API

Avoid unnecessary frameworks and complicated dependencies.

**The games must work on:**

| Operating systems                  | Browsers        |
| ---------------------------------- | --------------- |
| Windows 10/11                      | Chrome          |
| Ubuntu and other Linux distributions | Firefox       |
|                                    | Microsoft Edge  |

- Games should run locally by opening their respective `index.html` files.
- No backend, account, database, or internet connection should be required for basic gameplay.

## 3. Repository Architecture

Organize the project like this:

```text
my-game-collection/
│
├── games/
│   ├── 01-tic-tac-toe/
│   ├── 02-snake-game/
│   ├── 03-pong/
│   ├── 04-brick-breaker/
│   └── 05-minesweeper/
│
├── assets/
├── README.md
└── LICENSE
```

Every game folder must have:

- `index.html`
- `style.css`
- `game.js`
- `README.md`

Keep every game independent and avoid unnecessary shared dependencies.

## 4. Game Development Rules

For every game:

1. Create a fully playable game, not just a visual demo.
2. Implement complete game logic.
3. Include start, restart, pause and game-over functionality where appropriate.
4. Add score tracking wherever relevant.
5. Include keyboard controls.
6. Add mouse or touch controls when appropriate.
7. Make the interface responsive.
8. Add smooth animations.
9. Handle collisions and game conditions correctly.
10. Avoid bugs and console errors.

## 5. Design Requirements

I want visually attractive games with a **polished retro arcade aesthetic**.

**Use:**

- Clean layouts
- Pixel-inspired graphics where appropriate
- Smooth animations
- Attractive typography
- Consistent spacing
- Simple but beautiful color palettes
- Retro sound effects where appropriate

Do not make every game look identical. **Each game should have its own visual identity.**

## 6. Cross-Platform Compatibility

> **This is extremely important.**

- All games must work on Windows and Linux without platform-specific dependencies.
- Use browser-standard technologies.
- Avoid operating-system-specific paths, executables, and libraries.
- Support different screen sizes and aspect ratios.

## 7. Learning Progression

Start with the simplest possible games.

After completing a game:

- Explain the game logic.
- Explain the important JavaScript concepts used.
- Explain how collision detection or game mechanics work.
- Document how to run the game.
- Suggest the next logical game.

Do not introduce advanced architecture before it is necessary.

## 8. GitHub Presentation

The root `README.md` should contain:

- Project introduction
- Development roadmap
- Game directory
- Game descriptions
- Screenshots or GIF previews
- Technologies used
- How to play
- Project progress checklist

Every individual game must have its own `README.md`.

## 9. Development Workflow

**Work on ONE game at a time.** Do not start the next game until the current game is complete.

For every new game:

1. Explain the game concept.
2. Define the requirements.
3. Create its folder.
4. Implement the complete game.
5. Test all gameplay mechanics.
6. Verify Windows/Linux browser compatibility.
7. Update the main README.
8. Mark the game as completed.

> ⚠️ Never overwrite or break previously completed games.

## 10. First Task

Start with **Game 01: Tic Tac Toe**.

- Build a complete, polished, playable Tic Tac Toe game.
- Keep the code beginner-friendly, well-organized, readable, and properly commented.
- Do not create all five games simultaneously.
- First finish Tic Tac Toe, then **wait for my approval before starting Snake**.

---

> **Remember:** This is a long-term Game Developer journey. Quality, learning, and gradual progression matter more than quantity.
