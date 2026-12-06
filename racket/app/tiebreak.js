/* Tiebreak of the day: RACKET's main daily. The same tiebreak for everyone each day, in 3D (the flat court on a phone
   without 3D or in the low-end mode): the same opponent, surface and first server, the same dice for every point and
   the same questions in the same order. First to 5, two clear, and at 6-6 the next point wins (app/score.js "tb5"),
   so it takes 2-3 minutes: about 8 points and 9 questions.

   One go: the day is spent from the walk-on (saved as left, a loss, until the last point writes over it), as Match
   point of the day is from the moment its question shows. The match itself is app/match.js's, in its daily mode;
   this file picks the day, keeps the record and draws the result: a grid of the points, the streak, a share.

   The opponent's level follows the weekday: County on Monday, Wednesday and Saturday, Tour pro on Tuesday and
   Thursday, Top 20 on Friday and the Champion on Sunday (_tests/hang-sim.js tb5: a fan wins about 68%, 53%, 40% and
   23% of these).

   Saved per player on this phone under racket.tiebreak: { "2026-12-05": { "0": { pts: "WLA…", w, line, opp, lvl,
   surf, left, logged, t } } } (pts from the player's side: W won, A an ace, L lost; w: 0 won, 1 lost, null while
   playing or left). */
(function(R){
  const T = R.T, KEY = "racket.tiebreak", KEEP = 400;
  /* Sunday to Saturday: the opponent's level */
  const LEVEL = [4, 1, 2, 1, 2, 3, 1];
  const SURFS = ["hard", "clay", "grass"];

  /* ---------- the day ---------- */
  function plan(date){
    const seed = R.qs.fnv("racket-tb:" + date), r = R.qs.rng(seed);
    const lvl = LEVEL[new Date(date + "T12:00:00Z").getUTCDay()];
    const opps = R.rally.OPP.filter(o => o.lvl === lvl);
    const opp = opps[Math.floor(r() * opps.length)];
    return { date, seed, lvl, opp: opp.id, surf: SURFS[Math.floor(r() * 3)], server: r() < 0.5 ? 0 : 1 };
  }
  /* point n's dice: the same on every phone, whatever happened on the points before */
  const dice = (seed, n) => R.qs.rng((seed ^ R.qs.fnv("point:" + n)) >>> 0);
  /* the day's questions: every askable row in one order of the day's own, each asked once, the first one left of the
     level (and topic) the court asks for; its four answers in the day's order too */
  function questions(seed){
    const key = new Map(), used = new Set();
    const order = R.qs.rows().slice();
    order.forEach(q => key.set(q.id, R.qs.fnv(seed + ":" + q.id)));
    order.sort((a, b) => key.get(a.id) - key.get(b.id) || (a.id < b.id ? -1 : 1));
    return (tier, deck) => {
      const free = q => !used.has(q.id) && (!tier || q.tier === tier);
      const q = order.find(x => free(x) && (!deck || x.deck === deck)) || order.find(free);
      if(!q) return null;
      used.add(q.id);
      return R.qs.local(q, R.qs.rng(R.qs.fnv(seed + "/" + q.id)));
    };
  }

  /* ---------- the record ---------- */
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } };
  function write(date, p, v){
    const all = read();
    (all[date] = all[date] || {})[p] = v;
    const days = Object.keys(all).sort(); while(days.length > KEEP) delete all[days.shift()];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
  }
  const get = (date, p) => (read()[date] || {})[p == null ? R.store.me : p] || null;
  const key = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  /* days played in a row (won, lost or left: a day counts once it is spent), up to today or, before today's, yesterday;
     and won of played */
  function stats(p){
    const all = read(); let won = 0, played = 0;
    for(const d in all){ const v = all[d][p]; if(v){ played++; if(v.w === 0) won++; } }
    let streak = 0; const day = new Date();
    for(let i = 0; i < KEEP; i++){
      const v = all[key(day)] && all[key(day)][p];
      if(v) streak++; else if(i > 0) break;
      day.setDate(day.getDate() - 1);
    }
    return { won, played, streak };
  }
  const score = v => { const a = (v.pts.match(/[WA]/g) || []).length; return [a, v.pts.length - a]; };

  /* ---------- to BALL ---------- */
  function logIt(date, v){
    if(v.logged) return;
    const [a, b] = score(v), O = R.rally.opp(v.opp), won = v.w === 0;
    R.ball.log("tiebreak", { score: a, max: a + b, won, vs: true, mode: "daily", level: R.ball.LEVEL[v.lvl], xp: R.ball.XP.tiebreak(a, won, v.lvl), id: "tb-" + date,
      detail: { vs: O.name, date, line: v.line || a + "–" + b, surf: v.surf, left: !!v.left },
      label: "Tiebreak of the day · " + (v.left ? "left at " + a + "–" + b : (won ? "won " : "lost ") + (v.line || a + "–" + b)) + " v " + O.name });
    R.ball.event("game_finish", { game: "tiebreak", won, pts: a, of: a + b, left: !!v.left, level: v.lvl, opp: v.opp, surf: v.surf });
    v.logged = true;
  }

  /* ---------- the screen ---------- */
  R.tiebreak = function(el){
    let alive = true, inner = null;
    const date = R.qs.today(), P = plan(date), me = R.store.me, O = R.rally.opp(P.opp);
    const when = new Date().toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "short" });
    const top = () => R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu">' + R.chev + '</a><b class="hs-gtitle">Tiebreak<small class="hs-gctx">' + T("of the day", "van de dag") + " · " + when + "</small></b><span></span></div>";
    el.innerHTML = top() + '<div class="g-body">' + R.skel("daily", T("The players warm up…", "De spelers warmen op…")) + "</div>";
    const body = () => el.querySelector(".g-body");
    R.paint(P.surf);
    R.qs.load().then(() => { if(alive) start(); }).catch(() => { if(alive) body().innerHTML = '<p class="empty hs-card quiet">' + T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens.") + "</p>"; });

    function facts(){
      const s = stats(me);
      return '<div class="facts dq-facts"><div><b>' + s.streak + "</b><span>" + (s.streak === 1 ? T("day in a row", "dag op rij") : T("days in a row", "dagen op rij")) + "</span></div><div><b>" + s.won + "<small>/" + s.played + "</small></b><span>" + T("tiebreaks won", "tiebreaks gewonnen") + "</span></div></div>";
    }
    function start(){
      const v = get(date);
      if(v) return result(v, false);
      body().innerHTML = '<div class="m-head hs-photo">' + R.photo("match-head", "a-net") + '<h1 class="g-h">Tiebreak</h1><p>' +
        T("First to 5 points, two clear. The same opponent, the same points and the same questions on every phone. <b>One go a day.</b>", "Eerste tot 5 punten, twee verschil. Dezelfde tegenstander, dezelfde punten en dezelfde vragen op elke telefoon. <b>Eén poging per dag.</b>") + "</p></div>" +
        '<div class="tb-opp hs-card"><i class="av cpu">' + R.flag(O.flag) + '</i><span><small>' + T("Today’s opponent", "De tegenstander van vandaag") + "</small><b>" + R.esc(O.name) + "</b><em>“" + R.esc(R.L(O.nick)) + "” · " + R.esc(R.L(R.rally.LEVELS[O.lvl])) + "</em></span>" +
        '<span class="tb-surf hs-pill"><i class="sw ' + P.surf + '"></i>' + R.esc(R.L(R.rally.SURF[P.surf].name)) + "</span></div>" +
        facts() +
        '<div class="hs-rows m-how"><button class="hs-row" id="how"><span>' + T("How to play", "Zo speel je") + "<small>" + T("Answers, timing, your serve and the big points", "Antwoorden, timing, je opslag en de grote punten") + "</small></span></button></div>" +
        '<div class="hs-sticky"><p class="count">' + T("It counts from the walk-on, also if you stop.", "Hij telt vanaf het oplopen, ook als je stopt.") + '</p><button class="go hs-btn" id="go">' + T("Walk on court", "De baan op") + "</button></div>";
      R.fx.stagger(body(), null, 0);
      el.querySelector("#how").onclick = () => R.sheet("<h2>" + T("Tiebreak of the day", "Tiebreak van de dag") + '</h2><div class="how">' + R.howTiebreak().map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>", "howsheet");
      el.querySelector("#go").onclick = () => { R.sfx.unlock(); play(); };
    }
    function play(){
      let cur = null;
      const D = {
        opp: P.opp, surf: P.surf, server: P.server,
        rng: n => dice(P.seed, n), q: questions(P.seed),
        lock(){
          cur = { pts: "", w: null, line: "", opp: P.opp, lvl: P.lvl, surf: P.surf, left: true, t: Date.now() };
          write(date, me, cur);
          R.ball.event("game_start", { game: "tiebreak", level: P.lvl, opp: P.opp, surf: P.surf });
        },
        point(res){ if(!cur) return; cur.pts += res.w === 0 ? (res.end === "ace" ? "A" : "W") : "L"; write(date, me, cur); },
        end(r){
          if(!cur) return;
          Object.assign(cur, { w: r.w, line: r.w === 0 ? r.line : r.line.split("–").reverse().join("–"), left: false, three: r.three, right: r.right, asked: r.asked });
          logIt(date, cur); write(date, me, cur);
          D.asks = r.asks;
        },
        report(){ if(alive) result(cur, true, D.asks); },
        leave(){ if(cur && cur.w == null){ logIt(date, cur); write(date, me, cur); } }
      };
      inner = R.match(el, D);
    }
    /* the result: the line from your side, the points as a grid, the streak; the questions when it was just played */
    function result(v, fresh, asks){
      if(inner){ const f = inner; inner = null; try { f(); } catch(e){} }
      if(v.left && v.w == null && !v.logged){ logIt(date, v); write(date, me, v); }
      const [a, b] = score(v), won = v.w === 0, left = v.w == null;
      el.innerHTML = top() + '<div class="g-body end">' +
        '<div class="dq-res tb-res ' + (won ? "ok" : "no") + '"><b>' + (won ? T("Tiebreak won!", "Tiebreak gewonnen!") : left ? T("Left the court", "Van de baan gelopen") : T("Tiebreak lost", "Tiebreak verloren")) + "</b><span>" +
          (left ? T("You left at " + a + "–" + b + ", so it counts as lost. Tomorrow a new one.", "Je liep weg bij " + a + "–" + b + ", dus hij telt als verloren. Morgen een nieuwe.") :
            R.esc(v.line) + T(" against ", " tegen ") + R.esc(O.name) + " (" + R.esc(R.L(R.rally.LEVELS[O.lvl])) + ")") + "</span></div>" +
        '<div class="tb-grid" aria-label="' + T("Your points", "Je punten") + '">' + v.pts.split("").map((c, i) => '<i class="' + (c === "L" ? "l" : c === "A" ? "a" : "w") + '" style="--i:' + i + '" title="' + (i + 1) + '"></i>').join("") + "</div>" +
        (v.pts ? '<p class="tb-key hs-meta"><i class="w"></i>' + T("won", "gewonnen") + ' <i class="a"></i>' + T("your ace", "je ace") + ' <i class="l"></i>' + T("lost", "verloren") + "</p>" : "") +
        facts() +
        (asks && asks.length ? '<details class="m-qs"><summary class="hs-row"><span>' + T("Questions in this tiebreak", "Vragen in deze tiebreak") + " (" + asks.length + ')</span></summary><div class="review">' +
          asks.map(x => '<div class="' + (x.g ? "no" : "ok") + '"><span>' + R.esc(x.q.q) + "</span><b>" + R.esc(x.q.a) + "</b>" + R.fb.flag(x.q) + "</div>").join("") + "</div></details>" : "") +
        (R.guessDone && !R.guessDone() ? '<a class="tb-next hs-card" href="#guess"><span><small>' + T("Today’s other daily", "De andere van vandaag") + "</small><b>" + T("Guess the player", "Raad de speler") + "</b></span><i>›</i></a>" : "") +
        '<p class="note">' + T("A new tiebreak tomorrow, against a new opponent.", "Morgen een nieuwe tiebreak, tegen een nieuwe tegenstander.") + "</p>" +
        '<div class="end-go">' + R.share.button(true) + '<a class="go ghost hs-btn dark" href="#play">Menu</a></div></div>';
      R.share.wire(body().querySelector(".share-btn"), () => R.share.tiebreak(v, date));
      R.fx.stagger(body(), ".dq-res, .tb-grid, .tb-key, .facts, .m-qs, .tb-next, .note, .end-go", 0);
      if(fresh){ if(won) R.sfx.applause(1.2); else R.sfx.aww(); }
    }
    return () => { alive = false; if(inner){ const f = inner; inner = null; try { f(); } catch(e){} } };
  };

  /* the share line: RACKET's grid, the same shape as BALL's (a square a point) */
  R.tiebreakText = (v, date) => {
    const [a, b] = score(v), O = R.rally.opp(v.opp), day = new Date(date + "T12:00:00").toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "short" });
    const sq = { W: "\u{1F7E9}", A: "\u{1F3BE}", L: "⬛" };
    return "RACKET " + T("Tiebreak of the day", "Tiebreak van de dag") + " · " + day + "\n" + v.pts.split("").map(c => sq[c] || "").join("") + "\n" +
      (v.w == null ? T("Left at ", "Weggelopen bij ") + a + "–" + b : (v.w === 0 ? T("Won ", "Gewonnen ") : T("Lost ", "Verloren ")) + v.line) + " v " + O.name;
  };
  /* the How to play rows: the tiebreak's rules, then the 3D court's own (match.js HOW3, with the serve line) */
  R.howTiebreak = () => [[T("The format", "Het format"), T("First to 5 points, two clear. At 6-6 the next point wins, so it never takes more than 13 points: 2 to 3 minutes.", "Eerste tot 5 punten, twee verschil. Bij 6-6 beslist het volgende punt, dus nooit meer dan 13 punten: 2 tot 3 minuten.")],
    [T("The same for everyone", "Voor iedereen gelijk"), T("Today’s opponent, surface, first server, questions and luck are the same on every phone. One go: it counts from the walk-on.", "De tegenstander, de baan, wie begint, de vragen en het geluk zijn vandaag op elke telefoon gelijk. Eén poging: hij telt vanaf het oplopen.")],
    [T("The opponent", "De tegenstander"), T("County on Monday, Wednesday and Saturday, Tour pro on Tuesday and Thursday, Top 20 on Friday, the Champion on Sunday.", "Regio op maandag, woensdag en zaterdag, Tourprof op dinsdag en donderdag, Top 20 op vrijdag, de Kampioen op zondag.")]]
    .concat((R.HOW3 || []).map(h => [R.esc(R.L(h[0])), R.esc(R.L(h[1]))]));
  /* for the home: today's state for whoever is on court */
  R.tbToday = () => { const date = R.qs.today(), P = plan(date); return { plan: P, opp: R.rally.opp(P.opp), v: get(date), stats: stats(R.store.me) }; };
  R.tb = { plan, dice, questions, read, stats, score, KEY, LEVEL };
})(window.RACKET);
