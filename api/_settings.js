/*
 * Site-wide settings the owner sets from the moderator page. They apply to
 * everyone, whoever opens the site, because they live on the server rather
 * than in anyone's browser.
 *
 * Right now there is one: weekly leaderboards. With it off, every page shows
 * the all-time board only and hides the weekly / all-time toggle. Scores are
 * still recorded to the weekly boards the whole time, so turning it back on
 * brings them back exactly as they were — nothing is deleted either way.
 *
 * Safe by construction: if the table doesn't exist yet, or the read fails,
 * this returns the defaults and the site behaves exactly as it did before.
 *
 * Game bans (25 November 2026): the row "game_bans" holds who a moderator has
 * taken off which games, as JSON { "<email>": { "g": [game ids], "at": iso } }
 * ("*" is every game). A banned person's new results for that game are refused
 * by the server. They stay on its boards with what they had, marked `banned`
 * (a "!" by the name, "User banned from this game"; the owner, 26 November
 * 2026), until a moderator removes their scores. The list itself is never sent
 * to the pages: each person is only told the games they're banned from
 * (bannedFrom), and a board only marks the rows on it.
 *
 * Polls and poll suggestions (3 December 2026: the owner, after a run of racist, homophobic, transphobic and sexual
 * suggestions): two more things in the same list, "poll" (no voting) and "suggest" (no suggesting questions). They're
 * never part of "*" (every game): each has to be picked on its own. The weekly extras (December 2026) add two more
 * the same way: "doodle" (no drawing, voting or reporting) and "bracket" (no voting).
 *
 * Table (Supabase → SQL editor):
 *   create table site_setting (
 *     key        text primary key,
 *     value      text not null,
 *     updated_at timestamptz not null default now()
 *   );
 */

import { db } from "./_supabase.js";

/* Short subject names (16 December 2026, the owner: "they have long names"): Physics → Phy, Mathematics Extension 2 →
   Maths Ext 2. These are the defaults; a moderator can change any of them, or add one, on the moderator page (Subject
   short names), and those changes are the row "subject_short" as JSON { "<full name>": "<short>" }. A name with no entry
   is shortened word by word (shortWords, the same rules on the pages). */
export const SUBJECT_SHORT = {
  "Physics": "Phy", "Chemistry": "Chem", "Biology": "Bio", "Earth and Environmental Science": "EES", "Investigating Science": "Inv Sci",
  "Science Extension": "Sci Ext", "Science": "Sci",
  "Mathematics": "Maths", "Mathematics Advanced": "Maths Adv", "Mathematics Standard": "Maths Std", "Mathematics Standard 1": "Maths Std 1",
  "Mathematics Standard 2": "Maths Std 2", "Mathematics Extension 1": "Maths Ext 1", "Mathematics Extension 2": "Maths Ext 2",
  "English": "Eng", "English Advanced": "Eng Adv", "English Standard": "Eng Std", "English Studies": "Eng Studies",
  "English Extension 1": "Eng Ext 1", "English Extension 2": "Eng Ext 2", "English as an Additional Language or Dialect": "EAL/D",
  "Engineering Studies": "Engi", "Software Engineering": "Software", "Enterprise Computing": "Ent Comp",
  "Software Design and Development": "SDD", "Information Processes and Technology": "IPT", "Design and Technology": "D&T",
  "Industrial Technology": "Ind Tech", "Textiles and Design": "Textiles", "Food Technology": "Food Tech", "Agriculture": "Ag",
  "Business Studies": "Business", "Economics": "Eco", "Legal Studies": "Legal", "Modern History": "Modern", "Ancient History": "Ancient",
  "History Extension": "Hist Ext", "History": "Hist", "Geography": "Geo", "Society and Culture": "SAC",
  "Studies of Religion": "SOR", "Studies of Religion I": "SOR 1", "Studies of Religion II": "SOR 2",
  "Visual Arts": "Art", "Visual Design": "Vis Design", "Photography, Video and Digital Imaging": "PVDI", "Music": "Music",
  "Music 1": "Music 1", "Music 2": "Music 2", "Music Extension": "Music Ext", "Drama": "Drama", "Dance": "Dance",
  "Personal Development, Health and Physical Education": "PDHPE", "PDHPE": "PDHPE", "Health and Movement Science": "HMS",
  "Sport, Lifestyle and Recreation": "SLR", "Community and Family Studies": "CAFS", "Physical Activity and Sports Studies": "PASS",
  "French Continuers": "French", "French Beginners": "French Beg", "Japanese Continuers": "Japanese", "Japanese Beginners": "Japanese Beg",
  "Chinese Continuers": "Chinese", "Chinese Beginners": "Chinese Beg", "Spanish Beginners": "Spanish Beg", "Italian Continuers": "Italian",
  "German Continuers": "German", "Latin Continuers": "Latin", "Commerce": "Commerce", "iSTEM": "iSTEM"
};
let shortOwn = {};            // a moderator's changes, read with the settings below
/* Subject groups (16 December 2026, the owner: "maths should be together, sciences together"): cards list subjects by
   group, in this order. A subject's group comes from its name (groupRule, the same on the pages); a moderator can move one
   ("subject_group" as JSON { "<full name>": "<group>" }). */
