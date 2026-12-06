/* ROAD TO THE PALACE (round 4, 6 Dec 2026): a run to a title, shaped like BALL's The Cup. Seven knockout rounds against
   characters that get better each round, on the real throw and the 501 Match's own engine (match.js with how.cup), the
   question before every visit as ever. Lose once and the run is over; win the final and the title goes on the shelf.
   The run is kept after every round (dart.palace.v1, per player), so it can be played over days; a match left half-way
   is kept too (dart.palive.v1, this phone only) and carries on where it was.
     Fields: who you meet. Rising star (from the pub to Open), Contender (County to the TV stage), World class (Open to the
     World stage, the final against The Volcano). All three are open from the start: nothing has to be unlocked.
     Rounds: short, so a whole run is about 35 minutes: two rounds of one leg, three of best of 3 legs, then the semi-final
     and the final in sets (best of 3 sets, each best of 3 legs). All of 301.
   Route #palace. To BALL: log("palace") per round (won, vs: true, id per round, detail.title for a title), events, share. */
(function(D){
  const T = D.T, L = a => T(a[0], a[1]), esc = s => D.esc ? D.esc(s) : String(s);
  const KEY = "dart.palace.v1";
  /* the seven rounds: best = legs (a match, or each set), sets = sets to win (0: the match is in legs) */
  const ROUNDS = [
    { n: ["First round", "Eerste ronde"], best: 1, sets: 0 },
    { n: ["Second round", "Tweede ronde"], best: 1, sets: 0 },
    { n: ["Third round", "Derde ronde"], best: 3, sets: 0 },
    { n: ["Last 16", "Achtste finale"], best: 3, sets: 0 },
    { n: ["Quarter-final", "Kwartfinale"], best: 3, sets: 0 },
    { n: ["Semi-final", "Halve finale"], best: 3, sets: 2 },
    { n: ["Final", "Finale"], best: 3, sets: 2 }
  ];
  const START = 301;
  /* who can be drawn in each round (hand.js's characters, weakest first; the throw and their numbers are untouched). Round k
     of a field draws from the two characters at ladder steps from+k and from+k+1, so a second run meets other faces; never
     the same one twice in a run. World class keeps the strongest for the final alone. (Positions, not ids: one id is a
     saved word nobody sees, and the people-test keeps it out of the code.) */
  const ladder = (from, top) => Array.from({ length: 7 }, (_, k) => {
    const O = D.hand.OPP, a = from + k;
    return top && k === 6 ? [O[O.length - 1].id] : [O[a].id, O[a + 1].id];
  });
  const FIELDS = {
    star: { n: ["Rising star", "Talent"], say: ["From the pub to the Open players", "Van de kroeg tot de Open-spelers"], pool: ladder(0) },
    contender: { n: ["Contender", "Uitdager"], say: ["From the county to the TV stage", "Van de regio tot het tv-podium"], pool: ladder(2) },
    world: { n: ["World class", "Wereldklasse"], say: ["The best there are, and The Volcano in the final", "De besten die er zijn, en De Vulkaan in de finale"], pool: ladder(4, true) }
  };
  const FIELD_IDS = Object.keys(FIELDS);

  /* ---------- the save: { v: 1, p: { player: { run, shelf: { t: [titles], best: { field: rounds reached }, runs } } } } ---------- */
  let S;
  const read = () => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch(e){} return s && s.v === 1 && s.p && typeof s.p === "object" ? s : { v: 1, p: {} }; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} };
  S = read();
  const me = p => { const x = S.p[p] = S.p[p] || {}; if(!x.shelf || typeof x.shelf !== "object") x.shelf = { t: [], best: {}, runs: 0 }; if(!Array.isArray(x.shelf.t)) x.shelf.t = []; if(!x.shelf.best) x.shelf.best = {}; return x; };
  const okRun = r => !!(r && FIELDS[r.f] && Array.isArray(r.o) && r.o.length === 7 && r.o.every(id => D.hand.OPP.some(o => o.id === id)) && Array.isArray(r.res) && r.r >= 0 && r.r <= 7);
  const runOf = p => { S = read(); const r = me(p).run; return okRun(r) && !r.done ? r : null; };

  /* a new run: the field's draw, one character a round */
  function draw(f, rnd){
    rnd = rnd || Math.random;
    const used = new Set();
    return FIELDS[f].pool.map(c => { const free = c.filter(id => !used.has(id)), id = free[Math.floor(rnd() * free.length)] || c[0]; used.add(id); return id; });
  }
  function begin(p, f, rnd){
    S = read();
    const x = me(p);
    x.run = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), f, t: Date.now(), r: 0, o: draw(f, rnd), res: [], done: 0, won: 0 };
    x.shelf.runs = (x.shelf.runs || 0) + 1;
    save();
    clearLive();
    return x.run;
  }
  /* a round played: won goes on to the next round (or the title), lost ends the run. Returns { run, title, reached } */
  function played(p, won, s, avg){
    S = read();
    const x = me(p), run = x.run;
    if(!okRun(run) || run.done) return null;
    run.res.push({ w: won ? 1 : 0, s, a: avg || 0 });
    let title = false;
    if(won){ run.r++; if(run.r >= 7){ run.done = 1; run.won = 1; title = true; } }
    else run.done = 1;
    const reached = title ? 7 : run.r;
    x.shelf.best[run.f] = Math.max(x.shelf.best[run.f] || 0, reached);
    if(title) x.shelf.t.push({ id: run.id, d: Date.now(), f: run.f, vs: run.o[6], s });
    save();
    return { run, title, reached };
  }
  /* give up a run (two taps on the page): it ends where it stands, the best run keeps it */
  function giveUp(p){
    S = read();
    const x = me(p);
    if(x.run && !x.run.done){ x.run.done = 1; save(); }
    clearLive();
  }
  const shelf = p => { S = read(); return me(p).shelf; };
  const titles = (p, f) => shelf(p).t.filter(t => !f || t.f === f).length;

  /* the match left half-way: match.js keeps it under dart.palive.v1 with cup = "<player>:<run>:<round>" */
  const keyOf = (p, run) => p + ":" + run.id + ":" + run.r;
  const clearLive = () => { try { localStorage.removeItem(D.match.PLIVE); } catch(e){} };
  function liveOf(p){
    const run = runOf(p), s = run && D.match.live(D.match.PLIVE);
    return s && s.cup === keyOf(p, run) ? s : null;
  }

  /* ---------- words ---------- */
  const opp = id => D.hand.opp(id);
  const nick = id => L(opp(id).nick);
  const roundName = r => L(ROUNDS[Math.min(6, r)].n);
  /* "Best of 3 sets · 301"; short (the road's rows): without the 301, which every round has */
  const fmt = (r, short) => { const R = ROUNDS[r], s = short ? "" : " · " + START; return (R.sets ? "Best of 3 sets" : R.best > 1 ? "Best of 3 legs" : T("One leg", "Eén leg")) + s; };
  /* what a run reached, in words: "the semi-final", "the title" */
  const reachedName = n => n >= 7 ? T("the title", "de titel") : n >= 6 ? T("the final", "de finale") : n >= 5 ? T("the semi-final", "de halve finale") : n >= 4 ? T("the quarter-final", "de kwartfinale") : n >= 3 ? T("the last 16", "de achtste finale") : n >= 1 ? T("round " + (n + 1), "ronde " + (n + 1)) : T("the first round", "de eerste ronde");
  const score = (s, sets) => s[0] + "–" + s[1] + (sets ? T(" in sets", " in sets") : "");

  /* XP. For BALL's Quiz table (proposed cap 400, as a match): 40 to play, 10 a right answer, 20 a leg, a win 60 plus 25 a
     level of the character, a title 100 more. DART's own XP is the match's (progress.record) plus a bonus for a round won
     (15 a round: 15 in the first, 105 in the final) and 150 for the title */
  const ballXp = (r, lvl, title) => Math.min(400, 40 + 10 * (r.me.right || 0) + 20 * (r.me.legs || 0) + (r.won ? 60 + 25 * lvl : 0) + (title ? 100 : 0));
  const bonus = (round, won, title) => won ? 15 * (round + 1) + (title ? 150 : 0) : 0;

  /* ---------- Home ---------- */
  /* the games shelf's card: its line and the small line under it */
  function cardText(){
    const p = D.store.me, run = runOf(p), sh = shelf(p), n = sh.t.length;
    if(run) return { t: T(roundName(run.r) + " next, against " + nick(run.o[run.r]) + ".", roundName(run.r) + " is de volgende, tegen " + nick(run.o[run.r]) + "."), s: liveOf(p) ? T("Your match is waiting", "Je match wacht op je") : FIELDS[run.f] ? L(FIELDS[run.f].n) + " · " + T("round ", "ronde ") + (run.r + 1) + "/7" : "" };
    return { t: T("Seven rounds to a title. Lose once and you’re out.", "Zeven rondes naar een titel. Eén keer verliezen en je ligt eruit."),
      s: n ? (n === 1 ? T("1 title", "1 titel") : T(n + " titles", n + " titels")) : Object.keys(sh.best).length ? T("Best: ", "Beste: ") + reachedName(Math.max(...Object.values(sh.best))) : "" };
  }
  /* Today's block: a match left half-way */
  function resumeCard(icon){
    const p = D.store.me, run = runOf(p), s = run && liveOf(p);
    if(!s) return "";
    const [a, b] = s.pl, R = ROUNDS[run.r];
    return '<a class="d-worlds d-resume" href="#palace"><span class="dw-mi" aria-hidden="true">' + icon + '</span><span class="dw-t"><span class="lbl">' + T("Road to the Palace", "Op weg naar het Paleis") + "</span>" +
      "<b>" + roundName(run.r) + " · " + esc(nick(run.o[run.r])) + "</b><small>" + (R.sets ? "Sets " + a.sets + "–" + b.sets + " · " : "") + "Legs " + a.legs + "–" + b.legs + " · " + T("carry on where you were", "speel verder waar je was") + "</small></span><i>›</i></a>";
  }

  /* ---------- the page ---------- */
  const RULES = () => T(
    "<p>Seven rounds to a title, against characters who get better every round. <b>Lose once and the run is over.</b> Win the final and the title goes on your shelf.</p>" +
    "<p>Every match is a real one on the board, as in the 501 Match: a question before every visit sets your hand, then let go on the gold ring. All matches are of 301.</p>" +
    "<ul><li>First and second round: one leg.</li><li>Third round, last 16 and quarter-final: best of 3 legs.</li><li>Semi-final and final: best of 3 sets, each set best of 3 legs.</li></ul>" +
    "<p>Pick a field before you start: <b>Rising star</b> (the pub to the Open players), <b>Contender</b> (the county to the TV stage) or <b>World class</b> (the final is against The Volcano). All three are open.</p>" +
    "<p>The run is saved after every round, so you can play it over days. Leave a match half-way and it waits for you. A whole run takes about 35 minutes.</p>" +
    "<p>Every match gives XP, a round won a bonus, a title 150 more.</p>",
    "<p>Zeven rondes naar een titel, tegen types die elke ronde beter worden. <b>Eén keer verliezen en je run is voorbij.</b> Win je de finale, dan komt de titel in je trofeeënkast.</p>" +
    "<p>Elke match is een echte op het bord, zoals in de 501 Match: een vraag voor elke beurt bepaalt je hand, en dan loslaten op de gouden ring. Alle matches zijn 301.</p>" +
    "<ul><li>Eerste en tweede ronde: één leg.</li><li>Derde ronde, achtste finale en kwartfinale: best of 3 legs.</li><li>Halve finale en finale: best of 3 sets, elke set best of 3 legs.</li></ul>" +
    "<p>Kies vooraf een veld: <b>Talent</b> (van de kroeg tot de Open-spelers), <b>Uitdager</b> (van de regio tot het tv-podium) of <b>Wereldklasse</b> (de finale is tegen De Vulkaan). Alle drie staan open.</p>" +
    "<p>Je run wordt na elke ronde bewaard, dus je kunt hem over meerdere dagen spelen. Stop je halverwege een match, dan wacht die op je. Een hele run duurt zo’n 35 minuten.</p>" +
    "<p>Elke match geeft XP, een gewonnen ronde een bonus, een titel 150 extra.</p>");
  const CUP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11"/></svg>';

  function screen(el){
    let alive = true, inner = null;
    const top = () => '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + T("Road to the Palace", "Op weg naar het Paleis") + "</b><span></span></div>" + D.band("palace-head");
    const p = D.store.me;
    /* the 501 Match's look while a match is on, the page's own around it */
    const look = on => { el.classList.toggle("s-match", on); document.body.classList.toggle("in-match", on); };
    let pick = (shelf(p).last && FIELDS[shelf(p).last]) ? shelf(p).last : "star";

    /* the shelf: a cup per field, gold with the titles, else the best run */
    function shelfHTML(){
      const sh = shelf(p);
      return '<h2 class="sub-h">' + T("Trophy shelf", "Trofeeënkast") + '</h2><div class="pal-shelf">' + FIELD_IDS.map(f => {
        const n = titles(p, f), b = sh.best[f] || 0;
        return '<div class="pal-cup' + (n ? " won" : "") + '">' + CUP + "<b>" + L(FIELDS[f].n) + "</b><small>" + (n ? (n === 1 ? T("1 title", "1 titel") : T(n + " titles", n + " titels")) : b ? T("Best: ", "Beste: ") + reachedName(b) : T("Not played yet", "Nog niet gespeeld")) + "</small></div>";
      }).join("") + "</div>" + (sh.runs ? '<p class="note">' + (sh.runs === 1 ? T("1 run so far.", "1 run tot nu toe.") : T(sh.runs + " runs so far.", sh.runs + " runs tot nu toe.")) + "</p>" : "");
    }
    /* the road: the seven rounds, who, and how it went */
    function roadHTML(run){
      return '<div class="pal-road">' + ROUNDS.map((R, i) => {
        const res = run.res[i], now = !run.done && i === run.r, o = opp(run.o[i]);
        const st = res ? (res.w ? "w" : "l") : now ? "now" : "";
        const right = res ? '<em class="pal-s ' + st + '">' + (res.w ? "W " : "L ") + res.s[0] + "–" + res.s[1] + "</em>" : now ? '<em class="pal-s now">' + T("Next", "Nu") + "</em>" : '<em class="pal-s">–</em>';
        return '<div class="pal-r ' + st + '"><span class="pal-rn">' + L(R.n) + "<small>" + fmt(i, true) + '</small></span><span class="pal-o"><b>' + esc(L(o.nick)) + "</b><small>" + T("avg ~", "gem ~") + o.avg + " · " + o.flag + "</small></span>" + right + "</div>";
      }).join("") + "</div>";
    }

    /* no run: pick a field and start */
    function choose(){
      look(false);
      el.innerHTML = top() + '<div class="g-body pal"><p class="lead">' + T("Seven rounds to a title, against rising characters. Lose once and you’re out. Saved after every round.", "Zeven rondes naar een titel, tegen steeds betere types. Eén keer verliezen en je ligt eruit. Na elke ronde bewaard.") + "</p>" +
        '<h2 class="sub-h">' + T("Pick your field", "Kies je veld") + '</h2><div class="pal-fields" role="radiogroup">' + FIELD_IDS.map(f => {
          const F = FIELDS[f], last = F.pool[6], n = titles(p, f);
          return '<button class="pal-f' + (f === pick ? " on" : "") + '" data-f="' + f + '" role="radio" aria-checked="' + (f === pick) + '"><b>' + L(F.n) + (n ? ' <i class="pal-n">' + CUP + n + "</i>" : "") + "</b><span>" + L(F.say) + "</span><small>" +
            T("Final against ", "Finale tegen ") + last.map(nick).join(T(" or ", " of ")) + "</small></button>";
        }).join("") + "</div>" +
        '<div class="ms-go"><button class="go" id="go">' + T("Start the run", "Begin de run") + '</button><p class="count" id="ld">' + T("7 rounds · about 35 minutes · play it over days", "7 rondes · zo’n 35 minuten · speel hem over meerdere dagen") + "</p></div>" +
        shelfHTML() + D.rules(RULES()) + "</div>";
      el.querySelectorAll(".pal-f").forEach(b => b.onclick = () => {
        pick = b.dataset.f; D.sfx.tick();
        el.querySelectorAll(".pal-f").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", String(x === b)); });
      });
      el.querySelector("#go").onclick = () => {
        S = read(); me(p).shelf.last = pick; save();
        const run = begin(p, pick);
        D.ball.event("palace_start", { field: pick });
        D.sfx.good(); D.fx.buzz(10);
        hub(run);
      };
      D.fx.stagger(el.querySelector(".g-body"), ".lead, .sub-h, .pal-f, .ms-go, .pal-cup", 1);
    }

    /* a run on: the next match, the road, the shelf */
    function hub(run){
      const o = opp(run.o[run.r]), live = liveOf(p), R = ROUNDS[run.r];
      let sure = 0;
      look(false);
      el.innerHTML = top() + '<div class="g-body pal"><p class="lbl">' + L(FIELDS[run.f].n) + " · " + T("round ", "ronde ") + (run.r + 1) + T(" of 7", " van 7") + "</p>" +
        '<div class="pal-next"><span class="lbl">' + roundName(run.r) + " · " + fmt(run.r) + '</span><b class="pal-nick">' + esc(L(o.nick)) + '</b><small>' + esc(o.name) + " · " + o.flag + " · " + T("avg ~", "gem ~") + o.avg + "</small>" +
          '<p class="pal-tell">' + esc(L(o.tell)) + "</p>" +
          (live ? '<p class="pal-live">' + (R.sets ? "Sets " + live.pl[0].sets + "–" + live.pl[1].sets + " · " : "") + "Legs " + live.pl[0].legs + "–" + live.pl[1].legs + " · " + T("your match is waiting", "je match wacht op je") + "</p>" : "") +
          '<button class="go" id="play">' + (live ? T("Carry on", "Verder spelen") : run.r === 6 ? T("Play the final", "Speel de finale") : T("Play", "Spelen")) + '</button><p class="count" id="ld"></p></div>' +
        '<h2 class="sub-h">' + T("Your road", "Jouw weg") + "</h2>" + roadHTML(run) +
        '<button class="pal-quit" id="quit" type="button">' + T("Give up this run", "Stop met deze run") + "</button>" +
        shelfHTML() + D.rules(RULES()) + "</div>";
      el.querySelector("#play").onclick = () => {
        const b = el.querySelector("#play"); b.disabled = true; el.querySelector("#ld").textContent = T("Loading questions…", "Vragen laden…");
        D.qs.load().then(() => { if(alive) play(run, live); }).catch(() => { b.disabled = false; el.querySelector("#ld").textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); });
      };
      const q = el.querySelector("#quit");
      q.onclick = () => {
        if(sure){ clearTimeout(sure); giveUp(p); D.ball.event("palace_quit", { field: run.f, round: run.r + 1 }); return choose(); }
        q.textContent = T("Sure? The run ends here. Tap again", "Zeker? De run stopt hier. Tik nog eens"); q.classList.add("sure");
        sure = setTimeout(() => { sure = 0; if(q.isConnected){ q.textContent = T("Give up this run", "Stop met deze run"); q.classList.remove("sure"); } }, 3000);
      };
      D.fx.stagger(el.querySelector(".g-body"), ".pal-next, .sub-h, .pal-r, .pal-quit, .pal-cup", 1);
    }

    /* the match itself: the 501 Match's engine with the round's setup */
    function play(run, live){
      const R = ROUNDS[run.r], id = run.o[run.r], round = run.r;
      if(!live) D.ball.event("game_start", { game: "palace", field: run.f, round: round + 1, opp: id });
      else D.ball.event("game_resume", { game: "palace", round: round + 1 });
      if(inner){ try { inner(); } catch(e){} }
      look(true);
      inner = D.match(el, { cup: {
        key: keyOf(p, run), pref: { opp: id, best: R.best, start: START }, sets: R.sets, snap: live || null,
        head: (set, leg) => roundName(round) + (set ? " · Set " + set : "") + " · Leg " + leg,
        walk: () => roundName(round) + " · " + fmt(round),
        end: r => { inner = null; after(run, round, r); }
      } });
    }

    /* a round over: the run moves on (or ends), XP, BALL, and the result */
    function after(run0, round, r){
      const o = opp(run0.o[round]), s = r.sets ? [r.me.sets, r.opp.sets] : [r.me.legs, r.opp.legs];
      const out = played(p, r.won, s, r.me.avg);
      const run = out ? out.run : run0, title = !!(out && out.title), reached = out ? out.reached : round;
      /* DART's XP: the match's (already in r.res) plus the round's bonus, one card */
      const b = bonus(round, r.won, title);
      let prog = r.res;
      if(D.progress && D.progress.award) prog = D.progress.award(p, "palace", b, { reached, title, field: run.f, won: r.won }, { why: [["round", r.won ? 15 * (round + 1) : 0]].concat(title ? [["title", 150]] : []), into: r.res }) || r.res;
      /* BALL: one finish a round, against someone */
      D.ball.log("palace", { score: s[0], max: r.sets ? 2 : Math.ceil(ROUNDS[round].best / 2), won: r.won, vs: true, mode: run.f, level: o.id, xp: ballXp(r, o.lvl, title), id: "palace-" + run.id + "-" + (round + 1),
        detail: Object.assign({ vs: L(o.nick) }, title ? { title: true } : {}),
        label: roundName(round) + " · " + (r.won ? T("won ", "won ") : T("lost ", "verloor ")) + s[0] + "–" + s[1] + (r.sets ? " sets" : "") + T(" v ", " van ") + L(o.nick) + (title ? T(" · Champion", " · Kampioen") : "") });
      D.ball.event("game_finish", { game: "palace", field: run.f, round: round + 1, won: r.won, title, sets: !!r.sets, for: s[0], against: s[1], avg: r.me.avg, right: r.me.right, asked: r.me.asked });
      result(run, round, r, s, title, reached, prog);
    }
    function result(run, round, r, s, title, reached, prog){
      const o = opp(run.o[round]), next = !title && r.won ? opp(run.o[run.r]) : null;
      look(false);
      const verdict = title ? T("Champion!", "Kampioen!") : r.won ? T("Through to the " + roundName(run.r).toLowerCase() + ".", "Door naar de " + roundName(run.r).toLowerCase() + ".")
        : T("Out in the " + roundName(round).toLowerCase() + ".", "Eruit in de " + roundName(round).toLowerCase() + ".");
      el.innerHTML = '<div class="g-top">' + D.back("#palace", T("Road to the Palace", "Op weg naar het Paleis")) + "<b>" + roundName(round) + "</b><span></span></div>" +
        '<div class="g-body end pal-end' + (r.won ? "" : " lost") + (title ? " champ" : "") + '"><p class="lbl">' + L(FIELDS[run.f].n) + " · " + esc(L(o.nick)) + "</p>" +
        (title ? '<div class="pal-trophy" aria-hidden="true">' + CUP + "</div>" : "") +
        '<p class="verdict">' + verdict + '</p><p class="chalk huge">' + s[0] + "–" + s[1] + "</p>" + (r.sets ? '<p class="pal-sets">' + T("in sets", "in sets") + "</p>" : "") +
        (title ? '<p class="lead">' + T("You won the Road to the Palace in the " + L(FIELDS[run.f].n) + " field.", "Je wint Op weg naar het Paleis in het veld " + L(FIELDS[run.f].n) + ".") + "</p>"
          : r.won ? '<p class="lead">' + T("Next: " + roundName(run.r).toLowerCase() + " against <b>" + esc(L(next.nick)) + "</b>, avg ~" + next.avg + ".", "Hierna: " + roundName(run.r).toLowerCase() + " tegen <b>" + esc(L(next.nick)) + "</b>, gem ~" + next.avg + ".") + "</p>"
          : '<p class="lead">' + T("Your run reached " + reachedName(reached) + ". Best in this field: " + reachedName(shelf(p).best[run.f] || 0) + ".", "Je run haalde " + reachedName(reached) + ". Beste in dit veld: " + reachedName(shelf(p).best[run.f] || 0) + ".") + "</p>") +
        '<div class="stats"><div><b>' + (r.me.avg ? r.me.avg.toFixed(1) : "–") + "</b><span>" + T("average", "gemiddelde") + "</span></div><div><b>" + r.me.right + "/" + r.me.asked + "</b><span>" + T("right", "goed") + "</span></div><div><b>" + (r.me.hiCo || "–") + "</b><span>" + T("highest checkout", "hoogste finish") + "</span></div></div>" +
        '<div class="prog-slot"></div>' +
        '<div class="row m-act">' + (title ? '<button class="go" id="share">' + T("Share", "Delen") + '</button><button class="go ghost" id="again">' + T("New run", "Nieuwe run") + "</button>"
          : r.won ? '<button class="go" id="on">' + T("Next round", "Volgende ronde") + "</button>" : '<button class="go" id="again">' + T("New run", "Nieuwe run") + "</button>") +
          '<a class="go ghost" href="#spelen">Menu</a></div>' +
        (title || !r.won ? '<h2 class="sub-h">' + T("Your road", "Jouw weg") + "</h2>" + roadHTML(run) : "") + "</div>";
      const on = el.querySelector("#on"), again = el.querySelector("#again"), sb = el.querySelector("#share");
      /* back to the run's page: the address is #palace already, so a link alone wouldn't move */
      el.querySelector(".g-top .back").addEventListener("click", e => { e.preventDefault(); const r = runOf(p); r ? hub(r) : choose(); });
      if(on) on.onclick = () => hub(runOf(p) || run);
      if(again) again.onclick = choose;
      if(sb){
        /* the title as a picture (card.js), drawn now so the tap can share at once */
        const rows = ROUNDS.map((R, i) => ({ round: L(R.n), vs: L(opp(run.o[i]).nick), s: (run.res[i] || {}).s || null, sets: !!R.sets }));
        const pic = D.card.ready(() => D.card.palace({ field: L(FIELDS[run.f].n), rows, name: D.store.players[p] || "", day: new Date().toLocaleDateString(D.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) }));
        const line = shareLine(run);
        sb.onclick = () => { D.ball.event("share", { game: "palace", field: run.f }); D.card.share(pic, line, sb, T("Road to the Palace", "Op weg naar het Paleis"), "dart-palace.png"); };
      }
      D.progress.render(el.querySelector(".prog-slot"), prog, title ? 1600 : 1000, { party: !!r.won });
      D.fx.stagger(el.querySelector(".g-body"), ".verdict, .chalk, .lead, .stats, .row, .pal-r", 1);
      if(title){ D.sfx.good(); setTimeout(() => alive && D.fx.party(), 500); D.sfx.clap && D.sfx.clap(1); }
      else if(r.won) D.sfx.good();
    }

    /* the page as it stands: a run on, or none */
    const run = runOf(p);
    if(run) hub(run); else choose();
    return () => { alive = false; if(inner){ try { inner(); } catch(e){} inner = null; } };
  }
  /* the share line for a title: no route, no names but the opponent's character */
  function shareLine(run){
    const f = run.res[6];
    return "DART · " + T("Road to the Palace", "Op weg naar het Paleis") + " · " + T("Champion", "Kampioen") + " (" + L(FIELDS[run.f].n) + ")" + (f ? " · " + T("final ", "finale ") + f.s[0] + "–" + f.s[1] + T(" v ", " tegen ") + nick(run.o[6]) : "");
  }

  D.palace = { screen, cardText, resumeCard, begin, played, giveUp, runOf, liveOf, shelf, titles, draw, keyOf, bonus, ballXp, shareLine,
    ROUNDS, FIELDS, START, KEY, _reload: () => { S = read(); } };
})(window.DART);
