/*
 * GET  /api/prefs   → { data: {tt.*: value, …}, updated_at }
 * PUT  /api/prefs   body {tt.*: value, …}  → { ok: true, updated_at }
 *
 * Revision progress rides the same route (one function fewer on Vercel's
 * limit) but its own table, one row per subject:
 *   GET  /api/prefs?rev=chem   → { subject, data, updated_at }
 *   GET  /api/prefs?rev=*      → { subjects: { chem: {...}, … } }
 *   PUT  /api/prefs?rev=chem   body { "<question sig>": [...], … }
 * It is kept out of the settings blob on purpose: one entry per question is
 * ~86 KB for the Year 11 subjects alone, and the 100 KB guard below would
 * then reject the whole payload, stopping every other setting from syncing.
 *
 * Networking (finder.html, and the beta's page) rides here too:
 *   GET    /api/prefs?card   → { me, grad, mod, shorts (short subject names), cards: [{ email, name, grad, birthday, pfp, about, accounts, colour, looking, interests,
 *                                unlisted, shares, bare, updated_at }, …] }
 *   GET    /api/prefs?card=me → { me, pfp, colour }   only your own picture and colour (Settings)
 *   PUT    /api/prefs?card   body { grad, birthday, about, accounts, colour, looking, interests, subjects, subjectsOff, unlisted }  → { ok, card }
 *                                subjects: [{ s:name, y:7–12, a:true if accelerated, c:true if added by hand }], up to 16; subjectsOff: kept, but not shown to others
 *   GET    /api/prefs?card&who=<handle>  → { card }   one person's card, for the overlay that opens from any name (the part of their address before the @;
 *                                a card that's off the list is "No card" to everyone else)
 *   PUT    /api/prefs?card&badge=2026[&style=synth]  → { ok, card }   accept the badge at the end of MSC Unofficial 2026 (BADGES): earned is set here and nowhere
 *                                else, badges (the ones shown on the card) is theirs to change with the card
 *   GET    /api/prefs?card&phone=<email>  → { phone }   one person's number: the list only says phone:true, so nobody gets everyone's at once
 *   DELETE /api/prefs?card   → { ok }   (your own card and picture; a moderator can add &who=<email>, and &only=pic for the picture)
 *   PUT    /api/prefs?pic    body { data }  → { ok, pfp, bytes }     your picture, already compressed (_pics.js)
 *   DELETE /api/prefs?pic    → { ok }
 *   GET    /api/prefs?pic=…  the picture itself, at the address the list gave
 * Everyone who uses the site is listed; someone who hasn't made a card comes as { email, name, grad, bare:true }, and
 * shares:true on anyone means they share their timetable (whether you can open it is up to _shared.js, as always).
 * accounts is { discord, instagram, linkedin, spotify, steam, phone } and nothing else (_accounts.js). Cards used to hold any six links: those are
 * left in the row as they were but never sent out, except that an Instagram, LinkedIn, Spotify or Steam profile among them fills in that account.
 * Anyone can take themselves off the list (unlisted). looking is what they're here for, from LOOKING.
 * grad is the graduating year (2027, shown as G27): it never changes, unlike Year 11.
 * Staff are sent no cards. What a PUT leaves out stays as it was, so a page that doesn't know a field can't clear it. Pictures used to be links to
 * other sites: one saved back then is shown until it's replaced, and no new ones are taken.
 * Cards have a table of their own, networking_card (the owner, 14 December 2026: as rows
 * of prefs keyed "card:<email>" they looked like users). Until it's been made (SETUP.md,
 * "Networking cards") they are read and kept in prefs the old way, so nothing is lost
 * between the two; the theme counts in leaderboard.js leave those rows out. Only people
 * signed in can read the cards, and only your own can be written. The name and
 * email come from your sign-in, never from the request. The calendar shows the
 * birthdays from them.
 *
 * Per-user settings, keyed by the caller's verified school email. The browser
 * mirrors its `tt.*` localStorage bag here so settings follow the person
 * rather than the device. Nothing here re-implements login: whoami() proves
 * identity from the school credentials already sent for the timetable.
 *
 * Table (Supabase → SQL editor):
 *   create table prefs (
 *     email      text primary key,
 *     data       jsonb not null default '{}',
 *     updated_at timestamptz not null default now()
 *   );
 */

