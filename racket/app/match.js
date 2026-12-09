/* Match point: a quiz-driven tennis match against a computer opponent or a friend (pass the
   phone). app/score.js keeps the real score: 15-30-40, deuce and advantage, games, a tiebreak.

   Against the computer it is played in 3D with Hang Time (app/3d/, loaded when a match starts): the
   ball hangs while you answer, and the answer is where you run. Big points are Live Balls.
   A phone that can't run 3D gets the flat court: each point is a rally, the answers set the quality of the serve,
   the return and the rally (app/rally.js decides the point) and app/court.js plays it out. Big points get pressure
   questions: less time and a heartbeat.
   Friends (round 5): a friend on the 3D court too (#match-friends), the phone passed before each question, or two
   against two on the flat court (Doubles, #doubles: R.match(el, null, { doubles: true })). A friends' match is saved
   after every point (racket.friends) and offered again in the setup.
   This file owns the score, the banners and the report on both courts. */
(function(R){
  const T = R.T, RA = R.rally, SC = R.score;
  const QT = { serve: 12, return: 8, rally: 9 }; // seconds per question; 3 less on a big point
  const FORMATS = [
    /* the lengths as played (the round 1-2 audit, 5 Dec 2026): on the flat court a short set took 11.7 minutes and a
       friends' tiebreak 4.1; in 3D a short set takes 8 to 12 minutes at reading speed, a tiebreak about 4 */
    /* df: two friends in 3D, two questions a point and the phone passed for each (round 5, the bot's pace at reading speed) */
    { id: "tb", n: ["Tiebreak", "Tiebreak"], d: ["First to 7. About 4 minutes.", "Eerste tot 7. Ongeveer 4 minuten."], d3: ["First to 7, Live Balls from 5 points on. About 4 minutes.", "Eerste tot 7, live balls vanaf 5 punten. Ongeveer 4 minuten."], df: ["First to 7, two clear. About 7 minutes.", "Eerste tot 7, twee verschil. Ongeveer 7 minuten."] },
    { id: "short", n: ["Short set", "Korte set"], d: ["First to 4 games. About 12 minutes.", "Eerste tot 4 games. Ongeveer 12 minuten."], d3: ["First to 4 games. About 10 minutes.", "Eerste tot 4 games. Ongeveer 10 minuten."], df: ["First to 4 games. About 20 minutes.", "Eerste tot 4 games. Ongeveer 20 minuten."] },
    { id: "set", n: ["Full set", "Hele set"], d: ["First to 6 games. About 20 minutes.", "Eerste tot 6 games. Ongeveer 20 minuten."], d3: ["First to 6 games. About 15 minutes.", "Eerste tot 6 games. Ongeveer 15 minuten."], df: ["First to 6 games. About 30 minutes.", "Eerste tot 6 games. Ongeveer 30 minuten."] },
    /* Tiebreak of the day (app/tiebreak.js) only, never offered in the setup */
    { id: "tb5", daily: true, n: ["Tiebreak of the day", "Tiebreak van de dag"], d: ["First to 5, two clear; at 6-6 the next point wins.", "Eerste tot 5, twee verschil; bij 6-6 beslist het volgende punt."] },
    /* The Draw's final (app/draw.js) only */
    { id: "set3", daily: true, n: ["Short set", "Korte set"], d: ["First to 3 games, no-ad; a tiebreak to 5 at 3-3.", "Eerste tot 3 games, zonder voordeel; bij 3-3 een tiebreak tot 5."] }
  ];
  const SURF_SAY = { hard: ["Balanced. Now and then a rally question.", "In balans. Af en toe een rallyvraag."], clay: ["Long rallies: often a second question per point.", "Lange rally’s: vaak een tweede vraag per punt."], grass: ["Short points. The serve rules.", "Korte punten. De opslag regeert."] };
  const SURF_3D = { hard: ["Balanced: normal time on the clock.", "In balans: de normale tijd op de klok."], clay: ["More time on the clock, and Live Balls last longer.", "Meer tijd op de klok, en Live balls duren langer."], grass: ["Less time on the clock, and Live Balls start heavier.", "Minder tijd op de klok, en Live balls beginnen zwaarder."] };
  const COL = { captain: "#e0782e", moonball: "#8a63ff", wall: "#c53a2f", lefty: "#17a2b8", cannon: "#e04848", fox: "#f39222", engine: "#55606e", storm: "#9b3fb5", ice: "#4fb3e8", closer: "#1d2533" };
  const PCOL = ["#ff6b4a", "#2fc56f", "#9a6bff"];
  const PREF = "racket.match", LIVE = "racket.friends", LIVE_DAYS = 14;
  let prefs;
  /* a new player starts against the Club player (Gerrit Bos), whom a casual quizzer can beat; the Tour pro was the old
     default, beaten 6-10% of the time. Friends start on a tiebreak (ffmt), the computer on a short set (fmt) */
  /* fview: the court for friends, 3D unless the phone is a low-end one (filled in when a match opens: R.lite is only
     known once app.js has run); teams and dfmt: Doubles' */
  const PREF0 = () => ({ mode: "cpu", opp: "captain", friend: null, surf: "hard", fmt: "short", ffmt: "tb", view: "3d", fview: null, teams: null, dfmt: "tb" });
  try { prefs = Object.assign(PREF0(), JSON.parse(localStorage.getItem(PREF) || "{}")); } catch(e){ prefs = PREF0(); }
  ["ffmt", "dfmt"].forEach(k => { if(!["tb", "short", "set"].includes(prefs[k])) prefs[k] = "tb"; });
  /* the format key for the opponent picked, and the court's */
  const FK = p => p.mode === "doubles" ? "dfmt" : p.mode === "friend" ? "ffmt" : "fmt";
  const VK = p => p.mode === "friend" ? "fview" : "view";
  /* a friends' match left part-way: { mode, a, b, teams, surf, fmt, s, st, turns, key, t }, one a phone, two weeks */
  const live = () => { try { const v = JSON.parse(localStorage.getItem(LIVE) || "null"); return v && v.s && Date.now() - v.t < LIVE_DAYS * 864e5 ? v : null; } catch(e){ return null; } };
  const unlive = () => { try { localStorage.removeItem(LIVE); } catch(e){} };
  R.friendsLive = live;
  const savePref = () => { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch(e){} };
  const esc = s => R.esc(s);

  /* 3D is about 1 MB, so nobody pays for it until they walk on court */
  const CAN3D = (() => { try { const c = document.createElement("canvas"), g = c.getContext("webgl2") || c.getContext("webgl"), e = g && g.getExtension("WEBGL_lose_context"); if(e) e.loseContext(); return !!g; } catch(e){ return false; } })();
  let load3d = null;
  R.load3d = () => load3d || (load3d = (async () => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "app/3d/hang3d.css"; document.head.appendChild(css);
    for(const f of ["three.min", "motion", "stage", "players", "flight", "court3d", "athlete", "hang", "match3d"])
      await new Promise((res, no) => { const s = document.createElement("script"); s.src = "app/3d/" + f + ".js"; s.onload = res; s.onerror = no; document.head.appendChild(s); });
    return R.m3d;
  })().catch(e => { load3d = null; throw e; }));
  const HOW3 = [[["Answer", "Antwoord"], ["The ball hangs while you answer, and your answer is where you run. Right gets you there, close is a lunge, wrong is the wrong way.", "De bal hangt terwijl je antwoordt, en je antwoord is waar je heen rent. Goed en je bent er, bijna is een uitval, fout is de verkeerde kant."]],
    [["Timing", "Timing"], ["Tap when the ring meets the circle. A clean tap gives you the better of the point.", "Tik als de ring de cirkel raakt. Een zuivere tik geeft je de beste kans op het punt."]],
    [["Your serve", "Je opslag"], ["No question on a serve: pick a target, then time the toss. Body is safe: the widest timing. Corner is solid: tighter timing, a better start to the point. Line is risky: the tightest timing, a chance of an ace, but the ball comes back harder (a hard question). Miss the timing and it goes in as a safe serve.", "Geen vraag bij je opslag: kies een doel en time de toss. Lichaam is veilig: de ruimste timing. Hoek is stevig: krappere timing, een betere start van het punt. Lijn is riskant: de krapste timing, kans op een ace, maar de bal komt harder terug (een moeilijke vraag). Mis je de timing, dan gaat hij erin als veilige opslag."]],
    [["Big points", "Grote punten"], ["Break, set and match point are Live Balls: every shot is a question, and a right answer sends a heavier ball.", "Break-, set- en matchpoint zijn Live balls: elke slag is een vraag, en een goed antwoord geeft een zwaardere bal."]]];
  const HOW2 = [[["Serve", "Opslag"], ["Pick Easy, Medium or Hard questions per service game. Harder and right serves bigger, with more aces; harder and wrong brings more double faults.", "Kies per servicegame makkelijke, gemiddelde of moeilijke vragen. Moeilijker en goed slaat harder op, met meer aces; moeilijker en fout geeft meer dubbele fouten."]],
    [["Return", "Return"], ["A quick question. Fast and right is a winner down the line.", "Een snelle vraag. Snel en goed is een winner langs de lijn."]],
    [["Big points", "Grote punten"], ["Break, set and match point: less time, more nerves.", "Break-, set- en matchpoint: minder tijd, meer zenuwen."]],
    [["Two players", "Twee spelers"], ["Before each question the phone goes to whoever has to answer it: the question only shows once they tap.", "Voor elke vraag gaat de telefoon naar wie hem moet beantwoorden: de vraag komt pas als die tikt."]]];
  /* two friends in 3D (round 5) */
  const HOWF = [[["One phone", "Eén telefoon"], ["Before every question the phone goes to whoever answers it: the question only shows once they tap I’m ready. You play from the near side, your friend from the far one.", "Voor elke vraag gaat de telefoon naar wie hem beantwoordt: de vraag komt pas als die op Ik ben er klaar voor tikt. Jij speelt van de kant dichtbij, je vriend van de overkant."]],
    [["A point", "Een punt"], ["The server picks a target and times the toss. The ball hangs on its way to the returner, who answers and times the return. Then the server answers the third ball. Two right answers and clean taps make a strong point.", "De serveerder kiest een doel en timet de toss. De bal hangt op weg naar de returner, die antwoordt en de return timet. Dan beantwoordt de serveerder de derde bal. Twee goede antwoorden en zuivere tikken maken een sterk punt."]],
    [["Your answer is where you run", "Je antwoord is waar je heen rent"], ["Right gets you there, close is a lunge, wrong is the wrong way: a wrong answer can lose the point on the spot.", "Goed en je bent er, bijna is een uitval, fout is de verkeerde kant: een fout antwoord kan het punt meteen kosten."]],
    [["Big points", "Grote punten"], ["Break, set and match point: less time on the clock, and a heartbeat.", "Break-, set- en matchpoint: minder tijd op de klok, en een hartslag."]]];
  /* Doubles (round 5) */
  const HOWD = [[["Two against two", "Twee tegen twee"], ["Four players, one phone, two teams. The flat court: every answer is a shot.", "Vier spelers, één telefoon, twee teams. De platte baan: elk antwoord is een slag."]],
    [["Whose turn", "Wie is er aan de beurt"], ["Each team serves a game in turn, and within a team the two take turns to serve a game. The return goes to whoever stands on that side: one takes the right, the other the left. A rally question goes to each of you in turn. The phone screen names who answers.", "De teams slaan om de beurt een game op, en binnen een team wisselen de twee per game. De return is voor wie aan die kant staat: de een rechts, de ander links. Een rallyvraag gaat om en om naar elk van jullie. Het scherm zegt wie er antwoordt."]],
    [["Serve", "Opslag"], ["The server picks easy, medium or hard questions for the service game. Harder and right serves bigger; harder and wrong brings double faults.", "De serveerder kiest makkelijke, gemiddelde of moeilijke vragen voor de servicegame. Moeilijker en goed slaat harder op; moeilijker en fout geeft dubbele fouten."]],
    [["Saved", "Bewaard"], ["After every point: stop and carry on later from the setup, from the start of the point you were in.", "Na elk punt: stop en speel later verder vanuit de opzet, vanaf het begin van het punt dat bezig was."]]];
  R.HOW3 = HOW3; R.HOWF = HOWF; R.HOWD = HOWD;
  /* Doubles' turns, no DOM (_tests/round5-test.js). turnKey: a service turn, a game or two points of a tiebreak (the
     first point alone). member: which of a team (0 or 1) answers: the serve by the team's service turns so far, the
     return by the side the point starts on (one takes the right, the other the left), a rally question in turn (n) */
  const turnKey = s => s.tb ? "tb" + s.sets.length + ":" + Math.floor((s.pts[0] + s.pts[1] + 1) / 2) : s.sets.length + ":" + (s.games[0] + s.games[1]);
  const member = (kind, turns, side, n) => kind === "serve" ? Math.max(0, turns - 1) % 2 : kind === "return" ? (side === "deuce" ? 0 : 1) : n % 2;
  R.doublesR = { turnKey, member };
  const CREDIT = () => T("3D strokes adapted from ", "3D-slagen bewerkt uit ") + '<a href="https://github.com/jdpulgarin/Tennis-MoCap" target="_blank" rel="noopener">Tennis-MoCap</a>' +
    T(" (J.D. Pulgarin-Giraldo and others), ", " (J.D. Pulgarin-Giraldo e.a.), ") + '<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>' +
    T(". We cut the strokes and moved them onto our own player. The changed clips carry the same licence.", ". We knipten de slagen en zetten ze op onze eigen speler. De bewerkte clips hebben dezelfde licentie.");

  /* D: Tiebreak of the day (app/tiebreak.js), a round of The Draw (app/draw.js), or nothing for a match picked in the
     setup. D brings its own opponent (D.soft: on club form, app/rally.js soften), surface and server, and may bring a format (D.fmt, "tb5" by default) and its
     name (D.fmtName), a title for the walk-on (D.title), seeded dice per point (D.rng(n)), questions (D.q(tier, deck)),
     the words on Stop (D.stopSay) and a match to carry on (D.resume: { s, st, say }: the score and the stats as the
     last point left them). It says what happens at the walk-on (D.lock), after each point (D.point(res, s, st)), at the
     end (D.end, which draws the result) and on leaving part-way (D.leave). Its matches don't go into the match log. */
  R.match = function(el, D, F){
    let alive = true, court = null, flat = false, over = false;
    /* the daily plays on a copy of the picks: the computer, its opponent and surface, 3D unless the phone is a low-end one.
       Doubles (F.doubles) plays on the picks as Doubles; the home's "with friends" card (#match-friends) opens on A friend */
    const pref = D ? Object.assign({}, prefs, { mode: "cpu", opp: D.opp, surf: D.surf, view: R.lite ? "flat" : "3d" }) : prefs;
    const dbl = !D && !!(F && F.doubles);
    if(dbl) pref.mode = "doubles";
    else if(!D && pref.mode === "doubles") pref.mode = "cpu";
    if(!D && !dbl && /^#match-friends/.test(location.hash)) pref.mode = "friend";
    if(!D && !pref.fview) pref.fview = R.lite ? "flat" : "3d";
    /* the format's name as shown: the Draw names its own ("Tiebreak to 5") */
    const fmtName = () => D && D.fmtName ? D.fmtName : R.L(FORMATS.find(f => f.id === fmt).n);
    let resume = D && D.resume && D.resume.s ? D.resume : null;
    const timers = new Set();
    const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); if(alive) f(); }, ms); timers.add(t); return t; };
    const wait = ms => new Promise(res => later(res, ms));
    const me = R.store.me;

    /* the 3D court: the computer or a friend (round 5); Doubles stays on the flat court */
    const want3d = () => CAN3D && pref.mode !== "doubles" && pref[VK(pref)] !== "flat" && !flat;

    /* ---------- setup ---------- */
    /* the score in words, yours first: "3–2" in a tiebreak, "2–1, 30–15" in a set */
    const sayScore = x => { const L = SC.labels(x); return x.f.tbOnly ? x.pts[0] + "–" + x.pts[1] : x.games[0] + "–" + x.games[1] + (x.tb ? " (" + x.pts[0] + "–" + x.pts[1] + ")" : x.pts[0] + x.pts[1] ? ", " + (L[0] || "40") + "–" + (L[1] || "40") : ""); };
    const nm = i => R.store.players[i] || "?";
    const teamName = t => t.map(i => String(nm(i)).split(" ")[0]).join(" & ");
    /* Doubles' teams: two of two, four different players on this phone */
    const teamsOk = t => Array.isArray(t) && t.length === 2 && t.every(x => Array.isArray(x) && x.length === 2) && new Set(t.flat()).size === 4 && t.flat().every(i => i >= 0 && i < R.store.players.length);
    function setup(){
      R.paint(pref.surf);
      const others = R.store.players.map((p, i) => i).filter(i => i !== me);
      if(!others.length && pref.mode === "friend" && !/^#match-friends/.test(location.hash)) pref.mode = "cpu";
      if(!others.includes(pref.friend)) pref.friend = others[0];
      if(dbl && !teamsOk(pref.teams)){ const all = R.store.players.map((p, i) => i), o = all.filter(i => i !== me); pref.teams = [[me, o[0]], [o[1], o[2]]].map(t => t.filter(i => i != null)); }
      /* a friends' match left part-way, of this kind (Doubles here, a friend in Match point), its players still on the phone */
      const sv = live(), svOk = sv && (dbl ? sv.mode === "doubles" && teamsOk(sv.teams) : sv.mode === "friend" && sv.a < R.store.players.length && sv.b < R.store.players.length && sv.a !== sv.b);
      const beaten = new Set(R.store.log.filter(m => m.a === me && typeof m.b === "string" && m.w === 0).map(m => m.b.slice(4)));
      const oppCard = o => '<button class="opp' + (o.id === pref.opp ? " on" : "") + '" data-o="' + o.id + '" style="--oc:' + COL[o.id] + '"><span class="o-top">' + R.flag(o.flag) + '<span class="o-lv">' + "●".repeat(o.lvl + 1) + "<i>" + "●".repeat(4 - o.lvl) + "</i></span></span>" +
        "<b>" + esc(o.name) + "</b><em>“" + esc(R.L(o.nick)) + "”</em><small>" + esc(R.L(o.style)) + "</small>" + (beaten.has(o.id) ? '<span class="o-won hs-pill">' + T("Beaten", "Verslagen") + "</span>" : "") + "</button>";
      el.innerHTML = R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu">' + R.chev + "</a><b></b><span></span></div>" +
        '<div class="g-body"><div class="m-head hs-photo">' + R.photo("match-head", "a-net") + (dbl ? '<h1 class="g-h">' + T("Doubles", "Dubbelspel") + '</h1><p>' + T("Two against two on one phone. Every answer is a shot, and the screen says whose turn it is.", "Twee tegen twee op één telefoon. Elk antwoord is een slag, en het scherm zegt wie er aan de beurt is.") + "</p></div>" :
          '<h1 class="g-h">' + T("Match point", "Matchpoint") + '</h1><p>' + T("A real match against the computer or a friend. Every answer is a shot.", "Een echte partij tegen de computer of een vriend. Elk antwoord is een slag.") + "</p></div>") +
        (svOk ? '<div class="q-paused hs-card m-live"><p><b>' + T("Your match is waiting", "Je partij wacht") + "</b>" + esc(dbl ? teamName(sv.teams[0]) + T(" v ", " tegen ") + teamName(sv.teams[1]) : nm(sv.a) + T(" v ", " tegen ") + nm(sv.b)) + " · " + esc(sayScore(sv.s)) +
          '</p><button class="go hs-btn" id="carry">' + T("Carry on", "Verder spelen") + "</button></div>" : "") +
        (dbl ? '<h2 class="sub-h">' + T("Teams", "Teams") + '</h2><div id="teams"></div><div id="add4"></div>' :
          '<h2 class="sub-h">' + T("Opponent", "Tegenstander") + '</h2><div class="seg" id="mode"><button data-v="cpu"' + (pref.mode === "cpu" ? ' class="on"' : "") + ">" + T("Computer", "Computer") + '</button><button data-v="friend"' + (pref.mode === "friend" ? ' class="on"' : "") + ">" + T("A friend", "Een vriend") + "</button></div>" +
          '<div id="pick"></div>') +
        '<h2 class="sub-h">' + T("Surface", "Ondergrond") + '</h2><div class="chips" id="surf">' + ["hard", "clay", "grass"].map(c => '<button data-v="' + c + '"' + (c === pref.surf ? ' class="on"' : "") + '><i class="sw ' + c + '"></i>' + R.L(RA.SURF[c].name) + "</button>").join("") + '</div><p class="hint" id="surfsay"></p>' +
        '<h2 class="sub-h">' + T("Format", "Lengte") + '</h2><div class="seg" id="fmt">' + FORMATS.filter(f => !f.daily).map(f => '<button data-v="' + f.id + '"' + (f.id === pref[FK(pref)] ? ' class="on"' : "") + ">" + R.L(f.n) + "</button>").join("") + '</div><p class="hint" id="fmtsay"></p>' +
        '<div id="viewrow"><h2 class="sub-h">' + T("Court", "Baan") + '</h2><div class="seg" id="view"><button data-v="3d">3D</button><button data-v="flat">' + T("Flat, for older phones", "Plat, voor oudere telefoons") + "</button></div></div>" +
        '<div class="hs-rows m-how"><button class="hs-row" id="how"><span>' + T("How to play", "Zo speel je") + "<small>" + (dbl ? T("Teams, whose turn, the serve", "Teams, wie er aan de beurt is, de opslag") : T("Serve, return and the big points", "Opslag, return en de grote punten")) + "</small></span></button></div>" +
        '<p class="hint m-credit">' + CREDIT() + '</p><div class="hs-sticky"><p class="count" id="cnt"></p><button class="go hs-btn" id="go">' + T("Walk on court", "De baan op") + "</button></div></div>";
      const pick = () => {
        const box = el.querySelector("#pick");
        if(pref.mode === "cpu"){
          box.innerHTML = RA.LEVELS.map((lv, i) => '<p class="lvh">' + esc(R.L(lv)) + '</p><div class="opps">' + RA.OPP.filter(o => o.lvl === i).map(oppCard).join("") + "</div>").join("");
          box.querySelectorAll(".opp").forEach(b => b.onclick = () => { pref.opp = b.dataset.o; savePref(); box.querySelectorAll(".opp").forEach(x => x.classList.toggle("on", x === b)); R.sfx.pock(0.7); });
        } else if(!others.length){
          /* nobody else on this phone yet: their name is all it takes */
          box.innerHTML = '<div id="fr"></div><p class="hint">' + T("Two players, one phone: each of you answers your own serve and return.", "Twee spelers, één telefoon: ieder beantwoordt zijn eigen opslag en return.") + "</p>";
          R.addForm(box.querySelector("#fr"), T("Your friend’s name", "Naam van je vriend"), i => { pref.friend = i; savePref(); setup(); });
        } else {
          box.innerHTML = '<div class="players fr">' + others.map(i => '<button data-i="' + i + '"' + (i === pref.friend ? ' class="on"' : "") + ">" + R.av(i) + "<b>" + esc(R.store.players[i]) + "</b><span>" + (i === pref.friend ? T("plays", "speelt") : T("pick", "kies")) + "</span></button>").join("") + "</div>" +
            '<p class="hint">' + T("Pass the phone: each of you answers your own serve and return. Sit side by side.", "Telefoon doorgeven: ieder beantwoordt zijn eigen opslag en return. Ga naast elkaar zitten.") + "</p>";
          box.querySelectorAll(".players button").forEach(b => b.onclick = () => { pref.friend = +b.dataset.i; savePref(); pick(); });
        }
      };
      /* Doubles: each player on the phone is in team 1, team 2 or sitting out; a tap moves them on */
      const teams = () => {
        const box = el.querySelector("#teams"), all = R.store.players.map((p, i) => i), of = i => pref.teams[0].includes(i) ? 0 : pref.teams[1].includes(i) ? 1 : -1;
        box.innerHTML = '<div class="d-teams">' + [0, 1].map(k => '<div class="d-team t' + k + '"><small>' + T("Team ", "Team ") + (k + 1) + "</small><b>" + (pref.teams[k].length ? esc(teamName(pref.teams[k])) : "–") + "</b></div>").join('<i class="d-vs hs-pill">vs</i>') + "</div>" +
          '<div class="players fr d-pick">' + all.map(i => '<button data-i="' + i + '" class="' + (of(i) >= 0 ? "on t" + of(i) : "") + '">' + R.av(i) + "<b>" + esc(nm(i)) + "</b><span>" + (of(i) >= 0 ? T("Team ", "Team ") + (of(i) + 1) : T("sits out", "speelt niet")) + "</span></button>").join("") + "</div>" +
          '<p class="hint" id="teamsay">' + (all.length < 4 ? T("Doubles needs four players on this phone. Add them here.", "Voor dubbelspel zijn vier spelers op deze telefoon nodig. Voeg ze hier toe.") : teamsOk(pref.teams) ? T("Tap a player to move them to the other team or out.", "Tik op een speler om hem naar het andere team of eruit te zetten.") : T("Two players in each team.", "Twee spelers in elk team.")) + "</p>";
        box.querySelectorAll(".d-pick button").forEach(b => b.onclick = () => {
          const i = +b.dataset.i, k = of(i), t = pref.teams.map(x => x.filter(j => j !== i));
          /* in team 1 → team 2 (if there's room) → out → team 1 (if there's room) */
          const to = k === 0 ? (t[1].length < 2 ? 1 : -1) : k === 1 ? -1 : t[0].length < 2 ? 0 : t[1].length < 2 ? 1 : -1;
          if(to >= 0) t[to].push(i);
          pref.teams = t; savePref(); R.sfx.tick(); teams(); gate();
        });
        const add = el.querySelector("#add4");
        if(R.store.players.length < R.store.MAX) R.addForm(add, T("Add a player", "Voeg een speler toe"), i => { const t = pref.teams; if(t[0].length < 2) t[0].push(i); else if(t[1].length < 2) t[1].push(i); savePref(); teams(); gate(); });
        else add.innerHTML = "";
      };
      const says = () => {
        const three = want3d(), F = FORMATS.find(f => f.id === pref[FK(pref)]);
        el.querySelector("#surfsay").textContent = R.L(three ? SURF_3D[pref.surf] : SURF_SAY[pref.surf]);
        el.querySelector("#fmtsay").textContent = R.L(three ? (pref.mode === "friend" ? F.df : F.d3) : F.d);
        el.querySelector("#viewrow").hidden = dbl || !CAN3D;
        el.querySelectorAll("#view button").forEach(x => x.classList.toggle("on", (x.dataset.v === "flat") === (pref[VK(pref)] === "flat")));
      };
      [["#mode", "mode"], ["#surf", "surf"], ["#fmt", "fmt"], ["#view", "view"]].forEach(([id, k]) => el.querySelectorAll(id + " button").forEach(b => b.onclick = () => {
        pref[k === "fmt" ? FK(pref) : k === "view" ? VK(pref) : k] = b.dataset.v; savePref(); el.querySelectorAll(id + " button").forEach(x => x.classList.toggle("on", x === b));
        /* each opponent keeps its own format and court: a friend's tiebreak, the computer's short set */
        if(k === "mode"){ pick(); gate(); el.querySelectorAll("#fmt button").forEach(x => x.classList.toggle("on", x.dataset.v === pref[FK(pref)])); }
        if(k === "surf"){ R.paint(pref.surf); R.sfx.bounce(pref.surf); } says();
      }));
      if(dbl) teams(); else pick();
      says();
      /* the explainer, for this court and this opponent, in a sheet from the row at the foot */
      el.querySelector("#how").onclick = () => R.sheet("<h2>" + (dbl ? T("Doubles", "Dubbelspel") : T("How to play", "Zo speel je")) + '</h2><div class="how">' +
        (dbl ? HOWD.concat(HOW2.slice(0, 3)) : want3d() ? (pref.mode === "friend" ? HOWF : HOW3) : HOW2).map(h => "<div><b>" + esc(R.L(h[0])) + "</b><span>" + esc(R.L(h[1])) + "</span></div>").join("") + "</div>", "howsheet");
      const go = el.querySelector("#go");
      /* no match against nobody: "A friend" waits for a second player, Doubles for two teams of two */
      const gate = () => { go.disabled = (dbl ? !teamsOk(pref.teams) : pref.mode === "friend" && !others.length) || !R.qs.count("all", "mix"); };
      go.disabled = true;
      el.querySelector("#cnt").textContent = T("Loading the questions…", "Vragen laden…");
      R.qs.load().then(() => { if(!alive) return; gate(); el.querySelector("#cnt").textContent = ""; })
        .catch(() => { if(alive) el.querySelector("#cnt").textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); });
      go.onclick = () => { R.sfx.unlock(); resume = null; walkOn(); };
      if(svOk) el.querySelector("#carry").onclick = () => {
        R.sfx.unlock();
        if(dbl) pref.teams = sv.teams; else { pref.mode = "friend"; pref.friend = sv.b; }
        pref.surf = sv.surf;
        resume = { s: sv.s, st: sv.st, say: sayScore(sv.s), a: sv.a, fmt: sv.fmt, turns: sv.turns, key: sv.key };
        walkOn();
      };
      R.fx.stagger(el.querySelector(".g-body"), ".m-head, .m-live, .sub-h, .seg, .chips, #pick, #teams, .hint, .m-how", 0);
    }

    /* ---------- the players ---------- */
    /* holder: the player (their index on the phone) who has the phone in a friends' match, the last to answer or pick.
       Doubles: turns, how many service turns each team has had (its two take turns), tKey the turn now, rallyN each team's
       rally questions (its two take turns), side the court the point starts on (the return is for the one on that side) */
    let P, s, st, fmt, surf, asked = [], holder = null, turns = [0, 0], tKey = null, rallyN = [0, 0], curSide = "deuce";
    function makePlayers(){
      const A = resume && resume.a != null ? resume.a : me;
      const a = { human: true, idx: A, name: R.store.players[A], col: PCOL[A % 3], hand: "R", tier: null, tierKey: null, run: 0 };
      let b;
      turns = resume && resume.turns ? resume.turns.slice() : [0, 0]; tKey = resume ? resume.key || null : null; rallyN = [0, 0];
      if(pref.mode === "doubles"){
        /* a team: both players, the first one's initial on the badge, the team's colour (team 1 red-orange, team 2 green) */
        P = pref.teams.map((t, k) => ({ human: true, team: t.slice(), idx: t[0], name: teamName(t), col: PCOL[k], mate: PCOL[k], hand: "R", tier: null, tierKey: null, run: 0 }));
        asked = [];
        st = P.map(() => ({ pts: 0, srv: 0, srvWon: 0, first: 0, firstIn: 0, aces: 0, dfs: 0, win: 0, ue: 0, bpF: 0, bpS: 0, bpC: 0, bpW: 0, q: 0, qr: 0, fast: 0, long: 0 }));
        return;
      }
      if(pref.mode === "cpu"){ const o = D && D.soft ? RA.soften(RA.opp(pref.opp), D.soft) : RA.opp(pref.opp); b = { human: false, o, name: o.name, nick: R.L(o.nick), flag: o.flag, col: COL[o.id] || o.col || "#a3adcf", hand: o.hand, run: 0 }; }
      else b = { human: true, idx: pref.friend, name: R.store.players[pref.friend], col: PCOL[pref.friend % 3], hand: "R", tier: null, tierKey: null, run: 0 };
      P = [a, b]; asked = [];
      st = P.map(() => ({ pts: 0, srv: 0, srvWon: 0, first: 0, firstIn: 0, aces: 0, dfs: 0, win: 0, ue: 0, bpF: 0, bpS: 0, bpC: 0, bpW: 0, q: 0, qr: 0, fast: 0, long: 0 }));
    }
    const badge = i => P[i].team ? '<i class="av p' + i + ' av2">' + P[i].team.map(k => esc(String(nm(k)).trim().charAt(0).toUpperCase())).join("") + "</i>" : P[i].human ? R.av(P[i].idx) : '<i class="av cpu">' + R.flag(P[i].flag) + "</i>";
    /* who answers for side p now: the side's own player, or in Doubles the one whose turn it is */
    function who(p, kind){
      const X = P[p];
      if(!X.team) return X.idx;
      return X.team[member(kind, turns[p], curSide, kind === "rally" ? rallyN[p]++ : 0)];
    }
    const wins = i => P[i].team ? T(" win", " winnen") : T(" wins", " wint");
    /* a match's two glows, MLS's match header: your colour from the left, the opponent's from the right */
    const glows = () => '<div class="hs-glow tall m-glow" aria-hidden="true" style="--ca:' + P[0].col + ";--cb:" + colB() + '"></div>';
    /* two colours too close to tell apart (a red-orange player against an orange opponent): the opponent's goes grey,
       in the glow and the report's bars only */
    const hue = c => { const n = parseInt(c.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255, mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
      return !d ? -1 : (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; };
    const colB = () => { const a = hue(P[0].col), b = hue(P[1].col), d = Math.abs(a - b); return a >= 0 && b >= 0 && Math.min(d, 360 - d) < 40 ? "#a3adcf" : P[1].col; };
    const first = n => esc(String(n).split(" ")[0]);
    /* a side's short name: a first name, or a team's two */
    const short = i => P[i].team ? esc(P[i].name) : first(P[i].name);

    /* ---------- walk-on and coin toss ---------- */
    function walkOn(){
      makePlayers();
      surf = pref.surf; fmt = D ? D.fmt || "tb5" : resume && resume.fmt ? resume.fmt : pref[FK(pref)]; flat = false; holder = null;
      /* a match carried on: its stats as they were */
      if(resume && resume.st) st = JSON.parse(JSON.stringify(resume.st));
      /* the daily's lock: from the walk-on this day is spent (a loss if you leave), until the last point writes over it */
      if(D) D.lock();
      if(want3d()){ R.load3d().catch(() => {}); if(R.PHOTOS["match-loading"]) new Image().src = "app/photos/" + R.PHOTOS["match-loading"]; }
      const toss = D ? D.server : Math.random() < 0.5 ? 0 : 1;
      el.innerHTML = '<div class="walk">' + glows() + '<p class="lbl">' + (D && D.title ? esc(D.title) + " · " : "") + esc(R.L(RA.SURF[surf].name)) + " · " + esc(fmtName()) + "</p>" +
        '<div class="w-p w0">' + badge(0) + "<b>" + esc(P[0].name) + "</b>" + (P[0].human ? "" : "<em>" + esc(P[0].nick) + "</em>") + "</div>" +
        '<p class="w-vs hs-pill">vs</p>' +
        '<div class="w-p w1">' + badge(1) + "<b>" + esc(P[1].name) + "</b>" + (P[1].human ? "" : "<em>“" + esc(P[1].nick) + "”</em><small>" + esc(R.L(RA.LEVELS[P[1].o.lvl])) + "</small>") + "</div>" +
        '<div class="w-toss"><span class="coin" id="coin"><i>' + first(P[0].name).charAt(0) + "</i><i>" + first(P[1].name).charAt(0) + '</i></span><p id="tossay">' + T("The coin toss…", "De toss…") + "</p></div>" +
        '<button class="go hs-btn" id="play" hidden>' + T("Play", "Spelen") + "</button></div>";
      R.sfx.applause(0.7);
      /* carried on: no toss, the score where it was */
      if(resume){
        el.querySelector(".w-toss").innerHTML = '<p id="tossay">' + T("Carry on at ", "Verder bij ") + "<b>" + esc(resume.say || "") + "</b></p>";
        el.querySelector("#play").hidden = false;
        el.querySelector("#play").onclick = () => start(null);
        return;
      }
      const coin = el.querySelector("#coin");
      coin.style.setProperty("--end", toss ? "1980deg" : "1800deg");
      later(() => {
        coin.classList.add("flip");
        later(() => {
          el.querySelector("#tossay").innerHTML = "<b>" + esc(P[toss].name) + "</b>" + (P[toss].team ? T(" win the toss and serve first.", " winnen de toss en slaan eerst op.") : T(" wins the toss and serves first.", " wint de toss en slaat eerst op."));
          R.sfx.tick(); el.querySelector("#play").hidden = false;
        }, 1500);
      }, 500);
      el.querySelector("#play").onclick = () => start(toss);
    }

    /* ---------- the match screen ---------- */
    const $ = sel => el.querySelector(sel);
    function screen(three){
      const top = (three ? "" : glows()) + '<div class="g-top m-top"><button class="back" id="stop">Stop</button><b>' + esc(R.L(RA.SURF[surf].name)) + " · " + esc(fmtName()) + "</b><span></span></div>" +
        '<div class="sbug" id="sbug"></div>', low = '<div class="m-status" id="mst"></div><div class="sheet" id="sheet" hidden></div><div class="m-ban" id="ban"></div>';
      el.innerHTML = three ? '<div class="m3d"><div class="c3d" id="court"><div class="m3d-wait" id="m3w">' + R.photo("match-loading", "a-tall") + '<span class="hs-mark">' + R.mark() + "</span><p>" + T("Setting up the court…", "De baan wordt klaargezet…") + '</p><i class="m3w-bar" aria-hidden="true"></i></div></div>' + top + low + "</div>" : top + '<div class="c-host" id="court"></div>' + low;
      /* Stop asks first (a match can't be resumed): a second tap within three seconds leaves.
         Bound here because the screen is built again when a match falls back to the flat court */
      const stopB = $("#stop");
      let sure = 0;
      stopB.onclick = () => {
        if(sure) return R.go("#play");
        /* a friends' match is saved after every point: it waits in the setup */
        stopB.textContent = D ? (D.stopSay ? R.L(D.stopSay) : T("Leave? It counts as lost", "Weg? Telt als verloren")) : pref.mode !== "cpu" ? T("Leave? Carry on later", "Weg? Later verder") : T("Sure? Tap again", "Zeker? Tik nog eens"); stopB.classList.add("sure"); R.fx.buzz(10);
        sure = later(() => { sure = 0; stopB.textContent = "Stop"; stopB.classList.remove("sure"); }, 3000);
      };
    }
    async function start(server){
      s = resume ? SC.clone(resume.s) : SC.create(fmt, server);
      if(resume) server = s.server;
      resume = null;
      R.paint(surf);
      court = null;
      if(want3d()){
        screen(true);
        try {
          const m = await R.load3d(); if(!alive) return;
          court = await m.mount($("#court"), { surf, players: P, question: D && D.q ? D.q : null, onAsk: (q, g, secs, side) => {
            R.fb.note(q, g, secs * 1000); asked.push({ q, g });
            const S = st[side || 0]; S.q++; if(g === 0){ S.qr++; if(!S.fast || secs < S.fast) S.fast = secs; }
          } });
          if(!alive){ if(court) court.stop(); return; }
          const w = $("#m3w"); if(w) w.remove();
        } catch(e){ court = null; }
      }
      if(!court){ flat = true; screen(false); court = R.court.mount($("#court"), { surf, players: P, partners: pref.mode === "doubles" ? P.map(x => x.mate) : null }); }
      drawScore();
      R.ball.event("game_start", { game: gameOf(), mode: modeOf(), level: P[1].human ? null : P[1].o.lvl, opp: P[1].human ? null : P[1].o.id, surf, fmt });
      R.sfx.call("Quiet, please. " + P[server].name + " to serve. Play.");
      later(loop, 1400);
    }
    /* the phone took the graphics away and didn't give them back: same score, on the flat court */
    function toFlat(){
      court.stop(); flat = true; screen(false);
      court = R.court.mount($("#court"), { surf, players: P, partners: pref.mode === "doubles" ? P.map(x => x.mate) : null });
      drawScore();
    }
    function drawScore(ev){
      const lab = SC.labels(s), sets = s.sets;
      $("#sbug").innerHTML = [0, 1].map(i => '<div class="sb-row' + (s.done == null && s.server === i ? " srv" : "") + (s.done === i ? " won" : "") + '"><i class="sb-ball"></i>' + badge(i) + '<b class="sb-nm">' + esc(P[i].name) + "</b>" +
        sets.map(x => '<span class="sb-set' + (x.g[i] > x.g[1 - i] ? " w" : "") + '">' + (s.f.tbOnly ? x.tb[i] : x.g[i]) + (x.tb && !s.f.tbOnly ? "<sup>" + x.tb[i] + "</sup>" : "") + "</span>").join("") +
        (s.done == null && !s.f.tbOnly ? '<span class="sb-g">' + s.games[i] + "</span>" : "") +
        (s.done == null ? '<span class="sb-p' + (lab[i] === "AD" ? " ad" : "") + '">' + lab[i] + "</span>" : "") + "</div>").join("") +
        (s.tb && !s.f.tbOnly && s.done == null ? '<span class="sb-tb">Tiebreak</span>' : "");
      if(ev && ev.game != null) R.fx.bump($("#sbug .sb-row:nth-child(" + (ev.game + 1) + ") .sb-g"));
      else if(ev) R.fx.bump($("#sbug .sb-row:nth-child(" + (ev.w + 1) + ") .sb-p"));
    }
    function status(text, cls){ const m = $("#mst"); if(!m) return; m.className = "m-status " + (cls || ""); m.innerHTML = text; }
    function banner(big, small, cls, ms){
      const b = $("#ban"); if(!b) return;
      b.className = "m-ban"; void b.offsetWidth; b.className = "m-ban show " + (cls || "");
      b.innerHTML = "<b>" + big + "</b>" + (small ? "<span>" + small + "</span>" : "");
      later(() => { if(b.isConnected) b.className = "m-ban"; }, ms || 1500);
    }
    const STAKE = { break: ["Break point", "Breakpoint"], set: ["Set point", "Setpoint"], match: ["Match point", "Matchpoint"] };

    /* ---------- the questions ---------- */
    function pickTier(p){
      return new Promise(res => {
        const sh = $("#sheet");
        sh.hidden = false; sh.className = "sheet tiers-sheet";
        const i = who(p, "serve"), name = P[p].team ? nm(i) : P[p].name;
        sh.innerHTML = (pref.mode !== "cpu" ? '<p class="pass">' + T("Phone to ", "Telefoon naar ") + "<b>" + esc(name) + "</b></p>" : "") +
          '<p class="lbl">' + esc(name) + T(", your service game. Pick your question:", ", jouw servicegame. Kies je vraag:") + '</p><div class="tiers">' +
          /* words, not percentages: chances on a button read like a betting slip */
          ["easy", "medium", "hard"].map(t => { const X = RA.SERVE[t]; return '<button class="tier t-' + t + (P[p].tier === t ? " last" : "") + '" data-t="' + t + '"><b>' + R.L(X.name) + "</b><small>" + R.L(X.say) + "</small></button>"; }).join("") + "</div>" +
          '<p class="hint">' + T("Harder and right serves bigger, with more aces. Harder and wrong brings more double faults.", "Moeilijker en goed slaat harder op, met meer aces. Moeilijker en fout geeft meer dubbele fouten.") + "</p>";
        sh.querySelectorAll(".tier").forEach(b => b.onclick = () => { P[p].tier = b.dataset.t; holder = i; R.sfx.tick(); sh.hidden = true; res(); });
      });
    }
    let stake = null;
    /* friends: the phone goes to whoever answers next, and the question waits until they tap, so the other can't read
       it over their shoulder first */
    /* person: who of side p answers (Doubles), else side p's own player. On the 3D court the court asks for the pass itself
       (o.pass), before the serve and before each question */
    function pass(p, person){
      if(pref.mode === "cpu" || !P[p].human) return Promise.resolve();
      if(person == null) person = P[p].idx;
      if(holder === person) return Promise.resolve();
      return new Promise(res => {
        const sh = $("#sheet"); if(!sh) return;
        sh.hidden = false; sh.className = "sheet pass-sheet p" + p;
        sh.innerHTML = '<p class="pass">' + T("Phone to ", "Telefoon naar ") + "<b>" + esc(nm(person)) + "</b></p>" +
          (P[p].team ? '<p class="pass-team hs-meta">' + T("Team ", "Team ") + (p + 1) + " · " + esc(P[p].name) + "</p>" : "") +
          '<p class="hint">' + T("The question shows when you tap. No peeking from the other side.", "De vraag komt als je tikt. Niet meekijken van de andere kant.") + "</p>" +
          '<button class="go hs-btn" id="ready">' + R.av(person) + T("I’m ready", "Ik ben er klaar voor") + "</button>";
        R.sfx.tick(); R.fx.buzz(10);
        sh.querySelector("#ready").onclick = () => { holder = person; sh.hidden = true; R.sfx.tick(); res(); };
      });
    }
    async function ask(p, kind, info){
      const person = who(p, kind);
      await pass(p, person);
      if(!alive) return new Promise(() => {});
      holder = person;
      return new Promise(res => {
        const tier = kind === "serve" ? P[p].tier : "mix";
        const q = (D && D.q && D.q(tier === "mix" ? null : tier)) || R.qs.pick("all", tier, 1)[0] || R.qs.pick("all", "mix", 1)[0];
        const time = QT[kind] - (stake ? 3 : 0);
        const sh = $("#sheet");
        const head = kind === "serve" ? T("Serve", "Opslag") + " · " + R.L(RA.SERVE[tier].name) : kind === "return" ? T("Return · be quick", "Return · snel") : info.attack ? T("Rally · finish it", "Rally · maak het af") : T("Rally · defend", "Rally · verdedig");
        sh.hidden = false; sh.className = "sheet k-" + kind + (stake ? " pressure" : "") + " p" + p;
        sh.innerHTML = '<div class="clock"><i id="qbar"></i></div>' +
          '<p class="lbl"><span class="who">' + (P[p].team ? R.av(person) + esc(nm(person)) : badge(p) + esc(P[p].name)) + "</span>" + head + (stake ? '<span class="pq">' + R.L(STAKE[stake.kind]) + "</span>" : "") + "</p>" +
          '<p class="q">' + esc(q.q) + '</p><div class="answers hs-answers">' + q.opts.map((o, k) => '<button class="hs-ans" data-k="' + k + '"><i class="k">' + "ABCD"[k] + "</i><span>" + esc(o) + "</span></button>").join("") + '</div><p class="verdict-h" id="vh"></p>';
        R.fx.stagger(sh.querySelector(".answers"), null, 0);
        const bar = sh.querySelector("#qbar"), t0 = performance.now();
        requestAnimationFrame(() => requestAnimationFrame(() => { if(!bar.dataset.done){ bar.style.transition = "transform " + time + "s linear"; bar.style.transform = "scaleX(0)"; } }));
        let done = false;
        const tm = later(() => answer(-1), time * 1000);
        if(stake) R.sfx.heart();
        const answer = k => {
          if(done) return; done = true; clearTimeout(tm); timers.delete(tm);
          const now = getComputedStyle(bar).transform; bar.dataset.done = "1"; bar.style.transition = "none"; bar.style.transform = now;
          const secs = (performance.now() - t0) / 1000, pick = k >= 0 ? q.opts[k] : null, g = R.qs.grade(q, pick), fast = g === 0 && secs < RA.FAST;
          R.fb.note(q, g, secs * 1000); asked.push({ q, g });
          const S = st[p]; S.q++; if(g === 0){ S.qr++; if(!S.fast || secs < S.fast) S.fast = secs; }
          sh.querySelectorAll(".answers button").forEach((b, j) => { b.disabled = true; if(q.opts[j] === q.a) b.classList.add("right"); else if(j === k) b.classList.add("wrong", "g" + g); });
          $("#vh").innerHTML = "<b class=\"g" + g + "\">" + say(kind, g, fast, k < 0, info) + "</b>" + (g ? "<span>" + T("It was: ", "Het was: ") + esc(q.a) + "</span>" : "");
          if(g === 0){ R.sfx.good(); R.fx.buzz(10); } else { R.sfx.bad(); R.fx.buzz([30, 40, 30]); }
          later(() => { sh.hidden = true; res({ g, fast }); }, g === 0 ? 850 : 1700);
        };
        sh.querySelectorAll(".answers button").forEach(b => b.onclick = () => answer(+b.dataset.k));
      });
    }
    function say(kind, g, fast, late, info){
      if(late) return kind === "return" ? T("Too late: return error?", "Te laat: returnfout?") : kind === "serve" ? T("Too late: fault.", "Te laat: fout.") : T("Too late: into the net.", "Te laat: in het net.");
      if(kind === "serve") return [T("Right! A big first serve.", "Goed! Een harde eerste opslag."), T("Close: a soft first serve.", "Bijna: een zachte eerste opslag."), T("Off: fault. Safe second serve.", "Ernaast: fout. Veilige tweede opslag."), T("Wrong: fault… second serve.", "Fout: fout… tweede opslag.")][g];
      if(kind === "return") return [fast ? T("Fast and right: down the line!", "Snel en goed: langs de lijn!") : T("Right: a deep return.", "Goed: een diepe return."), T("Close: you block it back.", "Bijna: je blokt hem terug."), T("Off: a weak return.", "Ernaast: een zwakke return."), T("Wrong: return error?", "Fout: returnfout?")][g];
      return [info.attack ? T("Right: you go for it!", "Goed: je gaat ervoor!") : T("Right: you scramble it back!", "Goed: je haalt hem nog terug!"), T("Close: you keep it in.", "Bijna: je houdt hem in het veld."), T("Off: a short ball…", "Ernaast: een korte bal…"), T("Wrong: into the net.", "Fout: in het net.")][g];
    }

    /* ---------- the point loop ---------- */
    async function loop(){
      while(alive && s.done == null){
        const server = s.server, side = (s.pts[0] + s.pts[1]) % 2 === 0 ? "deuce" : "ad";
        /* a new service turn (a game, or two points of a tiebreak): in Doubles the team's other player serves it */
        const key = turnKey(s);
        if(key !== tKey){ tKey = key; turns[server]++; }
        curSide = side;
        stake = SC.stake(s);
        const bp = SC.breakPoint(s);
        court.ready(server, side);
        if(stake){
          status('<span class="pq">' + R.L(STAKE[stake.kind]) + "</span> " + esc(P[stake.p].name), "big");
          R.sfx.call(stake.kind === "match" ? "Match point." : stake.kind === "set" ? "Set point." : "Break point.");
          R.sfx.heart();
        } else status(esc(P[server].name) + T(" to serve", " slaat op") + (s.tb ? " · tiebreak" : ""));
        const tierKey = s.tb ? "tb" + s.sets.length : s.sets.length + ":" + (s.games[0] + s.games[1]);
        if(!court.point && P[server].human && P[server].tierKey !== tierKey){ await pickTier(server); P[server].tierKey = tierKey; }
        await wait(stake ? 700 : 350);
        if(!alive) return;
        let res;
        /* the daily's point n rolls the same dice on every phone */
        const rnd = D && D.rng ? D.rng(s.n) : Math.random;
        if(court.point){
          /* in a tiebreak to 7 the Live Balls start at 5, not just on the last point; in the daily's (to 5) on the big points */
          const live = !!stake || (s.tb && !s.f.cap && Math.max(s.pts[0], s.pts[1]) >= 5) || R.m3d.hooks.allLive, lab = SC.labels(s);
          status("");
          const friends = pref.mode === "friend";
          res = await court.point({ server, side, live: live && !friends, rnd, friends, big: !!stake, pass: p => pass(p), score: (s.tb ? "" : s.games[0] + "–" + s.games[1] + " · ") + lab.filter(Boolean).join("–") });
          if(!alive || !res) return;
          if(res.lost){ toFlat(); continue; }
        } else {
          res = await RA.playPoint({ surf, server, stake: stake && stake.kind, players: P }, ask, rnd);
          if(!alive) return;
          status(stake ? '<span class="pq">' + R.L(STAKE[stake.kind]) + "</span>" : "");
          await court.play(Object.assign({}, res, { side, slow: !!(stake && stake.kind === "match") }));
          if(!alive) return;
        }
        tally(res, bp);
        const ev = SC.point(s, res.w);
        if(D) D.point(res, s, st);
        else if(pref.mode !== "cpu") saveLive();
        P[res.w].run++; P[1 - res.w].run = 0;
        drawScore(ev);
        await react(res, ev);
      }
    }
    /* a friends' match, after every point (racket.friends): the setup offers it again until it ends */
    function saveLive(){
      /* not the last point: the end drops the save as it tells BALL (round 7: a finished score is never carried on) */
      if(s.done != null) return;
      try { localStorage.setItem(LIVE, JSON.stringify({ mode: pref.mode, a: P[0].idx, b: P[1].idx, teams: P[0].team ? P.map(x => x.team) : null, surf, fmt, s: SC.clone(s), st, turns, key: tKey, t: Date.now() })); } catch(e){}
    }
    function tally(r, bp){
      const sv = r.server, rt = 1 - sv;
      st[r.w].pts++; st[sv].srv++; if(r.w === sv) st[sv].srvWon++;
      st[sv].first++; if(r.first) st[sv].firstIn++;
      if(r.end === "ace") st[sv].aces++;
      if(r.end === "df") st[sv].dfs++;
      if(r.end === "winner" || r.end === "retW") st[r.w].win++;
      if(r.end === "ue" || r.end === "retE") st[r.by].ue++;
      if(bp){ st[sv].bpF++; st[rt].bpC++; if(r.w === sv) st[sv].bpS++; else st[rt].bpW++; }
      st[0].long = st[1].long = Math.max(st[0].long, r.shots || 0);
    }
    const WHAT = { ace: ["Ace", "Ace"], df: ["Double fault", "Dubbele fout"], winner: ["Winner", "Winner"], retW: ["Return winner", "Returnwinner"], retE: ["Return error", "Returnfout"], ue: ["Unforced error", "Onnodige fout"], forced: ["Forced error", "Afgedwongen fout"], unret: ["Service winner", "Servicewinner"] };
    async function react(r, ev){
      const name = i => P[i].name, c = SC.call(s, ev, name);
      const human = P[r.w].human, mine = pref.mode !== "cpu" || r.w === 0;
      const how = R.L(WHAT[r.end] || ["", ""]) + (r.shots > 4 ? " · " + r.shots + T(" shots", " slagen") : "");
      status("<b>" + esc(R.store.lang === "nl" ? c.nl : c.en) + "</b><small>" + esc(how) + "</small>", ev.game != null ? "game" : "");
      const big = r.end === "ace" || r.end === "winner" || r.end === "retW";
      if(mine && big){ R.sfx.applause(r.shots > 8 ? 1.3 : 0.9); court.cheer(r.shots > 8 ? 2 : 1); }
      else if(!mine && (r.end === "ue" || r.end === "df" || r.end === "retE")) R.sfx.aww();
      else if(r.shots > 8) R.sfx.applause(1.1);
      else R.sfx.applause(0.45);
      if(ev.match != null) return end(ev.match);
      if(ev.game != null){
        later(() => R.sfx.call(c.en), 300);
        if(ev.set != null) banner(T("Set", "Set"), esc(name(ev.set)), "set", 1800);
        else if(ev.brk){ banner("Break!", esc(name(ev.game)), human || pref.mode !== "cpu" ? "good" : "bad", 1500); court.cheer(2); }
        else banner("Game", esc(name(ev.game)), "", 1100);
        if(ev.tbStart) later(() => banner("Tiebreak", T("First to ", "Eerste tot ") + s.f.tbTo, "set", 1500), 1300);
        await wait(ev.tbStart ? 2900 : 1700);
      } else {
        later(() => R.sfx.call(c.say || c.en), 250);
        await wait(1100);
      }
    }

    /* ---------- the end ---------- */
    /* how it was played, for BALL: the computer or a friend on the 3D or the flat court, or Doubles. A friend in 3D is
       BALL's match3d with mode "friends"; Doubles its own id */
    const modeOf = () => pref.mode === "doubles" ? "doubles" : pref.mode === "friend" ? "friend" : court && court.point ? "3d" : "flat";
    const gameOf = () => pref.mode === "doubles" ? "doubles" : court && court.point ? "match3d" : "match";
    /* after a win against the computer: the next step up, the first opponent there you haven't beaten (or the other) */
    function nextUp(){
      if(P[1].human) return null;
      const lv = P[1].o.lvl; if(lv >= RA.LEVELS.length - 1) return null;
      const beaten = new Set(R.store.log.filter(m => m.a === me && typeof m.b === "string" && m.w === 0).map(m => m.b.slice(4)));
      const up = RA.OPP.filter(o => o.lvl === lv + 1);
      return up.find(o => !beaten.has(o.id)) || up[0] || null;
    }
    /* BALL hears of every finished match: the owner's side of it (app/ball.js keeps friends' matches on the phone). On
       BALL's list the 3D court is "match3d", the flat court (a friend, an older phone) "match" */
    function logIt(w, line){
      const mode = modeOf(), lvl = P[1].human ? null : P[1].o.lvl, game = gameOf(), t = R.store.log.length ? R.store.log[R.store.log.length - 1].t : Date.now();
      const one = (side, person) => {
        const S = st[side], won = w === side;
        R.ball.log(game, { score: S.pts, max: st[0].pts + st[1].pts, won, mode: pref.mode === "cpu" ? "cpu" : "friends", level: lvl == null ? null : R.ball.LEVEL[lvl],
          xp: game === "doubles" ? R.ball.XP.doubles(S.qr, won) : R.ball.XP.match(S.qr, won, lvl, pref.mode !== "cpu"), id: (game === "doubles" ? "d" + Date.now() : "m" + t),
          detail: { vs: P[1 - side].name, line, surf, fmt, aces: S.aces, winners: S.win, right: S.qr, asked: S.q }, vs: game === "doubles" || undefined }, person);
      };
      /* the computer: the phone's first player's (BALL's) as before. Friends: each player's own XP on the phone, and BALL
         hears only the phone's first player (app/ball.js) */
      if(pref.mode === "cpu") one(0, 0);
      else P.forEach((X, side) => (X.team || [X.idx]).forEach(person => one(side, person)));
      R.ball.event("game_finish", { game, mode, won: w === 0, level: lvl, opp: P[1].human ? null : P[1].o.id, surf, fmt, line });
    }
    function end(w){
      const line = SC.line(s, w), won = w === 0;
      over = true;
      if(D) return endDaily(w, line);
      /* one log entry per match; a friend is side b of it. Doubles stays out of the head to head (two of four) */
      if(pref.mode !== "doubles") R.store.addMatch({ a: P[0].idx, b: P[1].human ? P[1].idx : "cpu:" + P[1].o.id, w, line, surf, fmt, aces: st[0].aces, qr: st[0].qr, q: st[0].q });
      if(pref.mode !== "cpu") unlive();
      logIt(w, line);
      $("#sheet").hidden = true;
      /* one call at the end: the status line held the same words, and on the 3D court it sat under the banner */
      status("");
      banner(T("Game, set and match", "Game, set en match"), esc(P[w].name), "set", 2600);
      R.sfx.applause(1.4); court.cheer(2);
      later(() => R.sfx.call("Game, set and match, " + P[w].name + ". " + line.replace(/–/g, " ").replace(/\(|\)/g, "")), 400);
      if(won || pref.mode !== "cpu") later(() => R.fx.party(), 600);
      later(() => {
        const three = !!court.point, fps = three ? court.fps() : null;
        court.stop();
        /* MLS's comparison: the two figures and the label, and under them a bar from the centre for each player in their
           own colour, as long as the figure against the larger one ("2/9" and "50%" are read as fractions) */
        const num = v => { const t = String(v), m = /^(\d+)\/(\d+)$/.exec(t); return m ? (+m[2] ? m[1] / m[2] : 0) : parseFloat(t) || 0; };
        let rn = 0;
        const bars = (a, b) => { if(a === "" || b === "" || a === "–" || b === "–") return ""; const x = num(a), y = num(b), top = Math.max(x, y);
          return '<tr class="mbar" style="--r:' + rn++ + '"><td colspan="3"><div class="mb"><span><i style="width:' + (top ? Math.round(x / top * 100) : 0) + '%"></i></span><span><i style="width:' + (top ? Math.round(y / top * 100) : 0) + '%"></i></span></div></td></tr>'; };
        const row = (lbl, a, b, hi) => '<tr><td' + (hi === 0 ? ' class="hi"' : "") + ">" + a + "</td><th>" + lbl + "</th><td" + (hi === 1 ? ' class="hi"' : "") + ">" + b + "</td></tr>" + bars(a, b);
        const cmp = (a, b, more) => a === b ? -1 : (more ? a > b : a < b) ? 0 : 1;
        const pc = (a, b) => b ? Math.round(a / b * 100) + "%" : "–";
        const fs = x => x ? x.toFixed(1) + " s" : "–";
        const S0 = st[0], S1 = st[1], nx = won ? nextUp() : null;
        el.innerHTML = glows() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu">' + R.chev + '</a><b class="hs-gtitle">' + T("Match report", "Verslag") +
          '<small class="hs-gctx">' + esc(R.L(RA.SURF[surf].name)) + " · " + esc(R.L(FORMATS.find(f => f.id === fmt).n)) + "</small></b><span></span></div>" +
          '<div class="g-body end m-end"><div class="m-win">' + [0, 1].map(i => '<div class="m-side' + (i === w ? " won" : "") + '">' + badge(i) + "<b>" + short(i) + "</b></div>").join('<p class="m-line">' + esc(line) + "</p>") + "</div>" +
          '<h1 class="verdict">' + esc(P[w].name) + wins(w) + '</h1><p class="hs-meta m-say">' + (pref.mode !== "cpu" ? T("What a match.", "Wat een partij.") : won ? (P[1].o.lvl >= 3 ? T("You beat a giant.", "Je versloeg een reus.") : T("Match won.", "Partij gewonnen.")) : T("So close. Rematch?", "Zo dichtbij. Revanche?")) + "</p>" +
          '<table class="mst" style="--ca:' + P[0].col + ";--cb:" + colB() + '"><thead><tr><th' + (P[0].team ? ' class="tm"' : "") + ">" + badge(0) + short(0) + "</th><th></th><th" + (P[1].team ? ' class="tm"' : "") + ">" + short(1) + badge(1) + "</th></tr></thead><tbody>" +
          row(T("Points won", "Punten gewonnen"), S0.pts, S1.pts, cmp(S0.pts, S1.pts, true)) +
          row(T("Aces", "Aces"), S0.aces, S1.aces, cmp(S0.aces, S1.aces, true)) +
          row(T("Double faults", "Dubbele fouten"), S0.dfs, S1.dfs, cmp(S0.dfs, S1.dfs, false)) +
          row(T("Winners", "Winners"), S0.win, S1.win, cmp(S0.win, S1.win, true)) +
          row(T("Unforced errors", "Onnodige fouten"), S0.ue, S1.ue, cmp(S0.ue, S1.ue, false)) +
          (three ? "" : row(T("1st serve in", "1e opslag in"), pc(S0.firstIn, S0.first), pc(S1.firstIn, S1.first), -1)) +
          row(T("Won on serve", "Gewonnen op opslag"), pc(S0.srvWon, S0.srv), pc(S1.srvWon, S1.srv), -1) +
          (fmt === "tb" ? "" : row(T("Break points saved", "Breakpoints weggewerkt"), S0.bpS + "/" + S0.bpF, S1.bpS + "/" + S1.bpF, -1) +
          row(T("Break points won", "Breakpoints benut"), S0.bpW + "/" + S0.bpC, S1.bpW + "/" + S1.bpC, -1)) +
          (P[1].human ? row(T("Questions right", "Vragen goed"), S0.qr + "/" + S0.q, S1.qr + "/" + S1.q, -1) + row(T("Fastest answer", "Snelste antwoord"), fs(S0.fast), fs(S1.fast), -1)
            : row(T("Questions right", "Vragen goed"), S0.qr + "/" + S0.q, "", -1) + row(T("Fastest answer", "Snelste antwoord"), fs(S0.fast), "", -1)) +
          "</tbody></table>" +
          '<p class="note">' + T("Longest rally: ", "Langste rally: ") + S0.long + T(" shots.", " slagen.") + (fps && R.FEEDBACK ? " " + T("The court ran at ", "De baan draaide op ") + fps + " fps." : "") + "</p>" +
          '<details class="m-qs"><summary class="hs-row"><span>' + T("Questions in this match", "Vragen in deze partij") + " (" + asked.length + ')</span></summary><div class="review">' +
            asked.map(x => '<div class="' + (x.g ? "no" : "ok") + '"><span>' + esc(x.q.q) + "</span><b>" + esc(x.q.a) + "</b>" + R.fb.flag(x.q) + "</div>").join("") + "</div></details>" +
          (nx ? '<div class="m-next hs-card">' + '<i class="av cpu">' + R.flag(nx.flag) + "</i><span><small>" + T("Next up, ", "Volgende stap, ") + esc(R.L(RA.LEVELS[nx.lvl])) + "</small><b>" + esc(nx.name) + "</b></span>" +
            '<button class="go hs-btn" id="next">' + T("Play", "Spelen") + "</button></div>" : "") +
          '<div class="end-go">' + (nx ? "" : '<button class="go hs-btn" id="again">' + T("Rematch", "Revanche") + "</button>") + R.share.button() +
          (nx ? '<button class="go ghost hs-btn dark" id="again">' + T("Rematch", "Revanche") + "</button>" : "") + '<a class="go ghost hs-btn dark" href="#play">Menu</a></div></div>';
        el.querySelector("#again").onclick = () => walkOn();
        if(nx) el.querySelector("#next").onclick = () => { pref.opp = nx.id; savePref(); R.sfx.pock(0.8); walkOn(); };
        /* the share picture: both players, the line, three stats, the level beaten */
        R.share.wire(el.querySelector(".share-btn"), () => R.share.match({
          players: P.map(x => ({ name: x.name, col: x.col, flag: x.human ? null : x.flag })), w, line, surf, surfName: R.L(RA.SURF[surf].name), fmtName: R.L(FORMATS.find(f => f.id === fmt).n),
          friend: pref.mode !== "cpu", level: P[1].human ? null : T("Opponent level: ", "Niveau tegenstander: ") + R.L(RA.LEVELS[P[1].o.lvl]) + (w === 0 ? T(", beaten", ", verslagen") : ""),
          stats: [[T("points won", "punten"), S0.pts, S1.pts], [T("aces", "aces"), S0.aces, S1.aces], P[1].human ? [T("questions right", "vragen goed"), S0.qr + "/" + S0.q, S1.qr + "/" + S1.q] : [T("questions right", "vragen goed"), S0.qr + "/" + S0.q, ""]]
        }));
        R.fx.stagger(el.querySelector(".g-body"), ".m-win, .verdict, .m-say, .mst, .note, .m-qs, .end-go", 0);
      }, 3200);
    }

    /* the daily's last point: the umpire and the crowd as for any match, then its own result screen (app/tiebreak.js) */
    function endDaily(w, line){
      $("#sheet").hidden = true; status("");
      banner(T("Game, set and match", "Game, set en match"), esc(P[w].name), "set", 2600);
      R.sfx.applause(1.4); court.cheer(2);
      later(() => R.sfx.call("Game, set and match, " + P[w].name + ". " + line.replace(/–/g, " ")), 400);
      if(w === 0) later(() => R.fx.party(), 600);
      const three = !!court.point;
      D.end({ w, line, pts: [st[0].pts, st[1].pts], aces: st[0].aces, right: st[0].qr, asked: st[0].q, three, opp: P[1].name, asks: asked.slice() });
      later(() => { court.stop(); D.report(el); }, 3000);
    }

    if(D) walkOn(); else setup();
    return () => {
      if(D && !over) D.leave(); alive = false; timers.forEach(clearTimeout); timers.clear(); if(court) court.stop(); if(R.m3d) R.m3d.release(); R.sfx.hush(); };
  };
})(window.RACKET);
