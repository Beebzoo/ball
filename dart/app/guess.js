/* GUESS THE DARTER (round 3, Dec 2026): DART's second daily. One pro a day, the same on every phone, six guesses. After each
   guess five tiles compare your darter with the day's: nation, born, world titles, best world ranking, first World
   Championship. Green is a match; gold is close (the same part of the world; within three years or three places; a world
   champion too); the arrow says whether the day's number is higher or lower. Clues come late for football fans: the
   nickname after three misses, the surname's first letter after five. One play a day: the guesses are kept as they are
   made, so backing out and coming back carries on, and a finished day shows its result.
   The players: app/data/darters.json (_tools/darters-build.py, checked in _data/darters-check.md). Only players with every
   tile filled in can be the player of the day (sec).
   THE DAY'S PLAYER: the possible players stand in one fixed shuffled order (a hash of their ids) and the days walk it from
   WALK0: day n takes the player at n, or the next one along that none of the days before it had, so nobody comes back until
   everyone has had a day. A player added later (an "added" date) only joins the days after it, and a played day keeps its
   player (rec.s), so a change to the table never changes a day that has been.
   Stored per player under "dart.guess.v1": { p: { player: { "2026-12-08": { s, g: [ids], done, won, lg } } } }. */
(function(D){
  const T = D.T, KEY = "dart.guess.v1", MAX = 6, WALK0 = "2026-12-01", RESEED = "dart-guess:", URL = "app/data/darters.json";
  const dayNo = k => D.daily.dayNo(k) - D.daily.dayNo(WALK0);
  const dateOf = n => D.daily.shift(WALK0, n);
  const fnv = s => { let h = 2166136261; for(const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const fold = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9 ]+/g, " ").trim();

  /* ---------- the table ---------- */
  let DATA = null, BY = null, loading = null, walk = null;
  function use(j){
    DATA = j; BY = new Map(j.players.map(p => [p.id, p])); walk = null;
    j.players.forEach((p, i) => { p.rank = i; p.words = fold(p.name).split(" "); });
    return DATA;
  }
  const load = () => DATA ? Promise.resolve(DATA) : loading = loading || fetch(URL, { cache: "no-cache" }).then(r => { if(!r.ok) throw new Error("darters"); return r.json(); }).then(use).catch(e => { loading = null; throw e; });

  /* ---------- the day's player ---------- */
  function walkTo(n){
    if(!walk){
      const pool = DATA.players.filter(p => p.sec), k = new Map(pool.map(p => [p.id, fnv(RESEED + p.id)]));
      walk = { order: pool.sort((a, b) => k.get(a.id) - k.get(b.id) || (a.id < b.id ? -1 : 1)), days: [] };
    }
    const W = walk, L0 = W.order.length;
    if(!L0) return null;
    const inPool = date => { const p = W.order.filter(x => !x.added || x.added <= date); return p.length ? p : W.order; };
    /* before the walk began: no memory, just the place in the order */
    if(n < 0){ const pool = inPool(dateOf(n)), L = pool.length; return pool[((n % L) + L) % L]; }
    while(W.days.length <= n){
      const d = W.days.length, pool = inPool(dateOf(d)), L = pool.length, back = new Set(W.days.slice(Math.max(0, d - (L - 1))).map(p => p.id));
      let pick = pool[d % L];
      for(let j = 0; j < L; j++){ const p = pool[(d + j) % L]; if(!back.has(p.id)){ pick = p; break; } }
      W.days.push(pick);
    }
    return W.days[n];
  }
  const secretOn = k => walkTo(dayNo(k));

  /* ---------- one guess against the day's player ---------- */
  const REG = c => (DATA.nations[c] || [])[2] || "";
  const titles = p => p.t[0] + p.t[1] + p.t[2];
  function near(a, b, by){ const d = b - a; return { state: d === 0 ? "ok" : Math.abs(d) <= by ? "near" : "miss", dir: d > 0 ? "up" : d < 0 ? "down" : null }; }
  function compare(g, s){
    const nat = g.nat === s.nat ? "ok" : REG(g.nat) && REG(g.nat) === REG(s.nat) ? "near" : "miss";
    const born = near(g.born, s.born, 3);
    const tg = titles(g), ts = titles(s), tit = { state: tg === ts ? "ok" : tg && ts ? "near" : "miss", dir: ts > tg ? "up" : ts < tg ? "down" : null };
    const rank = g.rk == null || s.rk == null ? { state: "na", dir: null } : near(g.rk, s.rk, 3);
    const deb = g.deb == null || s.deb == null ? { state: "na", dir: null } : near(g.deb, s.deb, 3);
    return { nat, born, tit, rank, deb };
  }
  const band = st => st === "ok" ? "g" : st === "near" ? "y" : "m";
  const bands = c => [band(c.nat), band(c.born.state), band(c.tit.state), band(c.rank.state), band(c.deb.state)];

  /* ---------- the state on this phone ---------- */
  const read = () => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch(e){} return s && s.p && typeof s.p === "object" ? s : { p: {} }; };
  let S = read();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} };
  const days = p => S.p[p] || (S.p[p] = {});
  /* the day as played by p: the player of the day kept from the first look, so it never changes under you */
  function day(p, k){
    S = read();
    const d = days(p)[k];
    if(d && BY && !BY.has(d.s)) d.s = secretOn(k).id;
    return d || null;
  }
  function open(p, k){
    S = read();
    return days(p)[k] || (days(p)[k] = { s: secretOn(k).id, g: [], done: false, won: false }, save(), days(p)[k]);
  }
  /* ONE GUESS: an unknown name or one already tried costs nothing; right is solved; the sixth miss ends the day */
  function guess(p, k, id){
    const d = open(p, k);
    if(d.done) return { ok: false, why: "done" };
    if(!BY.has(id)) return { ok: false, why: "unknown" };
    if(d.g.includes(id)) return { ok: false, why: "again" };
    d.g.push(id);
    const won = id === d.s;
    if(won || d.g.length >= MAX){ d.done = true; d.won = won; }
    save();
    return { ok: true, won, done: d.done };
  }
  /* finished days in a row, won or lost (BALL's Guess the player counts the same); today unfinished, yesterday holds it */
  function streak(p, k){
    S = read();
    const d = days(p);
    let at = d[k] && d[k].done ? k : D.daily.shift(k, -1), n = 0;
    while(d[at] && d[at].done){ n++; at = D.daily.shift(at, -1); }
    return n;
  }
  /* XP for BALL's Quiz table: 50 for finding him plus 15 for every guess to spare (140 in one), 30 for playing it out */
  const xpOf = d => Math.min(150, d.won ? 50 + 15 * (MAX + 1 - d.g.length) : 30);
  function logDay(p, k){
    const d = days(p)[k];
    if(!d || !d.done) return null;
    /* DART's own XP and trophies (round 4), once a day (xg), also on its own: the same XP BALL is sent */
    let prog = null;
    if(!d.xg && D.progress && D.progress.award){ d.xg = 1; save(); prog = D.progress.award(p, "guess", xpOf(d), { won: !!d.won, n: d.g.length, streak: streak(p, k) }); }
    if(d.lg || !D.ball || !D.ball.on) return prog;
    d.lg = 1; save();
    D.ball.log("guess", { score: d.won ? d.g.length : 0, max: MAX, xp: xpOf(d), mode: d.won ? "found" : "missed", id: "guess-" + k + "-" + p,
      label: d.won ? T("Found in " + d.g.length + " of " + MAX, "Gevonden in " + d.g.length + " van " + MAX) : T("Not this time", "Deze keer niet") });
    return prog;
  }
  /* suggestions: every typed word starts a word of the name, the best known first (the table is in fame order) */
  function search(q, max){
    const f = fold(q);
    if(!f || !DATA) return [];
    const toks = f.split(" ");
    return DATA.players.filter(p => fold(p.name).startsWith(f) || toks.every(t => p.words.some(w => w.startsWith(t)))).slice(0, max || 6);
  }

  /* ---------- the words ---------- */
  const MON = [["Jan", "jan"], ["Feb", "feb"], ["Mar", "mrt"], ["Apr", "apr"], ["May", "mei"], ["Jun", "jun"], ["Jul", "jul"], ["Aug", "aug"], ["Sep", "sep"], ["Oct", "okt"], ["Nov", "nov"], ["Dec", "dec"]];
  const stamp = k => { const [, m, d] = k.split("-").map(Number); return d + " " + T(MON[m - 1][0], MON[m - 1][1]); };
  const natName = c => { const n = DATA.nations[c]; return n ? T(n[0], n[1]) : c; };
  /* the small line on the titles tile: whose titles (W: the women's world title) */
  const orgTag = p => { const o = ["PDC", "BDO", "WDF"].filter((x, i) => p.t[i]); return !o.length ? "" : p.w ? T("W", "V") : o.length === 1 ? o[0] : o.map(x => x[0]).join("+"); };
  const titleLine = p => {
    const n = titles(p);
    if(!n) return T("none", "geen");
    return ["PDC", "BDO", "WDF"].map((o, i) => p.t[i] ? p.t[i] + " " + o : "").filter(Boolean).join(" + ") + (p.w ? T(" (women’s)", " (vrouwen)") : "");
  };
  function shareText(k, rows, won){
    const sq = { g: "\u{1F7E9}", y: "\u{1F7E8}", m: "⬛" };
    return "DART " + T("Guess the darter", "Raad de darter") + " · " + stamp(k) + "\n" + rows.map(r => r.map(b => sq[b]).join("")).join("\n") + "\n" +
      (won ? T("Found in ", "Gevonden in ") + rows.length + "/" + MAX : "X/" + MAX) + "\nballquiz.app";
  }
  const RULES = () => T("<p>One darts player a day, the same for everyone. You have six guesses. Type a name and pick him (or her) from the list: every player in the game is in it.</p>" +
    "<p>After each guess five tiles compare your player with the day’s:</p><ul><li><b>Nation</b>: green the same country, gold the same part of the world (the British Isles, mainland Europe, Asia and Oceania, the Americas).</li>" +
    "<li><b>Born</b>: the year. Gold within three years.</li><li><b>Titles</b>: world titles, PDC, BDO and WDF together (women: the women’s world title). Gold when both are world champions.</li>" +
    "<li><b>Rank</b>: the best world ranking, in any of the three. Gold within three places. A dash: not known for your player.</li><li><b>Worlds</b>: the year of the first World Championship on TV, the one fans mean: the BDO Worlds (1978 to 2020, at Lakeside in Frimley Green from 1986) or the PDC Worlds (from 1994, at the Circus Tavern and then in London). The WDF World Championship doesn’t count. A PDC Worlds is named after the year it ends: one that starts in December 2023 is 2024. Gold within three years.</li></ul>" +
    "<p>The arrow points to the day’s number: ▲ higher, ▼ lower. For the ranking a higher number is a lower place.</p><p>Stuck? After three misses you get the nickname, after five the first letter of the surname.</p>" +
    "<p>One go a day: your guesses are kept, so you can stop and carry on later. Share the grid without giving the player away. Titles and rankings as of 5 Dec 2026.</p>",
    "<p>Eén darter per dag, voor iedereen dezelfde. Je hebt zes pogingen. Typ een naam en kies de speler uit de lijst: iedereen die in het spel zit, staat erin.</p>" +
    "<p>Na elke poging vergelijken vijf vakjes jouw speler met die van vandaag:</p><ul><li><b>Land</b>: groen hetzelfde land, goud hetzelfde deel van de wereld (de Britse eilanden, het vasteland van Europa, Azië en Oceanië, Amerika).</li>" +
    "<li><b>Geboren</b>: het jaar. Goud binnen drie jaar.</li><li><b>Titels</b>: wereldtitels, PDC, BDO en WDF bij elkaar (vrouwen: de wereldtitel bij de vrouwen). Goud als ze allebei wereldkampioen zijn.</li>" +
    "<li><b>Rang</b>: de beste plek op een wereldranglijst, van een van de drie. Goud binnen drie plaatsen. Een streepje: voor jouw speler niet bekend.</li><li><b>WK</b>: het jaar van het eerste WK op tv, het WK dat fans bedoelen: dat van de BDO (1978 tot 2020, vanaf 1986 in Lakeside in Frimley Green) of dat van de PDC (vanaf 1994, in de Circus Tavern en daarna in Londen). Het WK van de WDF telt niet mee. Een PDC-WK heet naar het jaar waarin het eindigt: een WK dat in december 2023 begint, is dat van 2024. Goud binnen drie jaar.</li></ul>" +
    "<p>Het pijltje wijst naar het getal van vandaag: ▲ hoger, ▼ lager. Bij de ranglijst is een hoger getal een lagere plek.</p><p>Vast? Na drie missers krijg je de bijnaam, na vijf de eerste letter van de achternaam.</p>" +
    "<p>Eén keer per dag: je pogingen blijven staan, dus je kunt stoppen en later verder. Deel het raster zonder de speler te verraden. Titels en ranglijsten zoals op 5 dec 2026.</p>");
  function clues(s, misses){
    const out = [];
    if(misses >= 3) out.push(s.nick ? T("Nickname: “" + s.nick + "”", "Bijnaam: “" + s.nick + "”") : T("No nickname to give: plays " + (s.hand === "L" ? "left" : "right") + "-handed", "Geen bijnaam: gooit " + (s.hand === "L" ? "links" : "rechts")));
    if(misses >= 5){ const w = s.name.trim().split(/\s+/); out.push(T("Surname starts with ", "Achternaam begint met ") + fold(w[w.length - 1]).charAt(0).toUpperCase()); }
    return out;
  }

  /* ---------- the tiles ---------- */
  const arrow = d => d === "up" ? "▲" : d === "down" ? "▼" : "";
  function rowHTML(g, s){
    const c = compare(g, s), cls = st => "gt " + (st === "ok" ? "ok" : st === "near" ? "near" : st === "na" ? "na" : "");
    const tile = (st, b, sm, lab) => '<span class="' + cls(st) + '" aria-label="' + lab + '"><b>' + b + "</b><small>" + (sm || "&nbsp;") + "</small></span>";
    return '<div class="gr"><span class="gn">' + D.esc(g.name) + "</span>" +
      tile(c.nat, g.nat, "", T("Nation ", "Land ") + D.esc(natName(g.nat))) +
      tile(c.born.state, g.born, arrow(c.born.dir), T("Born ", "Geboren ") + g.born) +
      tile(c.tit.state, titles(g), arrow(c.tit.dir) || orgTag(g), T("World titles ", "Wereldtitels ") + titles(g)) +
      tile(c.rank.state, g.rk == null ? "–" : g.rk, g.rk == null ? "" : arrow(c.rank.dir) || g.ro, T("Best ranking ", "Beste ranking ") + (g.rk == null ? "?" : g.rk)) +
      tile(c.deb.state, g.deb == null ? "–" : g.deb, arrow(c.deb.dir) || g.do, T("First Worlds ", "Eerste WK ") + (g.deb || "?")) + "</div>";
  }
  const headHTML = () => '<div class="gr gh"><span class="gn">' + T("Player", "Speler") + "</span><span>" + T("Nation", "Land") + "</span><span>" + T("Born", "Geboren") + "</span><span>" + T("Titles", "Titels") + "</span><span>" + T("Rank", "Rang") + "</span><span>" + T("Worlds", "WK") + "</span></div>";
  const scarf = (rows, cls) => '<div class="gscarf' + (cls ? " " + cls : "") + '" aria-hidden="true">' + Array.from({ length: MAX }, (_, i) => '<div class="st">' + (rows[i] || [0, 0, 0, 0, 0]).map(b => '<i class="' + (b || "") + '"></i>').join("") + "</div>").join("") + "</div>";
  const rowsOf = d => d.g.map(id => bands(compare(BY.get(id), BY.get(d.s))));

  /* ---------- Home: the card in the Today block ---------- */
  function card(){
    const k = D.daily.today(), p = D.store.me, d = BY ? day(p, k) : (S = read(), days(p)[k]), st = streak(p, k);
    if(BY) logDay(p, k);
    const t = d && d.done ? (d.won ? T("Found in " + d.g.length + "/" + MAX, "Gevonden in " + d.g.length + "/" + MAX) : T("Not today. Tomorrow a new one", "Vandaag niet. Morgen een nieuwe")) :
      d && d.g.length ? T("Guess " + (d.g.length + 1) + " of " + MAX + ": carry on", "Poging " + (d.g.length + 1) + " van " + MAX + ": speel verder") : T("One pro, six guesses. The same for everyone", "Eén prof, zes pogingen. Voor iedereen dezelfde");
    const rows = d && BY && d.g.every(id => BY.has(id)) && BY.has(d.s) ? rowsOf(d) : [];
    return '<a class="gd-card' + (d && d.done ? " done" : "") + '" href="#guess"><span class="gd-t"><span class="lbl">' + T("Guess the darter", "Raad de darter") + "</span><b>" + (d && d.done ? (d.won ? "✓" : "✕") + " " + (BY && BY.has(d.s) ? D.esc(BY.get(d.s).name) : T("Back tomorrow", "Morgen weer")) : T("Who is it?", "Wie is het?")) + "</b><small>" + t + (st ? " · " + (st === 1 ? T("1 day in a row", "1 dag op rij") : T(st + " days in a row", st + " dagen op rij")) : "") + "</small></span>" + scarf(rows, "mini") + "</a>";
  }

  /* ---------- the screen ---------- */
  function screen(el){
    let alive = true;
    const me = D.store.me, fx = D.fx;
    const top = () => '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + T("Guess the darter", "Raad de darter") + "</b><span></span></div>" + D.band("guess-head");
    el.innerHTML = top() + '<div class="g-body gd">' + D.skel("match", T("Loading the players…", "De spelers laden…")) + "</div>";
    let msg = "", typed = "";
    function draw(focus){
      const k = D.daily.today(), d = open(me, k), s = BY.get(d.s);
      if(d.done) return result(k, d, s);
      const misses = d.g.length;
      el.innerHTML = top() + '<div class="g-body gd"><p class="lbl">' + stamp(k) + T(" · the same for everyone · guess ", " · voor iedereen dezelfde · poging ") + (misses + 1) + T(" of ", " van ") + MAX + "</p>" +
        '<h1 class="gd-q">' + T("Who is today’s darter?", "Wie is de darter van vandaag?") + "</h1>" +
        '<p class="lead">' + T("Green is a match, gold is close. The arrow points to the day’s number.", "Groen klopt, goud zit dichtbij. Het pijltje wijst naar het getal van vandaag.") + "</p>" +
        '<div class="gtab">' + headHTML() + (d.g.length ? d.g.map(id => rowHTML(BY.get(id), s)).join("") : '<div class="gr none">' + T("Your guesses land here, a row each.", "Je pogingen komen hier, een rij per poging.") + "</div>") + "</div>" +
        clues(s, misses).map(c => '<p class="gclue"><b>' + T("Clue", "Hint") + "</b><span>" + D.esc(c) + "</span></p>").join("") +
        (msg ? '<p class="gmsg" role="status">' + D.esc(msg) + "</p>" : "") +
        '<div class="gfield"><input id="gq" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="' + T("Type a player", "Typ een speler") + '" aria-label="' + T("Player’s name", "Naam van de speler") + '" value="' + D.esc(typed) + '"></div>' +
        '<div class="gsug" id="gsug" role="listbox"></div>' +
        (misses ? "" : '<p class="lbl gfam-l">' + T("New to darts? Start with a famous one", "Nieuw in darts? Begin met een bekende") + '</p><div class="gfam">' + DATA.players.slice(0, 6).map(p => '<button type="button" data-id="' + p.id + '">' + D.esc(p.name) + "</button>").join("") + "</div>") +
        D.rules(RULES()) + "</div>";
      const inp = el.querySelector("#gq"), sug = el.querySelector("#gsug");
      const list = () => {
        typed = inp.value;
        sug.innerHTML = search(inp.value, 6).map(p => {
          const again = d.g.includes(p.id);
          return '<button type="button" role="option" data-id="' + p.id + '"' + (again ? " disabled" : "") + '><b>' + D.esc(p.name) + "</b><small>" + (again ? T("Already guessed", "Al geprobeerd") : p.nat + " · " + T("born ", "geboren ") + p.born) + "</small></button>";
        }).join("");
      };
      inp.oninput = list;
      inp.onkeydown = e => { if(e.key === "Enter"){ const b = sug.querySelector("button:not([disabled])"); if(b) b.click(); } };
      el.querySelectorAll(".gfam button").forEach(b => b.onclick = () => pick(b.dataset.id));
      sug.onclick = e => { const b = e.target.closest("button[data-id]"); if(b && !b.disabled) pick(b.dataset.id); };
      if(typed) list();
      if(focus) inp.focus();
      fx.stagger(el.querySelector(".g-body"), null, 0);
      function pick(id){
        const r = guess(me, k, id), now = open(me, k);
        if(!r.ok){ msg = r.why === "again" ? T("Already guessed: try another.", "Die had je al: probeer een ander.") : ""; return draw(true); }
        if(now.g.length === 1) D.ball.event("game_start", { game: "guess" });
        msg = ""; typed = "";
        if(r.won){ D.sfx.good(); fx.buzz([20, 40, 20]); } else { D.sfx.tick(); fx.buzz(10); }
        if(r.done){ D.ball.event("game_finish", { game: "guess", won: r.won, guesses: now.g.length }); return setTimeout(() => alive && result(k, open(me, k), s, true), r.won ? 500 : 900); }
        draw(false);
        const last = el.querySelectorAll(".gtab .gr:not(.gh)"); if(last.length) last[last.length - 1].classList.add("fresh");
      }
    }
    function result(k, d, s, fresh){
      const st = streak(me, k), played = Object.values(days(me)).filter(x => x && x.done).length, rows = rowsOf(d), text = shareText(k, rows, d.won);
      el.innerHTML = top() + '<div class="g-body gd gd-end"><p class="lbl">' + D.esc(D.store.players[me] || "") + " · " + stamp(k) + "</p>" +
        '<p class="verdict">' + (d.won ? (d.g.length === 1 ? T("First time. Unreal.", "In één keer. Onwerkelijk.") : T("Found in " + d.g.length + ".", "Gevonden in " + d.g.length + ".")) : T("Not this time. It was…", "Deze keer niet. Het was…")) + "</p>" +
        '<div class="greveal"><b class="gname">' + D.esc(s.name) + "</b>" + (s.nick ? '<span class="gnick">“' + D.esc(s.nick) + "”</span>" : "") +
        '<dl><div><dt>' + T("Nation", "Land") + "</dt><dd>" + D.esc(natName(s.nat)) + "</dd></div><div><dt>" + T("Born", "Geboren") + "</dt><dd>" + s.born + "</dd></div>" +
        "<div><dt>" + T("World titles", "Wereldtitels") + "</dt><dd>" + titleLine(s) + "</dd></div><div><dt>" + T("Best ranking", "Beste ranking") + "</dt><dd>" + (s.rk ? s.rk + " · " + s.ro : "–") + "</dd></div>" +
        "<div><dt>" + T("First Worlds", "Eerste WK") + "</dt><dd>" + (s.deb ? s.deb + " · " + s.do : "–") + "</dd></div></dl></div>" +
        '<div class="gtab">' + headHTML() + d.g.map(id => rowHTML(BY.get(id), s)).join("") + "</div>" +
        '<div class="stats"><div><b>' + (d.won ? d.g.length + "/" + MAX : "X/" + MAX) + "</b><span>" + T("guesses", "pogingen") + "</span></div><div><b>" + st + "</b><span>" + (st === 1 ? T("day in a row", "dag op rij") : T("days in a row", "dagen op rij")) + "</span></div><div><b>" + played + "</b><span>" + (played === 1 ? T("day played", "dag gespeeld") : T("days played", "dagen gespeeld")) + "</span></div></div>" + '<div class="prog-slot"></div>' +
        '<p class="dy-line gline" id="line">' + D.esc(text).replace(/\n/g, "<br>") + '</p><button class="go" id="share">' + T("Share", "Delen") + "</button>" +
        '<div class="row dy-row"><a class="go ghost" href="#spelen">Menu</a></div>' +
        '<p class="note">' + T("A new darter tomorrow. Facts as of " + stamp(DATA.asof) + ", from Wikidata and Wikipedia.", "Morgen een nieuwe darter. Gegevens zoals op " + stamp(DATA.asof) + ", uit Wikidata en Wikipedia.") + "</p></div>";
      const btn = el.querySelector("#share");
      /* the picture (card.js), drawn as the screen opens so the tap can share at once */
      const pic = D.card.ready(() => D.card.guess({ day: stamp(k), rows, won: d.won, n: d.g.length, max: MAX, streak: st }));
      btn.onclick = () => { D.ball.event("share", { game: "guess" }); D.card.share(pic, text, btn, T("Guess the darter", "Raad de darter"), "dart-guess.png"); };
      fx.stagger(el.querySelector(".g-body"), ".verdict, .greveal, .gtab, .stats, .dy-line, #share, .dy-row, .note", 1);
      const prog = logDay(me, k), slot = el.querySelector(".prog-slot");
      if(prog) D.progress.render(slot, prog, 800, { party: false }); else slot.remove();
      if(fresh && d.won) setTimeout(() => alive && fx.party(), 300);
    }
    load().then(() => alive && draw(false)).catch(() => { if(alive) el.querySelector(".g-body").innerHTML = D.empty(T("The players won’t load. Try again in a moment.", "De spelers laden niet. Probeer het zo nog eens.")); });
    return () => { alive = false; };
  }

  /* Home asks before the table is in: load it once, then Home draws the card again with its tiles */
  D.guess = { load, use, card, screen, compare, bands, secretOn, walkTo, dayNo, guess, open, day, streak, xpOf, logDay, search, shareText, clues, MAX, WALK0, KEY,
    get data(){ return DATA; }, _reload: () => { S = read(); } };
})(window.DART);
