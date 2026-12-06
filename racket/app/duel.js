/* Tiebreak Duel (round 5): two friends, one phone, head to head on the bank's questions, scored as a tiebreak.

   The rules: each point is one question for the player serving it, in a tiebreak's serve order (the first point, then
   two each). Right wins the point, wrong or late gives it to the other. First to 7, two clear. From 6-6 on the pressure
   is on: hard questions and 8 seconds instead of 12. So that it always ends, at 15-15 the next point wins (a tiebreak
   that long has never been seen on this phone: it needs fifteen right in a row from both).
   The phone is passed whenever the serve changes hands: a pass screen names who has it, and the question only shows
   once they tap.

   Saved (round 7): after the toss, each question shown and each answer, under racket.live's "duel" (app/store.js
   R.live, a day, phone only): the two players, the points, the questions asked, the question open and when its clock
   runs out. A reload or Stop and the setup (and the home) offer "Carry on": straight back to an open question with
   the time it has left (the clock ran on; none left is too late), else the pass screen. At the end the result goes to
   racket.duel, a head to head per pair (phone only), and to BALL through app/ball.js: id "duel" (made at the toss and
   kept in the save, so a carried-on duel logs once), player 0's result only (R.ball.log does that), each player's
   own XP on the phone (R.ball.XP.duel, at most 100). */
