/* The Draw: a run to a title, shaped like BALL's The Cup. Seven rounds, first round to the final, against rising
   opponents from a field of thirty (Match point's ten, app/rally.js, and twenty more, app/field.js). Every round is a
   short match in 3D (the flat court on a weak phone, R.lite): rounds one to four a tiebreak to 5 ("tb5"), the quarter-
   and semi-final a tiebreak to 7 ("tb"), the final a short set to 3 games ("set3", app/score.js). About 25 minutes in
   all (_tests/draw-sim.js), saved after every point, so it can be played over days and survives a reload.

   The surface is picked per draw and changes the clock as in Match point (app/3d/hang.js SURF). Lose and the run ends;
   a title goes on the trophy shelf, per surface ("Champion on clay"). Two draws: the Open draw (its final against a Tour
   pro) and, after a first title, the Champions' draw (a Champion in the final). The Open draw always stays.

   The match itself is app/match.js's, in its D mode (as Tiebreak of the day). Each round is logged to BALL once, as
   "draw" with won, vs, an id a round, and a title as detail.title.

   Saved per player under racket.draw: { "0": { run, titles: { hard, clay, grass }, runs, best, hist, t } }
     run: { id, surf, tier, seed, opps: [7 ids], srv: [7 servers], res: [{ w, line, pts: [a, b], xp }], live, done, t }
       live: the round being played, { s, st } as the last point left it (null between rounds)
       done: null while on, "title", "out" or "retired"
     best: the furthest round reached (0 the first … 6 the final, 7 a title), -1 before any
     hist: the last 50 draws, { id, surf, tier, reached, title, by, line, t } */
