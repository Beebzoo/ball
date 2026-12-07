/* Progression across RACKET: XP and a level on Me, fed by every game, and a few honest records.

   XP: every finish that tells BALL its XP (app/ball.js R.ball.log) adds the same XP here, for whoever played it on this
   phone (BALL hears the phone's first player only; a friend's XP stays here). A finish with an id counts once (a
   match, a day's tiebreak, a round of The Draw); Match point of the day counts once a day. So the numbers are BALL's,
   per game: the Quiz up to 120, Match point of the day 60, Match point up to 400, Tiebreak of the day 150, Guess the
   player 110, a round of The Draw 250 (app/ball.js R.ball.XP).

   The levels: ten names on the way up, then Legend 2, 3, … every 3,000 XP. Nothing is locked by a level: a level is
   what you have done, never what you may play. The one unlock in RACKET is The Draw's Champions' draw, after a first
   title (app/draw.js), and the Open draw always stays.

   Saved per player under racket.prog: { "0": { xp, n: { quiz: 3, … }, ids: [the last 300 ids], t } }.
   Records are read from the games' own saves, so they can't drift: the best run of tiebreaks won, the titles, the
   furthest round in The Draw, the Quiz's best (overall and per topic), the fewest guesses, the best win. */
(function(R){
  const T = R.T, KEY = "racket.prog", IDS = 300;
  const RANKS = [[0, "Ball kid", "Ballenkind"], [150, "Hitting partner", "Sparringpartner"], [400, "Club player", "Clubspeler"], [800, "Club champion", "Clubkampioen"],
    [1400, "County", "Regio"], [2200, "National", "Nationaal"], [3300, "Tour pro", "Tourprof"], [4700, "Seed", "Geplaatst"], [6500, "Top 20", "Top 20"], [9000, "Champion", "Kampioen"]];
  const LEGEND = 3000;

  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } };
  const mine = (all, p) => { const v = all[p] || {}; return { xp: Math.max(0, +v.xp || 0), n: v.n && typeof v.n === "object" ? v.n : {}, ids: Array.isArray(v.ids) ? v.ids : [], t: v.t || 0 }; };

  /* the level for an XP total: { lv (1…), name, from (this level's XP), to (the next's), xp } */
  function level(xp){
    xp = Math.max(0, +xp || 0);
    let k = 0; while(k + 1 < RANKS.length && xp >= RANKS[k + 1][0]) k++;
    if(k < RANKS.length - 1) return { lv: k + 1, name: T(RANKS[k][1], RANKS[k][2]), from: RANKS[k][0], to: RANKS[k + 1][0], xp };
    const top = RANKS[RANKS.length - 1][0], past = Math.floor((xp - top) / LEGEND);
    if(past < 1) return { lv: RANKS.length, name: T(RANKS[k][1], RANKS[k][2]), from: top, to: top + LEGEND, xp };
    return { lv: RANKS.length + past, name: T("Legend ", "Legende ") + (past + 1), from: top + past * LEGEND, to: top + (past + 1) * LEGEND, xp };
  }

  /* a finish: game, its log (r: { xp, id, detail }), who played (p). Returns { xp, add, up (the new level when it went up) } */
  function gain(p, game, r){
    r = r || {};
    const add = Math.max(0, Math.round(+r.xp || 0));
    const id = r.id ? String(r.id) : game === "daily" && r.detail && r.detail.date ? "daily-" + r.detail.date : null;
    const all = read(), v = mine(all, p);
    if(id && v.ids.includes(id)) return { xp: v.xp, add: 0, up: null };
    const before = level(v.xp);
    v.xp += add; v.n[game] = (v.n[game] || 0) + 1; v.t = Date.now();
    if(id){ v.ids.push(id); if(v.ids.length > IDS) v.ids.splice(0, v.ids.length - IDS); }
    all[p] = v;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
    const after = level(v.xp), up = after.lv > before.lv ? after : null;
    /* inside BALL (bridge v2) the phone's first player levels up in BALL, which shows its own moment: no card here. A
       friend's RACKET level is theirs alone, so their card stays */
    if(up && !(p === 0 && R.ball && R.ball.v2)) toast(up, p);
    return { xp: v.xp, add, up };
  }
  const get = p => { const v = mine(read(), p == null ? R.store.me : p); return Object.assign(level(v.xp), { n: v.n }); };

  /* a new level: a small card over whatever result is on screen, after its own moment (the umpire, the confetti). Never
     in the middle of a game: a level-up that comes due while one is being played (a "Play again" tapped quickly, the
     next game opened straight away) waits for that game's end screen. A game is being played from its game_start to
     its game_finish (R.ball.event calls hold), on the address it started on; leaving that address lets the card out.
     Two cards at once (friends) come one after the other */
  const WAIT = 3600, SHOW = 3200, GAP = 600;
  let queue = [], timer = null, held = null, showing = false;
  const busy = () => held != null && typeof location !== "undefined" && location.hash === held;
  function later(ms){ clearTimeout(timer); timer = setTimeout(next, ms); }
  function next(){
    timer = null;
    if(showing || !queue.length) return;
    if(busy()) return;   /* the game's finish (or leaving it) calls later() again */
    show(queue.shift());
  }
  function show(c){
    showing = true;
    const t = document.createElement("div");
    t.className = "lv-toast hs-card"; t.setAttribute("role", "status");
    t.innerHTML = '<i class="lv-ring">' + c.L.lv + "</i><span><small>" + c.who + T("Level up", "Een niveau hoger") + "</small><b>" + R.esc(c.L.name) + "</b></span>";
    document.body.appendChild(t);
    if(R.sfx && R.sfx.good) R.sfx.good();
    setTimeout(() => t.classList.add("out"), SHOW);
    setTimeout(() => { t.remove(); showing = false; if(queue.length) later(GAP); }, SHOW + 500);
  }
  function toast(L, p){
    if(typeof document === "undefined" || !document.body || !document.createElement) return;
    /* a game with friends levels up more than one: the friend's card says whose */
    const st = R.store || {}, who = p != null && p !== st.me && st.players && st.players[p] ? R.esc(st.players[p]) + " · " : "";
    queue.push({ L, who });
    if(!showing) later(WAIT);
  }
  /* a game starts (on: true) or ends (false): R.ball.event's game_start and game_finish */
  function hold(on){
    held = on && typeof location !== "undefined" ? location.hash : null;
    if(!on && queue.length && !showing) later(WAIT);
  }
  if(typeof window !== "undefined" && window.addEventListener) window.addEventListener("hashchange", () => { if(held != null && !busy()) held = null; if(queue.length && !showing && !timer) later(GAP); });

  /* ---------- records, from the games' own saves ---------- */
  const dayAfter = d => new Date(Date.parse(d + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
  /* Tiebreak of the day: the most won on days in a row */
  function tbRun(p){
    const all = R.tb ? R.tb.read() : {}, days = Object.keys(all).sort();
    let best = 0, cur = 0, prev = null;
    for(const d of days){
      const v = all[d][p];
      if(v && v.w === 0){ cur = prev && dayAfter(prev) === d ? cur + 1 : 1; prev = d; best = Math.max(best, cur); }
      else { cur = 0; prev = null; }
    }
    return best;
  }
  /* Guess the player: the fewest guesses on a day it was found (0: never found) */
  function guessBest(p){
    let all = {}; try { all = JSON.parse(localStorage.getItem("racket.guess") || "{}") || {}; } catch(e){}
    let best = 0;
    for(const d in all){ const v = all[d] && all[d][p]; if(v && v.done && v.won && Array.isArray(v.g) && (!best || v.g.length < best)) best = v.g.length; }
    return best;
  }
  /* Match point: the strongest computer opponent beaten (-1: none yet) */
  function bestWin(p){
    let top = -1;
    for(const m of R.store.log) if(m.a === p && typeof m.b === "string" && m.w === 0) top = Math.max(top, R.rally.opp(m.b.slice(4)).lvl);
    return top;
  }
  /* the Quiz: the best overall and its topic, and each topic's best */
  function quiz(p){
    const all = R.store.rec(p, "quiz"), decks = {};
    (R.qs.DECKS || []).forEach(d => { const r = R.store.rec(p, "quiz:" + d); if(r) decks[d] = r.best; });
    let deck = null; for(const d in decks) if(!deck || decks[d] > decks[deck]) deck = d;
    return { best: all ? all.best : 0, deck, decks };
  }
  function records(p){
    if(p == null) p = R.store.me;
    const D = R.drawStats ? R.drawStats(p) : { titles: 0, by: {}, best: -1, runs: 0 };
    return { tbRun: tbRun(p), titles: D.titles, by: D.by, drawBest: D.best, runs: D.runs, quiz: quiz(p), guess: guessBest(p), win: bestWin(p) };
  }

  R.prog = { KEY, RANKS, LEGEND, read, level, gain, get, records, tbRun, guessBest, hold, get held(){ return busy(); }, get waiting(){ return queue.length; } };
})(window.RACKET);
