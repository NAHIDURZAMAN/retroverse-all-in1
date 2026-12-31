/* Challenge connectors for the older games, which were each built their own way.
   For each one: start(level) begins that level, result() returns null until the
   level is over, then { stars, score }. */
(function () {
  'use strict';
  /* eslint-disable no-undef -- these names belong to whichever game is loaded */
  const out = (stars, score) => ({ stars: stars || 0, score: Math.round(score || 0) });
  const fromLast = (stars) => (state.lastResult ? out(state.lastResult.stars, state.lastResult[stars || 'score']) : null);
  const playing = (start) => ({ start, result: () => fromLast() });

  window.RETRO_CLASSIC = {
    'snake-game': {
      start(n) { progressData.unlocked = LEVELS.length; startLevel(n); },
      result: () => (state.phase === 'over' && state.level
        ? out(state.level.done === 'win' ? levelStars(state.level) : 0, state.level.eaten * 100) : null),
    },
    pong: {
      start(n) { startLevel(n); },
      result: () => (lastResult ? out(lastResult.stars, lastResult.won ? 100 : 0) : null),
    },
    'brick-breaker': {
      start(n) { startLevel(n); },
      result: () => (lastResult ? out(lastResult.stars, state.score) : null),
    },
    minesweeper: {
      start(n) { state.unlocked = LEVELS.length; startLevel(n); },
      result() {
        if (state.phase !== 'won' && state.phase !== 'lost') return null;
        return out(state.phase === 'won' ? levelStars(Math.floor(state.elapsedBefore / 1000)) : 0, state.revealedSafe);
      },
    },
    'rock-paper-scissors': {
      start(n) { startMatch(n); state.rng = Math.random; state.match.brain = createBrain(currentRival()); },
      result: () => (state.phase === 'result' ? fromLast('points') : null),
    },
    'memory-match': {
      start(n) { startLevel(n); beginLevel(); },
      result: () => fromLast('total'),
    },
    hangman: {
      start(n) {
        const show = window.showResult;
        let ended = null;
        window.showResult = (success, stars, best) => { ended = out(success ? stars : 0, state.score); show(success, stars, best); };
        this.result = () => ended;
        state.progress.unlocked = LEVELS.length;
        startLevel(n - 1);
      },
    },
    'tower-of-hanoi': playing((n) => startLevel(n - 1)),
    'whack-a-mole': {
      start(n) {
        const show = window.showResults;
        let ended = null;
        window.showResults = (result) => { ended = out(result.stars, result.score); show(result); };
        this.result = () => ended;
        state.level = n;
        beginLevel();
      },
    },
    2048: playing((n) => startLevel(n - 1)),
    'word-search': playing((n) => startLevel(n - 1, Math.random)),
    'snakes-and-ladders': playing((n) => startLevel(n - 1)),
    sudoku: playing((n) => startLevel(n - 1, Math.random)),
    'canyon-rider': playing((n) => startLevel(n - 1)),
    'neon-moto-rush': {
      start(n) { window.game.startLevel(n - 1); },
      result() {
        const g = window.game;
        return (g.state === 'over' || g.state === 'result') && g.lastResult ? out(g.lastResult.stars, g.lastResult.score) : null;
      },
    },
    'apex-circuit': {
      // The game shows its menu a moment after loading; start the race after that.
      ready() {
        if (!window.game || window.game.state === 'loading') return false;
        this.since = this.since || Date.now();
        return Date.now() - this.since > 700;
      },
      start(n) { window.game.startRace(n - 1); },
      result() {
        const g = window.game;
        return g.state === 'finished' && g.lastResult ? out(g.lastResult.stars, 1000 - g.lastResult.place * 100) : null;
      },
    },
  };
})();
