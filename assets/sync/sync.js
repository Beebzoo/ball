/* BALL 4 · ONE SAVE ON EVERY PHONE: the phone side.
   _plans/leagues-signup-sync.md §3 (Martijn, 2 Nov 2026: "is it possible that if you sign up then whichever device you
   use and login it has the exact data?"); every key and its rule: _plans/sync.md; the server: 019_sync.sql.

   Loaded by index.html (syncNeed) once this phone has a club that syncs: acctBoot with the server up, a sign-in, or a
   phone that synced before (so a change made offline is noticed from the first second). Never for a guest without a
   club (the plan's decision 4: a guest's save is the phone). A plain script with plain globals, like push.js.

   THE SHAPE
     - SYNC_KEYS: the localStorage keys that follow you, each with its merge rule. Everything else stays on the phone
       (SYNC_NEVER says why for each). The rules are pure (syncMerge) and exported for sync-test.js.
     - PUSH: one wrapper round localStorage.setItem notices a whitelisted key changing; two seconds after the last
       change (and never more than once in 30 seconds) the changed keys go up (state_push), each with the rev this
       phone last saw, so a write from another phone in between comes back as a conflict, is merged and goes up again.
       On pagehide or the tab hiding they go at once (keepalive). Offline they wait: the record ball4-sync keeps which
       keys changed, when, and the rev and hash of what the server has, and is itself never synced.
     - PULL: at boot, at a sign-in, and when the tab comes back after ten minutes: the rows newer than this phone's
       rev (all of them on a new phone). Each is merged into the phone with its rule; where the merge differs from the
       server's copy it goes back up. Merging waits for a front screen: never in the middle of a match or a game.
     - What the server already keeps comes down too (syncTakeProfile): the Daily streak, Daily wins, titles, the club,
       the favourites. XP, rating and placement come down in acctTake, as before. */

/* ---------- the limits, as 019 sets them (sync-test.js compares) ---------- */
const SYNC_LIMITS = { value: 65536, user: 1048576, pushes: 120, rows: 100 };
const SYNC_REC = "ball4-sync";        // {uid, rev, keys: {k: [rev, hash]}, t: {k: ms}, dirty: [k]}: this phone's own
const SYNC_ROOM = 60000;              // what one value may take on the way up (019 allows 64 KB)
let SYNC_DEBOUNCE = 2000, SYNC_GAP = 30000, SYNC_AWAY = 600000, SYNC_WATCH = 4000, SYNC_CALM_EVERY = 2500;   // a test sets them low

/* ---------- the rules ---------- */
const SYNC_MAX = { r: "max" }, SYNC_MIN = { r: "min" }, SYNC_OR = { r: "or" }, SYNC_LATEST = { r: "latest" }, SYNC_LOCAL = { r: "local" };
const syncU = o => Object.assign({ r: "union" }, o || {});                 // sets: arrays (by value or by id) and {k: x} maps
const syncK = each => ({ r: "keys", each });                               // a map whose entries merge with one rule
const syncF = (f, groups) => ({ r: "fields", f: f || {}, groups: groups || [] });   // per field; a group moves together
const syncD = o => Object.assign({ r: "days" }, o);                       // a day's record, or a dictionary of days
const syncS = o => Object.assign({ r: "streak", n: "played", last: "last" }, o || {});
const syncP = by => ({ r: "pick", by });                                   // the better of two, by SYNC_BETTER[by]
const SYNC_GAME = extra => syncF(Object.assign({ played: SYNC_MAX, won: SYNC_MAX, best: SYNC_MAX, "*": SYNC_LATEST }, extra || {}));

/* the sports' records: { best, plays, last, when } */
const SYNC_SPORT_REC = syncF({ best: SYNC_MAX, plays: SYNC_MAX, "*": SYNC_LATEST });
/* what goes up of a sport's long value, trimmed until it fits (SYNC_ROOM); the phone keeps all of it.
   DART's progress: the darts of each match (the heat map) go first, the newest 20 matches a player keeping theirs, then
   all of them, then the oldest matches. RACKET's log: the oldest matches. A dictionary of days: the oldest days */
function syncFitDartProgress(v){
  if(!syncObj(v) || !syncObj(v.p) || syncBytes(JSON.stringify(v)) <= SYNC_ROOM) return v;
  const o = JSON.parse(JSON.stringify(v)), logs = Object.values(o.p).filter(p => syncObj(p) && Array.isArray(p.log)).map(p => p.log);
  const fits = () => syncBytes(JSON.stringify(o)) <= SYNC_ROOM, at = e => +(e && e.t) || 0;
  for(const keep of [20, 0]){
    if(fits()) return o;
    for(const L of logs) L.slice().sort((a, b) => at(b) - at(a)).slice(keep).forEach(e => { if(e) delete e.h; });
  }
  while(!fits() && logs.some(L => L.length)){
    for(const L of logs){ L.sort((a, b) => at(a) - at(b)); L.splice(0, Math.max(1, Math.ceil(L.length / 10))); }
  }
  return o;
}
function syncFitLog(field){
  return v => {
    if(!syncObj(v) || !Array.isArray(v[field]) || syncBytes(JSON.stringify(v)) <= SYNC_ROOM) return v;
    let L = v[field].slice().sort((a, b) => (+(a && a.t) || 0) - (+(b && b.t) || 0));
    const out = () => Object.assign({}, v, { [field]: L });
    while(L.length && syncBytes(JSON.stringify(out())) > SYNC_ROOM) L = L.slice(Math.max(1, Math.ceil(L.length / 10)));
    return out();
  };
}
function syncFitDays(field, room){
  room = room || SYNC_ROOM;
  return v => {
    if(!syncObj(v) || !syncObj(v[field]) || syncBytes(JSON.stringify(v)) <= room) return v;
    const o = Object.assign({}, v, { [field]: {} });
    for(const p of Object.keys(v[field])) o[field][p] = syncObj(v[field][p]) ? Object.assign({}, v[field][p]) : v[field][p];
    while(syncBytes(JSON.stringify(o)) > room){
      let cut = 0;
      for(const p of Object.keys(o[field])){
        const d = o[field][p]; if(!syncObj(d)) continue;
        const ks = Object.keys(d).sort((a, b) => (syncDayNum(a) ?? 0) - (syncDayNum(b) ?? 0));
        for(const k of ks.slice(0, Math.max(1, Math.ceil(ks.length / 10)))){ delete d[k]; cut++; }
      }
      if(!cut) break;
    }
    return o;
  };
}

/* RACKET's dailies: a dictionary of days at the top ({ "2026-12-06": { player: entry } }), the oldest days go first */
function syncFitDayMap(room){
  room = room || SYNC_ROOM;
  return v => {
    if(!syncObj(v) || syncBytes(JSON.stringify(v)) <= room) return v;
    let ks = Object.keys(v).sort((a, b) => (syncDayNum(a) ?? 0) - (syncDayNum(b) ?? 0));
    const out = () => { const o = {}; for(const k of ks) o[k] = v[k]; return o; };
    while(ks.length && syncBytes(JSON.stringify(out())) > room) ks = ks.slice(Math.max(1, Math.ceil(ks.length / 10)));
    return out();
  };
}
/* a dictionary of days one level further down, per player ({ p: { player: { days: { "2026-12-06": entry } } } }: DART's
   Timeline): the oldest days of every player go first, the rest of the value stays whole */
function syncFitPlayerDays(sub, room){
  room = room || SYNC_ROOM;
  return v => {
    if(!syncObj(v) || !syncObj(v.p) || syncBytes(JSON.stringify(v)) <= room) return v;
    const o = Object.assign({}, v, { p: {} });
    for(const pl of Object.keys(v.p)){
      const x = v.p[pl];
      o.p[pl] = syncObj(x) && syncObj(x[sub]) ? Object.assign({}, x, { [sub]: Object.assign({}, x[sub]) }) : x;
    }
    while(syncBytes(JSON.stringify(o)) > room){
      let cut = 0;
      for(const pl of Object.keys(o.p)){
        const d = syncObj(o.p[pl]) && o.p[pl][sub]; if(!syncObj(d)) continue;
        const ks = Object.keys(d).sort((a, b) => (syncDayNum(a) ?? 0) - (syncDayNum(b) ?? 0));
        for(const k of ks.slice(0, Math.max(1, Math.ceil(ks.length / 10)))){ delete d[k]; cut++; }
      }
      if(!cut) break;
    }
    return o;
  };
}
/* the sports' second dailies (rounds 3-6: DART's Guess the darter and Timeline, RACKET's Tiebreak of the day, Guess the
   player and Tennis grid) go up as their newest months, so the sports together stay a small part of the player's 1 MB; what matters
   on the next phone is that a day played on one is spent on the other. The phone keeps every day */
const SYNC_ROOM_DAYS = 16000;

/* EVERY KEY THAT FOLLOWS YOU (the table with what each holds is _plans/sync.md). raw: a plain string, not JSON.
   fit: how a long value is trimmed on the way up (the phone keeps all of it). */
