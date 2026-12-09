/* Share pictures: a card drawn on a canvas, 1080 x 1350 (a phone's portrait post), in the house look: the page's navy,
   the court's glow at the top, RACKET's logo (the tile and the word), ball yellow as the one accent. Two of them:
     R.share.daily(v, date)   Match point of the day: won or saved, the seconds, the streak, the last 14 days.
                              Never the question or its answer, so it spoils nothing.
     R.share.match(m)         a match: both players, the score line, three stats, the level beaten.
     R.share.draw(run, n)     The Draw: CHAMPION (a cup in the surface's colour) or the round it ended, the seven rounds
                              with each opponent and line, the titles on the shelf.
   Inside BALL the picture goes through BALL's share (app/ball.js); on its own, the phone's share sheet with the file,
   else the picture is saved as a download. */
(function(R){
  const T = R.T, W = 1080, H = 1350;
  const C = { page: "#0e1430", card: "#1a2450", ink: "#ffffff", dim: "#a3adcf", mark: "#e4f53c", pos: "#4cb86b", neg: "#e8776c", line: "rgba(255,255,255,.14)" };
  /* the glows as house.css mixes them into the page (55% and 30%), and the court's own colour */
  const GLOW = { hard: ["#1a4284", "#152d5e", "#2467c8"], clay: ["#784338", "#482e34", "#cf6a3e"], grass: ["#295838", "#1d3934", "#3f8f3f"] };
  const UI = '"Jost", system-ui, sans-serif', NUM = '"Barlow Condensed", "Jost", sans-serif';
  /* the logo, cut to its artwork (311.24 x 100): a picture, loaded with the fonts */
  const LOCKUP_AR = 311.24 / 100;
  let logoP = null, logoImg = null;
  const logoIn = () => logoP || (logoP = new Promise(res => {
    if(typeof Image === "undefined") return res();
    const im = new Image(); im.onload = () => { logoImg = im; res(); }; im.onerror = () => res(); im.src = (R.LOCKUP || "app/brand/racket-dark.svg");
  }));
  /* the site the card points to */
  const SITE = "ballquiz.app";

  async function fonts(){
    const logo = logoIn();
    if(typeof document === "undefined" || !document.fonts) return logo;
    try { await Promise.all(["900 60px Jost", "800 60px Jost", "700 60px Jost", "700 60px \"Barlow Condensed\""].map(f => document.fonts.load(f)).concat(logo)); } catch(e){}
  }
  function canvas(){ const c = document.createElement("canvas"); c.width = W; c.height = H; return c; }
  function font(g, weight, size, fam, wide){ g.font = weight + " " + size + "px " + (fam || UI); try { g.fontStretch = wide ? "semi-expanded" : "normal"; } catch(e){} }
  /* text that fits: smaller until it does */
  function fit(g, text, weight, size, max, fam, wide){
    let s = size; font(g, weight, s, fam, wide);
    while(s > 18 && g.measureText(text).width > max){ s -= 2; font(g, weight, s, fam, wide); }
    return s;
  }
  function round(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function ball(g, x, y, r){
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, "#fbffd6"); gr.addColorStop(0.45, "#e4f53c"); gr.addColorStop(1, "#95a410");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
    g.strokeStyle = "#fffdec"; g.lineWidth = r * 0.09; g.lineCap = "round";
    g.beginPath(); g.moveTo(x - r * 0.8, y - r * 0.85); g.bezierCurveTo(x - r * 0.2, y - r * 0.4, x - r * 0.2, y + r * 0.4, x - r * 0.8, y + r * 0.85);
    g.moveTo(x + r * 0.8, y - r * 0.85); g.bezierCurveTo(x + r * 0.2, y - r * 0.4, x + r * 0.2, y + r * 0.4, x + r * 0.8, y + r * 0.85); g.stroke();
    g.restore();
  }
  /* the page, the glow, a court in faint chalk at the foot, RACKET at the top and the site at the foot */
  /* top: where the chalk court starts; the card's last line sits just above it */
  function base(g, surf, label, top){
    const S = GLOW[surf] || GLOW.hard;
    g.fillStyle = C.page; g.fillRect(0, 0, W, H);
    let r = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.95); r.addColorStop(0, S[0]); r.addColorStop(1, "rgba(14,20,48,0)"); g.fillStyle = r; g.fillRect(0, 0, W, H * 0.75);
    r = g.createRadialGradient(W, 0, 0, W, 0, W * 0.9); r.addColorStop(0, S[1]); r.addColorStop(1, "rgba(14,20,48,0)"); g.fillStyle = r; g.fillRect(0, 0, W, H * 0.75);
    /* the court from behind the baseline: a trapezoid, its service line and centre line */
    g.save(); g.globalAlpha = 0.5; g.strokeStyle = C.line; g.lineWidth = 4;
    const bot = H + 40, P = (u, v) => [W / 2 + u * (380 + v * 360), top + v * (bot - top)];
    const ln = (a, b) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
    ln(P(-1, 0), P(1, 0)); ln(P(-1, 0), P(-1, 1)); ln(P(1, 0), P(1, 1)); ln(P(-0.78, 0), P(-0.78, 1)); ln(P(0.78, 0), P(0.78, 1));
    ln(P(-0.78, 0.45), P(0.78, 0.45)); ln(P(0, 0.45), P(0, 1));
    g.restore();
    if(logoImg) g.drawImage(logoImg, 64, 114 - 32, 64 * LOCKUP_AR, 64);
    else { ball(g, 100, 112, 34); g.fillStyle = C.ink; font(g, 900, 54, UI, true); g.textBaseline = "middle"; g.textAlign = "left"; g.fillText("RACKET", 150, 114); }
    g.textBaseline = "middle";
    g.fillStyle = C.dim; font(g, 700, 30, UI); g.textAlign = "right"; g.fillText(SITE, W - 64, 114);
    g.textAlign = "left"; g.fillStyle = C.mark; fit(g, label.toUpperCase(), 800, 34, W - 128, UI, true); g.fillText(label.toUpperCase(), 64, 230);
  }
  /* a stat tile: the number big, the words under it */
  function tile(g, x, y, w, h, num, words, col){
    g.fillStyle = "rgba(26,36,80,.92)"; round(g, x, y, w, h, 22); g.fill();
    g.fillStyle = col || C.ink; g.textAlign = "center"; g.textBaseline = "alphabetic"; font(g, 700, 104, NUM); g.fillText(String(num), x + w / 2, y + h * 0.6);
    g.fillStyle = C.dim; fit(g, words, 700, 30, w - 30); g.fillText(words, x + w / 2, y + h * 0.84);
  }
  function blob(c){ return new Promise(res => { try { c.toBlob(b => res(b), "image/png"); } catch(e){ res(null); } }); }

  /* ---------- Match point of the day ---------- */
  async function dailyCard(v, date){
    await fonts();
    const c = canvas(), g = c.getContext("2d"), me = R.store.me, d = R.dailyCount(me);
    const day = new Date(date + "T12:00:00").toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "long" });
    base(g, R.store.court, T("Match point of the day", "Matchpoint van de dag") + " · " + day, 1150);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    g.fillStyle = v.ok ? C.mark : C.neg;
    const big = v.ok ? T("MATCH WON", "GEWONNEN") : T("SAVED", "WEGGEWERKT");
    fit(g, big, 700, 230, W - 128, NUM); g.fillText(big, 60, 470);
    g.fillStyle = C.ink; font(g, 800, 46, UI, true);
    g.fillText(v.ok ? T("Won it in ", "Afgemaakt in ") + (v.ms / 1000).toFixed(1) + T(" seconds", " seconden") : T("The opponent saved it", "De tegenstander werkte het weg"), 64, 560);
    g.fillStyle = C.dim; font(g, 700, 34, UI); g.fillText(T("One hard question. One shot. 20 seconds.", "Eén moeilijke vraag. Eén kans. 20 seconden."), 64, 616);
    const tw = (W - 128 - 24) / 2;
    tile(g, 64, 676, tw, 220, d.streak, d.streak === 1 ? T("day in a row", "dag op rij") : T("days in a row", "dagen op rij"), d.streak ? C.mark : C.ink);
    tile(g, 64 + tw + 24, 676, tw, 220, d.ok, d.ok === 1 ? T("day right", "dag goed") : T("days right", "dagen goed"));
    /* the last fourteen days, oldest first: right, saved, or not played */
    const all = R.store.dailyAll, n = 14, gap = (W - 128) / n, y = 960;
    g.fillStyle = C.dim; font(g, 700, 28, UI); g.textAlign = "left"; g.fillText(T("The last 14 days", "De laatste 14 dagen"), 64, y - 26);
    const t = new Date(date + "T12:00:00");
    for(let i = 0; i < n; i++){
      const k = new Date(t); k.setDate(t.getDate() - (n - 1 - i));
      const key = k.getFullYear() + "-" + String(k.getMonth() + 1).padStart(2, "0") + "-" + String(k.getDate()).padStart(2, "0"), x = all[key] && all[key][me];
      g.beginPath(); g.arc(64 + gap * i + gap / 2, y + 30, 24, 0, Math.PI * 2);
      if(x){ g.fillStyle = x.ok ? C.pos : C.neg; g.fill(); } else { g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 4; g.stroke(); }
    }
    g.fillStyle = C.ink; font(g, 800, 40, UI, true); g.textAlign = "center"; g.fillText(T("Can you win today’s?", "Win jij die van vandaag?"), W / 2, 1098);
    return c;
  }

  /* ---------- Tiebreak of the day: the line, the opponent, a square a point, the streak. Never a question ---------- */
  async function tiebreakCard(v, date){
    await fonts();
    const c = canvas(), g = c.getContext("2d"), O = R.rally.opp(v.opp), S = R.tb.stats(R.store.me), [a, b] = R.tb.score(v);
    const day = new Date(date + "T12:00:00").toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "long" });
    base(g, v.surf, T("Tiebreak of the day", "Tiebreak van de dag") + " · " + day, 1150);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    const won = v.w === 0, big = v.w == null ? T("LEFT", "WEGGELOPEN") + " " + a + "–" + b : (won ? T("WON ", "GEWONNEN ") : T("LOST ", "VERLOREN ")) + v.line;
    g.fillStyle = won ? C.mark : C.neg; fit(g, big, 700, 200, W - 128, NUM); g.fillText(big, 60, 450);
    g.fillStyle = C.ink; fit(g, T("against ", "tegen ") + O.name, 800, 46, W - 128, UI, true); g.fillText(T("against ", "tegen ") + O.name, 64, 535);
    g.fillStyle = C.dim; font(g, 700, 34, UI); g.fillText(R.L(R.rally.LEVELS[O.lvl]) + " · " + R.L(R.rally.SURF[v.surf].name) + " · " + T("first to 5", "eerste tot 5"), 64, 590);
    /* the points, in order: a square each, green won, the ball for your ace, dark lost */
    const n = Math.max(1, v.pts.length), size = Math.min(92, Math.floor((W - 128 - (n - 1) * 12) / n)), y = 650;
    v.pts.split("").forEach((p, i) => {
      const x = 64 + i * (size + 12);
      if(p === "A") ball(g, x + size / 2, y + size / 2, size / 2);
      else { g.fillStyle = p === "L" ? "rgba(255,255,255,.16)" : C.pos; round(g, x, y, size, size, 14); g.fill(); }
    });
    const tw = (W - 128 - 24) / 2;
    tile(g, 64, 800, tw, 220, S.streak, S.streak === 1 ? T("day in a row", "dag op rij") : T("days in a row", "dagen op rij"), S.streak ? C.mark : C.ink);
    tile(g, 64 + tw + 24, 800, tw, 220, S.won + "/" + S.played, T("tiebreaks won", "tiebreaks gewonnen"));
    g.fillStyle = C.ink; font(g, 800, 40, UI, true); g.textAlign = "center"; g.fillText(T("The same points for everyone. Your go?", "Voor iedereen dezelfde punten. Jij?"), W / 2, 1098);
    return c;
  }
  /* ---------- Guess the player: found in n, the grid of tiles, the streak. Never the name ---------- */
  async function guessCard(v, date, rows){
    await fonts();
    const c = canvas(), g = c.getContext("2d"), S = R.gp.stats(R.store.me);
    const day = new Date(date + "T12:00:00").toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "long" });
    base(g, R.store.court, T("Guess the player", "Raad de speler") + " · " + day, 1180);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    const big = v.won ? T("FOUND IN ", "GEVONDEN IN ") + v.g.length : T("NOT TODAY", "NIET VANDAAG");
    g.fillStyle = v.won ? C.mark : C.neg; fit(g, big, 700, 190, W - 128, NUM); g.fillText(big, 60, 420);
    g.fillStyle = C.dim; fit(g, T("Nation, hand, backhand, born, best rank, majors", "Land, hand, backhand, geboren, hoogst, majors"), 700, 34, W - 128); g.fillText(T("Nation, hand, backhand, born, best rank, majors", "Land, hand, backhand, geboren, hoogst, majors"), 64, 480);
    /* a row a guess, six squares: green the same, gold close, dark not; an outline for a guess not used */
    const cell = 64, gap = 12, x0 = (W - (6 * cell + 5 * gap)) / 2, col = { ok: C.pos, near: "#e7b93c", miss: "rgba(255,255,255,.16)" };
    for(let r = 0; r < 6; r++) for(let k = 0; k < 6; k++){
      const x = x0 + k * (cell + gap), y = 530 + r * (cell + gap), b = rows[r] && rows[r][k];
      round(g, x, y, cell, cell, 12);
      if(b){ g.fillStyle = col[b]; g.fill(); } else { g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 3; g.stroke(); }
    }
    const tw = (W - 128 - 24) / 2;
    tile(g, 64, 990, tw, 150, S.streak, S.streak === 1 ? T("day in a row", "dag op rij") : T("days in a row", "dagen op rij"), S.streak ? C.mark : C.ink);
    tile(g, 64 + tw + 24, 990, tw, 150, S.won + "/" + S.played, T("found", "gevonden"));
    return c;
  }

  /* ---------- The Draw: a title, or the round it ended; the seven rounds; the shelf ---------- */
  const CUPCOL = { hard: "#4f8fe8", clay: "#e0773f", grass: "#4cb86b" };
  function cup(g, x, y, s, col){
    g.save(); g.translate(x, y); g.scale(s / 24, s / 24);
    g.strokeStyle = col; g.lineWidth = 2; g.lineCap = "round"; g.lineJoin = "round";
    g.fillStyle = col;
    g.beginPath(); g.moveTo(7, 4); g.lineTo(17, 4); g.lineTo(17, 9); g.arc(12, 9, 5, 0, Math.PI); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(8, 21); g.lineTo(16, 21); g.moveTo(12, 17); g.lineTo(12, 21);
    g.moveTo(7, 6); g.lineTo(4.5, 6); g.lineTo(4.5, 7.5); g.quadraticCurveTo(4.5, 11, 8, 11);
    g.moveTo(17, 6); g.lineTo(19.5, 6); g.lineTo(19.5, 7.5); g.quadraticCurveTo(19.5, 11, 16, 11); g.stroke();
    g.restore();
  }
  async function drawCard(run, titles){
    await fonts();
    const c = canvas(), g = c.getContext("2d"), RD = R.drawR, title = run.done === "title", k = Math.max(0, run.res.length - 1);
    const surf = R.L(R.rally.SURF[run.surf].name);
    base(g, run.surf, T("The Draw", "Het toernooi") + " · " + surf + " · " + R.L(RD.TIERS[run.tier].n), 1200);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    if(title) cup(g, W - 64 - 170, 268, 170, CUPCOL[run.surf] || C.mark);
    const big = title ? T("CHAMPION", "KAMPIOEN") : R.L(RD.ROUNDS[k]).toUpperCase();
    g.fillStyle = title ? C.mark : C.neg; fit(g, big, 700, 190, title ? W - 128 - 190 : W - 128, NUM); g.fillText(big, 60, 420);
    const sub = title ? T("on ", "op ") + surf.toLowerCase() + T(": seven rounds, seven wins", ": zeven rondes, zeven zeges") : T("Out in the ", "Uitgeschakeld in de ") + R.L(RD.ROUNDS[k]).toLowerCase();
    g.fillStyle = C.ink; fit(g, sub, 800, 46, W - 128, UI, true); g.fillText(sub, 64, 494);
    /* the seven rounds: the round, the opponent, the line from your side */
    const flags = await Promise.all(run.opps.map(id => flagImg(R.rally.opp(id).flag)));
    run.opps.forEach((id, i) => {
      const o = R.rally.opp(id), r = run.res[i], y = 560 + i * 78;
      g.fillStyle = r ? "rgba(43,44,48,.92)" : "rgba(43,44,48,.45)"; round(g, 64, y, W - 128, 66, 16); g.fill();
      g.fillStyle = C.dim; font(g, 700, 30, NUM); g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(R.L(RD.SHORT[i]), 88, y + 34);
      if(flags[i]){ g.save(); g.globalAlpha = r ? 1 : 0.45; g.drawImage(flags[i], 150, y + 18, 45, 30); g.restore(); }
      g.fillStyle = r ? C.ink : C.dim; fit(g, o.name, 700, 32, 520, UI); g.fillText(o.name, 214, y + 34);
      if(r){ g.textAlign = "right"; g.fillStyle = r.w === 0 ? C.pos : C.neg; font(g, 700, 36, NUM); g.fillText((r.w === 0 ? "✓ " : "✗ ") + r.line, W - 88, y + 34); }
    });
    g.textBaseline = "alphabetic"; g.textAlign = "center"; g.fillStyle = C.ink; font(g, 800, 40, UI, true);
    g.fillText(title ? (titles > 1 ? titles + T(" titles on the shelf", " titels in de kast") : T("The first title on the shelf", "De eerste titel in de kast")) : T("Can you go further?", "Kom jij verder?"), W / 2, 1160);
    return c;
  }

  /* ---------- a match ---------- */
  function flagImg(code){
    return new Promise(res => {
      const svg = R.flag(code); if(!svg || typeof Image === "undefined") return res(null);
      const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null);
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40" '));
    });
  }
  /* m: { players: [{ name, col, flag?, initial? }, …], w, line, surf, fmtName, level (beaten computer's level name, or null), friend, stats: [[label, a, b], …] } */
  async function matchCard(m){
    await fonts();
    const c = canvas(), g = c.getContext("2d");
    base(g, m.surf, T("Match report", "Verslag") + " · " + m.surfName + " · " + m.fmtName, 1240);
    const flags = await Promise.all(m.players.map(p => p.flag ? flagImg(p.flag) : null));
    /* the two players: a disc in their colour (a flag for the computer), the name, the winner marked with the ball */
    m.players.forEach((p, i) => {
      const y = 330 + i * 130;
      g.fillStyle = p.col; g.beginPath(); g.arc(110, y, 46, 0, Math.PI * 2); g.fill();
      if(flags[i]){ g.save(); g.beginPath(); g.arc(110, y, 46, 0, Math.PI * 2); g.clip(); g.drawImage(flags[i], 110 - 69, y - 46, 138, 92); g.restore(); }
      else { g.fillStyle = "#10140a"; font(g, 900, 46, UI); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(p.name || "?").trim().charAt(0).toUpperCase(), 110, y + 2); }
      g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = i === m.w ? C.ink : C.dim;
      fit(g, p.name, 800, 56, W - 330, UI, true); g.fillText(p.name, 186, y);
      if(i === m.w) ball(g, W - 100, y, 26);
    });
    g.textBaseline = "alphabetic"; g.textAlign = "center";
    g.fillStyle = C.mark; fit(g, m.line, 700, 210, W - 128, NUM); g.fillText(m.line, W / 2, 740);
    g.fillStyle = C.ink; const head = m.players[m.w].name + T(" wins", " wint"); fit(g, head, 800, 50, W - 128, UI, true); g.fillText(head, W / 2, 816);
    if(m.level){ g.fillStyle = C.dim; fit(g, m.level, 700, 34, W - 128); g.fillText(m.level, W / 2, 870); }
    /* three stats as tiles: the first player's figure big, the other's under it */
    const tw = (W - 128 - 2 * 24) / 3;
    m.stats.slice(0, 3).forEach((s, i) => {
      const x = 64 + i * (tw + 24), y = 920;
      g.fillStyle = "rgba(43,44,48,.92)"; round(g, x, y, tw, 200, 22); g.fill();
      g.textAlign = "center"; g.fillStyle = C.ink; font(g, 700, 92, NUM); g.fillText(String(s[1]), x + tw / 2, y + 108);
      g.fillStyle = C.dim; fit(g, s[0], 700, 28, tw - 24); g.fillText(s[0], x + tw / 2, y + 150);
      if(s[2] !== "" && s[2] != null){ font(g, 700, 26, UI); g.fillText(T("vs ", "tegen ") + s[2], x + tw / 2, y + 184); }
    });
    g.fillStyle = C.ink; font(g, 800, 40, UI, true); g.textAlign = "center";
    g.fillText(m.friend ? T("Who’s next on court?", "Wie is de volgende?") : T("Can you beat them?", "Versla jij ze?"), W / 2, 1192);
    return c;
  }

  /* send it, straight from the tap (the share sheet needs the tap, so nothing is awaited before it): inside BALL through
     BALL's share, which says itself what happened; on its own the phone's share sheet with the file, else a download */
  function send(x){
    const o = { title: x.title, text: x.text, url: R.share.url(), blob: x.b, file: x.name + ".png" };
    if(R.ball.canShare) return R.ball.share(o).then(r => r === null ? native(x) : r ? "ball" : "closed");
    return native(x);
  }
  function native(x){
    if(!x.b) return Promise.resolve("none");
    try {
      const file = new File([x.b], x.name + ".png", { type: "image/png" });
      if(navigator.canShare && navigator.canShare({ files: [file] }))
        return navigator.share({ files: [file], title: x.title, text: x.text }).then(() => "native", e => e && e.name === "AbortError" ? "cancel" : download(x));
    } catch(e){}
    return Promise.resolve(download(x));
  }
  function download(x){
    try {
      const a = document.createElement("a"); a.href = URL.createObjectURL(x.b); a.download = x.name + ".png";
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return "download";
    } catch(e){ return "none"; }
  }
  /* the share button. The picture is drawn as the end screen settles, so it is ready by the tap; a tap before that waits */
  function button(primary){ return '<button class="go hs-btn share-btn' + (primary ? "" : " ghost dark") + '" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>' + T("Share", "Delen") + "</button>"; }
  function wire(btn, make){
    if(!btn) return null;
    let ready = null;
    const job = new Promise(res => setTimeout(res, 700)).then(make).then(x => blob(x.c).then(b => (ready = Object.assign({ b }, x))));
    job.catch(() => {});
    btn.onclick = () => {
      if(btn.disabled) return;
      if(ready) return send(ready);
      btn.disabled = true;
      job.then(x => send(x)).catch(() => {}).then(() => { btn.disabled = false; });
    };
    return job;
  }

  /* ---------- round 6: the grid of the day (the 3x3, never the names), a Top 10, a Higher or Lower run ---------- */
  async function plainCard(head, big, line, good, draw){
    await fonts();
    const c = canvas(), g = c.getContext("2d");
    base(g, R.store.court, head, 1180);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    g.fillStyle = good ? C.mark : C.ink; fit(g, big, 700, 190, W - 128, NUM); g.fillText(big, 60, 420);
    g.fillStyle = C.dim; fit(g, line, 700, 38, W - 128); g.fillText(line, 64, 485);
    if(draw) draw(g);
    return c;
  }
  function gridCard(v, date){
    const G = R.gridR, gr = G.data.byId.get(v.gid), s = G.score(gr, v);
    const day = new Date(date + "T12:00:00").toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "long" });
    return plainCard(T("Tennis grid", "Tennisraster") + " · " + day, s.f + T(" OF 9", " VAN 9"), s.rare ? s.rare + T(" rare names", " zeldzame namen") : T("The same grid for everyone", "Hetzelfde raster voor iedereen"), s.f >= 6, g => {
      const size = 150, gap = 18, x0 = (W - (3 * size + 2 * gap)) / 2;
      for(let k = 0; k < 9; k++){
        const x = x0 + (k % 3) * (size + gap), y = 560 + Math.floor(k / 3) * (size + gap), id = v.sq[k];
        round(g, x, y, size, size, 22);
        if(id){ g.fillStyle = G.rarity(gr, k, id).rare ? "#e7b93c" : C.pos; g.fill(); } else { g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 4; g.stroke(); }
      }
      g.fillStyle = C.ink; font(g, 800, 40, UI, true); g.textAlign = "center"; g.fillText(T("Name a player for every square. Your go?", "Een speler voor elk vakje. Jij?"), W / 2, 1140);
    });
  }
  function listsCard(list, res){
    const md = { gold: T("GOLD", "GOUD"), silver: T("SILVER", "ZILVER"), bronze: T("BRONZE", "BRONS") }[res.medal];
    return plainCard(T("Top 10s", "Top 10’s"), res.f + T(" OF ", " VAN ") + res.n, R.L(list.t), !!res.medal, g => {
      if(md){ g.fillStyle = { gold: "#e7b93c", silver: "#c9ced8", bronze: "#c98a52" }[res.medal]; g.beginPath(); g.arc(W / 2, 760, 150, 0, Math.PI * 2); g.fill();
        g.fillStyle = C.page; font(g, 800, 54, UI, true); g.textAlign = "center"; g.fillText(md, W / 2, 780); }
      g.fillStyle = C.ink; font(g, 800, 40, UI, true); g.textAlign = "center"; g.fillText(T("How many can you name?", "Hoeveel weet jij er?"), W / 2, 1100);
    });
  }
  function hiloCard(res){
    return plainCard(T("Higher or Lower", "Hoger of lager"), T("A RUN OF ", "REEKS VAN ") + res.streak, T("Best ", "Record ") + res.best, res.streak >= res.prev && res.streak > 0, g => {
      g.fillStyle = C.ink; font(g, 800, 40, UI, true); g.textAlign = "center"; g.fillText(T("More or fewer? Beat my run.", "Meer of minder? Versla mijn reeks."), W / 2, 1100);
    });
  }

  /* the link that goes with a picture (the one-app round): BALL's deep link into RACKET, at the game it came from, so
     a tap opens BALL and then this game ("?go=racket&r=tiebreak"); the game's own route when it is one RACKET has */
  const ROUTES = /^(tiebreak|guess|grid-day|grid|daily|lists|hilo|draw|match|quiz|duel)$/;
  function url(){
    let r = ""; try { r = String(location.hash || "").slice(1); } catch(e){}
    return "https://" + SITE + "/?go=racket" + (ROUTES.test(r) ? "&r=" + r : "");
  }
  R.share = {
    url, W, H, dailyCard, matchCard, tiebreakCard, guessCard, drawCard, gridCard, listsCard, hiloCard, send, button, wire,
    grid: (v, date) => gridCard(v, date).then(c => ({ c, name: "racket-grid-" + date, title: T("Tennis grid", "Tennisraster"), text: R.gridR.text(v, date) })),
    lists: (list, res) => listsCard(list, res).then(c => ({ c, name: "racket-list-" + list.id, title: T("Top 10s", "Top 10’s"),
      text: "RACKET " + T("Top 10s", "Top 10’s") + ": " + R.L(list.t) + " · " + res.f + "/" + res.n + (res.medal ? " " + { gold: "\u{1F947}", silver: "\u{1F948}", bronze: "\u{1F949}" }[res.medal] : "") })),
    hilo: res => hiloCard(res).then(c => ({ c, name: "racket-hilo", title: T("Higher or Lower", "Hoger of lager"), text: "RACKET " + T("Higher or Lower: a run of ", "Hoger of lager: een reeks van ") + res.streak + "." })),
    /* what wire() draws: the canvas, and the words that go with it */
    daily: (v, date) => dailyCard(v, date).then(c => {
      const d = R.dailyCount(R.store.me);
      return { c, name: "racket-daily-" + date, title: T("Match point of the day", "Matchpoint van de dag"),
        text: T("RACKET, Match point of the day: ", "RACKET, Matchpoint van de dag: ") + (v.ok ? T("won in ", "gewonnen in ") + (v.ms / 1000).toFixed(1) + " s" : T("saved by the opponent", "weggewerkt")) +
          (d.streak > 1 ? T(", " + d.streak + " days in a row.", ", " + d.streak + " dagen op rij.") : ".") };
    }),
    tiebreak: (v, date) => tiebreakCard(v, date).then(c => ({ c, name: "racket-tiebreak-" + date, title: T("Tiebreak of the day", "Tiebreak van de dag"), text: R.tiebreakText(v, date) })),
    guess: (v, date, rows) => guessCard(v, date, rows).then(c => {
      const sq = { ok: "\u{1F7E9}", near: "\u{1F7E8}", miss: "\u2B1B" };
      const day = new Date(date + "T12:00:00").toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "short" });
      return { c, name: "racket-guess-" + date, title: T("Guess the player", "Raad de speler"),
        text: "RACKET " + T("Guess the player", "Raad de speler") + " · " + day + "\n" + rows.map(r => r.map(b => sq[b]).join("")).join("\n") + "\n" + (v.won ? v.g.length + "/6" : "X/6") };
    }),
    draw: (run, titles) => drawCard(run, titles).then(c => ({ c, name: "racket-draw-" + run.surf, title: T("The Draw", "Het toernooi"), text: R.drawText(run) })),
    match: m => matchCard(m).then(c => ({ c, name: "racket-match", title: T("Match report", "Verslag"),
      text: "RACKET: " + m.players[m.w].name + T(" beat ", " won van ") + m.players[1 - m.w].name + " " + m.line + " (" + m.surfName + ")." }))
  };
})(window.RACKET);
