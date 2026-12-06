/* Guess the player: RACKET's second daily, on BALL's Guess the player. One secret tennis player a day, the same on
   every phone, men and women, the tour now and the legends; six guesses. Each guess is a row of six tiles against
   the secret: nation, plays (left or right), backhand (one- or two-handed), born, career-high and major singles titles (the four biggest tournaments).
   Green is the same; gold is close (the same continent, born within 3 years, a career-high within 5 places, within 2
   majors); the arrows point the way the secret's number goes. Men or women shows by the name. After four
   misses the first letter of the surname.

   The table is app/data/players.json (_tools/players-build.js, from Wikidata, CC0): 556 players, of whom only the 286
   read against a second source can be the answer (ans 2: a major champion or a top 3, on Monday to Wednesday; ans 1:
   the rest, Thursday to Sunday). Each pool stands in one fixed order by a hash of the ids, and the days of its kind
   walk it from 1 Dec 2026 (R.qs.dayNo), so nobody comes back before the whole pool has been the answer (about 42 weeks
   for each). The day's answer is saved with the first guess, so a rebuilt table can't change a day that's been played.

   Saved per player on this phone under racket.guess: { "2026-12-05": { "0": { g: [ids], s: id, done, won, logged } } }.
   One play a day: once done, the day shows the answer. */