const SYNC_KEYS = {
  /* progression (progBlank in index.html): XP, rating, titles, the locker */
  "ball4-prog": { rule: syncF({
      v: SYNC_MAX, xp: SYNC_MAX, hist: syncU({ id: "t", sort: "t", cap: 60 }), topics: syncK(syncP("n")), titles: SYNC_MAX,
      title: SYNC_LATEST, freeze: syncP("week"), lastDay: SYNC_MAX, wins: SYNC_MAX, dailyWins: SYNC_MAX, matches: SYNC_MAX,
      rankUps: SYNC_MAX, detective: SYNC_MAX, bestStreak: SYNC_MAX, hardWins: SYNC_MAX, moments: SYNC_LOCAL, migrated: SYNC_OR,
      since: SYNC_MIN, scarves: syncK(SYNC_MIN), trophies: syncK({ r: "trophy" }), pennant: SYNC_LATEST, colours: SYNC_LATEST,
      wall: SYNC_LATEST, unrated: syncU(), pending: SYNC_LOCAL, ptsDay: syncP("day"), weekWins: syncU({ sort: true, cap: 10 }),
      synced: SYNC_LOCAL, cupWon: SYNC_OR, snow: syncP("year"),
      /* bridge v2: the sport games already counted for the level, by id (both phones'), and the day's sport XP so far */
      sportIds: syncU({ cap: 400 }), sportDay: syncP("day"), "*": SYNC_LATEST },
    [{ keys: ["rating", "rated", "shield", "shieldFloor"], rule: syncP("rated") }]) },
  /* the Daily Ball, its streak, the album, the Cup (MINE_BLANK) */
  "ball4-mine": { fit: "mine", rule: syncF({
      v: SYNC_MAX,
      daily: syncD({ one: "date", same: syncP("ladder"), carry: { spent: syncU() } }),
      shoot: syncD({ one: "date", same: syncP("shootout") }),
      streak: syncS({ also: [["half", "lastHalf"]] }),
      album: syncF({ books: syncK(syncF({ have: SYNC_MAX, foils: syncU(), seen: syncU(), done: SYNC_OR, "*": SYNC_LATEST })),
        packs: SYNC_MAX, swaps: SYNC_MAX, "*": SYNC_LATEST }),
      cups: syncU({ id: "ts", sort: "ts", cap: 40 }),
      "*": SYNC_LATEST }) },
  "ball4-best": { rule: SYNC_MAX },
  "ball4-record": { rule: SYNC_MAX },
  "ball4-three": { rule: syncS({ n: "streak" }) },
  /* today's answer to the Daily's club question: the newer day's, the counts from either phone */
  "ball4-daily-club": { rule: syncD({ one: "day", carry: { n: SYNC_MAX, right: SYNC_MAX } }) },
  "ball4-gtp": { rule: syncF({ played: SYNC_MAX, wins: SYNC_MAX, "*": SYNC_LATEST }, [
      { keys: ["day", "guesses", "done", "won", "xp"], rule: syncD({ one: "day", same: syncP("gtp") }) },
      { keys: ["streak", "last"], rule: syncS({ n: "streak" }) }]) },
  /* the women's Guess the player (10 Dec 2026): her own day, streak and counters, the same rule */
  "ball4-gtp-w": { rule: syncF({ played: SYNC_MAX, wins: SYNC_MAX, "*": SYNC_LATEST }, [
      { keys: ["day", "guesses", "done", "won", "xp"], rule: syncD({ one: "day", same: syncP("gtp") }) },
      { keys: ["streak", "last"], rule: syncS({ n: "streak" }) }]) },
  "ball4-lists": { rule: syncF({ best: syncK(syncP("list")), streak: syncS(), golds: SYNC_MAX,
      daily: syncD({ one: "day", same: syncF({ all: syncP("entry"), top10: syncP("entry"), "*": SYNC_LATEST }) }), "*": SYNC_LATEST }) },
  "ball4-seen": { rule: syncU() },
  "ball4-seen-games": { rule: syncU() },
  "ball4-quiz-history-v1": { rule: syncU({ id: "id", sort: "ts", cap: 300 }), fit: "list" },
  /* Your games (playLog in index.html): every finished game once, by its id, newest first; the newest thousand stay, and the
     newest that fit 64 KB go up (the phone keeps all of them) */
  "ball4-plays": { rule: syncU({ id: "id", sort: "at", desc: true, cap: 1000 }), fit: "newest" },
  "ball4-pl-seen": { rule: syncU({ cap: 400 }) },
  /* the Matchday Quiz, a result per round by card id: the first finished one stands, the newest rounds are kept */
  "ball4-pl-quiz": { rule: syncU({ each: syncP("quiz"), cap: 300 }) },
  "ball4-theme": { rule: syncF({ seen: syncU(), unlocked: syncU(), "*": SYNC_LATEST }) },
  "ball4-feel": { rule: syncF({ low: SYNC_LOCAL, n: SYNC_MAX, asked: SYNC_OR, "*": SYNC_LATEST }) },
  "ball4-tt": { rule: SYNC_GAME() },
  /* Turf: played and won, the guided first game done on any phone, the boards dealt lately */
  "ball4-turf": { rule: SYNC_GAME({ tut: SYNC_OR }) },
  "ball4-gw": { rule: SYNC_GAME({ matches: SYNC_MAX, mwon: SYNC_MAX }) },
  /* the cases seen lately, per level, are a recency list the game trims to 60: the newer list (a union would undo the trim) */
  "ball4-dd": { rule: SYNC_GAME({ seen: syncK(SYNC_LATEST) }) },
  "ball4-lb": { rule: SYNC_GAME() },
  "ball4-yr": { rule: SYNC_GAME() },
  /* fix/today's modes for friends (Shootout with a mate, Guess the player's Head to head, The Lists' One name each): how
     many, the names, the games played, as Letter Box's and Year's names follow you */
  "ball4-dsmate": { rule: SYNC_GAME() },
  "ball4-gtph": { rule: SYNC_GAME() },
  "ball4-lists-each": { rule: SYNC_GAME() },
  /* Club Expert: a pass is never lost. Days and the ids of passed tests are unions, a day both phones passed keeps the better
     score, and the medal the earlier date. seen (questions of failed tests, tried last) is only a preference: this phone's */
  "ball4-expert": { rule: syncF({ v: SYNC_MAX, seen: SYNC_LOCAL, "*": SYNC_LATEST,
      clubs: syncK(syncF({ days: syncU({ each: SYNC_MAX }), used: syncU({ sort: true }), medal: SYNC_MIN, "*": SYNC_LATEST })) }) },
  /* Transfer Trail: a best is never lost and runs only count up; seen (who you've met lately) is long and only a preference: this phone's */
  "ball4-trail": { rule: syncF({ v: SYNC_MAX, best: syncK(SYNC_MAX), runs: syncK(SYNC_MAX), seen: SYNC_LOCAL, "*": SYNC_LATEST }) },
  /* Where did they finish? and Guess the table (assets/tables): a best per game and level is never lost and rounds only count up; seen (the seasons met lately) is only a preference: this phone's */
  "ball4-tables": { rule: syncF({ v: SYNC_MAX, best: syncK(SYNC_MAX), runs: syncK(SYNC_MAX), seen: SYNC_LOCAL, "*": SYNC_LATEST }) },
  /* Season mode: a finished season is never lost, done is a union by its id. Of two runs, the newer run, then the one further on */
  "ball4-season": { rule: syncF({ v: SYNC_MAX, done: syncU({ id: "id", sort: "t" }), run: syncP("season"), "*": SYNC_LATEST }) },
  /* Derby Duel: "Sanne leads 3–1" follows you, a pair at a time, and a win is never lost; seen (what a pair has met) is long and only a preference: this phone's */
  "ball4-derby": { rule: syncF({ v: SYNC_MAX, seen: SYNC_LOCAL, "*": SYNC_LATEST,
      pairs: syncK(syncF({ wa: SYNC_MAX, wb: SYNC_MAX, d: SYNC_MAX, t: SYNC_MAX, "*": SYNC_LATEST })) }) },
  /* Time Machine: per route and level, the most right, the furthest year and the trips home and in all are never lost. seen (the questions of
     the last twenty trips or so, tried last) is long and only a preference: this phone's */
  "ball4-tm": { rule: syncF({ v: SYNC_MAX, best: syncK(SYNC_MAX), far: syncK(SYNC_MAX), home: syncK(SYNC_MAX), runs: syncK(SYNC_MAX), seen: SYNC_LOCAL, "*": SYNC_LATEST }) },
  /* World Tour: a won stamp is never lost. stamps and visas are unions by country and region; a stamp both phones won keeps the earlier date and
     the better score, a visa and the title the earlier date. seen (the questions met lately, tried last) is only a preference: this phone's */
  "ball4-tour": { rule: syncF({ v: SYNC_MAX, seen: SYNC_LOCAL, "*": SYNC_LATEST,
      stamps: syncU({ each: syncF({ t: SYNC_MIN, n: SYNC_MAX, "*": SYNC_LATEST }) }), visas: syncU({ each: SYNC_MIN }), title: SYNC_MIN,
      best: syncK(SYNC_MAX), runs: syncK(SYNC_MAX), total: SYNC_MAX }) },
  /* the Euregio Zone: a won ground is never lost and keeps its first date, on each club's own road; the best out of ten can only rise and the quizzes add up. games is
     every finished game, kept by its id, so a second phone can't give you a third game today. seen (the questions met lately, tried last) is only a preference, and out is what this phone still has to send, so both are this phone's */
  "ball4-euregio": { rule: syncF({ v: SYNC_MAX, best: SYNC_MAX, runs: SYNC_MAX, seen: SYNC_LOCAL, out: SYNC_LOCAL, "*": SYNC_LATEST,
      roads: syncK(syncU({ each: syncF({ t: SYNC_MIN, "*": SYNC_LATEST }) })), games: syncU({ id: "id", sort: "day", cap: 400 }) }) },
  "ball4-cele": { rule: SYNC_LATEST },
  "ball4-hilo": { rule: SYNC_LATEST },
  "ball4-simple": { rule: SYNC_LATEST },
  "ball4-party": { rule: SYNC_LATEST },
  "ball4-names": { rule: SYNC_LATEST },
  "ball4-us": { rule: SYNC_LATEST },
  "ball4-mc-pins": { rule: SYNC_LATEST },
  "ball4-mc-club": { rule: SYNC_LATEST },
  "ball4-answer": { raw: true, rule: SYNC_LATEST },
  "ball4-cup-ans": { raw: true, rule: SYNC_LATEST },   // the Cup's own answer mode, asked before a run (fix round)
  "ball4-mute": { raw: true, rule: SYNC_LATEST },
  "ball4-tackle": { raw: true, rule: SYNC_LATEST },
  "ball4-h2h-flat": { raw: true, rule: SYNC_LATEST },
  "ball4-ai": { raw: true, rule: SYNC_LATEST },
  "ball4-ai-level": { raw: true, rule: SYNC_LATEST },
  "ball4-ai-tempo": { raw: true, rule: SYNC_LATEST },
  "ball4-mp-name": { raw: true, rule: SYNC_LATEST },
  /* the Language row (bridge v2): "en" or "nl", the newer pick */
  "ball4-lang": { raw: true, rule: SYNC_LATEST },
  "ball4-crew": { raw: true, rule: SYNC_LATEST },
  "ball4-first-match": { raw: true, rule: SYNC_LATEST },
  "ball4-lg-seg": { raw: true, rule: SYNC_LATEST },
  /* Matchday's own settings (fix round): the clock, the two names of a friend match, the last quick pairing */
  "ball4-h2-prefs": { rule: SYNC_LATEST },
  /* THE SPORTS (DART and RACKET in their frames; _plans/sports-bridge.md): their own keys under their own names on the
     phone, and under a ball4-x- name on the server, which takes ball4- names only (019; syncWire). A frame writes them
     in its own window, so this page hears of it from the storage event (syncInstall), not from its setItem. Records per
     player (rec[player][game]): the best and the count the higher, the last the newer. The match logs are joined by
     id, a match with its darts kept over the same match without (the phone's heat map outlives the cloud's trimmed
     copy); what goes up is trimmed to fit (syncFitDartProgress, syncFitLog, syncFitDays) and the phone keeps all of it */
  "dart.v1": { rule: syncF({ rec: syncK(syncK(SYNC_SPORT_REC)), "*": SYNC_LATEST }) },
  "dart.progress.v1": { fit: syncFitDartProgress, rule: syncF({ v: SYNC_MAX, "*": SYNC_LATEST,
      p: syncK(syncF({ xp: SYNC_MAX, gx: SYNC_MAX, gr: syncK(syncK(SYNC_MAX)), ach: syncU({ each: SYNC_MIN }), best: syncF({ leg: SYNC_MIN, "*": SYNC_MAX }), tot: SYNC_MAX, beat: SYNC_MAX,
        log: syncU({ id: "id", sort: "t", cap: 200, each: syncP("hits") }), "*": SYNC_LATEST })) }) },
  /* every day from both phones; a day both have (round 3: m, fin, the rotating games' fields, xg) the one whose go is over,
     then the one whose XP and log are given, so a go finished on one phone can't be thrown again on the other */
  "dart.daily.v1": { fit: syncFitDays("p"), rule: syncF({ p: syncK(syncD({ same: syncP("dartDay") })), "*": SYNC_LATEST }) },
  "dart.seen": { rule: syncU({ cap: 1500 }), fit: "list" },
  /* Guess the darter (round 3), { p: { player: { day: { s, g, done, won, lg, xg } } } }: every day from both phones; a day both
     have, the finished one, then the one with more guesses */
  "dart.guess.v1": { fit: syncFitDays("p", SYNC_ROOM_DAYS), rule: syncF({ p: syncK(syncD({ same: syncP("guesses") })), "*": SYNC_LATEST }) },
  /* Road to the Palace (round 4), { v, p: { player: { run, shelf: { t, best, runs, last } } } }: a title is never lost (joined by
     its run's id), the furthest round per field and the runs the higher; the run the newer one, the same run the one further on */
  "dart.palace.v1": { rule: syncF({ v: SYNC_MAX, "*": SYNC_LATEST,
      p: syncK(syncF({ run: syncP("run"), "*": SYNC_LATEST,
        shelf: syncF({ t: syncU({ id: "id", sort: "d" }), best: SYNC_MAX, runs: SYNC_MAX, "*": SYNC_LATEST }) })) }) },
  /* round 6. Top 10s, { p: { player: { best: { list: { f, n, m } }, golds, t } } }: per list the better medal, then more names
     found; golds the higher, t the newer. Timeline, { p: { player: { best, runs, days: { day: { s, n, g, done, xg } } } } }: the
     best run and the runs the higher, every day from both phones, a day both have the finished one (its XP given once).
     Netherlands v England, { p: { player: { w, l, d, best, side } } }: each count and the best the higher, the side the newer */
  "dart.lists.v1": { rule: syncF({ p: syncK(syncF({ best: syncK(syncP("medal")), golds: SYNC_MAX, t: SYNC_MAX, "*": SYNC_LATEST })), "*": SYNC_LATEST }) },
  "dart.timeline.v1": { fit: syncFitPlayerDays("days", SYNC_ROOM_DAYS), rule: syncF({ "*": SYNC_LATEST,
      p: syncK(syncF({ best: SYNC_MAX, runs: SYNC_MAX, days: syncD({ same: syncP("tday") }), "*": SYNC_LATEST })) }) },
  "dart.nleng.v1": { rule: syncF({ p: syncK(syncF({ w: SYNC_MAX, l: SYNC_MAX, d: SYNC_MAX, best: SYNC_MAX, "*": SYNC_LATEST })), "*": SYNC_LATEST }) },
  "dart.matchPref": { rule: SYNC_LATEST },
  "dart.framePref": { rule: SYNC_LATEST },
  "racket.v1": { fit: syncFitLog("log"), rule: syncF({ rec: syncK(syncK(SYNC_SPORT_REC)), log: syncU({ id: "t", sort: "t", cap: 300 }),
      daily: syncK(syncK(SYNC_LATEST)), "*": SYNC_LATEST }) },   // daily[date][player] = { ok, ms, id, left }: every day, a player's the newer write
  "racket.seen": { rule: syncU({ cap: 1500 }), fit: "list" },
  "racket.match": { rule: SYNC_LATEST },   // the setup's choices (round 5 added fview, teams, dfmt): the newer write
  /* rounds 3-6: { day: { player: entry } }, by day and player. Tiebreak of the day the newer t (a day played on one phone is spent
     on the other), Guess the player a finished day, then the longer list of guesses, the grid of the day the more guesses (n) */
  "racket.tiebreak": { fit: syncFitDayMap(SYNC_ROOM_DAYS), rule: syncK(syncK(syncP("t"))) },
  "racket.guess": { fit: syncFitDayMap(SYNC_ROOM_DAYS), rule: syncK(syncK(syncP("guesses"))) },
  "racket.grid": { fit: syncFitDayMap(SYNC_ROOM_DAYS), rule: syncK(syncK(syncP("n"))) },
  /* The Draw (round 4), per player: titles the higher per surface, runs and the furthest round the higher, the history joined
     by id (the last 50), the run the newer one, the same run the one further on (a round played on one phone carries on on the other) */
  "racket.draw": { rule: syncK(syncF({ run: syncP("run"), titles: SYNC_MAX, runs: SYNC_MAX, best: SYNC_MAX, t: SYNC_MAX,
      hist: syncU({ id: "id", sort: "t", cap: 50 }), "*": SYNC_LATEST })) },
  /* XP and counts per game (round 4), per player: the higher, as DART's; the finish ids (a game counted once) joined, the newest 300 */
  "racket.prog": { rule: syncK(syncF({ xp: SYNC_MAX, n: SYNC_MAX, t: SYNC_MAX, ids: syncU({ cap: 300 }), "*": SYNC_LATEST })) },
  /* Top 10s (round 6), per player per list: the better medal, then more names (a medal is never lost); golds the higher */
  "racket.lists": { rule: syncK(syncF({ best: syncK(syncP("medal")), golds: SYNC_MAX, t: SYNC_MAX, "*": SYNC_LATEST })) },
  /* Higher or Lower (round 6), per player: the best run and the runs the higher */
  "racket.hilo": { rule: syncK(syncF({ best: SYNC_MAX, plays: SYNC_MAX, fw: SYNC_MAX, t: SYNC_MAX, "*": SYNC_LATEST })) },
};
/* the server's name for a key: a ball4- key's own, a sport's under ball4-x- (dart.progress.v1 is ball4-x-dart-progress-v1) */
const syncWire = k => /^ball4-/.test(k) ? k : "ball4-x-" + String(k).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const SYNC_FROM_WIRE = {};
for(const k of Object.keys(SYNC_KEYS)) SYNC_FROM_WIRE[syncWire(k)] = k;
const syncLocal = w => Object.prototype.hasOwnProperty.call(SYNC_FROM_WIRE, w) ? SYNC_FROM_WIRE[w] : w;
/* AND EVERY KEY THAT STAYS ON THE PHONE, with why (sync-test.js checks that every ball4-* key in the app is in one
   of the two lists, so a new key has to be decided on) */