import { displayNames, withName, rosterList } from "./_names.js";
import { schoolYear } from "./_session.js";
import { db, whoami, isAdmin, isStaff } from "./_supabase.js";
import { sharers } from "./_shared.js";
import { limited, slowDown } from "./_limit.js";
import { readAccounts, fromLinks } from "./_accounts.js";
import { picUrl, savePic, dropPic, servePic } from "./_pics.js";
import { WRAP_RELEASE, badgeLive } from "./_release.js";
import { subjectShorts, subjectGroups, SUBJECT_GROUPS } from "./_settings.js";

const ORIGINS = String(process.env.ALLOWED_ORIGIN || "")
  .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

/* Never store these even if the client sends them: the password, the bulky
   device-local timetable cache, and per-device sync bookkeeping. */
const NEVER_STORE = new Set(["tt.creds", "tt.cache", "tt.syncedat", "tt.compass"]);      // (a calendar link has its own, encrypted: _links.js)

const MAX_BYTES = 100_000;   // guard against a runaway client bloating the row
/* revision progress is one entry per question, so it needs far more room than
   the settings blob; still bounded so a bug can't fill the table */
const MAX_REV_BYTES = 400_000;
const SUBJECT_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/i;

/* ── networking cards ── */
const CARD = "card:";                  // the old place: rows of prefs under "card:<email>"
const CARDS = "networking_card";
const missing = e => /does not exist|relation|schema cache|could not find|permission denied/i.test(String(e && e.message));
/* a whole table, a page at a time (the database hands back 1,000 rows at most) */
async function every(query) {
  const data = [];
  for (let from = 0; from < 10000; from += 1000) {
    const r = await query().order("email").range(from, from + 999);
    if (r.error) return { error: r.error, data };
    data.push(...(r.data || []));
    if (!r.data || r.data.length < 1000) break;
  }
  return { error: null, data };
}
/* a card as it stands now: a 2026 badge accepted before the release (a moderator's, to try it) is left out from the release on (_release.js badgeLive) */
function fresh(c) {
  if (!c || !Array.isArray(c.earned) || !c.earned.includes("2026") || badgeLive(c.earnedAt)) return c;
  const { earned, badges, badgeStyle, earnedAt, ...rest } = c;
  return rest;
}
async function readCards() {
  const now = await every(() => db.from(CARDS).select("email, data, updated_at"));
  const old = !now.error || !missing(now.error) ? null : await every(() => db.from("prefs").select("email, data, updated_at").like("email", CARD + "%"));
  const got = old ? { error: old.error, data: (old.data || []).map(r => ({ ...r, email: r.email.slice(CARD.length) })) } : now;
  return { ...got, data: (got.data || []).map(r => ({ ...r, data: fresh(r.data) })) };
}
async function readCard(email) {
  const now = await db.from(CARDS).select("data").eq("email", email).maybeSingle();
  if (!now.error) return now.data ? fresh(now.data.data || {}) : null;
  if (!missing(now.error)) throw new Error(now.error.message);
  const old = await db.from("prefs").select("data").eq("email", CARD + email).maybeSingle();
  if (old.error) throw new Error(old.error.message);
  return old.data ? fresh(old.data.data || {}) : null;
}
async function writeCard(email, data, updated_at) {
  const { error } = await db.from(CARDS).upsert({ email, data, updated_at });
  if (!error || !missing(error)) return error;
  return (await db.from("prefs").upsert({ email: CARD + email, data, updated_at })).error;
}
async function dropCard(email) {
  const { error } = await db.from(CARDS).delete().eq("email", email);
  if (error && !missing(error)) return error;
  return (await db.from("prefs").delete().eq("email", CARD + email)).error;       // and the old copy, so moving the rest can't bring it back
}
const titleCase = s => String(s).split(/[-\s]+/).filter(Boolean).map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(" ");
function nameOf(email) {
  const parts = String(email).split("@")[0].split(".");
  return parts.length < 2 ? titleCase(parts[0]) : titleCase(parts[0]) + " " + titleCase(parts[1].replace(/\d+$/, ""));
}
const text = (v, max) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max) : "";
/* the graduating year of someone in Year 7–12 now */
const gradOf = y => /^(7|8|9|10|11|12)$/.test(String(y ?? "")) ? schoolYear() + 12 - Number(y) : null;
/* what people can say they're here for (the words for these are in finder.html) */
/* badges a card can carry. Earned by doing something on the site, never by asking for one with a card: PUT ?card&badge=<id> (below) adds the id to
   earned, and the card says which of them it shows in badges. */
