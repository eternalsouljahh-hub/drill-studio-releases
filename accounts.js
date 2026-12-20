// Drill Studio website: sign in with an email code, your account, player pages and the leaderboard.
// Talks to the official server (the same accounts as the app).
(function () {
  'use strict';
  // dsweb.server: only for testing a server on your own computer.
  const SERVER = (localStorage.getItem('dsweb.server') || 'https://drill-studio-relay.onrender.com').replace(/\/+$/, '');
  const KEY = 'dsweb.session';
  let session = localStorage.getItem(KEY) || '';

  const $ = (sel) => document.querySelector(sel);
  const put = (el, ...kids) => el.replaceChildren(...kids.filter((k) => k != null && k !== false));
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : String(k));
    return el;
  }
  const initials = (n) => (String(n || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || '?').toUpperCase();
  const avatar = (name, color, size) => h('span', { class: 'av', style: { background: color || '#4f8cff', width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.38) + 'px' } }, initials(name));
  const date = (t) => new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const playerUrl = (name) => 'player.html?name=' + encodeURIComponent(name);

  async function api(path, { method = 'GET', body } = {}) {
    let r;
    const headers = { 'Content-Type': 'application/json' };
    if (session) headers.Authorization = 'Bearer ' + session;
    try { r = await fetch(SERVER + path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); }
    catch { throw new Error('Couldn’t reach the Drill Studio server. Try again in a moment.'); }
    let j = {};
    try { j = await r.json(); } catch { /* not JSON */ }
    if (r.status === 401 && session) { setSession(''); }
    if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong: try again.'), { status: r.status });
    return j;
  }
  function setSession(s) { session = s; if (s) localStorage.setItem(KEY, s); else localStorage.removeItem(KEY); navLink(); }

  // The header link says "Sign in" or "Account".
  function navLink() {
    const a = $('#nav-account');
    if (a) a.textContent = session ? 'Your account' : 'Sign in';
  }

  // ---------------- account.html ----------------
  function accountPage(root) {
    const st = { step: 'email', email: '', err: '', busy: false, acct: null, sentAt: 0, edit: null };
    const err = () => (st.err ? h('p', { class: 'form-err', role: 'alert' }, st.err) : null);

    function paint() {
      if (session && !st.acct) {
        put(root, h('p', { class: 'muted' }, 'Loading your account…'));
        api('/account/me').then((r) => { st.acct = r.account; st.edit = { name: r.account.name, bio: r.account.bio, color: r.account.color }; paint(); })
          .catch((e) => { if (!session) paint(); else { st.err = e.message; put(root, err()); } });
        return;
      }
      if (session) return paintAccount();
      if (st.step === 'email') {
        const inp = h('input', { type: 'email', class: 'field big', placeholder: 'you@example.com', autocomplete: 'email', required: true, value: st.email });
        const form = h('form', { class: 'card form', onsubmit: async (e) => {
          e.preventDefault(); st.email = inp.value.trim(); st.busy = true; st.err = ''; paint();
          try { await api('/account/code', { method: 'POST', body: { email: st.email } }); st.step = 'code'; st.sentAt = Date.now(); } catch (x) { st.err = x.message; }
          st.busy = false; paint();
        } },
          h('h1', null, 'Sign in'),
          h('p', { class: 'muted' }, 'Sign in or create an account with just your email. We send you a 6-digit code: no password to remember.'),
          h('label', { for: 'em' }, 'Email'), Object.assign(inp, { id: 'em' }), err(),
          h('button', { class: 'btn primary block', disabled: st.busy }, st.busy ? 'Sending…' : 'Email me a code'),
          h('ul', { class: 'perks' },
            h('li', null, 'Your ranked record on every computer'),
            h('li', null, 'A username and a public player page'),
            h('li', null, 'Cloud save of your progress, and your membership follows you')),
          h('p', { class: 'small muted' }, 'Your email stays private. Online play is for ages 13 and up. See the ', h('a', { href: 'privacy.html' }, 'privacy policy'), '.'));
        put(root, form); inp.focus();
      } else {
        const inp = h('input', { id: 'code', class: 'field code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, placeholder: '••••••', required: true,
          oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); if (e.target.value.length === 6) form.requestSubmit(); } });
        const form = h('form', { class: 'card form', onsubmit: async (e) => {
          e.preventDefault(); if (st.busy || inp.value.length !== 6) return;
          st.busy = true; st.err = ''; paint();
          try {
            const r = await api('/account/verify', { method: 'POST', body: { email: st.email, code: inp.value } });
            setSession(r.session); st.acct = r.account; st.edit = { name: r.account.name, bio: r.account.bio, color: r.account.color }; st.created = r.created;
          } catch (x) { st.err = x.message; }
          st.busy = false; paint();
        } },
          h('h1', null, 'Check your email'),
          h('p', null, 'We sent a 6-digit code to ', h('b', null, st.email), '. It works for 10 minutes.'),
          h('label', { for: 'code' }, 'Code'), inp, err(),
          h('button', { class: 'btn primary block', disabled: st.busy }, st.busy ? 'Checking…' : 'Sign in'),
          h('p', { class: 'small' },
            h('a', { href: '#', onclick: (e) => { e.preventDefault(); st.step = 'email'; st.err = ''; paint(); } }, 'Use a different email'), ' · ',
            h('a', { href: '#', onclick: async (e) => {
              e.preventDefault();
              if (Date.now() - st.sentAt < 30e3) { st.err = 'Wait 30 seconds before asking for another code.'; paint(); return; }
              st.err = ''; try { await api('/account/code', { method: 'POST', body: { email: st.email } }); st.sentAt = Date.now(); st.err = 'New code sent.'; } catch (x) { st.err = x.message; } paint();
            } }, 'Send a new code')),
          h('p', { class: 'small muted' }, 'Can’t find it? Check your spam folder.'));
        put(root, form); inp.focus();
      }
    }

    const COLORS = ['#4f8cff', '#46c46b', '#f0b429', '#e5484d', '#b07cff', '#14aabe', '#e0662a', '#c04aa8', '#8a8b93'];
    function paintAccount() {
      const a = st.acct, ed = st.edit;
      const name = h('input', { id: 'un', class: 'field', maxlength: 20, value: ed.name, oninput: (e) => { ed.name = e.target.value; } });
      const bio = h('textarea', { id: 'bio', class: 'field', maxlength: 160, rows: 2, placeholder: 'A line about you (optional)', oninput: (e) => { ed.bio = e.target.value; } }, ed.bio || '');
      const sw = h('div', { class: 'swatches' }, COLORS.map((c) => h('button', { type: 'button', class: 'sw' + (c === ed.color ? ' on' : ''), style: { background: c }, 'aria-label': 'Colour ' + c, onclick: () => { ed.color = c; paint(); } })));
      put(root, 
        st.created ? h('div', { class: 'note-box' }, '🎉 Your account is ready. Pick a username: it’s what other players see.') : null,
        h('div', { class: 'card acct-top' },
          avatar(a.name, ed.color, 64),
          h('div', null, h('h1', null, a.name), h('p', { class: 'muted' }, a.email, ' · only you can see this')),
          h('a', { class: 'btn small', href: playerUrl(a.name) }, 'Public page')),
        h('form', { class: 'card form', onsubmit: async (e) => {
          e.preventDefault(); st.busy = true; st.err = ''; paint();
          try { const r = await api('/account/update', { method: 'POST', body: ed }); st.acct = r.account; st.edit = { name: r.account.name, bio: r.account.bio, color: r.account.color }; st.created = false; st.err = ''; st.saved = true; } catch (x) { st.err = x.message; st.saved = false; }
          st.busy = false; paint();
        } },
          h('h2', null, 'Profile'),
          h('label', { for: 'un' }, 'Username'), name,
          h('label', null, 'Colour'), sw,
          h('label', { for: 'bio' }, 'Bio'), bio, err(),
          st.saved ? h('p', { class: 'form-ok' }, 'Saved.') : null,
          h('button', { class: 'btn primary', disabled: st.busy }, st.busy ? 'Saving…' : 'Save profile')),
        h('div', { class: 'card' },
          h('h2', null, 'In the app'),
          h('p', null, 'Sign in inside Drill Studio too (☰ menu → Sign in, or your name on the Multiplayer tab) with the same email. Then your ranked record, cloud save and membership are the same on every computer.'),
          a.sync ? h('p', { class: 'muted' }, 'Cloud save: last saved ', date(a.sync.at), '.') : h('p', { class: 'muted' }, 'Cloud save: nothing saved yet.'),
          h('p', { class: 'muted' }, a.member ? 'Membership: linked to this account.' : 'Membership: none linked. ', a.member ? null : h('a', { href: 'index.html#pricing' }, 'See membership'))),
        h('div', { class: 'card' },
          h('h2', null, 'Sign out'),
          h('div', { class: 'row' },
            h('button', { class: 'btn', onclick: () => signOut(false) }, 'Sign out'),
            h('button', { class: 'btn', onclick: () => signOut(true) }, 'Sign out everywhere'))),
        h('div', { class: 'card danger-zone' },
          h('h2', null, 'Delete account'),
          h('p', null, 'This deletes your account, username, ranked record and cloud save from our server. It can’t be undone. Your progress inside the app on your computer stays.'),
          h('button', { class: 'btn danger', onclick: async () => {
            const typed = prompt('Type DELETE to delete your account for good.');
            if (typed !== 'DELETE') return;
            try { await api('/account/delete', { method: 'POST', body: { confirm: 'DELETE' } }); setSession(''); st.acct = null; st.step = 'email'; alert('Your account was deleted.'); paint(); } catch (x) { alert(x.message); }
          } }, 'Delete my account…')));
    }
    async function signOut(all) {
      try { await api('/account/signout', { method: 'POST', body: { all } }); } catch { /* signed out here anyway */ }
      setSession(''); st.acct = null; st.step = 'email'; paint();
    }
    paint();
  }

  // ---------------- player.html ----------------
  async function playerPage(root) {
    const name = new URLSearchParams(location.search).get('name') || '';
    if (!name) { put(root, h('p', null, 'No player chosen. See the ', h('a', { href: 'leaderboard.html' }, 'leaderboard'), '.')); return; }
    put(root, h('p', { class: 'muted' }, 'Loading…'));
    try {
      const p = await api('/player/' + encodeURIComponent(name));
      document.title = `${p.name} · Drill Studio`;
      const r = p.rec;
      const stat = (label, value) => h('div', { class: 'stat' }, h('b', null, value), h('span', null, label));
      put(root, 
        h('div', { class: 'card acct-top' },
          avatar(p.name, p.color, 72),
          h('div', null,
            h('h1', null, p.name, p.member ? h('span', { class: 'badge', title: 'Drill Studio member' }, '✦ Member') : null),
            p.bio ? h('p', null, p.bio) : null,
            h('p', { class: 'muted small' }, 'Joined ', date(p.joined)))),
        h('div', { class: 'card' },
          h('h2', null, 'Ranked'),
          r.placed
            ? h('div', { class: 'stats' }, stat('Tier', r.tier), stat('Rank', p.rank ? `#${p.rank.pos} of ${p.rank.of}` : '–'), stat('Average accuracy', r.avg + '%'), stat('Best', r.best + '%'), stat('Matches', r.games), stat('Wins', r.wins))
            : h('p', { class: 'muted' }, r.games ? `Placement matches: ${r.games} played. A rank shows after the placement matches.` : 'Hasn’t played ranked yet.')),
        h('p', null, h('a', { href: 'leaderboard.html' }, '← Leaderboard')));
    } catch (e) {
      put(root, h('div', { class: 'card' }, h('h1', null, e.status === 404 ? 'Player not found' : 'Couldn’t load this player'), h('p', null, e.status === 404 ? `There’s no player called “${name}”. Names can change, so they may have picked a new one.` : e.message), h('p', null, h('a', { href: 'leaderboard.html' }, 'See the leaderboard'))));
    }
  }

  // ---------------- leaderboard.html ----------------
  async function leaderboardPage(root) {
    put(root, h('p', { class: 'muted' }, 'Loading…'));
    try {
      const L = await api('/account/leaderboard');
      if (!L.top.length) { put(root, h('div', { class: 'card' }, h('p', null, 'Nobody has finished their placement matches yet. Be the first: open Drill Studio → Multiplayer → Quick match.'))); return; }
      put(root, 
        h('p', { class: 'muted' }, `${L.total} ranked player${L.total === 1 ? '' : 's'}, sorted by average accuracy over their last 20 ranked matches.`),
        h('div', { class: 'card table-card' }, h('table', { class: 'lb' },
          h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Player'), h('th', null, 'Tier'), h('th', null, 'Accuracy'), h('th', { class: 'hide-sm' }, 'Matches'), h('th', { class: 'hide-sm' }, 'Wins'))),
          h('tbody', null, L.top.map((p) => h('tr', null,
            h('td', null, p.pos <= 3 ? ['🥇', '🥈', '🥉'][p.pos - 1] : p.pos),
            h('td', null, h('span', { class: 'lb-name' }, avatar(p.name, p.color, 26), p.account ? h('a', { href: playerUrl(p.name) }, p.name) : h('span', null, p.name))),
            h('td', null, p.tier), h('td', null, p.avg + '%'), h('td', { class: 'hide-sm' }, p.games), h('td', { class: 'hide-sm' }, p.wins)))))));
    } catch (e) {
      put(root, h('div', { class: 'card' }, h('p', null, e.message)));
    }
  }

  navLink();
  const root = $('#app');
  const page = document.body.dataset.page;
  if (root && page === 'account') accountPage(root);
  if (root && page === 'player') playerPage(root);
  if (root && page === 'leaderboard') leaderboardPage(root);
})();
