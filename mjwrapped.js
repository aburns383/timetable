/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   MSCU Mahjong club Wrapped (the owner, 17 December 2026: "like Spotify Wrapped but for our Mahjong club, personalised
   for each player"). One story for everyone on the main site (mahjong.html) and the beta (/beta/mahjong.html): mahjong.js
   opens it (Mahjong.wrapped) with the score sheet, the players' colours and who you are.

   - The club's year first (games, points that changed hands, the biggest hand, the busiest day, the lead), then yours:
     games, wins (self-drawn or off a discard), your biggest hand, dealing in, your nemesis and your favourite customer,
     your year as a line, your runs, your month, your Mahjong type, where you finished, and a card to screenshot.
   - Which player you are: the sheet has names, not accounts, so your school name is matched to a player's name; if that
     doesn't work you pick (kept as tt.mjme, as before).
   - Played as Spotify does: a slide a few seconds, bars at the top; tap the right to go on, the left to go back, hold to
     pause; arrow keys, Space to pause, Esc to close. It grows out of the button that opened it and shrinks back.
     Reduced motion: no moving parts and no timer.
   - Only games played in YEAR count. Points are the sheet's: everyone starts on 4,096.
   - Its own look (dark slides in jade, crimson, gold, ink and each player's own colour), the same in every theme.
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
window.MJWrapped = (() => {
'use strict';
const YEAR = '2026', START = 4096, TZ = 'Australia/Sydney', SLIDE_MS = 7000;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const n = v => Math.round(v).toLocaleString('en-AU');
const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + n(Math.abs(v));
const ord = k => { const s = ['th', 'st', 'nd', 'rd'], v = k % 100; return k + (s[(v - 20) % 10] || s[v] || s[0]); };
const pl = (k, w, ws) => n(k) + ' ' + (k === 1 ? w : ws || w + 's');
const ymd = t => new Date(t).toLocaleDateString('en-CA', { timeZone:TZ });
const nice = t => new Date(t).toLocaleDateString('en-AU', { timeZone:TZ, weekday:'long', day:'numeric', month:'long' });
const short = t => new Date(t).toLocaleDateString('en-AU', { timeZone:TZ, day:'numeric', month:'short' });
const month = t => new Date(t).toLocaleDateString('en-AU', { timeZone:TZ, month:'long' });
const reduced = () => document.documentElement.getAttribute('data-motion') === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const first = name => String(name || '').trim().split(/\s+/)[0];

/* ── the numbers ─────────────────────────────────────────────────────────────────────────────────────────────────── */
function year(S){
  const P = S.players || [], ids = P.map(p => String(p.id)), name = new Map(P.map(p => [String(p.id), p.name]));
  const pts = {}; ids.forEach(id => pts[id] = START);
  let begin = null; const games = [];
  (S.rounds || []).forEach((r, i) => {
    const inYear = r.t && ymd(r.t).slice(0, 4) === YEAR;
    if (inYear && !begin) begin = { ...pts };
    for (const id in r.d) if (id in pts) pts[id] += r.d[id];
    if (inYear){ const d = {}; for (const id in r.d) if (id in pts && r.d[id]) d[id] = r.d[id]; games.push({ g:i + 1, t:r.t, d, after:{ ...pts } }); }
  });
  if (!games.length) return null;
  const end = games[games.length - 1].after, played = new Set(games.flatMap(g => Object.keys(g.d)));
  const pos = g => Object.keys(g.d).filter(id => g.d[id] > 0), neg = g => Object.keys(g.d).filter(id => g.d[id] < 0);
  const top = g => pos(g).sort((a, b) => g.d[b] - g.d[a])[0];
  const standing = [...played].sort((a, b) => end[b] - end[a]);
  const rankOf = id => 1 + standing.filter(x => end[x] > end[id]).length;

  /* the club's year */
  const days = {}; games.forEach(g => { const k = ymd(g.t); days[k] = days[k] || { n:0, t:g.t }; days[k].n++; });
  const busy = Object.values(days).sort((a, b) => b.n - a.n)[0];
  /* the biggest hand: every hand of that size counts (two people can both hit the limit) */
  const bigV = Math.max(0, ...games.flatMap(g => pos(g).map(id => g.d[id])));
  const bigs = []; games.forEach(g => pos(g).forEach(id => { if (g.d[id] === bigV) bigs.push({ id, v:bigV, t:g.t, from:neg(g) }); }));
  const big = bigs[0] || null;
  const count = {}; games.forEach(g => Object.keys(g.d).forEach(id => count[id] = (count[id] || 0) + 1));
  const regular = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  const leads = []; games.forEach(g => { const l = [...played].sort((a, b) => g.after[b] - g.after[a])[0]; if (!leads.length || leads[leads.length - 1].id !== l) leads.push({ id:l, t:g.t, n:1 }); else leads[leads.length - 1].n++; });
  const moved = games.reduce((s, g) => s + pos(g).reduce((a, id) => a + g.d[id], 0), 0);

  /* one player's year */
  function me(id){
    const mine = games.filter(g => id in g.d); if (!mine.length) return null;
    const wins = mine.filter(g => g.d[id] > 0), losses = mine.filter(g => g.d[id] < 0);
    const zimo = wins.filter(g => neg(g).length >= 2).length;
    const dealt = losses.filter(g => neg(g).length === 1);                   /* paid alone: their discard was the winning tile */
    const bigWin = wins.slice().sort((a, b) => b.d[id] - a.d[id])[0], bigLoss = losses.slice().sort((a, b) => a.d[id] - b.d[id])[0];
    const took = {}, gave = {}, buddy = {}, fed = {};
    losses.forEach(g => { const w = top(g); if (w) took[w] = (took[w] || 0) - g.d[id]; });
    wins.forEach(g => neg(g).forEach(l => gave[l] = (gave[l] || 0) - g.d[l]));
    dealt.forEach(g => { const w = top(g); if (w) fed[w] = (fed[w] || 0) + 1; });
    mine.forEach(g => Object.keys(g.d).forEach(o => { if (o !== id) buddy[o] = (buddy[o] || 0) + 1; }));
    const best = o => { const E = Object.entries(o); if (!E.length) return null; const v = Math.max(...E.map(e => e[1])); const ids = E.filter(e => e[1] === v).map(e => e[0]); return { id:ids[0], ids, v }; };   /* (everyone tied for first) */
    const i0 = games.indexOf(mine[0]), line = [begin[id], ...games.map(g => g.after[id])];
    const before = i0 ? games[i0 - 1].after[id] : begin[id];                  /* (where they stood before their first game) */
    let peak = { v:before, t:mine[0].t }, low = { v:before, t:mine[0].t }; games.slice(i0).forEach(g => { const v = g.after[id]; if (!peak || v > peak.v) peak = { v, t:g.t }; if (!low || v < low.v) low = { v, t:g.t }; });
    let run = 0, bad = 0, bestRun = 0, worstRun = 0;
    mine.forEach(g => { if (g.d[id] > 0){ run++; bad = 0; } else { bad++; run = 0; } bestRun = Math.max(bestRun, run); worstRun = Math.max(worstRun, bad); });
    const months = {}; mine.forEach(g => { const m = month(g.t); months[m] = (months[m] || 0) + g.d[id]; });
    const bm = Object.entries(months).sort((a, b) => b[1] - a[1])[0];
    const won = wins.reduce((s, g) => s + g.d[id], 0), lost = -losses.reduce((s, g) => s + g.d[id], 0);
    const byDay = {}; mine.forEach(g => { const k = ymd(g.t); byDay[k] = byDay[k] || { v:0, t:g.t }; byDay[k].v += g.d[id]; });
    const day = Object.values(byDay).sort((a, b) => b.v - a.v)[0];
    const vol = mine.reduce((s, g) => s + Math.abs(g.d[id]), 0) / mine.length;
    return { id, name:name.get(id), games:mine.length, first:mine[0].t, wins:wins.length, losses:losses.length, zimo, off:wins.length - zimo,
      dealt:dealt.length, bigWin:bigWin ? { v:bigWin.d[id], t:bigWin.t, from:neg(bigWin) } : null, bigLoss:bigLoss ? { v:bigLoss.d[id], t:bigLoss.t, by:top(bigLoss) } : null,
      nemesis:best(took), customer:best(gave), buddy:best(buddy), fedMost:best(fed), line, peak, low, bestRun, worstRun,
      won, lost, day, days:Object.keys(byDay).length,
      month:bm && bm[1] > 0 ? { m:bm[0], v:bm[1] } : null, vol, rate:wins.length / mine.length,
      avgWin:wins.length ? wins.reduce((s, g) => s + g.d[id], 0) / wins.length : 0,
      end:end[id], net:end[id] - begin[id], rank:rankOf(id), of:played.size };
  }
  /* what's usual here, for the Mahjong type: averages over everyone with a few games */
  const all = [...played].map(me).filter(x => x && x.games >= 3), avg = k => all.length ? all.reduce((s, x) => s + x[k], 0) / all.length : 0;
  const club = { rate:avg('rate'), avgWin:avg('avgWin'), vol:avg('vol'), dealt:all.length ? all.reduce((s, x) => s + x.dealt / x.games, 0) / all.length : 0 };
  /* club awards: the best at each thing; a tie gives the award to everyone on it */
  const everyone = [...played].map(me).filter(Boolean), minG = Math.max(5, Math.round(games.length * .05));
  const award = (title, f, opt) => { opt = opt || {}; const L = everyone.filter(x => (opt.min ? x.games >= opt.min : true)).map(x => [x, f(x)]).filter(e => e[1] != null && (opt.low ? e[1] < 0 : e[1] > 0));
    if (!L.length) return null; const v = opt.low ? Math.min(...L.map(e => e[1])) : Math.max(...L.map(e => e[1]));
    return { title, ids:L.filter(e => e[1] === v).map(e => e[0].id), v, fmt:opt.fmt || (x => n(x)), note:opt.note || '' }; };
  const pairs = {}; games.forEach(g => { const k = Object.keys(g.d).sort(); for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++){ const p = k[i] + '|' + k[j]; pairs[p] = (pairs[p] || 0) + 1; } });
  const pairV = Math.max(0, ...Object.values(pairs)), pairList = Object.keys(pairs).filter(k => pairs[k] === pairV).map(k => k.split('|'));
  const awards = [
    award('Biggest climb', x => x.net, { fmt:sg, note:'points up on the year' }),
    award('Biggest drop', x => x.net, { low:true, fmt:sg, note:'points down on the year' }),
    award('Greatest comeback', x => x.low && x.low.v < START ? x.end - x.low.v : null, { fmt:v => '+' + n(v), note:'from their lowest point' }),
    award('Highest score all year', x => x.peak && x.peak.v, { note:'points at their peak' }),
    award('Most games played', x => x.games, { note:'games' }),
    award('Best win rate', x => Math.round(x.rate * 100), { min:minG, fmt:v => v + '%', note:'of games won (' + minG + '+ games)' }),
    award('Most wins', x => x.wins, { note:'wins' }),
    award('Most self-drawn wins', x => x.zimo, { note:'wins off their own draw' }),
    award('Longest winning run', x => x.bestRun, { note:'wins in a row' }),
    award('Best single day', x => x.day && x.day.v, { fmt:v => '+' + n(v), note:'points in one day' }),
    award('Most points won', x => x.won, { note:'points won in total' }),
    award('Most dealt in', x => x.dealt, { note:'discards that won someone else the game' }),
    award('Most days at the table', x => x.days, { note:'different days played' })
  ].filter(Boolean);
  return { bigs, awards, pair:pairV ? { list:pairList, v:pairV } : null, begin, games, N:games.length, players:played.size, ids:[...played], name, end, big, busy, regular, count, leads, moved, me, club, standing };
}

/* the kind of player you were, from how you played next to everyone else */
function type(m, club){
  const T = [];
  if (m.wins >= 3 && m.zimo / m.wins >= .6) T.push(['The self-draw sniper', 'You didn’t wait for anyone’s discard. ' + Math.round(m.zimo / m.wins * 100) + '% of your wins came off your own draw.']);
  if (m.wins >= 2 && m.avgWin >= club.avgWin * 1.5) T.push(['The big hand hunter', 'Small hands weren’t worth your time. Your wins were ' + (m.avgWin / club.avgWin).toFixed(1) + '× the club’s average.']);
  if (m.low && m.low.v < START && m.end >= START && m.end - m.low.v >= 200) T.push(['The comeback kid', 'You fell to ' + n(m.low.v) + ', then climbed all the way back to ' + n(m.end) + '.']);
  if (m.games >= 4 && m.vol >= club.vol * 1.5) T.push(['The rollercoaster', 'Big wins, big losses, never boring. Your games moved ' + n(m.vol) + ' points on average.']);
  if (m.games >= 4 && m.dealt / m.games >= club.dealt * 1.4 && m.dealt >= 3) T.push(['The generous dealer', 'Your discards made the table happy. You dealt in ' + pl(m.dealt, 'time') + '.']);
  if (m.games >= 4 && m.rate >= club.rate && m.vol <= club.vol) T.push(['The steady hand', 'Calm and careful. You won ' + Math.round(m.rate * 100) + '% of your games without big risks.']);
  if (m.games >= 3 && m.rate >= club.rate * 1.4) T.push(['The shark', 'You won ' + Math.round(m.rate * 100) + '% of your games.']);
  return T[0] || ['The regular', 'You came back game after game, win or lose.'];
}

/* ── the slides ──────────────────────────────────────────────────────────────────────────────────────────────────── */
/* flat, calm colours (beta DESIGN.md: no gradients, no decoration); your own slides are your player colour, darkened for white text */
const BG = { jade:'#1d6b50', crimson:'#9a2f3e', gold:'#8f6a1d', ink:'#202840', me:c => `color-mix(in srgb,${c} 58%,#151515)` };
const deco = () => '';
const medal = k => k <= 3 ? `<span class="mjwmedal m${k}" aria-label="${ord(k)} place">${ord(k)}</span>` : '';
const num = (v, pre) => `<span class="mjwnum" data-to="${Math.abs(Math.round(v))}" data-pre="${pre || ''}">${pre || ''}${n(Math.abs(v))}</span>`;
const ring = p => `<svg class="mjwring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" class="t"/><circle cx="60" cy="60" r="50" class="f" pathLength="100" style="--p:${Math.max(1, Math.min(100, p))}"/></svg>`;
function spark(line, peak, low){
  const W = 300, H = 120, lo = Math.min(...line), hi = Math.max(...line), k = line.length - 1 || 1;
  const x = i => 6 + (W - 12) * i / k, y = v => hi === lo ? H / 2 : 10 + (H - 20) * (hi - v) / (hi - lo);
  const d = line.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const pi = line.lastIndexOf(peak), li = line.lastIndexOf(low);
  return `<svg class="mjwspark" viewBox="0 0 ${W} ${H}" aria-hidden="true">` + (lo < START && hi > START ? `<line x1="0" x2="${W}" y1="${y(START)}" y2="${y(START)}" class="s"/>` : '') +
    `<path d="${d}" pathLength="100"/>` + (pi >= 0 ? `<circle cx="${x(pi)}" cy="${y(peak)}" r="5" class="pk"/>` : '') + (li >= 0 && li !== pi ? `<circle cx="${x(li)}" cy="${y(low)}" r="5" class="lw"/>` : '') + '</svg>';
}

function slides(Y, meId, color){
  const out = [], nm = id => esc(Y.name.get(String(id)) || 'Someone'), S = (bg, h, o) => out.push(Object.assign({ bg, h:deco(out.length) + '<div class="mjwin">' + h + '</div>' }, o || {}));
  /* the club */
  S(BG.jade, `<p class="mjwk">MSCU Mahjong club</p><h2 class="mjwh xl">Wrapped<br>${YEAR}</h2><p class="mjwp">${meId && Y.me(meId) ? 'Hi ' + esc(first(Y.me(meId).name)) + '. ' : ''}Your year at the table.</p>`, { intro:true });
  S(BG.ink, `<p class="mjwk">This year the club played</p><div class="mjwbig">${num(Y.N)}</div><p class="mjwh">games</p><p class="mjwp">${pl(Y.players, 'player')} sat down at the table, and ${num(Y.moved)} points changed hands.</p>`);
  const who = p => p.ids.length > 1 ? 'rgba(255,255,255,.2)' : color(p.id), nms = p => and(p.ids.map(nm));
  const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  if (Y.big) S(BG.crimson, `<p class="mjwk">The biggest hand of the year</p><div class="mjwbig">${num(Y.big.v, '+')}</div>` + (Y.bigs.length === 1
    ? `<p class="mjwh">${nm(Y.big.id)}</p><p class="mjwp">${esc(nice(Y.big.t))}${Y.big.from.length ? '. Paid by ' + and(Y.big.from.map(nm)) : ''}.</p>`
    : `<p class="mjwh">${Y.bigs.length === 2 ? 'Twice' : Y.bigs.length + ' times'}</p><div class="mjwpair">` + Y.bigs.slice(0, 4).map(b => `<div style="background:color-mix(in srgb,${color(b.id)} 45%,rgba(255,255,255,.1))"><b>${nm(b.id)}</b><em>${esc(short(b.t))}</em></div>`).join('') + '</div>'));
  if (Y.busy && Y.busy.n > 1) S(BG.gold, `<p class="mjwk">The busiest day</p><p class="mjwh l">${esc(nice(Y.busy.t))}</p><div class="mjwbig">${num(Y.busy.n)}</div><p class="mjwp">games in one day.</p>`);
  if (Y.leads.length > 1) S(BG.ink, `<p class="mjwk">The lead changed hands ${pl(Y.leads.length - 1, 'time')}</p><ol class="mjwlead">` +
    Y.leads.slice(-5).map((l, i) => `<li style="--c:${color(l.id)};--j:${i}"><b>${nm(l.id)}</b><span>from ${esc(short(l.t))} · ${pl(l.n, 'game')}</span></li>`).join('') + '</ol>' +
    `<p class="mjwp">${nm(Y.standing[0])} ends the year on top with ${n(Y.end[Y.standing[0]])}.</p>`);
  /* the year in motion: everyone's bar from the first game to the last, places changing as it goes (the player runs it) */
  if (Y.N > 2) S(BG.ink, `<p class="mjwk">The year in motion</p><p class="mjwh mjwracet">Start of ${YEAR}</p><div class="mjwrace"></div>`, { race:true });
  /* the podium: the top three, with their medals */
  if (Y.standing.length >= 2) S(BG.gold, `<p class="mjwk">The podium</p><h2 class="mjwh">Top of the club, ${YEAR}</h2><div class="mjwpod">` +
    [1, 0, 2].map(i => { const id = Y.standing[i]; return id ? `<div class="p${i + 1}" style="--c:${color(id)}">${medal(i + 1)}<b>${nm(id)}</b><em>${n(Y.end[id])}</em><i></i></div>` : ''; }).join('') + '</div>');
  /* the club awards, three to a slide */
  const AW = Y.awards; for (let i = 0; i < AW.length; i += 3) S(i / 3 % 2 ? BG.jade : BG.ink, `<p class="mjwk">Club awards${AW.length > 3 ? ' · ' + (i / 3 + 1) + ' of ' + Math.ceil(AW.length / 3) : ''}</p><div class="mjwaw">` +
    AW.slice(i, i + 3).map(a => `<div style="--c:${a.ids.length === 1 ? color(a.ids[0]) : 'rgba(255,255,255,.2)'}"><span>${esc(a.title)}</span><b>${and(a.ids.map(nm))}</b><em><strong>${esc(a.fmt(a.v))}</strong> ${esc(a.note)}</em></div>`).join('') + '</div>');
  if (Y.pair && Y.pair.v > 2) S(BG.gold, `<p class="mjwk">The table’s favourite pair${Y.pair.list.length > 1 ? 's' : ''}</p>${Y.pair.list.slice(0, 4).map(p => `<h2 class="mjwh${Y.pair.list.length > 1 ? '' : ' l'}">${nm(p[0])} and ${nm(p[1])}</h2>`).join('')}<div class="mjwbig s">${num(Y.pair.v)}</div><p class="mjwp">games at the same table.</p>`);
  /* you */
  const m = meId && Y.me(meId);
  if (!meId){
    S(BG.ink, `<p class="mjwk">Now, your year</p><h2 class="mjwh">Which player are you?</h2><div class="mjwpick">` +
      Y.ids.slice().sort((a, b) => String(Y.name.get(a)).localeCompare(Y.name.get(b))).map(id => `<button type="button" data-me="${esc(id)}" style="--c:${color(id)}">${nm(id)}</button>`).join('') +
      `<button type="button" data-me="none" class="none">I didn’t play</button></div>`, { ask:true });
    return out;
  }
  if (!m){ S(BG.ink, `<p class="mjwk">And you?</p><h2 class="mjwh">No games for you this year.</h2><p class="mjwp">Come and play next year.</p><button type="button" class="mjwlink" data-change>Not right? Pick your name</button>`); return out; }
  const c = color(m.id), B = BG.me(c), you = esc(first(m.name)), T = type(m, Y.club);
  S(B, `<p class="mjwk">${you}, your year starts here</p><p class="mjwp">You sat down for</p><div class="mjwbig">${num(m.games)}</div><p class="mjwh">games</p><p class="mjwp">That’s ${Math.round(m.games / Y.N * 100)}% of every game the club played. Your first: ${esc(nice(m.first))}.</p>`);
  S(B, `<p class="mjwk">Wins</p><div class="mjwringbox">${ring(m.rate * 100)}<div class="mjwringn">${num(m.wins)}</div></div><p class="mjwh">${Math.round(m.rate * 100)}% of your games</p><p class="mjwp">The club’s average was ${Math.round(Y.club.rate * 100)}%.${m.rate > Y.club.rate ? '' : ''}</p>`);
  if (m.wins) S(B, `<p class="mjwk">How you won</p><div class="mjwsplit"><div style="--w:${Math.max(4, m.zimo / m.wins * 100)}%"><b>${num(m.zimo)}</b><span>self-drawn</span></div><div style="--w:${Math.max(4, m.off / m.wins * 100)}%"><b>${num(m.off)}</b><span>off a discard</span></div></div>` +
    `<p class="mjwp">${m.zimo >= m.off ? 'Most of your wins were your own draw.' : 'Most of your wins came off a discard.'}</p>`);
  if (m.bigWin) S(B, `<p class="mjwk">Your biggest hand</p><div class="mjwbig">${num(m.bigWin.v, '+')}</div><p class="mjwh l">${esc(nice(m.bigWin.t))}</p><p class="mjwp">${m.bigWin.from.length ? 'Paid by ' + m.bigWin.from.map(nm).join(', ') + '.' : ''}${Y.bigs.some(b => b.id === m.id) ? (Y.bigs.length > 1 ? ' Joint biggest of the year.' : ' The biggest of the year.') : ''}</p>`);
  if (m.dealt) S(B, `<p class="mjwk">Dealing in</p><p class="mjwp">Your discard was the winning tile</p><div class="mjwbig">${num(m.dealt)}</div><p class="mjwh">${m.dealt === 1 ? 'time' : 'times'}</p><p class="mjwp">${m.fedMost && m.fedMost.v > 1 ? nms(m.fedMost) + (m.fedMost.ids.length > 1 ? ' were' : ' was') + ' waiting on you ' + pl(m.fedMost.v, 'time') + (m.fedMost.ids.length > 1 ? ' each.' : '.') : ''}</p>`);
  if (m.nemesis || m.customer) S(B, `<p class="mjwk">Across the table</p><div class="mjwduo">` +
    (m.nemesis ? `<div style="--c:${who(m.nemesis)}"><span>Your ${m.nemesis.ids.length > 1 ? 'nemeses' : 'nemesis'}</span><b>${nms(m.nemesis)}</b><em>took ${n(m.nemesis.v)} from you${m.nemesis.ids.length > 1 ? ' each' : ''}</em></div>` : '') +
    (m.customer ? `<div style="--c:${who(m.customer)}"><span>Your best customer${m.customer.ids.length > 1 ? 's' : ''}</span><b>${nms(m.customer)}</b><em>paid you ${n(m.customer.v)}${m.customer.ids.length > 1 ? ' each' : ''}</em></div>` : '') + '</div>' +
    (m.buddy ? `<p class="mjwp">You shared the most tables with ${nms(m.buddy)}: ${pl(m.buddy.v, 'game')}${m.buddy.ids.length > 1 ? ' each' : ''}.</p>` : ''));
  if (m.peak && m.low) S(B, `<p class="mjwk">Your year in one line</p>${spark(m.line, m.peak.v, m.low.v)}<div class="mjwpair"><div><span>Highest</span><b>${n(m.peak.v)}</b><em>${esc(short(m.peak.t))}</em></div><div><span>Lowest</span><b>${n(m.low.v)}</b><em>${esc(short(m.low.t))}</em></div></div>`);
  if (m.bestRun >= 2 || m.worstRun >= 3) S(B, `<p class="mjwk">Runs</p><div class="mjwpair big">` + (m.bestRun >= 2 ? `<div><span>Wins in a row</span><b>${num(m.bestRun)}</b></div>` : '') + (m.worstRun >= 3 ? `<div><span>Tough games in a row</span><b>${num(m.worstRun)}</b></div>` : '') + '</div>' +
    `<p class="mjwp">${m.bestRun >= 3 ? '' : ''}</p>`);
  if (m.month) S(B, `<p class="mjwk">Your month</p><h2 class="mjwh xl">${esc(m.month.m)}</h2><div class="mjwbig s">${num(m.month.v, '+')}</div><p class="mjwp">points. Your best month.</p>`);
  const myAw = Y.awards.filter(a => a.ids.includes(m.id));
  if (myAw.length) S(B, `<p class="mjwk">Your club awards</p><h2 class="mjwh">You won ${myAw.length === 1 ? 'an award' : myAw.length + ' awards'}</h2><div class="mjwaw">` +
    myAw.slice(0, 4).map(a => `<div style="--c:rgba(255,255,255,.16)"><span>${esc(a.title)}${a.ids.length > 1 ? ' (joint)' : ''}</span><em><strong>${esc(a.fmt(a.v))}</strong> ${esc(a.note)}</em></div>`).join('') + '</div>');
  S(B, `<p class="mjwk">Your Mahjong type</p><h2 class="mjwh l">${esc(T[0])}</h2><p class="mjwp">${esc(T[1])}</p>`);
  S(B, `<p class="mjwk">Where you finished</p>${m.rank <= 3 ? `<div class="mjwmedalbig">${medal(m.rank)}</div>` : ''}<div class="mjwbig">${ord(m.rank)}</div><p class="mjwh">of ${m.of}</p><p class="mjwp">${n(m.end)} points, ${m.net >= 0 ? 'up' : 'down'} ${n(Math.abs(m.net))} on the year.${m.rank === 1 ? ' Club champion.' : m.rank <= 3 ? ' On the podium.' : ''}</p>`);
  out.push({ bg:B, card:true, h:'<div class="mjwin">' +
    `<div class="mjwcardx" style="--c:${c}"><div class="mjwcxh">${medal(m.rank)}<span>MSCU Mahjong club · Wrapped ${YEAR}</span><b>${esc(m.name)}</b><em>${esc(T[0])}</em></div>` +
    `<dl><div><dt>Finished</dt><dd>${ord(m.rank)} of ${m.of}</dd></div><div><dt>Games</dt><dd>${n(m.games)}</dd></div><div><dt>Wins</dt><dd>${n(m.wins)} (${Math.round(m.rate * 100)}%)</dd></div>` +
    `<div><dt>Self-drawn</dt><dd>${n(m.zimo)}</dd></div><div><dt>Biggest hand</dt><dd>${m.bigWin ? sg(m.bigWin.v) : '—'}</dd></div><div><dt>Year</dt><dd>${sg(m.net)}</dd></div>` +
    (m.nemesis ? `<div class="w"><dt>Nemesis</dt><dd>${nms(m.nemesis)}</dd></div>` : '') + '</dl></div>' +
    `<p class="mjwp sm">Take a screenshot to share it.</p><div class="mjwend"><button type="button" class="mjwbtn" data-again>Watch again</button><button type="button" class="mjwlink" data-change>Not ${esc(first(m.name))}?</button></div></div>` });
  return out;
}

/* ── the player ──────────────────────────────────────────────────────────────────────────────────────────────────── */
const CSS = `
.mjw{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;background:rgba(0,0,0,.55);
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Arial,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.mjwcard{position:relative;width:min(420px,100vw);height:min(780px,100dvh);border-radius:18px;overflow:hidden;transform-origin:0 0;user-select:none;-webkit-user-select:none;touch-action:manipulation}
@media (max-width:500px){ .mjwcard{border-radius:0} }
.mjwbg{position:absolute;inset:0;transition:background-color .35s ease-out}
.mjwbars{position:absolute;top:12px;left:16px;right:56px;z-index:5;display:flex;gap:4px}
.mjwbars i{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.3);overflow:hidden}
.mjwbars i b{display:block;height:100%;width:0;background:#fff}
.mjwbars i.done b{width:100%}
.mjwbars i.on b{animation:mjwbar var(--ms) linear forwards}
.mjw.paused .mjwbars i.on b{animation-play-state:paused}
@keyframes mjwbar{to{width:100%}}
.mjwx{position:absolute;top:4px;right:8px;z-index:6;width:40px;height:40px;border:0;border-radius:50%;background:none;color:#fff;font-size:24px;line-height:1;cursor:pointer}
.mjwx:hover{background:rgba(255,255,255,.15)}
.mjwstage{position:absolute;inset:0;z-index:2}
.mjwin{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:16px;padding:64px 32px 48px}
.mjwin>*{margin:0;opacity:0;transform:translateY(10px)}
.mjwstage.go .mjwin>*{animation:mjwrise .35s ease-out forwards;animation-delay:calc(var(--i) * 80ms)}
@keyframes mjwrise{to{opacity:1;transform:none}}
.mjwstage.out{animation:mjwout .2s ease-out forwards}
@keyframes mjwout{to{opacity:0}}
.mjwk{font-size:15px;font-weight:600;opacity:.75}
.mjwh{font-size:28px;font-weight:700;line-height:1.15;letter-spacing:-.01em}
.mjwh.l{font-size:32px}
.mjwh.xl{font-size:56px;line-height:1;letter-spacing:-.03em}
.mjwp{font-size:17px;line-height:1.4;opacity:.9}
.mjwp:empty{display:none}
.mjwp.sm{font-size:14px;opacity:.7}
.mjwbig{font-size:96px;font-weight:700;line-height:.95;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.mjwbig.s{font-size:64px}
.mjwringbox{position:relative;width:168px;height:168px}
.mjwring{width:100%;height:100%;transform:rotate(-90deg)}
.mjwring circle{fill:none;stroke-width:10;stroke-linecap:round}
.mjwring .t{stroke:rgba(255,255,255,.2)}
.mjwring .f{stroke:#fff;stroke-dasharray:var(--p) 100}
.mjwstage.go .mjwring .f{animation:mjwring 1s ease-out .2s both}
@keyframes mjwring{from{stroke-dasharray:0 100}}
.mjwringn{position:absolute;inset:0;display:grid;place-items:center;font-size:56px;font-weight:700;letter-spacing:-.03em}
.mjwsplit{display:flex;flex-direction:column;gap:16px}
.mjwsplit div{position:relative;display:flex;align-items:baseline;gap:10px;padding:14px 16px;border-radius:18px;overflow:hidden;background:rgba(255,255,255,.12)}
.mjwsplit div::before{content:"";position:absolute;inset:0 auto 0 0;width:var(--w);background:rgba(255,255,255,.18)}
.mjwstage.go .mjwsplit div::before{animation:mjwgrow .8s ease-out .3s both}
@keyframes mjwgrow{from{width:0}}
.mjwsplit b{position:relative;font-size:36px;font-weight:700}
.mjwsplit span{position:relative;font-size:16px;font-weight:600}
.mjwduo{display:grid;gap:16px}
.mjwduo div{padding:16px 18px;border-radius:18px;background:color-mix(in srgb,var(--c) 45%,rgba(255,255,255,.1))}
.mjwduo span{display:block;font-size:13px;font-weight:600;opacity:.8}
.mjwduo b{display:block;font-size:26px;font-weight:700}
.mjwduo em{font-style:normal;font-size:15px;opacity:.85}
.mjwspark{width:100%;height:auto;overflow:visible}
.mjwspark path{fill:none;stroke:#fff;stroke-width:3;stroke-linejoin:round;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:0}
.mjwstage.go .mjwspark path{animation:mjwdraw 1.4s ease-out .2s both}
@keyframes mjwdraw{from{stroke-dashoffset:100}}
.mjwspark .s{stroke:rgba(255,255,255,.3);stroke-dasharray:4 5}
.mjwspark .pk,.mjwspark .lw{fill:#fff}
.mjwpair{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.mjwpair div{padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.12)}
.mjwpair span{display:block;font-size:13px;font-weight:600;opacity:.8}
.mjwpair b{display:block;font-size:26px;font-weight:700;font-variant-numeric:tabular-nums}
.mjwpair.big b{font-size:52px}
.mjwpair em{font-style:normal;font-size:14px;opacity:.8}
.mjwlead{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.mjwlead li{display:flex;flex-direction:column;padding:10px 16px;border-radius:18px;background:color-mix(in srgb,var(--c) 45%,rgba(255,255,255,.1))}
.mjwlead b{font-size:18px;font-weight:700}
.mjwlead span{font-size:13px;opacity:.8}
.mjwaw{display:grid;gap:16px}
.mjwaw div{padding:14px 16px;border-radius:18px;background:color-mix(in srgb,var(--c) 45%,rgba(255,255,255,.1))}
.mjwaw span{display:block;font-size:13px;font-weight:600;opacity:.8}
.mjwaw b{display:block;font-size:22px;font-weight:700;line-height:1.2}
.mjwaw em{display:block;font-style:normal;font-size:14px;opacity:.9;margin-top:2px}
.mjwaw strong{font-weight:700}
.mjwpick{display:flex;flex-wrap:wrap;gap:8px;max-height:52vh;overflow:auto}
.mjwpick button{border:0;border-radius:999px;padding:10px 16px;font:inherit;font-size:16px;font-weight:600;color:#fff;cursor:pointer;background:color-mix(in srgb,var(--c) 50%,rgba(255,255,255,.1))}
.mjwpick button.none{background:rgba(255,255,255,.15)}
.mjwpick button:hover{background:color-mix(in srgb,var(--c) 70%,rgba(255,255,255,.1))}
.mjwcardx{border-radius:18px;padding:20px;background:#fff;color:#1c1c1e}
.mjwcxh{position:relative;padding-bottom:16px;margin-bottom:16px;border-bottom:1px solid #e5e5ea}
.mjwcxh span{display:block;font-size:12px;font-weight:600;color:#6e6e73}
.mjwcxh b{display:block;font-size:28px;font-weight:700;line-height:1.15;margin-top:4px;padding-right:56px}
.mjwcxh em{font-style:normal;font-size:15px;font-weight:600;color:color-mix(in srgb,var(--c) 75%,#1c1c1e)}
.mjwcxh .mjwmedal{position:absolute;top:0;right:0;display:grid;font-size:14px;color:#1c1c1e;margin:0}
.mjwcardx dl{margin:0;display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px 12px}
.mjwcardx dl div.w{grid-column:1/-1}
.mjwcardx dt{font-size:12px;font-weight:600;color:#6e6e73}
.mjwcardx dd{margin:2px 0 0;font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}
.mjwend{display:flex;gap:16px;align-items:center}
.mjwbtn{border:0;border-radius:999px;padding:12px 20px;font:inherit;font-size:16px;font-weight:600;background:#fff;color:#1c1c1e;cursor:pointer}
.mjwlink{border:0;background:none;color:#fff;font:inherit;font-size:15px;font-weight:600;opacity:.85;cursor:pointer;padding:6px 0}
.mjwlink:hover{opacity:1;text-decoration:underline}
.mjwmedal{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:50%;font-size:14px;font-weight:700;color:#1c1c1e}
.mjwmedal.m1{background:#E8C04A} .mjwmedal.m2{background:#C9CED6} .mjwmedal.m3{background:#C98A55}
.mjwmedalbig .mjwmedal{width:72px;height:72px;font-size:22px}
.mjwstage.go .mjwmedalbig .mjwmedal,.mjwstage.go .mjwpod .mjwmedal{animation:mjwpop .35s ease-out .3s both}
@keyframes mjwpop{from{opacity:0;transform:scale(.6)}}
.mjwpod{display:grid;grid-template-columns:1fr 1fr 1fr;align-items:end;gap:8px}
.mjwpod>div{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;min-width:0}
.mjwpod b{font-size:16px;font-weight:700;line-height:1.2;overflow-wrap:anywhere}
.mjwpod em{font-style:normal;font-size:13px;opacity:.85;font-variant-numeric:tabular-nums}
.mjwpod i{display:block;width:100%;border-radius:18px 18px 6px 6px;background:color-mix(in srgb,var(--c) 70%,rgba(255,255,255,.15))}
.mjwpod .p1 i{height:150px} .mjwpod .p2 i{height:104px} .mjwpod .p3 i{height:72px}
.mjwstage.go .mjwpod i{animation:mjwup .6s ease-out .15s both;transform-origin:bottom}
@keyframes mjwup{from{transform:scaleY(0)}}
.mjwrace{position:relative;height:calc(var(--rows,8) * 38px)}
.mjwrr{position:absolute;left:0;right:0;top:0;height:32px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:10px;overflow:hidden;background:rgba(255,255,255,.06);
  transition:transform var(--st,.35s) ease-out,opacity var(--st,.35s) ease-out}
.mjwrr i{position:absolute;left:0;top:0;bottom:0;border-radius:10px;background:var(--c);transition:width var(--st,.35s) ease-out}
.mjwrr b,.mjwrr span{position:relative;font-size:14px;white-space:nowrap}
.mjwrr b{flex:1;font-weight:600;min-width:0}
.mjwrr span{font-weight:700;font-variant-numeric:tabular-nums}
.mjwracet{font-variant-numeric:tabular-nums}
.mjwnav{position:absolute;top:56px;bottom:0;z-index:3;border:0;background:none;cursor:pointer;padding:0}
.mjwnav.p{left:0;width:30%} .mjwnav.n{right:0;width:70%}
.mjwnav:focus-visible{outline:none}
.mjwstage button,.mjwstage .mjwpick{position:relative;z-index:4}
.mjw.still .mjwin>*,.mjw.still .mjwstage.go .mjwin>*{animation:none!important;opacity:1;transform:none}
`;

function open({ state, color, from, me, setMe, email }){
  const Y = year(state || {});
  if (!document.getElementById('mjwcss')){ const s = document.createElement('style'); s.id = 'mjwcss'; s.textContent = CSS; document.head.append(s); }
  /* who you are: the name kept from last time, else your school name matched to a player's */
  let mine = me ? String(me() || '') : '';
  if (!mine && Y){ const local = String(email || '').split('@')[0].replace(/\d+$/, ''), parts = local.split(/[._-]+/).filter(Boolean);
    const full = parts.join(' ').toLowerCase(), f = (parts[0] || '').toLowerCase();
    const hits = Y.ids.filter(id => String(Y.name.get(id)).trim().toLowerCase() === full);
    const byFirst = Y.ids.filter(id => first(Y.name.get(id)).toLowerCase() === f);
    mine = hits.length === 1 ? hits[0] : byFirst.length === 1 && f ? byFirst[0] : ''; }
  const meId = () => mine === 'none' ? 'none' : mine && Y && Y.name.has(mine) ? mine : '';
  const col = id => { try { return color(+id) || '#8e8e93'; } catch { return '#8e8e93'; } };
  let S = Y ? slides(Y, meId() === 'none' ? null : meId() || null, col) : [{ bg:BG.ink, h:'<div class="mjwin"><p class="mjwk">MSCU Mahjong club</p><h2 class="mjwh">No games in ' + YEAR + ' yet.</h2></div>' }];
  if (meId() === 'none' && Y) S = S.slice(0, S.length - 1).concat([{ bg:BG.ink, h:'<div class="mjwin"><p class="mjwk">That’s the club’s year</p><h2 class="mjwh">See you at the table in ' + (+YEAR + 1) + '.</h2><div class="mjwend"><button type="button" class="mjwbtn" data-again>Watch again</button><button type="button" class="mjwlink" data-change>I did play</button></div></div>' }]);

  const root = document.createElement('div'); root.className = 'mjw' + (reduced() ? ' still' : ''); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'MSCU Mahjong club Wrapped ' + YEAR);
  root.innerHTML = '<div class="mjwcard"><div class="mjwbg"></div><div class="mjwbars"></div><button class="mjwx" type="button" aria-label="Close">×</button>' +
    '<div class="mjwstage" aria-live="polite"></div><button class="mjwnav p" type="button" aria-label="Back"></button><button class="mjwnav n" type="button" aria-label="Next"></button></div>';
  document.body.append(root);
  const card = root.querySelector('.mjwcard'), stage = root.querySelector('.mjwstage'), bars = root.querySelector('.mjwbars'), bg = root.querySelector('.mjwbg');
  const was = document.activeElement, still = reduced();
  let at = 0, timer = 0, left = SLIDE_MS, startedAt = 0, paused = false, shut = false;

  function counts(){
    if (still) return;
    stage.querySelectorAll('.mjwnum').forEach(el => { const to = +el.dataset.to, pre = el.dataset.pre || ''; if (!(to > 0)) return;
      const t0 = performance.now(), go = now => { const k = Math.min(1, (now - t0) / 1100); el.textContent = pre + n(to * (1 - (1 - k) ** 3)); if (k < 1 && !shut) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  }
  function schedule(){
    clearTimeout(timer); const sl = S[at];
    if (still || sl.ask || sl.card || at === S.length - 1) return;
    startedAt = performance.now(); timer = setTimeout(() => go(at + 1), left);
  }
  function render(){
    const sl = S[at];
    bg.style.backgroundColor = sl.bg;
    const ms = sl.race ? raceMs() : SLIDE_MS;
    bars.innerHTML = S.map((s, i) => `<i class="${i < at ? 'done' : i === at && !s.ask && !s.card && !still && i < S.length - 1 ? 'on' : i === at ? 'done' : ''}" style="--ms:${ms}ms"><b></b></i>`).join('');
    stage.className = 'mjwstage'; stage.innerHTML = sl.h;
    stage.querySelectorAll('.mjwin>*').forEach((c, i) => c.style.setProperty('--i', i));
    requestAnimationFrame(() => requestAnimationFrame(() => { stage.classList.add('go'); counts(); }));
    clearTimeout(raceT); if (sl.race) race();
    left = ms; paused = false; root.classList.remove('paused'); schedule();
  }
  function go(k){
    if (k < 0) k = 0; if (k >= S.length) return; if (k === at) return render();
    clearTimeout(timer);
    if (still){ at = k; return render(); }
    stage.classList.add('out'); setTimeout(() => { at = k; render(); }, 200);
  }
  /* the race: a step a game (quicker with more games), bars sliding to their new places; only players who have played show */
  let raceT = 0;
  const step = () => Y ? Math.max(70, Math.min(420, 9000 / Y.N)) : 300;
  const raceMs = () => Y ? 1000 + step() * Y.N + 2600 : SLIDE_MS;
  function race(){
    const box = stage.querySelector('.mjwrace'), lab = stage.querySelector('.mjwracet'); if (!box || !Y) return;
    const ROW = 38, SHOW = Math.min(8, Y.ids.length), st = step();
    box.style.setProperty('--rows', SHOW); box.style.setProperty('--st', Math.round(st * .95) + 'ms');
    box.innerHTML = Y.ids.map(id => `<div class="mjwrr" data-id="${esc(id)}" style="--c:${col(id)};opacity:0"><i></i><b>${esc(Y.name.get(id))}</b><span></span></div>`).join('');
    const rows = new Map([...box.children].map(r => [r.dataset.id, r])), seen = new Set(), sc = v => Math.asinh((v - START) / 16);
    const frame = (pts, label) => {
      const order = [...seen].sort((a, b) => pts[b] - pts[a]), vals = order.map(id => sc(pts[id])), hi = Math.max(...vals), lo = Math.min(...vals);
      order.forEach((id, i) => { const r = rows.get(id); r.style.transform = `translateY(${Math.min(i, SHOW) * ROW}px)`; r.style.opacity = i < SHOW ? 1 : 0;
        r.querySelector('i').style.width = (hi === lo ? 60 : 18 + 82 * (sc(pts[id]) - lo) / (hi - lo)).toFixed(1) + '%'; r.querySelector('span').textContent = n(pts[id]); });
      lab.textContent = label;
    };
    if (still){ Y.ids.forEach(id => seen.add(id)); frame(Y.games[Y.N - 1].after, 'After all ' + n(Y.N) + ' games'); return; }
    let k = 0;
    const tick = () => { if (shut || !stage.contains(box)) return;
      if (!paused){ const g = Y.games[k++]; Object.keys(g.d).forEach(id => seen.add(id)); frame(g.after, 'Game ' + n(k) + ' · ' + short(g.t));
        if (k >= Y.N){ lab.textContent = 'After all ' + n(Y.N) + ' games'; return; } }
      raceT = setTimeout(tick, st); };
    raceT = setTimeout(tick, 1000);
  }
  const pause = () => { if (paused || still) return; paused = true; root.classList.add('paused'); clearTimeout(timer); left = Math.max(300, left - (performance.now() - startedAt)); };
  const resume = () => { if (!paused) return; paused = false; root.classList.remove('paused'); schedule(); };

  /* in and out: grows from the button, shrinks back into it */
  const flip = () => { const b = from && from.getBoundingClientRect(), c = card.getBoundingClientRect(); if (!b || !b.width) return { opacity:0, transform:'scale(.9)' };
    return { opacity:0, transform:`translate(${b.left - c.left}px,${b.top - c.top}px) scale(${b.width / c.width},${b.height / c.height})` }; };
  if (!still){ card.animate([flip(), { opacity:1, transform:'none' }], { duration:420, easing:'cubic-bezier(.2,.8,.2,1)' }); root.animate([{ opacity:0 }, { opacity:1 }], { duration:300 }); }
  function close(){
    if (shut) return; shut = true; clearTimeout(timer); removeEventListener('keydown', key, true);
    const done = () => { root.remove(); if (was && was.focus) was.focus(); };
    if (still) return done();
    root.animate([{ opacity:1 }, { opacity:0 }], { duration:280, fill:'forwards' });
    card.animate([{ opacity:1, transform:'none' }, flip()], { duration:300, easing:'cubic-bezier(.4,0,.2,1)', fill:'forwards' }).onfinish = done;
  }
  function rebuild(id, k){ mine = id; if (setMe) setMe(id); const keep = k != null ? k : at; S = Y ? slides(Y, id === 'none' ? null : id || null, col) : S;
    if (id === 'none') S = S.filter(s => !s.ask).concat([{ bg:BG.ink, h:'<div class="mjwin"><p class="mjwk">That’s the club’s year</p><h2 class="mjwh">See you at the table in ' + (+YEAR + 1) + '.</h2><div class="mjwend"><button type="button" class="mjwbtn" data-again>Watch again</button><button type="button" class="mjwlink" data-change>I did play</button></div></div>' }]);
    at = Math.min(keep, S.length - 1); render(); }

  /* tap the right to go on, the left to go back; hold anywhere to pause */
  let downAt = 0, held = false, holdT = 0;
  card.addEventListener('pointerdown', e => { if (e.target.closest('.mjwx,.mjwstage button')) return; downAt = performance.now(); held = false; holdT = setTimeout(() => { held = true; pause(); }, 220); });
  card.addEventListener('pointerup', () => { clearTimeout(holdT); if (held){ held = false; resume(); } });
  card.addEventListener('pointercancel', () => { clearTimeout(holdT); resume(); });
  root.addEventListener('click', e => {
    if (e.target === root) return close();
    if (e.target.closest('.mjwx')) return close();
    const b = e.target.closest('button');
    if (b && b.dataset.me){ return rebuild(b.dataset.me, S.findIndex(s => s.ask) + (b.dataset.me === 'none' ? 0 : 0)); }
    if (b && b.hasAttribute('data-change')){ if (setMe) setMe(''); mine = ''; S = slides(Y, null, col); at = S.findIndex(s => s.ask); return render(); }
    if (b && b.hasAttribute('data-again')){ at = 0; return render(); }
    if (performance.now() - downAt > 220) return;                       /* (that was a hold, not a tap) */
    if (b && b.classList.contains('p')) go(at - 1); else if (b && b.classList.contains('n')) go(at + 1);
  });
  const key = e => { if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowRight'){ e.preventDefault(); go(at + 1); } else if (e.key === 'ArrowLeft'){ e.preventDefault(); go(at - 1); }
    else if (e.key === ' '){ e.preventDefault(); paused ? resume() : pause(); } };
  addEventListener('keydown', key, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  render(); root.querySelector('.mjwnav.n').focus({ preventScroll:true });
  return { close };
}
return { open, year, YEAR };
})();
