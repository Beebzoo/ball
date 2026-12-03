/* BALL 4 club identity, printed: scarves, patches and pins. (v4, look/mls)

   Everything here is drawn from facts about a club: two colours, the kit
   pattern, the name and a three-letter code. Nothing comes from a club's
   crest, which is the whole point: BALL 3 shipped 2,894 scraped club logos,
   and those are copyrighted artwork and registered trademarks. See README.md.

   v4 redraws v2/v3 (embroidered, cream and gold, italic Barlow, light from the
   upper left) for the MLS look (ball-look-mls/brief-identity-art.md): printed,
   not stitched. Flat fills and clean geometry; no thread, fibres, gold, metal,
   bevel, drop shadow or paper grain. The code is upright Archivo, wide, 800.
   The club's colours are at full strength, the most colourful one leads, and a
   hairline of white at 14% keeps a dark club from vanishing on the dark page.

   Browser only (it needs <canvas> and Path2D). The app calls it at runtime
   through crestURL(); render.py runs it in headless Edge for the exports.
   assets/vendor/crests.js is a copy of this file.

     Crests.patch(canvas, club, {size, small, form})   the club's patch
     Crests.pin(canvas, club, {size, small, metal})    the patch with a metal rim
     Crests.scarf(canvas, club, {cell, fringe, knit})  the bar scarf
     Crests.wave(canvas, club, {cell, amp, speed})     the scarf, held up and waving

   `size` is the output width in device pixels. Below 120 (40 css px at 3x)
   the patch switches to small mode on its own: a bar across the shape with a
   bigger code, fewer hoops, a thicker edge. Load Archivo 800 before drawing
   (document.fonts.load('800 20px Archivo')); without it the code falls back
   to the system sans.

   A club: {name, code, c1, c2, p}
     c1, c2   main and second kit colour, "#rrggbb"
     p        kit pattern: plain | stripes | halves | hoops | band | sash
     code     three letters for the plate
     scarf    optional overrides: {text, panel, letter, end, ends}
   Everything else is derived, so a whole league needs only those five fields. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Crests = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- colour ---------- */
  const hex2 = h => { h = String(h || "#5a6470").replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&"); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) || 0); };
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  function lum(c) {
    const v = c.map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4));
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
  }
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const toHex = c => "#" + c.map(v => (v | 0).toString(16).padStart(2, "0")).join("");
  const chroma = c => Math.max(...c) - Math.min(...c);

  /* THE PALETTE. Canvas can't read the CSS tokens, and a patch is cached as a
     picture, so the neutrals are fixed here, in one place. They are the MLS
     look's: the plate is a step under the page (#191b1f) so it reads on any
     club colour; the edge is white at 14% (rule 5: every mark needs one). */
  const PAL = {
    plate: [17, 18, 22],           // #111216 the code's plate
    ink: [11, 12, 15],             // #0b0c0f dark lettering on a light colour
    white: [255, 255, 255],
    edge: "rgba(255,255,255,.14)", // the separation hairline
    gold: [233, 184, 76],          // #e9b84c the one gold (a gold pin's rim)
    silver: [217, 221, 226],       // #d9dde2 a white-metal rim
  };
  const FACE = '"Archivo", "Arial", system-ui, sans-serif';
  /* the wide cut: Archivo's wdth axis through font-stretch, about 112% */
  function setFont(g, px, weight) {
    g.font = `semi-expanded ${weight || 800} ${px}px ${FACE}`;
    try { if ("fontStretch" in g) g.fontStretch = "semi-expanded"; } catch (e) {}
  }
  /* the size at which text fits a width, starting from px */
  function fit(g, text, px, maxW, weight) {
    setFont(g, px, weight);
    const w = g.measureText(text).width;
    if (w > maxW) { px = Math.max(4, px * maxW / w); setFont(g, px, weight); }
    return px;
  }
  /* text centred on its ink, not on the font's em box (caps sit high in it) */
  function centre(g, text, cx, cy) {
    const m = g.measureText(text), a = m.actualBoundingBoxAscent || 0, d = m.actualBoundingBoxDescent || 0;
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillText(text, cx, cy + (a - d) / 2);
  }
  /* ink for a colour: white where it reads 3:1, else near-black */
  const inkOn = c => contrast(c, PAL.white) >= 3 || contrast(c, PAL.white) >= contrast(c, PAL.ink) ? PAL.white : PAL.ink;

  /* THE LEAD. clubs-identity often lists the white first (Ajax, Feyenoord,
     Celtic), so the more colourful colour leads and the other draws the kit
     pattern on it, as the look's glow does (lookGlowSync). A club with no hue
     at all (Juventus, Newcastle: black and white) leads with the darker one,
     so the white draws the stripes and the shield doesn't glare. */
  function lead(club) {
    let a = hex2(club.c1), b = hex2(club.c2 || club.c1);
    if (chroma(b) > chroma(a)) [a, b] = [b, a];
    else if (chroma(a) < 40 && chroma(b) < 40 && lum(a) > lum(b)) [a, b] = [b, a];
    return [a, b];
  }

  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

  /* ======================================================================
     SCARF
     ====================================================================== */

  /* v2's stitch alphabet, kept for anything that reads Crests.FONT; v4 letters
     the scarf in Archivo. */
  const FONT = {A:"01110100011000111111100011000110001",B:"11110100011000111110100011000111110",C:"01110100011000010000100001000101110",D:"11110100011000110001100011000111110",
    E:"11111100001000011110100001000011111",F:"11111100001000011110100001000010000",G:"01110100011000010111100011000101111",H:"10001100011000111111100011000110001",
    I:"01110001000010000100001000010001110",J:"00111000100001000010000101001001100",K:"10001100101010011000101001001010001",L:"10000100001000010000100001000011111",
    M:"10001110111010110101100011000110001",N:"10001100011100110101100111000110001",O:"01110100011000110001100011000101110",P:"11110100011000111110100001000010000",
    Q:"01110100011000110001101011001001101",R:"11110100011000111110101001001010001",S:"01111100001000001110000010000111110",T:"11111001000010000100001000010000100",
    U:"10001100011000110001100011000101110",V:"10001100011000110001100010101000100",W:"10001100011000110101101011010101010",X:"10001100010101000100010101000110001",
    Y:"10001100010101000100001000010000100",Z:"11111000010001000100010001000011111",
    "0":"01110100011001110101110011000101110","1":"00100011000010000100001000010001110","2":"01110100010000100010001000100011111","3":"11110000010000101110000010000111110",
    "4":"00010001100101010010111110001000010","5":"11111100001111000001000011000101110","6":"00110010001000011110100011000101110","7":"11111000010001000100010000100001000",
    "8":"01110100011000101110100011000101110","9":"01110100011000101111000010001001100",
    ".":"00000000000000000000000000110001100","-":"00000000000000011111000000000000000","&":"01100100101010001000101011001001101","'":"00100001000100000000000000000000000"};
  const clean = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

  /* Scarf colours from the kit: the panel takes the darker colour, the
     lettering the lighter one (or white/ink when the pair is too close to
     read), the ends alternate the two. Overrides in club.scarf win. */
  function scarfSpec(club) {
    const o = club.scarf || {};
    const a = hex2(club.c1), b = hex2(club.c2 || club.c1);
    const dark = lum(a) <= lum(b) ? a : b, light = dark === a ? b : a;
    const panel = o.panel ? hex2(o.panel) : dark;
    const end = o.end ? hex2(o.end) : light;
    let letter = o.letter ? hex2(o.letter) : light;
    if (!o.letter && contrast(panel, letter) < 3) letter = inkOn(panel);
    const ends = o.ends || (club.p === "stripes" ? "stripes" : club.p === "hoops" ? "hoops" : "bars");
    return { text: o.text || club.name, panel: toHex(panel), letter: toHex(letter), end: toHex(end), ends, ball: o.ball !== false };
  }

  /* The layout, in stitches: 22 rows; each end 26 columns from the outside in.
     With the ball: a border bar, a thin panel bar, the ball block, then bars
     into the panel. Without (a nation's three colours): bars or stripes. */
  const ROWS = 22, END_LEN = 26, MIN_TEXT = 110, EDGE_ROWS = 2;
  const BALL_END = [[2, "E"], [1, "P"], [1, "E"], [17, "B"], [1, "E"], [2, "P"], [2, "E"]];
  const BAR_END = [[11, "E"], [3, "P"], [4, "E"], [3, "P"], [3, "E"], [2, "P"]];

  /* BALL's own ball, flat, where an official scarf carries the club crest:
     a disc in the lettering's colour, a pentagon and five seams in the panel's */
  function ballMark(g, cx, cy, r, col, ink) {
    g.save();
    g.fillStyle = rgb(col); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = rgb(ink); g.strokeStyle = rgb(ink); g.lineWidth = r * .13; g.lineCap = "round";
    const pent = k => [cx + Math.sin(k) * r * .36, cy - Math.cos(k) * r * .36];
    g.beginPath();
    for (let i = 0; i < 5; i++) { const [x, y] = pent(i * Math.PI * 2 / 5); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath(); g.fill();
    for (let i = 0; i < 5; i++) {
      const k = i * Math.PI * 2 / 5, [x, y] = pent(k);
      g.beginPath(); g.moveTo(x, y); g.lineTo(cx + Math.sin(k) * r * .92, cy - Math.cos(k) * r * .92); g.stroke();
    }
    g.restore();
  }

  /* the knit: a faint V per stitch, the one texture a scarf keeps (opts.knit) */
  function knitPattern(g, W, H) {
    const c = mk(Math.max(2, Math.round(W)), Math.max(2, Math.round(H))), x = c.getContext("2d");
    x.strokeStyle = "rgba(0,0,0,.16)"; x.lineWidth = Math.max(.6, W * .11); x.lineJoin = "round";
    x.beginPath(); x.moveTo(c.width * .14, c.height * .18); x.lineTo(c.width * .5, c.height * .82); x.lineTo(c.width * .86, c.height * .18); x.stroke();
    return g.createPattern(c, "repeat");
  }

  function scarfLayout(spec, W) {
    const H = W * 1.12, HS = ROWS * H;
    const g = mk(4, 4).getContext("2d");
    const font = HS * .58;
    setFont(g, font, 800);
    const tcols = Math.ceil(g.measureText(clean(spec.text)).width / W);
    const pad = Math.max(9, Math.ceil((MIN_TEXT - tcols) / 2));
    return { H, HS, font, L: END_LEN * 2 + pad * 2 + tcols };
  }

  function scarf(canvas, club, opts = {}) {
    const spec = scarfSpec(club);
    const W = opts.cell || 9;
    const { H, HS, font, L } = scarfLayout(spec, W);
    const knit = opts.knit ?? STYLE.knit;
    const FR = opts.fringe ?? Math.round(W * 4), PAD = Math.round(W * 1.2);
    const P = hex2(spec.panel), T = hex2(spec.letter), E = hex2(spec.end);
    const x0 = PAD + FR, y0 = PAD, BW = L * W;
    canvas.width = Math.ceil(BW + 2 * x0); canvas.height = Math.ceil(HS + PAD * 2);
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, canvas.width, canvas.height);

    // the fringe: square strands, a gap between each
    if (FR > 0) {
      const n = Math.max(5, Math.round(HS / (W * 2.2))), step = HS / n, sh = step * .62;
      for (const side of [0, 1]) for (let i = 0; i < n; i++) {
        g.fillStyle = rgb(i % 2 && spec.ends !== "bars" ? P : E);
        g.fillRect(side ? x0 + BW : x0 - FR, y0 + i * step + (step - sh) / 2, FR, sh);
      }
    }

    // the body: the panel, each end's blocks, then the border bars
    g.save();
    g.beginPath(); g.rect(x0, y0, BW, HS); g.clip();
    g.fillStyle = rgb(P); g.fillRect(x0, y0, BW, HS);
    const col = c => c * W;
    const endBlocks = (seq, mirror) => {
      let acc = 0;
      for (const [n, k] of seq) {
        const xa = mirror ? x0 + BW - col(acc + n) : x0 + col(acc);
        if (k === "B") {
          ballMark(g, xa + col(n) / 2, y0 + HS / 2, Math.min(col(n), HS) * .34, T, P);
        } else if (spec.ends === "hoops" && k === "E") {
          g.fillStyle = rgb(E);
          for (let r = EDGE_ROWS; r < ROWS - EDGE_ROWS; r += 6) g.fillRect(xa, y0 + r * H, col(n), 3 * H);
        } else { g.fillStyle = rgb(k === "E" ? E : P); g.fillRect(xa, y0, col(n), HS); }
        acc += n;
      }
    };
    const seq = spec.ball ? BALL_END : spec.ends === "stripes" ? Array.from({ length: 13 }, (_, i) => [2, i % 2 ? "P" : "E"]) : BAR_END;
    endBlocks(seq, false); endBlocks(seq, true);
    g.fillStyle = rgb(E);
    g.fillRect(x0, y0, BW, EDGE_ROWS * H); g.fillRect(x0, y0 + HS - EDGE_ROWS * H, BW, EDGE_ROWS * H);

    // the lettering, upright and wide, in the middle of the panel
    g.fillStyle = rgb(T);
    fit(g, clean(spec.text), font, BW - col(END_LEN * 2 + 6), 800);
    centre(g, clean(spec.text), x0 + BW / 2, y0 + HS / 2);

    // the knit, faint, over the body only
    if (knit) { g.translate(x0, y0); g.fillStyle = knitPattern(g, W, H); g.fillRect(0, 0, BW, HS); }
    g.restore();
    return canvas;
  }

  /* A scarf held up at both ends and waving, for the result screen.
     The scarf is drawn once, flat; each frame slices it into columns, lifts
     each on a billow plus a travelling ripple, and shades it by its slope.
     Honours prefers-reduced-motion by drawing one still pose.
     Returns {stop()}; call it when the screen closes. */
  function wave(canvas, club, opts = {}) {
    const W = opts.cell || 8;
    const flat = scarf(mk(1, 1), club, Object.assign({}, opts));
    const A = W * (opts.amp ?? 1.7), M = Math.ceil(A * 1.8 + W * 1.5);
    canvas.width = flat.width; canvas.height = flat.height + M * 2;
    const g = canvas.getContext("2d");
    const cols = Math.ceil(flat.width / W), len = flat.width;
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const speed = opts.speed ?? 1;
    const yAt = (x, t) => {
      const u = Math.max(0, Math.min(1, x / len)), hold = Math.sin(Math.PI * u); // the ends are held, the middle billows
      return hold * (A * (.15 + .85 * Math.sin(t * 2.1)) + A * .35 * Math.sin(4 * Math.PI * u - t * 3.4));
    };
    let raf = 0, live = true; const t0 = performance.now();
    function draw(now) {
      const t = reduce ? .75 : (now - t0) / 1000 * speed;
      g.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < cols; i++) {
        const x = i * W, w = Math.min(W + 1, flat.width - x);
        if (w > 0) g.drawImage(flat, x, 0, w, flat.height, x, M + yAt(x + W / 2, t), w, flat.height);
      }
      // the one light: a fold facing up a shade lighter, one facing down darker
      g.save(); g.globalCompositeOperation = "source-atop";
      for (let i = 0; i < cols; i++) {
        const x = i * W + W / 2, s = (yAt(x + W, t) - yAt(x - W, t)) / (2 * W);
        const a = Math.max(-.2, Math.min(.2, s * 1.2));
        g.fillStyle = a > 0 ? `rgba(0,0,0,${a.toFixed(3)})` : `rgba(255,255,255,${(-a * .5).toFixed(3)})`;
        g.fillRect(i * W, 0, W + 1, canvas.height);
      }
      g.restore();
      if (live && !reduce) raf = requestAnimationFrame(draw);
    }
    draw(performance.now());
    return { canvas, stop() { live = false; cancelAnimationFrame(raf); } };
  }

  /* ======================================================================
     PATCHES: one shape for every club, in design units (100 x 120)
     ====================================================================== */
  /* the shield: a flat top with soft corners, straight sides, a soft point */
  const SHIELD_D = "M18 6H82Q94 6 94 18V60C94 90 74 105 50 115C26 105 6 90 6 60V18Q6 6 18 6Z";
  const ROUNDEL_D = "M2 60A48 48 0 1 0 98 60A48 48 0 1 0 2 60Z";
  const TILE_D = "M24 12H76Q98 12 98 34V86Q98 108 76 108H24Q2 108 2 86V34Q2 12 24 12Z";
  const TRIM_D = SHIELD_D; // v2's inner trim line is gone; the name stays for anything that reads it
  const FORMS = { shield: SHIELD_D, roundel: ROUNDEL_D, tile: TILE_D };

  /* The plate the code sits on: inset at full size, a bar right across at
     list sizes so the code is as big as it can be. y is the plate's top and
     h its height; the code is centred in it. */
  const PLATES = {
    full:  { x: 14, w: 72, y: 47, h: 26, r: 5, font: 19 },
    small: { x: -2, w: 104, y: 40, h: 38, r: 0, font: 30 },
  };

  /* The kit pattern as flat regions in the second colour (shield units).
     Small mode keeps the shape of each pattern and loses the fine repeats. */
  function regions(c, small) {
    const [A, B] = lead(c), out = [{ fill: x => x.fillRect(-10, 0, 120, 130), col: A }];
    if (c.p === "stripes") { const sw = 100 / 7; for (let i = 1; i < 7; i += 2) out.push({ fill: x => x.fillRect(i * sw, 0, sw, 130), col: B }); }
    else if (c.p === "halves") out.push({ fill: x => x.fillRect(50, 0, 60, 130), col: B });
    else if (c.p === "hoops") { const n = small ? 6 : 8, sh = 120 / n; for (let i = 1; i < n; i += 2) out.push({ fill: x => x.fillRect(-10, i * sh, 120, sh), col: B }); }
    else if (c.p === "band") out.push({ fill: x => x.fillRect(36, 0, 28, 130), col: B });
    else if (c.p === "sash") out.push({ fill: x => { x.beginPath(); x.moveTo(-10, -4); x.lineTo(26, -4); x.lineTo(110, 92); x.lineTo(110, 128); x.lineTo(74, 128); x.lineTo(-10, 32); x.closePath(); x.fill(); }, col: B });
    else out.push({ fill: x => x.fillRect(-10, 0, 120, 21), col: B, chief: true }); // plain: a band across the top in the second colour
    return out;
  }

  let SHAPES = null; // Path2D needs a browser, so build on first use
  function shapes() {
    if (SHAPES) return SHAPES;
    SHAPES = { shield: new Path2D(SHIELD_D), roundel: new Path2D(ROUNDEL_D), tile: new Path2D(TILE_D) };
    return SHAPES;
  }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect && r > 0) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };

  /* the patch's frame: 4 units round the 100 x 120 shape, nothing to cast. 108 x 126 keeps v2's 7:6, which the
     callers' <img> heights are written for (w * 7 / 6) */
  function frame(canvas, size) {
    const S = size / 108, O = 4 * S;
    canvas.width = Math.round(108 * S); canvas.height = Math.round(126 * S);
    return { S, O, W: canvas.width, H: canvas.height, T: x => x.setTransform(S, 0, 0, S, O, O) };
  }

  /* the code tile: the club's colour, its code big, and the kit as a strip along the foot */
  function tileBody(g, club, small) {
    const [A, B] = lead(club), s = shapes();
    g.save(); g.clip(s.tile);
    g.fillStyle = rgb(A); g.fillRect(0, 0, 100, 120);
    const top = small ? 84 : 86, hgt = 108 - top;
    g.fillStyle = rgb(B);
    if (club.p === "stripes") { const sw = 100 / 7; for (let i = 1; i < 7; i += 2) g.fillRect(i * sw, top, sw, hgt); }
    else if (club.p === "halves") g.fillRect(50, top, 50, hgt);
    else if (club.p === "hoops") { g.fillRect(0, top, 100, hgt * .34); g.fillRect(0, top + hgt * .67, 100, hgt * .34); }
    else if (club.p === "band") g.fillRect(36, top, 28, hgt);
    else if (club.p === "sash") { g.beginPath(); g.moveTo(40, top); g.lineTo(62, top); g.lineTo(86, 110); g.lineTo(64, 110); g.closePath(); g.fill(); }
    else g.fillRect(0, top, 100, hgt);
    g.fillStyle = rgb(inkOn(A));
    fit(g, club.code, small ? 44 : 36, small ? 90 : 80, 800);
    centre(g, club.code, 50, (12 + top) / 2);
    g.restore();
  }

  function patch(canvas, club, opts = {}) {
    const size = opts.size || 240, small = opts.small ?? size < 120;
    const form = FORMS[opts.form] ? opts.form : FORMS[STYLE.patch] ? STYLE.patch : "shield";
    const shape = shapes()[form];
    const { T } = frame(canvas, size);
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, canvas.width, canvas.height);
    T(g);
    if (form === "tile") tileBody(g, club, small);
    else {
      // the field and the kit pattern, flat
      g.save(); g.clip(shape);
      for (const r of regions(club, small)) { g.fillStyle = rgb(r.col); r.fill(g); }
      // the plate and the code
      const PL = small ? PLATES.small : PLATES.full;
      g.fillStyle = rgb(PAL.plate); rr(g, PL.x, PL.y, PL.w, PL.h, PL.r); g.fill();
      g.fillStyle = rgb(PAL.white);
      fit(g, club.code, PL.font, small ? 90 : PL.w - 10, 800);
      centre(g, club.code, 50, PL.y + PL.h / 2);
      g.restore();
    }
    // the edge: a hairline of white inside the shape, so a dark club still has an outline on the page
    g.save(); g.clip(shape);
    g.lineWidth = (small ? 5 : 3) * 2; g.lineJoin = "round";
    g.strokeStyle = opts.border ? rgb(hex2(opts.border)) : PAL.edge; g.stroke(shape);
    g.restore();
    return canvas;
  }

  /* ---------- pin: the patch, with a rim of flat metal ---------- */
  function pin(canvas, club, opts = {}) {
    const size = opts.size || 240, small = opts.small ?? size < 120;
    patch(canvas, club, { size, small, form: "shield" });
    const { T } = frame(canvas, size), g = canvas.getContext("2d"), shield = shapes().shield;
    T(g); g.save(); g.clip(shield);
    g.lineWidth = (small ? 7 : 5) * 2; g.strokeStyle = rgb(opts.metal === "gold" ? PAL.gold : PAL.silver); g.stroke(shield);
    g.restore();
    return canvas;
  }

  /* A NATION'S SCARF: the same scarf, from up to three flag colours. The
     panel takes c1, the lettering c2, the ends c3 (striped when there is a
     third colour). Used for BALL 4's scarf rewards (plan §6). */
  function nationClub(n) {
    return { name: n.name, code: n.code, c1: n.c1, c2: n.c2, p: n.c3 ? "stripes" : "plain",
      scarf: { panel: n.c1, letter: n.c2, end: n.c3 || n.c2, ends: n.c3 ? "stripes" : "bars" } };
  }
  const nationScarf = (canvas, n, opts) => scarf(canvas, nationClub(n), opts);
  const nationWave = (canvas, n, opts) => wave(canvas, nationClub(n), opts);

  /* The look's choices (Martijn picks on the board): the patch's form and
     whether a scarf keeps its light knit. Callers pass nothing and get these. */
  const STYLE = { patch: "shield", knit: true };

  return { scarf, wave, patch, pin, nationScarf, nationWave, nationClub, scarfSpec, regions, lead, FONT, clean,
    SHIELD_D, TRIM_D, ROUNDEL_D, TILE_D, PLATES, PAL, STYLE, version: 4 };
});
