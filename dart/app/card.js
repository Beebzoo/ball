/* SHARE PICTURES (round 1, 5 Dec 2026): what a share sends besides its line of text. Drawn on a canvas in the house look
   (the page's navy, the two glows, Jost, the tile logo on top), 1080 × 1350, the shape a chat shows best.
     D.card.daily(o)  the daily throw: the board with your darts where they landed (nine numbered by visit, more as dots),
                      and the score. o = { title, n, how, out, darts, left, right, asked, hits: [[x, y, label], …] (board mm), day, streak }
     D.card.guess(o)  Guess the darter: the grid of tiles, no names. o = { day, rows: [["g","y","m",…],…], won, n, max, streak }
     D.card.match(o)  a match result: the two players, the legs, the verdict and a few figures.
                      o = { head, verdict, players: [{ name, legs, avg, n180, hiCo, co }], lost }
     D.card.palace(o) a Road to the Palace title (round 4): a gold cup, the field, and the road of seven rounds with the scores.
                      o = { field, name, day, rows: [{ round, vs, s: [for, against], sets }] }
     D.card.lists / timeline / nleng / friends (round 6): a Top 10s list (bars, no names), a Timeline go, a Netherlands v
                      England shoot-out, a game with friends (the pub quiz, Killer, Match for 3–4: a row a player)
     D.card.ready(make)  draws the picture now (make() → a Promise of it), so it is there by the tap: { blob, p }
     D.card.share(pic, text, btn, title, file)  from the tap. In BALL's frame through BALL's share, called at once (its
                      share sheet needs the tap); when BALL says no (the player closed the sheet) that's the end of it.
                      On its own: the phone's share with the picture, else the text, else the clipboard. */
