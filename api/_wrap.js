/*
 * MSC Unofficial 2026 (the owner, 15 December 2026): counts for 2026, awards, and where you stand among the students.
 *
 *   GET /api/leaderboard?wrap=1  →  { year, people, years[], themes[], forum, daily, dailyAll, arcade[], jim, polls,
 *                                      awards, notable[], me }
 *
 * Out from Thursday 17 December 2026, 07:00 Sydney (WRAP_RELEASE); before that only moderators get it.
 *
 * The totals carry no address and no one person's number, except the awards, which name the person who leads a
 * category (the same names the games' boards and the polls already show): the most dedicated Daily Guess Who player,
 * the longest streak, the most forum posts, who voted in the most polls, each arcade board's champion and the biggest
 * lead. `me` is the caller's own figures (and which awards they hold), their place among the students only as a share,
 * and who got the most votes in the polls of their own year (a student poll's results are per year, so only that
 * year's names). Everything is a read; nothing is written, and a table that isn't there (or fails) just leaves its part
 * out. The numbers don't move fast, so the read is kept for six hours, and several people asking while it's being worked
 * out share the one piece of work. Years 7 to 9 get nothing from the arcade, as everywhere else, and not the poll
 * suggestions. Years are as they were in 2026: after New Year the directory moves everyone up and drops Year 12 (the old
 * Year 12s have finished), so the years are shifted back, and a year with nobody left in the directory isn't shown.
 *
 * "Notable poll suggestions" are the owner's own list, kept in site_setting under wrap26_notable as JSON
 * ([{ "q": "the question as suggested", "by": "who suggested it" }], and wrap26_guess for the guessing ones), so no student's name is in the code or the repo.
 * Mahjong club's recap isn't here: it is worked out on the club's page from the shared score sheet.
 */
import { db } from "./_supabase.js";
import { rosterList, displayNames, withName, nameFromLocal } from "./_names.js";
import { schoolYear } from "./_session.js";
import { pollWrap } from "./_poll.js";
import { bannedIn } from "./_settings.js";
import { WRAP_RELEASE } from "./_release.js";

export { WRAP_RELEASE };
const YEAR = 2026, FROM = YEAR + "-01-01", TO = (YEAR + 1) + "-01-01";
const TTL = 6 * 3600e3, STAFF = /@det\.nsw\.edu\.au$/i, ADDRESS = /^[^\s:@]+@[^\s:@]+$/;
let kept = null, running = null;

/* the boards a person's best is listed on: what to call it, which way is better, how it ends, and whether it's an arcade
   game (Years 7 to 9 only have the timetable games) */
const SCORES = {
  "snake:high":     { name: "Snake", max: true, arcade: true },
  "g2048:high":     { name: "2048", max: true, arcade: true },
  "typing:wpm":     { name: "Typing race", max: true, arcade: true, unit: " wpm" },
  "react:avg3":     { name: "Reaction", max: false, arcade: true, unit: " ms" },
  "classroom:high": { name: "Classroom", max: true },
  "chain:targets":  { name: "Six Degrees", max: true },
  "oddone:high":    { name: "Odd One Out", max: true }
};

/* every row, a page at a time (the database hands back 1,000 at most), in an order that doesn't shuffle between pages */
async function pages(table, cols, order, narrow, max = 40) {
  const rows = [];
  for (let p = 0; p < max; p++) {
    let q = db.from(table).select(cols);
    for (const o of order) q = q.order(o);
    if (narrow) q = narrow(q);
    const { data, error } = await q.range(p * 1000, p * 1000 + 999);
    if (error) return null;                          // that table isn't there (yet)
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}
const day = q => q.eq("done", true).gte("date", FROM).lt("date", TO);
const emailOf = r => String((r && r.email) || "").toLowerCase();
const idOf = e => String(e).split("@")[0].toLowerCase();
const pct = (a, b) => b > 0 ? Math.round(a / b * 100) : null;
/* how many of a sorted (low to high) list are below v */
const below = (a, v) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; };
const share = (a, v) => a.length ? Math.floor(below(a, v) / a.length * 100) : 0;
const num = v => Number(v).toLocaleString("en-AU");
const dayNo = s => Math.round(Date.parse(String(s).slice(0, 10) + "T00:00:00Z") / 864e5);

