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

  /* BRIDGE V2 (the one-app round, 6 Dec 2026). BALL's user() says v: 2 and carries the player's name, language, level,
     sound and vibration; BALL tells the frame when any of it changes (the "ballsport:user" event). Only then does DART act
     as a part of BALL: its name, language, level, sound and vibration are BALL's, a ball button leads back, and the first
     screen tells BALL it is painted (ready). A BALL with the old bridge (no v) or no bridge at all: DART as before.
       D.ball.v2         BALL's user() is v2
       D.ball.me()       that user ({ name, lang, level, sound, vibrate, ... }), asked at most every 400 ms (fresh after the event)
       D.ball.onUser(f)  f(user) after BALL said something changed
       D.ball.setName(n), D.ball.ready()   the v2 calls (ready once)
       D.ball.lv()       BALL's level for an end screen: what the last log() gave back, else user()'s */
  let cache = null, at = 0, readyDone = false;
  const subs = [];
  const fresh = () => { const u = D.ball.user(); cache = u && u.v >= 2 ? u : null; at = Date.now(); return cache; };
  D.ball.me = () => (Date.now() - at < 400 ? cache : fresh());
  Object.defineProperty(D.ball, "v2", { get: () => !!D.ball.me() });
  D.ball.onUser = f => { subs.push(f); };
  D.ball.setName = n => { if(!has("setName")) return false; const r = call("setName", String(n || "").trim()); fresh(); return r === true; };
  D.ball.ready = () => { if(readyDone || !D.ball.v2) return false; readyDone = true; call("ready"); return true; };
  D.ball.level = null;
  /* log(): v2 also adds the XP to BALL's level and gives that level back (maybe in a promise). Kept for the end screen,
     which hears it through the "dart:balllevel" event */
  const keep = (r, from) => {
    if(r && typeof r === "object" && r.level && typeof r.level === "object"){
      D.ball.level = Object.assign({}, r.level, { t: Date.now(), from: from && typeof from === "object" ? { n: from.n, pct: from.pct } : null });
      try { window.dispatchEvent(new CustomEvent("dart:balllevel", { detail: D.ball.level })); } catch(e){}
    }
    return r;
  };
  const log1 = D.ball.log;
  D.ball.log = (game, r) => {
    const u = D.ball.me(), from = u && u.level;
    const out = log1(game, r);
    if(D.ball.onLog) try { D.ball.onLog(game); } catch(e){}
    if(out && typeof out.then === "function") return out.then(x => keep(x, from));
    return keep(out, from);
  };
  D.ball.lv = () => {
    const u = D.ball.me(); if(!u) return null;
    const L = D.ball.level && Date.now() - D.ball.level.t < 60000 ? D.ball.level : u.level;
    return L && typeof L === "object" && L.n > 0 ? L : null;
  };
  if(typeof window !== "undefined" && window.addEventListener) window.addEventListener("ballsport:user", e => {
    const u = e && e.detail && typeof e.detail === "object" && e.detail.v >= 2 ? e.detail : null;
    if(u){ cache = u; at = Date.now(); } else fresh();
    if(D.ball.level && cache && cache.level && cache.level.xp >= D.ball.level.xp) D.ball.level = null;
    subs.forEach(f => { try { f(cache); } catch(err){ console.warn("ballsport:user", err); } });
  });
})(window.DART);
