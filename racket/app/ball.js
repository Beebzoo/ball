/* BALL's bridge. Inside the BALL app RACKET runs in a same-origin frame, and BALL hands its sports one object,
   parent.ballSport: log a finish (Your games, the league Quiz table), send a question report to the server, count an
   event, share a picture, read who is playing, open a place in BALL. Every call goes through here: it checks the frame
   and the bridge each time, swallows whatever BALL throws (or rejects), and does nothing at all standalone.
   The contract is BALL's: football-quiz-4/_plans/sports-bridge.md (v1).
     R.ball.log(game, r, p)  game: "quiz", "daily", "match" (the flat court), "match3d", "tiebreak", "guess", "draw",
                             "duel" (Tiebreak Duel), "doubles" (round 5; a friend in 3D is "match3d" with mode "friends"),
                             "grid" (the tennis grid), "lists" (Top 10s, One name each), "hilo" (Higher or Lower), round 6;
                             "hilo" with mode "friends" (round 7)
                             r: { score, max, won (games against someone only), result ("W", "D", "L": a game that can be drawn),
                                  mode, level, xp, detail: { vs }, label, id }
     R.ball.report(row)      row: { qid, text, answer, reason, note, deck, tier }
     R.ball.event(name, props)   becomes racket.<name> in BALL's telemetry; plain values only, never a player's name
     R.ball.share({ title, text, url, blob, file })   a promise: true shared, false not, null when there is no BALL to ask
     R.ball.user()           { name, signedIn }, or null
     R.ball.open(target)     "home", "callit", "callit:<competition>" */