(function(R){
  const T = R.T, KEY = "racket.guess", MAX = 6, KEEP = 400, F = ["id", "name", "sex", "nat", "hand", "bh", "born", "high", "maj", "ans"];
  let D = null, loading = null;

  /* the continent of a nation (IOC codes as the tours use them): a guess from the same one is gold */
  const CONT = (() => {
    const m = {}, put = (c, l) => l.split(" ").forEach(n => m[n] = c);
    put("eu", "ALB AND ARM AUT AZE BEL BIH BLR BUL CRO CYP CZE DEN ESP EST FIN FRA GBR GEO GER GRE HUN IRL ISL ITA KOS LAT LIE LTU LUX MDA MKD MLT MNE MON NED NOR POL POR ROU RUS SLO SMR SRB SUI SVK SWE TCH TUR UKR URS YUG");
    put("as", "CHN HKG IND INA ISR JPN KAZ KOR KSA PAK PHI QAT SGP SRI THA TPE UAE UZB VIE");
    put("af", "ALG EGY KEN MAR NGR RSA TUN ZIM");
    put("oc", "AUS NZL");
    put("na", "BAH BAR CAN CUR DOM JAM MEX PUR USA");
    put("sa", "ARG BOL BRA CHI COL ECU PAR PER URU VEN");
    return m;
  })();
  const cont = n => CONT[n] || "eu";
  /* a name without accents, for the suggestions: "swiatek" finds Świątek */
  const fold = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/Ł/g, "L").replace(/ø/g, "o").replace(/đ/g, "d").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

  function load(){
    if(D) return Promise.resolve(D);
    return loading = loading || fetch("app/data/players.json", { cache: "no-cache" }).then(r => { if(!r.ok) throw new Error("players"); return r.json(); }).then(j => {
      const rows = j.rows.map((a, i) => { const o = { i }; (j.fields || F).forEach((k, n) => o[k] = a[n]); return o; });
      D = { rows, byId: new Map(rows.map(r => [r.id, r])), words: rows.map(r => fold(r.name).split(" ")), asof: j.asof };
      D.pools = [1, 2].map(t => { const p = rows.filter(r => r.ans === t), k = new Map(p.map(r => [r.id, R.qs.fnv("racket-guess:" + r.id)])); return p.sort((a, b) => k.get(a.id) - k.get(b.id) || (a.id < b.id ? -1 : 1)); });
      return D;
    }).catch(e => { loading = null; throw e; });
  }
  /* Monday to Wednesday a star (pool 2), the other days the wider pool (1) */
  const star = n => { const wd = new Date(Date.UTC(2026, 11, 1) + n * 864e5).getUTCDay(); return wd >= 1 && wd <= 3; };
  function secretFor(date){
    const n = R.qs.dayNo(date), s = star(n), pool = D.pools[s ? 1 : 0];
    if(!pool.length) return null;
    /* the days of this kind before this one, counted from the walk's first day */
    let k = 0;
    if(n >= 0){ for(let d = 0; d < n; d++) if(star(d) === s) k++; }
    else { for(let d = -1; d >= n; d--) if(star(d) === s) k--; }
    const L = pool.length;
    return pool[((k % L) + L) % L];
  }

  /* one guess g against the secret s */
  function compare(g, s){
    const num = (a, b, near) => { const d = b - a; return { st: d === 0 ? "ok" : Math.abs(d) <= near ? "near" : "miss", dir: d > 0 ? "up" : d < 0 ? "down" : null }; };
    return {
      tour: g.sex === s.sex ? "ok" : "miss",
      nat: g.nat === s.nat ? "ok" : cont(g.nat) === cont(s.nat) ? "near" : "miss",
      hand: g.hand === s.hand ? "ok" : "miss",
      bh: g.bh === s.bh ? "ok" : "miss",
      born: num(g.born, s.born, 3), high: num(g.high, s.high, 5), maj: num(g.maj, s.maj, 2)
    };
  }
  const st = x => typeof x === "string" ? x : x.st;
  const KEYS = ["nat", "hand", "bh", "born", "high", "maj"];
  /* the share grid: a row per guess, a square per tile */
  const grid = (rows) => rows.map(c => KEYS.map(k => st(c[k])));
  /* suggestions: every typed word starts a word of the name, the most famous first (the table is in that order) */
  function search(q, max){
    const f = fold(q); if(!f || !D) return [];
    const toks = f.split(" "), out = [];
    for(let i = 0; i < D.rows.length && out.length < (max || 6); i++){
      const w = D.words[i];
      if(toks.every(t => w.some(x => x.startsWith(t)))) out.push(D.rows[i]);
    }
    return out;
  }
  const surname = n => { const w = String(n).trim().split(/\s+/); return w[w.length - 1]; };

  /* ---------- the record ---------- */
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } };
  function write(date, p, v){
    const all = read();
    (all[date] = all[date] || {})[p] = v;
    const days = Object.keys(all).sort(); while(days.length > KEEP) delete all[days.shift()];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
  }
  const get = (date, p) => (read()[date] || {})[p == null ? R.store.me : p] || null;
  const dkey = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  /* finished days in a row (found or not), to today or, before today's is done, to yesterday; found of finished */
  function stats(p){
    const all = read(); let won = 0, played = 0;
    for(const d in all){ const v = all[d][p]; if(v && v.done){ played++; if(v.won) won++; } }
    let streak = 0; const day = new Date();
    for(let i = 0; i < KEEP; i++){
      const v = all[dkey(day)] && all[dkey(day)][p];
      if(v && v.done) streak++; else if(i > 0) break;
      day.setDate(day.getDate() - 1);
    }
    return { won, played, streak };
  }
  /* one guess, by the player's id: not in the table, already guessed or the day done: nothing spent */
  function guess(date, id, p){
    if(p == null) p = R.store.me;
    const v = get(date, p) || { g: [], s: null, done: false, won: false };
    if(v.done) return { ok: false, why: "done" };
    if(!D.byId.has(id)) return { ok: false, why: "unknown" };
    if(v.g.includes(id)) return { ok: false, why: "again" };
    if(!v.s){ const s = secretFor(date); v.s = s && s.id; R.ball.event("game_start", { game: "guess" }); }
    v.g.push(id);
    const won = id === v.s;
    if(won || v.g.length >= MAX){ v.done = true; v.won = won; }
    write(date, p, v);
    if(v.done) logIt(date, v, p);
    return { ok: true, won, done: v.done };
  }
  function logIt(date, v, p){
    if(v.logged) return;
    const n = v.g.length;
    R.ball.log("guess", { score: v.won ? MAX + 1 - n : 0, max: MAX, mode: "daily", xp: R.ball.XP.guess(v.won, n), id: "guess-" + date, detail: { date, guesses: n, won: v.won },
      label: "Guess the player · " + (v.won ? "found in " + n : "not found") }, p);
    R.ball.event("game_finish", { game: "guess", won: v.won, guesses: n });
    v.logged = true; write(date, p, v);
  }

  /* ---------- the screen ---------- */
  const flagCode = n => '<b class="gp-nat">' + R.esc(n) + "</b>";
  const LAB = () => [T("Nation", "Land"), T("Plays", "Speelt"), T("Back­hand", "Back­hand"), T("Born", "Geboren"), T("Best rank", "Hoogst"), T("Majors", "Majors")];
  const show = { nat: r => flagCode(r.nat), hand: r => r.hand === "L" ? T("Left", "Links") : T("Right", "Rechts"), bh: r => r.bh === 1 ? T("One", "Eén") : T("Two", "Twee"),
    born: r => String(r.born), high: r => "#" + r.high, maj: r => String(r.maj) };
  const arrow = c => c && c.dir ? '<i class="gp-dir ' + c.dir + '" aria-label="' + (c.dir === "up" ? T("higher", "hoger") : T("lower", "lager")) + '"></i>' : "";
  const tourOf = r => r.sex === "w" ? T("Women", "Dames") : T("Men", "Heren");

  R.guess = function(el){
    let alive = true, pick = null, typed = "", msg = "";
    const date = R.qs.today(), me = R.store.me;
    const when = new Date().toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "short" });
    const top = ctx => R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu">' + R.chev + '</a><b class="hs-gtitle">' + T("Guess the player", "Raad de speler") + '<small class="hs-gctx">' + ctx + "</small></b><span></span></div>";
    el.innerHTML = top(T("Daily", "Dagelijks") + " · " + when) + '<div class="g-body">' + R.skel("daily", T("Checking the draw…", "Het schema doorlezen…")) + "</div>";
    load().then(() => { if(alive) draw(); }).catch(() => { if(alive) el.querySelector(".g-body").innerHTML = '<p class="empty hs-card quiet">' + T("Today’s player won’t load. Try again in a moment.", "De speler van vandaag laadt niet. Probeer het zo nog eens.") + "</p>"; });

    const secret = () => { const v = get(date); return (v && v.s && D.byId.get(v.s)) || secretFor(date); };
    function board(v, s){
      const rows = (v ? v.g : []).map(id => { const g = D.byId.get(id); return { g, c: compare(g, s) }; });
      return '<div class="gp-board"><div class="gp-head">' + LAB().map(l => "<span>" + l + "</span>").join("") + "</div>" +
        (rows.length ? rows.map(({ g, c }) => '<div class="gp-row' + (g.id === s.id ? " hit" : "") + '"><p class="gp-name"><b>' + R.esc(g.name) + '</b><span class="gp-tour ' + c.tour + '">' + tourOf(g) + "</span></p>" +
          '<div class="gp-tiles">' + KEYS.map(k => '<span class="gp-t ' + st(c[k]) + '">' + show[k](g) + arrow(c[k]) + "</span>").join("") + "</div></div>").join("") :
          '<p class="gp-none">' + T("Your guesses land here, a row each.", "Je pogingen komen hier, elk een rij.") + "</p>") + "</div>";
    }
    function stripes(v, s){
      const g = grid((v ? v.g : []).map(id => compare(D.byId.get(id), s)));
      let h = '<div class="gp-grid" aria-hidden="true">';
      for(let i = 0; i < MAX; i++) h += '<div' + (g[i] ? "" : ' class="no"') + '>' + (g[i] || KEYS).map(b => '<i class="' + (g[i] ? b : "") + '"></i>').join("") + "</div>";
      return h + "</div>";
    }
    function draw(){
      const v = get(date), s = secret();
      if(!s){ el.querySelector(".g-body").innerHTML = '<p class="empty hs-card quiet">' + T("No player for today.", "Geen speler voor vandaag.") + "</p>"; return; }
      if(v && v.done) return reveal(v, s, false);
      const n = v ? v.g.length : 0;
      el.innerHTML = top(T("Daily", "Dagelijks") + " · " + T("guess ", "poging ") + (n + 1) + T(" of ", " van ") + MAX) + '<div class="g-body gp">' +
        '<p class="gp-say">' + T("Who is it? A man or a woman, from today’s tour or the legends. <b>Green</b> is the same, <b>gold</b> is close, the arrow points to the answer’s number.", "Wie is het? Een man of een vrouw, van de tour nu of een legende. <b>Groen</b> is hetzelfde, <b>goud</b> is dichtbij, de pijl wijst naar het getal van het antwoord.") + "</p>" +
        board(v, s) +
        (n >= 4 ? '<p class="gp-clue hs-card"><b>' + T("Clue", "Hint") + "</b><span>" + T("The surname starts with ", "De achternaam begint met ") + "<em>" + R.esc(fold(surname(s.name)).charAt(0).toUpperCase()) + "</em>.</span></p>" : "") +
        stripes(v, s) +
        '<div class="gp-sug" id="sug" role="listbox"></div>' + (msg ? '<p class="gp-msg">' + R.esc(msg) + "</p>" : "") +
        '<form class="gp-acts" id="gf"><input id="gq" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="' + T("Type a player", "Typ een speler") + '" aria-label="' + T("Player name", "Naam van de speler") + '" value="' + R.esc(pick ? pick.name : typed) + '">' +
        '<button class="go hs-btn" id="gb">' + T("Guess", "Raad") + "</button></form>" +
        '<div class="hs-rows m-how"><button class="hs-row" id="how" type="button"><span>' + T("How to play", "Zo speel je") + "<small>" + T("The six tiles and the colours", "De zes tegels en de kleuren") + "</small></span></button></div></div>";
      const inp = el.querySelector("#gq");
      inp.oninput = () => { pick = null; typed = inp.value; list(); };
      el.querySelector("#gf").onsubmit = e => { e.preventDefault(); submit(); };
      el.querySelector("#how").onclick = () => R.sheet("<h2>" + T("Guess the player", "Raad de speler") + '</h2><div class="how">' + R.howGuess().map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>", "howsheet");
      if(typed && !pick) list();
      R.fx.stagger(el.querySelector(".g-body"), ".gp-say, .gp-board, .gp-clue, .gp-grid", 0);
    }
    function list(){
      const box = el.querySelector("#sug"); if(!box) return;
      const v = get(date), had = v ? v.g : [];
      box.innerHTML = search(typed, 6).map(r => '<button type="button" class="gp-opt" role="option" data-id="' + r.id + '"' + (had.includes(r.id) ? " disabled" : "") + ">" + flagCode(r.nat) +
        "<span><b>" + R.esc(r.name) + "</b><small>" + (had.includes(r.id) ? T("Already guessed", "Al geprobeerd") : tourOf(r) + " · " + T("born ", "geboren ") + r.born) + "</small></span></button>").join("");
      box.querySelectorAll(".gp-opt").forEach(b => b.onclick = () => { pick = D.byId.get(b.dataset.id); typed = pick.name; el.querySelector("#gq").value = pick.name; box.innerHTML = ""; R.sfx.tick(); });
    }
    function submit(){
      let p = pick;
      if(!p){
        const hits = search(typed, 50);
        if(!fold(typed)){ msg = T("Type a name first.", "Typ eerst een naam."); return draw(); }
        const exact = hits.filter(r => fold(r.name) === fold(typed));
        if(exact.length === 1 || hits.length === 1) p = exact[0] || hits[0];
        else { msg = hits.length ? T("Which one? Pick from the list.", "Welke? Kies uit de lijst.") : T("Not in the game: try another player.", "Niet in het spel: probeer een andere speler."); return draw(); }
      }
      const r = guess(date, p.id);
      pick = null;
      if(!r.ok){ msg = r.why === "again" ? T("You’ve had that one already.", "Die had je al.") : ""; return draw(); }
      msg = ""; typed = "";
      if(r.won){ R.sfx.good(); R.fx.buzz([20, 40, 20]); } else { R.sfx.bad(); R.fx.buzz(20); }
      if(r.done) return setTimeout(() => alive && reveal(get(date), secret(), true), r.won ? 500 : 700);
      draw();
      const q = el.querySelector("#gq"); if(q) q.focus({ preventScroll: true });
    }
    function reveal(v, s, fresh){
      const S = stats(me), n = v.g.length;
      el.innerHTML = top(T("Daily", "Dagelijks") + " · " + T("today’s player", "de speler van vandaag")) + '<div class="g-body end gp">' +
        '<div class="dq-res ' + (v.won ? "ok" : "no") + '"><b>' + (v.won ? T("Found in ", "Gevonden in ") + n + "!" : T("Not this time", "Deze keer niet")) + "</b><span>" + (v.won ? T("Out of six guesses.", "Van de zes pogingen.") : T("It was:", "Het was:")) + "</span></div>" +
        '<div class="gp-card hs-card"><p class="gp-who"><b>' + R.esc(s.name) + '</b><span class="hs-pill">' + tourOf(s) + "</span></p>" +
          '<div class="gp-tiles">' + KEYS.map((k, i) => '<span class="gp-t ok"><small>' + LAB()[i] + "</small>" + show[k](s) + "</span>").join("") + "</div></div>" +
        board(v, s) + stripes(v, s) +
        '<div class="facts dq-facts"><div><b>' + S.streak + "</b><span>" + (S.streak === 1 ? T("day in a row", "dag op rij") : T("days in a row", "dagen op rij")) + "</span></div><div><b>" + S.won + "<small>/" + S.played + "</small></b><span>" + T("found", "gevonden") + "</span></div></div>" +
        (R.tbToday && !R.tbToday().v ? '<a class="tb-next hs-card" href="#tiebreak"><span><small>' + T("Today’s other daily", "De andere van vandaag") + "</small><b>" + T("Tiebreak of the day", "Tiebreak van de dag") + "</b></span><i>›</i></a>" : "") +
        '<p class="note">' + T("Career-highs and majors as of ", "Hoogste ranking en majors per ") + R.esc(D.asof) + T(". A new player tomorrow.", ". Morgen een nieuwe speler.") + "</p>" +
        '<div class="end-go">' + R.share.button(true) + '<a class="go ghost hs-btn dark" href="#play">Menu</a></div></div>';
      R.share.wire(el.querySelector(".share-btn"), () => R.share.guess(v, date, grid(v.g.map(id => compare(D.byId.get(id), s)))));
      R.fx.stagger(el.querySelector(".g-body"), ".dq-res, .gp-card, .gp-board, .gp-grid, .facts, .tb-next, .note, .end-go", 0);
      if(fresh){ if(v.won){ R.sfx.applause(1.1); setTimeout(() => alive && R.fx.party(), 250); } else R.sfx.aww(); }
    }
    return () => { alive = false; };
  };

  R.howGuess = () => [[T("Six guesses", "Zes pogingen"), T("One player a day, the same on every phone: men and women, the tour now and the legends. Type a name and pick from the list.", "Elke dag één speler, dezelfde op elke telefoon: mannen en vrouwen, de tour nu en de legendes. Typ een naam en kies uit de lijst.")],
    [T("The tiles", "De tegels"), T("Nation, plays (left or right), backhand (one- or two-handed), born, best singles ranking and majors: singles titles at the four biggest tournaments. Men or women shows by the name.", "Land, speelt (links of rechts), backhand (één- of tweehandig), geboren, hoogste ranking in het enkelspel en majors: enkelspeltitels op de vier grootste toernooien. Heren of dames staat bij de naam.")],
    [T("Green and gold", "Groen en goud"), T("Green is the same. Gold is close: the same continent, born within 3 years, a best ranking within 5 places, within 2 majors.", "Groen is hetzelfde. Goud is dichtbij: hetzelfde werelddeel, binnen 3 jaar geboren, een hoogste ranking binnen 5 plaatsen, binnen 2 majors.")],
    [T("The arrow", "De pijl"), T("Points to the answer’s number: up means it is bigger. Born later, a bigger ranking number (#20 against #5), more majors.", "Wijst naar het getal van het antwoord: omhoog is groter. Later geboren, een groter rankinggetal (#20 tegen #5), meer majors.")],
    [T("A clue", "Een hint"), T("After four misses, the first letter of the surname.", "Na vier missers de eerste letter van de achternaam.")]];
  R.guessDone = () => { const v = get(R.qs.today()); return !!(v && v.done); };
  R.guessToday = () => ({ v: get(R.qs.today()), stats: stats(R.store.me) });
  R.gp = { load, secretFor, compare, grid, search, guess, stats, read, fold, cont, star, KEY, MAX, get data(){ return D; } };
})(window.RACKET);