const SYNC_NEVER = {
  "ball4-quiz-v1": "the match in progress",
  "ball4-turf-match": "a Turf game under way on this phone: it carries on here after a reload, never on another phone",
  "ball4-tt-match": "a Tiki-Taka-Toe match under way on this phone (two captains passing it, or one against the computer): it carries on here after a reload, never on another phone",
  "ball4-quiz-history-v1-bak": "the record book's second copy on this phone",
  "ball4-outbox": "the queue of matches and dailies on their way to the server",
  "ball4-p2-outbox": "player 2's queue",
  "ball4-pl-pend": "Call It calls not yet saved: they go to the server themselves",
  "ball4-acct": "this phone's account flags (signed out, founded, the join code)",
  "ball4-p2-auth": "player 2's sign-in on this phone",
  "ball4-fyc": "the sign-up draft",
  "ball4-ask": "this tab's one ask a session (sessionStorage, the fun round): a session is this phone's",
  "ball4-three-knit": "the day this phone last knitted today's three's row in view (a moment for this screen)",
  "ball4-stash:": "a signed-out account's save, put away under its id",
  "ball4-guest": "a guest's streak (a guest's save is the phone, plan decision 4)",
  "ball4-guest-prog": "a guest's progression: replayed into ball4-prog on founding, which then syncs",
  "ball4-guest-best": "a guest's bests: replayed into ball4-best on founding",
  "ball4-tlm": "telemetry queue", "ball4-tid": "the install id, never joined to the account", "ball4-tlm-once": "telemetry",
  "ball4-tlm-day": "telemetry", "ball4-tlm-on": "telemetry switch for this phone", "ball4-qrep": "question reports queue",
  "ball4-qrep-done": "question reports sent from this phone",
  "ball4-push": "this browser's push address", "ball4-push-on": "push switch for this phone",
  "ball4-install-hide": "the install hint on this phone", "ball4-intro": "the once-a-day intro on this screen",
  "ball4-fyc-on": "switch for this phone", "ball4-pl-on": "switch for this phone", "ball4-sup-on": "switch for this phone",
  "ball4-sync-on": "switch for this phone", "ball4-sync": "this record",
  "ball4-sup": "Supporter status, read from the server", "ball4-pl-strip": "a cache of the server's Call It",
  "ball4-pl-qtseen": "each player's place on a league's Quiz table the last time this phone looked (the arrows since)",
  "ball4-mc-strip": "a cache of the Match Centre card",
  "ball4-tg": "a cache of the server's leagues and their members for Play for a league (Together, 024), with who sat where on this phone",
  "ball4-fanbase": "a cache of the server's Fanbase Battle table: public totals, nothing of the player's",
  "ball4-pub": "Pub Night: the phone is the quizmaster's card, so a night in progress belongs to the phone it is running on, and a second phone mustn't merge into it; the list of used questions is long and only a preference",
  "ball4-mc-fold": "which tables are folded on this phone",
  "ball4-outcomes": "the answer log (up to 8,000 rows, far past 64 KB): kept for the re-tier tool and Export",
  "ball4-outcomes-": "not a key: the name of the downloaded log",
  "ball4-lb-fix": "Letter Box appeals kept for a later data fix",
  "ball4-club": "the club design: the profile carries it (set_club checks it), so it comes down from there",
  "ball4-career": "Career Path's first-screen choices on this phone: players or managers, who's playing, the computer's level",
  /* the sports' keys that stay (the sports' bridge) */
  "dart.timing": "DART's throw timings, kept only behind a test switch, for the people building it",
  "dart.live.v1": "DART's match in play, kept a day so a reload can carry on, on the phone it was played on",
  "dart.poule.v1": "DART's parked predictor, one phone's on purpose (Call It is the shared one)",
  /* bridge v2 */
  "dart.summary": "DART's best records in a few tiles for BALL's Me (Your sports): written again by DART from its synced keys",
  "racket.summary": "RACKET's best records in a few tiles for BALL's Me (Your sports): written again by RACKET from its synced keys",
  "ball4-sport-on": "not on the phone: the sport open in this tab (sessionStorage), so a reload opens it again",
  "racket.qstats": "RACKET's answer counts per question, for the bank tool on the phone they were played on",
  "racket.quizrun": "a Quiz round left part-way, kept a day on the phone it was played on",
  "racket.reports": "RACKET's reports from before the bridge, kept on the phone; a new one goes to the server (report_question)",
  /* rounds 3-6 */
  "dart.daylive.v1": "DART's daily throw part-way, kept so a reload carries on, on the phone it was thrown on; the day's result syncs (dart.daily.v1)",
  "dart.palive.v1": "a Road to the Palace match left half-way, on the phone it was played on; the run itself syncs (dart.palace.v1)",
  "dart.friendsPref": "DART's friends' games as last set up: who played are this phone's players by index, its friends round the table",
  "racket.friends": "a friends' match in progress, passed round one phone",
  "racket.duel": "Tiebreak Duel's head to head, by this phone's player indexes",
  "racket.grid.pref": "the computer opponent last picked for the Tennis grid, a setting of this phone's setup screen",
  /* round 7 */
  "dart.friendslive.v1": "DART's friends' games and a Timeline run left part-way, kept a day so a reload carries on, on the phone they were played on",
  "racket.live": "RACKET's friends' games and Higher or Lower left part-way, kept a day so a reload carries on, on the phone they were played on",
};

