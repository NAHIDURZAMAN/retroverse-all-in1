/* Everything the platform remembers, kept in this browser only.
   It only READS the games' own saves, so existing progress is never changed. */
(function () {
  'use strict';
  const KEY = 'retroverse:platform';
  // Profile pictures: drawn characters in assets/avatars.
  const AVATARS = [
    'knight', 'princess', 'ninja', 'wizard', 'pirate', 'racer', 'archer', 'viking',
    'jelly-cube', 'little-ghost', 'zombie', 'space-hero', 'prince', 'knight-girl', 'ninja-girl', 'witch',
    'pirate-girl', 'racer-girl', 'archer-boy', 'viking-girl', 'vampire', 'mummy', 'little-imp', 'chest-monster'
  ];
  // Pictures saved, or sent by a friend, before the characters replaced the emoji.
  const OLD = { '😎': 'racer', '🤖': 'space-hero', '🐯': 'viking', '🦊': 'archer', '🐼': 'jelly-cube', '🚀': 'ninja', '👾': 'little-imp' };
  const avatarId = (a) => (AVATARS.includes(a) ? a : OLD[a] || AVATARS[0]);
  const folder = new URL('../assets/avatars/', document.currentScript.src).href;
  const avatarUrl = (a) => `${folder}${avatarId(a)}.svg`;
  const avatarName = (a) => avatarId(a).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const blank = () => ({ version: 1, id: '', name: 'Player', avatar: '', guest: false, favourites: {}, plays: {}, daily: null });

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function load() {
    const data = Object.assign(blank(), read(KEY));
    if (data.avatar) data.avatar = avatarId(data.avatar);
    // A new player starts with a character picked for them.
    else { data.avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)]; if (data.id) save(data); }
    if (!data.id) {
      data.id = 'RV-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      save(data);
    }
    return data;
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage blocked: still usable */ }
  }
  function update(change) {
    const data = load();
    change(data);
    save(data);
    return data;
  }

  /* Levels finished and stars for one game, from that game's save. */
  function progress(game) {
    const saved = read(game.saveKey);
    let done = 0, stars = 0;
    if (saved && saved.levels) {
      for (const level of Object.values(saved.levels)) {
        if (level && level.stars > 0) { done++; stars += Math.min(3, level.stars); }
      }
    }
    const total = game.levels;
    const current = total ? Math.min(total, Math.max((saved && saved.unlocked) || 1, 1)) : 0;
    return { done, stars, current, percent: total ? Math.min(100, Math.round(done / total * 100)) : 0 };
  }

  window.RetroStore = {
    load, update, progress, AVATARS, avatarId, avatarUrl, avatarName,
    toggleFavourite(id) {
      return !!update((d) => {
        if (d.favourites[id]) delete d.favourites[id]; else d.favourites[id] = Date.now();
      }).favourites[id];
    },
    recordPlay(id) {
      update((d) => {
        const p = d.plays[id] || { count: 0, last: 0 };
        // Opening a game from a card and the game page loading are one play.
        if (Date.now() - p.last > 60000) p.count++;
        p.last = Date.now();
        d.plays[id] = p;
      });
    },
  };
})();