/* the owner's list of notable poll suggestions (site_setting, wrap26_notable): [] if there isn't one. A second row, wrap26_guess, turns some of them into
   "who suggested this?": [{ "q": "part of the question", "opts": ["name", "name", "name"] }]. Those get an opts list (the real suggester among them, as
   written in the first row); an entry whose options don't include the suggester is left as an ordinary one. Both rows hold names, so neither is in the repo. */
async function setting(key) {
  try {
    const { data } = await db.from("site_setting").select("value").eq("key", key).maybeSingle();
    const a = JSON.parse((data && data.value) || "[]");
    return Array.isArray(a) ? a : [];
  } catch { console.error("wrap: couldn't read " + key); return []; }
}
const plain = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
async function notableList() {
  const [list, games] = await Promise.all([setting("wrap26_notable"), setting("wrap26_guess")]);
  const out = list.slice(0, 12).map(x => ({ q: String((x && x.q) || "").trim().slice(0, 200), by: String((x && x.by) || "").trim().slice(0, 60) })).filter(x => x.q);
  for (const g of games.slice(0, 12)) {
    const part = plain(g && g.q), x = part && out.find(o => !o.opts && o.by && plain(o.q).includes(part));
    if (!x) continue;
    const opts = [...new Set((Array.isArray(g.opts) ? g.opts : []).map(o => String(o || "").trim().slice(0, 60)).filter(Boolean).map(o => plain(o) === plain(x.by) ? x.by : o))].slice(0, 5);
    if (opts.length >= 2 && opts.includes(x.by)) x.opts = opts;
    else console.error("wrap guess: the suggester isn't among the options for entry " + (out.indexOf(x) + 1));
  }
  return out;
}

