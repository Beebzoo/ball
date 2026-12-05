/* SHARE PICTURES (round 1, 5 Dec 2026): what a share sends besides its line of text. Drawn on a canvas in the house look
   (the page's dark, the two glows, Archivo), 1080 × 1350, the shape a chat shows best.
     D.card.daily(o)  Checkout of the day: the board with your nine darts where they landed, numbered by visit, and the
                      score. o = { n, out, darts, left, right, asked, hits: [[x, y, label], …] (board mm), day, streak, name }
     D.card.match(o)  a match result: the two players, the legs, the verdict and a few figures.
                      o = { head, verdict, players: [{ name, legs, avg, n180, hiCo, co }], lost }
     D.card.ready(make)  draws the picture now (make() → a Promise of it), so it is there by the tap: { blob, p }
     D.card.share(pic, text, btn, title, file)  from the tap. In BALL's frame through BALL's share, called at once (its
                      share sheet needs the tap); when BALL says no (the player closed the sheet) that's the end of it.
                      On its own: the phone's share with the picture, else the text, else the clipboard. */
(function(D){
  const T = D.T, W = 1080, H = 1350;
  const COL = { page: "#191b1f", card: "#2b2c30", ink: "#ffffff", dim: "#a7a9b0", gold: "#e9b84c", glowA: "#791e28", glowB: "#174430",
    black: "#16130f", cream: "#eadfc4", red: "#c8202f", green: "#14824a", wire: "#b9b3a6" };
  const UI = '"Archivo", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const font = (w, px) => w + " " + px + "px " + UI;
  /* visit 1, 2, 3: white, gold, red */
  const VISIT = ["#ffffff", "#e9b84c", "#ff5a66"];

  function canvas(){
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    x.fillStyle = COL.page; x.fillRect(0, 0, W, H);
    const glow = (cx, cy, r, col) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col + "cc"); g.addColorStop(1, col + "00"); x.fillStyle = g; x.fillRect(0, 0, W, H); };
    glow(W, 0, 900, COL.glowA); glow(0, H, 900, COL.glowB);
    return { c, x };
  }
  const fontsIn = () => (document.fonts && document.fonts.load ? Promise.all([document.fonts.load(font(800, 60)), document.fonts.load(font(400, 30))]).catch(() => {}) : Promise.resolve());
  const blob = c => new Promise(res => { try { c.toBlob(b => res(b), "image/png"); } catch(e){ res(null); } });
  function text(x, s, px, w, col, at, align){ x.font = font(w, px); x.fillStyle = col; x.textAlign = align || "left"; x.textBaseline = "alphabetic"; x.fillText(s, at[0], at[1]); }
  /* the top: the DART word, and what this is */
  function head(x, label){
    text(x, "DART", 54, 800, COL.ink, [72, 120]);
    text(x, label.toUpperCase(), 28, 600, COL.gold, [72, 172]);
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
    head(x, T("Checkout of the day", "Checkout van de dag") + (o.day ? " · " + o.day : ""));
    /* the number, and how it went */
    text(x, String(o.n), 150, 800, o.out ? COL.gold : COL.ink, [72, 340]);
    const how = o.out ? T("Out in " + o.darts + " darts", "Uit in " + o.darts + " pijlen") : T("Not out · " + o.left + " left", "Niet uit · nog " + o.left);
    text(x, how, 44, 700, COL.ink, [72, 408]);
    /* the board, the darts on it numbered by visit */
    const cx = W / 2, cy = 770, s = 680 / 480;     /* the board (edge 226 mm) from 450 to 1090: clear of the key */
    board(x, cx, cy, s);
    (o.hits || []).slice(0, 9).forEach((h, i) => {
      if(!Array.isArray(h) || h[2] === "BO") return;
      const px = cx + h[0] * s, py = cy + h[1] * s, v = Math.min(2, Math.floor(i / 3));
      x.beginPath(); x.arc(px, py, 19, 0, 7); x.fillStyle = "rgba(0,0,0,.55)"; x.fill();
      x.beginPath(); x.arc(px, py, 15, 0, 7); x.fillStyle = VISIT[v]; x.fill();
      x.font = font(800, 18); x.fillStyle = "#111"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(i + 1), px, py + 1);
    });
    /* a key for the dots: visit 1, 2, 3 */
    [0, 1, 2].forEach(v => {
      const kx = 72 + v * 190, ky = 1150;
      x.beginPath(); x.arc(kx + 12, ky - 10, 12, 0, 7); x.fillStyle = VISIT[v]; x.fill();
      text(x, T("Visit ", "Beurt ") + (v + 1), 28, 400, COL.dim, [kx + 34, ky]);
    });
    foot(x, (o.asked ? o.right + "/" + o.asked + T(" right", " goed") : "") + (o.streak ? (o.asked ? " · " : "") + T("streak ", "reeks ") + o.streak : ""));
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
  function roundRect(x, l, t, w, h, r){ x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
  /* a long name gets an ellipsis, so it never runs into the legs */
  function fit(x, s, px, w, max){ x.font = font(w, px); s = String(s || ""); if(x.measureText(s).width <= max) return s; while(s.length > 1 && x.measureText(s + "…").width > max) s = s.slice(0, -1); return s + "…"; }

  function ready(make){
    const h = { blob: null };
    h.p = Promise.resolve().then(make).then(b => (h.blob = b || null), () => null);
    return h;
  }
  /* resolves "ball", "picture", "text", "copied", "cancelled" or "none" (and says so on the button) */
  function share(pic, line, btn, title, file){
    const say = s => { if(btn) btn.textContent = s; };
    file = file || "dart.png";
    /* BALL: straight from the tap, no await before it. A picture still being drawn goes without it */
    if(D.ball.has("share")) return D.ball.share({ title: title || "DART", text: line, url: "https://ballquiz.app/", blob: pic && pic.blob || null, file })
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

  D.card = { daily, match, ready, share, W, H };
})(window.DART);