(function(R){
  const T = R.T, KEY = "racket.duel", HIST = 50, TO = 7, CAP = 30, QT = 12, QP = 8;
  const esc = s => R.esc(s);

  /* ---------- the rules (no DOM: _tests/round5-test.js) ---------- */
  /* who serves point n (0 first), when side `first` served the first point */
  const server = (n, first) => n === 0 ? first : Math.floor((n + 1) / 2) % 2 === 0 ? first : 1 - first;
  /* the winner's side, or null while it goes on */
  function winner(p){
    const [a, b] = p;
    if((a >= TO || b >= TO) && Math.abs(a - b) >= 2) return a > b ? 0 : 1;
    if(a + b > CAP && a !== b) return a > b ? 0 : 1;
    return null;
  }
  const pressure = p => p[0] >= TO - 1 && p[1] >= TO - 1;
  /* one point: the server's answer (g 0 right); returns the side that won it */
  const point = (srv, g) => g === 0 ? srv : 1 - srv;
  /* a duel's state, played point by point: { pts, n, first, log: [{ s, w, g, ace }] } */
  function create(first){ return { pts: [0, 0], n: 0, first, log: [], done: null }; }
  function play(d, g, ace){
    if(d.done != null) return d;
    const s = server(d.n, d.first), w = point(s, g);
    d.pts[w]++; d.log.push({ s, w, g, ace: !!(ace && g === 0) }); d.n++;
    d.done = winner(d.pts);
    return d;
  }
  /* the line, the winner's points first */
  const line = d => { const w = d.done == null ? 0 : d.done; return d.pts[w] + "–" + d.pts[1 - w]; };

  /* ---------- the save: a head to head per pair ---------- */
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && Array.isArray(v.hist) ? v : { hist: [] }; } catch(e){ return { hist: [] }; } };
  function remember(a, b, w, ln){
    const v = read(); v.hist.push({ a, b, w, line: ln, t: Date.now() });
    if(v.hist.length > HIST) v.hist.splice(0, v.hist.length - HIST);
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch(e){}
  }
  /* wins for a and b between the two of them */
  const h2h = (a, b) => read().hist.filter(m => (m.a === a && m.b === b) || (m.a === b && m.b === a)).reduce((r, m) => { r[m.w === a ? 0 : 1]++; return r; }, [0, 0]);

  R.duelR = { KEY, TO, CAP, server, winner, pressure, point, create, play, line, read, h2h };

  /* ---------- the screen ---------- */
  R.duel = function(el){
    let alive = true, timer = null, d = null, who = null, holder = null, asked = [], gid = null, open = null;
    const me = R.store.me, nm = i => R.store.players[i] || "?", first = i => esc(String(nm(i)).split(" ")[0]);
    const stop = () => { clearInterval(timer); timer = null; };
    const later = (f, ms) => setTimeout(() => { if(alive) f(); }, ms);
    let pick = null;
    try { pick = JSON.parse(localStorage.getItem("racket.match") || "{}").friend; } catch(e){}
    const bar = (title, ctx, right) => R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu" id="back">' + R.chev + '</a><b class="hs-gtitle">' + title + (ctx ? '<small class="hs-gctx">' + ctx + "</small>" : "") + "</b>" + (right || "<span></span>") + "</div>";
    const body = () => el.querySelector(".g-body");

    function setup(){
      const others = R.store.players.map((p, i) => i).filter(i => i !== me);
      if(!others.includes(pick)) pick = others[0];
      const hh = pick != null ? h2h(me, pick) : [0, 0], sv = saved();
      el.innerHTML = bar(T("Tiebreak Duel", "Tiebreakduel")) + '<div class="g-body"><div class="m-head hs-photo">' + R.photo("match-head", "a-net") +
        '<h1 class="g-h">' + T("Tiebreak Duel", "Tiebreakduel") + "</h1><p>" + T("Head to head on one phone. Each point is a question for the one serving: <b>right wins it, wrong gives it away.</b> First to 7, two clear.", "Eén tegen één op één telefoon. Elk punt is een vraag voor wie serveert: <b>goed wint het punt, fout geeft het weg.</b> Eerste tot 7, twee verschil.") + "</p></div>" +
        (sv ? R.live.card(esc(nm(sv.who[0])) + T(" v ", " tegen ") + esc(nm(sv.who[1])) + " · " + sv.d.pts[0] + "–" + sv.d.pts[1]) : "") +
        '<h2 class="sub-h">' + T("Against", "Tegen") + '</h2><div id="pick"></div>' +
        (pick != null && hh[0] + hh[1] ? '<p class="dd-h2h hs-meta">' + T("Between you: ", "Onderling: ") + "<b>" + first(me) + " " + hh[0] + "–" + hh[1] + " " + first(pick) + "</b></p>" : "") +
        '<div class="hs-rows m-how"><button class="hs-row" id="how"><span>' + T("How to play", "Zo speel je") + "<small>" + T("The serve order, 6-6 and passing the phone", "De volgorde van serveren, 6-6 en de telefoon doorgeven") + "</small></span></button></div>" +
        '<div class="hs-sticky"><p class="count" id="cnt">' + T("About 3 minutes.", "Ongeveer 3 minuten.") + '</p><button class="go hs-btn" id="go">' + T("Toss and play", "Tossen en spelen") + "</button></div></div>";
      const box = el.querySelector("#pick"), go = el.querySelector("#go");
      if(!others.length){
        box.innerHTML = '<div id="fr"></div><p class="hint">' + T("Two players, one phone. Who are you playing?", "Twee spelers, één telefoon. Tegen wie speel je?") + "</p>";
        R.addForm(box.querySelector("#fr"), T("Your friend’s name", "Naam van je vriend"), i => { pick = i; setup(); });
      } else {
        box.innerHTML = '<div class="players fr">' + others.map(i => '<button data-i="' + i + '"' + (i === pick ? ' class="on"' : "") + ">" + R.av(i) + "<b>" + esc(nm(i)) + "</b><span>" + (i === pick ? T("plays", "speelt") : T("pick", "kies")) + "</span></button>").join("") + "</div>";
        box.querySelectorAll("button").forEach(b => b.onclick = () => { pick = +b.dataset.i; R.sfx.tick(); setup(); });
      }
      el.querySelector("#how").onclick = () => R.sheet("<h2>" + T("Tiebreak Duel", "Tiebreakduel") + '</h2><div class="how">' + R.howDuel().map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>", "howsheet");
      go.disabled = true;
      const carry = el.querySelector("#carry");
      if(carry){ carry.disabled = true; carry.onclick = () => { R.sfx.unlock(); resume(sv); }; }
      R.qs.load().then(() => { if(!alive) return; go.disabled = pick == null || R.qs.count("all", "mix") < 20; if(carry) carry.disabled = false; })
        .catch(() => { if(alive) el.querySelector("#cnt").textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); });
      go.onclick = () => { R.sfx.unlock(); toss(); };
      R.fx.stagger(body(), ".m-head, .m-live, .sub-h, #pick, .dd-h2h, .m-how", 0);
    }

    /* ---------- the save (round 7) ---------- */
    /* a duel left part-way, its two players still on this phone */
    function saved(){
      const v = R.live.get("duel");
      return v && R.live.players(v.who) && v.d && Array.isArray(v.d.pts) && Array.isArray(v.d.log) && v.id ? v : null;
    }
    const save = () => R.live.put("duel", { id: gid, who, d: { pts: d.pts, n: d.n, first: d.first, log: d.log, done: d.done }, asked: asked.map(x => ({ id: x.q.id, g: x.g, s: x.s })), open });
    /* carried on: the score and the questions as they were; an open question comes back with the time it has left */
    function resume(v){
      gid = v.id; who = v.who.slice(); d = Object.assign(create(v.d.first), v.d); holder = null; open = null;
      asked = (v.asked || []).map(x => ({ q: R.qs.byId(x.id), g: x.g, s: x.s })).filter(x => x.q);
      /* a game on again: a level-up card waits for its end, as after game_start (no second start for BALL) */
      if(R.prog && R.prog.hold) R.prog.hold(true);
      if(d.done != null) return end();
      if(v.open && v.open.id){ holder = who[v.open.s]; return ask(v.open.s, v.open); }
      next();
    }

    /* the coin, then the first pass */
    function toss(){
      who = [me, pick]; d = create(Math.random() < 0.5 ? 0 : 1); holder = null; asked = []; open = null; gid = "duel-" + Date.now().toString(36);
      R.ball.event("game_start", { game: "duel", mode: "friends" });
      save();
      el.innerHTML = '<div class="walk">' + '<p class="lbl">' + T("Tiebreak Duel", "Tiebreakduel") + " · " + T("first to 7", "eerste tot 7") + "</p>" +
        '<div class="w-p w0">' + R.av(who[0]) + "<b>" + esc(nm(who[0])) + '</b></div><p class="w-vs hs-pill">vs</p><div class="w-p w1">' + R.av(who[1]) + "<b>" + esc(nm(who[1])) + "</b></div>" +
        '<div class="w-toss"><span class="coin" id="coin"><i>' + first(who[0]).charAt(0) + "</i><i>" + first(who[1]).charAt(0) + '</i></span><p id="tossay">' + T("The coin toss…", "De toss…") + "</p></div>" +
        '<button class="go hs-btn" id="play" hidden>' + T("Play", "Spelen") + "</button></div>";
      const coin = el.querySelector("#coin");
      coin.style.setProperty("--end", d.first ? "1980deg" : "1800deg");
      later(() => {
        coin.classList.add("flip");
        later(() => { el.querySelector("#tossay").innerHTML = "<b>" + esc(nm(who[d.first])) + "</b>" + T(" serves first.", " serveert eerst."); R.sfx.tick(); el.querySelector("#play").hidden = false; }, 1500);
      }, 500);
      el.querySelector("#play").onclick = () => next();
    }

    /* the scoreboard: both players, the points, a ball by the server */
    const board = srv => '<div class="dd-top"><div class="dd-board">' + [0, 1].map(i => '<div class="dd-row' + (srv === i ? " srv" : "") + (d.done === i ? " won" : "") + '"><i class="sb-ball"></i>' + R.av(who[i]) + "<b>" + esc(nm(who[i])) + '</b><span class="dd-pts">' + d.pts[i] + "</span></div>").join("") + "</div>" +
      '<div class="dd-grid" aria-hidden="true">' + d.log.map(p => '<i class="p' + p.w + (p.ace ? " ace" : "") + '"></i>').join("") + "</div></div>";
    /* the stop at the top: two taps, and the game waits (racket.live). Inside BALL a tap on a # link leaves at once
       (app.js), so this one is marked data-twice and leaves by R.go on the second tap */
    function stopper(){
      const b = el.querySelector("#back"); let sure = 0;
      b.dataset.twice = "1";
      b.onclick = e => {
        e.preventDefault();
        if(sure){ clearTimeout(sure); return R.go(b.getAttribute("href")); }
        b.classList.add("sure"); b.setAttribute("aria-label", T("Leave? Tap again", "Weg? Tik nog eens")); R.fx.buzz(10);
        el.querySelector(".dd-leave").hidden = false;
        sure = setTimeout(() => { sure = 0; b.classList.remove("sure"); const l = el.querySelector(".dd-leave"); if(l) l.hidden = true; }, 3000);
      };
    }
    /* the next point: a pass if the serve changed hands, then the question */
    function next(){
      if(d.done != null) return end();
      const s = server(d.n, d.first), p = who[s];
      if(holder === p) return ask(s);
      const left = d.n === 0 ? 1 : 2, hot = pressure(d.pts);
      el.innerHTML = bar(T("Tiebreak Duel", "Tiebreakduel"), d.pts[0] + "–" + d.pts[1]) + '<div class="g-body dd">' + board(s) + '<p class="dd-leave hs-meta" hidden>' + T("Tap the arrow again to leave. You can carry on later.", "Tik nog eens op de pijl om te stoppen. Je kunt later verder.") + "</p>" +
        '<div class="dd-pass hs-card' + (hot ? " hot" : "") + '"><p class="pass">' + T("Phone to ", "Telefoon naar ") + "<b>" + esc(nm(p)) + "</b></p>" +
        '<p class="hint">' + (hot ? T("6-6 or later: hard questions, 8 seconds. ", "6-6 of later: moeilijke vragen, 8 seconden. ") : "") + (left === 1 ? T("You serve one point.", "Jij serveert één punt.") : T("You serve two points.", "Jij serveert twee punten.")) + " " + T("The question shows when you tap.", "De vraag komt als je tikt.") + "</p>" +
        '<button class="go hs-btn" id="ready">' + R.av(p) + T("I’m ready", "Ik ben er klaar voor") + "</button></div></div>";
      stopper();
      R.sfx.tick(); R.fx.buzz(10);
      el.querySelector("#ready").onclick = () => { holder = p; R.sfx.tick(); ask(s); };
    }
    /* was: a question open at a reload (round 7), { id, opts, s, due }: the same one, the clock where it stands */
    function ask(s, was){
      const hot = pressure(d.pts), time = hot ? QP : QT;
      let q = was ? R.qs.byId(was.id) : null;
      if(q && was.opts && was.opts.length === q.opts.length && was.opts.every(o => q.opts.includes(o))) q.opts = was.opts.slice();
      if(!q) q = R.qs.pick("all", hot ? "hard" : "mix", 1)[0] || R.qs.pick("all", "mix", 1)[0];
      const due = was && was.due ? was.due : Date.now() + time * 1000, start = Math.max(0, Math.min(time, Math.ceil((due - Date.now()) / 1000)));
      open = { id: q.id, opts: q.opts, s, due }; save();
      el.innerHTML = bar(T("Tiebreak Duel", "Tiebreakduel"), d.pts[0] + "–" + d.pts[1]) + '<div class="g-body dd quiz' + (hot ? " hot" : "") + '">' + board(s) + '<p class="dd-leave hs-meta" hidden>' + T("Tap the arrow again to leave. You can carry on later.", "Tik nog eens op de pijl om te stoppen. Je kunt later verder.") + "</p>" +
        '<div class="tbar"><div class="clock" id="clk"><i id="bar"></i></div><span class="secs" id="secs">' + start + "</span></div>" +
        '<div class="qcard hs-q"><p class="lbl hs-meta">' + R.av(who[s]) + esc(nm(who[s])) + T(" serves", " serveert") + (hot ? ' · <span class="pq">' + T("Pressure", "Druk") + "</span>" : "") + '</p><p class="q hs-qtext">' + esc(q.q) + "</p></div>" +
        '<div class="answers hs-answers" id="ans">' + q.opts.map((o, k) => '<button class="hs-ans" data-k="' + k + '"><i class="k">' + "ABCD"[k] + "</i><span>" + esc(o) + "</span></button>").join("") + "</div>" +
        '<div class="after" id="after" hidden><p id="sub"></p><button class="go hs-btn" id="nx"></button></div></div>';
      stopper();
      R.fx.stagger(el.querySelector("#ans"), null, 1);
      if(hot) R.sfx.heart();
      /* the time counts from when the question first showed, so a reload can't buy an ace */
      const shown = due - time * 1000, b = el.querySelector("#bar"), secs = el.querySelector("#secs");
      b.style.transition = "none"; b.style.transform = "scaleX(" + (start / time) + ")";
      requestAnimationFrame(() => requestAnimationFrame(() => { b.style.transition = "transform " + start + "s linear"; b.style.transform = "scaleX(0)"; }));
      let done = false, left = start;
      const answer = k => {
        if(done) return; done = true; stop();
        const sec = Math.max(0, (Date.now() - shown) / 1000), pick = k >= 0 ? q.opts[k] : null, g = R.qs.grade(q, pick), ace = g === 0 && sec < 3;
        R.fb.note(q, g, sec * 1000); asked.push({ q, g, s });
        b.style.transition = "none"; b.style.transform = getComputedStyle(b).transform;
        el.querySelectorAll("#ans button").forEach((x, j) => { x.disabled = true; if(q.opts[j] === q.a) x.classList.add("right"); else if(j === k) x.classList.add("wrong", "g" + g); });
        play(d, g, ace); open = null; save();
        const w = d.log[d.log.length - 1].w;
        if(g === 0){ R.sfx.pock(ace ? 1.3 : 1); R.fx.buzz(10); if(ace) R.sfx.applause(0.6); } else { R.sfx.bad(); R.fx.buzz([30, 40, 30]); }
        el.querySelector(".dd-top").outerHTML = board(d.done == null ? server(d.n, d.first) : null);
        const cx = el.querySelector(".hs-gctx"); if(cx) cx.textContent = d.pts[0] + "–" + d.pts[1];
        const call = g === 0 ? (ace ? "Ace! " : "") + T("Point ", "Punt ") + first(who[w]) : (k < 0 ? T("Too late. ", "Te laat. ") : "Out. ") + T("Point ", "Punt ") + first(who[w]);
        el.querySelector("#sub").innerHTML = "<b>" + call + "</b> " + (g === 0 ? "" : T("Right answer: <b>", "Goed antwoord: <b>") + esc(q.a) + "</b>. ") + esc(q.sub || "") + R.fb.flag(q);
        el.querySelector("#after").className = "after " + (g === 0 ? "ok" : "no"); el.querySelector("#after").hidden = false;
        const nx = el.querySelector("#nx"), nxt = d.done == null ? who[server(d.n, d.first)] : null;
        nx.textContent = d.done != null ? T("Result", "Uitslag") : nxt === holder ? T("Next point", "Volgend punt") : T("Pass to ", "Geef aan ") + String(nm(nxt)).split(" ")[0];
        nx.onclick = () => next();
      };
      el.querySelectorAll("#ans button").forEach(x => x.onclick = () => answer(+x.dataset.k));
      /* nothing left on a carried-on question's clock: too late, at once */
      if(start <= 0) return answer(-1);
      timer = setInterval(() => {
        left--; secs.textContent = Math.max(0, left);
        if(left <= 3 && left > 0) R.sfx.tick();
        if(left <= 0) answer(-1);
      }, 1000);
    }

    function end(){
      const w = d.done, ln = line(d), id = gid || "duel-" + Date.now().toString(36);
      /* the save goes in the same moment BALL hears it: a reload after this can't log it again */
      R.live.drop("duel");
      remember(who[0], who[1], who[w], ln);
      /* both players' XP on the phone; BALL hears only the phone's first player (app/ball.js) */
      [0, 1].forEach(i => R.ball.log("duel", { score: d.pts[i], max: d.pts[0] + d.pts[1], won: w === i, vs: true, mode: "friends", xp: R.ball.XP.duel(d.pts[i], w === i), id,
        detail: { vs: nm(who[1 - i]), line: ln, pressure: d.n > 12 }, label: ("Tiebreak Duel · " + (w === i ? "Won " : "Lost ") + ln + " v " + nm(who[1 - i])).slice(0, 80) }, who[i]));
      R.ball.event("game_finish", { game: "duel", mode: "friends", pts: d.pts[0] + d.pts[1], line: ln, long: d.n > 12 });
      const hh = h2h(who[0], who[1]);
      el.innerHTML = bar(T("Tiebreak Duel", "Tiebreakduel"), first(who[0]) + " v " + first(who[1])) + '<div class="g-body end dd-end">' +
        '<div class="m-win">' + [0, 1].map(i => '<div class="m-side' + (i === w ? " won" : "") + '">' + R.av(who[i]) + "<b>" + first(who[i]) + "</b></div>").join('<p class="m-line">' + d.pts[0] + "–" + d.pts[1] + "</p>") + "</div>" +
        '<h1 class="verdict">' + esc(nm(who[w])) + T(" wins ", " wint ") + esc(ln) + "</h1>" +
        '<p class="hs-meta m-say">' + (d.n > 12 ? T("Past 6-6. What a tiebreak.", "Voorbij 6-6. Wat een tiebreak.") : T("Between you: ", "Onderling: ") + first(who[0]) + " " + hh[0] + "–" + hh[1] + " " + first(who[1])) + "</p>" +
        '<div class="dd-grid big">' + d.log.map(p => '<i class="p' + p.w + (p.ace ? " ace" : "") + '"></i>').join("") + "</div>" +
        '<p class="note">' + [0, 1].map(i => { const mine = d.log.filter(p => p.s === i); return first(who[i]) + ": " + mine.filter(p => p.g === 0).length + T(" of ", " van ") + mine.length + T(" right on serve", " goed op eigen opslag") + (mine.some(p => p.ace) ? ", " + mine.filter(p => p.ace).length + " ace" + (mine.filter(p => p.ace).length > 1 ? "s" : "") : ""); }).join(" · ") + "</p>" +
        '<details class="m-qs"><summary class="hs-row"><span>' + T("The questions", "De vragen") + " (" + asked.length + ')</span></summary><div class="review">' +
          asked.map(x => '<div class="' + (x.g ? "no" : "ok") + '"><span>' + R.av(who[x.s]) + esc(x.q.q) + "</span><b>" + esc(x.q.a) + "</b>" + R.fb.flag(x.q) + "</div>").join("") + "</div></details>" +
        '<div class="end-go"><button class="go hs-btn" id="again">' + T("Rematch", "Revanche") + '</button><a class="go ghost hs-btn dark" href="#play">Menu</a></div></div>';
      el.querySelector("#again").onclick = () => { R.sfx.pock(0.8); toss(); };
      R.sfx.applause(1.2); later(() => R.fx.party(), 300);
      R.fx.stagger(body(), ".m-win, .verdict, .m-say, .dd-grid, .note, .m-qs, .end-go", 0);
    }

    R.qs.load().catch(() => {});
    setup();
    return () => { alive = false; stop(); };
  };

  /* How to play, for its setup and the home */
  R.howDuel = () => [[T("A question a point", "Een vraag per punt"), T("Each point is one question for the player serving it. Right wins the point, wrong or too late gives it to the other.", "Elk punt is één vraag voor wie serveert. Goed wint het punt, fout of te laat geeft het aan de ander.")],
    [T("The serve order", "De volgorde"), T("As in a tiebreak: one point, then two each. The phone goes over when the serve changes hands, and the question only shows when the new server taps.", "Zoals in een tiebreak: één punt, daarna om en om twee. De telefoon gaat over als de opslag wisselt, en de vraag komt pas als de nieuwe serveerder tikt.")],
    [T("First to 7, two clear", "Eerste tot 7, twee verschil"), T("7–5 wins, 7–6 doesn’t: play on until someone is two points clear.", "7–5 wint, 7–6 niet: speel door tot iemand twee punten voor staat.")],
    [T("6-6: pressure", "6-6: druk"), T("From 6-6 on every question is hard and the clock runs 8 seconds, not 12. At 15-15 the next point wins.", "Vanaf 6-6 is elke vraag moeilijk en loopt de klok 8 seconden, niet 12. Bij 15-15 beslist het volgende punt.")],
    [T("Ace", "Ace"), T("Right within 3 seconds is an ace: the same point, a yellow square on the grid.", "Binnen 3 seconden goed is een ace: hetzelfde punt, een geel vakje in het overzicht.")]];
})(window.RACKET);
