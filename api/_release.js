/* When MSC Unofficial 2026 comes out (the owner, 15 December 2026): Thursday 17 December, 07:00 in Sydney. Before this only moderators get
   the story (and so the badge at the end of it). home.html and mahjong.js carry the same instant. */
export const WRAP_RELEASE = Date.parse("2026-12-17T07:00:00+11:00");

/* A 2026 badge only counts if it was accepted on or after the release (the owner, 15 December 2026: moderators try the story and the badge before, and
   "the badges are removed on Thursday so we can experience it as everyone else would"). earnedAt is when it was accepted (ms). One with no earnedAt, or from
   before the release, is set aside from the release on: the card still holds it (nothing is deleted; the next save of the card leaves it out), it just isn't
   shown, offered as earned or counted, so a moderator goes through the story and accepts it like anyone else. Before the release everything counts. */
export const badgeLive = earnedAt => Date.now() < WRAP_RELEASE || Number(earnedAt) >= WRAP_RELEASE;
