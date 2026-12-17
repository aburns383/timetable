# Beta design rules

These are the design rules for the website beta (`/beta/`). Read this file before you change a beta page, and follow it on every page.
Add to it when the owner gives a new rule.

## Scope

- Change only the beta (`beta/`) unless the owner asks for the main site too. The server code (`api/`) is shared: a change there must not break the main site.
- The beta is its own website. It has no page footer.

## Look

- Clean, calm and Apple-like. Use Apple's names and patterns where they exist (for example, Light, Auto and Dark for the appearance).
- Each section has its own soft colour (`--sc1` to `--sc6`, mixed with `--paper` by `--gamt` or `--tint`). The colour tells the sections apart, so:
  - Sections have no name labels.
  - There are no lines between options.
  - There are no dots or other marks for identification. A change of colour is enough.
- Use colour with care. Not too much blue or green on one page.
- "More opaque" does not mean "solid": make a tint stronger, not a full block of colour.
- Controls in a section take that section's colour (switches, chosen buttons, links).
- Use the names that the main site already uses for settings (for example, the room settings are Full, New and Legacy). Do not show only an example.

## Size and space

- One corner size for boxes: 18px. One gap between boxes: 16px. The space above and below a thing is equal.
- In CSS columns, make the gap under a box with padding, not margin. The browser drops a margin at the foot of a column.
- Settings, editors and panels fit on one screen with no scrolling (check at 1280×800). When a thing does not fit, add a column or make it more compact. Do not add a scroll bar.
- Text is never cut off with "…". A box grows to fit its text.
- When a card needs more room, make it wider first (two cells wide), and only then taller. Text runs on across better than down.
- A page is at least one screen tall (`min-height:100dvh`). The modules (the tiles to the other pages) are under it, a short scroll away.

## Text

- Sentence case for all headings, labels and buttons ("Send a suggestion", not "Send a Suggestion"). Names of things in other products keep their own capitals (for example, Compass's "Sync My Schedule").
- Labels are short. Do not add hint lines that only repeat the label.
- Small things stay small. For example, What's new, Send a suggestion and About are links in the bar at the bottom of Settings, not large sections.

## Empty and missing things

- An empty slot gets a clear stand-in with a word, in the same shape as a real one: "Empty", "Free", "Holiday", "No classes".
- Data that can be missing (for example, a subject not on the timetable) can be added by hand.
- What comes from the timetable just shows: a switch shows or hides it, with no extra buttons. Only things added by hand get options (such as ✕ to remove).
- Long names get short ones where space is tight (subjects: Physics → Phy, Mathematics Extension 2 → Maths Ext 2), with the full name on hover. Moderators can change the subject short names on the moderator page.
- Don't say what is already clear: a card's subjects in the person's own year group have no "Year 12" label; only a different year is labelled.
- A list of things on a coloured card (such as subjects) goes in a white box, each item a small bubble in its own colour (no square in front), so it reads the same on any card colour.
- Basic information comes first and on the left (on a Networking card: name, About, then age, birthday and email, then accounts). Secondary information (subjects, interests, what they are looking for) goes on the right.
- Fewer buttons: the thing itself is the link (a person's name opens their timetable, a birthday opens that day on the calendar). Do not link what nobody wants to open by accident (no email links).
- Related things sit together: subjects are listed by group (English, Maths, Science, Technology, HSIE, Languages, Arts, PDHPE, Other). Moderators can move a subject to another group.
- A box behind small items on a coloured card uses the same light, see-through colour as the account buttons, and fills the column's width.
- Your own things open by clicking them (your own Networking card opens its editor): no separate Edit button.
- A zoomed picture is a real image: right-click gives the usual copy and save menu.
- Things only some people can use (the Moderator link in Settings) show only for them. The server still checks every action.
- A button that can't be undone (Dismiss, Lift a ban, Send) asks once more: "Tap again". No browser pop-ups.
- A pop-up panel (the Mahjong score calculator) grows out of the button that opened it and shrinks back into it. Esc or a click outside closes it.
- A list item with more detail opens in place, under itself. The page does not jump.
- Do not show the same information twice: the Mahjong History list was removed, because hovering the graph and the timeline already show each game.
- Pages that share a main-site feature use the same main-site file (mahjong.js), not a copy, so both sites show the same thing.
- Looking back in time is a slider (the Mahjong timeline under the graph). Pulled back, the page shows that moment and hides what can't be changed then; Now brings it back.
- Sliders look like Apple's: a thin track, the part behind the knob filled, a white round knob with a soft shadow. They move smoothly (no steps) and settle on the nearest value when let go.
- Nothing changes size while you use it: text that changes sits in a fixed space (two lines if needed), and a button that is sometimes not needed is made invisible, not removed.
- Colours that stand for people must be easy to tell apart. No two near the same hue and brightness.
- Year groups move up when Term 3 ends: in Term 4 the Year 11s are already Year 12 (Year 11 is three terms long).

## Motion

- Motion is smooth and short (about 0.2 to 0.35 s, ease-out).
- A thing that opens grows from where it was, and shrinks back to the same place when it closes (pictures and cards in Networking).
- Close with a click outside, a close button or Esc.
- Respect `prefers-reduced-motion`.
- Moving between pages is one short crossfade.

## Pages and navigation

- Top bar: the page title on the left; Settings and Home on the right. Home goes to the timetable (`/beta/`).
- Modules under each page: Calendar, Networking, Free periods, Mahjong club and Main site (5 in a row; 2 in a row on a phone, Main site the full width). There is no Timetable tile.
- Settings opens on every page (`site.js`). Its bottom bar holds small links (What's new, Send a suggestion, About), and more can be added there.
- About, What's new and Send a suggestion are one page (`about.html`) with two tabs: What's new with the suggestion box beside it, and About.

## Settings and data

- A setting is saved to the account and synced to every device: add its key to `KEYS` in `sync.js`.
- Private data is removed on the server before others get it, not only hidden on the page.
- Pictures are kept as files on the site, not as links to other websites (links show viewers' internet addresses to those websites).

## How to work

- Test each change in the preview (at 1280×800 for no-scroll checks), with fake data when there is no real data.
- Commit and push after each change, then check that the live site serves it.

## Wrapped is a story, not a page (17 December 2026)
- MSCU Mahjong club Wrapped (`/mjwrapped.js`) is the same on the main site and the beta: one shared file, its own look in every theme.
- No "AI styling": no gradients, glows, shines, emoji decoration, pulsing text, coloured strips on box edges or jokey filler lines. Flat colours, 18px corners, 16px gaps, plain short text. A person's colour fills their box.
- One figure a slide, big. Slides move on by themselves; tap right for next, left for back, hold to pause.
- Personal first: match the signed-in name to a player; only ask "Which player are you?" if that fails.
- Show movement where the data has it: the year plays as a race, people go up and down.
- The top three get medals (gold, silver, bronze) wherever their place shows.
- End on a card made to be screenshotted.
- Ties are shared: when people are exactly tied for first (the biggest hand, an award, your nemesis), all of them are named. Never pick one at random, and do not add a second place.