/* ---------- the pure part ---------- */
const syncObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const syncNumStr = x => typeof x === "string" && /^-?\d+(\.\d+)?$/.test(x);
const syncLen = x => (Array.isArray(x) ? x.length : 0);
function syncCmp(a, b){
  if(a === b) return 0;
  if(a == null) return -1; if(b == null) return 1;
  if(typeof a === "number" && typeof b === "number") return a - b;
  if(syncNumStr(a) && syncNumStr(b)) return +a - +b;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}
/* a day as a number of days: the app's dayKey (20261102, or "20261102") or "2026-11-02" */
function syncDayNum(v){
  if(v == null || v === "") return null;
  const m = String(v).match(/^(\d{4})-?(\d{2})-?(\d{2})$/);
  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : null;
}
const syncKeysOf = (a, b) => Object.keys(a).concat(Object.keys(b).filter(k => !Object.prototype.hasOwnProperty.call(a, k)));
const SYNC_MEDAL = { bronze: 1, silver: 2, gold: 3 };
/* which of two is better: > 0 the first, < 0 the second, 0 a tie (the phone's stays) */
const SYNC_BETTER = {
  hits: (a, b) => syncLen(a.h) - syncLen(b.h),                                    // a DART match: the one that still has its darts
  n: (a, b) => (+a.n || 0) - (+b.n || 0),                                         // a topic's counters: the one with more answers
  rated: (a, b) => (+a.rated || 0) - (+b.rated || 0),                             // rating, placement, shield: more rated games
  week: (a, b) => syncCmp(a.week, b.week) || (+b.left || 0) - (+a.left || 0),     // the freeze: the later week; a spent one stays spent
  day: (a, b) => syncCmp(syncDayNum(a.day) ?? a.day, syncDayNum(b.day) ?? b.day) || (+a.n || 0) - (+b.n || 0),
  year: (a, b) => (+a.year || 0) - (+b.year || 0) || (+a.n || 0) - (+b.n || 0),
  /* the medal first: a list can grow in a rebuild, and more names on a longer list must not take a gold away */
  list: (a, b) => (SYNC_MEDAL[a.medal] || 0) - (SYNC_MEDAL[b.medal] || 0) || (+a.found || 0) - (+b.found || 0),
  entry: (a, b) => (!!a.done - !!b.done) || syncLen(a.found) - syncLen(b.found),
  ladder: (a, b) => (!!a.done - !!b.done) || (+a.reached || 0) - (+b.reached || 0) || (+a.rung || 0) - (+b.rung || 0) || syncLen(a.got) - syncLen(b.got),
  shootout: (a, b) => (!!a.done - !!b.done) || syncLen(a.kicks) - syncLen(b.kicks),
  quiz: (a, b) => (!!a.d - !!b.d) || (a.d ? (+b.d || 0) - (+a.d || 0) : String(a.s || "").length - String(b.s || "").length),   // finished beats under way, the first finish stands
  season: (a, b) => (+a.id || 0) - (+b.id || 0) || (+a.y || 0) - (+b.y || 0) || String(a.res || "").length - String(b.res || "").length || (a.live ? +a.live.k + 1 : 0) - (b.live ? +b.live.k + 1 : 0),
  /* the sports (rounds 3-6) */
  dartDay: (a, b) => (!!a.fin - !!b.fin) || (!!a.xg - !!b.xg) || (!!a.lg - !!b.lg),         // DART's daily throw: the go that is over
  guesses: (a, b) => (!!a.done - !!b.done) || syncLen(a.g) - syncLen(b.g),                     // a guess-the-player day: finished, then further on
  t: (a, b) => (+a.t || 0) - (+b.t || 0),
  tday: (a, b) => (!!a.done - !!b.done) || (+a.n || 0) - (+b.n || 0),                     // a Timeline day: finished, then more cards placed                                                      // the newer write
  medal: (a, b) => (SYNC_MEDAL[a.m] || 0) - (SYNC_MEDAL[b.m] || 0) || (+a.f || 0) - (+b.f || 0),   // a sport's list: the medal, then names found
  /* a run (DART's Road to the Palace, RACKET's The Draw): the newer run; the same run, the one with more rounds played, then over */
  run: (a, b) => a.id != null && a.id === b.id ? syncLen(a.res) - syncLen(b.res) || (!!a.done - !!b.done) || (+a.t || 0) - (+b.t || 0) : (+a.t || 0) - (+b.t || 0),
  gtp: (a, b) => (!!a.done - !!b.done) || (a.done
    ? (!!a.won - !!b.won) || (a.won ? syncLen(b.guesses) - syncLen(a.guesses) : 0)       // found in fewer is better
    : syncLen(a.guesses) - syncLen(b.guesses)),                                         // a day under way: the further one
};
const syncLatest = (a, b, c) => (a === undefined ? b : b === undefined ? a : c && c.local ? a : b);
/* two runs of days, [last - n + 1 .. last] each: touching or overlapping they are one run; apart, the later one */
function syncStreakJoin(out, a, b, nf, lf){
  const na = +a[nf] || 0, nb = +b[nf] || 0, la = syncDayNum(a[lf]), lb = syncDayNum(b[lf]);
  const A = na > 0 && la != null ? [la - na + 1, la] : null, B = nb > 0 && lb != null ? [lb - nb + 1, lb] : null;
  if(!A && !B) return;
  let n, from;
  if(!A){ n = nb; from = b; }
  else if(!B){ n = na; from = a; }
  else if(A[0] <= B[1] + 1 && B[0] <= A[1] + 1){ n = Math.max(A[1], B[1]) - Math.min(A[0], B[0]) + 1; from = A[1] >= B[1] ? a : b; }
  else { from = A[1] >= B[1] ? a : b; n = from === a ? na : nb; }
  out[nf] = n; out[lf] = from[lf];
}
function syncMerge(rule, a, b, c){
  rule = rule || SYNC_LATEST;
  if(rule.r === "local") return a;
  if(a === undefined && rule.r === "fields" && syncObj(b)) a = {};
  if(a === undefined) return b;
  if(b === undefined) return a;
  /* nothing on one side (a list not started today, no Cup run) is nothing, except as a setting's value */
  if(rule.r !== "latest"){ if(a === null) return b; if(b === null) return a; }
  switch(rule.r){
    case "max": {
      if(typeof a === "number" && typeof b === "number") return Math.max(a, b);
      if(syncNumStr(a) && syncNumStr(b)) return +a >= +b ? a : b;
      if(typeof a === "boolean" && typeof b === "boolean") return a || b;
      if(syncObj(a) && syncObj(b)){ const o = {}; for(const k of syncKeysOf(a, b)) o[k] = syncMerge(SYNC_MAX, a[k], b[k], c); return o; }
      return syncLatest(a, b, c);
    }
    case "min": {
      if(typeof a === "number" && typeof b === "number") return Math.min(a, b);
      if(syncNumStr(a) && syncNumStr(b)) return +a <= +b ? a : b;
      return syncLatest(a, b, c);
    }
    case "or": return a || b;
    case "latest": return syncLatest(a, b, c);
    case "union": {
      if(Array.isArray(a) && Array.isArray(b)){
        /* the server's order first and this phone's extras after it: the next phone to merge finds nothing to add,
           so two phones agree instead of swapping the order back and forth */
        let o = b.slice();
        if(rule.id){
          const ids = new Set(b.map(x => x && x[rule.id]));
          for(const x of a){
            const id = x && x[rule.id];
            if(id === undefined || !ids.has(id)){ o.push(x); ids.add(id); }
            else if(rule.each){ const i = o.findIndex(y => y && y[rule.id] === id); if(i >= 0) o[i] = syncMerge(rule.each, x, o[i], c); }
          }
        } else {
          const has = new Set(b.map(syncCanon));
          for(const x of a){ const k = syncCanon(x); if(!has.has(k)){ o.push(x); has.add(k); } }
        }
        /* desc: newest first (Your games), so the cap keeps the head */
        const dir = rule.desc ? -1 : 1;
        if(rule.sort) o = o.map((x, i) => [x, i]).sort((p, q) => dir * (rule.sort === true ? syncCmp(p[0], q[0]) : syncCmp(p[0] && p[0][rule.sort], q[0] && q[0][rule.sort])) || p[1] - q[1]).map(p => p[0]);
        if(rule.cap && o.length > rule.cap) o = rule.desc ? o.slice(0, rule.cap) : o.slice(o.length - rule.cap);
        return o;
      }
      if(syncObj(a) && syncObj(b)){
        const o = {};
        for(const k of syncKeysOf(a, b)) o[k] = (k in a && k in b) ? (rule.each ? syncMerge(rule.each, a[k], b[k], c) : a[k]) : (k in a ? a[k] : b[k]);
        /* a cap keeps the last keys in sorted order (Call It's fixture ids: the newest), the same on every phone */
        if(rule.cap){ const ks = Object.keys(o).sort(syncCmp); for(const k of ks.slice(0, Math.max(0, ks.length - rule.cap))) delete o[k]; }
        return o;
      }
      return syncLatest(a, b, c);
    }
    case "keys": {
      if(!syncObj(a) || !syncObj(b)) return syncLatest(a, b, c);
      const o = {};
      for(const k of syncKeysOf(a, b)) o[k] = (k in a && k in b) ? syncMerge(rule.each, a[k], b[k], c) : (k in a ? a[k] : b[k]);
      return o;
    }
    case "fields": {
      if(!syncObj(a) || !syncObj(b)) return syncLatest(a, b, c);
      const o = {}, done = new Set();
      for(const g of rule.groups || []){
        const sa = {}, sb = {};
        for(const k of g.keys){ if(a[k] !== undefined) sa[k] = a[k]; if(b[k] !== undefined) sb[k] = b[k]; done.add(k); }
        const m = !Object.keys(sa).length ? sb : !Object.keys(sb).length ? sa : syncMerge(g.rule, sa, sb, c);
        for(const k of g.keys) if(m && m[k] !== undefined) o[k] = m[k];
      }
      for(const k of syncKeysOf(a, b)){
        if(done.has(k)) continue;
        const v = syncMerge(rule.f[k] || rule.f["*"] || SYNC_LATEST, a[k], b[k], c);
        if(v !== undefined) o[k] = v;
      }
      return o;
    }
    case "days": {
      if(!syncObj(a) || !syncObj(b)) return syncLatest(a, b, c);
      if(rule.one){
        const da = syncDayNum(a[rule.one]) ?? -1, db = syncDayNum(b[rule.one]) ?? -1;
        let o = da > db ? Object.assign({}, a) : db > da ? Object.assign({}, b)
          : Object.assign({}, rule.same ? syncMerge(rule.same, a, b, c) : a);
        for(const f of Object.keys(rule.carry || {})){ const v = syncMerge(rule.carry[f], a[f], b[f], c); if(v !== undefined) o[f] = v; }
        return o;
      }
      /* a dictionary {day: entry}: every day from either side, a clash the better entry, the newest cap days */
      const o = {};
      for(const k of syncKeysOf(a, b)) o[k] = (k in a && k in b) ? (rule.same ? syncMerge(rule.same, a[k], b[k], c) : a[k]) : (k in a ? a[k] : b[k]);
      if(rule.cap){ const ks = Object.keys(o).sort((x, y) => (syncDayNum(x) ?? 0) - (syncDayNum(y) ?? 0)); for(const k of ks.slice(0, Math.max(0, ks.length - rule.cap))) delete o[k]; }
      return o;
    }
    case "streak": {
      if(!syncObj(a) || !syncObj(b)) return syncLatest(a, b, c);
      const la = syncDayNum(a[rule.last]) ?? -1, lb = syncDayNum(b[rule.last]) ?? -1;
      const aNewer = la > lb || (la === lb && (+a[rule.n] || 0) >= (+b[rule.n] || 0));
      const o = Object.assign({}, aNewer ? b : a, aNewer ? a : b);
      syncStreakJoin(o, a, b, rule.n, rule.last);
      for(const [n2, l2] of rule.also || []) syncStreakJoin(o, a, b, n2, l2);
      if(a.best !== undefined || b.best !== undefined) o.best = Math.max(+a.best || 0, +b.best || 0, +o[rule.n] || 0);
      return o;
    }
    case "pick": {
      if(!syncObj(a) || !syncObj(b)) return syncLatest(a, b, c);
      const f = SYNC_BETTER[rule.by];
      return (f ? f(a, b) : 0) < 0 ? b : a;
    }
    case "trophy": {
      if(!syncObj(a) || !syncObj(b)) return syncLatest(a, b, c);
      const newer = (+a.last || 0) >= (+b.last || 0) ? a : b;
      const o = Object.assign({}, newer === a ? b : a, newer);
      o.count = Math.max(+a.count || 1, +b.count || 1);
      o.metal = (SYNC_MEDAL[a.metal] || 0) >= (SYNC_MEDAL[b.metal] || 0) ? a.metal : b.metal;
      const firsts = [+a.first, +b.first].filter(x => x > 0);
      if(firsts.length) o.first = Math.min(...firsts);
      o.last = Math.max(+a.last || 0, +b.last || 0) || o.last;
      return o;
    }
  }
  return syncLatest(a, b, c);
}
/* the same value always writes the same text, whatever order its keys came in (jsonb sorts them) */
function syncCanon(v){
  if(v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v);
  if(Array.isArray(v)) return "[" + v.map(syncCanon).join(",") + "]";
  return "{" + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ":" + syncCanon(v[k])).join(",") + "}";
}
function syncHash(v){
  const s = syncCanon(v);
  let h = 0x811c9dc5;
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + "." + s.length.toString(36);
}
function syncBytes(s){
  try{ if(typeof TextEncoder !== "undefined") return new TextEncoder().encode(s).length; }catch(e){}
  return String(s).length * 2;
}
/* what goes up: the fields that stay on this phone left out, a long list trimmed from its oldest end */
function syncFit(k, v){
  const spec = SYNC_KEYS[k];
  if(!spec || v === undefined) return v;
  if(spec.rule.r === "fields" && syncObj(v)){
    const loc = Object.keys(spec.rule.f).filter(f => spec.rule.f[f] === SYNC_LOCAL && f in v);
    if(loc.length){ v = Object.assign({}, v); for(const f of loc) delete v[f]; }
  }
  if(!spec.fit) return v;
  /* a fit of its own knows its own room (the sports' second dailies keep under SYNC_ROOM_DAYS) and returns v when it fits */
  if(typeof spec.fit === "function"){ try{ return spec.fit(v); }catch(e){ return v; } }
  if(syncBytes(JSON.stringify(v)) <= SYNC_ROOM) return v;
  if(spec.fit === "list" && Array.isArray(v)){
    let o = v.slice();
    while(o.length && syncBytes(JSON.stringify(o)) > SYNC_ROOM) o = o.slice(Math.max(1, Math.ceil(o.length / 10)));
    return o;
  }
  /* a list kept newest first: trimmed from its tail, the oldest end */
  if(spec.fit === "newest" && Array.isArray(v)){
    let o = v.slice();
    while(o.length && syncBytes(JSON.stringify(o)) > SYNC_ROOM) o = o.slice(0, o.length - Math.max(1, Math.ceil(o.length / 10)));
    return o;
  }
  if(spec.fit === "mine" && syncObj(v) && syncObj(v.daily) && syncObj(v.daily.spent)){
    /* the Daily's spent questions are the long part: the newest ones go up, every one stays on the phone */
    let ks = Object.keys(v.daily.spent), o = v;
    while(ks.length && syncBytes(JSON.stringify(o)) > SYNC_ROOM){
      ks = ks.slice(Math.ceil(ks.length / 4));
      const spent = {}; for(const q of ks) spent[q] = v.daily.spent[q];
      o = Object.assign({}, v, { daily: Object.assign({}, v.daily, { spent }) });
    }
    return o;
  }
  return v;
}
/* how many keys each rule has, for the plan and the test */
function syncInventory(){
  const n = {};
  for(const k of Object.keys(SYNC_KEYS)){ const r = SYNC_KEYS[k].rule.r; n[r] = (n[r] || 0) + 1; }
  return { synced: Object.keys(SYNC_KEYS).length, never: Object.keys(SYNC_NEVER).length, byRule: n };
}

