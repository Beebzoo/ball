/* RACKET shell: the router, the three tabs (Play, Table, Me) and shared helpers.
   First open: one screen that asks your name (hello), then Play.
   Routes: #play  #quiz  #daily  #match  #table  #me
   Every text goes through T(english, dutch); the language is set on Me (default English). */
(function(R){
  const app = document.getElementById("app"), tabs = document.getElementById("tabs");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  R.esc = esc;
  const T = R.T, fx = R.fx;
  /* a whole address, not a bare #: a bare one is read against whichever page is running the script */
  const stay = h => location.replace(location.href.split("#")[0] + h);
  R.go = h => { if(location.hash === h) route(); else if(R.EMBED) stay(h); else location.hash = h; };
  /* In BALL's frame the hash adds no history: the phone's back belongs to BALL and goes straight back to it. */
  if(R.EMBED) document.addEventListener("click", e => {
    const a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if(a){ e.preventDefault(); stay(a.getAttribute("href")); }
  }, true);
  /* out of sight it stays loaded, so a match isn't lost, and it stays quiet */
  window.addEventListener("message", e => {
    if(e.origin !== location.origin || !e.data || !e.data.ball) return;
    R.hidden = e.data.ball === "hide";
    R.sfx.sight();
  });
  const toBall = e => { if(R.EMBED){ e.preventDefault(); parent.postMessage({ to: "ball" }, location.origin); } };

  /* THE LOW-END MODE, as BALL's (body.lowend): BALL's "Lighter effects" setting when RACKET runs in its frame (the same
     storage), else a phone with four cores or fewer. Solid surfaces where there was a blur, fewer pieces of confetti,
     no sweeps */
  R.lite = (() => {
    try { const f = JSON.parse(localStorage.getItem("ball4-feel") || "{}"); if(typeof f.low === "boolean") return f.low; } catch(e){}
    try { return !!(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4); } catch(e){ return false; }
  })();
  document.body.classList.toggle("lowend", R.lite);
  /* a press shows the moment a finger lands: iOS only runs :active with a touch listener on the page */
  document.addEventListener("touchstart", () => {}, { passive: true });
  /* scrolled: a scrim under the phone's top bar, so the page goes under it instead of running into the clock */
  let scrolled = false;
  window.addEventListener("scroll", () => { const s = window.scrollY > 8; if(s !== scrolled){ scrolled = s; document.body.classList.toggle("scrolled", s); } }, { passive: true });

  /* a skeleton with the shape of what is coming (BALL's rows, not a spinner): the photo header, then tiles or rows.
     The sweep moves by transform only, and stands still under reduced motion and in the low-end mode */
  R.skel = (kind, say) => {
    const b = (cls, n) => Array.from({ length: n || 1 }, () => '<i class="sk ' + cls + '"></i>').join("");
    return '<div class="skel" aria-busy="true">' + b("sk-head") +
      (kind === "daily" ? '<div class="sk-row2">' + b("sk-tile", 2) + "</div>" + b("sk-btn") :
        '<div class="sk-row3">' + b("sk-tile", 3) + "</div>" + b("sk-h") + '<div class="sk-chips">' + b("sk-chip", 7) + "</div>" + b("sk-h") + b("sk-line")) +
      '<p class="sk-say hs-meta" role="status">' + say + "</p></div>";
  };

  /* a player's round badge: the first letter in their colour */
  R.av = i => '<i class="av p' + (i % 3) + '">' + esc((R.store.players[i] || "?").trim().charAt(0).toUpperCase() || "?") + "</i>";
  /* RACKET's mark: every place the logo appears goes through here, so the pick (round 2 of the logo canvas) goes in
     with one change. Until then: the flat tennis ball beside the word in Archivo wide, upright */
  R.mark = () => '<i class="ballico" aria-hidden="true"></i><b class="hs-word">RACKET</b>';
  /* the court glow at the top of a screen (house.css .hs-glow): the court picked on Me, or the surface being played */
  R.glow = () => '<div class="hs-glow" aria-hidden="true"></div>';
  /* THE PHOTO SLOTS. Every picture in the house style has one named slot here; until a file is put in, the slot shows
     a placeholder (the court glow with a drawn court, ball or net). To fill one: put the WebP in app/photos/ and its
     name against the slot, e.g. "home-daily": "home-daily.webp" (crops: card 720x900, wide 1200x675) */
  /* Unsplash photos, cropped and graded for RACKET (app/photos/credits.json says whose each is). A slot set to null
     shows the drawn placeholder again */
  R.PHOTOS = {
    "home-daily": "home-daily.webp",       // Home: the featured Match point of the day card (720×600)
    "home-quiz": "home-quiz.webp",         // Home: the Quiz card (card, 720×900)
    "home-match": "home-match.webp",       // Home: the Match point card (card, 720×900)
    "match-head": "match-head.webp",       // Match setup: the header (1000×560)
    "match-loading": "match-loading.webp", // the 3D court loading: full screen (tall, 1080×1920)
    "quiz-head": "quiz-head.webp",         // Quiz setup: the header (1000×560)
    "daily-head": "daily-head.webp"        // Match point of the day: the header (1000×560)
  };
  /* the drawn placeholder stays under the photo, so a slow phone sees the court glow until the photo has come; the
     home's three come first, the rest when their screen opens */
  R.photo = (slot, art) => '<span class="hs-art art ' + (art || "") + '" data-photo="' + slot + '"></span>' + (R.PHOTOS[slot] ?
    '<img class="hs-art" data-photo="' + slot + '" src="app/photos/' + R.PHOTOS[slot] + '" alt="" loading="' + (slot.startsWith("home-") ? "eager" : "lazy") + '" decoding="async">' : "");
  /* the way back to BALL: BALL's own rendered ball, as the account and menu sit in BALL's header */
  const brand = () => '<a class="mark hs-mark" href="#play" aria-label="RACKET">' + R.mark() + '</a>';
  const toBallBtn = () => '<a class="toball hs-hbtn" href="https://ballquiz.app/" aria-label="' + T("Switch to BALL", "Naar BALL") + '"><img src="app/brand/ball.webp" alt=""></a>';
  /* the top bar of a tab: the mark, then who is playing (their initial, to Me) and BALL */
  R.top = () => R.glow() + '<header class="top hs-head">' + brand() +
    '<a class="who hs-hbtn" href="#me" aria-label="' + T("On court: ", "Op de baan: ") + esc(R.store.name) + '">' + R.av(R.store.me) + "</a>" + toBallBtn() + "</header>";
  /* the chevron back (house.css .hs-back) */
  R.chev = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  /* pull a sheet down to close it (BALL's round 4): from the grabber anywhere, or from the sheet while it is scrolled to its
     top. It follows the finger down only; past 90 px, or a quick flick, it closes, else it springs back */
  function drag(sh, close){
    let y0 = null, t0 = 0, dy = 0;
    sh.addEventListener("pointerdown", e => {
      if(e.pointerType === "mouse" || (sh.scrollTop > 0 && !e.target.closest(".hs-grab"))) return;
      if(e.target.closest("button, a, input")) return;
      y0 = e.clientY; t0 = performance.now(); dy = 0; sh.style.transition = "none";
    });
    sh.addEventListener("pointermove", e => {
      if(y0 == null) return;
      dy = Math.max(0, e.clientY - y0);
      if(dy > 4){ sh.style.transform = "translateY(" + dy + "px)"; if(sh.setPointerCapture) try { sh.setPointerCapture(e.pointerId); } catch(err){} }
    });
    const end = () => {
      if(y0 == null) return; y0 = null;
      const fast = dy / Math.max(1, performance.now() - t0) > 0.6;
      sh.style.transition = "transform var(--dur-sheet) var(--ease-out)";
      if(dy > 90 || (fast && dy > 24)){ sh.style.transform = "translateY(100%)"; close(); }
      else sh.style.transform = "";
    };
    sh.addEventListener("pointerup", end); sh.addEventListener("pointercancel", end);
  }
  /* a bottom sheet that can be closed: the grabber, a tap on the scrim, or the button at its foot */
  let shut = null;
  R.sheet = (html, cls) => {
    if(shut) shut();
    const w = document.createElement("div");
    w.className = "hs-scrim";
    w.innerHTML = '<div class="hs-sheet ' + (cls || "") + '" role="dialog" aria-modal="true"><i class="hs-grab" aria-hidden="true"></i>' + html +
      '<button class="hs-btn dark" data-close>' + T("Close", "Sluiten") + "</button></div>";
    /* it goes the way it came: down, with the scrim fading (at once under reduced motion or the low-end mode) */
    const close = () => {
      if(shut === close) shut = null; document.removeEventListener("keydown", key);
      if(R.fx.calm() || R.lite){ w.remove(); return; }
      w.classList.add("out"); w.style.pointerEvents = "none"; setTimeout(() => w.remove(), 200);
    };
    const key = e => { if(e.key === "Escape") close(); };
    w.addEventListener("click", e => { if(e.target === w || e.target.closest("[data-close]")) close(); });
    document.addEventListener("keydown", key);
    document.body.appendChild(w);
    drag(w.querySelector(".hs-sheet"), close);
    const b = w.querySelector("[data-close]"); if(b) b.focus({ preventScroll: true });
    return shut = close;
  };

  /* small flags for the fictional opponents (stripes, crosses, a disc) */
  const FLAGS = {
    NED: ["h", "#ae1c28", "#fff", "#21468b"], FRA: ["v", "#002654", "#fff", "#ed2939"], ITA: ["v", "#009246", "#fff", "#ce2b37"], AUT: ["h", "#ed2939", "#fff", "#ed2939"],
    BEL: ["v", "#111", "#fdda24", "#ef3340"], ESP: ["es"], SWE: ["x", "#006aa7", "#fecc00"], DEN: ["x", "#c8102e", "#fff"], SEN: ["sn"], CZE: ["cz"], JPN: ["jp"]
  };
  R.flag = code => {
    const f = FLAGS[code]; if(!f) return "";
    let b = "";
    if(f[0] === "h") b = '<rect width="30" height="20" fill="' + f[1] + '"/><rect y="6.67" width="30" height="6.67" fill="' + f[2] + '"/><rect y="13.33" width="30" height="6.67" fill="' + f[3] + '"/>';
    else if(f[0] === "v") b = '<rect width="10" height="20" fill="' + f[1] + '"/><rect x="10" width="10" height="20" fill="' + f[2] + '"/><rect x="20" width="10" height="20" fill="' + f[3] + '"/>';
    else if(f[0] === "x") b = '<rect width="30" height="20" fill="' + f[1] + '"/><rect x="9" width="4" height="20" fill="' + f[2] + '"/><rect y="8" width="30" height="4" fill="' + f[2] + '"/>';
    else if(f[0] === "es") b = '<rect width="30" height="20" fill="#aa151b"/><rect y="5" width="30" height="10" fill="#f1bf00"/>';
    else if(f[0] === "sn") b = '<rect width="10" height="20" fill="#00853f"/><rect x="10" width="10" height="20" fill="#fdef42"/><rect x="20" width="10" height="20" fill="#e31b23"/><path d="M15 6.6l1 3.1h3.2l-2.6 1.9 1 3.1-2.6-1.9-2.6 1.9 1-3.1-2.6-1.9H14z" fill="#00853f"/>';
    else if(f[0] === "cz") b = '<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#d7141a"/><path d="M0 0l15 10L0 20z" fill="#11457e"/>';
    else if(f[0] === "jp") b = '<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>';
    return '<svg class="flag" viewBox="0 0 30 20" aria-label="' + code + '">' + b + "</svg>";
  };
  /* a tennis ball (the hero, the daily card) */
  R.ballSvg = (id) => '<svg viewBox="0 0 200 200" aria-hidden="true"><defs><radialGradient id="bg' + id + '" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fbffd6"/><stop offset=".42" stop-color="#e4f53c"/><stop offset="1" stop-color="#95a410"/></radialGradient>' +
    '<clipPath id="cl' + id + '"><circle cx="100" cy="100" r="96"/></clipPath><filter id="fe' + id + '"><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 .8 0 0 0 .55 -.1"/></filter></defs>' +
    '<circle cx="100" cy="100" r="96" fill="url(#bg' + id + ')"/><g clip-path="url(#cl' + id + ')"><rect width="200" height="200" filter="url(#fe' + id + ')" opacity=".45"/>' +
    '<path d="M22 18C80 62 80 138 22 182M178 18C120 62 120 138 178 182" fill="none" stroke="#fffdec" stroke-width="8" stroke-linecap="round"/>' +
    '<path d="M22 18C80 62 80 138 22 182M178 18C120 62 120 138 178 182" fill="none" stroke="#0000001a" stroke-width="2" transform="translate(2 3)"/></g></svg>';

  function greet(){
    const h = new Date().getHours();
    return h < 6 ? T("Still up", "Nog wakker") : h < 12 ? T("Good morning", "Goedemorgen") : h < 18 ? T("Good afternoon", "Goedemiddag") : T("Good evening", "Goedenavond");
  }
  const ICON = {
    quiz: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7.5A3.5 3.5 0 0 1 9.5 4h13A3.5 3.5 0 0 1 26 7.5v10a3.5 3.5 0 0 1-3.5 3.5H15l-6 5v-5h0.5A3.5 3.5 0 0 1 6 17.5z"/><path d="M13.2 10.2a3 3 0 1 1 4.1 2.8c-.8.4-1.3 1-1.3 1.8v.4"/><circle cx="16" cy="18" r=".6" fill="currentColor"/></svg>',
    match: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="13" cy="12" rx="8" ry="9.5" transform="rotate(-35 13 12)"/><path d="M8 7.5l10 9M6.5 12.5l8.5 7.5M11 4.5l9 8M5.5 10l11-4M7.5 16.5l11.5-5M10.5 20l9-4"/><path d="M18.3 19.4l7.2 7.4"/><circle cx="26" cy="8" r="3.2" fill="currentColor" stroke="none"/></svg>',
    play: '<svg viewBox="0 0 16 16"><path d="M4 2.5v11l9.5-5.5z"/></svg>'
  };

  /* wins against the computer and friends, from the match log */
  function wins(p){
    let w = 0, n = 0, top = -1;
    for(const m of R.store.log){
      const side = m.a === p ? 0 : m.b === p ? 1 : -1; if(side < 0) continue;
      n++; if(m.w === side){ w++; if(typeof m.b === "string" && side === 0){ const o = R.rally.opp(m.b.slice(4)); top = Math.max(top, o.lvl); } }
    }
    return { w, n, top };
  }
  /* days the daily question was answered right, and the current streak */
  function dailyCount(p){
    const all = R.store.dailyAll; let ok = 0;
    for(const d in all) if(all[d][p] && all[d][p].ok) ok++;
    let streak = 0; const day = new Date();
    for(let i = 0; i < 400; i++){
      const k = day.getFullYear() + "-" + String(day.getMonth() + 1).padStart(2, "0") + "-" + String(day.getDate()).padStart(2, "0");
      const v = all[k] && all[k][p];
      if(v && v.ok) streak++; else if(i > 0 || v) break;
      day.setDate(day.getDate() - 1);
    }
    return { ok, streak };
  }
  R.dailyCount = dailyCount;

  /* ---------- first open: your name, asked once (BALL's is filled in when RACKET runs in its frame) ---------- */
  function hello(el){
    const ph = T("Your name", "Je naam");
    el.innerHTML = '<div class="hs-glow brand" aria-hidden="true"></div><header class="top hs-head">' + brand() + '</header><section class="welcome"><h1>' + T("What’s your <em>name?</em>", "Hoe <em>heet</em> je?") + '</h1><p class="tag">' + T("It goes on the scoreboard. It stays on this phone, and you can change it on Me.", "Hij komt op het scorebord. Hij blijft op deze telefoon, en je past hem aan op Ik.") + "</p></section>" +
      '<form class="hello"><input id="nm" maxlength="14" value="' + esc(R.store.ballName) + '" placeholder="' + ph + '" aria-label="' + ph + '" autocomplete="off" autocapitalize="words"><button class="go hs-btn">' + T("Play", "Spelen") + "</button></form>";
    fx.stagger(el, ".welcome, .hello", 0);
    /* left empty it stays "Player": asked once, never again */
    el.querySelector(".hello").onsubmit = e => {
      e.preventDefault();
      R.store.rename(0, el.querySelector("#nm").value.trim() || T("Player", "Speler"));
      R.sfx.good(); fx.buzz(10); route();
    };
  }
  /* add a friend on this phone: a name field and a button (Me, and the setup of a match). done(index) once they're in */
  R.addForm = (box, ph, done) => {
    box.innerHTML = '<form class="addp"><input maxlength="14" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '" autocomplete="off" autocapitalize="words"><button>' + T("Add", "Toevoegen") + "</button></form>";
    const inp = box.querySelector("input");
    box.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const i = R.store.addPlayer(inp.value);
      if(i < 0 || i === R.store.me) return inp.focus();
      R.sfx.good(); fx.buzz(10); done(i);
    };
  };

  function play(el){
    const qb = R.store.rec(R.store.me, "quiz"), mw = wins(R.store.me), dc = dailyCount(R.store.me);
    const day = R.store.daily(R.qs.today()), mine = day[R.store.me];
    const date = new Date().toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { weekday: "short", day: "numeric", month: "short" });
    /* a game as BALL's shelf card: the picture (the court glow until the photos are picked) with its name on it, the record under it */
    const mode = (cls, slot, art, href, name, txt, rec) => '<a class="mode ' + cls + '" href="' + href + '"><span class="hs-photo">' + R.photo(slot, art) + '<b>' + name + '</b><span class="md">' + txt + "</span></span>" + rec + "</a>";
    el.innerHTML = R.top() +
      '<p class="h-day hs-meta">' + date + " · " + greet() + ", " + esc(R.store.name) + "</p>" +
      '<a class="dly hs-photo" href="#daily">' + R.photo("home-daily") +
        '<span class="dly-days"><b>' + dc.streak + "</b><small>" + (dc.streak === 1 ? T("day", "dag") : T("days", "dagen")) + "</small></span>" +
        '<span class="dly-txt"><small>' + T("Match point of the day", "Matchpoint van de dag") + "</small><b>" + (mine ? (mine.ok ? T("Match won!", "Partij gewonnen!") : T("Saved by the opponent", "Weggewerkt door de tegenstander")) : T("One hard question. One shot.", "Eén moeilijke vraag. Eén kans.")) + "</b></span>" +
        (R.store.players.length > 1 ? '<span class="dly-who">' + R.store.players.map((p, i) => { const v = day[i]; return '<span class="hs-pill ' + (v ? (v.ok ? "ok" : "no") : "open") + '">' + R.av(i) + esc(p) + " <em>" + (v ? (v.ok ? "✓" : "✗") : "–") + "</em></span>"; }).join("") + "</span>" : "") +
        '<span class="dly-foot"><span class="dly-go hs-btn small' + (mine ? " done" : "") + '">' + (mine ? T("See it", "Bekijk") : T("Play", "Speel")) + "</span><small>" + (mine ? T("A new one tomorrow", "Morgen een nieuwe") : T("20 seconds, the same question on every phone", "20 seconden, dezelfde vraag op elke telefoon")) + "</small></span></a>" +
      '<h2 class="hs-h2">' + T("Games", "Spellen") + "</h2>" +
      '<div class="modes">' +
        mode("m-quiz", "home-quiz", "a-ball", "#quiz", "Quiz", T("Ten questions. Fast is an ace.", "Tien vragen. Snel is een ace."),
          R.quizPaused && R.quizPaused() ? '<small class="mr best">' + T("Your round is waiting", "Je ronde wacht") + "</small>" :
          qb && qb.plays ? '<small class="mr best">' + T("Best ", "Record ") + qb.best + "</small>" : '<small class="mr">' + T("Not played yet", "Nog niet gespeeld") + "</small>") +
        mode("m-match", "home-match", "a-net", "#match", T("Match point", "Matchpoint"), T("A real match. Every answer is a shot.", "Een echte partij. Elk antwoord is een slag."),
          mw.n ? '<small class="mr best">' + mw.w + T(" won", " gewonnen") + " · " + mw.n + T(" played", " gespeeld") + "</small>" : '<small class="mr">' + T("Not played yet", "Nog niet gespeeld") + "</small>") +
      "</div>" +
      '<div class="hs-rows h-foot"><button class="hs-row" id="howto"><span>' + T("How to play", "Zo speel je") + "<small>" + T("Points, aces, the 3D match and your serve", "Punten, aces, de 3D-partij en je opslag") + "</small></span></button></div>";
    fx.stagger(el, ".dly, .hs-h2, .mode, .h-foot", 1);
    el.querySelector("#howto").onclick = () => R.sheet(
      "<h2>" + T("How to play", "Zo speel je") + "</h2>" +
      "<h3>Quiz</h3><div class=\"how\">" + [[T("Ace", "Ace"), T("Right within 3 seconds: 100 points.", "Binnen 3 seconden goed: 100 punten.")], [T("Winner", "Winner"), T("Right within 6 seconds: 75. Within 10: 50. Later: 25.", "Binnen 6 seconden goed: 75. Binnen 10: 50. Later: 25.")], [T("Just wide", "Net naast"), T("The nearly-right answer. No points, but close.", "Het bijna-goede antwoord. Geen punten, wel dichtbij.")]].map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>" +
      /* the 3D court's rules (match.js's HOW3, the same rows as its setup), then a line for the flat court */
      "<h3>" + T("Match point", "Matchpoint") + "</h3><div class=\"how\">" + [[T("A real score", "Een echte stand"), T("15, 30, 40, deuce and advantage, games and a tiebreak.", "15, 30, 40, deuce en voordeel, games en een tiebreak.")]].concat((R.HOW3 || []).map(h => [esc(R.L(h[0])), esc(R.L(h[1]))]))
        .concat([[T("Flat court", "Platte baan"), T("Against a friend, or on an older phone: every answer is a shot, and you pick easy, medium or hard questions for your serve.", "Tegen een vriend, of op een oudere telefoon: elk antwoord is een slag, en je kiest makkelijke, gemiddelde of moeilijke vragen voor je opslag.")]])
        .map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>" +
      "<h3>" + T("Match point of the day", "Matchpoint van de dag") + "</h3><p>" + T("One hard question a day, the same on every phone. Right and you win the match.", "Elke dag één moeilijke vraag, dezelfde op elke telefoon. Goed en je wint de partij.") + "</p>", "howsheet");
  }

  function table(el){
    const P = R.store.players, many = P.length > 1;
    const rows = P.map((p, i) => { const q = R.store.rec(i, "quiz"), m = wins(i), d = dailyCount(i); return { i, quiz: q ? q.best : null, w: m.n ? m.w : null, n: m.n, top: m.top, d: d.ok }; });
    const best = k => Math.max(0, ...rows.map(r => r[k] || 0));
    const LV = R.rally.LEVELS;
    /* BALL's standings: rank, the player (their best win under the name), the quiz bold, then matches won and dailies.
       Ranked by the quiz, then wins; your row lit */
    const cell = (v, k, extra, b) => '<span class="v' + (b ? " b" : "") + (v && v === best(k) ? " top1" : "") + '">' + (v == null ? "–" : '<span data-count="' + v + '">' + v + "</span>" + (extra || "")) + "</span>";
    const order = rows.slice().sort((x, y) => (y.quiz || 0) - (x.quiz || 0) || (y.w || 0) - (x.w || 0) || x.i - y.i);
    const body = order.map((r, k) => '<div class="hs-std-row' + (r.i === R.store.me ? " me" : "") + '"><span class="rk">' + (k + 1) + '</span><span class="nm st-nm">' + R.av(r.i) +
      "<span><b>" + esc(P[r.i]) + "</b><small>" + (r.top >= 0 ? T("Best win: ", "Beste zege: ") + esc(R.L(LV[r.top])) : T("No win yet", "Nog geen zege")) + "</small></span></span>" +
      cell(r.quiz, "quiz", "", true) + cell(r.w, "w", r.n ? "<small>/" + r.n + "</small>" : "") + cell(r.d || null, "d") + "</div>").join("");
    /* friends head to head */
    const riv = [];
    for(let a = 0; a < P.length; a++) for(let b = a + 1; b < P.length; b++){
      const ms = R.store.log.filter(m => (m.a === a && m.b === b) || (m.a === b && m.b === a));
      const wa = ms.filter(m => (m.a === a) === (m.w === 0)).length, last = ms[ms.length - 1];
      const ca = "var(--p" + (a % 3) + ")", cb = "var(--p" + (b % 3) + ")";
      riv.push('<div style="--ca:' + ca + ";--cb:" + cb + '"><div class="riv-top"><span class="riv-p">' + R.av(a) + "<b>" + esc(P[a]) + '</b></span><span class="riv-n">' + wa + "<em>–</em>" + (ms.length - wa) + '</span><span class="riv-p">' + R.av(b) + "<b>" + esc(P[b]) + "</b></span></div>" +
        /* MLS's comparison: the two colours meet where the wins split; level when nobody has played */
        '<div class="riv-bar' + (ms.length ? "" : " none") + '"><i style="flex:' + (ms.length ? wa : 1) + '"></i><i style="flex:' + (ms.length ? ms.length - wa : 1) + '"></i></div>' +
        "<p>" + (last ? T("Last: ", "Laatste: ") + esc(P[last.w === 0 ? last.a : last.b]) + " " + esc(last.line) : T("No match yet. Pick “A friend” in Match point.", "Nog geen partij. Kies “Een vriend” bij Matchpoint.")) + "</p></div>");
    }
    const recent = R.store.log.slice(-6).reverse().map(m => {
      const nm = x => typeof x === "string" ? R.rally.opp(x.slice(4)).name : P[x];
      /* the two players' colours at the edges: a friend's own, the computer's grey */
      const col = x => typeof x === "string" ? "var(--th-raised)" : "var(--p" + (x % 3) + ")";
      const wn = m.w === 0 ? m.a : m.b, ls = m.w === 0 ? m.b : m.a;
      return '<div style="--ca:' + col(wn) + ";--cb:" + col(ls) + '"><i class="surf ' + m.surf + '"></i><span><b>' + esc(nm(wn)) + "</b> " + T("beat", "won van") + " " + esc(nm(ls)) + '</span><small class="hs-pill">' + esc(m.line) + "</small></div>";
    }).join("");
    /* the topics that have questions: a deck still empty would show a row nobody can ever fill */
    const me = R.store.me, decks = R.qs.decks;
    const mine = decks.map(d => { const r = R.store.rec(me, "quiz:" + d); return "<div><span>" + R.qs.name(d) + "</span><b" + (r ? ' data-count="' + r.best + '">' + r.best : ">–") + '</b><i style="--p:' + (r ? Math.min(1, r.best / 1000).toFixed(3) : 0) + '"></i></div>'; }).join("");
    el.innerHTML = R.top() + '<h1 class="pt">' + T("Table", "Stand") + "</h1>" +
      '<p class="lead">' + (many ? T('Best scores on this phone. Pass the phone and pick who is playing on <a href="#me">Me</a>.', 'Beste scores op deze telefoon. Geef de telefoon door en kies op <a href="#me">Ik</a> wie er speelt.') : T("Your best scores on this phone.", "Je beste scores op deze telefoon.")) + "</p>" +
      '<div class="board hs-std" style="--cols:3"><div class="hs-std-row hd"><span class="rk">#</span><span class="nm">' + T("Player", "Speler") + '</span><span class="v">Quiz</span><span class="v">' + T("Won", "Gew.") + '</span><span class="v">' + T("Daily", "Dag") + "</span></div>" + body + "</div>" +
      '<p class="note hs-card quiet">' + T("Quiz: your best, max 1000 (ten aces). Won: matches won of those played. Daily: days the Match point of the day was right. Best win: the strongest computer opponent you have beaten.", "Quiz: je beste, max 1000 (tien aces). Gew.: partijen gewonnen van de gespeelde. Dag: dagen dat het Matchpoint van de dag goed was. Beste zege: de sterkste computertegenstander die je hebt verslagen.") + "</p>" +
      (many ? '<h2 class="sub-h">' + T("Head to head", "Onderling") + '</h2><div class="riv">' + riv.join("") + "</div>" : "") +
      (recent ? '<h2 class="sub-h">' + T("Recent matches", "Laatste partijen") + '</h2><div class="recent">' + recent + "</div>" : "") +
      (decks.length ? '<h2 class="sub-h">' + esc(R.store.name) + T(", quiz by topic", ", quiz per onderwerp") + '</h2><div class="decks-best hs-rows">' + mine + "</div>" : "");
    fx.stagger(el, ".board, .note, .sub-h, .riv > div, .recent > div", 1);
    fx.stagger(el.querySelector(".decks-best"), null, 6);
    fx.counts(el, { delay: 250 });
    if(!decks.length) R.qs.load().then(() => { if(location.hash.slice(1).split("-")[0] === "table") table(el); }).catch(() => {});
  }

  function me(el){
    const P = R.store.players, lang = R.store.lang, court = R.store.court, many = P.length > 1;
    const d = dailyCount(R.store.me), mw = wins(R.store.me), fbc = R.fb.counts();
    el.innerHTML = R.top() + '<h1 class="pt">' + T("Me", "Ik") + "</h1>" +
      '<div class="facts"><div><b data-count="' + mw.w + '">' + mw.w + "</b><span>" + T("matches won", "partijen gewonnen") + '</span></div><div><b data-count="' + d.ok + '">' + d.ok + "</b><span>" + T("daily questions right", "dagvragen goed") + '</span></div><div><b data-count="' + d.streak + '">' + d.streak + "</b><span>" + T("days in a row", "dagen op rij") + "</span></div></div>" +
      (!many ? "" : '<h2 class="sub-h">' + T("Who’s playing?", "Wie speelt er?") + '</h2><div class="players">' +
      P.map((p, i) => '<button data-i="' + i + '"' + (i === R.store.me ? ' class="on"' : "") + ">" + R.av(i) + "<b>" + esc(p) + "</b><span>" + (i === R.store.me ? T("on court", "op de baan") : T("pick", "kies")) + "</span></button>").join("") +
      "</div>") + '<h2 class="sub-h">' + T("Language", "Taal") +'</h2><div class="seg" id="lang"><button data-v="en"' + (lang === "en" ? ' class="on"' : "") + '>English</button><button data-v="nl"' + (lang === "nl" ? ' class="on"' : "") + ">Nederlands</button></div>" +
      '<h2 class="sub-h">' + T("Court colour", "Kleur van de baan") + '</h2><div class="chips hs-chips" id="court">' + ["hard", "clay", "grass"].map(c => '<button data-v="' + c + '"' + (c === court ? ' class="on"' : "") + '><i class="sw ' + c + '"></i>' + R.L(R.rally.SURF[c].name) + "</button>").join("") + "</div>" +
      '<h2 class="sub-h">' + (many ? T("Names", "Namen") : T("Your name", "Je naam")) + '</h2><div class="names">' +
      P.map((p, i) => "<label>" + R.av(i) + '<input data-i="' + i + '" value="' + esc(p) + '" maxlength="14" aria-label="' + T("Name player ", "Naam speler ") + (i + 1) + '"></label>').join("") +
      "</div>" + (P.length < R.store.MAX ? '<div id="addp"></div>' : "") + '<h2 class="sub-h">' + T("Settings", "Instellingen") + '</h2><label class="toggle"><input type="checkbox" id="snd"' + (R.store.sound ? " checked" : "") + "><span>" + T("Sound", "Geluid") + "</span></label>" +
      '<label class="toggle"><input type="checkbox" id="vc"' + (R.store.voice ? " checked" : "") + "><span>" + T("The umpire speaks out loud", "De scheidsrechter spreekt hardop") + "</span></label>" +
      '<button class="ghostbtn hs-btn dark" id="utest">' + T("Test the umpire", "Test de scheidsrechter") + "<small>" + T("English, like on TV", "Engels, zoals op tv") + "</small></button>" +
      (!R.FEEDBACK ? "" : '<h2 class="sub-h">' + T("Question feedback", "Feedback op vragen") + '</h2><button class="ghostbtn hs-btn dark" id="fbcopy">' + T("Copy for Claude", "Kopieer voor Claude") + "<small>" + fbc.reports + T(" reported", " gemeld") + " · " + fbc.answers + T(" answers", " antwoorden") + "</small></button>") +
      '<p class="note dim photo-credit" id="pcred"></p><p class="note dim">RACKET</p>';
    /* the photographers, from app/photos/credits.json, each name a link to their photo on Unsplash */
    fetch("app/photos/credits.json").then(r => r.json()).then(c => {
      const p = el.querySelector("#pcred"); if(!p) return;
      const seen = {}, who = c.photos.filter(x => !seen[x.author] && (seen[x.author] = 1));
      p.innerHTML = T("Photos on Unsplash by ", "Foto’s op Unsplash van ") + who.map(x => '<a href="' + esc(x.photo) + '" target="_blank" rel="noopener">' + esc(x.author) + "</a>").join(", ") + ".";
    }).catch(() => {});
    fx.stagger(el, ".facts, .players > button, .sub-h, .seg, .chips, .names, .toggle, .ghostbtn", 1);
    fx.counts(el.querySelector(".facts"), { delay: 200 });
    const again = () => { me(el); el.querySelectorAll(".rise").forEach(x => x.classList.remove("rise")); };
    const add = el.querySelector("#addp");
    if(add) R.addForm(add, many ? T("Add another player", "Nog een speler toevoegen") : T("Add a friend", "Voeg een vriend toe"), again);
    el.querySelectorAll(".players button").forEach(b => b.onclick = () => { R.store.setMe(+b.dataset.i); R.sfx.pock(0.8); fx.buzz(10); again(); });
    el.querySelectorAll("#lang button").forEach(b => b.onclick = () => { if(b.dataset.v === R.store.lang) return; R.store.setLang(b.dataset.v); R.sfx.tick(); labels(); again(); });
    el.querySelectorAll("#court button").forEach(b => b.onclick = () => {
      /* the old glow stays a moment over the new one and fades: the court changes colour instead of jumping */
      const g = el.querySelector(".hs-glow"), was = g && !R.fx.calm() && !R.lite ? getComputedStyle(g).backgroundImage : null;
      R.store.setCourt(b.dataset.v); R.sfx.bounce(b.dataset.v); paint(); again();
      if(was){ const o = document.createElement("div"); o.className = "hs-glow glow-was"; o.setAttribute("aria-hidden", "true"); o.style.backgroundImage = was;
        el.insertBefore(o, el.querySelector(".hs-glow").nextSibling); o.addEventListener("animationend", () => o.remove()); }
    });
    el.querySelectorAll(".names input").forEach(inp => inp.onchange = () => { R.store.rename(+inp.dataset.i, inp.value); again(); });
    el.querySelector("#snd").onchange = e => { R.store.setSound(e.target.checked); if(e.target.checked){ R.sfx.good(); fx.buzz(10); } else R.sfx.hush(); };
    if(R.FEEDBACK) el.querySelector("#fbcopy").onclick = e => R.fb.copy(e.currentTarget);
    /* the voice needs the sound on: asking for it turns both on */
    const voiceOn = () => {
      if(!R.store.sound){ R.store.setSound(true); el.querySelector("#snd").checked = true; }
      R.store.setVoice(true); el.querySelector("#vc").checked = true;
    };
    el.querySelector("#vc").onchange = e => { if(e.target.checked){ voiceOn(); R.sfx.call("Quiet, please."); } else { R.store.setVoice(false); R.sfx.hush(); } };
    el.querySelector("#utest").onclick = () => {
      voiceOn();
      R.sfx.unlock(); R.sfx.call("Quiet, please. " + R.store.name + " to serve."); fx.buzz(10);
    };
  }

  /* the tab bar's words, the page language and the court colour */
  function labels(){
    const L = { play: T("Play", "Spelen"), table: T("Table", "Stand"), me: T("Me", "Ik") };
    tabs.querySelectorAll("a").forEach(a => a.querySelector("span").textContent = L[a.dataset.tab]);
    document.documentElement.lang = R.store.lang;
  }
  /* the court colour; a match paints its own surface while it runs */
  /* the phone's bar is the page's dark on every court: the glow under it does the colour */
  const THEME = { hard: "#191b1f", clay: "#191b1f", grass: "#191b1f" };
  function paint(surf){
    const c = surf || R.store.court;
    document.body.dataset.court = c;
    const m = document.querySelector('meta[name="theme-color"]'); if(m) m.content = THEME[c];
  }
  R.paint = paint;

  const SCREENS = { play, table, me, quiz: el => R.quiz(el), daily: el => R.daily(el), match: el => R.match(el) };
  const DEPTH = { play: 0, table: 1, me: 2, quiz: 3, daily: 3, match: 3 };
  let cleanup = null, last = null;
  function route(){
    const raw = location.hash.slice(1).split("-")[0] || "play", name = R.store.needsName ? "hello" : SCREENS[raw] ? raw : "play", fn = name === "hello" ? hello : SCREENS[name];
    if(cleanup){ try { cleanup(); } catch(e){} cleanup = null; }
    if(shut) shut();   /* a sheet belongs to the screen it was opened on */
    const game = name === "quiz" || name === "daily" || name === "match" || name === "hello";
    document.body.classList.toggle("in-game", game);
    paint();
    tabs.querySelectorAll("a").forEach(a => a.classList.toggle("on", a.dataset.tab === name));
    const ti = { play: 0, table: 1, me: 2 }[name];
    if(ti != null) tabs.style.setProperty("--t", ti);
    const dir = last == null || last === name ? "n" : DEPTH[name] > DEPTH[last] ? "f" : DEPTH[name] < DEPTH[last] ? "b" : "n";
    app.className = "screen s-" + name;
    app.innerHTML = "";
    void app.offsetWidth;
    app.classList.add("enter-" + dir);
    last = name;
    cleanup = fn(app) || null;
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  /* the daily card needs the bank (for nothing but the date); load it early */
  R.qs.load().catch(() => {});
  app.addEventListener("click", e => { if(e.target.closest && e.target.closest(".toball")) toBall(e); });
  labels();
  route();
})(window.RACKET);