async function compute() {
  const [prefs0, forum, daily, whose, conn, quart, scores, voters, jim, sprint, zen, polls, roster, NAMES, notable, bannedDaily] = await Promise.all([
    pages("prefs", 'email, skin:data->>"tt.skin"', ["email"]),
    pages("forum_post", "email, parent", ["id"], q => q.gte("created_at", FROM).lt("created_at", TO)),
    pages("daily_result", "email, date, won, guesses", ["email", "date"], day),
    pages("whose_result", "email, won", ["email", "date"], day),
    pages("conn_result", "email", ["email", "date"], day),
    pages("quart_result", "email", ["email", "date"], day),
    pages("game_score", "game, metric, email, score", ["email", "game", "metric"], q => q.eq("period", "all")),
    pages("poll_voter", "email", ["week", "email"], q => q.gte("week", FROM).lt("week", TO)),
    pages("jim_score", "score", ["name"], q => q.not("name", "like", "~%")),
    pages("sprint_best", "email, time_ms", ["email"]),
    pages("zen_board", "email", ["email"]),
    pollWrap(FROM, TO).catch(e => { console.error("wrap polls:", e.message); return null; }),
    rosterList().catch(() => []),
    displayNames().catch(() => new Map()),
    notableList(),
    bannedIn("dailyguess").catch(() => new Set())
  ]);
  const prefs = prefs0 || await pages("prefs", "email", ["email"]);      // the theme column failed: still count who has been here

  /* a row for each address that has done anything: settings rows named "card:…" aren't people, and staff aren't counted */
  const by = new Map(), at = e => by.get(e) || by.set(e, { plays: 0, dailyDone: 0, dailyWins: 0, streak: 0, posts: 0, votes: 0, skin: null, hasPrefs: false }).get(e);
  const valid = r => { const e = emailOf(r); return ADDRESS.test(e) && !STAFF.test(e) ? e : null; };
  for (const r of prefs || []) { const e = valid(r); if (e) { const x = at(e); x.hasPrefs = true; x.skin = r.skin || null; } }
  for (const r of forum || []) { const e = valid(r); if (e) at(e).posts++; }
  let pe = null, pd = 0, run = 0;                                         // Daily Guess Who: days played, and the longest run of days in a row
  for (const r of daily || []) {
    const e = valid(r); if (!e) continue;
    const x = at(e), d = dayNo(r.date);
    x.plays++; x.dailyDone++; if (r.won) x.dailyWins++;
    if (e === pe && d === pd + 1) run++; else if (!(e === pe && d === pd)) run = 1;
    pe = e; pd = d; if (run > x.streak) x.streak = run;
  }
  for (const l of [whose, conn, quart]) for (const r of l || []) { const e = valid(r); if (e) at(e).plays++; }
  for (const r of voters || []) { const e = valid(r); if (e) at(e).votes++; }
  const boards = new Map(), perGame = new Map();
  for (const r of scores || []) {
    const e = valid(r); if (!e || !r.game || String(r.game).includes(":")) continue;
    at(e); (perGame.get(r.game) || perGame.set(r.game, new Set()).get(r.game)).add(e);
    const k = r.game + ":" + r.metric;
    if (SCORES[k]) (boards.get(k) || boards.set(k, []).get(k)).push({ e, s: +r.score });
  }
  const tetris = new Set(), sprintRows = [];
  for (const r of sprint || []) { const e = valid(r); if (e) { at(e); tetris.add(e); sprintRows.push({ e, s: +r.time_ms }); } }
  for (const r of zen || []) { const e = valid(r); if (e) { at(e); tetris.add(e); } }
  if (tetris.size) perGame.set("tetris", tetris);

  /* years, themes and the sorted lists a share is read from */
  const shift = schoolYear() - YEAR, groups = new Map(), byId = new Map();
  for (const p of roster || []) {
    if (p.email) byId.set(idOf(p.email), p);
    if (p.hasClasses === false || !p.email) continue;
    const y = Number(p.year) - shift;
    if (y < 7 || y > 12) continue;
    const g = groups.get(y) || { year: y, of: 0, joined: 0 };
    g.of++; if (by.has(String(p.email).toLowerCase())) g.joined++;
    groups.set(y, g);
  }
  const years = [...groups.values()].filter(g => g.of >= 10).sort((a, b) => a.year - b.year).map(g => ({ ...g, pct: pct(g.joined, g.of) }));
  const of = years.reduce((a, g) => a + g.of, 0), joined = years.reduce((a, g) => a + g.joined, 0);
  const all = [...by.values()], skins = new Map(); let skinned = 0;
  for (const x of all) if (x.hasPrefs) { const s = x.skin || "plain"; skins.set(s, (skins.get(s) || 0) + 1); skinned++; }
  const sorted = key => all.map(x => x[key]).sort((a, b) => a - b);
  for (const b of boards.values()) b.sort((x, y) => x.s - y.s);

  /* names: as people know them (an override, else the directory's), never built from an address unless someone has left */
  const nameFor = e => { const p = byId.get(idOf(e)); return withName(NAMES, e, p ? [p.first, p.last].filter(Boolean).join(" ") : nameFromLocal(idOf(e))); };

  /* awards: whoever leads a category (everyone on a tie), only when the lead means something */
  const leaders = (key, min, skip) => {
    let n = 0, es = [];
    for (const [e, x] of by) { if (skip && skip.has(e)) continue; const v = x[key]; if (v > n) { n = v; es = [e]; } else if (v === n && v > 0) es.push(e); }
    return n >= min ? { n, es } : null;
  };
  const who = l => l && { n: l.n, count: l.es.length, names: l.es.length <= 3 ? l.es.map(nameFor) : [] };
  const L = { dedicated: leaders("dailyDone", 10, bannedDaily), streak: leaders("streak", 3, bannedDaily), forum: leaders("posts", 5), polls: leaders("votes", 3) };
  /* each arcade board's champion, and how far ahead of second place they are (leaving out anyone banned from that game) */
  const champs = [];
  const bannedBy = {};
  const rankedBoards = [...boards].map(([k, b]) => ({ k, game: k.split(":")[0], def: SCORES[k], rows: b, fmt: s => num(s) + (SCORES[k].unit || "") }));
  if (sprintRows.length) rankedBoards.push({ k: "tetris:sprint", game: "tetris", def: { name: "Tetris sprint", max: false, arcade: true }, rows: sprintRows.slice().sort((a, b) => a.s - b.s), fmt: s => (s / 1000).toFixed(2) + " s" });
  for (const b of rankedBoards) {
    if (!b.def.arcade) continue;
    const out = bannedBy[b.game] || (bannedBy[b.game] = await bannedIn(b.game).catch(() => new Set()));
    const best = (b.def.max ? b.rows.slice().reverse() : b.rows.slice()).filter(r => !out.has(r.e));
    if (best.length < 10) continue;
    const [one, two] = best, ahead = (b.def.max ? one.s - two.s : two.s - one.s) / Math.max(Math.abs(two.s), 1);
    champs.push({ game: b.def.name, e: one.e, value: b.fmt(one.s), ahead: Math.round(ahead * 100), n: best.length });
  }
  champs.sort((a, b) => b.n - a.n);
  const lead = champs.filter(c => c.ahead >= 5).sort((a, b) => b.ahead - a.ahead)[0] || null;
  const awards = {
    dedicated: who(L.dedicated), streak: who(L.streak), forum: who(L.forum),
    polls: L.polls ? { ...who(L.polls), of: polls ? polls.ran : null } : null,
    champs: champs.slice(0, 5).map(c => ({ game: c.game, name: nameFor(c.e), value: c.value })),
    lead: lead ? { game: lead.game, name: nameFor(lead.e), value: lead.value, ahead: lead.ahead } : null
  };
  const holds = { dedicated: L.dedicated, streak: L.streak, forum: L.forum, polls: L.polls && L.polls.es.length <= 3 ? L.polls : null, champs, lead };

  /* the most votes in the polls, in each year (their own year's, only, goes to each student) */
  const gotten = new Map();
  for (const r of (polls && polls.received) || []) {
    const p = byId.get(r.id); if (!p || r.votes < 3) continue;
    (gotten.get(r.year) || gotten.set(r.year, []).get(r.year)).push({ name: nameFor(p.email), votes: r.votes });
  }
  for (const l of gotten.values()) l.sort((a, b) => b.votes - a.votes);

  const distinct = (...lists) => new Set(lists.flatMap(l => (l || []).map(r => valid(r)).filter(Boolean))).size;
  const won = (daily || []).filter(r => r.won);
  const shared = {
    year: YEAR,
    people: { total: by.size, students: joined, of, pct: pct(joined, of) },
    years,
    themes: skinned >= 20 ? [...skins].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n, pct: pct(n, skinned) })) : [],      // (every theme, with how many people: the pie shows the ones with 3 or more, and the rest as Misc)
    forum: forum ? { posts: forum.length, threads: forum.filter(r => !r.parent).length, replies: forum.filter(r => r.parent).length, people: distinct(forum) } : null,
    daily: daily ? { plays: daily.length, wins: won.length, winPct: pct(won.length, daily.length), players: distinct(daily),
                     guesses: won.length ? Math.round(won.reduce((a, r) => a + (+r.guesses || 0), 0) / won.length * 10) / 10 : null } : null,
    dailyAll: { plays: [daily, whose, conn, quart].reduce((a, l) => a + (l ? l.length : 0), 0), players: distinct(daily, whose, conn, quart) },
    arcade: [...perGame].map(([id, s]) => ({ id, players: s.size })).filter(g => g.players >= 5).sort((a, b) => b.players - a.players).slice(0, 8),
    jim: jim ? jim.reduce((a, r) => a + (+r.score || 0), 0) : null,
    polls: polls ? { ran: polls.ran, votes: polls.votes, best: polls.best, series: polls.series || [] } : null,
    awards, notable
  };
  const ctx = { by, boards, sprintRows: sprintRows.sort((a, b) => a.s - b.s), skins, skinned, ran: polls ? polls.ran : 0, holds, gotten,
                plays: sorted("plays"), posts: sorted("posts"), votes: sorted("votes") };
  return { shared, ctx };
}