/* ---------- the phone ---------- */
let SYNC = { on: false, uid: null, rec: null, state: "idle", at: 0, last: 0, first: 0, busy: false, timer: null, recT: null,
  calmT: null, retryT: null, fails: 0, pending: null, scan: false, hidAt: 0, big: {}, titles: null, shown: "", q: Promise.resolve(),
  set: (k, v) => localStorage.setItem(k, v), wrapped: false, watch: null };

function syncRead(k){
  let raw = null;
  try{ raw = localStorage.getItem(k); }catch(e){}
  if(raw == null) return { raw: null, v: undefined };
  const spec = SYNC_KEYS[k];
  if(spec && spec.raw) return { raw, v: raw };
  try{ return { raw, v: JSON.parse(raw) }; }catch(e){ return { raw, v: undefined }; }
}
function syncWrite(k, v){
  const spec = SYNC_KEYS[k];
  try{ SYNC.set(k, spec && spec.raw ? String(v) : JSON.stringify(v)); return true; }catch(e){ return false; }
}
function syncRec(){
  if(SYNC.rec) return SYNC.rec;
  let r = null;
  try{ r = JSON.parse(localStorage.getItem(SYNC_REC) || "null"); }catch(e){}
  r = syncObj(r) ? r : {};
  r.uid = r.uid || null; r.rev = +r.rev || 0;
  r.keys = syncObj(r.keys) ? r.keys : {}; r.t = syncObj(r.t) ? r.t : {}; r.dirty = Array.isArray(r.dirty) ? r.dirty : [];
  return (SYNC.rec = r);
}
function syncRecSave(){ clearTimeout(SYNC.recT); SYNC.recT = null; try{ SYNC.set(SYNC_REC, JSON.stringify(syncRec())); }catch(e){} }
function syncRecSoon(){ if(!SYNC.recT) SYNC.recT = setTimeout(syncRecSave, 400); }