window.RACKET = window.RACKET || {};
(function(R){
  const SPORT = "racket";
  function host(){
    try { return typeof window !== "undefined" && window.parent && window.parent !== window && window.parent.ballSport || null; } catch(e){ return null; }
  }
  /* one call: undefined when there is no BALL, no such function, or it threw; a promise BALL returns is kept, minus its errors */
  function call(fn, args){
    const b = host();
    if(!b || typeof b[fn] !== "function") return undefined;
    try {
      const v = b[fn].apply(b, args);
      if(v && typeof v.then === "function") return v.then(x => x, () => undefined);
      return v;
    } catch(e){ return undefined; }
  }
  /* a whole number, never below zero */
  const n = v => Math.max(0, Math.round(+v || 0));

  /* XP on BALL's scale (an answer 5-12, a match 20, a win 20-70, the daily 30 + 30 for the win), under each game's most
     on BALL's Quiz table (quiz 300, daily 150, match and match3d 400) */
  const XP = {
    quiz: (right, aces) => 20 + 8 * right + 2 * aces,                 // ten questions: at most 120
    daily: ok => 30 + (ok ? 30 : 0),
    /* right answers, won, the computer's level (0 Club player … 4 Champion), or a friend */
    match: (right, won, lvl, friend) => Math.min(400, 20 + 5 * right + (won ? (friend ? 40 : [20, 30, 45, 60, 80][lvl] || 20) : 0)),
    /* Tiebreak of the day: 30, 5 a point won, the win by the opponent's level; under BALL's 150 for a game it doesn't list */
    tiebreak: (pts, won, lvl) => Math.min(150, 30 + 5 * pts + (won ? [20, 30, 45, 60, 80][lvl] || 20 : 0)),
    /* Guess the player: 30 to play, 20 to find him or her, 10 for each guess left over (at most 110) */
    guess: (won, n) => 30 + (won ? 20 + 10 * Math.max(0, 6 - n) : 0),
    /* a round of The Draw (app/draw.js): 20, 4 a point won, the win by the opponent's level, 100 more for the title;
       at most 250 (a final won: about 220-250). BALL cuts an id it doesn't list to 150 until it adds "draw". A Club draw's
       title (round 5) is worth 50, not 100 */
    /* round 5, friends on one phone. Tiebreak Duel: 20, 4 a point won, 30 for the win (at most 100). Doubles: 20, 5 a
       right answer, 40 for the win (at most 150, BALL's cap for an id it doesn't list) */
    duel: (pts, won) => Math.min(100, 20 + 4 * pts + (won ? 30 : 0)),
    doubles: (right, won) => Math.min(150, 20 + 5 * right + (won ? 40 : 0)),
    /* round 6. The tennis grid of the day: 20, 8 a square, 4 more for a rare one (at most 120). A grid match: 20, 5 a
       square, the win by the computer's level (30/45/60) or 40 against a friend, 10 for a draw (at most 120) */
    grid: (filled, rare) => Math.min(120, 20 + 8 * filled + 4 * rare),
    gridVs: (sq, won, lvl) => Math.min(120, 20 + 5 * sq + (won === true ? (lvl < 0 ? 40 : [30, 30, 45, 45, 60][lvl] || 30) : won == null ? 10 : 0)),
    /* a Top 10 alone: 20, 5 a name (at most 60), the medal 40/25/10 (at most 120). One name each: 20, 5 a name you
       named, 30 for the last one standing (at most 120) */
    lists: (found, medal) => Math.min(120, 20 + Math.min(60, 5 * found) + ({ gold: 40, silver: 25, bronze: 10 }[medal] || 0)),
    listsEach: (named, won) => Math.min(120, 20 + 5 * named + (won ? 30 : 0)),
    /* Higher or Lower: 10, 6 a right call in the run (at most 150). With friends (round 7): 10, 6 a right call, 30 for
       the win, 10 for a shared one (won: true, null shared, false); under the same 150 */
    hilo: right => Math.min(150, 10 + 6 * right),
    hiloVs: (right, won) => Math.min(150, 10 + 6 * right + (won === true ? 30 : won == null ? 10 : 0)),
    draw: (pts, won, lvl, title, club) => Math.min(250, 20 + 4 * pts + (won ? [20, 30, 45, 60, 80][lvl] || 20 : 0) + (won && title ? (club ? 50 : 100) : 0))
  };
  /* the levels as BALL's short words */
  const LEVEL = ["club", "county", "pro", "top20", "champion"];

  R.ball = {
    SPORT, XP, LEVEL,
    /* inside BALL, with the bridge there */
    get on(){ return !!host(); },
    get canShare(){ const b = host(); return !!(b && typeof b.share === "function"); },
    /* p: who played on this phone (default whoever is on court). Only the phone's first player is BALL's account; a
       friend's scores stay on the phone */
    log(game, r, p){
      if(p == null) p = R.store ? R.store.me : 0;
      r = r || {};
      /* RACKET's own XP (app/prog.js), for whoever played, before BALL is asked: a friend's stays on the phone */
      try { if(R.prog) R.prog.gain(p, game, r); } catch(e){}
      if(p !== 0) return undefined;
      const out = { score: n(r.score), max: n(r.max), xp: n(r.xp), detail: r.detail || {} };
      if(r.won != null) out.won = !!r.won;
      if(r.result === "W" || r.result === "D" || r.result === "L") out.result = r.result;
      ["mode", "level", "label", "id"].forEach(k => { if(r[k] != null) out[k] = r[k]; });
      /* a game against someone that isn't on BALL's list (tiebreak): its W or L counts */
      if(r.vs) out.vs = true;
      return call("log", [SPORT, game, out]);
    },
    report: row => call("report", [Object.assign({ sport: SPORT }, row)]),
    /* game_start and game_finish also tell R.prog a game is on, so a level-up card waits for its end screen */
    event(name, props){
      try { if(R.prog && R.prog.hold && (name === "game_start" || name === "game_finish")) R.prog.hold(name === "game_start"); } catch(e){}
      return call("event", [name, Object.assign({ sport: SPORT }, props || {})]);
    },
    /* call it straight from the tap: the share sheet needs the tap */
    share(o){
      const b = host();
      if(!b || typeof b.share !== "function") return Promise.resolve(null);
      try { return Promise.resolve(b.share(o)).then(v => v !== false, () => false); } catch(e){ return Promise.resolve(null); }
    },
    user(){ const u = call("user", []); return u && typeof u === "object" && typeof u.then !== "function" ? u : null; },
    open: target => call("open", [target])
  };
})(window.RACKET);