(function(D){
  const T = D.T, W = 1080, H = 1350;
  /* the tile look: gold is the house's orange (an accent: a score, a winner, a label), medal the gold that stays gold (a cup,
     a medal, the darts on the board, Guess's close tile) */
  const COL = { page: "#0e1430", card: "#1a2450", ink: "#ffffff", dim: "#a3adcf", gold: "#ff6a26", medal: "#e9b84c", glowA: "#741b2f", glowB: "#10403a",
    black: "#16130f", cream: "#eadfc4", red: "#c8202f", green: "#14824a", wire: "#b9b3a6" };
  const UI = '"Jost", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const font = (w, px) => w + " " + px + "px " + UI;
  /* visit 1, 2, 3: white, gold, red (on the board: the throw's own colours) */
  const VISIT = ["#ffffff", "#e9b84c", "#ff5a66"];

  function canvas(){
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    x.fillStyle = COL.page; x.fillRect(0, 0, W, H);
    const glow = (cx, cy, r, col) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col + "cc"); g.addColorStop(1, col + "00"); x.fillStyle = g; x.fillRect(0, 0, W, H); };
    glow(W, 0, 900, COL.glowA); glow(0, H, 900, COL.glowB);
    return { c, x };
  }
  /* the logo, the lockup cut to its artwork (the tile and the word, 246.08 × 100): a picture, loaded once */
  const LOCKUP = "app/logo/dart-dark.svg", LOCKUP_AR = 246.08 / 100;
  let logoP = null, logoImg = null;
  const logoIn = () => logoP || (logoP = new Promise(res => {
    const im = new Image(); im.onload = () => { logoImg = im; res(); }; im.onerror = () => res(); im.src = LOCKUP;
  }));
  const fontsIn = () => Promise.all([document.fonts && document.fonts.load ? Promise.all([document.fonts.load(font(800, 60)), document.fonts.load(font(400, 30))]).catch(() => {}) : null, logoIn()]);
  const blob = c => new Promise(res => { try { c.toBlob(b => res(b), "image/png"); } catch(e){ res(null); } });
  function text(x, s, px, w, col, at, align){ x.font = font(w, px); x.fillStyle = col; x.textAlign = align || "left"; x.textBaseline = "alphabetic"; x.fillText(s, at[0], at[1]); }
  /* the top: the logo (the DART word until the picture is in), and what this is */
  function head(x, label){
    if(logoImg) x.drawImage(logoImg, 72, 60, 72 * LOCKUP_AR, 72);
    else text(x, "DART", 54, 800, COL.ink, [72, 120]);
    text(x, label.toUpperCase(), 28, 600, COL.gold, [72, 180]);
  }
  function foot(x, line){
    x.fillStyle = "rgba(255,255,255,.08)"; x.fillRect(72, H - 150, W - 144, 2);
    text(x, line, 30, 400, COL.dim, [72, H - 86]);
    text(x, "ballquiz.app", 30, 700, COL.ink, [W - 72, H - 86], "right");
  }

  /* the board, flat, in real millimetres (board.js's geometry), centred at cx, cy, s px a mm */
  function board(x, cx, cy, s){
    const B = D.board, R = B.R, ORDER = B.ORDER, rad = a => a * Math.PI / 180;
    x.save(); x.translate(cx, cy); x.scale(s, s);
    x.fillStyle = "#0d0b09"; x.beginPath(); x.arc(0, 0, R.edge, 0, 7); x.fill();
    const wedge = (r1, r2, a1, a2, fill) => { x.beginPath(); x.arc(0, 0, r2, rad(a1), rad(a2)); x.arc(0, 0, r1, rad(a2), rad(a1), true); x.closePath(); x.fillStyle = fill; x.fill(); };
    ORDER.forEach((n, i) => {
      const a1 = -99 + i * 18, a2 = a1 + 18, even = i % 2 === 0, single = even ? COL.black : COL.cream, ring = even ? COL.red : COL.green;
      wedge(R.outer, R.tIn, a1, a2, single); wedge(R.tIn, R.tOut, a1, a2, ring); wedge(R.tOut, R.dIn, a1, a2, single); wedge(R.dIn, R.dOut, a1, a2, ring);
      x.font = "700 24px Barlow, " + UI; x.fillStyle = "#f2ede2"; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText(String(n), 196 * Math.cos(rad(-90 + i * 18)), 196 * Math.sin(rad(-90 + i * 18)) + 1);
    });
    x.fillStyle = COL.green; x.beginPath(); x.arc(0, 0, R.outer, 0, 7); x.fill();
    x.fillStyle = COL.red; x.beginPath(); x.arc(0, 0, R.bull, 0, 7); x.fill();
    x.strokeStyle = COL.wire; x.globalAlpha = 0.7; x.lineWidth = 0.9;
    [R.bull, R.outer, R.tIn, R.tOut, R.dIn, R.dOut].forEach(r => { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); });
    x.globalAlpha = 1;
    x.restore();
  }

  async function daily(o){
    await fontsIn();
    const { c, x } = canvas();
    head(x, (o.title || T("Checkout of the day", "Checkout van de dag")) + (o.day ? " · " + o.day : ""));
    /* the number, and how it went */
    text(x, String(o.n), 150, 800, o.out ? COL.gold : COL.ink, [72, 340]);
    const how = o.how || (o.out ? T("Out in " + o.darts + " darts", "Uit in " + o.darts + " pijlen") : T("Not out · " + o.left + " left", "Niet uit · nog " + o.left));
    text(x, fit(x, how, 44, 700, W - 144), 44, 700, COL.ink, [72, 408]);
    /* the board, the darts on it numbered by visit */
    const cx = W / 2, cy = 770, s = 680 / 480;     /* the board (edge 226 mm) from 450 to 1090: clear of the key */
    board(x, cx, cy, s);
    /* more than nine darts (Bob's 27, the ladder): small dots, no numbers, no key */
    const many = (o.hits || []).length > 9;
    (o.hits || []).slice(0, many ? 63 : 9).forEach((h, i) => {
      if(!Array.isArray(h) || h[2] === "BO") return;
      if(many){ const px = cx + h[0] * s, py = cy + h[1] * s; x.beginPath(); x.arc(px, py, 11, 0, 7); x.fillStyle = "rgba(0,0,0,.55)"; x.fill(); x.beginPath(); x.arc(px, py, 8, 0, 7); x.fillStyle = COL.medal; x.fill(); return; }
      const px = cx + h[0] * s, py = cy + h[1] * s, v = Math.min(2, Math.floor(i / 3));
      x.beginPath(); x.arc(px, py, 19, 0, 7); x.fillStyle = "rgba(0,0,0,.55)"; x.fill();
      x.beginPath(); x.arc(px, py, 15, 0, 7); x.fillStyle = VISIT[v]; x.fill();
      x.font = font(800, 18); x.fillStyle = "#111"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(i + 1), px, py + 1);
    });
    /* a key for the dots: visit 1, 2, 3 */
    if(!many) [0, 1, 2].forEach(v => {
      const kx = 72 + v * 190, ky = 1150;
      x.beginPath(); x.arc(kx + 12, ky - 10, 12, 0, 7); x.fillStyle = VISIT[v]; x.fill();
      text(x, T("Visit ", "Beurt ") + (v + 1), 28, 400, COL.dim, [kx + 34, ky]);
    });
    foot(x, (o.asked ? o.right + "/" + o.asked + T(" right", " goed") : "") + (o.streak ? (o.asked ? " · " : "") + T("streak ", "reeks ") + o.streak : ""));
    return blob(c);
  }

  async function guess(o){
    await fontsIn();
    const { c, x } = canvas();
    head(x, T("Guess the darter", "Raad de darter") + (o.day ? " · " + o.day : ""));
    text(x, o.won ? T("Found in " + o.n + "/" + o.max, "Gevonden in " + o.n + "/" + o.max) : "X/" + o.max, 110, 800, o.won ? COL.gold : COL.ink, [72, 330]);
    /* the tiles, one row a guess: green a match, gold close, dark a miss */
    const COLS = { g: "#2f9e5b", y: COL.medal, m: "#2a3566" }, rows = o.rows || [], cols = (rows[0] || []).length || 5, gap = 18;
    const size = Math.min(130, Math.floor((W - 144 - gap * (cols - 1)) / cols)), left = (W - (size * cols + gap * (cols - 1))) / 2;
    for(let r = 0; r < o.max; r++) for(let k = 0; k < cols; k++){
      const b = rows[r] && rows[r][k];
      x.fillStyle = b ? COLS[b] : "rgba(255,255,255,.06)";
      roundRect(x, left + k * (size + gap), 420 + r * (size * 0.72 + gap), size, size * 0.72, 16); x.fill();
    }
    foot(x, o.streak ? T("streak ", "reeks ") + o.streak : "");
    return blob(c);
  }

  async function match(o){
    await fontsIn();
    const { c, x } = canvas();
    head(x, o.head || "501 Match");
    const [a, b] = o.players;
    /* the two names and the legs, big */
    const name = (p, y, win) => { text(x, fit(x, p.name, 64, 800, W - 300), 64, 800, win ? COL.ink : COL.dim, [72, y]); text(x, String(p.legs), 120, 800, win ? COL.gold : COL.dim, [W - 72, y + 18], "right"); };
    const aw = a.legs >= b.legs;
    name(a, 360, aw); x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(72, 420, W - 144, 2); name(b, 530, !aw);
    text(x, o.verdict, 46, 700, COL.ink, [72, 680]);
    /* the figures: one row each, the two players side by side */
    const rows = [[T("Average", "Gemiddelde"), p => p.avg ? p.avg.toFixed(1) : "–"], ["180s", p => String(p.n180 || 0)], [T("Highest checkout", "Hoogste finish"), p => p.hiCo ? String(p.hiCo) : "–"], [T("Checkout %", "Finish %"), p => p.co == null ? "–" : p.co + "%"]];
    let y = 800;
    text(x, fit(x, a.name, 30, 600, 220), 30, 600, COL.dim, [W - 330, y - 74], "right"); text(x, fit(x, b.name, 30, 600, 220), 30, 600, COL.dim, [W - 104, y - 74], "right");
    rows.forEach(([l, f]) => {
      x.fillStyle = COL.card; roundRect(x, 72, y - 56, W - 144, 84, 18); x.fill();
      text(x, l, 34, 400, COL.dim, [104, y]);
      text(x, f(a), 40, 800, COL.ink, [W - 330, y + 2], "right"); text(x, f(b), 40, 800, COL.ink, [W - 104, y + 2], "right");
      y += 104;
    });
    foot(x, o.foot || "");
    return blob(c);
  }
  /* a cup, drawn: the bowl, the handles, the stem and the foot, in gold, centred at cx, top at y, w wide */
  function cup(x, cx, y, w){
    const s = w / 24;
    x.save(); x.translate(cx - 12 * s, y); x.scale(s, s);
    x.strokeStyle = COL.medal; x.lineWidth = 1.7; x.lineCap = "round"; x.lineJoin = "round";
    x.shadowColor = "rgba(233,184,76,.55)"; x.shadowBlur = 30 / s;
    /* the same cup as the page's (palace.js), as a path */
    if(typeof Path2D === "function") x.stroke(new Path2D("M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11"));
    x.restore();
  }
  async function palace(o){
    await fontsIn();
    const { c, x } = canvas();
    head(x, T("Road to the Palace", "Op weg naar het Paleis"));
    cup(x, W / 2, 210, 230);
    text(x, T("Champion", "Kampioen"), 84, 800, COL.ink, [W / 2, 590], "center");
    text(x, fit(x, (o.name ? o.name + " · " : "") + o.field, 36, 600, W - 160), 36, 600, COL.gold, [W / 2, 644], "center");
    /* the road: a row a round, the score on the right */
    let y = 730;
    (o.rows || []).forEach(r => {
      x.fillStyle = COL.card; roundRect(x, 72, y - 44, W - 144, 64, 14); x.fill();
      text(x, fit(x, r.round, 28, 600, 330), 28, 600, COL.dim, [100, y]);
      text(x, fit(x, r.vs, 30, 700, 380), 30, 700, COL.ink, [440, y]);
      text(x, r.s ? r.s[0] + "–" + r.s[1] + (r.sets ? T(" sets", " sets") : "") : "–", 32, 800, COL.gold, [W - 100, y + 1], "right");
      y += 74;
    });
    foot(x, o.day || "");
    return blob(c);
  }
  /* ---------- round 6: Top 10s, the Timeline, Netherlands v England, and the games with friends ---------- */
  const MEDAL = { gold: COL.medal, silver: "#c9ccd3", bronze: "#c98a4b" };
  /* a Top 10s list: the score and a bar a place, gold where you named it (no names: a friend can still play it) */
  async function lists(o){
    await fontsIn();
    const { c, x } = canvas();
    head(x, T("Top 10s", "Top 10’s"));
    const words = fit(x, o.title, 52, 800, W - 144);
    text(x, words, 52, 800, COL.ink, [72, 290]);
    text(x, o.f + "/" + o.n, 150, 800, o.medal ? MEDAL[o.medal] : COL.ink, [72, 470]);
    if(o.medal) text(x, o.medalName, 46, 700, MEDAL[o.medal], [W - 72, 470], "right");
    const rows = o.found || [], n = rows.length, cols = n > 14 ? 2 : 1, per = Math.ceil(n / cols), gap = 12, h = Math.min(42, Math.floor((H - 260 - 560 - gap * per) / per) + 0);
    const w = (W - 144 - (cols - 1) * 24) / cols;
    rows.forEach((f, i) => {
      const col = Math.floor(i / per), r = i % per, l = 72 + col * (w + 24), t = 560 + r * (h + gap);
      x.fillStyle = f ? COL.gold : "rgba(255,255,255,.08)"; roundRect(x, l, t, w, h, 10); x.fill();
    });
    foot(x, o.name || "");
    return blob(c);
  }
  /* the Timeline: right and wrong in the order placed, as a row of tiles */
  async function timeline(o){
    await fontsIn();
    const { c, x } = canvas();
    head(x, T("Timeline", "Tijdlijn") + (o.day ? " · " + o.day : ""));
    text(x, o.mode === "day" ? o.right + "/" + o.max : String(o.right), 170, 800, COL.gold, [72, 420]);
    text(x, o.mode === "day" ? T("today’s ten in order", "van de tien van vandaag op volgorde") : T("cards in order", "kaarten op volgorde"), 40, 600, COL.ink, [72, 490]);
    const m = o.marks || [], per = 8, size = Math.min(100, Math.floor((W - 144 - 7 * 16) / per));
    m.slice(0, 40).forEach((ok, i) => {
      const l = 72 + (i % per) * (size + 16), t = 580 + Math.floor(i / per) * (size + 16);
      x.fillStyle = ok ? "#2f9e5b" : "#c8202f"; roundRect(x, l, t, size, size, 14); x.fill();
    });
    foot(x, o.best ? T("best run ", "beste run ") + o.best : "");
    return blob(c);
  }
  /* Netherlands v England: the two sides, the score, the shoot-out's marks */
  async function nleng(o){
    await fontsIn();
    const { c, x } = canvas();
    head(x, T("Netherlands v England", "Nederland – Engeland"));
    const flagAt = (code, cx, cy, r) => {
      x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
      if(code === "NED"){ x.fillStyle = "#f36c21"; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
      else { x.fillStyle = "#ffffff"; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); x.fillStyle = "#c8202f"; x.fillRect(cx - r, cy - r * .2, 2 * r, r * .4); x.fillRect(cx - r * .2, cy - r, r * .4, 2 * r); }
      x.restore();
    };
    [0, 1].forEach(k => {
      const y = 330 + k * 300;
      flagAt(o.codes[k], 130, y, 58);
      text(x, fit(x, o.sides[k], 60, 800, 560), 60, 800, COL.ink, [220, y - 4]);
      text(x, fit(x, o.names[k], 32, 400, 560), 32, 400, COL.dim, [220, y + 44]);
      text(x, String(o.sc[k]), 150, 800, o.sc[k] >= o.sc[1 - k] ? COL.gold : COL.dim, [W - 72, y + 50], "right");
      (o.marks[k] || []).slice(0, 10).forEach((ok, i) => { x.fillStyle = ok ? "#2f9e5b" : "rgba(255,255,255,.14)"; x.beginPath(); x.arc(240 + i * 60, y + 120, 20, 0, 7); x.fill(); });
    });
    text(x, fit(x, o.verdict, 44, 700, W - 144), 44, 700, COL.ink, [72, 1060]);
    foot(x, "");
    return blob(c);
  }
  /* a game with friends (the pub quiz, Killer, Match for 3–4): the winner, then a row a player, the phone's owner marked */
  async function friends(o){
    await fontsIn();
    const { c, x } = canvas();
    head(x, o.head);
    text(x, fit(x, o.verdict, 58, 800, W - 144), 58, 800, COL.ink, [72, 300]);
    if(o.sub) text(x, fit(x, o.sub, 34, 600, W - 144), 34, 600, COL.gold, [72, 356]);
    let y = 470;
    (o.rows || []).slice(0, 8).forEach(r => {
      x.fillStyle = r.me ? "rgba(233,184,76,.18)" : COL.card; roundRect(x, 72, y - 52, W - 144, 80, 18); x.fill();
      text(x, String(r.pos), 38, 800, r.pos === 1 ? COL.gold : COL.dim, [112, y + 2], "center");
      text(x, fit(x, r.name, 38, 700, 560), 38, 700, COL.ink, [170, y + 2]);
      text(x, String(r.val), 40, 800, COL.ink, [W - 104, y + 2], "right");
      y += 98;
    });
    foot(x, o.foot || "");
    return blob(c);
  }
  function roundRect(x, l, t, w, h, r){ x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
  /* a long name gets an ellipsis, so it never runs into the legs */
  function fit(x, s, px, w, max){ x.font = font(w, px); s = String(s || ""); if(x.measureText(s).width <= max) return s; while(s.length > 1 && x.measureText(s + "…").width > max) s = s.slice(0, -1); return s + "…"; }

  function ready(make){
    const h = { blob: null };
    h.p = Promise.resolve().then(make).then(b => (h.blob = b || null), () => null);
    return h;
  }
  /* the link under a share in BALL: BALL opens DART (?go=dart), at the game when a friend can play the same one (&r=):
     today's daily, Guess the darter, a Top 10, the Timeline, the duel, the Road to the Palace. A match: DART's home */
  const ROUTE = { daily: "daily", guess: "guess", lists: "lists", timeline: "timeline", nleng: "nleng", palace: "palace" };
  const shareUrl = file => { const g = (/^dart-([a-z]+)\.png$/.exec(file || "") || [])[1]; return "https://ballquiz.app/?go=dart" + (ROUTE[g] ? "&r=" + ROUTE[g] : ""); };
  /* resolves "ball", "picture", "text", "copied", "cancelled" or "none" (and says so on the button) */
  function share(pic, line, btn, title, file){
    const say = s => { if(btn) btn.textContent = s; };
    file = file || "dart.png";
    /* BALL: straight from the tap, no await before it. A picture still being drawn goes without it */
    if(D.ball.has("share")) return D.ball.share({ title: title || "DART", text: line, url: shareUrl(file), blob: pic && pic.blob || null, file })
      .then(ok => (ok ? "ball" : "cancelled"));
    return (async () => {
      const blob = pic ? pic.blob || await pic.p : null;
      try {
        const f = blob && typeof File === "function" ? new File([blob], file, { type: "image/png" }) : null;
        if(f && navigator.canShare && navigator.canShare({ files: [f] })){ await navigator.share({ files: [f], text: line }); return "picture"; }
        if(navigator.share){ await navigator.share({ text: line }); return "text"; }
      } catch(e){ if(e && e.name === "AbortError") return "cancelled"; }
      try { await navigator.clipboard.writeText(line); say(T("Copied", "Gekopieerd")); if(D.fx) D.fx.buzz(10); return "copied"; }
      catch(e){ say(T("Copy the line above", "Kopieer de regel hierboven")); return "none"; }
    })();
  }

  D.card = { daily, guess, match, palace, lists, timeline, nleng, friends, ready, share, shareUrl, W, H };
})(window.DART);