/* who syncs: a signed-in account with a club (or any account while Found your club is off), never a guest */
function syncAllowed(){
  try{
    if(typeof SYNC_ON !== "undefined" && !SYNC_ON) return false;
    const u = ACCT && ACCT.server && ACCT.session && ACCT.session.user;
    if(!u || !u.id) return false;
    if(typeof fycTrial === "function" && fycTrial()) return false;
    return true;
  }catch(e){ return false; }
}
/* a change is noted while this phone has a club, signed in or offline; a signed-out phone is a fresh guest */
function syncTracking(){
  try{
    if(typeof SYNC_ON !== "undefined" && !SYNC_ON) return false;
    if(typeof fycTrial === "function" && fycTrial()) return false;
    return !(typeof acctLocal === "function" && acctLocal().signedOut);
  }catch(e){ return false; }
}
/* a front screen: no match, no game, no sheet, no editor. Merging into what a game holds in memory would lose it */
function syncCalm(){
  try{
    const ov = typeof $ === "function" ? $("#overlay") : null;
    if(ov && ov.classList && ov.classList.contains("show")) return false;
    if(typeof CLUB_VIEW !== "undefined" && CLUB_VIEW) return false;
    if(typeof FYC_VIEW !== "undefined" && FYC_VIEW) return false;
    if(typeof sportOn !== "undefined" && sportOn) return false;   // a sport's frame on screen holds its keys in memory
    if(typeof b6ScreenKey !== "function" || typeof b6RootOf !== "function") return typeof S === "undefined" || !S;
    const root = b6RootOf(b6ScreenKey());
    if(root === "play") return typeof b4AtHome === "function" ? b4AtHome() : true;
    return !!root;
  }catch(e){ return false; }
}

/* ---------- PUSH ---------- */
function syncTouched(k){
  try{
    if(!syncTracking()) return;
    const r = syncRec();
    r.t[k] = Date.now();
    if(!r.dirty.includes(k)) r.dirty.push(k);
    if(!SYNC.first) SYNC.first = Date.now();
    syncRecSoon();
    if(SYNC.on){ syncPushSoon(); syncShow(); }
  }catch(e){}
}
function syncWrap(){
  if(SYNC.wrapped) return;
  try{
    const LS = localStorage;
    const proto = (typeof Storage !== "undefined" && LS instanceof Storage) ? Storage.prototype : LS;
    const set = proto.setItem, get = proto.getItem;
    SYNC.set = (k, v) => set.call(LS, k, v);
    proto.setItem = function(k, v){
      const watch = this === LS && Object.prototype.hasOwnProperty.call(SYNC_KEYS, k);
      let old = null;
      if(watch){ try{ old = get.call(LS, k); }catch(e){} }
      const out = set.apply(this, arguments);
      if(watch && old !== String(v)) syncTouched(k);
      return out;
    };
    SYNC.wrapped = true;
  }catch(e){}
}
function syncRun(fn){ SYNC.q = SYNC.q.then(() => fn()).catch(() => {}); return SYNC.q; }
/* two seconds after the last change, never closer than SYNC_GAP to the last push; a stream of changes still goes up
   every SYNC_GAP */
