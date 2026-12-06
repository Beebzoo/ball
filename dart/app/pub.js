/* THE PUB QUIZ (round 5, #pub): the friends' quiz DART lacked, like BALL's Pub Night. Two to eight players or teams on
   one phone, three or five rounds from DART's decks (each round a topic of its own, the last one everything for double
   points), every team its own question in turn, ten seconds each: right within 3 s is 3 points, within 6 s 2, after
   that 1. The standings after every round, a winner at the end (level at the top is a shared win).
   Seat 0 is the phone's owner (filled in with their name): only their result goes to BALL (game id pub, vs: true) and
   only they get XP, as the teams aren't players on this phone. The names and the setup are kept in dart.friendsPref.
   Round 7: a quiz in play survives a reload (dart.friendslive.v1, slot "pub", this phone only): kept at every step, and a
   question open at the reload counts as too late. */
(function(D){
  const T = D.T, esc = s => D.esc(s), F = () => D.friends;
  const TIME = 10, MAXT = 8;
  const pts = s => s < 3 ? 3 : s < 6 ? 2 : 1;
  /* the scoring, on its own (tested in _tests/friends-test.js): right, the seconds it took, the final round */
  const score = (right, secs, final) => right ? pts(secs) * (final ? 2 : 1) : 0;
  /* the most a team can score: per round per × 3, the final doubled */
  const maxOf = (rounds, per) => (rounds - 1) * per * 3 + per * 6;
  /* the standings: places shared on equal points ("1, 1, 3") */
  const places = list => list.map(x => 1 + list.filter(y => y > x).length);
  const NAME = () => T("Pub quiz", "Kroegquiz");
  const rules = () => T(
    "<p>Two to eight players or teams on one phone, three or five rounds of darts questions. Every round has a topic of its own; the last round is everything, for <b>double points</b>.</p>" +
    "<p>The phone goes round: each team gets its own question, <b>ten seconds</b> each. Right within 3 seconds is <b>3 points</b>, within 6 seconds <b>2</b>, after that <b>1</b>. Wrong or too late is nothing.</p>" +
    "<p>After every round, the standings. The most points wins; level at the top is a shared win.</p>",
    "<p>Twee tot acht spelers of teams op één telefoon, drie of vijf rondes dartsvragen. Elke ronde heeft een eigen onderwerp; de laatste ronde is alles door elkaar, voor <b>dubbele punten</b>.</p>" +
    "<p>De telefoon gaat rond: elk team krijgt een eigen vraag, <b>tien seconden</b> per vraag. Goed binnen 3 seconden is <b>3 punten</b>, binnen 6 seconden <b>2</b>, daarna <b>1</b>. Fout of te laat is niks.</p>" +
    "<p>Na elke ronde de stand. De meeste punten wint; gelijk bovenaan is samen winnen.</p>");
  /* XP for the phone's owner (DART's and BALL's): 30 to play, 10 a right answer, a win 60 (shared: 30) */
  const xpOf = (right, place, shared) => Math.min(300, 30 + 10 * right + (place === 1 ? (shared ? 30 : 60) : 0));

  D.pub = function(el){
    let alive = true, timer = null;
    const pref = F().readPref(), g = pref.pub;
    const stop = () => { if(timer){ timer.stop(); timer = null; } };
    const deckName = d => d === "alles" ? T("Everything", "Alles") : esc(D.qs.name(d));

    /* ---------- setup ---------- */
    function names(){
      const P = D.store.players, me = D.store.me;
      let n = g.names.filter(x => typeof x === "string").map(x => x.slice(0, 14));
      if(!n.length) n = [P[me] || ""].concat(P.filter((p, i) => i !== me && p));
      n[0] = n[0] || P[me] || "";
      while(n.length < 2) n.push("");
      return n.slice(0, MAXT);
    }
    function setup(){
      stop();
      let list = names();
      el.innerHTML = F().top(NAME(), "pub-head") +
        '<div class="g-body ms fr pub"><p class="lead">' + T("Darts questions for a table of friends. The phone goes round, every team its own question.", "Dartsvragen voor een tafel vol vrienden. De telefoon gaat rond, elk team een eigen vraag.") + "</p>" +
        '<div class="ms-row wide"><span>' + T("Players or teams", "Spelers of teams") + '</span><div class="pub-names" id="nm"></div></div>' +
        F().line(T("Rounds", "Rondes"), "rounds", F().chip(3, "3") + F().chip(5, "5")) +
        F().line(T("Each round", "Per ronde"), "per", [1, 2, 3].map(n => F().chip(n, T(n === 1 ? "1 question" : n + " questions", n === 1 ? "1 vraag" : n + " vragen"))).join(""), "wide") +
        F().line(T("Level", "Niveau"), "tier", F().tierChips(false), "wide") +
        D.rules(rules()) +
        '<div class="ms-go"><button class="go" id="go">Game on</button><p class="count" id="ld"></p></div></div>';
      const box = el.querySelector("#nm"), go = el.querySelector("#go"), ld = el.querySelector("#ld");
      const info = () => {
        const n = list.length, mins = Math.max(2, Math.round(n * g.rounds * g.per * 22 / 60));
        ld.textContent = T(n + " teams · " + g.rounds + " rounds · about " + mins + " minutes", n + " teams · " + g.rounds + " rondes · zo’n " + mins + " minuten");
      };
      const draw = () => {
        box.innerHTML = list.map((x, i) => '<div class="pub-n" style="--pc:' + F().SEAT[i % F().SEAT.length] + '"><b>' + (i + 1) + '</b><input maxlength="14" data-i="' + i + '" value="' + esc(x) + '" placeholder="' + esc(T("Team " + (i + 1), "Team " + (i + 1))) + '" aria-label="' + esc(T("Name ", "Naam ") + (i + 1)) + '" autocomplete="off" autocapitalize="words">' +
          (i === 0 ? '<small>' + T("you", "jij") + "</small>" : list.length > 2 ? '<button type="button" class="pub-x" data-i="' + i + '" aria-label="' + esc(T("Remove", "Weghalen")) + '">×</button>' : "<small></small>") + "</div>").join("") +
          (list.length < MAXT ? '<button type="button" class="pub-add" id="add">' + T("+ Add a player or team", "+ Speler of team erbij") + "</button>" : "");
        box.querySelectorAll("input").forEach(inp => inp.oninput = () => { list[+inp.dataset.i] = inp.value; });
        box.querySelectorAll(".pub-x").forEach(b => b.onclick = () => { list.splice(+b.dataset.i, 1); D.sfx.tick(); draw(); info(); });
        const add = box.querySelector("#add");
        if(add) add.onclick = () => { list.push(""); D.sfx.tick(); draw(); info(); const ins = box.querySelectorAll("input"); ins[ins.length - 1].focus(); };
      };
      draw();
      F().pickRow(el, "rounds", () => g.rounds, v => { g.rounds = +v; }, info);
      F().pickRow(el, "per", () => g.per, v => { g.per = +v; }, info);
      F().pickRow(el, "tier", () => g.tier, v => { g.tier = v; });
      info();
      D.fx.stagger(el.querySelector(".g-body"), null, 0);
      go.onclick = () => {
        const teams = list.map((x, i) => String(x || "").trim().slice(0, 14) || T("Team " + (i + 1), "Team " + (i + 1)));
        g.names = list.map(x => String(x || "").trim().slice(0, 14)); F().savePref(pref);
        go.disabled = true; ld.textContent = T("Loading questions…", "Vragen laden…");
        D.qs.load().then(() => alive && play(teams, { rounds: g.rounds, per: g.per, tier: g.tier })).catch(() => { go.disabled = false; ld.textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); });
      };
    }

    /* ---------- the quiz ---------- */
    /* c: the quiz's own setup ({ rounds, per, tier }); snap: a quiz carried on after a reload */
    function play(teams, c, snap){
      const N = teams.length, R = c.rounds, per = c.per, tier = c.tier, id = snap ? snap.id : "pub-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      /* a topic a round from the decks with enough questions at this level, the last round everything */
      const need = N * per, decks = F().shuffle(D.qs.decks("darts").filter(d => d !== "numbers" && D.qs.count(d, tier, "darts") >= need));
      const topics = snap ? snap.topics : Array.from({ length: R }, (_, r) => r === R - 1 ? "alles" : decks[r] || "alles");
      const S = snap ? snap.S : { pts: teams.map(() => 0), right: teams.map(() => 0), fast: teams.map(() => 0) };
      let r = snap ? snap.r : 0, k = snap ? snap.k : 0, list = snap ? snap.list : [];
      /* kept at every step: at = "round" (its screen), "pass" (team k's pass screen), "ask" (team k's question open), "end" */
      const keep = at => { const t = k % N;
        F().liveSet("pub", { id, teams, c, topics, S, r, k, list: at === "round" || at === "end" ? [] : list, at, who: F().whoOf([D.store.me]),
          line: at === "end" ? ["The winner is waiting", "De winnaar wacht"] : at === "round" ? ["Round " + (r + 1) + " of " + R, "Ronde " + (r + 1) + " van " + R]
            : ["Round " + (r + 1) + " · " + teams[t] + " to answer", "Ronde " + (r + 1) + " · " + teams[t] + " is aan de beurt"] }); };
      /* after team k's question: the next team, the next round, or the end */
      const step = () => { const lastQ = k + 1 >= list.length || k + 1 >= need; if(!lastQ){ k++; return "pass"; } r++; k = 0; return r < R ? "round" : "end"; };
      if(!snap) D.ball.event("game_start", { game: "pub", teams: N, rounds: R, per, level: tier });
      const seat = i => '<i class="pub-dot" style="--pc:' + F().SEAT[i % F().SEAT.length] + '"></i>';
      const table = () => {
        const order = teams.map((t, i) => i).sort((a, b) => S.pts[b] - S.pts[a] || a - b), pl = places(order.map(i => S.pts[i]));
        return F().table(order.map((i, j) => ({ pos: pl[j], name: teams[i], pc: F().SEAT[i % F().SEAT.length], me: i === 0, i })),
          [[T("Right", "Goed"), x => S.right[x.i]], [T("Points", "Punten"), x => "<b>" + S.pts[x.i] + "</b>"]]);
      };
      function round(){
        stop();
        const final = r === R - 1, deck = topics[r];
        list = D.qs.pick(deck, tier, need, "darts");
        if(list.length < need) list = list.concat(D.qs.pick("alles", "mix", need - list.length, "darts"));
        k = 0; keep("round");
        el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Stop") + "<b>" + NAME() + '</b><span></span></div><div class="g-body end pub-round">' +
          '<p class="lbl">' + T("Round " + (r + 1) + " of " + R, "Ronde " + (r + 1) + " van " + R) + '</p><p class="pub-topic">' + deckName(deck) + "</p>" +
          (final ? '<p class="pub-dbl">' + T("Double points", "Dubbele punten") + "</p>" : "") +
          '<p class="lead">' + T(per === 1 ? "One question for every team." : per + " questions for every team, in turn.", per === 1 ? "Eén vraag voor elk team." : per + " vragen voor elk team, om de beurt.") + "</p>" +
          (r ? table() : "") +
          '<div class="row"><button class="go" id="go">' + T("Start the round", "Start de ronde") + "</button></div></div>";
        D.fx.stagger(el.querySelector(".g-body"), null, 1);
        el.querySelector("#go").onclick = pass;
      }
      function pass(){
        const t = k % N, q = Math.floor(k / N);
        keep("pass");
        el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Stop") + "<b>" + NAME() + '</b><span></span></div><div class="g-body end pub-pass">' +
          '<p class="lbl">' + T("Pass the phone", "Telefoon doorgeven") + '</p><p class="pass-n" style="--pc:' + F().SEAT[t % F().SEAT.length] + '">' + esc(teams[t]) + "</p>" +
          '<p class="lead">' + T("Round " + (r + 1) + " · question " + (q + 1) + " of " + per + " · " + TIME + " seconds", "Ronde " + (r + 1) + " · vraag " + (q + 1) + " van " + per + " · " + TIME + " seconden") + "</p>" +
          '<div class="row"><button class="go" id="ok">' + T("I’m ready", "Ik sta klaar") + "</button></div></div>";
        el.querySelector("#ok").onclick = ask;
      }
      function ask(){
        const t = k % N, q = list[k], final = r === R - 1;
        let done = false;
        keep("ask");
        el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Stop") + '<b>' + esc(teams[t]) + '</b><span class="chalk sm">' + S.pts[t] + "</span></div>" +
          '<div class="g-body quiz pub-q"><div class="tbar"><div class="clock" id="clk"><i id="bar"></i></div><span class="secs" id="secs">' + TIME + "</span></div>" +
          '<div class="qcard"><p class="lbl">' + seat(t) + deckName(topics[r]) + (final ? " · " + T("double points", "dubbele punten") : "") + '</p><p class="q">' + esc(q.q) + '</p></div><div class="answers" id="ans">' +
          q.opts.map((o, j) => '<button data-k="' + j + '"><i>' + "ABCD"[j] + "</i><span>" + esc(o) + "</span></button>").join("") + "</div>" +
          '<div class="after" id="after" hidden><p class="q-res" id="res"></p><p id="sub"></p><button class="go" id="nx"></button></div></div>';
        const $ = s => el.querySelector(s), secs = $("#secs"), clk = $("#clk");
        D.fx.stagger($("#ans"), null, 1);
        const answer = j => {
          if(done) return; done = true;
          const used = timer ? timer.used() / 1000 : TIME; stop();
          const right = j >= 0 && q.opts[j] === q.a, p = score(right, used, final);
          S.pts[t] += p; if(right){ S.right[t]++; if(used < 3) S.fast[t]++; }
          el.querySelectorAll("#ans button").forEach((b, x) => { b.disabled = true; if(q.opts[x] === q.a) b.classList.add("right"); else if(x === j) b.classList.add("wrong"); });
          const res = $("#res");
          res.className = "q-res" + (p >= (final ? 6 : 3) ? " max" : p ? " ok" : " bust");
          res.innerHTML = '<b class="v-chip">' + (p ? "+" + p : "0") + "</b><span>" + (right ? (used < 3 ? T("Quick and right", "Snel en goed") : T("Right", "Goed")) : j < 0 ? T("Too late", "Te laat") : T("Wrong", "Fout")) + "</span>";
          if(p){ D.sfx.good(); D.fx.buzz(10); } else { D.sfx.bad(); D.fx.buzz([30, 40, 30]); }
          $("#sub").innerHTML = (right ? "" : T("Right answer: <b>", "Goed antwoord: <b>") + esc(q.a) + "</b>. ") + esc(q.sub || "");
          $("#after").hidden = false;
          /* a small phone: the next button in view (the next team is waiting for it) */
          try { $("#nx").scrollIntoView({ block: "nearest" }); } catch(e){}
          const lastQ = k + 1 >= list.length || k + 1 >= need;
          $("#nx").textContent = !lastQ ? T("Next: ", "Volgende: ") + teams[(k + 1) % N] : r + 1 < R ? T("The standings", "De stand") : T("The winner", "De winnaar");
          /* the answer is in: kept at the next step, so a reload can't ask this one again */
          const nx = step(); keep(nx);
          $("#nx").onclick = () => go(nx);
        };
        el.querySelectorAll("#ans button").forEach(b => b.onclick = () => answer(+b.dataset.k));
        stop();
        timer = D.clock(TIME * 1000, () => { if(alive) answer(-1); }, { bar: $("#bar"), tick: left => {
          if(left >= TIME) return;
          secs.textContent = Math.max(0, left);
          if(left <= 3){ clk.classList.add("low"); secs.className = "secs low"; }
          if(left <= 3 && left > 0) D.sfx.tick();
        } });
      }
      const go = at => at === "pass" ? pass() : at === "round" ? round() : end();
      function end(){
        stop();
        /* over: nothing left to carry on, before the one log to BALL */
        F().liveClear("pub");
        const order = teams.map((t, i) => i).sort((a, b) => S.pts[b] - S.pts[a] || a - b), pl = places(order.map(i => S.pts[i]));
        const top = order.filter((i, j) => pl[j] === 1), shared = top.length > 1, place0 = pl[order.indexOf(0)], max = maxOf(R, per);
        /* the phone's owner: XP and trophies, and the one line to BALL */
        const xp = xpOf(S.right[0], place0, shared);
        const prog = D.progress.award(D.store.me, "pub", xp, { won: place0 === 1, shared, right: S.right[0], asked: R * per, n: N, score: S.pts[0] });
        const won = place0 === 1 && !shared, others = teams.filter((t, i) => i !== 0);
        D.ball.log("pub", Object.assign({ score: S.pts[0], max, vs: true, mode: N + "t", level: tier, xp, id, detail: { vs: F().and(others) },
          label: (place0 === 1 ? (shared ? T("Shared win · ", "Samen gewonnen · ") : T("Won · ", "Gewonnen · ")) : T(F().nth(place0) + " of " + N + " · ", F().nth(place0) + " van " + N + " · ")) + S.pts[0] + T(" pts · ", " ptn · ") + N + " teams" },
          shared && place0 === 1 ? { result: "D" } : { won }));
        D.ball.event("game_finish", { game: "pub", place: place0, shared, teams: N, rounds: R, per, score: S.pts[0], right: S.right[0], level: tier });
        el.innerHTML = F().top(T("Result", "Uitslag"), "pub-head") +
          '<div class="g-body end fr-end"><p class="lbl">' + NAME() + " · " + T(R + " rounds · " + N + " teams", R + " rondes · " + N + " teams") + '</p>' +
          '<p class="verdict">' + (shared ? esc(F().and(top.map(i => teams[i]))) + T(" share the win!", " winnen samen!") : esc(teams[top[0]]) + T(" win the pub quiz!", " wint de kroegquiz!")) + "</p>" +
          /* the big number is the winner's, and says so; the phone's owner gets their own line when they aren't it (round 6) */
          '<div class="score-hero"><p class="chalk huge">' + S.pts[top[0]] + "</p><small>" + (shared ? T("points each for the winners, out of " + max, "punten per winnaar, van de " + max) : T("points for " + esc(teams[top[0]]) + ", out of " + max, "punten voor " + esc(teams[top[0]]) + ", van de " + max)) + "</small></div>" +
          (place0 === 1 ? "" : '<p class="lead pub-me">' + T("You: ", "Jij: ") + "<b>" + T(F().nth(place0) + " of " + N, F().nth(place0) + " van " + N) + "</b> · " + S.pts[0] + T(S.pts[0] === 1 ? " point" : " points", S.pts[0] === 1 ? " punt" : " punten") + "</p>") +
          table() +
          '<div class="prog-slot"></div><button class="go" id="share">' + T("Share", "Delen") + "</button>" +
          '<div class="row"><button class="go" id="again">' + T("Again, new questions", "Nog een, nieuwe vragen") + '</button><a class="go ghost" href="#spelen">Menu</a></div></div>';
        D.fx.stagger(el.querySelector(".g-body"), ".verdict, .score-hero, .fr-tr, .row", 1);
        /* confetti only when the phone's owner wins or shares the win (round 6: never on a loss) */
        if(prog) D.progress.render(el.querySelector(".prog-slot"), prog, 900, { party: place0 === 1 });
        if(place0 === 1){ D.sfx.good(); setTimeout(() => alive && D.fx.party(), 700); }
        F().shareBtn(el, () => ({ head: NAME(), verdict: shared ? F().and(top.map(i => teams[i])) + T(" share the win!", " winnen samen!") : teams[top[0]] + T(" win the pub quiz!", " wint de kroegquiz!"),
          sub: T(R + " rounds · " + N + " teams · points", R + " rondes · " + N + " teams · punten"), rows: order.map((i, j) => ({ pos: pl[j], name: teams[i], me: i === 0, val: S.pts[i] })) }), "pub");
        el.querySelector("#again").onclick = () => play(teams, c);
      }
      if(!snap) return round();
      /* carried on: a question open at the reload counts as too late (nothing for that team), then on */
      if(snap.at === "ask") return go(step());
      go(snap.at);
    }

    /* a quiz left behind by a reload: the standings as they were, then carry on or a new one */
    function offer(s){
      const N = s.teams.length, order = s.teams.map((t, i) => i).sort((a, b) => s.S.pts[b] - s.S.pts[a] || a - b);
      F().offer(el, { top: F().top(NAME(), "pub-head"),
        board: F().liveBoard(order.map(i => ({ n: s.teams[i], pc: F().SEAT[i % F().SEAT.length], big: s.S.pts[i], s: T("points · ", "punten · ") + s.S.right[i] + T(" right", " goed") }))),
        lead: s.at === "end" ? T("The last question is in. The winner is waiting.", "De laatste vraag is gespeeld. De winnaar wacht.") : T("Round " + (s.r + 1) + " of " + s.c.rounds + " · " + N + " teams", "Ronde " + (s.r + 1) + " van " + s.c.rounds + " · " + N + " teams"),
        note: s.at === "ask" ? F().tooLate() : "",
        load: () => D.qs.load(),
        carry: () => { if(!alive) return; D.ball.event("game_resume", { game: "pub", teams: N, round: s.r + 1 }); play(s.teams, s.c, s); },
        fresh: () => { F().liveClear("pub"); setup(); } });
    }

    const kept = F().liveGet("pub");
    if(kept && Array.isArray(kept.teams) && kept.S && kept.c) offer(kept); else setup();
    return () => { alive = false; stop(); };
  };
  D.pub.score = score; D.pub.maxOf = maxOf; D.pub.places = places; D.pub.xpOf = xpOf;
})(window.DART);
