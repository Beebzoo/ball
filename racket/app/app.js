/* RACKET shell: the router, the five tabs (Home, Rankings, the raised Play, Stats, Me) and shared helpers.
   First open: one screen that asks your name (hello), then the home. Inside BALL (bridge v2) the name is BALL's: no
   screen when BALL has one, and a guest's goes to BALL (setName), so nothing asks twice.
   Routes: #play (#home)  #tiebreak  #guess  #quiz  #daily  #match (#match-friends)  #draw  #duel  #doubles  #table
           #stats (#stats-<player>)  #me
           round 6: #grid (#grid-day, #grid-friends)  #lists (#lists-each)  #hilo (#hilo-friends, round 7)
   Every text goes through T(english, dutch); the language is set on Me (default English). */
(function(R){
  const app = document.getElementById("app"), tabs = document.getElementById("tabs");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  R.esc = esc;
  const T = R.T, fx = R.fx;
  /* the bridge (app/ball.js) is always on the page; a page without it is RACKET on its own */
  if(!R.ball) R.ball = { on: false, v2: null, name: "", level: null, last: null, refresh: () => false, ready(){}, open(){}, setName: () => false, user: () => null };
  /* a whole address, not a bare #: a bare one is read against whichever page is running the script */
  /* RACKET's own moves inside BALL's frame all go through here; an address that changed any other way is BALL
     opening RACKET at a route (bridge v2: openSport, ?go=racket&r=), see route() */
  let mine = null;
  const stay = h => { mine = h; location.replace(location.href.split("#")[0] + h); };
  R.go = h => { if(location.hash === h){ mine = h; route(); } else if(R.EMBED) stay(h); else location.hash = h; };
  /* In BALL's frame the hash adds no history: the phone's back belongs to BALL and goes straight back to it. */
  if(R.EMBED) document.addEventListener("click", e => {
    /* data-twice: a two-tap leave (the Duel's) goes its own way, R.go on the second tap */
    const a = e.target.closest ? e.target.closest('a[href^="#"]:not([data-twice])') : null;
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
  /* RACKET's mark: every place the logo appears goes through here. The tile look (BALL's family of tiles, 9 Dec 2026):
     the ball breaking out of a navy tile with RACKET's stripes, and the word, cut to the artwork (311.24 × 100) */
  R.LOCKUP = "app/brand/racket-dark.svg";
  R.mark = () => '<img class="r-lock" src="' + R.LOCKUP + '" alt="RACKET" width="934" height="300" draggable="false">';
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
    "daily-head": "daily-head.webp",       // Match point of the day: the header (1000×560). The home's Tiebreak of the day card uses home-daily
    "home-draw": "match-loading.webp",     // Home: The Draw's wide card (the court from above, the 3D court's loading photo)
    "draw-head": "match-loading.webp"      // The Draw: the header
  };
  /* the drawn placeholder stays under the photo, so a slow phone sees the court glow until the photo has come; the
     home's three come first, the rest when their screen opens */
  R.photo = (slot, art) => '<span class="hs-art art ' + (art || "") + '" data-photo="' + slot + '"></span>' + (R.PHOTOS[slot] ?
    '<img class="hs-art" data-photo="' + slot + '" src="app/photos/' + R.PHOTOS[slot] + '" alt="" loading="' + (slot.startsWith("home-") ? "eager" : "lazy") + '" decoding="async">' : "");
  /* the way back to BALL. On its own (or a BALL without the bridge): BALL's tile (its header's home button) on the right
     of the header. Inside BALL (the one-app round, bridge v2): the same tile as a 40 px button on the LEFT of every
     header and every game's title row (decorate() below puts it in the games' rows), and a tap is
     parent.ballSport.open("home") */
  R.backBall = () => '<button class="bl-back" type="button" aria-label="' + T("Back to BALL", "Terug naar BALL") + '"><img src="app/brand/ball-tile.svg" alt="" draggable="false"></button>';
  const brand = () => '<a class="mark hs-mark" href="#play" aria-label="RACKET">' + R.mark() + '</a>';
  const toBallBtn = () => '<a class="toball hs-hbtn" href="https://ballquiz.app/" aria-label="' + T("Switch to BALL", "Naar BALL") + '"><img src="app/brand/ball-tile.svg" alt=""></a>';
  /* the top bar of a tab: the mark, then who is playing (their initial, to Me) and BALL */
  R.top = () => R.glow() + '<header class="top hs-head">' + (R.ball.on ? R.backBall() : "") + brand() +
    '<a class="who hs-hbtn" href="#me" aria-label="' + T("On court: ", "Op de baan: ") + esc(R.store.name) + '">' + R.av(R.store.me) + "</a>" + (R.ball.on ? "" : toBallBtn()) + "</header>";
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
    BEL: ["v", "#111", "#fdda24", "#ef3340"], ESP: ["es"], SWE: ["x", "#006aa7", "#fecc00"], DEN: ["x", "#c8102e", "#fff"], SEN: ["sn"], CZE: ["cz"], JPN: ["jp"],
    /* The Draw's field (app/field.js) */
    IRL: ["v", "#169b62", "#fff", "#ff883e"], ROU: ["v", "#002b7f", "#fcd116", "#ce1126"], NGR: ["v", "#008751", "#fff", "#008751"], PER: ["v", "#d91023", "#fff", "#d91023"],
    GER: ["h", "#000", "#dd0000", "#ffce00"], HUN: ["h", "#ce2939", "#fff", "#477050"], EST: ["h", "#0072ce", "#000", "#fff"], LTU: ["h", "#fdb913", "#006a44", "#c1272d"], BUL: ["h", "#fff", "#00966e", "#d62612"],
    POL: ["h2", "#fff", "#dc143c"], UKR: ["h2", "#0057b7", "#ffd700"], FIN: ["x", "#fff", "#003580"], NOR: ["x3", "#ba0c2f", "#fff", "#00205b"],
    ARG: ["ar"], COL: ["co"], CHI: ["cl"], IND: ["in"], GHA: ["gh"], THA: ["th"]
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
    else if(f[0] === "h2") b = '<rect width="30" height="10" fill="' + f[1] + '"/><rect y="10" width="30" height="10" fill="' + f[2] + '"/>';
    else if(f[0] === "x3") b = '<rect width="30" height="20" fill="' + f[1] + '"/><rect x="8" width="6" height="20" fill="' + f[2] + '"/><rect y="7" width="30" height="6" fill="' + f[2] + '"/><rect x="9.5" width="3" height="20" fill="' + f[3] + '"/><rect y="8.5" width="30" height="3" fill="' + f[3] + '"/>';
    else if(f[0] === "ar") b = '<rect width="30" height="20" fill="#74acdf"/><rect y="6.67" width="30" height="6.67" fill="#fff"/><circle cx="15" cy="10" r="2.3" fill="#f6b40e"/>';
    else if(f[0] === "co") b = '<rect width="30" height="10" fill="#fcd116"/><rect y="10" width="30" height="5" fill="#003893"/><rect y="15" width="30" height="5" fill="#ce1126"/>';
    else if(f[0] === "cl") b = '<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#d52b1e"/><rect width="10" height="10" fill="#0039a6"/><path d="M15 6.6l1 3.1h3.2l-2.6 1.9 1 3.1-2.6-1.9-2.6 1.9 1-3.1-2.6-1.9H14z" fill="#fff" transform="translate(-10 -5)"/>';
    else if(f[0] === "in") b = '<rect width="30" height="20" fill="#ff9933"/><rect y="6.67" width="30" height="6.67" fill="#fff"/><rect y="13.33" width="30" height="6.67" fill="#138808"/><circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" stroke-width=".8"/>';
    else if(f[0] === "gh") b = '<rect width="30" height="20" fill="#ce1126"/><rect y="6.67" width="30" height="6.67" fill="#fcd116"/><rect y="13.33" width="30" height="6.67" fill="#006b3f"/><path d="M15 6.6l1 3.1h3.2l-2.6 1.9 1 3.1-2.6-1.9-2.6 1.9 1-3.1-2.6-1.9H14z" fill="#000"/>';
    else if(f[0] === "th") b = '<rect width="30" height="20" fill="#a51931"/><rect y="3.33" width="30" height="13.33" fill="#f4f5f8"/><rect y="6.67" width="30" height="6.67" fill="#2d2a4a"/>';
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
    /* inside BALL (v2) this is a guest BALL has no name for: the name goes to BALL too, for BALL and DART */
    const ph = T("Your name", "Je naam"), toBall = !!R.ball.v2;
    el.innerHTML = '<div class="hs-glow brand" aria-hidden="true"></div><header class="top hs-head">' + (R.ball.on ? R.backBall() : "") + brand() + '</header><section class="welcome"><h1>' + T("What’s your <em>name?</em>", "Hoe <em>heet</em> je?") + '</h1><p class="tag">' +
      (toBall ? T("It goes on the scoreboard. BALL, DART and RACKET all use it, so you only give it once.", "Hij komt op het scorebord. BALL, DART en RACKET gebruiken hem allemaal, dus je geeft hem maar één keer.") :
        T("It goes on the scoreboard. It stays on this phone, and you can change it on Me.", "Hij komt op het scorebord. Hij blijft op deze telefoon, en je past hem aan op Ik.")) + "</p></section>" +
      '<form class="hello"><input id="nm" maxlength="' + (toBall ? 20 : 14) + '" value="' + esc(R.store.ballName) + '" placeholder="' + ph + '" aria-label="' + ph + '" autocomplete="off" autocapitalize="words"><button class="go hs-btn">' + T("Play", "Spelen") + "</button></form>";
    fx.stagger(el, ".welcome, .hello", 0);
    /* left empty it stays "Player": asked once, never again (and BALL isn't handed a "Player") */
    el.querySelector(".hello").onsubmit = e => {
      e.preventDefault();
      const v = el.querySelector("#nm").value.trim();
      R.store.rename(0, v || T("Player", "Speler"));
      if(toBall && v) R.ball.setName(v);
      R.sfx.good(); fx.buzz(10); mine = location.hash; route();
    };
  }
  /* add a friend on this phone: a name field and a button (Me, and the setup of a match). done(index) once they're in */
  R.addForm = (box, ph, done) => {
    box.innerHTML = '<form class="addp"><input maxlength="14" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '" autocomplete="off" autocapitalize="words"><button>' + T("Add", "Toevoegen") + "</button></form>";
    const inp = box.querySelector("input");
    box.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const i = R.store.addPlayer(inp.value);
      /* inside BALL your BALL name is you, never a friend: say so */
      const typed = inp.value.trim().toLowerCase().slice(0, 14), mine = R.store.players[0].toLowerCase();
      if(i < 0 && R.store.fromBall && typed && (typed === mine || typed === mine.slice(0, 14))){
        let say = box.querySelector(".addp-you");
        if(!say){ say = document.createElement("p"); say.className = "addp-you hint"; say.setAttribute("role", "status"); box.appendChild(say); }
        say.textContent = T("That’s you. Type your friend’s name.", "Dat ben jij. Typ de naam van je vriend.");
        return inp.focus();
      }
      if(i < 0 || i === R.store.me) return inp.focus();
      R.sfx.good(); fx.buzz(10); done(i);
    };
  };

  function play(el){
    const qb = R.store.rec(R.store.me, "quiz"), mw = wins(R.store.me);
    const day = R.store.daily(R.qs.today()), mine = day[R.store.me];
    /* today's two dailies: the tiebreak (its opponent is known before the bank loads) and Guess the player */
    const tb = R.tbToday(), tv = tb.v, gt = R.guessToday(), gv = gt.v, gd = R.gridR ? R.gridR.get(R.qs.today()) : null, today = R.qs.today(), tbAll = R.tb.read()[today] || {}, ds = R.drawState(), fl = R.friendsLive ? R.friendsLive() : null;
    const tbScore = v => { const s = R.tb.score(v); return s[0] + "–" + s[1]; };
    /* round 7: a friends' game left part-way says so on its row (racket.live, app/store.js) */
    const lv = k => R.live && R.live.get(k), lvGrid = lv("grid"), wait = T("Your game is waiting", "Je spel wacht");
    const lsAll = R.listsR ? R.listsR.readAll()[R.store.me] : null, lsBest = lsAll && lsAll.best ? Object.keys(lsAll.best).length : 0, hlBest = R.hiloR ? R.hiloR.best().best : 0;
    const date = new Date().toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { weekday: "short", day: "numeric", month: "short" });
    /* a game as BALL's shelf card: the picture (the court glow until the photos are picked) with its name on it, the record under it */
    const mode = (cls, slot, art, href, name, txt, rec) => '<a class="mode ' + cls + '" href="' + href + '"><span class="hs-photo">' + R.photo(slot, art) + '<b>' + name + '</b><span class="md">' + txt + "</span></span>" + rec + "</a>";
    el.innerHTML = R.top() +
      '<p class="h-day hs-meta">' + date + " · " + greet() + ", " + esc(R.store.name) + "</p>" +
      /* TODAY: the two dailies, the tiebreak big (the photo card), Guess the player beside it as a row card, and the old
         one-question daily kept as a small row under them */
      '<h2 class="hs-h2 h-today">' + T("Today", "Vandaag") + "</h2>" +
      '<a class="dly hs-photo" href="#tiebreak">' + R.photo("home-daily") +
        '<span class="dly-days"><b>' + tb.stats.streak + "</b><small>" + (tb.stats.streak === 1 ? T("day", "dag") : T("days", "dagen")) + "</small></span>" +
        '<span class="dly-txt"><small>' + T("Tiebreak of the day", "Tiebreak van de dag") + "</small><b>" + (tv ? (tv.w === 0 ? T("Won ", "Gewonnen ") + esc(tv.line) : tv.w == null ? T("Left at ", "Weggelopen bij ") + tbScore(tv) : T("Lost ", "Verloren ") + esc(tv.line)) : T("First to 5 against ", "Eerste tot 5 tegen ") + esc(tb.opp.name)) + "</b>" +
        '<span class="dly-sub">' + esc(R.L(R.rally.LEVELS[tb.opp.lvl])) + " · " + esc(R.L(R.rally.SURF[tb.plan.surf].name)) + (tv || R.lite ? "" : " · " + T("in 3D", "in 3D")) + "</span></span>" +
        (R.store.players.length > 1 ? '<span class="dly-who">' + R.store.players.map((p, i) => { const v = tbAll[i]; return '<span class="hs-pill ' + (v ? (v.w === 0 ? "ok" : "no") : "open") + '">' + R.av(i) + esc(p) + " <em>" + (v ? (v.w === 0 ? "✓" : "✗") : "–") + "</em></span>"; }).join("") + "</span>" : "") +
        '<span class="dly-foot"><span class="dly-go hs-btn small' + (tv ? " done" : "") + '">' + (tv ? T("See it", "Bekijk") : T("Play", "Speel")) + "</span><small>" + (tv ? T("A new opponent tomorrow", "Morgen een nieuwe tegenstander") : T("2-3 minutes, the same points on every phone", "2-3 minuten, dezelfde punten op elke telefoon")) + "</small></span></a>" +
      '<a class="gp-home hs-card' + (gv && gv.done ? " done" : "") + '" href="#guess"><span class="gp-mini" aria-hidden="true">' + "<i></i>".repeat(6) + "</span>" +
        "<span><small>" + T("Guess the player", "Raad de speler") + "</small><b>" + (gv && gv.done ? (gv.won ? T("Found in ", "Gevonden in ") + gv.g.length : T("Not this time", "Deze keer niet")) : gv && gv.g.length ? T("Guess ", "Poging ") + (gv.g.length + 1) + T(" of 6", " van 6") : T("Who is today’s player?", "Wie is de speler van vandaag?")) + "</b>" +
        "<em>" + T("Six guesses · men and women", "Zes pogingen · mannen en vrouwen") + (gt.stats.streak ? " · " + gt.stats.streak + " " + (gt.stats.streak === 1 ? T("day", "dag") : T("days", "dagen")) : "") + "</em></span><i class=\"gp-go\">›</i></a>" +
      /* round 6: the grid of the day, a third daily, as a row card like Guess the player's */
      '<a class="gp-home gr-home hs-card' + (gd && gd.done ? " done" : "") + '" href="#grid-day"><span class="gr-mini" aria-hidden="true">' + (gd ? gd.sq : Array(9).fill(null)).map(x => "<i" + (x ? ' class="on"' : "") + "></i>").join("") + "</span>" +
        "<span><small>" + T("Tennis grid of the day", "Tennisraster van de dag") + "</small><b>" + (gd && gd.done ? gd.sq.filter(Boolean).length + T(" of 9 squares", " van 9 vakjes") : gd && gd.n ? T("Guess ", "Poging ") + (gd.n + 1) + T(" of 9", " van 9") : T("A player for every square", "Een speler voor elk vakje")) + "</b>" +
        "<em>" + T("Nine squares, nine guesses", "Negen vakjes, negen pogingen") + "</em></span><i class=\"gp-go\">›</i></a>" +
      '<div class="hs-rows h-mp"><a class="hs-row" href="#daily"><span>' + T("Match point of the day", "Matchpoint van de dag") + "<small>" +
        (mine ? (mine.ok ? T("Won today", "Vandaag gewonnen") : T("Saved today", "Vandaag weggewerkt")) : T("One hard question, one shot", "Eén moeilijke vraag, één kans")) + "</small></span></a></div>" +
      '<h2 class="hs-h2">' + T("Play", "Spelen") + "</h2>" +
      '<div class="modes">' +
        /* The Draw, wide over the two: the draw on (the round and the next opponent), or the trophy shelf's count */
        mode("m-draw", "home-draw", "a-net", "#draw", T("The Draw", "Het toernooi"),
          ds.run ? T("Round ", "Ronde ") + (ds.k + 1) + T(" of 7", " van 7") + " · " + esc(R.L(R.rally.SURF[ds.run.surf].name)) + T(" · next: ", " · nu: ") + esc(ds.opp.name) : T("Seven rounds to a title. Lose once and it’s over.", "Zeven rondes naar een titel. Eén keer verliezen en het is voorbij."),
          ds.run ? '<small class="mr best">' + (ds.run.live && ds.run.live.s ? T("Your round is waiting", "Je ronde wacht") : T("Your draw is waiting", "Je schema wacht")) + "</small>" :
          ds.titles ? '<small class="mr best">' + ds.titles + (ds.titles === 1 ? T(" title", " titel") : T(" titles", " titels")) + "</small>" : '<small class="mr">' + T("Not played yet", "Nog niet gespeeld") + "</small>") +
        mode("m-quiz", "home-quiz", "a-ball", "#quiz", "Quiz", T("Ten questions. Fast is an ace.", "Tien vragen. Snel is een ace."),
          R.quizPaused && R.quizPaused() ? '<small class="mr best">' + T("Your round is waiting", "Je ronde wacht") + "</small>" :
          qb && qb.plays ? '<small class="mr best">' + T("Best ", "Record ") + qb.best + "</small>" : '<small class="mr">' + T("Not played yet", "Nog niet gespeeld") + "</small>") +
        mode("m-match", "home-match", "a-net", "#match", T("Match point", "Matchpoint"), T("A real match. Every answer is a shot.", "Een echte partij. Elk antwoord is een slag."),
          mw.n ? '<small class="mr best">' + mw.w + T(" won", " gewonnen") + " · " + mw.n + T(" played", " gespeeld") + "</small>" : '<small class="mr">' + T("Not played yet", "Nog niet gespeeld") + "</small>") +
      "</div>" +
      /* WITH FRIENDS (round 5): one phone, passed around. A friends' match left part-way says so on its row */
      '<h2 class="hs-h2 h-fr-h">' + T("With friends", "Met vrienden") + '</h2><p class="h-fr-say hs-meta">' + T("One phone, passed around. Each of you answers your own questions.", "Eén telefoon die rondgaat. Ieder beantwoordt zijn eigen vragen.") + "</p>" +
      '<div class="hs-rows h-friends">' + [
        ["#match-friends", "fr-3d", T("Match point with friends", "Matchpoint met vrienden"), fl && fl.mode === "friend" ? T("Your match is waiting", "Je partij wacht") : R.lite ? T("Two players, a real match", "Twee spelers, een echte partij") : T("Two players on the 3D court", "Twee spelers op de 3D-baan")],
        ["#duel", "fr-duel", T("Tiebreak Duel", "Tiebreakduel"), lv("duel") ? wait : T("Head to head, first to 7 · about 3 minutes", "Eén tegen één, eerste tot 7 · ongeveer 3 minuten")],
        ["#doubles", "fr-dbl", T("Doubles", "Dubbelspel"), fl && fl.mode === "doubles" ? T("Your match is waiting", "Je partij wacht") : T("Two against two, four players", "Twee tegen twee, vier spelers")],
        ["#grid-friends", "fr-grid", T("Tennis grid", "Tennisraster"), lvGrid && lvGrid.M && lvGrid.M.vs === "friend" ? wait : T("Noughts and crosses with players, two of you", "Boter-kaas-en-eieren met spelers, met z’n tweeën")],
        ["#lists-each", "fr-each", T("One name each", "Om de beurt een naam"), lv("each") ? wait : T("A list, 2 to 6 players, a miss and you’re out", "Een lijst, 2 tot 6 spelers, een misser en je ligt eruit")],
        ["#hilo-friends", "fr-hilo", T("Higher or Lower", "Hoger of lager"), lv("hilo") ? wait : T("2 to 4 players, a wrong call and you’re out", "2 tot 4 spelers, een verkeerde keuze en je ligt eruit")]
      ].map(r => '<a class="hs-row ' + r[1] + '" href="' + r[0] + '"><span>' + r[2] + "<small>" + r[3] + "</small></span></a>").join("") + "</div>" +
      /* QUICK GAMES (round 6): the tennis grid against the computer, the Top 10s, Higher or Lower; a few minutes each */
      '<h2 class="hs-h2 h-q-h">' + T("Quick games", "Snelle spellen") + '</h2><div class="hs-rows h-quick">' + [
        ["#grid", "q-grid", T("Tennis grid", "Tennisraster"), lvGrid && lvGrid.M && lvGrid.M.vs === "cpu" ? wait : T("Three in a row against the computer", "Drie op een rij tegen de computer")],
        ["#lists", "q-lists", T("Top 10s", "Top 10’s"), lsBest ? T("40 lists · ", "40 lijsten · ") + lsBest + T(" played", " gespeeld") : T("40 lists: majors, No. 1s, the Low Countries", "40 lijsten: majors, nummers 1, de Lage Landen")],
        ["#hilo", "q-hilo", T("Higher or Lower", "Hoger of lager"), hlBest ? T("Best run ", "Beste reeks ") + hlBest : T("More or fewer? One wrong call ends the run", "Meer of minder? Eén verkeerde keuze en het is voorbij")]
      ].map(r => '<a class="hs-row ' + r[1] + '" href="' + r[0] + '"><span>' + r[2] + "<small>" + r[3] + "</small></span></a>").join("") + "</div>" +
      '<div class="hs-rows h-foot"><button class="hs-row" id="howto"><span>' + T("How to play", "Zo speel je") + "<small>" + T("The dailies, The Draw, the 3D match, your serve, the quick games and the games with friends", "De dagelijkse, het toernooi, de 3D-partij, je opslag, de snelle spellen en de spellen met vrienden") + "</small></span></button></div>";
    fx.stagger(el, ".hs-h2, .dly, .gp-home, .h-mp, .mode, .h-fr-say, .h-friends, .h-quick, .h-foot", 1);
    const rows = a => '<div class="how">' + a.map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>";
    el.querySelector("#howto").onclick = () => R.sheet(
      "<h2>" + T("How to play", "Zo speel je") + "</h2>" +
      /* the two dailies first: the tiebreak's rows end with the 3D court's own, the serve line among them */
      "<h3>" + T("Tiebreak of the day", "Tiebreak van de dag") + "</h3>" + rows(R.howTiebreak()) +
      "<h3>" + T("Guess the player", "Raad de speler") + "</h3>" + rows(R.howGuess()) +
      /* round 6: the grid (its day and its matches), the Top 10s, Higher or Lower */
      (R.howGrid ? "<h3>" + T("Tennis grid", "Tennisraster") + "</h3>" + rows(R.howGrid()) : "") +
      (R.howLists ? "<h3>" + T("Top 10s and One name each", "Top 10’s en om de beurt een naam") + "</h3>" + rows(R.howLists()) : "") +
      (R.howHilo ? "<h3>" + T("Higher or Lower", "Hoger of lager") + "</h3>" + rows(R.howHilo()) : "") +
      /* The Draw's own rows (its 3D rows are the tiebreak's, above) */
      "<h3>" + T("The Draw", "Het toernooi") + "</h3>" + rows(R.howDraw().slice(0, 6)) +
      "<h3>Quiz</h3><div class=\"how\">" + [[T("Ace", "Ace"), T("Right within 3 seconds: 100 points.", "Binnen 3 seconden goed: 100 punten.")], [T("Winner", "Winner"), T("Right within 6 seconds: 75. Within 10: 50. Later: 25.", "Binnen 6 seconden goed: 75. Binnen 10: 50. Later: 25.")], [T("Just wide", "Net naast"), T("The nearly-right answer. No points, but close.", "Het bijna-goede antwoord. Geen punten, wel dichtbij.")]].map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>" +
      /* the 3D court's rules (match.js's HOW3, the same rows as its setup), then a line for the flat court */
      "<h3>" + T("Match point", "Matchpoint") + "</h3><div class=\"how\">" + [[T("A real score", "Een echte stand"), T("15, 30, 40, deuce and advantage, games and a tiebreak.", "15, 30, 40, deuce en voordeel, games en een tiebreak.")]].concat((R.HOW3 || []).map(h => [esc(R.L(h[0])), esc(R.L(h[1]))]))
        .concat([[T("Flat court", "Platte baan"), T("Against a friend, or on an older phone: every answer is a shot, and you pick easy, medium or hard questions for your serve.", "Tegen een vriend, of op een oudere telefoon: elk antwoord is een slag, en je kiest makkelijke, gemiddelde of moeilijke vragen voor je opslag.")]])
        .map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>" +
      /* with friends (round 5): the 3D court for two, Tiebreak Duel, Doubles */
      "<h3>" + T("Match point with friends", "Matchpoint met vrienden") + "</h3>" + rows((R.HOWF || []).map(h => [esc(R.L(h[0])), esc(R.L(h[1]))])) +
      "<h3>" + T("Tiebreak Duel", "Tiebreakduel") + "</h3>" + rows(R.howDuel ? R.howDuel() : []) +
      "<h3>" + T("Doubles", "Dubbelspel") + "</h3>" + rows((R.HOWD || []).map(h => [esc(R.L(h[0])), esc(R.L(h[1]))])) +
      "<h3>" + T("Match point of the day", "Matchpoint van de dag") + "</h3><p>" + T("One hard question a day, the same on every phone. Right and you win the match.", "Elke dag één moeilijke vraag, dezelfde op elke telefoon. Goed en je wint de partij.") + "</p>" +
      "<h3>" + T("Your serve in 3D", "Je opslag in 3D") + "</h3><p>" + T("Body is safe, Corner is solid, Line is risky: tighter timing and a chance of an ace, but a harder ball back. Miss the timing and it goes in as a safe serve.", "Lichaam is veilig, Hoek is stevig, Lijn is riskant: krappere timing en kans op een ace, maar een hardere bal terug. Mis je de timing, dan gaat hij erin als veilige opslag.") + "</p>", "howsheet");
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
    /* RANKINGS (the one-app round: the second of five tabs, "Table" before; BALL has "Tables", and tennis ranks its
       players): who is best on this phone, head to head, the recent matches. Your quiz per topic moved to Stats */
    el.innerHTML = R.top() + '<h1 class="pt">' + T("Rankings", "Ranglijst") + "</h1>" +
      '<p class="lead">' + (many ? T('Best scores on this phone. Pass the phone and pick who is playing on <a href="#me">Me</a>.', 'Beste scores op deze telefoon. Geef de telefoon door en kies op <a href="#me">Ik</a> wie er speelt.') : T("Your best scores on this phone.", "Je beste scores op deze telefoon.")) + "</p>" +
      '<div class="board hs-std" style="--cols:3"><div class="hs-std-row hd"><span class="rk">#</span><span class="nm">' + T("Player", "Speler") + '</span><span class="v">Quiz</span><span class="v">' + T("Won", "Gew.") + '</span><span class="v">' + T("Daily", "Dag") + "</span></div>" + body + "</div>" +
      '<p class="note hs-card quiet">' + T("Quiz: your best, max 1000 (ten aces). Won: matches won of those played. Daily: days the Match point of the day was right. Best win: the strongest computer opponent you have beaten.", "Quiz: je beste, max 1000 (tien aces). Gew.: partijen gewonnen van de gespeelde. Dag: dagen dat het Matchpoint van de dag goed was. Beste zege: de sterkste computertegenstander die je hebt verslagen.") + "</p>" +
      (many ? '<h2 class="sub-h">' + T("Head to head", "Onderling") + '</h2><div class="riv">' + riv.join("") + "</div>" : "") +
      (recent ? '<h2 class="sub-h">' + T("Recent matches", "Laatste partijen") + '</h2><div class="recent">' + recent + "</div>" : "");
    fx.stagger(el, ".board, .note, .sub-h, .riv > div, .recent > div", 1);
    fx.counts(el, { delay: 250 });
  }

  /* the records of a player (Stats, and BALL's summary): only what has been played, each from its game's own save
     (app/prog.js) */
  function records(p){
    const rc = R.prog.records(p), LV = R.rally.LEVELS;
    return { rc, rows: [
      [T("Quiz, best", "Quiz, record"), rc.quiz.best ? rc.quiz.best + (rc.quiz.deck ? " <small>" + esc(R.qs.name(rc.quiz.deck)) + "</small>" : "") : null],
      [T("Tiebreaks of the day won in a row", "Tiebreaks van de dag op rij gewonnen"), rc.tbRun || null],
      [T("Titles in The Draw", "Titels in het toernooi"), rc.titles ? rc.titles + " <small>" + ["hard", "clay", "grass"].filter(s => rc.by[s]).map(s => esc(R.L(R.rally.SURF[s].name)) + (rc.by[s] > 1 ? " ×" + rc.by[s] : "")).join(", ") + "</small>" : null],
      [T("Furthest in The Draw", "Verst in het toernooi"), rc.drawBest >= 0 && !rc.titles ? esc(R.L(R.drawR.ROUNDS[Math.min(6, rc.drawBest)])) : null],
      [T("Guess the player, fewest guesses", "Raad de speler, minste pogingen"), rc.guess || null],
      [T("Best win in Match point", "Beste zege in Matchpoint"), rc.win >= 0 ? esc(R.L(LV[rc.win])) : null],
      /* round 6 */
      [T("Tennis grids of the day filled", "Volle tennisrasters van de dag"), R.gridR && R.gridR.stats(p).full || null],
      [T("Top 10s: gold medals", "Top 10’s: gouden medailles"), R.listsR && (R.listsR.readAll()[p] || {}).golds || null],
      [T("Higher or Lower, best run", "Hoger of lager, beste reeks"), R.hiloR && R.hiloR.best(p).best || null],
      /* round 7 */
      [T("Higher or Lower with friends, won", "Hoger of lager met vrienden, gewonnen"), R.hiloR && R.hiloR.best(p).fw || null]
    ].filter(r => r[1] != null) };
  }

  /* STATS (the one-app round, the fourth tab; #stats is the phone's first player, BALL's, and #stats-<i> another on
     this phone): the facts, the records, the quiz per topic and the trophy shelf, moved here from Me and the table */
  function stats(el){
    const P = R.store.players, many = P.length > 1, k = +(location.hash.split("-")[1]);
    const p = Number.isInteger(k) && k >= 0 && k < P.length ? k : 0;
    const d = dailyCount(p), mw = wins(p), { rows } = records(p), decks = R.qs.decks;
    const topics = decks.map(dk => { const r = R.store.rec(p, "quiz:" + dk); return "<div><span>" + R.qs.name(dk) + "</span><b" + (r ? ' data-count="' + r.best + '">' + r.best : ">–") + '</b><i style="--p:' + (r ? Math.min(1, r.best / 1000).toFixed(3) : 0) + '"></i></div>'; }).join("");
    el.innerHTML = R.top() + '<h1 class="pt">' + T("Stats", "Statistieken") + "</h1>" +
      (many ? '<div class="chips hs-chips st-who" role="tablist">' + P.map((n, i) => '<a href="#stats-' + i + '" role="tab" aria-selected="' + (i === p) + '"' + (i === p ? ' class="on"' : "") + ">" + R.av(i) + esc(n) + "</a>").join("") + "</div>" : "") +
      '<div class="facts"><div><b data-count="' + mw.w + '">' + mw.w + "</b><span>" + T("matches won", "partijen gewonnen") + '</span></div><div><b data-count="' + d.ok + '">' + d.ok + "</b><span>" + T("daily questions right", "dagvragen goed") + '</span></div><div><b data-count="' + d.streak + '">' + d.streak + "</b><span>" + T("days in a row", "dagen op rij") + "</span></div></div>" +
      '<h2 class="sub-h">' + T("Records", "Records") + "</h2>" + (rows.length ? '<div class="recs">' + rows.map(r => "<div><span>" + r[0] + "</span><b>" + r[1] + "</b></div>").join("") + "</div>" :
        '<p class="hint">' + T("Play a game and your records show up here.", "Speel een spel en je records staan hier.") + "</p>") +
      (decks.length ? '<h2 class="sub-h">' + T("Quiz by topic", "Quiz per onderwerp") + '</h2><div class="decks-best hs-rows">' + topics + "</div>" : "") +
      '<h2 class="sub-h">' + T("Trophy shelf", "Prijzenkast") + "</h2>" + R.drawShelf(p);
    fx.stagger(el, ".st-who, .facts, .sub-h, .recs, .dr-shelf", 1);
    fx.stagger(el.querySelector(".decks-best"), null, 6);
    fx.counts(el, { delay: 200 });
    if(!decks.length) R.qs.load().then(() => { if(location.hash.slice(1).split("-")[0] === "stats" && R.qs.decks.length) stats(el); }).catch(() => {});
  }

  /* ME (the one-app round: the player, the friends and the court colour; the records moved to Stats). Inside BALL
     (v2) the level is BALL's, with RACKET's level name as a title under it, and the language and the sound are BALL's
     settings: one row opens them */
  function me(el){
    const P = R.store.players, lang = R.store.lang, court = R.store.court, many = P.length > 1, inBall = R.store.ballSettings, fbc = R.fb.counts();
    const L = R.prog.get(), BL = inBall && R.store.me === 0 ? R.ball.level : null, mine0 = R.store.fromBall;
    const lv = BL ? '<div class="lv-card hs-card bl-me"><i class="lv-ring">' + BL.n + "</i><span><small>" + T("Level ", "Niveau ") + BL.n + T(" in BALL", " in BALL") + "</small><b>" + esc(BL.title) + "</b>" +
        '<span class="lv-bar" aria-hidden="true"><i style="--p:' + BL.pct.toFixed(3) + '"></i></span>' +
        "<em>" + BL.xp + " XP · " + Math.max(0, BL.next - BL.cur) + T(" to level ", " tot niveau ") + (BL.n + 1) + '</em><em class="lv-title">' + T("Your tennis title: ", "Je tennistitel: ") + "<b>" + esc(L.name) + "</b></em></span></div>" :
      '<div class="lv-card hs-card"><i class="lv-ring">' + L.lv + "</i><span><small>" + T("Level ", "Niveau ") + L.lv + "</small><b>" + esc(L.name) + "</b>" +
        '<span class="lv-bar" aria-hidden="true"><i style="--p:' + Math.min(1, (L.xp - L.from) / Math.max(1, L.to - L.from)).toFixed(3) + '"></i></span>' +
        "<em>" + L.xp + " XP · " + (L.to - L.xp) + T(" to level ", " tot niveau ") + (L.lv + 1) + "</em></span></div>";
    el.innerHTML = R.top() + '<h1 class="pt">' + T("Me", "Ik") + "</h1>" + lv +
      '<div class="hs-rows me-stats"><a class="hs-row" href="#stats' + (R.store.me ? "-" + R.store.me : "") + '"><span>' + T("Your stats", "Je statistieken") + "<small>" + T("Records, the quiz per topic, the trophy shelf", "Records, de quiz per onderwerp, de prijzenkast") + "</small></span></a></div>" +
      (!many ? "" : '<h2 class="sub-h">' + T("Who’s playing?", "Wie speelt er?") + '</h2><div class="players">' +
      P.map((p, i) => '<button data-i="' + i + '"' + (i === R.store.me ? ' class="on"' : "") + ">" + R.av(i) + "<b>" + esc(p) + "</b><span>" + (i === R.store.me ? T("on court", "op de baan") : T("pick", "kies")) + "</span></button>").join("") +
      "</div>") +
      (inBall ? "" : '<h2 class="sub-h">' + T("Language", "Taal") +'</h2><div class="seg" id="lang"><button data-v="en"' + (lang === "en" ? ' class="on"' : "") + '>English</button><button data-v="nl"' + (lang === "nl" ? ' class="on"' : "") + ">Nederlands</button></div>") +
      '<h2 class="sub-h">' + T("Court colour", "Kleur van de baan") + '</h2><div class="chips hs-chips" id="court">' + ["hard", "clay", "grass"].map(c => '<button data-v="' + c + '"' + (c === court ? ' class="on"' : "") + '><i class="sw ' + c + '"></i>' + R.L(R.rally.SURF[c].name) + "</button>").join("") + "</div>" +
      '<h2 class="sub-h">' + (many ? T("Names", "Namen") : T("Your name", "Je naam")) + '</h2><div class="names">' +
      /* inside BALL your name is BALL's: shown, not changed here */
      P.map((p, i) => "<label>" + R.av(i) + '<input data-i="' + i + '" value="' + esc(p) + '" maxlength="' + (i === 0 && mine0 ? 20 : 14) + '" aria-label="' + T("Name player ", "Naam speler ") + (i + 1) + '"' + (i === 0 && mine0 ? " readonly" : "") + "></label>").join("") +
      "</div>" + (mine0 ? '<p class="hint bl-name">' + T("Your name comes from BALL.", "Je naam komt van BALL.") + "</p>" : "") +
      (P.length < R.store.MAX ? '<div id="addp"></div>' : "") + '<h2 class="sub-h">' + T("Settings", "Instellingen") + "</h2>" +
      (inBall ? '<div class="hs-rows bl-set"><button class="hs-row" id="ballset"><span>' + T("Language, sound and vibration", "Taal, geluid en trillen") + "<small>" + T("In BALL’s settings", "In de instellingen van BALL") + "</small></span></button></div>" :
        '<label class="toggle"><input type="checkbox" id="snd"' + (R.store.sound ? " checked" : "") + "><span>" + T("Sound", "Geluid") + "</span></label>") +
      '<label class="toggle"><input type="checkbox" id="vc"' + (R.store.voice ? " checked" : "") + "><span>" + T("The umpire speaks out loud", "De scheidsrechter spreekt hardop") + "</span></label>" +
      (inBall && !R.store.sound ? '<p class="hint bl-snd">' + T("BALL’s sound is off: turn it on in BALL’s settings to hear the umpire.", "Het geluid van BALL staat uit: zet het aan in de instellingen van BALL om de scheidsrechter te horen.") + "</p>" : "") +
      '<button class="ghostbtn hs-btn dark" id="utest">' + T("Test the umpire", "Test de scheidsrechter") + "<small>" + T("English, like on TV", "Engels, zoals op tv") + "</small></button>" +
      (!R.FEEDBACK ? "" : '<h2 class="sub-h">' + T("Question feedback", "Feedback op vragen") + '</h2><button class="ghostbtn hs-btn dark" id="fbcopy">' + T("Copy for Claude", "Kopieer voor Claude") + "<small>" + fbc.reports + T(" reported", " gemeld") + " · " + fbc.answers + T(" answers", " antwoorden") + "</small></button>") +
      '<p class="note dim photo-credit" id="pcred"></p><p class="note dim">RACKET</p>';
    /* the photographers, from app/photos/credits.json, each name a link to their photo on Unsplash */
    fetch("app/photos/credits.json").then(r => r.json()).then(c => {
      const p = el.querySelector("#pcred"); if(!p) return;
      const seen = {}, who = c.photos.filter(x => !seen[x.author] && (seen[x.author] = 1));
      p.innerHTML = T("Photos on Unsplash by ", "Foto’s op Unsplash van ") + who.map(x => '<a href="' + esc(x.photo) + '" target="_blank" rel="noopener">' + esc(x.author) + "</a>").join(", ") + ".";
    }).catch(() => {});
    fx.stagger(el, ".lv-card, .me-stats, .players > button, .sub-h, .seg, .chips, .names, .bl-set, .toggle, .ghostbtn", 1);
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
    el.querySelectorAll(".names input:not([readonly])").forEach(inp => inp.onchange = () => { R.store.rename(+inp.dataset.i, inp.value); again(); });
    const snd = el.querySelector("#snd");
    if(snd) snd.onchange = e => { R.store.setSound(e.target.checked); if(e.target.checked){ R.sfx.good(); fx.buzz(10); } else R.sfx.hush(); };
    const bs = el.querySelector("#ballset"); if(bs) bs.onclick = () => R.ball.open("settings");
    if(R.FEEDBACK) el.querySelector("#fbcopy").onclick = e => R.fb.copy(e.currentTarget);
    /* the voice needs the sound on: asking for it turns both on (inside BALL the sound is BALL's switch, so only the voice) */
    const voiceOn = () => {
      if(!inBall && !R.store.sound){ R.store.setSound(true); el.querySelector("#snd").checked = true; }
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
    const L = { play: T("Home", "Home"), table: T("Rankings", "Ranglijst"), stats: T("Stats", "Stats"), me: T("Me", "Ik") };
    tabs.querySelectorAll("a.hs-tab").forEach(a => a.querySelector("span").textContent = L[a.dataset.tab]);
    const go = tabs.querySelector(".r-play"); if(go && go.setAttribute) go.setAttribute("aria-label", T("Play", "Spelen"));
    document.documentElement.lang = R.store.lang;
    line();
  }
  /* the open tab's line under the open tab (five tabs and the raised Play are not the same width: measured) */
  function line(){
    const on = tabs.querySelector(".hs-tab.on");
    if(on && on.offsetWidth) tabs.style.setProperty("--x", (on.offsetLeft + on.offsetWidth / 2).toFixed(1) + "px");
  }
  window.addEventListener("resize", line);
  /* THE RAISED PLAY (as BALL's: the next of today's three): the next daily not played yet (the tiebreak, Guess the
     player, the grid, Match point of the day), then a match */
  function nextPlay(){
    try {
      const today = R.qs.today(), me = R.store.me;
      if(!R.tbToday().v) return "#tiebreak";
      const g = R.guessToday().v; if(!(g && g.done)) return "#guess";
      const gd = R.gridR ? R.gridR.get(today) : null; if(R.gridR && !(gd && gd.done)) return "#grid-day";
      if(!R.store.daily(today)[me]) return "#daily";
    } catch(e){}
    return "#match";
  }
  R.nextPlay = nextPlay;
  /* the court colour; a match paints its own surface while it runs */
  /* the phone's bar is the page's dark on every court: the glow under it does the colour */
  const THEME = { hard: "#0e1430", clay: "#0e1430", grass: "#0e1430" };
  function paint(surf){
    const c = surf || R.store.court;
    document.body.dataset.court = c;
    const m = document.querySelector('meta[name="theme-color"]'); if(m) m.content = THEME[c];
  }
  R.paint = paint;

  /* #match-friends opens Match point on A friend (app/match.js reads the address); #doubles is Match point's Doubles */
  const SCREENS = { play, table, stats, me, quiz: el => R.quiz(el), daily: el => R.daily(el), match: el => R.match(el), tiebreak: el => R.tiebreak(el), guess: el => R.guess(el), draw: el => R.draw(el),
    duel: el => R.duel(el), doubles: el => R.match(el, null, { doubles: true }), grid: el => R.grid(el), lists: el => R.lists(el), hilo: el => R.hilo(el) };
  const DEPTH = { play: 0, table: 1, stats: 2, me: 3, quiz: 4, daily: 4, match: 4, tiebreak: 4, guess: 4, draw: 4, duel: 4, doubles: 4, grid: 4, lists: 4, hilo: 4 };
  const TABS = ["play", "table", "stats", "me"];
  /* the routes BALL opens RACKET at (bridge v2), where they aren't RACKET's own already: #home, #stats, #daily, #guess
     and #tiebreak are */
  const BALL_ROUTES = { "#grid": "#grid-day" };
  let cleanup = null, last = null;
  function route(){
    /* BALL's user() again: a name, a language or a level that changed while RACKET was out of sight */
    R.ball.refresh();
    /* BALL opening RACKET at a route (v2): its names onto RACKET's (#grid is the grid of the day), and for BALL's
       player, the phone's first; RACKET's own moves are left alone */
    const fromBall = R.EMBED && R.ball.v2 && mine !== location.hash; mine = null;
    if(fromBall){
      const to = BALL_ROUTES[location.hash];
      if(R.store.me !== 0 && R.store.players.length > 1) R.store.setMe(0);
      if(to){ stay(to); return; }
    }
    let raw = location.hash.slice(1).split("-")[0] || "play";
    if(raw === "home") raw = "play";
    const name = R.store.needsName ? "hello" : SCREENS[raw] ? raw : "play", fn = name === "hello" ? hello : SCREENS[name];
    if(cleanup){ try { cleanup(); } catch(e){} cleanup = null; }
    if(shut) shut();   /* a sheet belongs to the screen it was opened on */
    const game = ["quiz", "daily", "match", "tiebreak", "guess", "draw", "duel", "doubles", "grid", "lists", "hilo", "hello"].includes(name);
    document.body.classList.toggle("in-game", game);
    paint();
    tabs.querySelectorAll("a.hs-tab").forEach(a => a.classList.toggle("on", a.dataset.tab === name));
    const ti = TABS.indexOf(name);
    if(ti >= 0) tabs.style.setProperty("--t", ti);
    line();
    const go = tabs.querySelector(".r-play"); if(go && go.setAttribute) go.setAttribute("href", nextPlay());
    const dir = last == null || last === name ? "n" : DEPTH[name] > DEPTH[last] ? "f" : DEPTH[name] < DEPTH[last] ? "b" : "n";
    app.className = "screen s-" + name;
    app.innerHTML = "";
    void app.offsetWidth;
    app.classList.add("enter-" + dir);
    last = name;
    cleanup = fn(app) || null;
    decorate();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  /* the daily card needs the bank (for nothing but the date); load it early */
  R.qs.load().catch(() => {});
  app.addEventListener("click", e => {
    if(!e.target.closest) return;
    if(e.target.closest(".toball")) toBall(e);
    /* back to BALL (v2): BALL keeps this frame, so a game left this way is still here on the way back */
    else if(e.target.closest(".bl-back")){ e.preventDefault(); R.sfx.tick && R.sfx.tick(); if(R.ball.on) R.ball.open("home"); else toBall(e); }
  });

  /* ---------- THE ONE-APP ROUND (bridge v2, inside BALL) ---------- */
  /* every game's title row gets BALL's ball on its left, before its own chevron (the games build their rows
     themselves, and again and again: this watches the screen and adds it where it is missing); every end screen gets
     BALL's level above its buttons, for the phone's first player (BALL's) */
  function decorate(){
    if(!R.ball.on) return;
    app.querySelectorAll(".g-top:not(.bl-on)").forEach(g => {
      g.classList.add("bl-on");
      const lead = document.createElement("div"); lead.className = "bl-lead";
      lead.innerHTML = R.backBall();
      const first = g.firstElementChild;
      g.insertBefore(lead, first);
      if(first) lead.appendChild(first);
    });
    if(R.ball.v2 && R.store.me === 0) app.querySelectorAll(".end-go:not(.bl-on)").forEach(x => { x.classList.add("bl-on"); const h = levelLine(); if(h) x.insertAdjacentHTML("beforebegin", h); });
  }
  if(R.ball.on && typeof MutationObserver !== "undefined") new MutationObserver(decorate).observe(app, { childList: true, subtree: true });
  /* BALL's level on an end screen: the level BALL gave back for this finish (with the XP it added), else BALL's level
     now; RACKET's level name as a title under it. BALL shows a level-up itself, over the frame */
  function levelLine(){
    /* the finish's own answer only on the screen it finished on (its address), and not from long ago */
    const lb = R.ball.last, last = lb && Date.now() - lb.t < 6e5 && lb.h === location.hash.split("-")[0] ? lb : null, L = (last && last.level) || R.ball.level;
    if(!L) return "";
    return '<div class="lv-card hs-card bl-lv' + (last && last.up ? " up" : "") + '" role="status"><i class="lv-ring">' + L.n + "</i><span><small>" +
      (last && last.up ? T("Level up in BALL", "Een niveau hoger in BALL") : T("Level ", "Niveau ") + L.n + T(" in BALL", " in BALL")) + "</small><b>" + esc(L.title) + "</b>" +
      '<span class="lv-bar" aria-hidden="true"><i style="--p:' + L.pct.toFixed(3) + '"></i></span>' +
      "<em>" + (last && last.xp ? "+" + last.xp + " XP · " : "") + T("Tennis title: ", "Tennistitel: ") + esc(R.prog.get(0).name) + "</em></span></div>";
  }
  R.levelLine = levelLine;
  /* a log's answer came (it can come later than the end screen): the line takes it */
  R.onBallLevel = () => app.querySelectorAll(".bl-lv").forEach(x => { const h = levelLine(); if(h) x.outerHTML = h; });

  /* BALL's summary of RACKET for its Me ("Your sports"): racket.summary { v, t, title, tiles }, on this phone only,
     written inside BALL on open, after every finish (app/ball.js) and when the language changes, in the language of
     the moment. The phone's first player */
  R.summary = () => {
    const p = 0, rc = R.prog.records(p), mw = wins(p), hl = R.hiloR ? R.hiloR.best(p).best : 0, none = T("Not played yet", "Nog niet gespeeld");
    let deck = ""; try { deck = rc.quiz.deck ? R.qs.name(rc.quiz.deck) : ""; } catch(e){}
    const tiles = [
      { label: T("Matches won", "Partijen gewonnen"), value: mw.w, sub: mw.n ? T("of ", "van ") + mw.n + T(" played", " gespeeld") : none },
      { label: T("Quiz, best", "Quiz, record"), value: rc.quiz.best || "–", sub: rc.quiz.best ? deck || T("of 1000", "van 1000") : none },
      { label: T("Tiebreak of the day", "Tiebreak van de dag"), value: rc.tbRun || "–", sub: T("won in a row, best", "op rij gewonnen, record") },
      { label: T("The Draw", "Het toernooi"), value: rc.titles ? rc.titles : rc.drawBest >= 0 ? R.L(R.drawR.ROUNDS[Math.min(6, rc.drawBest)]) : "–",
        sub: rc.titles ? (rc.titles === 1 ? T("title", "titel") : T("titles", "titels")) : rc.drawBest >= 0 ? T("furthest round", "verste ronde") : none },
      { label: T("Guess the player", "Raad de speler"), value: rc.guess || "–", sub: rc.guess ? T("fewest guesses", "minste pogingen") : none },
      { label: T("Higher or Lower", "Hoger of lager"), value: hl || "–", sub: hl ? T("best run", "beste reeks") : none }
    ];
    const v = { v: 1, t: Date.now(), title: R.prog.get(p).name, tiles };
    /* for BALL only: RACKET on its own writes nothing just by opening */
    if(R.ball.on) try { localStorage.setItem("racket.summary", JSON.stringify(v)); } catch(e){}
    return v;
  };

  /* BALL says its user() changed (the name, the language, the sound, the level), on every show of the frame and after
     any change: a tab draws itself again; a game carries on as it is (its next screen speaks the new language); the
     end screen's level line takes the new level */
  window.addEventListener("ballsport:user", e => {
    const d = e && e.detail;
    if(!R.ball.refresh(d && typeof d === "object" && +d.v >= 2 ? d : undefined)) return;
    labels(); try { R.summary(); } catch(err){}
    if(!R.store.sound && R.sfx.hush) R.sfx.hush();
    if(TABS.includes(last) || last === "hello"){ mine = location.hash; route(); }
    else R.onBallLevel();
  });

  /* a guest BALL has no name for, who gave RACKET one before: BALL takes it, so BALL and DART don't ask */
  if(R.ball.v2 && !R.ball.name && R.store.ownName) R.ball.setName(R.store.ownName);
  labels();
  route();
  try { R.summary(); } catch(e){}
  /* BALL's loader fades out once the first screen is painted */
  const paintedReady = () => R.ball.ready();
  if(typeof requestAnimationFrame === "function") requestAnimationFrame(() => requestAnimationFrame(paintedReady)); else setTimeout(paintedReady, 0);
})(window.RACKET);