function syncPushSoon(delay){
  if(!SYNC.on || SYNC.state === "none") return;
  const now = Date.now();
  let wait = delay == null ? SYNC_DEBOUNCE : delay;
  if(SYNC.first && now - SYNC.first >= SYNC_GAP) wait = 0;
  wait = Math.max(wait, SYNC.last + SYNC_GAP - now, 0);
  clearTimeout(SYNC.timer);
  SYNC.timer = setTimeout(() => { SYNC.timer = null; syncRun(() => syncPush()); }, wait);
}
/* the rows to send: the changed keys (and, after a start, every key) whose value is not what the server has */
function syncRows(){
  const r = syncRec(), cand = new Set(r.dirty), rows = [], hashes = {}, clean = [];
  if(SYNC.scan) for(const k of Object.keys(SYNC_KEYS)) cand.add(k);
  for(const k of cand){
    if(SYNC.pending && SYNC.pending.rows[k]) continue;          // the server's copy is waiting to be merged first
    if(!SYNC_KEYS[k]){ clean.push(k); continue; }
    const loc = syncRead(k);
    if(loc.v === undefined){ clean.push(k); continue; }       // nothing on the phone: never a deletion
    const v = syncFit(k, loc.v), h = syncHash(v), known = r.keys[k];
    if(known && known[1] === h){ clean.push(k); continue; }
    const size = syncBytes(JSON.stringify(v));
    if(size > SYNC_LIMITS.value){ SYNC.big[k] = size; clean.push(k); continue; }
    delete SYNC.big[k];
    if(rows.length >= SYNC_LIMITS.rows) continue;
    const row = { k: syncWire(k), v, base: known ? known[0] : 0 };
    if(+r.t[k] > 0) row.at = +r.t[k];
    rows.push(row); hashes[k] = h;
  }
  return { rows, hashes, clean, all: rows.length < SYNC_LIMITS.rows };
}
async function syncPush(o){
  o = o || {};
  SYNC.first = 0;
  if(!SYNC.on || !syncAllowed() || (typeof ACCT_DEL !== "undefined" && ACCT_DEL)) return;
  const r = syncRec(), uid = SYNC.uid;
  const { rows, hashes, clean, all } = syncRows();
  if(clean.length){ r.dirty = r.dirty.filter(k => !clean.includes(k)); }
  if(!rows.length){ if(all) SYNC.scan = false; syncRecSave(); syncShow(); return; }
  SYNC.busy = true; syncShow();
  let d = null;
  try{
    if(o.keepalive) d = await syncBeacon(rows);
    else {
      const res = await sbClient().rpc("state_push", { p_rows: rows });
      if(res.error) throw res.error;
      d = res.data;
    }
  }catch(e){ SYNC.busy = false; return syncFail(e); }
  SYNC.busy = false; SYNC.last = Date.now();
  if(SYNC.uid !== uid) return;
  if(!d || !d.ok){
    if(d && d.code === "rate"){ SYNC.state = "offline"; syncRetry((+d.retry_in || 600) * 1000); syncShow(); return; }
    return syncFail(d && d.code);
  }
  SYNC.fails = 0; SYNC.state = "ok"; SYNC.at = Date.now();
  const done = new Set();
  for(const s0 of d.saved || []){
    const s = s0 && s0.k ? Object.assign({}, s0, { k: syncLocal(s0.k) }) : s0;
    if(!s || !hashes[s.k]) continue;
    r.keys[s.k] = [+s.rev, hashes[s.k]];
    /* changed again while it was on its way: it stays to go */
    const now = syncRead(s.k);
    if(now.v !== undefined && syncHash(syncFit(s.k, now.v)) === hashes[s.k]) done.add(s.k);
  }
  for(const x of d.rejected || []){ if(x && x.k){ const k = syncLocal(x.k); SYNC.big[k] = x.code; done.add(k); } }
  r.dirty = r.dirty.filter(k => !done.has(k));
  if(d.conflicts && d.conflicts.length){ syncPend(d.conflicts, 0); }
  if(all && !(d.conflicts && d.conflicts.length)) SYNC.scan = false;
  syncRecSave(); syncShow();
  if(SYNC.pending) syncApplyWhenCalm();
  else if(r.dirty.length || SYNC.scan) syncPushSoon(0);
}
/* the page is going: the same push, with keepalive so it outlives the page */
async function syncBeacon(rows){
  const s = ACCT.session, body = JSON.stringify({ p_rows: rows });
  if(!s || !s.access_token || typeof fetch !== "function" || body.length > 60000){
    const res = await sbClient().rpc("state_push", { p_rows: rows });
    if(res.error) throw res.error;
    return res.data;
  }
  const res = await fetch(SUPA_URL + "/rest/v1/rpc/state_push", { method: "POST", keepalive: true,
    headers: { "apikey": SUPA_KEY, "Authorization": "Bearer " + s.access_token, "Content-Type": "application/json" }, body });
  if(!res.ok) throw Object.assign(new Error("http " + res.status), { status: res.status });
  return await res.json();
}
/* no network, or the server said no: everything stays on the phone and is tried again, slower each time; a server
   without 019 is quiet (the old Settings line shows) until the next start */
function syncFail(e){
  const code = String((e && (e.code || e.message)) || e || "");
  if(/PGRST202|42883|not find the function|state_(push|pull)/.test(code) || (e && e.status === 404)){ SYNC.state = "none"; syncShow(); return; }
  if(code === "not_signed_in"){ SYNC.state = "idle"; syncShow(); return; }
  SYNC.state = "offline"; SYNC.fails++;
  syncRecSave();                                             // what is waiting survives the app being closed
  syncRetry(Math.min(SYNC_GAP * Math.pow(2, SYNC.fails - 1), 600000));
  syncShow();
}
function syncRetry(ms){
  clearTimeout(SYNC.retryT);
  SYNC.retryT = setTimeout(() => { SYNC.retryT = null; if(!SYNC.on) return; syncRun(SYNC.pulled ? () => syncPush() : () => syncPull()); }, ms);
}

/* ---------- PULL ---------- */
async function syncPull(){
  if(!SYNC.on || !syncAllowed()) return;
  const c = sbClient(); if(!c) return syncFail("offline");
  const r = syncRec(), uid = SYNC.uid;
  /* a key the phone had from the server and has lost (put away when signing out, a cleared site): all of it again */
  const lost = Object.keys(r.keys).some(k => { try{ return localStorage.getItem(k) == null; }catch(e){ return false; } });
  const since = lost ? 0 : r.rev;
  let d = null;
  try{
    const res = await c.rpc("state_pull", { p_since: since });
    if(res.error) throw res.error;
    d = res.data;
  }catch(e){ return syncFail(e); }
  if(!d || !d.ok) return syncFail(d && d.code);
  if(!SYNC.on || SYNC.uid !== uid) return;
  /* the titles the server has, once a start (the profile does not carry them) */
  if(!SYNC.titles && c.from) try{
    const t = await c.from("titles").select("key,tier,earned_at");
    if(t && !t.error && Array.isArray(t.data)) SYNC.titles = t.data;
  }catch(e){}
  SYNC.fails = 0; SYNC.state = "ok"; SYNC.at = SYNC.pulledAt = Date.now(); SYNC.pulled = true;
  if(+d.rev < since){ r.rev = 0; r.keys = {}; SYNC.scan = true; }   // the save was emptied on the server: all of it goes up again
  syncPend(d.rows || [], +d.rev || 0);
  syncShow();
  syncApplyWhenCalm();
  syncPushSoon(0);
}
function syncPend(rows, rev){
  const P = SYNC.pending || (SYNC.pending = { rows: {}, rev: 0 });
  for(const x0 of rows){
    if(!x0 || !x0.k) continue;
    const x = Object.assign({}, x0, { k: syncLocal(x0.k) });   // the server's name back to the phone's (syncWire)
    if(!P.rows[x.k] || +x.rev > +P.rows[x.k].rev) P.rows[x.k] = x;
  }
  P.rev = Math.max(P.rev, rev || 0);
}
function syncApplyWhenCalm(){
  clearTimeout(SYNC.calmT); SYNC.calmT = null;
  if(!SYNC.pending || !SYNC.on) return;
  if(syncCalm()) return syncApply();
  SYNC.calmT = setTimeout(syncApplyWhenCalm, SYNC_CALM_EVERY);
}
/* what a game keeps in memory goes to the phone first, so the merge sees it */
function syncFlushMemory(){
  try{ if(typeof PROG !== "undefined" && PROG && PROG_AT === "ball4-prog") progSave(PROG); }catch(e){}
  try{ if(typeof MINE !== "undefined" && MINE && !MINE_FOREIGN) mineSave(); }catch(e){}
  try{ if(typeof FEEL !== "undefined" && FEEL) feelSave(); }catch(e){}
}
/* and after the merge, what it keeps in memory is read again */
const SYNC_REFRESH = {
  "ball4-prog": () => { PROG = null; PROG_AT = null; },
  "ball4-mine": () => { MINE = null; },
  "ball4-feel": () => { FEEL = JSON.parse(localStorage.getItem("ball4-feel") || "null") || {}; feelApply(); },
  "ball4-us": () => { usUp = usLoad(); },
  "ball4-names": () => { const n = loadNames(); setupNames.splice(0, setupNames.length, ...n); },
  "ball4-tackle": () => { h2TackleOn = localStorage.getItem("ball4-tackle") !== "0"; },
  "ball4-h2h-flat": () => { h2Tilt = localStorage.getItem("ball4-h2h-flat") !== "1"; },
  "ball4-ai-tempo": () => { AI_TEMPO = Math.min(2, Math.max(.5, parseFloat(localStorage.getItem("ball4-ai-tempo")) || 1)); },
  "ball4-ai": () => { setupAi = localStorage.getItem("ball4-ai") || null; },
  "ball4-ai-level": () => { setupAiLevel = localStorage.getItem("ball4-ai-level") || "ere"; },
};
function syncApply(){
  const P = SYNC.pending; SYNC.pending = null;
  if(!P) return;
  syncFlushMemory();
  const r = syncRec(), dirty = new Set(r.dirty), changed = new Set();
  for(const row of Object.values(P.rows).sort((x, y) => +x.rev - +y.rev)){
    const k = row.k, spec = SYNC_KEYS[k];
    if(!spec) continue;                                       // a key this build doesn't know: left on the server as it is
    const remote = spec.raw ? (typeof row.v === "string" ? row.v : undefined) : row.v;
    if(remote === undefined) continue;
    const loc = syncRead(k), known = r.keys[k];
    const hr = syncHash(remote);
    const ldirty = loc.v !== undefined && (!known || syncHash(syncFit(k, loc.v)) !== known[1]);
    /* "the newer write wins": the phone's only when it changed since the last sync and later than the server's */
    const merged = syncMerge(spec.rule, loc.v, remote, { local: ldirty && (+r.t[k] || 0) > (+row.at || 0) && (+r.t[k] || 0) >= (+r.joined || Infinity) });
    if(merged === undefined) continue;
    if(loc.v === undefined || syncCanon(merged) !== syncCanon(loc.v)){ syncWrite(k, merged); changed.add(k); }
    r.keys[k] = [+row.rev, hr];
    if(syncHash(syncFit(k, merged)) === hr) dirty.delete(k); else dirty.add(k);
  }
  r.rev = Math.max(r.rev, P.rev || 0);
  /* from now on a setting changed here is a choice made with the club's save in front of you: it can win */
  if(!r.joined) r.joined = Date.now();
  const refresh = ks => { for(const k of ks) try{ if(SYNC_REFRESH[k]) SYNC_REFRESH[k](); }catch(e){} };
  refresh(changed);                                          // before the profile is taken: mine() and progLoad() read the merge
  const took = syncTakeProfile();
  for(const k of took){ changed.add(k); if(SYNC_KEYS[k]) dirty.add(k); }
  refresh(took);
  r.dirty = [...dirty];
  syncRecSave();
  /* a sport whose keys changed: its frame, out of sight, is let go and reads them afresh at its next open */
  for(const sp of new Set([...changed].map(k => (/^([a-z]+)\./.exec(k) || [])[1]).filter(Boolean))) try{ if(typeof sportDrop === "function") sportDrop(sp); }catch(e){}
  if(changed.size) try{ render(); }catch(e){}
  syncShow();
  if(r.dirty.length || SYNC.scan) syncPushSoon(0);
}
/* WHAT THE SERVER ALREADY KEEPS comes down too, the bigger or newer side winning (acctTake does XP, rating, placement,
   wins, the title and a first pennant): the Daily streak (the server's run joined with the phone's), Daily wins, the
   titles, the club (unless a change is still on its way up) and the favourites on a phone that has none */
