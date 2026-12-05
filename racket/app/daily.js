/* Match point of the day: one hard question per date, the same on every phone. Each player gets
   one shot at it (friends on one phone: pick who is playing on Me, then pass the phone): right
   wins the match, wrong and your opponent saves the match point. 20 seconds.
   The shot is taken the moment the question shows: it is saved as missed right then, so backing
   out, reloading or leaving for BALL can't buy a second look. An answer writes over it. */
(function(R){
  const TIME = 20, T = R.T;

  R.daily = function(el){
    let timer = null, alive = true, open = null;
    const date = R.qs.today(), many = R.store.players.length > 1;
    el.innerHTML = R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu">' + R.chev + '</a><b class="hs-gtitle">' + T("Match point", "Matchpoint") + '<small class="hs-gctx">' + T("of the day", "van de dag") + " · " +
      new Date().toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "short" }) + "</small></b><span></span></div>" +
      '<div class="g-body">' + R.skel("daily", T("The crowd goes quiet…", "Het publiek wordt stil…")) + "</div>";
    const body = () => el.querySelector(".g-body");
    R.qs.load().then(() => { if(alive) start(); }).catch(() => { if(alive) body().innerHTML = '<p class="empty hs-card quiet">' + T("The question won’t load. Try again in a moment.", "De vraag laadt niet. Probeer het zo nog eens.") + "</p>"; });

    function who(){
      if(!many) return "";
      const day = R.store.daily(date);
      return '<div class="dq-who">' + R.store.players.map((p, i) => { const v = day[i]; return '<div class="' + (v ? (v.ok ? "ok" : "no") : "") + '">' + R.av(i) + "<b>" + R.esc(p) + "</b><em>" +
        (v ? (v.ok ? T("Won it", "Gewonnen") + " · " + (v.ms / 1000).toFixed(1) + " s" : T("Saved", "Weggewerkt")) : T("Not yet", "Nog niet")) + "</em></div>"; }).join("") + "</div>";
    }
    /* the days in a row and the days right, as BALL's stat tiles */
    function days(){
      const d = R.dailyCount(R.store.me);
      return '<div class="facts dq-facts"><div><b>' + d.streak + "</b><span>" + T("days in a row", "dagen op rij") + '</span></div><div><b>' + d.ok + "</b><span>" + T("days right", "dagen goed") + "</span></div></div>";
    }
    function start(){
      const mine = R.store.daily(date)[R.store.me], q = (mine && mine.id && R.qs.byId(mine.id)) || R.qs.daily(date);
      if(!q){ body().innerHTML = '<p class="empty hs-card quiet">' + T("No hard questions in the bank yet.", "Nog geen moeilijke vragen in de bank.") + "</p>"; return; }
      if(mine) return result(q, mine, false);
      body().innerHTML = '<div class="m-head hs-photo">' + R.photo("daily-head", "a-net") + '<h1 class="g-h">' + T("Match point", "Match&shy;point") + '</h1><p>' + T("One hard question, " + TIME + " seconds. Right and you win the match. Wrong and it’s saved. <b>" + (many ? "One shot each, per day." : "One shot a day.") + "</b>", "Eén moeilijke vraag, " + TIME + " seconden. Goed en je wint de partij. Fout en hij wordt weggewerkt. <b>" + (many ? "Eén kans per persoon, per dag." : "Eén kans per dag.") + "</b>") + "</p></div>" +
        days() + who() + '<div class="hs-sticky"><button class="go hs-btn" id="go">' + R.esc(R.store.name) + T(" to serve", " slaat op") + "</button></div>";
      R.fx.stagger(body(), null, 0);
      el.querySelector("#go").onclick = () => ask(q);
    }
    function ask(q){
      const t0 = performance.now(); let done = false;
      /* the lock: from here this player's shot is spent, as a miss, until an answer replaces it */
      R.store.setDaily(date, R.store.me, { ok: false, ms: TIME * 1000, g: 3, id: q.id, left: true });
      open = q;
      R.ball.event("game_start", { game: "daily" });
      R.sfx.heart(); setTimeout(() => R.sfx.call("Match point."), 300);
      body().innerHTML = '<div class="tbar"><div class="clock" id="clk"><i id="bar"></i></div><span class="secs" id="secs">' + TIME + "</span></div>" +
        '<div class="qcard dq-card qin hs-q"><p class="lbl hs-meta">' + T("Match point", "Matchpoint") + " · " + R.esc(R.qs.name(q.deck)) + '</p><p class="q hs-qtext">' + R.esc(q.q) + '</p></div><div class="answers hs-answers" id="ans">' +
        q.opts.map((o, k) => '<button class="hs-ans" data-k="' + k + '"><i class="k">' + "ABCD"[k] + "</i><span>" + R.esc(o) + "</span></button>").join("") + "</div>";
      R.fx.stagger(el.querySelector("#ans"), null, 1);
      const bar = el.querySelector("#bar");
      requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = "transform " + TIME + "s linear"; bar.style.transform = "scaleX(0)"; }));
      const answer = k => {
        if(done) return; done = true; clearInterval(timer);
        const pick = k >= 0 ? q.opts[k] : null, ok = pick === q.a, ms = Math.round(performance.now() - t0);
        const v = { ok, ms, g: R.qs.grade(q, pick), id: q.id };
        R.store.setDaily(date, R.store.me, v);
        R.fb.note(q, v.g, ms);
        open = null; logIt(v);
        el.querySelectorAll("#ans button").forEach((b, j) => { b.disabled = true; if(q.opts[j] === q.a) b.classList.add("right"); else if(j === k) b.classList.add("wrong", "g" + v.g); });
        if(ok){ R.sfx.pock(1.3); R.fx.buzz([20, 40, 20]); } else { R.sfx.bad(); R.fx.buzz([30, 40, 30]); }
        setTimeout(() => alive && result(q, v, true), ok ? 900 : 1300);
      };
      el.querySelectorAll("#ans button").forEach(b => b.onclick = () => answer(+b.dataset.k));
      let left = TIME;
      timer = setInterval(() => {
        left--; const s = el.querySelector("#secs"); if(s) s.textContent = Math.max(0, left);
        if(left <= 5){ const c = el.querySelector("#clk"); if(c) c.classList.add("low"); }
        if(left <= 5 && left > 0) R.sfx.heart();
        if(left <= 0) answer(-1);
      }, 1000);
    }
    /* to BALL: one finish (Your games, the Quiz table, Together) and the event */
    function logIt(v){
      const d = R.dailyCount(R.store.me);
      R.ball.log("daily", { score: v.ok ? 1 : 0, max: 1, mode: "daily", level: "hard", xp: R.ball.XP.daily(v.ok), detail: { date, id: v.id, ms: v.ms, left: !!v.left, streak: d.streak },
        label: "Match point of the day · " + (v.ok ? "won in " + (v.ms / 1000).toFixed(1) + " s" : v.left ? "left open, saved" : "saved") });
      R.ball.event("game_finish", { game: "daily", won: v.ok, ms: v.ms, left: !!v.left });
    }
    function result(q, v, fresh){
      body().innerHTML = '<div class="dq-res ' + (v.ok ? "ok" : "no") + '"><b>' + (v.ok ? T("Match won!", "Partij gewonnen!") : T("Saved!", "Weggewerkt!")) + "</b><span>" +
        (v.ok ? R.esc(R.store.name) + T(" wins it in ", " maakt het af in ") + (v.ms / 1000).toFixed(1) + T(" seconds.", " seconden.") : v.left ? T("You left the court with the question open, so it counts as saved. Tomorrow a new one.", "Je liep weg terwijl de vraag openstond, dus hij is weggewerkt. Morgen een nieuwe.") : T("The opponent saves the match point. Tomorrow a new one.", "De tegenstander werkt het matchpoint weg. Morgen een nieuwe.")) + "</span>" +
        "</div>" + days() +
        '<div class="qcard hs-q"><p class="lbl hs-meta">' + R.esc(R.qs.name(q.deck)) + '</p><p class="q hs-qtext">' + R.esc(q.q) + '</p></div><div class="after ' + (v.ok ? "ok" : "no") + '"><p>' + T("Answer: <b>", "Antwoord: <b>") + R.esc(q.a) + "</b>. " + R.esc(q.sub || "") + R.fb.flag(q) + "</p></div>" +
        who() + (many ? '<p class="note">' + T("Pass the phone: pick the next player on Me and open this card again.", "Geef de telefoon door: kies op Ik de volgende speler en open deze kaart opnieuw.") + "</p>" +
        '<div class="end-go"><a class="go hs-btn" href="#me">' + T("Switch player", "Wissel speler") + "</a>" + R.share.button() + '<a class="go ghost hs-btn dark" href="#play">Menu</a></div>' : '<div class="end-go">' + R.share.button(true) + '<a class="go ghost hs-btn dark" href="#play">Menu</a></div>');
      R.share.wire(body().querySelector(".share-btn"), () => R.share.daily(v, date));
      R.fx.stagger(body(), null, 0);
      if(fresh){
        if(v.ok){ R.sfx.applause(1.3); setTimeout(() => R.sfx.call("Game, set and match, " + R.store.name + "."), 500); setTimeout(() => alive && R.fx.party(), 300); }
        else R.sfx.aww();
      }
    }
    /* left with the question open: the lock stands, and BALL hears of the missed shot */
    return () => { alive = false; clearInterval(timer); if(open){ open = null; logIt(R.store.daily(date)[R.store.me] || { ok: false, ms: TIME * 1000, left: true }); } };
  };
})(window.RACKET);