export const SUBJECT_GROUPS = ["English", "Maths", "Science", "Technology", "HSIE", "Languages", "Arts", "PDHPE", "Other"];
export const groupRule = name => {
  const n = String(name || "").toLowerCase();
  if (/\bmath|\bmaths\b/.test(n)) return "Maths";
  if (/english|\beal\b/.test(n)) return "English";
  if (/pdhpe|health|sport|physical activity|physical education|community and family|\bcafs\b|\bpass\b/.test(n)) return "PDHPE";
  if (/\bphysics\b|chemistry|biology|science|investigating|earth and/.test(n)) return "Science";
  if (/visual|\bart\b|arts\b|music|drama|dance|photograph/.test(n)) return "Arts";
  if (/engineer|software|technolog|comput|design|industrial|textile|food|agricult|istem|\bipt\b|\bsdd\b/.test(n)) return "Technology";
  if (/history|geograph|business|legal|econom|commerce|society|religion|aboriginal|\bsor\b/.test(n)) return "HSIE";
  if (/french|japanese|chinese|spanish|italian|german|latin|indonesian|korean|continuers|beginners/.test(n)) return "Languages";
  return "Other";
};
let groupOwn = {};
const cleanGroups = raw => {
  let o = {}; try { o = JSON.parse(String(raw || "{}")); } catch { return {}; }
  const out = {};
  if (o && typeof o === "object") for (const [k, v] of Object.entries(o).slice(0, 300)) {
    const name = String(k).replace(/\s+/g, " ").trim().slice(0, 80);
    if (name && SUBJECT_GROUPS.includes(v)) out[name] = v;
  }
  return out;
};
const cleanShorts = raw => {
  let o = {}; try { o = JSON.parse(String(raw || "{}")); } catch { return {}; }
  const out = {};
  if (o && typeof o === "object") for (const [k, v] of Object.entries(o).slice(0, 300)) {
    const name = String(k).replace(/\s+/g, " ").trim().slice(0, 80), short = String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
    if (name) out[name] = short;          // (an empty short: put back the default)
  }
  return out;
};
/* the names as they are now: the defaults with a moderator's changes over them */
export async function subjectShorts() {
  await siteSettings();
  const out = { ...SUBJECT_SHORT };
  for (const [k, v] of Object.entries(shortOwn)) if (v) out[k] = v; else delete out[k];
  return out;
}
export async function subjectShortsOwn() { forgetSiteSettings(); await siteSettings(); return { ...shortOwn }; }
/* every subject the site knows (the defaults and any a moderator added) with its group, a moderator's move over the rule */
export async function subjectGroups() {
  await siteSettings();
  const out = {};
  for (const k of new Set([...Object.keys(SUBJECT_SHORT), ...Object.keys(shortOwn), ...Object.keys(groupOwn)])) out[k] = groupOwn[k] || groupRule(k);
  return out;
}
export async function subjectGroupsOwn() { await siteSettings(); return { ...groupOwn }; }
/* save a moderator's groups: { "<full name>": "<group>" }; the group its name gives drops the change */
export async function setSubjectGroups(map) {
  const clean = cleanGroups(JSON.stringify(map || {})), out = {};
  for (const [k, v] of Object.entries(clean)) if (v !== groupRule(k)) out[k] = v;
  return setSiteSetting("subject_group", JSON.stringify(out));
}
/* save a moderator's changes: { "<full name>": "<short>" }; an empty short (or the default) drops the change */
export async function setSubjectShorts(map) {
  const clean = cleanShorts(JSON.stringify(map || {})), out = {};
  for (const [k, v] of Object.entries(clean)) if (v && v !== SUBJECT_SHORT[k]) out[k] = v;
  return setSiteSetting("subject_short", JSON.stringify(out));
}

const TTL = 60_000;          // a warm function instance re-reads at most once a minute
/* hiddenGames: game ids taken off the games page (and out of ?play= links) for everyone */
const DEFAULTS = { weeklyBoards: true, hiddenGames: ["jim"] };   // Jim stays off until a moderator turns it on
let cache = null, cachedAt = 0;
let bans = new Map();         // email → Set of game ids (kept as it was if a read fails)

/* the games a moderator can ban someone from: the ones whose results the server records */
export const BAN_GAMES = ["snake", "g2048", "typing", "react", "tetris", "hkmj", "chain", "oddone", "classroom",
  "dailyguess", "whose", "quartets", "fours", "jimall"];