(function(R){
  const T = R.T, KEY = "racket.draw", HIST = 50, SURFS = ["hard", "clay", "grass"];
  const ROUNDS = [["First round", "Eerste ronde"], ["Second round", "Tweede ronde"], ["Third round", "Derde ronde"], ["Fourth round", "Vierde ronde"],
    ["Quarter-final", "Kwartfinale"], ["Semi-final", "Halve finale"], ["Final", "Finale"]];
  const SHORT = [["R1", "R1"], ["R2", "R2"], ["R3", "R3"], ["R4", "R4"], ["QF", "KF"], ["SF", "HF"], ["F", "F"]];
  const FMT = ["tb5", "tb5", "tb5", "tb5", "tb", "tb", "set3"];
  const FMT_NAME = { tb5: ["Tiebreak to 5", "Tiebreak tot 5"], tb: ["Tiebreak to 7", "Tiebreak tot 7"], set3: ["Short set", "Korte set"] };
  /* the opponents' levels round by round (app/rally.js LEVELS: 0 Club player … 4 Champion) */
  const TIERS = [
    { id: "open", n: ["Open draw", "Open schema"], tab: ["Open", "Open"], lv: [0, 0, 0, 0, 1, 1, 2], say: ["The final is against a Tour pro.", "De finale is tegen een tourprof."] },
    { id: "champions", n: ["Champions’ draw", "Kampioenenschema"], tab: ["Champions", "Kampioenen"], lv: [0, 1, 1, 2, 2, 3, 4], say: ["Tougher from the second round, and a Champion in the final.", "Zwaarder vanaf de tweede ronde, en een kampioen in de finale."] },
    /* round 5: the beginners' draw, open from the start and the first one offered. Club and County players on their club
       form (app/rally.js soften: rally, return and serve lower, Live Balls answered less often), six tiebreaks to 5 and
       the short set in the final. A casual player takes a title in about 2 of 5 draws (node _tests/draw-sim.js); a
       draw's tier is its index in a save, so this one is last here and first on screen (ORDER) */
    { id: "club", n: ["Club draw", "Clubschema"], tab: ["Club", "Club"], lv: [0, 0, 0, 0, 0, 1, 1], soft: 1, fmt: ["tb5", "tb5", "tb5", "tb5", "tb5", "tb5", "set3"],
      say: ["Club and County players on their club form, short rounds, a County player in the final. A first title is within reach.", "Club- en regiospelers in hun clubvorm, korte rondes, een regiospeler in de finale. Een eerste titel ligt binnen bereik."] }
  ];
  const ORDER = [2, 0, 1], CLUB = 2;
  /* a round's length: the draw's own list, else the Open and Champions' draws' */
  const fmtAt = (run, k) => ((TIERS[run.tier] || TIERS[0]).fmt || FMT)[k];
  /* the opponent as the court plays them: in the Club draw, on their club form */
  const oppAt = (run, k) => { const o = RA().opp(run.opps[k]), t = TIERS[run.tier] || TIERS[0]; return t.soft ? RA().soften(o, t.soft) : o; };
  const SURF_SAY = { hard: ["Balanced: the normal clock.", "In balans: de normale klok."], clay: ["More time to answer, and Live Balls last longer.", "Meer tijd om te antwoorden, en live balls duren langer."],
    grass: ["Less time to answer, and Live Balls start heavier.", "Minder tijd om te antwoorden, en live balls beginnen zwaarder."] };
  const CUP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11"/></svg>';
  const RA = () => R.rally, SC = () => R.score;

  /* ---------- the save ---------- */
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } };
  function get(p){
    const v = read()[p] || {};
    const titles = Object.assign({ hard: 0, clay: 0, grass: 0 }, v.titles || {});
    return { run: v.run && Array.isArray(v.run.opps) ? v.run : null, titles, runs: +v.runs || 0, best: v.best == null ? -1 : +v.best, hist: Array.isArray(v.hist) ? v.hist : [], t: v.t || 0 };
  }
  function put(p, v){
    const all = read(); v.t = Date.now(); all[p] = v;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
  }
  const titlesOf = v => SURFS.reduce((a, s) => a + (v.titles[s] || 0), 0);
  /* for Me and app/prog.js: titles, per surface, the furthest round, draws started */
  function stats(p){ const v = get(p); return { titles: titlesOf(v), by: v.titles, best: v.best, runs: v.runs }; }
  /* the Club and Open draws are always open; the Champions' draw after a title in the Open draw (or in itself). A shelf
     with titles but no history of where they came from (an old save) counts as an Open title */
  const open = (p, tier) => {
    if(tier !== 1) return true;
    const v = get(p); if(!titlesOf(v)) return false;
    const won = v.hist.filter(h => h.title);
    return !won.length || won.some(h => h.tier !== CLUB) || titlesOf(v) > won.length;
  };

  /* ---------- the draw ---------- */
  /* how strong a player is on a surface: the seeds' order */
  const strength = (o, surf) => o.lvl + 0.6 * (o.rally + (o.surf[surf] || 0)) + 0.3 * o.ret + 0.2 * o.srv + 0.1 * o.clutch;
  /* the sixteen seeds on a surface: id → 1…16 */
  function seeds(surf){
    const m = {};
    RA().all().slice().sort((a, b) => strength(b, surf) - strength(a, surf) || (a.id < b.id ? -1 : 1)).slice(0, 16).forEach((o, i) => { m[o.id] = i + 1; });
    return m;
  }
  /* a new draw: the seven opponents and who serves first in each round, all from the draw's own seed, so a reload or a
     second look shows the same path. Early rounds: anyone of the level; from the quarter-final the surface's own
     specialists are likelier */
  function make(surf, tier, id){
    const seed = R.qs.fnv("racket-draw:" + id), r = R.qs.rng(seed), lv = TIERS[tier].lv, used = new Set(), opps = [], srv = [];
    for(let k = 0; k < 7; k++){
      let pool = RA().all().filter(o => o.lvl === lv[k] && !used.has(o.id));
      if(!pool.length) pool = RA().all().filter(o => !used.has(o.id));
      const scored = pool.map(o => [o, r() + (k >= 4 ? 2 * (o.surf[surf] || 0) : 0)]).sort((a, b) => b[1] - a[1] || (a[0].id < b[0].id ? -1 : 1));
      used.add(scored[0][0].id); opps.push(scored[0][0].id); srv.push(r() < 0.5 ? 0 : 1);
    }
    /* rounds of the same level: the weaker first, so the path rises round by round */
    for(let a = 0; a < 7; ){
      let b = a; while(b + 1 < 7 && lv[b + 1] === lv[a]) b++;
      const part = opps.slice(a, b + 1).sort((x, y) => strength(RA().opp(x), surf) - strength(RA().opp(y), surf) || (x < y ? -1 : 1));
      opps.splice(a, part.length, ...part); a = b + 1;
    }
    return { id, surf, tier, seed, opps, srv, res: [], live: null, done: null, t: Date.now() };
  }
  function start(p, surf, tier){
    const v = get(p);
    if(!SURFS.includes(surf)) surf = "hard";
    if(!open(p, tier)) tier = 0;
    v.run = make(surf, tier, "d" + Date.now().toString(36));
    v.runs++; put(p, v);
    return v.run;
  }
  /* the score as words: "3–2" in a tiebreak, "2–1, 30–15" in a set (yours first) */
  function sayScore(s){
    const L = SC().labels(s);
    if(s.f.tbOnly) return s.pts[0] + "–" + s.pts[1];
    return s.games[0] + "–" + s.games[1] + (s.tb ? " (" + s.pts[0] + "–" + s.pts[1] + ")" : s.pts[0] + s.pts[1] ? ", " + (L[0] || "40") + "–" + (L[1] || "40") : "");
  }

  /* a round ended (s: the final score, st: the stats): its result, BALL's log, and the end of the run if it was lost
     or the final */
  function record(p, s, st){
    const v = get(p), run = v.run; if(!run || run.done) return null;
    const k = run.res.length, o = RA().opp(run.opps[k]), won = s.done === 0, title = won && k === 6;
    const pts = [st && st[0] ? st[0].pts : s.pts[0], st && st[1] ? st[1].pts : s.pts[1]], line = SC().line(s, 0);
    const xp = R.ball.XP.draw(pts[0], won, o.lvl, title, run.tier === CLUB);
    run.res.push({ w: won ? 0 : 1, line, pts, xp });
    run.live = null; run.t = Date.now();
    v.best = Math.max(v.best, title ? 7 : k);
    if(!won || title) close(v, won ? "title" : "out");
    put(p, v);
    log(p, run, k, o, won, title, pts, line, xp, false);
    return run.res[k];
  }
  function close(v, how){
    const run = v.run, k = run.res.length - 1, last = run.res[k];
    run.done = how;
    if(how === "title") v.titles[run.surf] = (v.titles[run.surf] || 0) + 1;
    v.hist.push({ id: run.id, surf: run.surf, tier: run.tier, reached: how === "title" ? 7 : Math.max(0, how === "retired" ? run.res.length : k), title: how === "title", by: how === "out" ? run.opps[k] : null, line: last ? last.line : "", t: Date.now() });
    if(v.hist.length > HIST) v.hist.splice(0, v.hist.length - HIST);
  }
  /* leave the draw: a round part-played counts as lost (BALL hears it, as left); between rounds it just ends */
  function retire(p){
    const v = get(p), run = v.run; if(!run || run.done) return;
    if(run.live && run.live.s){
      const s = run.live.s, st = run.live.st, k = run.res.length, o = RA().opp(run.opps[k]);
      const pts = [st && st[0] ? st[0].pts : 0, st && st[1] ? st[1].pts : 0];
      run.res.push({ w: 1, line: sayScore(s), pts, xp: R.ball.XP.draw(pts[0], false, o.lvl, false, run.tier === CLUB), left: true });
      run.live = null;
      v.best = Math.max(v.best, k);
      close(v, "out");
      put(p, v);
      log(p, run, k, o, false, false, pts, run.res[k].line, run.res[k].xp, true);
      return;
    }
    close(v, "retired"); put(p, v);
  }
  /* to BALL: one finish a round, its own id, the title as detail.title */
  function log(p, run, k, o, won, title, pts, line, xp, left){
    const surfEn = RA().SURF[run.surf].name[0].toLowerCase();
    const label = ("The Draw · " + (title ? "Champion on " + surfEn + " · " + line + " v " + o.name : ROUNDS[k][0] + (left ? " left at " : won ? " won " : " lost ") + line + " v " + o.name)).slice(0, 80);
    R.ball.log("draw", { score: pts[0], max: pts[0] + pts[1], won, vs: true, mode: TIERS[run.tier].id, level: R.ball.LEVEL[o.lvl], xp, id: run.id + "-" + (k + 1),
      detail: Object.assign({ vs: o.name, round: k + 1, surf: run.surf, line, fmt: fmtAt(run, k), left: !!left }, title ? { title: true } : {}), label }, p);
    R.ball.event("game_finish", { game: "draw", round: k + 1, won, title, pts: pts[0], of: pts[0] + pts[1], left: !!left, level: o.lvl, opp: o.id, surf: run.surf, tier: TIERS[run.tier].id });
  }

  /* ---------- the screen ---------- */
  const esc = s => R.esc(s);
  const rn = k => R.L(ROUNDS[k]);
  function shelf(v){
    return '<div class="dr-shelf">' + SURFS.map(s => { const n = v.titles[s] || 0;
      return '<div class="dr-cup ' + s + (n ? " won" : "") + '"><i>' + CUP + (n > 1 ? "<em>×" + n + "</em>" : "") + "</i><b>" + esc(R.L(RA().SURF[s].name)) + "</b><small>" +
        (n ? T("Champion", "Kampioen") : T("No title yet", "Nog geen titel")) + "</small></div>"; }).join("") + "</div>";
  }
  /* the seven rounds: who, and how it went */
  function path(run){
    const sd = seeds(run.surf), k0 = run.res.length;
    return '<ol class="dr-path">' + run.opps.map((id, k) => {
      const o = RA().opp(id), r = run.res[k], now = !run.done && k === k0;
      const tag = r ? '<span class="dr-res ' + (r.w === 0 ? "w" : "l") + '">' + (r.w === 0 ? "✓ " : "✗ ") + esc(r.line) + "</span>" : now ? '<span class="dr-res now hs-pill">' + T("Next", "Nu") + "</span>" : "";
      return '<li class="' + (r ? (r.w === 0 ? "won" : "lost") : now ? "now" : "later") + '"><span class="dr-k">' + esc(R.L(SHORT[k])) + '</span><i class="av cpu">' + R.flag(o.flag) + "</i>" +
        '<span class="dr-who"><b>' + esc(o.name) + (sd[id] ? ' <small class="dr-seed">[' + sd[id] + "]</small>" : "") + "</b><em>" + esc(R.L(RA().LEVELS[o.lvl])) + " · " + esc(R.L(FMT_NAME[fmtAt(run, k)])) + "</em></span>" + tag + "</li>";
    }).join("") + "</ol>";
  }

  R.draw = function(el){
    let alive = true, inner = null, flash = null;
    const me = R.store.me;
    const top = ctx => R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu">' + R.chev + '</a><b class="hs-gtitle">' + T("The Draw", "Het toernooi") +
      (ctx ? '<small class="hs-gctx">' + esc(ctx) + "</small>" : "") + "</b><span></span></div>";
    const body = () => el.querySelector(".g-body");
    const stopInner = () => { if(inner){ const f = inner; inner = null; try { f(); } catch(e){} } };
    el.innerHTML = top() + '<div class="g-body">' + R.skel("daily", T("Making the draw…", "Het schema wordt gemaakt…")) + "</div>";
    R.qs.load().then(() => { if(alive) show(); }).catch(() => { if(alive) body().innerHTML = '<p class="empty hs-card quiet">' + T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens.") + "</p>"; });

    function show(){
      stopInner();
      /* each view of the Draw starts at its top (a round's end, leaving, a new draw), as a new screen does */
      if(typeof window.scrollTo === "function") window.scrollTo(0, 0);
      const v = get(me), run = v.run;
      /* a round whose last point was saved but not its end (the phone closed in between): settle it now */
      if(run && !run.done && run.live && run.live.s && run.live.s.done != null){ record(me, run.live.s, run.live.st); return show(); }
      if(run && !run.done) return board(v);
      if(run && run.done && flash) return over(v);
      setup(v);
    }

    /* no draw on: the shelf, the surface, the draw, the last one */
    function setup(v){
      R.paint(R.store.court);
      const last = v.run && v.run.done ? v.run : null;
      /* a first draw is the Club draw, a beginner's shot at a title; after that the last one played */
      let surf = last ? last.surf : "hard", tier = last && open(me, last.tier) ? last.tier : titlesOf(v) ? 0 : CLUB;
      const lastLine = last ? (last.done === "title" ? T("Champion on ", "Kampioen op ") + R.L(RA().SURF[last.surf].name).toLowerCase() :
        last.done === "retired" ? T("Left in the ", "Gestopt in de ") + rn(Math.min(6, last.res.length)).toLowerCase() : T("Out in the ", "Uitgeschakeld in de ") + rn(last.res.length - 1).toLowerCase()) : "";
      el.innerHTML = top() + '<div class="g-body"><div class="m-head hs-photo">' + R.photo("draw-head", "a-net") + '<h1 class="g-h">' + T("The Draw", "Het toernooi") + "</h1><p>" +
        T("Seven rounds to a title, against rising opponents. <b>Lose once and it’s over.</b>", "Zeven rondes naar een titel, tegen steeds sterkere tegenstanders. <b>Eén keer verliezen en het is voorbij.</b>") + "</p></div>" +
        '<h2 class="sub-h">' + T("Trophy shelf", "Prijzenkast") + "</h2>" + shelf(v) +
        (last ? '<p class="dr-last hs-meta">' + T("Last draw: ", "Vorige: ") + "<b>" + esc(lastLine) + "</b> · " + esc(R.L(RA().SURF[last.surf].name)) + "</p>" : "") +
        '<h2 class="sub-h">' + T("Surface", "Ondergrond") + '</h2><div class="chips" id="surf">' + SURFS.map(c => '<button data-v="' + c + '"' + (c === surf ? ' class="on"' : "") + '><i class="sw ' + c + '"></i>' + esc(R.L(RA().SURF[c].name)) + "</button>").join("") + '</div><p class="hint" id="surfsay"></p>' +
        '<h2 class="sub-h">' + T("Draw", "Schema") + '</h2><div class="seg" id="tier">' + ORDER.map(i => [TIERS[i], i]).map(([x, i]) => '<button data-v="' + i + '"' + (i === tier ? ' class="on"' : "") + (open(me, i) ? "" : " disabled") + ">" + (open(me, i) ? "" : '<i class="dr-lock" aria-hidden="true"></i>') + esc(R.L(x.tab || x.n)) + "</button>").join("") + '</div><p class="hint" id="tiersay"></p>' +
        '<div class="hs-rows m-how"><button class="hs-row" id="how"><span>' + T("How to play", "Zo speel je") + "<small>" + T("Rounds, lengths, surfaces and seeds", "Rondes, lengtes, ondergronden en geplaatsten") + "</small></span></button></div>" +
        '<div class="hs-sticky"><p class="count" id="mins"></p><button class="go hs-btn" id="go">' + T("Make the draw", "Maak het schema") + "</button></div></div>";
      const says = () => {
        el.querySelector("#surfsay").textContent = R.L(SURF_SAY[surf]);
        el.querySelector("#mins").textContent = tier === CLUB ? T("About 20 minutes in all, saved after every point.", "Ongeveer 20 minuten in totaal, bewaard na elk punt.") : T("About 25 minutes in all, saved after every point.", "Ongeveer 25 minuten in totaal, bewaard na elk punt.");
        el.querySelector("#tiersay").textContent = R.L(TIERS[tier].say) + (open(me, 1) ? "" : " " + T("Win the Open draw to open the Champions’ draw.", "Win het open schema en het kampioenenschema gaat open."));
      };
      el.querySelectorAll("#surf button").forEach(b => b.onclick = () => { surf = b.dataset.v; el.querySelectorAll("#surf button").forEach(x => x.classList.toggle("on", x === b)); R.paint(surf); R.sfx.bounce(surf); says(); });
      el.querySelectorAll("#tier button").forEach(b => b.onclick = () => { if(b.disabled) return; tier = +b.dataset.v; el.querySelectorAll("#tier button").forEach(x => x.classList.toggle("on", x === b)); R.sfx.tick(); says(); });
      says(); R.paint(surf);
      el.querySelector("#how").onclick = how;
      el.querySelector("#go").onclick = () => { R.sfx.unlock(); R.sfx.pock(0.8); start(me, surf, tier); flash = null; show(); };
      R.fx.stagger(body(), ".m-head, .sub-h, .dr-shelf, .dr-last, .chips, .seg, .hint, .m-how", 0);
    }

    /* a draw on: the next opponent, the path, play (or carry on) */
    function board(v){
      const run = v.run, k = run.res.length, o = RA().opp(run.opps[k]), sd = seeds(run.surf), live = run.live && run.live.s;
      R.paint(run.surf);
      const won = flash && flash.w === 0;
      el.innerHTML = top(R.L(RA().SURF[run.surf].name) + " · " + R.L(TIERS[run.tier].n)) + '<div class="g-body">' +
        (won ? '<div class="dr-ban hs-card"><b>' + T("Through to the ", "Door naar de ") + esc(rn(k).toLowerCase()) + "</b><span>" + T("Won ", "Gewonnen ") + esc(flash.line) + " · +" + flash.xp + " XP</span></div>" : "") +
        '<p class="dr-step hs-meta">' + T("Round ", "Ronde ") + (k + 1) + T(" of 7", " van 7") + "</p>" +
        '<div class="tb-opp dr-opp hs-card"><i class="av cpu">' + R.flag(o.flag) + "</i><span><small>" + esc(rn(k)) + " · " + esc(R.L(FMT_NAME[fmtAt(run, k)])) + "</small><b>" + esc(o.name) + "</b><em>“" + esc(R.L(o.nick)) + "” · " + esc(R.L(RA().LEVELS[o.lvl])) + (TIERS[run.tier].soft ? T(", club form", ", clubvorm") : "") + (sd[o.id] ? T(" · seed ", " · geplaatst ") + sd[o.id] : "") + "</em>" +
          '<em class="dr-line">' + esc(R.L(o.style)) + "</em></span></div>" +
        path(run) +
        '<div class="hs-rows m-how"><button class="hs-row" id="how"><span>' + T("How to play", "Zo speel je") + "<small>" + T("Rounds, lengths, surfaces and seeds", "Rondes, lengtes, ondergronden en geplaatsten") + "</small></span></button></div>" +
        '<button class="dr-quit" id="quit">' + T("Leave this draw", "Stop met dit schema") + "</button>" +
        '<div class="hs-sticky"><p class="count">' + (live ? T("Saved at ", "Bewaard bij ") + esc(sayScore(run.live.s)) + "." : T("Saved after every point: stop when you like.", "Bewaard na elk punt: stop wanneer je wilt.")) + "</p>" +
        '<button class="go hs-btn" id="go">' + (live ? T("Carry on", "Verder spelen") : T("Play the ", "Speel de ") + esc(rn(k).toLowerCase())) + "</button></div></div>";
      el.querySelector("#how").onclick = how;
      el.querySelector("#go").onclick = () => { R.sfx.unlock(); play(); };
      const q = el.querySelector("#quit"); let sure = 0;
      q.onclick = () => {
        if(sure){ clearTimeout(sure); retire(me); flash = { retired: true }; R.sfx.aww(); return show(); }
        q.textContent = live ? T("Sure? This round counts as lost", "Zeker? Deze ronde telt als verloren") : T("Sure? Tap again", "Zeker? Tik nog eens"); q.classList.add("sure"); R.fx.buzz(10);
        sure = setTimeout(() => { sure = 0; if(q.isConnected){ q.textContent = T("Leave this draw", "Stop met dit schema"); q.classList.remove("sure"); } }, 3000);
      };
      R.fx.stagger(body(), ".dr-ban, .dr-step, .dr-opp, .dr-path li, .m-how, .dr-quit", 0);
      if(won && flash.fresh){ flash.fresh = false; R.sfx.applause(1); }
    }

    /* one round, on app/match.js's court */
    function play(){
      const v = get(me), run = v.run, k = run.res.length, o = RA().opp(run.opps[k]), live = run.live && run.live.s ? run.live : null;
      const D = {
        opp: o.id, soft: TIERS[run.tier].soft || 0, surf: run.surf, server: run.srv[k], fmt: fmtAt(run, k), fmtName: R.L(FMT_NAME[fmtAt(run, k)]), title: rn(k),
        stopSay: ["Leave? This round waits for you", "Weg? Deze ronde wacht op je"],
        resume: live ? { s: live.s, st: live.st, say: sayScore(live.s) } : null,
        lock(){
          if(!live) R.ball.event("game_start", { game: "draw", round: k + 1, level: o.lvl, opp: o.id, surf: run.surf, tier: TIERS[run.tier].id, fmt: fmtAt(run, k) });
        },
        point(res, s, st){
          const w = get(me); if(!w.run || w.run.id !== run.id || w.run.done) return;
          w.run.live = { s: SC().clone(s), st: JSON.parse(JSON.stringify(st)) }; w.run.t = Date.now(); put(me, w);
        },
        end(){
          const w = get(me); if(!w.run || w.run.id !== run.id || !w.run.live) return;
          const r = record(me, w.run.live.s, w.run.live.st);
          flash = r ? Object.assign({ fresh: true, k }, r) : null;
        },
        report(){ if(alive) show(); },
        leave(){}
      };
      inner = R.match(el, D);
    }

    /* the run is over: a title, or out */
    function over(v){
      const run = v.run, title = run.done === "title", k = run.res.length - 1, last = run.res[k], o = last ? RA().opp(run.opps[k]) : null;
      R.paint(run.surf);
      const surfName = R.L(RA().SURF[run.surf].name);
      el.innerHTML = top(surfName + " · " + R.L(TIERS[run.tier].n)) + '<div class="g-body end">' +
        '<div class="dq-res dr-end ' + (title ? "ok" : "no") + '">' + (title ? '<i class="dr-big ' + run.surf + '">' + CUP + "</i>" : "") + "<b>" +
          (title ? T("Champion on ", "Kampioen op ") + esc(surfName.toLowerCase()) + "!" : run.done === "retired" ? T("You left the draw", "Je stopte met het schema") : T("Out in the ", "Uitgeschakeld in de ") + esc(rn(k).toLowerCase())) + "</b><span>" +
          (title ? T("Seven rounds, seven wins. The final: ", "Zeven rondes, zeven zeges. De finale: ") + esc(last.line) + T(" against ", " tegen ") + esc(o.name) + "." :
            run.done === "retired" ? T("A new draw is one tap away.", "Een nieuw schema is één tik verder.") :
            (last.left ? T("You left at ", "Je stopte bij ") : T("Lost ", "Verloren ")) + esc(last.line) + T(" against ", " tegen ") + esc(o.name) + " (" + esc(R.L(RA().LEVELS[o.lvl])) + ")." + (last.xp ? " +" + last.xp + " XP" : "")) + "</span></div>" +
        path(run) +
        '<h2 class="sub-h">' + T("Trophy shelf", "Prijzenkast") + "</h2>" + shelf(v) +
        (title && run.tier === 0 && v.hist.filter(h => h.title && h.tier !== CLUB).length === 1 ? '<p class="dr-unlock hs-card"><b>' + T("The Champions’ draw is open", "Het kampioenenschema is open") + "</b><span>" + T("A Champion waits in its final.", "In de finale wacht een kampioen.") + "</span></p>" : "") +
        '<div class="end-go">' + (run.done === "retired" ? "" : R.share.button(true)) + '<button class="go hs-btn' + (run.done === "retired" ? "" : " ghost dark") + '" id="again">' + T("New draw", "Nieuw schema") + '</button><a class="go ghost hs-btn dark" href="#play">Menu</a></div></div>';
      el.querySelector("#again").onclick = () => { flash = null; R.sfx.pock(0.8); window.scrollTo(0, 0); setup(get(me)); };
      if(run.done !== "retired") R.share.wire(body().querySelector(".share-btn"), () => R.share.draw(run, titlesOf(v)));
      R.fx.stagger(body(), ".dr-end, .dr-path li, .sub-h, .dr-shelf, .dr-unlock, .end-go", 0);
      if(flash && flash.fresh){ flash.fresh = false; if(title){ R.sfx.applause(1.6); R.fx.party(); later(() => R.fx.party(), 900); } else if(run.done === "out") R.sfx.aww(); }
      flash = null;
    }
    const later = (f, ms) => setTimeout(() => { if(alive) f(); }, ms);
    function how(){
      R.sheet("<h2>" + T("The Draw", "Het toernooi") + '</h2><div class="how">' + R.howDraw().map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>", "howsheet");
    }
    return () => { alive = false; stopInner(); };
  };

  /* How to play: the Draw's own rows, then the 3D court's (match.js HOW3) */
  R.howDraw = () => [[T("Seven rounds", "Zeven rondes"), T("First round to the final, against rising opponents from a field of thirty. Lose once and the draw is over; a new one is always there.", "Van de eerste ronde tot de finale, tegen steeds sterkere tegenstanders uit een veld van dertig. Eén keer verliezen en het schema is voorbij; er is altijd een nieuw.")],
    [T("The lengths", "De lengtes"), T("Rounds one to four: a tiebreak to 5. Quarter- and semi-final: a tiebreak to 7. The final: a short set, first to 3 games, and at deuce the next point takes the game. About 25 minutes in all.", "Ronde één tot vier: een tiebreak tot 5. Kwart- en halve finale: een tiebreak tot 7. De finale: een korte set, eerste tot 3 games, en bij deuce beslist het volgende punt de game. Ongeveer 25 minuten in totaal.")],
    [T("Saved", "Bewaard"), T("After every point. Stop when you like and carry on later, also after a reload: the draw waits for days.", "Na elk punt. Stop wanneer je wilt en speel later verder, ook na herladen: het schema wacht dagenlang.")],
    [T("The surface", "De ondergrond"), T("You pick it for the whole draw. Hard: the normal clock. Clay: more time, longer Live Balls. Grass: less time, heavier Live Balls. Some opponents have a favourite.", "Je kiest hem voor het hele schema. Hard: de normale klok. Gravel: meer tijd, langere live balls. Gras: minder tijd, zwaardere live balls. Sommige tegenstanders hebben een favoriet.")],
    [T("Three draws", "Drie schema’s"), T("The Club draw is for a first title: Club and County players on their club form, six tiebreaks to 5 and a short set in the final, about 20 minutes. The Open draw ends against a Tour pro. Win the Open draw and the Champions’ draw opens: tougher from the second round, a Champion in the final. The Club and Open draws always stay.", "Het clubschema is voor een eerste titel: club- en regiospelers in hun clubvorm, zes tiebreaks tot 5 en een korte set in de finale, ongeveer 20 minuten. Het open schema eindigt tegen een tourprof. Win het open schema en het kampioenenschema gaat open: zwaarder vanaf de tweede ronde, een kampioen in de finale. Het club- en het open schema blijven altijd.")],
    [T("Trophy shelf", "Prijzenkast"), T("Every title goes on your shelf, per surface: Champion on clay.", "Elke titel komt in je prijzenkast, per ondergrond: Kampioen op gravel.")]]
    .concat((R.HOW3 || []).map(h => [R.esc(R.L(h[0])), R.esc(R.L(h[1]))]));
  /* for the home's card: the draw on (round, opponent), or the shelf */
  R.drawState = p => { const v = get(p == null ? R.store.me : p), run = v.run && !v.run.done ? v.run : null;
    return { v, run, k: run ? run.res.length : -1, opp: run ? RA().opp(run.opps[run.res.length]) : null, titles: titlesOf(v) }; };
  R.drawStats = stats;
  R.drawShelf = p => shelf(get(p == null ? R.store.me : p));
  /* the share line: a square a round, the cup for a title */
  R.drawText = run => {
    const title = run.done === "title", k = run.res.length - 1, o = RA().opp(run.opps[Math.max(0, k)]), surf = R.L(RA().SURF[run.surf].name);
    return "RACKET " + T("The Draw", "Het toernooi") + " · " + surf + "\n" + run.res.map(r => r.w === 0 ? "\u{1F7E9}" : "⬛").join("") + (title ? "\u{1F3C6}" : "") + "\n" +
      (title ? T("Champion on ", "Kampioen op ") + surf.toLowerCase() + " (" + R.L(TIERS[run.tier].n) + ")" : T("Out in the ", "Uitgeschakeld in de ") + rn(k).toLowerCase() + T(", v ", ", tegen ") + o.name);
  };
  R.drawR = { KEY, ROUNDS, SHORT, FMT, FMT_NAME, TIERS, ORDER, CLUB, fmtAt, oppAt, read, get, put, make, start, record, retire, seeds, strength, stats, open, sayScore };
})(window.RACKET);
