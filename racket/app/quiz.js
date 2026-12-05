/* Quiz: ten questions, 15 seconds each. A right answer is a shot and the speed decides how
   good: an ACE within 3 seconds (100), a WINNER within 6 (75), IN within 10 (50), JUST IN after
   that (25). A wrong answer is OUT; the nearly-right option (o[0]) is called "just wide".
   A round left part-way is kept (racket.quizrun, a day): the setup offers to carry on, and the
   question that was open when you left counts as missed, so leaving can't buy a second look. */
(function(R){
  const N = 10, TIME = 15;
  const T = R.T;
  const TIERS = [["mix", ["Mix", "Mix"]], ["easy", ["Easy", "Makkelijk"]], ["medium", ["Medium", "Gemiddeld"]], ["hard", ["Hard", "Moeilijk"]]];
  const SHOT = s => s < 3 ? [100, "Ace", "Ace"] : s < 6 ? [75, "Winner", "Winner"] : s < 10 ? [50, "In", "In"] : [25, "Just in", "Net in"];
  let pref = { deck: "all", tier: "mix" };
  /* the paused round: { p, deck, tier, ids, i, total, log: [{ id, pick, pts }], t } */
  const RUN = "racket.quizrun", DAY = 864e5;
  const paused = () => {
    try { const r = JSON.parse(localStorage.getItem(RUN) || "null");
      return r && r.p === R.store.me && Date.now() - r.t < DAY && r.i <= r.ids.length ? r : null; } catch(e){ return null; }
  };
  const pause = r => { try { localStorage.setItem(RUN, JSON.stringify(Object.assign(r, { t: Date.now() }))); } catch(e){} };
  const unpause = () => { try { localStorage.removeItem(RUN); } catch(e){} };
  R.quizPaused = paused;
  /* the title row (house.css .hs-gbar): the chevron back, the title with its context under it, a pill on the right */
  const bar = (back, title, ctx, right) => R.glow() + '<div class="g-top hs-gbar">' + back + '<b class="hs-gtitle">' + title + (ctx != null ? '<small class="hs-gctx" id="qn">' + ctx + "</small>" : "") + "</b>" + (right || "<span></span>") + "</div>";
  const menu = () => '<a class="back hs-back" href="#play" aria-label="Menu">' + R.chev + "</a>";

  R.quiz = function(el){
    let timer = null, alive = true;
    const stop = () => { clearInterval(timer); timer = null; };

    function setup(){
      el.innerHTML = bar(menu(), "") +
        '<div class="g-body">' + R.skel("setup", T("Opening a new can of balls…", "Nieuw blik ballen openen…")) + "</div>";
      R.qs.load().then(() => alive && draw()).catch(() => { if(alive) el.querySelector(".g-body").innerHTML = '<p class="empty hs-card quiet">' + T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens.") + "</p>"; });
      function draw(){
        const decks = ["all"].concat(R.qs.decks), run = paused();
        el.querySelector(".g-body").innerHTML =
          '<div class="m-head hs-photo">' + R.photo("quiz-head", "a-ball") + '<h1 class="g-h">Quiz</h1><p>' + T("Ten questions, " + TIME + " seconds each. Right within 3 seconds is an <b>ace</b>: 100 points.", "Tien vragen, " + TIME + " seconden per vraag. Binnen 3 seconden goed is een <b>ace</b>: 100 punten.") + "</p></div>" +
          (run ? '<div class="q-paused hs-card"><p><b>' + T("Your round is waiting", "Je ronde wacht") + "</b>" + (run.i >= run.ids.length ? T("All " + run.ids.length + " answered, " + run.total + " points. The result is still to see.", "Alle " + run.ids.length + " beantwoord, " + run.total + " punten. De uitslag moet je nog zien.") :
            T("Question " + (run.i + 1) + " of " + run.ids.length + ", " + run.total + " points so far. A question left open counts as missed.", "Vraag " + (run.i + 1) + " van " + run.ids.length + ", tot nu toe " + run.total + " punten. Een vraag die openstond telt als gemist.")) +
            '</p><button class="go hs-btn" id="resume">' + (run.i >= run.ids.length ? T("See the result", "Bekijk de uitslag") : T("Carry on", "Verder spelen")) + "</button></div>" : "") +
          '<div class="facts"><div><b>100</b><span>' + T("ace, within 3 s", "ace, binnen 3 s") + "</span></div><div><b>75</b><span>" + T("winner, within 6 s", "winner, binnen 6 s") + "</span></div><div><b>50</b><span>" + T("in, within 10 s", "in, binnen 10 s") + "</span></div></div>" +
          '<h2 class="sub-h">' + T("Topic", "Onderwerp") + '</h2><div class="chips" id="decks">' + decks.map(d => '<button data-v="' + d + '"' + (d === pref.deck ? ' class="on"' : "") + ">" + (d === "all" ? T("Everything", "Alles") : R.esc(R.qs.name(d))) + "</button>").join("") + "</div>" +
          '<h2 class="sub-h">' + T("Level", "Niveau") + '</h2><div class="seg" id="tiers">' + TIERS.map(([v, l]) => '<button data-v="' + v + '"' + (v === pref.tier ? ' class="on"' : "") + ">" + R.L(l) + "</button>").join("") + "</div>" +
          '<div class="hs-sticky"><p class="count" id="cnt"></p><button class="go hs-btn' + (run ? " ghost dark" : "") + '" id="go">' + (run ? T("Start a new round", "Nieuwe ronde") : T("Play", "Spelen")) + "</button></div>";
        const upd = () => {
          const c = R.qs.count(pref.deck, pref.tier);
          el.querySelector("#cnt").textContent = T(c + " questions in this set", c + " vragen in deze set");
          el.querySelector("#go").disabled = c < 4;
        };
        [["#decks", "deck"], ["#tiers", "tier"]].forEach(([id, k]) => el.querySelectorAll(id + " button").forEach(b => b.onclick = () => {
          pref[k] = b.dataset.v; el.querySelectorAll(id + " button").forEach(x => x.classList.toggle("on", x === b)); upd();
        }));
        el.querySelector("#go").onclick = () => { unpause(); play(R.qs.pick(pref.deck, pref.tier, N)); };
        if(run) el.querySelector("#resume").onclick = () => resume(run);
        upd();
        R.fx.stagger(el.querySelector(".g-body"), null, 0);
      }
    }

    /* a paused round back on court: its questions in today's language, the answers as they were */
    function resume(run){
      const list = run.ids.map(R.qs.byId);
      if(list.some(q => !q)){ unpause(); return setup(); }
      pref = { deck: run.deck, tier: run.tier };
      play(list, { i: run.i, total: run.total, log: run.log.map(l => ({ q: R.qs.byId(l.id), pick: l.pick, pts: l.pts })) });
    }
    function play(list, from){
      let i = from ? from.i : 0, total = from ? from.total : 0;
      const log = from ? from.log : [];
      /* next: the question to come back to; cur: the one on screen, saved as missed */
      const save = (next, cur) => pause({ p: R.store.me, deck: pref.deck, tier: pref.tier, ids: list.map(q => q.id), i: next, total,
        log: log.map(l => ({ id: l.q.id, pick: l.pick, pts: l.pts })).concat(cur ? [{ id: cur.id, pick: null, pts: 0 }] : []) });
      if(!from) R.ball.event("game_start", { game: "quiz", deck: pref.deck, tier: pref.tier });
      el.innerHTML = bar('<a class="back hs-back" href="#play" aria-label="Stop">' + R.chev + "</a>", "Quiz", "", '<span class="pts" id="tot">' + total + "</span>") +
        '<div class="g-body quiz"><div class="pips hs-pips" id="pips">' + list.map((x, j) => j < log.length ? '<i class="' + (log[j].pts === 100 ? "max" : log[j].pts ? "ok" : "no") + '"></i>' : "<i></i>").join("") + '</div><div class="tbar"><div class="clock" id="clk"><i id="bar"></i></div><span class="secs" id="secs"></span></div>' +
        '<div class="qcard hs-q" id="qc"><p class="lbl hs-meta" id="qd"></p><p class="q hs-qtext" id="q"></p></div><div class="answers hs-answers" id="ans"></div>' +
        '<div class="after" id="after" hidden><p id="sub"></p><button class="go hs-btn" id="nx"></button></div></div><div class="shot" id="shot"></div>';
      const $ = s => el.querySelector(s);
      function ask(){
        const q = list[i], t0 = performance.now(); let done = false;
        /* the question is on screen: if the round is left now, it comes back with this one missed */
        save(i + 1, q);
        $("#qn").textContent = T("Question ", "Vraag ") + (i + 1) + T(" of ", " van ") + list.length;
        $("#q").textContent = q.q;
        $("#qd").textContent = R.qs.name(q.deck);
        R.fx.bump($("#qc"), "qin");
        el.querySelectorAll("#pips i").forEach((p, j) => p.classList.toggle("cur", j === i));
        $("#after").hidden = true;
        $("#ans").innerHTML = q.opts.map((o, k) => '<button class="hs-ans" data-k="' + k + '"><i class="k">' + "ABCD"[k] + "</i><span>" + R.esc(o) + "</span></button>").join("");
        R.fx.stagger($("#ans"), null, 1);
        const clk = $("#clk"), secs = $("#secs"); clk.classList.remove("low"); secs.className = "secs"; secs.textContent = TIME;
        const bar = $("#bar"); bar.style.transition = "none"; bar.style.transform = "scaleX(1)";
        requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = "transform " + TIME + "s linear"; bar.style.transform = "scaleX(0)"; }));
        const answer = k => {
          if(done) return; done = true; stop();
          const s = (performance.now() - t0) / 1000, pick = k >= 0 ? q.opts[k] : null, g = R.qs.grade(q, pick);
          const shot = g === 0 ? SHOT(s) : null, pts = shot ? shot[0] : 0;
          total += pts; log.push({ q, pick, pts }); R.fb.note(q, g, s * 1000);
          save(i + 1, null);
          bar.style.transition = "none"; bar.style.transform = getComputedStyle(bar).transform;
          el.querySelectorAll("#ans button").forEach((b, j) => { b.disabled = true; if(q.opts[j] === q.a) b.classList.add("right"); else if(j === k) b.classList.add("wrong", "g" + g); });
          clk.classList.remove("low");
          el.querySelectorAll("#pips i")[i].className = pts === 100 ? "max" : pts ? "ok" : "no";
          if(pts){ R.fx.count($("#tot"), total, { from: total - pts, dur: 500 }); R.fx.bump($("#tot")); R.fx.buzz(10); } else R.fx.buzz([30, 40, 30]);
          const v = $("#shot");
          v.className = "shot show" + (pts === 100 ? " ace" : pts ? "" : " out");
          v.innerHTML = pts ? "<b>" + T(shot[1], shot[2]) + "</b><span>+" + pts + "</span>" : "<b>" + (k < 0 ? T("Too late", "Te laat") : g === 1 ? T("Just wide", "Net naast") : "Out") + "</b>";
          /* the call goes over the question, never over the answers: the right one is lit under it at once */
          const qr = $("#qc").getBoundingClientRect(), ar = $("#ans").getBoundingClientRect(), half = v.offsetHeight / 2;
          v.style.top = Math.max(half + 8, Math.min(qr.top + qr.height / 2, ar.top - half - 6)) + "px";
          if(pts){ R.sfx.pock(pts === 100 ? 1.3 : 1); setTimeout(() => R.sfx.bounce(R.store.court), 160); } else R.sfx.bad();
          if(pts === 100){ setTimeout(() => R.sfx.applause(0.6), 200); R.fx.sparks(v); }
          setTimeout(() => { v.className = "shot"; }, 800);
          $("#sub").innerHTML = (g === 0 ? "" : (g === 1 && k >= 0 ? T("Close! ", "Bijna! ") : "") + T("Right answer: <b>", "Goed antwoord: <b>") + R.esc(q.a) + "</b>. ") + R.esc(q.sub || "") + R.fb.flag(q);
          $("#after").className = "after " + (g === 0 ? "ok" : g === 1 && k >= 0 ? "g1" : "no");
          $("#after").hidden = false;
          $("#nx").textContent = i + 1 < list.length ? T("Next", "Volgende") : T("Result", "Uitslag");
          $("#nx").onclick = () => { i++; i < list.length ? ask() : end(); };
        };
        el.querySelectorAll("#ans button").forEach(b => b.onclick = () => answer(+b.dataset.k));
        let left = TIME;
        timer = setInterval(() => {
          left--; secs.textContent = Math.max(0, left);
          if(left <= 4){ clk.classList.add("low"); secs.className = "secs"; void secs.offsetWidth; secs.className = "secs low"; }
          if(left <= 3 && left > 0) R.sfx.tick();
          if(left <= 0) answer(-1);
        }, 1000);
      }
      function end(){
        unpause();
        const nb = R.store.result("quiz", total);
        R.store.result("quiz:" + pref.deck, total);
        const aces = log.filter(l => l.pts === 100).length, right = log.filter(l => l.pts).length;
        R.ball.log("quiz", { score: total, max: N * 100, mode: pref.deck, level: pref.tier, xp: R.ball.XP.quiz(right, aces), detail: { right, aces, n: log.length },
          label: right + " of " + N + " right · " + total + " points" });
        R.ball.event("game_finish", { game: "quiz", score: total, right, aces, deck: pref.deck, tier: pref.tier });
        const verdict = total >= 850 ? T("Champion stuff.", "Kampioenswerk.") : total >= 650 ? T("Top-ten form.", "Top tien-vorm.") : total >= 400 ? T("Solid club player.", "Degelijke clubspeler.") : T("Still warming up.", "Nog aan het inslaan.");
        const rec = (R.store.rec(R.store.me, "quiz") || {}).best || 0;
        el.innerHTML = bar(menu(), "Quiz", R.esc(R.store.name) + " · " + (pref.deck === "all" ? T("Everything", "Alles") : R.esc(R.qs.name(pref.deck)))) +
          '<div class="g-body end"><div class="score-hero"><span class="huge" id="big">' + total + "</span><small>" + T("of 1000", "van de 1000") + "</small></div>" +
          (nb ? '<p class="nb">' + T("New record", "Nieuw record") + "</p>" : "") + '<h1 class="verdict">' + verdict + "</h1>" +
          '<p class="hs-meta">' + T(right + " of " + log.length + " right, " + aces + (aces === 1 ? " ace" : " aces") + ".", right + " van de " + log.length + " goed, " + aces + (aces === 1 ? " ace" : " aces") + ".") + "</p>" +
          '<div class="hs-pips">' + log.map(l => '<i class="' + (l.pts ? "hit" : "miss") + '"></i>').join("") + "</div>" +
          '<div class="stats"><div><b><em data-count="' + right + '">' + right + "</em>/" + log.length + "</b><span>" + T("right", "goed") + '</span></div><div><b data-count="' + aces + '">' + aces + "</b><span>" + T("aces", "aces") + '</span></div><div><b data-count="' + rec + '">' + rec + "</b><span>record</span></div></div>" +
          '<div class="review">' + log.map(l => '<div class="' + (l.pts === 100 ? "mx" : l.pts ? "ok" : "no") + '"><span>' + R.esc(l.q.q) + "</span><b>" + R.esc(l.q.a) + "</b><i>" + (l.pts || "–") + "</i>" + R.fb.flag(l.q) + "</div>").join("") + "</div>" +
          '<div class="end-go"><button class="go hs-btn" id="again">' + T("Play again", "Nog een keer") + '</button><a class="go ghost hs-btn dark" href="#play">Menu</a></div></div>';
        el.querySelector("#again").onclick = () => { unpause(); play(R.qs.pick(pref.deck, pref.tier, N)); };
        R.fx.count(el.querySelector("#big"), total, { dur: 1300 });
        R.fx.counts(el.querySelector(".stats"), { delay: 500 });
        R.fx.stagger(el.querySelector(".g-body"), ".verdict, .hs-meta, .hs-pips, .stats, .review > div, .end-go", 2);
        if(nb){ R.sfx.chime(); setTimeout(() => alive && R.fx.party(), 700); }
        else if(total >= 650) setTimeout(() => { if(alive){ R.fx.sparks(el.querySelector("#big")); R.sfx.applause(0.8); } }, 1200);
      }
      if(from && i >= list.length) end(); else ask();
    }

    setup();
    return () => { alive = false; stop(); };
  };
})(window.RACKET);
