/* BALL's bridge. Inside the BALL app RACKET runs in a same-origin frame, and BALL hands its sports one object,
   parent.ballSport: log a finish (Your games, the league Quiz table), send a question report to the server, count an
   event, share a picture, read who is playing, open a place in BALL. Every call goes through here: it checks the frame
   and the bridge each time, swallows whatever BALL throws (or rejects), and does nothing at all standalone.
   The contract is BALL's: football-quiz-4/_plans/sports-bridge.md (v1).
     R.ball.log(game, r, p)  game: "quiz", "daily", "match" (the flat court), "match3d"
                             r: { score, max, won (games against someone only), mode, level, xp, detail: { vs }, label, id }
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
    match: (right, won, lvl, friend) => Math.min(400, 20 + 5 * right + (won ? (friend ? 40 : [20, 30, 45, 60, 80][lvl] || 20) : 0))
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
      if(p !== 0) return undefined;
      r = r || {};
      const out = { score: n(r.score), max: n(r.max), xp: n(r.xp), detail: r.detail || {} };
      if(r.won != null) out.won = !!r.won;
      ["mode", "level", "label", "id"].forEach(k => { if(r[k] != null) out[k] = r[k]; });
      return call("log", [SPORT, game, out]);
    },
    report: row => call("report", [Object.assign({ sport: SPORT }, row)]),
    event: (name, props) => call("event", [name, Object.assign({ sport: SPORT }, props || {})]),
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