const BADGES = ["2026"];
/* the designs a badge comes in (badge.js draws them): one theme's sticker each. It's chosen once, when the badge is accepted, and can't be changed after */
const BADGE_STYLES = ["plain", "aero", "glass", "sydney", "coquette", "xp"];
const LOOKING = ["friends", "connections", "study", "tutor", "tutoring", "games", "team"];
/* what's kept from what was sent: anything else is dropped, and an empty field is just left out. prev: the card as it was */
function cleanCard(b, me, prev) {
  const out = { name: nameOf(me.email), email: me.email }, from = k => b[k] === undefined ? prev[k] : b[k], list = k => Array.isArray(from(k)) ? from(k) : [];
  const sy = schoolYear(), g = Number(from("grad")) || gradOf(me.year);
  if (Number.isInteger(g) && g >= sy - 1 && g <= sy + 6) out.grad = g;
  const bd = String(from("birthday") || "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(bd)) {
    const d = new Date(bd + "T00:00:00Z"), y = +bd.slice(0, 4), now = new Date().getUTCFullYear();
    if (!isNaN(d) && d.toISOString().slice(0, 10) === bd && y >= now - 30 && y <= now - 8) out.birthday = bd;
  }
  /* the picture has its own call (PUT and DELETE ?pic), so saving a card never changes it */
  if (prev.pic) out.pic = prev.pic; else if (prev.pfp) out.pfp = prev.pfp;
  const about = text(from("about"), 280); if (about) out.about = about;
  if (b.accounts !== undefined) out.accounts = readAccounts(b.accounts); else if (prev.accounts) out.accounts = prev.accounts;
  if (Array.isArray(prev.links) && prev.links.length) out.links = prev.links;              /* (from before accounts: kept, not shown) */
  const colour = from("colour");
  if (typeof colour === "string" && /^#[0-9a-f]{6}$/i.test(colour)) out.colour = colour.toUpperCase();   /* one of the swatches, or any hex */
  const looking = LOOKING.filter(x => list("looking").includes(x)); if (looking.length) out.looking = looking;
  const seen = new Set(), interests = list("interests").slice(0, 40).map(x => text(x, 24)).filter(x => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 8);
  if (interests.length) out.interests = interests;
  /* the subjects they take (from their timetable, or added by hand): a name, its year group, and whether it's accelerated */
  const sseen = new Set(), subjects = list("subjects").slice(0, 40).map(x => {
    const name = text(x && x.s, 48), y = Number(x && x.y);
    return name ? { s: name, ...(Number.isInteger(y) && y >= 7 && y <= 12 ? { y } : {}), ...(x.a === true ? { a: true } : {}), ...(x.c === true ? { c: true } : {}) } : null;
  }).filter(x => x && !sseen.has(x.s.toLowerCase() + "|" + (x.y || "")) && sseen.add(x.s.toLowerCase() + "|" + (x.y || ""))).slice(0, 16);
  if (subjects.length) out.subjects = subjects;
  if (from("subjectsOff") === true) out.subjectsOff = true;
  /* earned is only ever what was already there; what's shown is theirs to choose, but only among those earned */
  const earned = BADGES.filter(x => Array.isArray(prev.earned) && prev.earned.includes(x)); if (earned.length) out.earned = earned;
  const wear = BADGES.filter(x => earned.includes(x) && list("badges").includes(x)); if (wear.length) out.badges = wear;
  const style = prev && prev.badgeStyle; if (earned.length && BADGE_STYLES.includes(style)) out.badgeStyle = style;
  if (earned.length && Number(prev.earnedAt) > 0) out.earnedAt = Number(prev.earnedAt);        // when it was accepted (_release.js badgeLive)
  if (from("unlisted") === true) out.unlisted = true;
  return out;
}
/* a card as it's sent out: the picture's address in place of its id, and its accounts */
const shown = ({ pic, links, accounts, ...c }) => {
  const a = accounts || fromLinks(links);
  return { ...c, ...(pic ? { pfp: picUrl(pic) } : {}), ...(Object.keys(a).length ? { accounts: a } : {}) };
};
/* somebody else's: that they have a phone number, not the number */
/* the card as somebody else sees it: what badges it wears, not what it has earned */
const hideEarned = ({ earned, earnedAt, subjects, subjectsOff, ...c }) => subjectsOff || !subjects ? c : { ...c, subjects };   /* (and subjects they've hidden) */
const noPhone = c => c.accounts && c.accounts.phone ? { ...c, accounts: { ...c.accounts, phone: true } } : c;

/* everyone on the list, kept for a minute: the same for whoever asks */
let people = null, peopleAt = 0;
const forget = () => { people = null; };
async function everyone() {
  if (people && Date.now() - peopleAt < 60e3) return people;
  /* everyone who uses the site: their card if they made one, else a bare one (name, email, year).
     "Uses the site" = has synced settings (a prefs row), an onboarding row or a shared timetable. */
  const [cardsQ, prefsQ, onbQ, names, roster, sharing] = await Promise.all([
    readCards(),
    every(() => db.from("prefs").select("email").not("email", "like", CARD + "%")),
    every(() => db.from("onboarding").select("email")),
    displayNames().catch(() => new Map()),
    rosterList().catch(() => []),
    sharers().catch(() => new Set())
  ]);
  if (cardsQ.error) throw new Error(cardsQ.error.message);
  const years = new Map((roster || []).map(r => [String(r.email).toLowerCase(), r.year])), out = new Map();
  for (const r of cardsQ.data) {
    const email = String(r.email).toLowerCase();
    out.set(email, { ...(r.data || {}), email, updated_at: r.updated_at });
  }
  /* (students only: someone without a card has to be on the school's list, so staff and people who've left aren't put up) */
  for (const e of [...prefsQ.data.map(r => r.email), ...onbQ.data.map(r => r.email), ...sharing]) {
    const email = String(e || "").toLowerCase();
    if (email.includes("@") && !out.has(email) && (!years.size || years.has(email))) out.set(email, { email, bare: true });
  }
  people = new Map([...out.values()].map(c => {
    const { year, shares, mod, ...rest } = c, grad = c.grad || gradOf(year) || gradOf(years.get(c.email));
    return { ...shown(rest), name: withName(names, c.email, nameOf(c.email)), ...(grad ? { grad } : {}), ...(sharing.has(c.email) ? { shares: true } : {}) };
  }).sort((a, b) => String(a.name).localeCompare(String(b.name))).map(c => [c.email, c]));
  peopleAt = Date.now();
  return people;
}

async function cards(req, res, me) {
  const mine = me.email.toLowerCase();
  /* students' own, like the forum: staff can search for a name but aren't sent the cards */
  if (isStaff(me) && !isAdmin(me.email)) return req.method === "GET" ? res.status(200).json({ me: me.email, staff: true, cards: [] }) : res.status(403).json({ error: "Networking cards are for students." });
  /* just your own picture and colour, for the top of Settings: one row, where the list is everybody */
  if (req.method === "GET" && req.query.card === "me") {
    try {
      const card = (await readCard(me.email)) || {}, { pfp, colour } = shown(card), earned = BADGES.filter(x => Array.isArray(card.earned) && card.earned.includes(x));
      res.setHeader("Cache-Control", "private, no-store");
      return res.status(200).json({ me: me.email, ...(pfp ? { pfp } : {}), ...(colour ? { colour } : {}), ...(earned.length ? { earned } : {}) });
    } catch (e) { console.error("card GET:", e.message); return res.status(502).json({ error: "Couldn't read your card." }); }
  }
  if (req.method === "GET") {
    let all;
    try { all = await everyone(); }
    catch (e) { console.error("cards GET:", e.message); return res.status(502).json({ error: "Couldn't read the cards." }); }
    if (req.query.who !== undefined) {
      if (limited("cardof:" + mine, 300, 3600e3)) return slowDown(res);
      const h = String(req.query.who).trim().toLowerCase();
      if (!/^[a-z0-9._'-]{1,60}$/.test(h)) return res.status(400).json({ error: "Not a person." });
      const c = all.get(h + "@" + String(mine).split("@")[1]);
      res.setHeader("Cache-Control", "private, no-store");
      if (!c || (c.unlisted && c.email !== mine)) return res.status(404).json({ error: "No card." });
      return res.status(200).json({ card: c.email === mine ? c : noPhone(hideEarned(c)) });
    }
    if (req.query.phone !== undefined) {
      if (limited("phone:" + mine, 40, 3600e3)) return slowDown(res);
      const c = all.get(String(req.query.phone).trim().toLowerCase()), phone = c && (!c.unlisted || c.email === mine) && c.accounts && c.accounts.phone;
      res.setHeader("Cache-Control", "private, no-store");
      return phone ? res.status(200).json({ phone }) : res.status(404).json({ error: "They haven't added a number." });
    }
    const list = [...all.values()].filter(c => !c.unlisted || c.email === mine).map(c => c.email === mine ? c : noPhone(hideEarned(c)));
    if (!all.has(mine)) {
      const grad = gradOf(me.year);
      list.unshift({ email: mine, bare: true, name: withName(await displayNames().catch(() => new Map()), mine, nameOf(mine)), ...(grad ? { grad } : {}) });
    }
    res.setHeader("Cache-Control", "private, no-store");
    /* short subject names and their groups, as a moderator has them (_settings.js) */
    const [shorts, groups] = await Promise.all([subjectShorts().catch(() => ({})), subjectGroups().catch(() => ({}))]);
    return res.status(200).json({ me: me.email, grad: gradOf(me.year), ...(isAdmin(me.email) ? { mod: true } : {}), cards: list, shorts, groups, groupList: SUBJECT_GROUPS });
  }
  if (req.method === "PUT" && req.query.badge !== undefined) {
    const id = String(req.query.badge);
    if (!BADGES.includes(id)) return res.status(400).json({ error: "There isn't a badge like that." });
    /* the 2026 badge comes with the story, which comes out on the day (moderators can try it before) */
    if (id === "2026" && Date.now() < WRAP_RELEASE && !isAdmin(me.email)) return res.status(403).json({ error: "Not out yet." });
    if (limited("badge:" + mine, 20, 3600e3)) return slowDown(res);
    try {
      const prev = (await readCard(me.email)) || {};
      const had = Array.isArray(prev.earned) && prev.earned.includes(id);
      const wearing = Array.isArray(prev.badges) ? prev.badges : [], asked = String(req.query.style || ""), set = BADGE_STYLES.includes(asked) ? asked : "";
      const picked = BADGE_STYLES.includes(prev.badgeStyle);                   // its design, once chosen, is never changed
      /* new: it goes on the card in the design asked for. Already earned: nothing changes (taking it off the card is the card's own setting),
         except that someone who earned it before it came in designs may choose once */
      const card = had ? cleanCard({}, me, picked || !set ? prev : { ...prev, badgeStyle: set })
        : cleanCard({ badges: [...wearing, id] }, me, { ...prev, earned: [...(Array.isArray(prev.earned) ? prev.earned : []), id], badgeStyle: set || "plain", earnedAt: Date.now() });
      const updated_at = new Date().toISOString(), change = !had || (!picked && !!set);
      if (change) { const error = await writeCard(me.email, card, updated_at); if (error) throw error; forget(); }
      return res.status(200).json({ ok: true, card: { ...shown(card), updated_at: change ? updated_at : (prev.updated_at || updated_at) } });
    } catch (e) { console.error("badge:", e.message); return res.status(502).json({ error: "Couldn't add the badge." }); }
  }
  if (req.method === "PUT") {
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
    if (!body || typeof body !== "object" || Array.isArray(body)) return res.status(400).json({ error: "Expected a card." });
    let error, card;
    const updated_at = new Date().toISOString();
    try { card = cleanCard(body, me, (await readCard(me.email)) || {}); error = await writeCard(me.email, card, updated_at); }
    catch (e) { if (e.status === 400) return res.status(400).json({ error: e.message }); error = e; }
    if (error) { console.error("cards PUT:", error.message); return res.status(502).json({ error: "Couldn't save your card." }); }
    forget();
    return res.status(200).json({ ok: true, card: { ...shown(card), updated_at } });
  }
  if (req.method === "DELETE") {
    const who = req.query.who === undefined ? me.email : String(req.query.who).trim().toLowerCase();
    if (who !== me.email && !isAdmin(me.email)) return res.status(403).json({ error: "Only moderators can do that." });
    let error = await dropPic(who);
    if (!error) error = req.query.only === "pic" ? await setPic(who, null) : await dropCard(who);
    if (error) { console.error("cards DELETE:", error.message); return res.status(502).json({ error: "Couldn't remove that." }); }
    if (who !== me.email) console.log("networking: a moderator removed a " + (req.query.only === "pic" ? "picture" : "card"));
    forget();
    return res.status(200).json({ ok: true });
  }
  return res.status(405).json({ error: "Method not allowed" });
}
/* which picture a card has (null: none). Someone without a card gets one with just their name on it. → an error, or null */
async function setPic(email, id) {
  try {
    const card = await readCard(email);
    if (!card && !id) return null;
    const { pic, pfp, ...rest } = card || { name: nameOf(email), email };
    return (await writeCard(email, id ? { ...rest, pic: id } : rest, new Date().toISOString())) || null;
  } catch (e) { return e; }
}
async function picture(req, res, me) {
  if (isStaff(me) && !isAdmin(me.email)) return res.status(403).json({ error: "Networking cards are for students." });
  if (req.method === "PUT") {
    if (limited("pic:" + me.email, 15, 3600e3)) return slowDown(res);
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
    try {
      const { id, bytes } = await savePic(me.email, body && body.data), error = await setPic(me.email, id);
      if (error) throw error;
      forget();
      return res.status(200).json({ ok: true, pfp: picUrl(id), bytes });
    } catch (e) {
      if (!e.status) console.error("picture PUT:", e.message);
      return res.status(e.status || 502).json({ error: e.status ? e.message : "Couldn't save your picture. Try again in a minute." });
    }
  }
  if (req.method === "DELETE") {
    const error = (await dropPic(me.email)) || (await setPic(me.email, null));
    if (error) { console.error("picture DELETE:", error.message); return res.status(502).json({ error: "Couldn't remove your picture." }); }
    forget();
    return res.status(200).json({ ok: true });
  }
  return res.status(405).json({ error: "Method not allowed" });
}

/* the revision_progress table may not exist yet (see SETUP.md). Treat that as
   "nothing saved" rather than an error, so the site works until it is created. */
async function revRead(email, subject) {
  let q = db.from("revision_progress").select("subject, data, updated_at").eq("email", email);
  if (subject !== "*") q = q.eq("subject", subject);
  const { data, error } = await q.limit(40);
  if (error) { console.warn("revision progress unavailable:", error.message); return null; }
  return data || [];
}

export default async function handler(req, res) {
  /* CORS — mirrors timetable.js. Harmless (and unused) when the page and the
     API share an origin on Vercel, but keeps it working if the page is ever
     served from a different origin. */
  const origin = String(req.headers.origin || "").toLowerCase();
  res.setHeader("Vary", "Origin");
  if (ORIGINS.length) {
    res.setHeader("Access-Control-Allow-Origin",
      ORIGINS.includes(origin) ? origin : ORIGINS[0]);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers",
                "Content-Type, X-School-Email, X-School-Password");
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method === "OPTIONS") return res.status(204).end();

  if (!db) {
    return res.status(503).json({ error: "Settings sync is not configured on the server." });
  }

  /* a picture's own address is its permission: it carries a signature only signed-in people are given (_pics.js) */
  if (req.method === "GET" && typeof req.query.pic === "string" && req.query.pic) return servePic(req, res, req.query.pic);

  const me = await whoami(req);
  if (!me) return res.status(401).json({ error: "Sign in with your school account to sync settings." });

  if (req.query.card !== undefined) return cards(req, res, me);
  if (req.query.pic !== undefined) return picture(req, res, me);

  const rev = typeof req.query.rev === "string" ? req.query.rev : null;

  if (rev !== null) {
    if (rev !== "*" && !SUBJECT_RE.test(rev))
      return res.status(400).json({ error: "Unknown subject." });

    if (req.method === "GET") {
      const rows = await revRead(me.email, rev);
      if (rows === null) return res.status(200).json(rev === "*" ? { subjects: {} } : { subject: rev, data: null, updated_at: null, unavailable: true });
      if (rev === "*") {
        const subjects = {};
        rows.forEach(r => { subjects[r.subject] = r.data || {}; });
        return res.status(200).json({ subjects });
      }
      const row = rows[0];
      return res.status(200).json({ subject: rev, data: row ? row.data : null, updated_at: row ? row.updated_at : null });
    }

    if (req.method === "PUT") {
      if (rev === "*") return res.status(400).json({ error: "Save one subject at a time." });
      let body = req.body;
      if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
      if (!body || typeof body !== "object" || Array.isArray(body))
        return res.status(400).json({ error: "Expected a progress object." });
      if (JSON.stringify(body).length > MAX_REV_BYTES)
        return res.status(413).json({ error: "That subject's progress is too large." });

      const updated_at = new Date().toISOString();
      const { error } = await db.from("revision_progress")
        .upsert({ email: me.email, subject: rev, data: body, updated_at });
      if (error) {
        console.error("revision progress PUT:", error.message);
        return res.status(502).json({ error: "Couldn't save your revision progress. Has the revision_progress table been created?" });
      }
      return res.status(200).json({ ok: true, updated_at });
    }

    return res.status(405).json({ error: "Method not allowed" });
  }

  if (req.method === "GET") {
    const { data, error } = await db.from("prefs")
      .select("data, updated_at").eq("email", me.email).maybeSingle();
    if (error) {
      console.error("prefs GET:", error.message);
      return res.status(502).json({ error: "Could not read your settings." });
    }
    return res.status(200).json(data || { data: {}, updated_at: null });
  }

  if (req.method === "PUT") {
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ error: "Expected a settings object." });
    }

    const clean = {};
    for (const k of Object.keys(body)) {
      if (k.startsWith("tt.") && !NEVER_STORE.has(k)) clean[k] = body[k];
    }
    if (JSON.stringify(clean).length > MAX_BYTES) {
      return res.status(413).json({ error: "Settings payload is too large." });
    }

    const updated_at = new Date().toISOString();
    const { error } = await db.from("prefs")
      .upsert({ email: me.email, data: clean, updated_at });
    if (error) {
      console.error("prefs PUT:", error.message);
      return res.status(502).json({ error: "Could not save your settings." });
    }
    return res.status(200).json({ ok: true, updated_at });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
