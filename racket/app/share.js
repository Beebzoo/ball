/* Share pictures: a card drawn on a canvas, 1080 x 1350 (a phone's portrait post), in the house look: the page dark,
   the court's glow at the top, RACKET's ball and word, ball yellow as the one accent. Two of them:
     R.share.daily(v, date)   Match point of the day: won or saved, the seconds, the streak, the last 14 days.
                              Never the question or its answer, so it spoils nothing.
     R.share.match(m)         a match: both players, the score line, three stats, the level beaten.
   Inside BALL the picture goes through BALL's share (app/ball.js); on its own, the phone's share sheet with the file,
   else the picture is saved as a download. */
(function(R){
  const T = R.T, W = 1080, H = 1350;
  const C = { page: "#191b1f", card: "#2b2c30", ink: "#ffffff", dim: "#a7abb4", mark: "#e4f53c", pos: "#4cb86b", neg: "#e8776c", line: "rgba(255,255,255,.14)" };
  const GLOW = { hard: ["#1f457c", "#1c3252", "#2467c8"], clay: ["#7d4630", "#503328", "#cf6a3e"], grass: ["#2e5b31", "#243e29", "#3f8f3f"] };
  const UI = '"Archivo", system-ui, sans-serif', NUM = '"Barlow Condensed", "Archivo", sans-serif';
  /* the site the card points to */
  const SITE = "ballquiz.app";

  async function fonts(){
    if(typeof document === "undefined" || !document.fonts) return;
    try { await Promise.all(["900 60px Archivo", "800 60px Archivo", "700 60px Archivo", "700 60px \"Barlow Condensed\""].map(f => document.fonts.load(f))); } catch(e){}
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
    let r = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.95); r.addColorStop(0, S[0]); r.addColorStop(1, "rgba(25,27,31,0)"); g.fillStyle = r; g.fillRect(0, 0, W, H * 0.75);
    r = g.createRadialGradient(W, 0, 0, W, 0, W * 0.9); r.addColorStop(0, S[1]); r.addColorStop(1, "rgba(25,27,31,0)"); g.fillStyle = r; g.fillRect(0, 0, W, H * 0.75);
    /* the court from behind the baseline: a trapezoid, its service line and centre line */
    g.save(); g.globalAlpha = 0.5; g.strokeStyle = C.line; g.lineWidth = 4;
    const bot = H + 40, P = (u, v) => [W / 2 + u * (380 + v * 360), top + v * (bot - top)];
    const ln = (a, b) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
    ln(P(-1, 0), P(1, 0)); ln(P(-1, 0), P(-1, 1)); ln(P(1, 0), P(1, 1)); ln(P(-0.78, 0), P(-0.78, 1)); ln(P(0.78, 0), P(0.78, 1));
    ln(P(-0.78, 0.45), P(0.78, 0.45)); ln(P(0, 0.45), P(0, 1));
    g.restore();
    ball(g, 100, 112, 34);
    g.fillStyle = C.ink; font(g, 900, 54, UI, true); g.textBaseline = "middle"; g.textAlign = "left"; g.fillText("RACKET", 150, 114);
    g.fillStyle = C.dim; font(g, 700, 30, UI); g.textAlign = "right"; g.fillText(SITE, W - 64, 114);
    g.textAlign = "left"; g.fillStyle = C.mark; fit(g, label.toUpperCase(), 800, 34, W - 128, UI, true); g.fillText(label.toUpperCase(), 64, 230);
  }
  /* a stat tile: the number big, the words under it */
  function tile(g, x, y, w, h, num, words, col){
    g.fillStyle = "rgba(43,44,48,.92)"; round(g, x, y, w, h, 22); g.fill();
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
    const o = { title: x.title, text: x.text, url: "https://" + SITE + "/", blob: x.b, file: x.name + ".png" };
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

  R.share = {
    W, H, dailyCard, matchCard, send, button, wire,
    /* what wire() draws: the canvas, and the words that go with it */
    daily: (v, date) => dailyCard(v, date).then(c => {
      const d = R.dailyCount(R.store.me);
      return { c, name: "racket-daily-" + date, title: T("Match point of the day", "Matchpoint van de dag"),
        text: T("RACKET, Match point of the day: ", "RACKET, Matchpoint van de dag: ") + (v.ok ? T("won in ", "gewonnen in ") + (v.ms / 1000).toFixed(1) + " s" : T("saved by the opponent", "weggewerkt")) +
          (d.streak > 1 ? T(", " + d.streak + " days in a row.", ", " + d.streak + " dagen op rij.") : ".") };
    }),
    match: m => matchCard(m).then(c => ({ c, name: "racket-match", title: T("Match report", "Verslag"),
      text: "RACKET: " + m.players[m.w].name + T(" beat ", " won van ") + m.players[1 - m.w].name + " " + m.line + " (" + m.surfName + ")." }))
  };
})(window.RACKET);
