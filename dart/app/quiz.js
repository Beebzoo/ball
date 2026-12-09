/* Quiz: ten questions, per sport.
   Darts: every right answer is a "visit": the faster, the higher (180 within 4 s, 140, 100,
   60). A wrong answer or no answer is a bust (0).
   Snooker: every right answer pots a red and a colour: the faster, the higher the colour
   (red + black = 8 within 4 s, pink 7, blue 6, brown 5). A wrong answer is a miss: no points,
   and the break starts again. Max 80; the best run is your break. */
(function(D){
  const N = 10, TIME = 15;
  const T = D.T;
  const TIERS = [["mix", ["Mix", "Mix"]], ["easy", ["Easy", "Makkelijk"]], ["medium", ["Medium", "Gemiddeld"]], ["hard", ["Hard", "Moeilijk"]]];
  const COLOUR = [[8, "black", ["Red and black", "Rood en zwart"]], [7, "pink", ["Red and pink", "Rood en roze"]], [6, "blue", ["Red and blue", "Rood en blauw"]], [5, "brown", ["Red and brown", "Rood en bruin"]]];
  const SP = {
    darts: { key: "quiz", max: 1800, back: "#spelen-oche", top: 180, load: ["Grabbing the darts…", "Pijlen pakken…"],
      pts: s => s < 4 ? 180 : s < 7 ? 140 : s < 11 ? 100 : 60,
      lead: () => T("Ten questions, " + TIME + " seconds each. Right within 4 seconds is <b>180</b>.", "Tien vragen, " + TIME + " seconden per vraag. Binnen 4 seconden goed is <b>180</b>."),
      facts: () => [["10", T("questions", "vragen")], [TIME + "s", T("per question", "per vraag")], ["180", T("right within 4 s", "goed binnen 4 s")]],
      verdict: t => t >= 1440 ? T("World champion stuff.", "Wereldkampioen-niveau.") : t >= 1000 ? T("That’s top-flight darts.", "Dat is topdarts.") : t >= 600 ? T("Nice pub darts.", "Lekker gegooid in het café.") : T("Still warming up.", "Even inwerpen nog."),
      rules: () => T("<p>Ten questions from the topic and level you pick, " + TIME + " seconds each. A right answer is a visit: the faster, the higher.</p><p><b>180</b> within 4 seconds, <b>140</b> within 7, <b>100</b> within 11, after that <b>60</b>. A wrong answer, or none, is a bust: 0.</p><p>Ten times 180 is the maximum, 1800.</p>", "<p>Tien vragen uit het onderwerp en niveau dat je kiest, " + TIME + " seconden per vraag. Een goed antwoord is een beurt: hoe sneller, hoe hoger.</p><p><b>180</b> binnen 4 seconden, <b>140</b> binnen 7, <b>100</b> binnen 11, daarna <b>60</b>. Fout of geen antwoord is bust: 0.</p><p>Tien keer 180 is het maximum, 1800.</p>"),
      good: 1000 },
    snooker: { key: "squiz", max: 80, back: "#spelen-tafel", top: 8, load: ["Chalking the cue…", "Keu krijten…"],
      pts: s => s < 4 ? 8 : s < 7 ? 7 : s < 11 ? 6 : 5,
      lead: () => T("Ten questions, " + TIME + " seconds each. Every right answer pots a red and a colour: within 4 seconds it’s <b>the black</b>. A wrong one ends your break.", "Tien vragen, " + TIME + " seconden per vraag. Elk goed antwoord pot een rode en een kleur: binnen 4 seconden is het <b>de zwarte</b>. Fout beëindigt je break."),
      facts: () => [["10", T("questions", "vragen")], [TIME + "s", T("per question", "per vraag")], ["80", T("ten reds and blacks", "tien rood-zwart")]],
      verdict: t => t >= 72 ? T("World-stage stuff.", "Wereldpodium-niveau.") : t >= 56 ? T("That’s a TV table.", "Dat is een tv-tafel.") : t >= 35 ? T("Nice club snooker.", "Lekker gespeeld in de club.") : T("Still chalking up.", "Nog even krijten."),
      rules: () => T("<p>Ten questions, " + TIME + " seconds each. Every right answer pots a red and a colour: the black within 4 seconds, then the pink, the blue and the brown.</p><p>A wrong answer is a miss: no points, and your break starts again. The maximum is 80; your best run is your break.</p>", "<p>Tien vragen, " + TIME + " seconden per vraag. Elk goed antwoord pot een rode en een kleur: de zwarte binnen 4 seconden, dan de roze, de blauwe en de bruine.</p><p>Fout is een misser: geen punten, en je break begint opnieuw. Het maximum is 80; je beste reeks is je break.</p>"),
      good: 56 }
  };
  const prefs = { darts: { deck: "alles", tier: "mix" }, snooker: { deck: "alles", tier: "mix" } };

  D.quiz = function(el, sport){
    sport = sport === "snooker" ? "snooker" : "darts";
    const S = SP[sport], pref = prefs[sport], sn = sport === "snooker";
    let timer = null, alive = true;
    const stop = () => { if(timer){ timer.stop(); timer = null; } };
    const deckName = d => d === "alles" ? T("Everything", "Alles") : D.esc(D.qs.name(d));

    function setup(){
      el.innerHTML = '<div class="g-top">' + D.back(S.back, "Menu") + "<b>" + (sn ? T("Snooker quiz", "Snookerquiz") : "Quiz") + "</b><span></span></div>" + D.band(sn ? "squiz-head" : "quiz-head") +
        '<div class="g-body">' + D.skel("quiz", T(S.load[0], S.load[1])) + "</div>";
      D.qs.load().then(() => alive && draw()).catch(() => { if(alive) el.querySelector(".g-body").innerHTML = D.empty(T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens.")); });
      function draw(){
        const decks = ["alles"].concat(D.qs.decks(sport));
        if(!decks.includes(pref.deck)) pref.deck = "alles";
        el.querySelector(".g-body").innerHTML =
          '<p class="lead">' + S.lead() + "</p>" +
          '<div class="facts">' + S.facts().map(f => "<div><b>" + f[0] + "</b><span>" + f[1] + "</span></div>").join("") + "</div>" +
          '<h2 class="sub-h">' + T("Topic", "Onderwerp") + '</h2><div class="chips" id="decks">' + decks.map(d => '<button data-v="' + d + '"' + (d === pref.deck ? ' class="on"' : "") + ">" + deckName(d) + "</button>").join("") + "</div>" +
          '<h2 class="sub-h">' + T("Level", "Niveau") + '</h2><div class="chips" id="tiers">' + TIERS.map(([v, l]) => '<button data-v="' + v + '"' + (v === pref.tier ? ' class="on"' : "") + ">" + T(l[0], l[1]) + "</button>").join("") + "</div>" +
          D.rules(S.rules()) +
          '<div class="d-goon hs-sticky"><p class="count" id="cnt"></p><button class="go" id="go">' + (sn ? T("Break off", "Afstoten") : "Game on") + "</button></div>";
        const upd = () => {
          const c = D.qs.count(pref.deck, pref.tier, sport);
          const r = !sn && D.store.rec(D.store.me, S.key + "@" + pref.tier);
          el.querySelector("#cnt").textContent = T(c + " questions in this set", c + " vragen in deze bak") + (r ? T(" · record on " + tierName(pref.tier).toLowerCase() + " ", " · record op " + tierName(pref.tier).toLowerCase() + " ") + r.best : "");
          el.querySelector("#go").disabled = c < 4;
        };
        [["#decks", "deck"], ["#tiers", "tier"]].forEach(([id, k]) => el.querySelectorAll(id + " button").forEach(b => b.onclick = () => {
          pref[k] = b.dataset.v; el.querySelectorAll(id + " button").forEach(x => x.classList.toggle("on", x === b)); upd();
        }));
        el.querySelector("#go").onclick = () => play(D.qs.pick(pref.deck, pref.tier, N, sport));
        upd();
        D.fx.stagger(el.querySelector(".g-body"), null, 0);
      }
    }

    function play(list){
      let i = 0, total = 0, brk = 0, hb = 0, log = [];
      if(!sn) D.ball.event("game_start", { game: "quiz", deck: pref.deck, level: pref.tier });
      el.innerHTML = '<div class="g-top">' + D.back(S.back, "Stop") + '<b id="qn"></b><span class="chalk sm" id="tot">0</span></div>' +
        '<div class="g-body quiz"><div class="pips" id="pips">' + list.map(() => "<i></i>").join("") + '</div><div class="tbar"><div class="clock" id="clk"><i id="bar"></i></div><span class="secs" id="secs"></span></div>' +
        (sn ? '<p class="q-brk" id="brk">' + T("Break", "Break") + " <b>0</b></p>" : "") +
        '<div class="qcard" id="qc"><p class="lbl" id="qd"></p><p class="q" id="q"></p></div><div class="answers" id="ans"></div>' +
        '<div class="after" id="after" hidden>' + (sn ? "" : '<p class="q-res" id="res" aria-live="polite"></p>') + '<p id="sub"></p><button class="go" id="nx"></button></div></div><div class="visit' + (sn ? " sn" : "") + '" id="vis"></div>';
      const $ = s => el.querySelector(s);
      function ask(){
        const q = list[i]; let done = false;
        $("#qn").textContent = T("Question ", "Vraag ") + (i + 1) + " / " + list.length;
        $("#q").textContent = q.q;
        $("#qd").textContent = D.qs.name(q.deck);
        D.fx.bump($("#qc"), "qin");
        el.querySelectorAll("#pips i").forEach((p, j) => p.classList.toggle("cur", j === i));
        $("#after").hidden = true;
        $("#ans").innerHTML = q.opts.map((o, k) => '<button data-k="' + k + '"><i>' + "ABCD"[k] + "</i><span>" + D.esc(o) + "</span></button>").join("");
        D.fx.stagger($("#ans"), null, 1);
        const clk = $("#clk"), secs = $("#secs"); clk.classList.remove("low"); secs.className = "secs"; secs.textContent = TIME;
        const bar = $("#bar");
        /* the time it took, without any time out of sight: the clock stops then (clock.js) */
        const clock = () => timer ? timer.used() / 1000 : TIME;
        const answer = k => {
          if(done) return; done = true;
          const secs = clock(); stop();
          const right = k >= 0 && q.opts[k] === q.a, pts = right ? S.pts(secs) : 0;
          total += pts; log.push({ q, pick: k >= 0 ? q.opts[k] : null, pts });
          if(pts){ brk += pts; hb = Math.max(hb, brk); } else brk = 0;
          el.querySelectorAll("#ans button").forEach((b, j) => { b.disabled = true; if(q.opts[j] === q.a) b.classList.add("right"); else if(j === k) b.classList.add("wrong"); });
          clk.classList.remove("low");
          const pip = el.querySelectorAll("#pips i")[i]; pip.className = pts === S.top ? "max" : pts ? "ok" : "no";
          if(pts){ D.fx.count($("#tot"), total, { from: total - pts, dur: 500 }); D.fx.bump($("#tot")); D.fx.buzz(10); } else D.fx.buzz([30, 40, 30]);
          if(sn){ const b = $("#brk"); b.innerHTML = T("Break", "Break") + " <b>" + brk + "</b>"; D.fx.bump(b); }
          const v = $("#vis");
          if(sn){
            const c = COLOUR.find(x => x[0] === pts);
            v.className = "visit sn show" + (pts === 8 ? " max" : pts ? "" : " bust");
            v.innerHTML = pts ? '<span class="vb"><i class="bl red"></i><i class="bl ' + c[1] + '"></i></span><b>' + pts + "</b><span>" + T(c[2][0], c[2][1]) + "</span>" : "<b>" + T("Miss", "Mis") + "</b><span>" + (k < 0 ? T("Too late", "Te laat") : T("The break is over", "De break is voorbij")) + "</span>";
            if(pts){ D.sfx.pot ? D.sfx.pot() : D.sfx.thud(); } else D.sfx.bad();
          } else {
            /* the visit as a calm line under the card (the house has no overprint): the score in a chip, a bust in coral */
            const res = $("#res");
            res.className = "q-res" + (pts === 180 ? " max" : pts ? " ok" : " bust");
            res.innerHTML = '<b class="v-chip">' + (pts || "0") + "</b><span>" + (pts === 180 ? "One hundred and eighty!" : pts ? T("Right", "Goed") : "Bust" + (k < 0 ? " · " + T("too late", "te laat") : "")) + "</span>";
            if(pts) D.sfx.thud(); else D.sfx.bad();
            if(pts === 180){ setTimeout(() => D.sfx.call("One hundred and eighty!"), 120); setTimeout(() => alive && D.fx.sparks(res.querySelector(".v-chip")), 60); }
          }
          if(sn && pts === 8) D.fx.sparks(v, ["#ffd2bd", "#f2f2f2", "#ff6a26"]);
          if(sn) setTimeout(() => { v.className = "visit sn"; }, 1300);
          $("#sub").innerHTML = (right ? "" : T("Right answer: <b>", "Goed antwoord: <b>") + D.esc(q.a) + "</b>. ") + D.esc(q.sub || "");
          $("#after").hidden = false;
          $("#nx").textContent = i + 1 < list.length ? T("Next", "Volgende") : T("Result", "Uitslag");
          $("#nx").onclick = () => { i++; i < list.length ? ask() : end(); };
        };
        el.querySelectorAll("#ans button").forEach(b => b.onclick = () => answer(+b.dataset.k));
        stop();
        timer = D.clock(TIME * 1000, () => { if(alive) answer(-1); }, { bar, tick: left => {
          if(left >= TIME) return;
          secs.textContent = Math.max(0, left);
          if(left <= 4){ clk.classList.add("low"); secs.className = "secs"; void secs.offsetWidth; secs.className = "secs low"; }
          if(left <= 3 && left > 0) D.sfx.tick();
        } });
      }
      function end(){
        const nb = D.store.result(S.key, total);
        D.store.result(S.key + ":" + pref.deck, total);
        if(sn) D.store.result("squizbrk", hb);
        const max = log.filter(l => l.pts === S.top).length, right = log.filter(l => l.pts).length;
        /* records per level too (round 12): Mix and Hard don't share one best any more. The old key keeps the best overall */
        const lvKey = S.key + "@" + pref.tier, lvOld = (D.store.rec(D.store.me, lvKey) || {}).best || 0, lvNew = D.store.result(lvKey, total);
        /* a question can be reported to BALL from the review (only in BALL, where it can go somewhere) */
        const rep = !sn && D.ball.has("report");
        if(!sn){
          /* to BALL (round 12): Your games and the Quiz table. XP: a tenth of the score, so ten 180s are 180 */
          D.ball.log("quiz", { score: total, max: S.max, mode: pref.deck, level: pref.tier, xp: Math.round(total / 10), id: "quiz-" + Date.now().toString(36),
            label: total + " · " + right + "/" + log.length + T(" right", " goed") + (max ? " · " + max + "×180" : "") });
          D.ball.event("game_finish", { game: "quiz", score: total, right, deck: pref.deck, level: pref.tier });
        }
        /* DART's own XP and trophies (round 4): the same XP BALL is sent */
        const prog = sn ? null : D.progress.award(D.store.me, "quiz", Math.round(total / 10), { score: total, right, n: log.length });
        el.innerHTML = '<div class="g-top">' + D.back(S.back, "Menu") + "<b>" + T("Result", "Uitslag") + '</b><span></span></div>' +
          '<div class="g-body end"><p class="lbl">' + D.esc(D.store.name) + " · " + deckName(pref.deck) + '</p><div class="score-hero"><p class="chalk huge" id="big">' + total + '</p><small>' + T("points out of " + S.max, "punten van de " + S.max) + "</small></div>" +
          (nb || lvNew ? '<p class="nb">' + (nb ? T("New record!", "Nieuw record!") : T("New record on " + tierName(pref.tier) + "!", "Nieuw record op " + tierName(pref.tier).toLowerCase() + "!")) + "</p>" : "") + '<p class="verdict">' + S.verdict(total) + "</p>" +
          '<div class="stats"><div><b><em data-count="' + right + '">' + right + "</em>/" + log.length + "</b><span>" + T("right", "goed") + '</span></div>' +
            (sn ? '<div><b data-count="' + hb + '">' + hb + "</b><span>" + T("highest break", "hoogste break") + "</span></div>"
              : '<div><b data-count="' + max + '">' + max + "</b><span>" + T("times 180", "keer 180") + "</span></div>") +
            '<div><b data-count="' + Math.max(lvOld, total) + '">' + Math.max(lvOld, total) + "</b><span>" + T("record · ", "record · ") + D.esc(tierName(pref.tier)).toLowerCase() + "</span></div></div>" +
          (prog ? '<div class="prog-slot"></div>' : "") +
          '<div class="review">' + log.map((l, j) => '<div class="' + (l.pts === S.top ? "mx" : l.pts ? "ok" : "no") + '"><span>' + D.esc(l.q.q) + "</span><b>" + D.esc(l.q.a) + "</b><i>" + (l.pts || "–") + "</i>" +
            (rep && D.ball.reportable(l.q) ? '<button class="q-rep" type="button" data-j="' + j + '">' + T("Report", "Melden") + "</button>" : "") + "</div>").join("") + "</div>" +
          '<div class="row"><button class="go" id="again">' + T("Again", "Nog een keer") + '</button><a class="go ghost" href="' + S.back + '">Menu</a></div></div>';
        el.querySelector("#again").onclick = () => play(D.qs.pick(pref.deck, pref.tier, N, sport));
        el.querySelectorAll(".q-rep").forEach(b => b.onclick = () => report(log[+b.dataset.j].q, b));
        const g = el.querySelector(".g-body");
        D.fx.count(el.querySelector("#big"), total, { dur: 1300 });
        D.fx.counts(el.querySelector(".stats"), { delay: 500 });
        D.fx.stagger(g, ".verdict, .stats, .review > div, .row", 2);
        if(prog) D.progress.render(el.querySelector(".prog-slot"), prog, 900, { party: false });
        if(nb || lvNew){ D.sfx.good(); setTimeout(() => alive && D.fx.party(), 700); }
        else if(total >= S.good) setTimeout(() => alive && D.fx.sparks(el.querySelector("#big")), 1200);
      }
      ask();
    }

    /* Report: what's wrong with it, then it goes to BALL's report_question through the bridge */
    function report(q, btn){
      /* BALL's report_question takes these five */
      const why = [["wrong", T("The answer is wrong", "Het antwoord klopt niet")], ["two_answers", T("More than one answer is right", "Er is meer dan één goed antwoord")], ["out_of_date", T("It’s out of date", "Het is verouderd")], ["unclear", T("The question is unclear", "De vraag is onduidelijk")], ["other", T("Something else", "Iets anders")]];
      const sh = D.sheet(T("Report this question", "Deze vraag melden"), '<p class="lead q-rep-q">' + D.esc(q.q) + '</p><div class="hs-rows">' +
        why.map(([v, l]) => '<button class="hs-row" type="button" data-v="' + v + '"><span><b>' + l + "</b></span></button>").join("") + "</div>");
      sh.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
        D.ball.report({ qid: q.id, text: q.q, answer: q.a, reason: b.dataset.v, deck: q.deck, tier: q.tier });
        D.ball.event("report", { game: "quiz", id: q.id, reason: b.dataset.v });
        D.closeSheet(); btn.textContent = T("Thanks", "Bedankt"); btn.disabled = true; D.fx.buzz(10);
      });
    }
    const tierName = t => { const x = TIERS.find(r => r[0] === t); return x ? T(x[1][0], x[1][1]) : t; };

    setup();
    return () => { alive = false; stop(); };
  };
})(window.DART);