const SYNC_DAILY_STREAK = syncS({ also: [["half", "lastHalf"]] });
function syncTakeProfile(){
  const out = [], pr = (typeof ACCT !== "undefined" && ACCT.profile) || null;
  if(!pr) return out;
  const box = (() => { try{ return outboxLoad(); }catch(e){ return []; } })();
  if(pr.imported){
    try{
      const last = syncDayNum(pr.last_daily) != null ? +String(pr.last_daily).replace(/-/g, "") : null, n = +pr.streak || 0;
      if(last && n > 0){
        const m = mine(), st = syncObj(m.streak) ? m.streak : { played: 0, half: 0, last: null };
        const j = syncMerge(SYNC_DAILY_STREAK, st, { played: n, last }, {});
        if(syncCanon(j) !== syncCanon(st)){ m.streak = j; mineSave(); out.push("ball4-mine"); }
      }
    }catch(e){}
    try{
      const p = progLoad();
      let moved = false;
      if(+pr.daily_wins > (+p.dailyWins || 0)){ p.dailyWins = +pr.daily_wins; moved = true; }
      /* a topic title is its tier; a special one is the moment it was earned, as on the phone */
      for(const t of SYNC.titles || []){
        if(!t || !/^(topic|sp):/.test(t.key)) continue;
        if(/^sp:/.test(t.key)){ if(!p.titles[t.key]){ p.titles[t.key] = Date.parse(t.earned_at) || Date.now(); moved = true; } continue; }
        if(!(p.titles[t.key] >= +t.tier)){ p.titles[t.key] = Math.max(+p.titles[t.key] || 0, +t.tier || 1); moved = true; }
      }
      if(moved){ progSave(p); out.push("ball4-prog"); }
    }catch(e){}
  }
  try{
    if(pr.club && typeof clubClean === "function" && !box.some(x => x.kind === "club")){
      const d = clubClean(pr.club), raw = localStorage.getItem("ball4-club");
      let had = null; try{ had = JSON.parse(raw || "null"); }catch(e){}
      if(!had || syncCanon(had) !== syncCanon(d)){ SYNC.set("ball4-club", JSON.stringify(d)); out.push("ball4-club"); }
    }
  }catch(e){}
  try{
    const L = acctLocal();
    if(!L.fav && (pr.fav_club || pr.fav_nation || pr.country)) acctLocalSet({ fav: { club: pr.fav_club || null, nation: pr.fav_nation || null, country: pr.country || null } });
    if(L.marketing === undefined && pr.marketing_ok === true) acctLocalSet({ marketing: true });
  }catch(e){}
  return out;
}

/* ---------- starting, stopping ---------- */
function syncCheck(why){
  if(!syncAllowed()){
    if(SYNC.on){ SYNC.on = false; clearTimeout(SYNC.timer); clearTimeout(SYNC.calmT); clearTimeout(SYNC.retryT); SYNC.pending = null; SYNC.state = "idle"; }
    return false;
  }
  const uid = ACCT.session.user.id;
  if(!SYNC.on || SYNC.uid !== uid){
    SYNC.on = true; SYNC.uid = uid; SYNC.titles = null; SYNC.pulled = false; SYNC.state = "saving"; SYNC.scan = true;
    const r = syncRec();
    /* another account on this phone (or the first): its own save, this phone's changes found by the scan */
    if(r.uid !== uid){ SYNC.rec = { uid, rev: 0, keys: {}, t: {}, dirty: [], joined: 0 }; syncRecSave(); }
    syncRun(() => syncPull());
    return true;
  }
  /* the same account again: a sign-in (the auth client says so on a refresh too, hence the minute) or back after ten */
  if(why === "back" || (why === "signin" && Date.now() - (SYNC.pulledAt || 0) > 60000)) syncRun(() => syncPull());
  return true;
}
function syncHide(){
  SYNC.hidAt = Date.now();
  if(!SYNC.on) return;
  syncRecSave();
  if(syncRec().dirty.length){ clearTimeout(SYNC.timer); SYNC.timer = null; syncRun(() => syncPush({ keepalive: true })); }
}
function syncBack(){
  if(!SYNC.on) return;
  if(SYNC.hidAt && Date.now() - SYNC.hidAt >= SYNC_AWAY) syncCheck("back");
  SYNC.hidAt = 0;
}

/* ---------- Settings → Account ---------- */
function syncAgo(t){
  const s = (Date.now() - t) / 1000;
  if(s < 60) return "just now";
  if(s < 3600) return Math.floor(s / 60) + " min ago";
  if(s < 86400) return Math.floor(s / 3600) + " h ago";
  try{ return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); }catch(e){ return "a while ago"; }
}
function syncStatusText(){
  if(!SYNC.on || SYNC.state === "none" || SYNC.state === "idle") return "";
  let q = 0; try{ q = outboxLoad().length; }catch(e){}
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  if(SYNC.state === "offline" || offline) return "Offline: on this phone for now";
  if(SYNC.busy || SYNC.pending || q || syncRec().dirty.length || !SYNC.at) return "Saving…";
  return "Saved to your club · " + syncAgo(SYNC.at);
}
/* the line under the account card; "" while not syncing, and Settings shows its old line */
function syncStatusHTML(){
  const t = syncStatusText();
  SYNC.shown = t;
  return t ? '<div class="acsync" aria-live="polite">' + t + '</div>' : "";
}
function syncShow(){
  try{ if(typeof ME_VIEW !== "undefined" && ME_VIEW === "settings" && syncStatusText() !== SYNC.shown) render(); }catch(e){}
}

/* ---------- in ---------- */
function syncInstall(){
  syncWrap();
  try{
    if(typeof document !== "undefined" && document.addEventListener)
      document.addEventListener("visibilitychange", () => { if(document.hidden) syncHide(); else syncBack(); });
    if(typeof window !== "undefined" && window.addEventListener){
      window.addEventListener("pagehide", syncHide);
      /* a sport's key written in its frame (same origin, its own window): this page hears it here, not in setItem */
      window.addEventListener("storage", e => {
        try{
          if(!e || !e.key || /^ball4-/.test(e.key) || !Object.prototype.hasOwnProperty.call(SYNC_KEYS, e.key)) return;
          if(e.storageArea && e.storageArea !== localStorage) return;
          if(e.oldValue !== e.newValue) syncTouched(e.key);
        }catch(err){}
      });
      window.addEventListener("online", () => { if(SYNC.on) syncRun(SYNC.pulled ? () => syncPush() : () => syncPull()); });
    }
  }catch(e){}
  try{
    const c = sbClient();
    if(c && c.auth && c.auth.onAuthStateChange) c.auth.onAuthStateChange(ev => {
      if(ev === "SIGNED_OUT") setTimeout(() => syncCheck("out"), 0);
      else if(ev === "SIGNED_IN") setTimeout(() => syncCheck("signin"), 0);
    });
  }catch(e){}
  /* founding a club, a sign-in finishing, a sign-out: noticed within a few seconds whoever caused it */
  try{ SYNC.watch = setInterval(() => syncCheck("watch"), SYNC_WATCH); if(SYNC.watch && SYNC.watch.unref) SYNC.watch.unref(); }catch(e){}
}
if(typeof ACCT !== "undefined" && typeof localStorage !== "undefined") syncInstall();

if(typeof module !== "undefined" && module.exports) module.exports = { SYNC_KEYS, SYNC_NEVER, SYNC_LIMITS, SYNC_BETTER, syncMerge, syncCanon,
  syncHash, syncFit, syncDayNum, syncInventory, syncWire, syncLocal, SYNC_ROOM_DAYS };