/* (doodle: no drawing, voting or reporting in the weekly doodle; bracket: no voting in the weekly bracket. api/_extra.js) */
export const BAN_EXTRA = [{ id: "poll", name: "Polls" }, { id: "suggest", name: "Poll suggestions" },
  { id: "doodle", name: "Doodle" }, { id: "bracket", name: "Bracket" }];
const EXTRA = new Set(BAN_EXTRA.map(x => x.id));
const BAN_OK = new Set([...BAN_GAMES, ...EXTRA, "*"]);
const covers = (b, what) => b.g.has(what) || (b.g.has("*") && !EXTRA.has(what));     // "*" is every game, not the polls
const EMAIL = /^[^@\s,"]+@[^@\s,"]+\.[^@\s,"]+$/;
function parseBans(raw) {
  const out = new Map();
  let o = null;
  try { o = JSON.parse(String(raw || "{}")); } catch { return out; }
  if (!o || typeof o !== "object") return out;
  for (const [email, v] of Object.entries(o)) {
    const e = String(email).toLowerCase(), g = (v && Array.isArray(v.g) ? v.g : []).map(String).filter(x => BAN_OK.has(x));
    if (EMAIL.test(e) && g.length) out.set(e, { g: new Set(g), at: v && v.at ? String(v.at) : null });
  }
  return out;
}

export async function siteSettings() {
  if (!db) return { ...DEFAULTS, hiddenGames: [...DEFAULTS.hiddenGames] };
  if (cache && Date.now() - cachedAt < TTL) return cache;
  try {
    const { data, error } = await db.from("site_setting").select("key, value").limit(100);
    if (error) throw new Error(error.message);
    const out = { ...DEFAULTS, hiddenGames: [...DEFAULTS.hiddenGames] };
    let nextBans = new Map();
    (data || []).forEach(r => {
      if (r.key === "weekly_boards") out.weeklyBoards = String(r.value) !== "off";
      if (r.key === "hidden_games") out.hiddenGames = String(r.value).split(",").map(s => s.trim()).filter(s => /^[a-z0-9]{1,24}$/.test(s));
      if (r.key === "game_bans") nextBans = parseBans(r.value);
      if (r.key === "subject_short") shortOwn = cleanShorts(r.value);
      if (r.key === "subject_group") groupOwn = cleanGroups(r.value);
    });
    cache = out; bans = nextBans;
  } catch (e) {
    if (!cache) console.warn("site settings unavailable, using defaults:", e.message);
    cache = { ...DEFAULTS, hiddenGames: [...DEFAULTS.hiddenGames] };
  }
  cachedAt = Date.now();
  return cache;
}

/* ── game bans ── (read with the settings above, so they cost no extra trip to the database) */
const banOf = async email => { await siteSettings(); return bans.get(String(email || "").trim().toLowerCase()); };
/* is this person banned from this game? */
export async function isBanned(email, game) {
  if (!email) return false;
  const b = await banOf(email);
  return !!b && covers(b, game);
}
/* the games this person is banned from (for their own pages) */
export async function bannedFrom(email) {
  const b = await banOf(email);
  return b ? [...b.g] : [];
}
/* everyone banned from this game, to leave off its boards */
export async function bannedIn(game) {
  await siteSettings();
  const out = new Set();
  for (const [e, b] of bans) if (covers(b, game)) out.add(e);
  return out;
}
/* the whole list, for the moderator page */
export async function banList() {
  forgetSiteSettings(); await siteSettings();
  return [...bans].map(([email, b]) => ({ email, games: [...b.g], at: b.at }));
}
/* set one person's bans (an empty list lifts them). Re-reads the row first, so two moderators
   saving one after the other don't undo each other. Returns an error message, or null. */
export async function setBans(email, games) {
  const e = String(email || "").trim().toLowerCase();
  if (!EMAIL.test(e)) return "That isn't an email address.";
  const g = [...new Set((games || []).map(String))];
  if (!g.every(x => BAN_OK.has(x))) return "Unknown game.";
  if (!db) return "The database is not configured on the server.";
  const { data, error } = await db.from("site_setting").select("value").eq("key", "game_bans").maybeSingle();
  if (error) return error.message;
  const all = parseBans(data && data.value);
  if (all.size >= 500 && !all.has(e) && g.length) return "That's too many bans.";
  if (g.length) all.set(e, { g: new Set(g.includes("*") ? ["*", ...g.filter(x => EXTRA.has(x))] : g), at: new Date().toISOString() });
  else all.delete(e);
  const out = {};
  for (const [k, v] of all) out[k] = { g: [...v.g], at: v.at };
  return setSiteSetting("game_bans", JSON.stringify(out));
}

/* write one setting. Returns an error message, or null when it saved. */
export async function setSiteSetting(key, value) {
  if (!db) return "The database is not configured on the server.";
  const { error } = await db.from("site_setting")
    .upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) return error.message;
  forgetSiteSettings();
  return null;
}

export function forgetSiteSettings() { cache = null; cachedAt = 0; }
