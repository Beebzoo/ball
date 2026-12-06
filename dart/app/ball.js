/* BALL'S BRIDGE (round 1 of the DART/RACKET plan, 5 Dec 2026). Inside the BALL app DART runs in a frame on BALL's own
   address, and BALL hands its sports one object: parent.ballSport (BALL's _plans/sports-bridge.md has the contract).
     log(sport, game, r)   a finished game for Your games, the Quiz table and Together;
                           r = { score, max, won, mode, level, xp, detail }
     report(row)           a question someone reports, to BALL's report_question
     event(name, props)    telemetry, to BALL's app_events
     share({ title, text, url, blob })   BALL's share sheet, a picture as a blob
     user()                who is signed in to BALL, or null
     open(target)          a place in BALL, e.g. "callit:darts"
   DART only ever calls it through D.ball: every call checks the bridge is there and is wrapped in try/catch, so DART on
   its own (or a BALL without the bridge, or one that throws) carries on as if nothing happened. A promise the bridge
   returns is caught too. D.ball.on: the bridge is there. */
(function(D){
  const SPORT = "dart";
  const bridge = () => {
    try { return typeof window !== "undefined" && window.parent && window.parent !== window && window.parent.ballSport || null; }
    catch(e){ return null; }     /* another address: no way in, and no bridge */
  };
  const has = fn => { const b = bridge(); return !!(b && typeof b[fn] === "function"); };
  function call(fn, ...a){
    const b = bridge();
    if(!b || typeof b[fn] !== "function") return undefined;
    try {
      const r = b[fn](...a);
      if(r && typeof r.then === "function") return r.then(x => x, e => { console.warn("ballSport." + fn, e); return undefined; });
      return r;
    } catch(e){ console.warn("ballSport." + fn, e); return undefined; }
  }
  const num = v => (typeof v === "number" && isFinite(v) ? v : null);
  D.ball = {
    SPORT,
    get on(){ return !!bridge(); },
    has,
    /* game: "daily", "match", "quick", "quiz", "checkout", "guess", "palace" (BALL's names and XP caps: sports-bridge.md).
       r: score (needed), max, won (games against someone), vs (true: this game was against someone, so won counts; round 4,
       Checkout's race and Road to the Palace), result ("W", "D" or "L", for a game that can be level), xp, mode, level, id
       (this finish's own, so a second call is ignored), label (the line on Your games), detail ({ vs: the opponent's name,
       title: true for a Road to the Palace title }) */
    log(game, r){
      r = r || {};
      const o = { score: num(r.score), max: num(r.max), xp: Math.max(0, Math.round(num(r.xp) || 0)), mode: r.mode || null, level: r.level || null, detail: r.detail || null };
      if(typeof r.won === "boolean") o.won = r.won;
      if(r.vs === true) o.vs = true;
      if(r.result === "W" || r.result === "D" || r.result === "L") o.result = r.result;
      if(r.id) o.id = String(r.id);
      if(r.label) o.label = String(r.label);
      return call("log", SPORT, game, o);
    },
    /* row: { qid, text, answer, reason (wrong, unclear, two_answers, out_of_date, other), note, deck, tier }. BALL takes
       ids of a-z and 0-9 only, 1 to 16 long: reportable() says whether a question's id is one */
    report: row => call("report", Object.assign({ sport: SPORT }, row)),
    reportable: q => !!(q && !q.gen && /^[a-z0-9]{1,16}$/.test(String(q.id || ""))),
    /* telemetry: plain values only (numbers, short words, true or false), never a name or a player's words */
    event: (name, props) => call("event", name, Object.assign({ sport: SPORT }, props)),
    /* resolves true when BALL took it (then DART doesn't share it again itself) */
    share(o){
      const b = bridge();
      if(!b || typeof b.share !== "function") return Promise.resolve(false);
      try { return Promise.resolve(b.share(o)).then(r => r !== false, e => { console.warn("ballSport.share", e); return false; }); }
      catch(e){ console.warn("ballSport.share", e); return Promise.resolve(false); }
    },
    user(){ const u = call("user"); return u && typeof u === "object" && typeof u.then !== "function" ? u : null; },
    open: target => has("open") ? (call("open", target), true) : false
  };
})(window.DART);
