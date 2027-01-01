/* The RetroVerse pages. Every list comes from the one catalog (window.RETRO_GAMES). */
(function () {
  'use strict';
  const GAMES = window.RETRO_GAMES, Store = window.RetroStore;
  // Party games are only played together, so opening one starts a room.
  const PARTY = (window.PARTY_GAMES || []).map((g, i) => ({ id: g.id, title: g.title, desc: g.desc, cats: [g.cat], n: GAMES.length + i + 1,
    dir: `party-${g.id}`, party: true, levels: 0, twoPlayer: true, difficulty: 2, max: g.max }));
  // The 3D games have their own pages.
  const SOLID = (window.GAMES3D || []).map((g, i) => ({ id: g.id, title: g.title, desc: g.desc, cats: ['3D', g.cat], n: GAMES.length + PARTY.length + i + 1,
    dir: `3d-${g.id}`, page: `platform/3d/${g.url}`, levels: 0, twoPlayer: false, difficulty: 2 }));
  const ALL = [...GAMES, ...PARTY, ...SOLID];
  const byId = Object.fromEntries(ALL.map((g) => [g.id, g]));
  const ONLINE = [...PARTY, ...(window.ONLINE_GAMES || []).map((id) => byId[id]).filter(Boolean)];
  const isOnline = new Set(ONLINE.map((g) => g.id));
  const view = document.getElementById('view');
  const PAGE = 24;
  const ROOM = 'room.html';
  const filters = { q: '', cat: 'All', sort: 'number', shown: PAGE };
  const favFilters = { q: '', cat: 'All', sort: 'added' };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const thumb = (g) => `assets/thumbs/${g.dir}.jpg`;
  const url = (g) => (g.party ? `${ROOM}?create&game=${g.id}` : g.page || `games/${g.dir}/index.html`);
  const categories = [...new Set(ALL.flatMap((g) => g.cats))].sort((a, b) => Number(b === '3D') - Number(a === '3D') || a.localeCompare(b));
  const ICONS = { Action: '💥', Adventure: '🗺️', Arcade: '👾', Board: '♟️', Card: '🃏', Classic: '🕹️', 'Kids & Learning': '🧸', Puzzle: '🧩', Racing: '🏎️', Sports: '⚽', Strategy: '🏰', Word: '🔤', Social: '🕵️', '3D': '🌆' };

  function card(g, data, extra) {
    const fav = !!data.favourites[g.id];
    return `<article class="card">
      <a class="art" href="${url(g)}" data-play="${g.id}" tabindex="-1" aria-hidden="true"><img src="${thumb(g)}" alt="" loading="lazy" width="400" height="300">${isOnline.has(g.id) ? '<span class="badge">Online</span>' : ''}</a>
      <button class="heart${fav ? ' on' : ''}" data-fav="${g.id}" aria-pressed="${fav}" aria-label="Favourite ${esc(g.title)}">${fav ? '♥' : '♡'}</button>
      <a class="name" href="${url(g)}" data-play="${g.id}"><h3>${esc(g.title)}</h3>
        <p class="meta">${esc(g.cats[0])}${g.party ? ` · 2–${g.max}` : g.twoPlayer ? ' · <span class="tag">2P</span>' : ''}</p>${extra || ''}</a></article>`;
  }
  const row = (title, list, data, more, extra) => (list.length ? `
    <section><div class="head"><h2>${title}</h2>${more || ''}</div>
    <div class="row">${list.map((g) => card(g, data, extra && extra(g))).join('')}</div></section>` : '');

  const recentGames = (data) => Object.keys(data.plays).filter((id) => byId[id])
    .sort((a, b) => data.plays[b].last - data.plays[a].last).map((id) => byId[id]);

  function ago(time) {
    const mins = Math.round((Date.now() - time) / 60000);
    if (mins < 2) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
    return `${Math.round(mins / 1440)} days ago`;
  }

  /* One game per day, the same for everyone. Done = its stars went up today. */
  function daily() {
    const now = new Date();
    const day = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    const pool = GAMES.filter((g) => g.levels);
    const game = pool[Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000) * 37 % pool.length];
    const stars = Store.progress(game).stars;
    const data = Store.update((d) => {
      if (!d.daily || d.daily.day !== day) d.daily = { day, id: game.id, start: stars, done: false, total: (d.daily && d.daily.total) || 0 };
      if (!d.daily.done && stars > d.daily.start) { d.daily.done = true; d.daily.total++; }
    });
    const full = stars >= game.levels * 3;
    return { game, done: data.daily.done, full, total: data.daily.total };
  }

  function stats(data) {
    let levels = 0, stars = 0;
    for (const g of GAMES) { const p = Store.progress(g); levels += p.done; stars += p.stars; }
    const played = Object.keys(data.plays).length;
    return { played, levels, stars, favourites: Object.keys(data.favourites).length, level: Math.floor(stars / 30) + 1 };
  }
  const achievements = (s, dailies) => [
    ['🎮', 'First game', s.played, 1], ['🧭', 'Explorer: 10 games', s.played, 10], ['🗺️', 'Globetrotter: 50 games', s.played, 50],
    ['⭐', '25 stars', s.stars, 25], ['🌟', '100 stars', s.stars, 100], ['🏆', '500 stars', s.stars, 500],
    ['🚩', '50 levels', s.levels, 50], ['❤️', '5 favourites', s.favourites, 5], ['📅', '7 daily challenges', dailies, 7],
  ];

  const picture = (a) => `<img src="${Store.avatarUrl(a)}" alt="">`;
  const avatarPicker = (data) => `<div class="avatars" role="group" aria-label="Choose avatar">${Store.AVATARS.map((a) => `<button type="button" data-avatar="${a}" aria-pressed="${a === data.avatar}" aria-label="${Store.avatarName(a)}" title="${Store.avatarName(a)}">${picture(a)}</button>`).join('')}</div>`;

  /* Shown until the visitor picks a name. It never blocks playing. */
  const welcome = (data) => (data.guest ? '' : `
    <section class="panel welcome"><h2>Make it yours</h2>
      <p>Pick a nickname and avatar. No sign-up, no password.</p>
      <form id="guest"><input id="guest-name" maxlength="16" autocomplete="nickname" placeholder="Nickname" aria-label="Nickname" value="${data.name === 'Player' ? '' : esc(data.name)}">
      ${avatarPicker(data)}<button class="btn" type="submit">Continue as Guest</button></form></section>`);

  function myRooms() {
    let list = [];
    try { list = JSON.parse(localStorage.getItem('retroverse:rooms')) || []; } catch (e) { /* none */ }
    list = list.filter((r) => r && /^RV-[0-9A-Z]{5}$/.test(r.code));
    if (!list.length) return '';
    return `<div class="head"><h2>My rooms</h2><button type="button" class="more" data-forget-all>Delete all</button></div><ul class="list">${list.map((r) => `<li><span>${esc(r.name || r.code)} <small>${r.code}${r.host ? ' · yours' : ''}</small></span><span class="row-actions"><a class="btn" href="${ROOM}?open=${r.code}">Open</a><button type="button" class="btn ghost" data-forget="${r.code}" aria-label="Delete room ${esc(r.name || r.code)}">Delete</button></span></li>`).join('')}</ul>`;
  }

  const pages = {
    home(data) {
      const recent = recentGames(data).slice(0, 10);
      const favs = Object.keys(data.favourites).filter((id) => byId[id]).sort((a, b) => data.favourites[b] - data.favourites[a]);
      const pick = (ids) => ids.map((id) => byId[id]).filter(Boolean);
      const d = daily();
      return `
      <form class="find" id="find" role="search"><input type="search" id="find-q" placeholder="Search ${ALL.length} games" aria-label="Search games" autocomplete="off" enterkeyhint="search"></form>
      <div id="found"></div>
      <div id="home-body">
      <section class="hero">
        <div class="collage" aria-hidden="true">${pick(['neon-moto-rush', 'courtyard-ludo', 'apex-circuit']).map((g) => `<img src="${thumb(g)}" alt="" width="400" height="300">`).join('')}</div>
        <p class="eyebrow">${data.guest ? `<img class="hi" src="${Store.avatarUrl(data.avatar)}" alt=""> Hi, ${esc(data.name)}` : `${ALL.length} games · free`}</p>
        <h1>Play with friends</h1>
        <div class="actions"><a class="btn" href="${ROOM}?create">Create room</a>
        <a class="btn ghost" href="#/multiplayer">Join room</a></div>
      </section>
      <section><div class="head"><h2>Browse</h2><a href="#/games">All games</a></div>
        <div class="tiles">${[['Online', '🌐', ONLINE.length], ...categories.map((c) => [c, ICONS[c] || '🎮', ALL.filter((g) => g.cats.includes(c)).length])]
          .map(([c, icon, n]) => `<button type="button" data-cat="${esc(c)}"><i aria-hidden="true">${icon}</i><span>${esc(c === 'Kids & Learning' ? 'Kids' : c)}</span><small>${n}</small></button>`).join('')}</div></section>
      ${row('Continue playing', recent, data, '', (g) => {
        const p = Store.progress(g);
        return `<p class="meta">${ago(data.plays[g.id].last)}${g.levels ? ` · level ${p.current}` : ''}</p>
          ${g.levels ? `<div class="bar" role="img" aria-label="${p.percent}% complete"><span style="width:${p.percent}%"></span></div>` : ''}`;
      })}
      ${favs.length ? row('Your favourites', favs.slice(0, 10).map((id) => byId[id]), data, '<a href="#/favourites">See all</a>') : ''}
      ${SOLID.length ? row('3D games', SOLID, data, '<button type="button" class="more" data-cat="3D">See all</button>') : ''}
      ${row('Party games', PARTY, data, '<a href="#/multiplayer">See all</a>')}
      ${row('Board and table games, online', ONLINE.filter((g) => !g.party), data, '<a href="#/multiplayer">See all</a>')}
      ${welcome(data)}
      <section class="daily"><img src="${thumb(d.game)}" alt="" width="400" height="300">
        <div><h2>Daily challenge</h2><h3>${esc(d.game.title)}</h3>
        <p>${d.full ? 'You already have every star here. Replay it for fun.' : 'Earn at least one new star today.'}</p>
        <p class="meta">${d.done ? '✅ Done today!' : 'Reward: 1 daily badge'} · ${d.total} earned</p>
        <a class="btn" href="${url(d.game)}" data-play="${d.game.id}">Play now</a></div></section>
      ${row('Editor\'s picks', GAMES.filter((g) => g.featured), data, '<a href="#/games">See all</a>')}
      </div>`;
    },

    favourites(data) {
      const all = Object.keys(data.favourites).filter((id) => byId[id]);
      if (!all.length) {
        return `<h1>Favourite games</h1><div class="empty"><p><b>No favourite games yet.</b></p>
          <p>Explore the game collection and add your favourite games here.</p><a class="btn" href="#/games">Discover games</a></div>`;
      }
      return `<h1>Favourite games <small>${all.length}</small></h1>
        <div class="filters">${search(favFilters, 'Search favourites')}
        ${select('cat', 'Category', ['All', ...categories].map((c) => [c, c]), favFilters.cat)}
        ${select('sort', 'Sort', [['added', 'Recently added'], ['played', 'Recently played'], ['az', 'A to Z']], favFilters.sort)}</div>
        <div id="results"></div>`;
    },

    games() {
      return `<h1>All games <small>${ALL.length}</small></h1>
        <div class="finder">${search(filters, 'Search games')}
        <div class="chips" role="group" aria-label="Type of game">${['All', 'Online', ...categories].map((c) => `<button type="button" data-chip="${esc(c)}" aria-pressed="${filters.cat === c}">${c === 'All' ? '' : `${c === 'Online' ? '🌐' : ICONS[c] || ''} `}${esc(c)}</button>`).join('')}</div></div>
        <div class="filters one">${select('sort', 'Sort', [['number', 'Collection order'], ['az', 'A to Z'], ['new', 'Recently added'], ['played', 'Most played by you']], filters.sort)}</div>
        <div id="results"></div>`;
    },

    multiplayer(data) {
      return `<h1>Multiplayer</h1>
        <div class="rooms">
          <section class="panel"><h2>Create a room</h2><p>Invite friends, chat, and choose a game together. Share a code, link or QR code.</p>
            <a class="btn" href="${ROOM}?create">Create room</a></section>
          <section class="panel"><h2>Join a room</h2>
            <form id="join"><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="RV-7K92Q" aria-label="Room code">
            <button class="btn" type="submit">Join room</button></form><p id="code-error" role="alert"></p></section>
        </div>
        ${myRooms()}
        <h2 class="gap">Party games</h2><p class="note">Made for rooms, 2 to 10 players.</p>
        <div class="grid">${PARTY.map((g) => card(g, data)).join('')}</div>
        <h2 class="gap">Against each other</h2><p class="note">In a room you can also challenge friends in any other game.</p>
        <div class="grid">${ONLINE.filter((g) => !g.party).map((g) => card(g, data)).join('')}</div>`;
    },

    profile(data) {
      const s = stats(data);
      const dailies = (data.daily && data.daily.total) || 0;
      return `<h1>My profile</h1>
        <section class="profile"><div class="avatar" data-shown="${data.avatar}" aria-hidden="true">${picture(data.avatar)}</div>
          <div><label>Nickname <input id="nick" maxlength="16" value="${esc(data.name)}"></label>
          <p class="meta">Player ID ${data.id} · Player level ${s.level}</p>
          <p class="meta">Account: <b>Guest</b>. Saved on this browser only.</p></div></section>
        ${avatarPicker(data)}
        <div class="stats">${[[s.stars, 'Total stars'], [s.levels, 'Levels finished'], [s.played, 'Games played'], [s.favourites, 'Favourites'],
          [(data.matches || []).filter((m) => m.won).length, 'Online wins'], [(data.matches || []).filter((m) => !m.won).length, 'Online losses']]
          .map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div>
        <h2>Online matches</h2>
        ${(data.matches || []).length ? `<ul class="list">${data.matches.slice(0, 10).map((m) => `<li><span>${esc(m.title || 'Ludo')} · ${m.players} players · ${m.won ? 'You won' : `${esc(m.winner)} won`}</span><span>${ago(m.time)}</span></li>`).join('')}</ul>` : '<p class="note">No online matches yet.</p>'}
        <h2>Achievements</h2><ul class="list">${achievements(s, dailies).map(([icon, name, now, need]) =>
          `<li class="${now >= need ? '' : 'locked'}"><span>${icon} ${name}</span><span>${now >= need ? '✅' : `${now}/${need}`}</span></li>`).join('')}</ul>
        ${row('Favourite games', Object.keys(data.favourites).filter((id) => byId[id]).map((id) => byId[id]), data, '<a href="#/favourites">View all</a>')}
        ${recentGames(data).length ? `<h2>Recent activity</h2><ul class="list">${recentGames(data).slice(0, 5).map((g) => `<li><a href="${url(g)}" data-play="${g.id}">${esc(g.title)}</a><span>${Store.progress(g).stars} ⭐ · ${ago(data.plays[g.id].last)}</span></li>`).join('')}</ul>` : ''}
        <p class="note">Your progress and favourites are saved in this browser only. They are not copied to other devices, and clearing browser data removes them.</p>`;
    },
  };

  const search = (f, label) => `<input type="search" data-filter="q" value="${esc(f.q)}" placeholder="${label}" aria-label="${label}">`;
  const select = (name, label, options, value) => `<label>${label}<select data-filter="${name}">${options.map(([v, t]) =>
    `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;

  function matches(g, f) {
    const q = f.q.trim().toLowerCase();
    const text = `${g.title} ${g.cats.join(' ')} ${g.desc} ${g.twoPlayer ? 'two player multiplayer' : 'single player'}`.toLowerCase();
    return (!q || text.includes(q)) && (f.cat === 'All' || (f.cat === 'Online' ? isOnline.has(g.id) : g.cats.includes(f.cat)));
  }

  /* Only the results are redrawn while typing, so the keyboard stays open. */
  function results() {
    const box = document.getElementById('results');
    if (!box) return;
    const data = Store.load(), isFav = route() === 'favourites', f = isFav ? favFilters : filters;
    const count = (g) => (data.plays[g.id] ? data.plays[g.id].count : 0);
    const last = (g) => (data.plays[g.id] ? data.plays[g.id].last : 0);
    const list = ALL.filter((g) => matches(g, f) && (!isFav || data.favourites[g.id]));
    // Names that begin with what was typed come first.
    const q = f.q.trim().toLowerCase();
    const rank = (g) => (!q ? 0 : g.title.toLowerCase().startsWith(q) ? 0 : g.title.toLowerCase().includes(q) ? 1 : 2);
    const sorts = {
      az: (a, b) => a.title.localeCompare(b.title), new: (a, b) => b.n - a.n, number: (a, b) => a.n - b.n,
      added: (a, b) => data.favourites[b.id] - data.favourites[a.id],
      played: (a, b) => (isFav ? last(b) - last(a) : count(b) - count(a)) || a.n - b.n,
    };
    list.sort((a, b) => rank(a) - rank(b) || sorts[f.sort](a, b));
    const shown = isFav ? list : list.slice(0, f.shown);
    box.innerHTML = `<p class="meta" role="status">${list.length} game${list.length === 1 ? '' : 's'}</p>
      ${list.length ? `<div class="grid">${shown.map((g) => card(g, data)).join('')}</div>` : '<div class="empty"><p>No games match. Try another search or filter.</p></div>'}
      ${shown.length < list.length ? '<button class="btn ghost more" data-more>Show more</button>' : ''}`;
  }

  const route = () => {
    const r = location.hash.replace(/^#\//, '');
    return Object.prototype.hasOwnProperty.call(pages, r) ? r : 'home';
  };
  function render() {
    const r = route();
    view.innerHTML = pages[r](Store.load());
    results();
    document.title = r === 'home' ? 'RetroVerse — 175 free browser games' : `${document.querySelector(`[data-route="${r}"] span`).textContent} — RetroVerse`;
    document.querySelectorAll('#nav a').forEach((a) => {
      if (a.dataset.route === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  let toastTimer;
  function toast(text) {
    const box = document.getElementById('toast');
    box.textContent = text;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), 1800);
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-forget-all]')) {
      if (!window.confirm('Delete all your rooms? Their chats and members are erased from this phone and old links stop working.')) return;
      try { localStorage.removeItem('retroverse:rooms'); } catch (err) { /* storage blocked */ }
      toast('All rooms deleted');
      render();
      return;
    }
    const gone = e.target.closest('[data-forget]');
    if (gone) {
      let list = [];
      try { list = JSON.parse(localStorage.getItem('retroverse:rooms')) || []; } catch (err) { /* none */ }
      const room = list.find((r) => r.code === gone.dataset.forget);
      if (!room || !window.confirm(`Delete “${room.name || room.code}”? ${room.host ? 'Its chat and members are erased and friends can no longer join it.' : 'It is removed from your list.'}`)) return;
      try { localStorage.setItem('retroverse:rooms', JSON.stringify(list.filter((r) => r.code !== room.code))); } catch (err) { /* storage blocked */ }
      toast('Room deleted');
      render();
      return;
    }
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      const id = fav.dataset.fav, on = Store.toggleFavourite(id);
      toast(on ? `Added ${byId[id].title} to favourites` : `Removed ${byId[id].title}`);
      document.querySelectorAll(`[data-fav="${id}"]`).forEach((b) => {
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.textContent = on ? '♥' : '♡';
      });
      if (route() === 'favourites') {
        if (Object.keys(Store.load().favourites).length) results(); else render();
      }
      return;
    }
    const play = e.target.closest('[data-play]');
    if (play) Store.recordPlay(play.dataset.play);
    if (e.target.closest('[data-more]')) { filters.shown += PAGE; results(); }
    const chip = e.target.closest('[data-cat]');
    if (chip) {
      Object.assign(filters, { q: '', cat: chip.dataset.cat, shown: PAGE });
      location.hash = '#/games';
    }
    const filter = e.target.closest('[data-chip]');
    if (filter) {
      Object.assign(filters, { cat: filter.dataset.chip, shown: PAGE });
      document.querySelectorAll('[data-chip]').forEach((b) => b.setAttribute('aria-pressed', String(b === filter)));
      results();
    }
    const avatar = e.target.closest('[data-avatar]');
    if (avatar) {
      Store.update((d) => { d.avatar = avatar.dataset.avatar; });
      // Only move the highlight, so a half-typed nickname is not lost.
      document.querySelectorAll('[data-avatar]').forEach((b) => b.setAttribute('aria-pressed', b === avatar));
      const big = document.querySelector('.avatar');
      if (big) { big.dataset.shown = avatar.dataset.avatar; big.innerHTML = picture(avatar.dataset.avatar); }
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'find-q') {
      // Results appear under the box on the home page, without leaving it.
      const q = e.target.value.trim();
      const hits = q ? ALL.filter((g) => matches(g, { q, cat: 'All' }))
        .sort((a, b) => Number(!a.title.toLowerCase().startsWith(q.toLowerCase())) - Number(!b.title.toLowerCase().startsWith(q.toLowerCase())) || a.n - b.n) : [];
      document.getElementById('home-body').hidden = !!q;
      document.getElementById('found').innerHTML = !q ? '' : hits.length
        ? `<p class="meta" role="status">${hits.length} found</p><div class="grid">${hits.slice(0, 30).map((g) => card(g, Store.load())).join('')}</div>`
        : '<div class="empty" role="status"><p>No game has that name. Try “car”, “ludo” or “puzzle”.</p></div>';
      return;
    }
    if (e.target.id === 'nick') Store.update((d) => { d.name = e.target.value.trim() || 'Player'; });
    const name = e.target.dataset.filter;
    if (!name) return;
    const f = route() === 'favourites' ? favFilters : filters;
    f[name] = e.target.value;
    f.shown = PAGE;
    results();
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id === 'find') { e.preventDefault(); document.getElementById('find-q').blur(); return; }
    if (e.target.id === 'guest') {
      e.preventDefault();
      const name = document.getElementById('guest-name').value.trim();
      Store.update((d) => { d.name = name || 'Player'; d.guest = true; });
      render();
      toast(`Welcome, ${name || 'Player'}!`);
      return;
    }
    if (e.target.id !== 'join') return;
    e.preventDefault();
    const code = document.getElementById('code').value.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^RV/, '');
    if (code.length === 5) location.href = `${ROOM}?room=RV-${code}`;
    else document.getElementById('code-error').textContent = 'A room code looks like RV-7K92Q.';
  });
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  // Coming back with the Back button may restore an old copy of the page.
  const invite = new URLSearchParams(location.search).get('room');
  if (invite) location.replace(`${ROOM}?room=${encodeURIComponent(invite)}`);
  window.addEventListener('pageshow', (e) => { if (e.persisted) render(); });
  render();
})();
