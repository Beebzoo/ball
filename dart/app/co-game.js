/* Checkout: a score appears, you throw it out with three darts on the keypad, ending on
   a double. Fewest darts possible = 3 points, out with an extra dart = 2. On Hard
   some scores can't be finished (159, 162, 163, 165, 166, 168, 169): tap "No out".
   Modes: ten scores ("co10") or as many points as you can in 60 seconds ("coklok").
   A RACE (round 4): two players on one phone throw the same scores, one after the other (the phone goes across in
   between): the best of the ten, or the most in 60 seconds. Each keeps their own records and XP; BALL hears the phone's
   owner's race once, as a game against someone (vs). */
(function(D){
  const T = D.T;
  const LEVELS = { easy: [["Easy", "Makkelijk"], 2, 60], medium: [["Medium", "Gemiddeld"], 61, 110], hard: [["Hard", "Moeilijk"], 100, 170] };
  const lvName = k => T(LEVELS[k][0][0], LEVELS[k][0][1]);
  let pref = { level: "medium", mode: "co10", race: false, vs: -1 };
  /* the bogey numbers in a line (setup, How to play): 169 down to 159 */
  const bogeyLine = () => { const b = D.co.BOGEY.slice().sort((x, y) => y - x), last = b.pop();
    return T("<b>Bogey numbers</b>: " + b.join(", ") + " and " + last + " can’t be checked out in three darts. Every other score up to 170 can.",
      "<b>Bogey-nummers</b>: " + b.join(", ") + " en " + last + " zijn niet uit te gooien in drie pijlen. Elke andere score tot en met 170 wel."); };
  /* the same scores for both players in a race: enough for a fast minute */
  function seqOf(level){ const s = []; let last = 0; for(let k = 0; k < 60; k++){ last = next(level, last); s.push(last); } return s; }

  function next(level, last){
    const [, lo, hi] = LEVELS[level];
    if(level === "hard" && Math.random() < 0.15){ const b = D.co.BOGEY[Math.random() * D.co.BOGEY.length | 0]; if(b !== last) return b; }
    let n; do n = lo + Math.floor(Math.random() * (hi - lo + 1)); while(!D.co.possible(n) || n === last);
    return n;
  }

  D.checkout = function(el, how){
    let tick = null, alive = true;
    /* #checkout-race (Home's With friends): the race picked already */
    if(how === "race") pref.race = true;
    const stop = () => { if(tick){ tick.stop(); tick = null; } };

    function setup(){
      el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>Checkout</b><span></span></div>" + D.band("co-head") +
        '<div class="g-body"><p class="lead">' + T("Check out the exact score, the last dart on a double (the bull counts as a double). In the fewest darts possible is <b>3 points</b>.", "Gooi de score precies uit, de laatste pijl op een dubbel (de bull telt als dubbel). In zo min mogelijk pijlen is <b>3 punten</b>.") + "</p>" +
        '<div class="facts"><div><b>3</b><span>' + T("darts per score", "pijlen per score") + "</span></div><div><b>D</b><span>" + T("last dart on a double", "laatste pijl op een dubbel") + "</span></div><div><b>+3</b><span>" + T("in the fewest darts", "in de minste pijlen") + "</span></div></div>" +
        '<h2 class="sub-h">' + T("Level", "Niveau") + '</h2><div class="chips" id="lv">' + Object.entries(LEVELS).map(([k, [, lo, hi]]) => '<button data-v="' + k + '"' + (k === pref.level ? ' class="on"' : "") + ">" + lvName(k) + "<small>" + lo + "–" + hi + "</small></button>").join("") + "</div>" +
        '<h2 class="sub-h">' + T("Game", "Spel") + '</h2><div class="chips" id="md"><button data-v="co10"' + (pref.mode === "co10" ? ' class="on"' : "") + ">" + T("Ten scores<small>no rush, with tips</small>", "Tien stuks<small>rustig, met uitleg</small>") + '</button><button data-v="coklok"' + (pref.mode === "coklok" ? ' class="on"' : "") + ">" + T("Against the clock<small>60 seconds</small>", "Tegen de klok<small>60 seconden</small>") + "</button></div>" +
        '<h2 class="sub-h">' + T("Players", "Spelers") + '</h2><div class="chips" id="pl"><button data-v="solo"' + (!pref.race ? ' class="on"' : "") + ">" + T("Just me", "Alleen ik") + '</button><button data-v="race"' + (pref.race ? ' class="on"' : "") + ">" + T("A race<small>two on this phone</small>", "Een race<small>met z’n tweeën</small>") + '</button></div><div id="rx"></div>' +
        '<p class="note co-bogey">' + bogeyLine() + "</p>" +
        D.rules(T("<p>A score appears. Throw it out with up to three darts on the keypad: pick Single, Double or Treble, then the number. The last dart has to be a double; the bull counts as one.</p><p>Out in the fewest darts possible is <b>3 points</b>, out with a dart more is <b>2</b>. Too much, a 1 left or no double at the end is a bust.</p><p>On Hard some scores can’t be done in three darts: tap <b>No out</b> for 3 points.</p><p>" + bogeyLine() + "</p><p><b>A race</b>: two of you on one phone, the same scores. One throws them all, then passes the phone, and the other throws the same ones. The most points wins: of the ten, or in the minute.</p>", "<p>Er verschijnt een score. Gooi die uit met hooguit drie pijlen op het toetsenbord: kies Single, Dubbel of Triple en dan het getal. De laatste pijl moet een dubbel zijn; de bull telt als dubbel.</p><p>Uit in zo min mogelijk pijlen is <b>3 punten</b>, uit met een pijl meer is <b>2</b>. Te veel, 1 over of niet op een dubbel geëindigd is bust.</p><p>Op Moeilijk kunnen sommige scores niet in drie pijlen: tik op <b>Kan niet</b> voor 3 punten.</p><p>" + bogeyLine() + "</p><p><b>Een race</b>: met z’n tweeën op één telefoon, dezelfde scores. De een gooit ze allemaal, geeft de telefoon door, en de ander gooit dezelfde. Wie de meeste punten heeft, wint: van de tien, of in de minuut.</p>")) +
        '<div class="d-goon hs-sticky"><p class="count" id="corec"></p><button class="go" id="go">Game on</button></div></div>';
      /* your record on this level and game (round 12: records per level) */
      const rec = () => { const r = D.store.rec(D.store.me, pref.mode + "@" + pref.level); el.querySelector("#corec").textContent = r ? T("Your record on " + lvName(pref.level).toLowerCase() + ": ", "Je record op " + lvName(pref.level).toLowerCase() + ": ") + r.best : ""; };
      [["#lv", "level"], ["#md", "mode"]].forEach(([id, k]) => el.querySelectorAll(id + " button").forEach(b => b.onclick = () => {
        pref[k] = b.dataset.v; el.querySelectorAll(id + " button").forEach(x => x.classList.toggle("on", x === b)); rec();
      }));
      rec();
      /* a race: who against (a friend on this phone, or their name to add one) */
      const go = el.querySelector("#go");
      const who = () => {
        const P = D.store.players, me = D.store.me, x = el.querySelector("#rx");
        el.querySelectorAll("#pl button").forEach(b => b.classList.toggle("on", (b.dataset.v === "race") === pref.race));
        if(!(pref.vs >= 0 && pref.vs !== me && P[pref.vs])) pref.vs = P.findIndex((p, i) => i !== me);
        if(!pref.race){ x.innerHTML = ""; go.disabled = false; return; }
        if(pref.vs < 0){
          x.innerHTML = '<div class="co-vs"><span>' + T("Against", "Tegen") + '</span><div id="fr"></div></div>';
          D.addForm(x.querySelector("#fr"), T("Your friend’s name", "Naam van je vriend"), i => { pref.vs = i; who(); });
          go.disabled = true; return;
        }
        x.innerHTML = '<div class="co-vs"><span>' + T("Against", "Tegen") + '</span><div class="chips" id="vs">' + P.map((p, i) => i === me ? "" : '<button data-v="' + i + '"' + (i === pref.vs ? ' class="on"' : "") + ">" + D.esc(p) + "</button>").join("") + "</div></div>";
        x.querySelectorAll("#vs button").forEach(b => b.onclick = () => { pref.vs = +b.dataset.v; who(); });
        go.disabled = false;
      };
      el.querySelectorAll("#pl button").forEach(b => b.onclick = () => { pref.race = b.dataset.v === "race"; D.sfx.tick(); who(); });
      who();
      go.onclick = () => pref.race && pref.vs >= 0 ? play({ seq: seqOf(pref.level), seat: 0, idx: [D.store.me, pref.vs], scores: [], perfect: [], id: "co-" + Date.now().toString(36) }) : play();
      D.fx.stagger(el.querySelector(".g-body"), null, 0);
    }

    /* race: { seq (the scores), seat (0 or 1), idx: [the two players], scores, perfect, id }, or none for one player */
    function play(race){
      const klok = pref.mode === "coklok", who = race ? race.idx[race.seat] : D.store.me, whoName = D.store.players[who] || "";
      if(!race || !race.seat) D.ball.event("game_start", { game: "checkout", mode: pref.mode, level: pref.level, race: !!race });
      let score = 0, count = 0, n = 0, darts = [], mult = 1, busy = false, left = 60, log = [], bogey = 0;
      el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Stop") + '<b id="prog"></b><span class="chalk sm" id="pts">0</span></div>' +
        (race ? '<p class="co-who">' + D.esc(whoName) + (race.seat ? T(" · to beat: ", " · te verslaan: ") + race.scores[0] : "") + "</p>" : "") +
        '<div class="g-body co">' + (klok ? '<div class="tbar"><div class="clock" id="clk"><i id="bar"></i></div><span class="secs" id="secs">60</span></div>' : "") +
        '<div class="co-stage"><div class="co-board">' + D.board.svg() + '</div><div class="co-num"><span class="lbl">' + T("Left", "Nog") + '</span><b class="chalk" id="num"></b><div class="slots" id="slots"></div></div></div>' +
        '<p class="co-msg" id="msg"></p>' +
        '<div class="pad" id="pad"><div class="mult"><button data-m="1" class="on">Single</button><button data-m="2">' + T("Double", "Dubbel") + '</button><button data-m="3">' + T("Treble", "Triple") + '</button></div>' +
        '<div class="nums">' + Array.from({ length: 20 }, (_, i) => '<button data-n="' + (i + 1) + '">' + (i + 1) + "</button>").join("") + "</div>" +
        '<div class="extra"><button data-b="25">25</button><button data-b="50">Bull</button><button data-x="miss">' + T("Miss", "Mis") + '</button><button data-x="undo">⌫</button><button data-x="cant" class="cant">' + T("No out", "Kan niet") + '</button></div></div>' +
        '<div class="after" id="after" hidden><button class="go" id="nx"></button></div></div><div class="visit" id="vis"></div>';
      const $ = s => el.querySelector(s), svg = el.querySelector(".board");
      const setMult = m => { mult = m; el.querySelectorAll(".mult button").forEach(b => b.classList.toggle("on", +b.dataset.m === m)); };

      let shown = 0;
      function show(){
        const st = D.co.play(n, darts), num = $("#num"), was = parseInt(num.textContent, 10), now = st.state === "out" ? 0 : st.left;
        if(darts.length > shown && !isNaN(was) && was !== now){ D.fx.count(num, now, { from: was, dur: 280 }); } else D.fx.count(num, now, { from: now });
        num.classList.toggle("zero", st.state === "out");
        $("#slots").innerHTML = [0, 1, 2].map(i => '<span class="' + (darts[i] ? "used" + (i < shown ? " old" : "") : "") + '">' + (darts[i] ? D.co.label(darts[i]) : "") + "</span>").join("");
        shown = darts.length;
        $("#prog").textContent = klok ? T(count + " thrown", count + " gegooid") : "Score " + Math.min(count + 1, 10) + " / 10";
        el.querySelector('[data-x="cant"]').disabled = darts.length > 0 || busy;
        el.querySelector('[data-x="undo"]').disabled = !darts.length || busy;
      }
      function deal(){
        n = race ? race.seq[count % race.seq.length] : next(pref.level, n); darts = []; busy = false; setMult(1);
        D.board.clear(svg); $("#msg").textContent = ""; $("#msg").className = "co-msg";
        $("#after").hidden = true; $("#pad").classList.remove("off");
        const num = $("#num"); shown = 0; num.textContent = ""; num.classList.remove("deal"); void num.offsetWidth; num.classList.add("deal");
        show();
      }
      function finish(pts, text, good){
        busy = true; score += pts; count++;
        log.push({ n, darts: darts.map(D.co.label).join(" "), pts });
        if(pts){ D.fx.count($("#pts"), score, { from: score - pts, dur: 400 }); D.fx.bump($("#pts")); }
        const m = $("#msg"); m.innerHTML = text; m.className = "co-msg " + (good ? "good" : "bad");
        const v = $("#vis"); v.className = "visit show" + (good ? "" : " bust"); v.innerHTML = good ? "<b>+" + pts + "</b>" : "<b>" + (pts ? "+" + pts : T("Miss", "Mis")) + "</b>";
        setTimeout(() => { v.className = "visit"; }, 900);
        good ? D.sfx.good() : D.sfx.bad();
        D.fx.buzz(good ? 14 : [30, 40, 30]);
        if(good && pts === 3) D.fx.sparks($("#num"), n >= 100 ? null : [D.fx.tok("--pos", "#4cb86b"), "#ffffff", D.fx.tok("--gold", "#ff6a26")]);
        if(good && n === 170) D.sfx.call("Game shot! The big fish!");
        $("#pad").classList.add("off"); show();
        if(klok){ setTimeout(() => alive && left > 0 && deal(), good ? 700 : 1500); return; }
        if(count >= 10){ $("#nx").textContent = T("Result", "Uitslag"); $("#nx").onclick = end; } else { $("#nx").textContent = T("Next", "Volgende"); $("#nx").onclick = deal; }
        $("#after").hidden = false;
      }
      const how = () => T("Like this: <b>", "Zo kan het: <b>") + D.co.show(n).map(D.co.label).join(" · ") + "</b>";
      function throwDart(d){
        if(busy || darts.length >= 3) return;
        darts.push(d); D.board.mark(svg, d, darts.length); D.sfx.thud(); D.fx.buzz(8); setMult(1);
        const st = D.co.play(n, darts);
        if(!D.co.possible(n)) return finish(0, T(n + " can\u2019t be done in three darts. It\u2019s a <b>bogey</b> number.", n + " kan niet in drie pijlen. Dat is een <b>bogey</b>-nummer."), false);
        if(st.state === "out"){
          const min = D.co.minDarts(n), extra = darts.length > min;
          return finish(extra ? 2 : 3, extra ? T("Out! But it could be done in " + min + (min === 1 ? " dart" : " darts"), "Uit! Maar het kon in " + min + (min === 1 ? " pijl" : " pijlen")) + ". " + how() : T("Out in " + darts.length + "! ", "Uit in " + darts.length + "! ") + (darts.length === 3 ? "Game shot." : T("Lovely.", "Strak.")), true);
        }
        if(st.state === "bust"){
          const why = n - darts.slice(0, -1).reduce((a, x) => a + D.co.val(x), 0) - D.co.val(d);
          return finish(0, "Bust! " + (why < 0 ? T("Too much. ", "Te veel gegooid. ") : why === 1 ? T("That leaves 1, which can\u2019t be finished. ", "Je houdt 1 over, dat kan niet. ") : T("You didn\u2019t finish on a double. ", "Niet op een dubbel geëindigd. ")) + how(), false);
        }
        if(darts.length === 3) return finish(0, T(st.left + " left. ", "Nog " + st.left + " over. ") + how(), false);
        show();
      }
      el.querySelector("#pad").addEventListener("pointerdown", e => { const b = e.target.closest("button"); if(b && !b.disabled) D.fx.bump(b, "hit"); });
      el.querySelectorAll(".mult button").forEach(b => b.onclick = () => setMult(+b.dataset.m));
      el.querySelectorAll(".nums button").forEach(b => b.onclick = () => throwDart({ m: mult, n: +b.dataset.n }));
      el.querySelectorAll("[data-b]").forEach(b => b.onclick = () => throwDart({ m: b.dataset.b === "50" ? 2 : 1, n: 25 }));
      el.querySelector('[data-x="miss"]').onclick = () => throwDart({ m: 1, n: 0 });
      el.querySelector('[data-x="undo"]').onclick = () => {
        if(busy || !darts.length) return; darts.pop();
        const g = svg.querySelector(".darts"); if(g.lastChild) g.removeChild(g.lastChild); show();
      };
      el.querySelector('[data-x="cant"]').onclick = () => {
        if(busy || darts.length) return;
        if(!D.co.possible(n)) bogey++;
        D.co.possible(n) ? finish(0, T("It can be done! ", "Het kan wel! ") + how(), false) : finish(3, T("Right, " + n + " is a bogey number: no three-dart checkout.", "Klopt, " + n + " is een bogey-nummer: niet uit te gooien in drie pijlen."), true);
      };

      function end(){
        stop();
        const key = pref.mode, nb = D.store.result(key, score, who);
        const perfect = log.filter(l => l.pts === 3).length;
        /* records per level too (round 12): Easy and Hard don't share one best any more. The old key keeps the best overall */
        const lvKey = key + "@" + pref.level, lvOld = (D.store.rec(who, lvKey) || {}).best || 0, lvNew = D.store.result(lvKey, score, who), lvBest = Math.max(lvOld, score);
        /* XP: 5 a point (ten scores, most 150), 4 a point against the clock, at most BALL's cap of 150. A race won: 20 more */
        const xp = Math.min(150, score * (klok ? 4 : 5));
        if(race){ race.scores[race.seat] = score; race.perfect[race.seat] = perfect; race.xp = race.xp || []; race.xp[race.seat] = xp; race.bogey = race.bogey || []; race.bogey[race.seat] = bogey; race.nb = race.nb || []; race.nb[race.seat] = nb || lvNew; }
        /* the first of a race: pass the phone, the same scores for the other */
        if(race && race.seat === 0) return pass();
        const won = race ? raceWin() : null;
        const prog = race ? raceXp(won) : D.progress.award(who, "checkout", xp, { score, mode: key, bogey }, { why: [["checkout", xp]] });
        if(race){
          const op = D.store.players[race.idx[1]] || "", w = won == null ? null : won === 0;
          D.ball.log("checkout", { score: race.scores[0], max: klok ? null : 30, mode: key, level: pref.level, xp: Math.min(150, race.xp[0] + (w ? 20 : 0)), id: race.id, vs: true, won: w == null ? undefined : w, result: w == null ? "D" : undefined,
            detail: { vs: op }, label: (w == null ? T("Level with ", "Gelijk met ") : w ? T("Won v ", "Won van ") : T("Lost v ", "Verloor van ")) + op + " · " + race.scores[0] + "–" + race.scores[1] });
          D.ball.event("game_finish", { game: "checkout", mode: key, level: pref.level, score: race.scores[0], race: true, won: w === true });
          return raceEnd(won, prog);
        }
        /* to BALL (round 12): Your games and the Quiz table */
        D.ball.log("checkout", { score, max: klok ? null : 30, mode: key, level: pref.level, xp, id: "co-" + Date.now().toString(36),
          label: (klok ? score + " in 60 s" : score + T(" of 30", " van 30")) + " · " + lvName(pref.level) });
        D.ball.event("game_finish", { game: "checkout", mode: key, level: pref.level, score });
        el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + T("Result", "Uitslag") + '</b><span></span></div>' +
          '<div class="g-body end"><p class="lbl">' + D.esc(D.store.name) + " · " + lvName(pref.level) + '</p><div class="score-hero"><p class="chalk huge" id="big">' + score + "</p><small>" + (pref.mode === "coklok" ? T("points in 60 seconds", "punten in 60 seconden") : T("points out of 30", "punten van de 30")) + "</small></div>" +
          (nb || lvNew ? '<p class="nb">' + (nb ? T("New record!", "Nieuw record!") : T("New record on " + lvName(pref.level) + "!", "Nieuw record op " + lvName(pref.level).toLowerCase() + "!")) + "</p>" : "") +
          '<div class="stats"><div><b data-count="' + log.length + '">' + log.length + "</b><span>" + T("thrown", "gegooid") + '</span></div><div><b data-count="' + perfect + '">' + perfect + '</b><span>perfect</span></div><div><b data-count="' + lvBest + '">' + lvBest + "</b><span>record · " + lvName(pref.level).toLowerCase() + "</span></div></div>" +
          '<div class="prog-slot"></div>' +
          '<div class="review co-rev">' + log.map(l => '<div class="' + (l.pts ? "ok" : "no") + '"><span class="chalk">' + l.n + "</span><b>" + (l.darts || (l.pts ? T("No out ✓", "Kan niet ✓") : T("No out ✗", "Kan niet ✗"))) + "</b><i>" + (D.co.possible(l.n) ? D.co.show(l.n).map(D.co.label).join(" ") : "bogey") + "</i></div>").join("") + "</div>" +
          '<div class="row"><button class="go" id="again">' + T("Again", "Nog een keer") + '</button><a class="go ghost" href="#spelen">Menu</a></div></div>';
        el.querySelector("#again").onclick = () => play();
        D.fx.count(el.querySelector("#big"), score, { dur: 1100 });
        D.fx.counts(el.querySelector(".stats"), { delay: 450 });
        D.fx.stagger(el.querySelector(".g-body"), ".stats, .review > div, .row", 2);
        D.progress.render(el.querySelector(".prog-slot"), prog, 900, { party: false });
        if(nb || lvNew){ D.sfx.good(); setTimeout(() => alive && D.fx.party(), 650); }
      }
      /* ---------- the race ---------- */
      /* who won: 0 or 1, null when level (the same points; then the most perfect scores; still level is level) */
      function raceWin(){
        const [a, b] = race.scores;
        if(a !== b) return a > b ? 0 : 1;
        const [pa, pb] = race.perfect;
        return pa !== pb ? (pa > pb ? 0 : 1) : null;
      }
      /* each player's own XP and trophies; the race's 20 to the winner */
      function raceXp(won){
        let res = null;
        race.idx.forEach((i, k) => {
          const w = won === k, x = race.xp[k] + (w ? 20 : 0);
          const r = D.progress.award(i, "checkout", x, { score: race.scores[k], mode: pref.mode, bogey: race.bogey[k], race: w }, { why: [["checkout", race.xp[k]]].concat(w ? [["race", 20]] : []) });
          if(r) res = res ? { id: res.id, players: res.players.concat(r.players) } : r;
        });
        return res;
      }
      function pass(){
        const nm = D.store.players[race.idx[1]] || "";
        el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>Checkout</b><span></span></div>" +
          '<div class="g-body end co-pass"><p class="lbl">' + T("Pass the phone", "Telefoon doorgeven") + '</p><p class="pass-n">' + D.esc(nm) + "</p>" +
          '<p class="lead">' + T("The same scores. To beat: <b>", "Dezelfde scores. Te verslaan: <b>") + race.scores[0] + "</b>" + (klok ? T(" in 60 seconds.", " in 60 seconden.") : T(" of 30.", " van 30.")) + "</p>" +
          '<div class="row"><button class="go" id="ready">' + T("I’m ready", "Ik sta klaar") + "</button></div></div>";
        el.querySelector("#ready").onclick = () => play(Object.assign(race, { seat: 1 }));
        D.fx.stagger(el.querySelector(".g-body"), null, 0);
      }
      function raceEnd(won, prog){
        const P = D.store.players, nm = k => D.esc(P[race.idx[k]] || ""), [a, b] = race.scores;
        el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + T("Result", "Uitslag") + '</b><span></span></div>' +
          '<div class="g-body end co-race"><p class="lbl">' + T("Checkout race · ", "Checkout-race · ") + lvName(pref.level) + " · " + (klok ? T("60 seconds", "60 seconden") : T("ten scores", "tien stuks")) + "</p>" +
          '<p class="verdict">' + (won == null ? T("Dead level.", "Precies gelijk.") : nm(won) + T(" wins the race!", " wint de race!")) + "</p>" +
          '<div class="dl-sb">' + [0, 1].map(k => '<div class="' + (won === k ? "w" : "") + '"><b>' + nm(k) + '</b><span class="chalk">' + race.scores[k] + "</span><em>" + race.perfect[k] + " perfect</em></div>").join("") + "</div>" +
          (a === b && won != null ? '<p class="note">' + T("Level on points: the most scores in the fewest darts decides.", "Gelijk op punten: de meeste scores in de minste pijlen beslissen.") + "</p>" : "") +
          '<div class="prog-slot"></div>' +
          '<div class="row"><button class="go" id="again">' + T("Rematch", "Revanche") + '</button><a class="go ghost" href="#spelen">Menu</a></div></div>';
        el.querySelector("#again").onclick = () => play({ seq: seqOf(pref.level), seat: 0, idx: race.idx.slice(), scores: [], perfect: [], id: "co-" + Date.now().toString(36) });
        D.fx.stagger(el.querySelector(".g-body"), ".verdict, .dl-sb, .row", 1);
        D.progress.render(el.querySelector(".prog-slot"), prog, 700, { party: false });
        if(won != null){ D.sfx.good(); setTimeout(() => alive && D.fx.party(), 600); }
      }
      deal();
      if(klok){
        /* the minute stops while DART is out of sight (clock.js) */
        const secs = $("#secs");
        tick = D.clock(60000, () => { left = 0; if(alive){ busy = true; end(); } }, { bar: $("#bar"), tick: s => {
          if(s >= 60) return;
          left = s; secs.textContent = Math.max(0, s);
          if(s <= 10){ $("#clk").classList.add("low"); secs.className = "secs"; void secs.offsetWidth; secs.className = "secs low"; }
          if(s <= 5 && s > 0) D.sfx.tick();
        } });
      }
    }

    setup();
    return () => { alive = false; stop(); };
  };
})(window.DART);