/* one person's figures: theirs alone, and as a share of the students, never anyone else's */
function personal(ctx, email, young, year) {
  const e = String(email).toLowerCase(), x = ctx.by.get(e);
  if (!x) return null;
  const me = {
    plays: x.plays, playsBeat: share(ctx.plays, x.plays),
    dailyDone: x.dailyDone, dailyWins: x.dailyWins, streak: x.streak,
    posts: x.posts, postsBeat: share(ctx.posts, x.posts),
    votes: x.votes, ran: ctx.ran, votesBeat: share(ctx.votes, x.votes),
    skin: x.hasPrefs ? (x.skin || "plain") : null, skinPct: null, scores: [], awards: [],
    voted: (ctx.gotten.get(year) || []).slice(0, 3)
  };
  if (me.skin && ctx.skinned) me.skinPct = pct(ctx.skins.get(me.skin) || 0, ctx.skinned);
  const row = (name, value, rank, of) => ({ name, value, rank, of });
  for (const [k, b] of ctx.boards) {
    const def = SCORES[k]; if (!def || (young && def.arcade)) continue;
    const mine = b.find(r => r.e === e); if (!mine) continue;
    const better = def.max ? b.filter(r => r.s > mine.s).length : b.filter(r => r.s < mine.s).length;
    me.scores.push(row(def.name, num(mine.s) + (def.unit || ""), better + 1, b.length));
  }
  if (!young) {
    const mine = ctx.sprintRows.find(r => r.e === e);
    if (mine) me.scores.push(row("Tetris sprint", (mine.s / 1000).toFixed(2) + " s", below(ctx.sprintRows.map(r => r.s), mine.s) + 1, ctx.sprintRows.length));
  }
  me.scores = me.scores.filter(s => s.of >= 5).sort((a, b) => a.rank / a.of - b.rank / b.of).slice(0, 4);
  /* the categories this person leads */
  const h = ctx.holds, aw = me.awards;
  if (h.dedicated && h.dedicated.es.includes(e)) aw.push({ title: "Most dedicated Daily Guess Who player", note: num(h.dedicated.n) + " games" });
  if (h.streak && h.streak.es.includes(e)) aw.push({ title: "Longest Daily Guess Who streak", note: num(h.streak.n) + " days" });
  if (h.forum && h.forum.es.includes(e)) aw.push({ title: "Most forum posts", note: num(h.forum.n) });
  if (h.polls && h.polls.es.includes(e)) aw.push({ title: "Voted in the most polls", note: num(h.polls.n) + " of " + num(ctx.ran) });
  if (!young) {
    for (const c of h.champs) if (c.e === e) aw.push({ title: c.game + " champion", note: c.value });
    if (h.lead && h.lead.e === e) aw.push({ title: "Biggest lead: " + h.lead.game, note: h.lead.ahead + "% ahead of second" });
  }
  return me;
}

export async function wrapStats(email, young, year) {
  let d = kept && Date.now() - kept.at < TTL ? kept : null;
  if (!d) {
    if (!running) running = compute().then(r => (kept = { at: Date.now(), ...r })).finally(() => { running = null; });
    try { d = await running; } catch (e) { if (!kept) throw e; d = kept; }
  }
  const s = d.shared;
  const out = young ? { ...s, awards: { ...s.awards, champs: [], lead: null }, notable: [] } : s;
  return { ...out, me: email ? personal(d.ctx, email, !!young, Number(year) - (schoolYear() - YEAR)) : null };
}
