/* BALL 4 · CLUB EXPERT: the game (_plans/club-expert.md §1, the rules Martijn accepted; _plans/games-round.md, round 1).

   Pick a club and take its Expert test: 10 multiple choice, Hard, Extreme and Ball only, 20 seconds each, 8 right is a
   pass. Three passes on three different days earn the club's medal. A question from a passed test never comes back, in
   any later test for that club; a failed test's questions may, after the ones you haven't met. Practice is Matchday's
   One club quiz. Loaded by index.html (expNeed) on the first open; the door, the store's load and save and the stubs for
   the Locker and Me are there, next to the Supporter's. A plain script with plain globals, like pl.js.

   THE SHAPE
     - ball4-expert (expertStore, always read fresh): {v, clubs: {slug: {days: {dayKey: right}, used: [ids], medal: dayKey}},
       seen: {slug: [ids]}}. days and used follow the account (assets/sync/sync.js: unions, never a lost pass, and a later
       Fanbase Battle can count clubs and days from them); seen, the questions of failed and abandoned tests, tried last,
       stays on the phone. A club's medal is three days in days, whichever phones they were passed on: medal is only the date.
     - The rules are plain functions of the store (expDeal, expRecord, expState…), so _tests/expert-test.js can run them.
     - EX is the test under way and EXD the last result; neither is saved. A reload is a test abandoned: its questions
       were put on seen as they came up, so reloading to see a kinder test gets you the others first.
     - The clock is the app's (startTimer: a deadline, so going off to look something up costs the seconds it took).
     - The medal is one of the 62 competition medals' family (_brand/competitions): the same rim, ring, disc and slanted
       plate, drawn here as SVG around BALL's generated club patch, never a crest, with the club's name in plain text.

   THE FIX ROUND (4 Dec 2026, _plans/fix-club.md): one way of playing with World Tour and the Euregio Quiz
     - A right answer moves on by itself (EXP_RIGHT_MS); a miss or a timeout shows the right answer and the bank's fact, and waits
       for Next. The tier is on the card and the last question says it's the last. The Leave sheet stops the clock (expHold).
     - One paid go a club a day: tried {slug: dayKey} is the day a go on a club ended without a pass (a fail, a test left after
       an answer, a game for fun, a Challenge a mate). Another go there that day earns no XP, and the result says so. A pass still counts.
     - After the medal the test stays open for fun: nothing is booked, a ten is the club's Perfect 10 (clubs[slug].ten, the day).
     - Challenge a mate: two names, the same ten questions each behind Derby Duel's cover, higher score wins, level is sudden
       death (up to EXP_SUDDEN pairs, the club's hardest left over). Never the medal; the phone's owner (player 1) gets the XP
       for their own answers. Together's "Play for a league" sits on its set-up (TG_SEATS.expert, added here).
     - fan is the club this phone plays for on the Table tab (fanbase.js), the favourite until one is picked. */

const EXP_N = 10, EXP_PASS = 8, EXP_DAYS = 3, EXP_SECS = 20, EXP_SEEN_MAX = 120, EXP_RIGHT_MS = 720, EXP_SUDDEN = 3;
const EXP_QUOTA = [["hard", 5], ["extreme", 3], ["ball", 2]];          // the spread where the club allows it, climbing
const EXP_TIER = { hard: "Hard", extreme: "Extreme", ball: "Ball" };
const EXP_LANDS = [["nl", "Netherlands"], ["be", "Belgium"], ["de", "Germany"], ["en", "England"], ["es", "Spain"], ["it", "Italy"], ["pt", "Portugal"], ["sc", "Scotland"]];
/* the bank spells these three differently from clubs-identity.json (excelsior-rotterdam, oud-heverlee-leuven,
   raal-la-louviere). b6SideImg would fall back on the pool's kit colour, which is black for Excelsior and missing for OH Leuven */
const EXP_LOOKS = {
  excelsior: { code: "EXC", c1: "#e30613", c2: "#151515", p: "stripes" },
  "oh-leuven": { code: "OHL", c1: "#ffffff", c2: "#118a3a", p: "plain" },
  "la-louviere": { code: "LAL", c1: "#118a3a", c2: "#ffffff", p: "plain" },
  "roda-jc": { code: "ROD", c1: "#f7d117", c2: "#151515", p: "plain" },
  "patro-eisden": { code: "PAT", c1: "#660099", c2: "#ffffff", p: "plain" } };

let EX = null, EXD = null, EXP_SLUG = null, EXP_CD = null, EXP_UID = 0, EXP_TIMER = null;
/* the tab a club's page was opened from (pick | table), what the search box holds, and whether the picker is choosing your club for the table */
let EXP_TAB = "pick", EXP_FIND = "", EXP_FOR = null;

/* TOGETHER: Challenge a mate's two places, kept with the party's names as Derby Duel's are (index.html, TG_SEATS) */
try{ if(typeof TG_SEATS !== "undefined" && !TG_SEATS.expert) TG_SEATS.expert = { len: 16, max: () => 2, get: () => ({ n: 2, names: tgPad(partyRaw().names, 2) }),
  put: (n, names) => { tgPad(names, 2).forEach((v, i) => setPartyName(i, v)); }, draw: () => render() }; }catch(e){}

/* ---------- the rules ---------- */
const expClubOf = (s, slug) => (s.clubs && s.clubs[slug]) || { days: {}, used: [] };
const expDaysOf = c => Object.keys(c.days || {}).map(Number).sort((a, b) => a - b);
const expPasses = c => expDaysOf(c).length;
const expWon = c => expPasses(c) >= EXP_DAYS;
const expMedalDay = c => expWon(c) ? (c.medal || expDaysOf(c)[EXP_DAYS - 1]) : null;
/* what the club's page offers: a test, tomorrow, or the medal */
const expState = (c, today) => expWon(c) ? "medal" : (c.days || {})[today] != null ? "tomorrow" : "open";
const expId = r => r.id || r.q;

/* TEN QUESTIONS FOR THIS CLUB, NOW. Never a row of a passed test; the ones you haven't met before the ones from failed
   tests; five, three and two by tier where that holds, and never two with the same answer while there's a choice, since
   one would give the other away. The test climbs: Hard first, Ball last. Null when the club can't fill a test. */
function expDeal(slug, deck, s, rnd){
  rnd = rnd || Math.random;
  const used = new Set(expClubOf(s, slug).used || []), seen = (s.seen || {})[slug] || [], order = EXP_QUOTA.map(q => q[0]);
  const fresh = {}, again = {};
  for(const t of order){
    const rows = ((deck && deck[t]) || []).filter(r => Array.isArray(r.o) && r.o.length >= 4 && r.k != null && !used.has(expId(r)));
    for(let i = rows.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    fresh[t] = rows.filter(r => !seen.includes(expId(r)));
    again[t] = rows.filter(r => seen.includes(expId(r))).sort((a, b) => seen.indexOf(expId(a)) - seen.indexOf(expId(b)));   // the longest ago first
  }
  const out = [], answers = new Set();
  const have = t => out.filter(r => r.tier === t).length;
  const pull = (t, list, want, loose) => { for(let i = 0; i < list.length && want > 0 && out.length < EXP_N;){
    const r = list[i], a = String(r.a).toLowerCase();
    if(!loose && answers.has(a)){ i++; continue; }
    list.splice(i, 1); out.push(Object.assign({}, r, { tier: t })); answers.add(a); want--; } };
  for(const [t, n] of EXP_QUOTA) pull(t, fresh[t], n);
  for(const t of order) pull(t, fresh[t], EXP_N);
  for(const [t, n] of EXP_QUOTA) pull(t, again[t], n - have(t));
  for(const t of order) pull(t, again[t], EXP_N);
  for(const t of order){ pull(t, fresh[t], EXP_N, true); pull(t, again[t], EXP_N, true); }
  if(out.length < EXP_N) return null;
  return out.sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier));
}
/* on the seen list as they come up, so an abandoned test counts as met */
function expMark(s, slug, ids){
  s.seen = s.seen || {};
  const list = (s.seen[slug] || []).filter(x => !ids.includes(x)).concat(ids);
  s.seen[slug] = list.slice(Math.max(0, list.length - EXP_SEEN_MAX));
}
/* a finished test. A pass books the day and retires its ten questions for good; a fail changes nothing but seen */
function expRecord(s, slug, ids, right, day){
  const pass = right >= EXP_PASS;
  if(!pass){ expMark(s, slug, ids); return { pass, medal: false, passes: expPasses(expClubOf(s, slug)) }; }
  s.clubs = s.clubs || {};
  const c = s.clubs[slug] = Object.assign({ days: {}, used: [] }, s.clubs[slug]), had = expWon(c);
  c.days = Object.assign({}, c.days); c.days[day] = Math.max(c.days[day] | 0, right);
  c.used = [...new Set((c.used || []).concat(ids))];
  if(s.seen && s.seen[slug]) s.seen[slug] = s.seen[slug].filter(x => !ids.includes(x));
  if(expWon(c) && !c.medal) c.medal = expDaysOf(c)[EXP_DAYS - 1];
  return { pass, medal: !had && expWon(c), passes: expPasses(c) };
}
/* ONE PAID GO A CLUB A DAY: a go that ended without a pass books the day, and another go on that club that day earns no XP */
const expPaid = (s, slug, day) => !((s.tried || {})[slug] === day);
function expTried(s, slug, day){ s.tried = Object.assign({}, s.tried); s.tried[slug] = day; for(const k of Object.keys(s.tried)) if(s.tried[k] !== day) delete s.tried[k]; }
/* a test after the medal, for fun: everything the club has, the questions met longest ago first (its passed tests' last of all) */
function expDealAny(slug, deck, s, rnd){
  const rows = expDeal(slug, deck, s, rnd);
  if(rows) return rows;
  const c = expClubOf(s, slug), seen = (c.used || []).concat(((s.seen || {})[slug] || []).filter(x => !(c.used || []).includes(x)));
  return expDeal(slug, deck, { clubs: {}, seen: { [slug]: seen } }, rnd);
}
/* CHALLENGE A MATE'S QUESTIONS: a test's ten, then sudden death's from what's left, still climbing (the hardest three of another
   deal), never an answer the ten already have */
function expMateDeal(slug, deck, s, rnd){
  const ten = expDealAny(slug, deck, s, rnd);
  if(!ten) return null;
  const ids = ten.map(expId), c = expClubOf(s, slug), has = new Set(ten.map(r => String(r.a).toLowerCase()));
  const more = expDeal(slug, deck, { clubs: { [slug]: { days: {}, used: (c.used || []).concat(ids) } }, seen: s.seen || {} }, rnd)
    || expDeal(slug, deck, { clubs: { [slug]: { days: {}, used: ids } }, seen: {} }, rnd) || [];
  const sd = more.filter(r => !has.has(String(r.a).toLowerCase())).slice(-EXP_SUDDEN);
  return ten.concat(sd);
}
/* two players' picks: the ten, then sudden death pair by pair. w: 0, 1, or null for the draw that stands; sd: the pair it took */
function expMateResult(by){
  const ten = by.map(p => p.slice(0, EXP_N).filter(Boolean).length);
  if(ten[0] !== ten[1]) return { ten, w: ten[0] > ten[1] ? 0 : 1, sd: 0 };
  for(let i = EXP_N; i < by[1].length; i++) if(!!by[0][i] !== !!by[1][i]) return { ten, w: by[0][i] ? 0 : 1, sd: i - EXP_N + 1 };
  return { ten, w: null, sd: Math.max(0, by[1].length - EXP_N) };
}
/* your club, on the phone's account or in the Daily's save (fav.club is an identity slug, and the bank's are the same) */
function expFav(){
  let f = null;
  try{ f = (acctLocal().fav || {}).club; }catch(e){}
  if(!f) try{ f = (mine().fav || {}).club; }catch(e){}
  const c = f ? bankClub(f) : null;
  return clubExpertReady(c) ? c[0] : null;
}
/* THE PICKER: only clubs at the bar. Your club first, then what you have under way and what you've won, then every country,
   yours first. */
function expPicker(s){
  const rows = BANK_CLUBS.filter(clubExpertReady), fav = expFav();
  const going = rows.filter(r => r[0] !== fav && expPasses(expClubOf(s, r[0]))).sort((a, b) => expPasses(expClubOf(s, b[0])) % EXP_DAYS - expPasses(expClubOf(s, a[0])) % EXP_DAYS).map(r => r[0]);
  const cc = fav ? bankClub(fav)[2] : null;
  const lands = EXP_LANDS.slice().sort((a, b) => (b[0] === cc) - (a[0] === cc))
    .map(([k, name]) => [k, name, rows.filter(r => r[2] === k && r[0] !== fav && !going.includes(r[0])).map(r => r[0])]).filter(l => l[2].length);
  return { fav, going, lands };
}

/* ---------- a club's look ---------- */
function expLook(slug){
  const r = bankClub(slug), name = r ? r[1] : slug;
  return Object.assign({ code: name.slice(0, 3).toUpperCase(), c1: "#123D24", c2: "#F8F1DD", p: "plain" }, clubOf(slug) || EXP_LOOKS[slug] || {}, { name });
}
const expPatchURL = (slug, px) => crestURL(slug, "patch", px, expLook(slug));
const EXP_BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
/* the picker has eighty of these: what isn't drawn yet is filled in a slice per frame, so the page comes up at once */
function expPatch(slug, w, cls){
  const px = w <= 40 ? 96 : w * 3, ready = crestCache.has(slug + "|patch|" + px);
  return '<img class="cxpatch' + (cls ? " " + cls : "") + '" width="' + w + '" height="' + Math.round(w * 7 / 6) + '" alt="" src="' +
    (ready ? expPatchURL(slug, px) : EXP_BLANK) + '"' + (ready ? "" : ' data-cxp="' + slug + '" data-px="' + px + '"') + '>';
}
function expFill(){
  let list; try{ list = [...document.querySelectorAll("img[data-cxp]")]; }catch(e){ return; }
  const step = () => {
    const end = performance.now() + 9;
    while(list.length && performance.now() < end){ const im = list.shift(), u = expPatchURL(im.getAttribute("data-cxp"), +im.getAttribute("data-px")); if(u) im.src = u; im.removeAttribute("data-cxp"); }
    if(list.length) requestAnimationFrame(step);
  };
  step();
}

/* ---------- the medal ---------- */
const EXP_INK = "#0a1f13", EXP_CREAM = "#f4ebd3", EXP_NIGHT = "#0b2416";
const expRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const expHex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
const expMix = (a, b, t) => { const A = expRGB(a), B = expRGB(b); return expHex(A.map((v, i) => v + (B[i] - v) * t)); };
function expLum(h){ const v = expRGB(h).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }
const expContrast = (a, b) => { const x = expLum(a), y = expLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/* the colours a club's medal takes: its first colour on the ring (the second when that is white, night when both are),
   deepened as the leagues' are; the darker of the two on the disc, with the other as its kit pattern */
function expTones(L){
  const light = h => expLum(h) > .8, first = !light(L.c1) ? L.c1 : !light(L.c2) ? L.c2 : EXP_NIGHT;
  const ring = expLum(first) > .33 ? first : expMix(first, "#0b1a12", .3);
  const dark = expLum(L.c1) <= expLum(L.c2) ? L.c1 : L.c2, other = dark === L.c1 ? L.c2 : L.c1;
  const base = light(dark) ? EXP_NIGHT : expMix(dark, "#06140c", .34);
  return { ring, ink: expContrast(EXP_CREAM, ring) >= 3 ? EXP_CREAM : EXP_INK, base, kit: other, drop: expLum(ring) > .1 ? (expContrast(ring, "#0b1a12") > 2.4 ? ring : "#e9b84c") : "#e9b84c" };
}
function expKit(L, col){
  const bar = (x, w) => '<rect x="' + x + '" y="30" width="' + w + '" height="196" fill="' + col + '"/>';
  if(L.p === "stripes") return [48, 88, 128, 168, 208].map(c => bar(c - 10, 20)).join("");
  if(L.p === "hoops") return [62, 102, 142, 182].map(y => '<rect x="30" y="' + y + '" width="196" height="20" fill="' + col + '"/>').join("");
  if(L.p === "halves") return bar(128, 98);
  if(L.p === "band") return bar(96, 64);
  if(L.p === "sash") return '<path d="M30 60L60 30L226 196L196 226z" fill="' + col + '"/>';
  return "";
}
const expStarD = (cx, cy, r) => { let d = ""; for(let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; d += (i ? "L" : "M") + (cx + q * Math.cos(a)).toFixed(2) + " " + (cy + q * Math.sin(a)).toFixed(2); } return d + "z"; };
/* the name on the plate: Jost wide runs about .74 em a letter */
const expFit = name => Math.min(26, 176 / (String(name).length * .74));
/* THE MEDAL, flat (look/mls; ball-look-mls/brief-identity-art.md §4.8): the competition badges' family. A one-tone
   gold rim, the ring in the club's colour with its words upright in Jost, a flat disc (the kit faint, the
   pitch's centre circle), BALL's printed patch, the name in white on the dark plate, three gold stars. Not won yet:
   the same in steel.
   o: stars (how many of the three are lit, default all), mute (not won yet: the medal in steel, its stars still lit),
   year (round the bottom of the ring), art (for the share picture: without the text and the patch, the canvas draws those) */
const EXP_RIM = "#e9b84c", EXP_PLATE = "#111216", EXP_FACE = "Jost, system-ui, sans-serif";
function expMedalSVG(slug, px, o){
  o = o || {};
  const L = expLook(slug), T = expTones(L), C = 128, small = !o.art && px < 96, disc = small ? 112 : 89, id = "cx" + (++EXP_UID) + "-";
  const circle = (r, fill, extra) => '<circle cx="' + C + '" cy="' + C + '" r="' + r + '" fill="' + fill + '"' + (extra || "") + '/>';
  const stars = o.stars == null ? EXP_DAYS : o.stars, ink = T.ink === EXP_INK ? EXP_INK : "#ffffff", cyp = small ? 118 : 108;
  let defs = '<clipPath id="' + id + 'c"><circle cx="' + C + '" cy="' + C + '" r="' + disc + '"/></clipPath>';
  if(o.mute) defs += '<filter id="' + id + 'g" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values=".04"/><feComponentTransfer><feFuncR type="linear" slope=".86" intercept=".1"/><feFuncG type="linear" slope=".86" intercept=".1"/><feFuncB type="linear" slope=".86" intercept=".11"/></feComponentTransfer></filter>';
  const steel = h => o.mute ? '<g filter="url(#' + id + 'g)">' + h + '</g>' : h;
  let b = circle(124, EXP_RIM);
  if(!small){
    b += circle(118, T.ring);
    if(!o.art){
      const top = "Club Expert", bottom = String(o.year || "Three days");
      defs += '<path id="' + id + 'a" d="M' + (C - 100.2) + ' ' + C + 'A100.2 100.2 0 0 1 ' + (C + 100.2) + ' ' + C + '" fill="none"/><path id="' + id + 'b" d="M' + (C - 109.6) + ' ' + C + 'A109.6 109.6 0 0 0 ' + (C + 109.6) + ' ' + C + '" fill="none"/>';
      const ring = (p, s) => '<text fill="' + ink + '" font-family="' + EXP_FACE + '" font-weight="700" font-size="13" letter-spacing=".3"><textPath href="#' + id + p + '" startOffset="50%" text-anchor="middle">' + esc(s) + '</textPath></text>';
      b += ring("a", top) + ring("b", bottom);
    }
    b += circle(93, EXP_RIM);
  }
  b += '<g clip-path="url(#' + id + 'c)">' + circle(disc + 2, T.base) + '<g opacity=".22">' + expKit(L, T.kit) + '</g>' +
    '<g fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-width="1.6"><circle cx="' + C + '" cy="' + cyp + '" r="62"/><path d="M30 ' + cyp + 'H226"/></g></g>';
  b = steel(b);
  if(!o.art){
    const pw = small ? 158 : 118, ph = pw * 7 / 6, py = small ? 128 - ph / 2 - 2 : 42, u = expPatchURL(slug, px < 64 ? 96 : px < 150 ? 180 : 330);
    b += u ? '<image x="' + (C - pw / 2) + '" y="' + py + '" width="' + pw + '" height="' + ph.toFixed(1) + '" href="' + u + '"/>'
      : '<circle cx="' + C + '" cy="' + (small ? 124 : 104) + '" r="' + (small ? 66 : 48) + '" fill="' + L.c1 + '" stroke="' + L.c2 + '" stroke-width="5"/>';
  }
  if(!small && !o.art){
    const up = L.name.toUpperCase(), size = expFit(up), cy = 174, adj = up.length > 13 ? ' textLength="176" lengthAdjust="spacingAndGlyphs"' : "";
    b += steel('<rect x="34" y="' + (cy - 17) + '" width="188" height="34" rx="8" fill="' + EXP_PLATE + '"/>' +
      '<text x="' + C + '" y="' + (cy + size * .36).toFixed(1) + '" text-anchor="middle" fill="#ffffff"' + adj + ' font-family="' + EXP_FACE + '" font-weight="800" font-stretch="semi-expanded" font-size="' + size.toFixed(1) + '">' + esc(up) + '</text>');
  }
  let lit = "";
  if(!small) [0, 1, 2].forEach(i => { lit += '<path d="' + expStarD(C + (i - 1) * 20, 206, i === 1 ? 7.4 : 6.2) + '" fill="' + (i < stars ? EXP_RIM : "#000") + '"' + (i < stars ? "" : ' fill-opacity=".34"') + '/>'; });
  return '<svg class="cxmedal" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="' + px + '" height="' + px + '" role="img" aria-label="' + esc(L.name + " Expert medal") + '"><defs>' + defs + '</defs>' + b + lit + '</svg>';
}

/* ---------- the pieces ---------- */
function expPips(c){
  const n = expPasses(c);
  return '<span class="cxpips" role="img" aria-label="' + n + ' of ' + EXP_DAYS + ' passed">' + [0, 1, 2].map(i => '<i' + (i < n ? ' class="on"' : "") + '></i>').join("") + '</span>';
}
const expDayLabel = k => { const d = new Date(Math.floor(k / 1e4), Math.floor(k / 100) % 100 - 1, k % 100); return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); };
const expDayLong = k => { const d = new Date(Math.floor(k / 1e4), Math.floor(k / 100) % 100 - 1, k % 100); return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); };
/* the three days: what's done with its date and score, then today or tomorrow, then what's after that */
function expPath(c, today, fresh){
  const days = expDaysOf(c), st = expState(c, today);
  const cell = i => {
    const k = days[i];
    if(k != null) return '<div class="cxday done' + (k === fresh ? " new" : "") + '"><i>' + ico("check") + '</i><b>' + esc(expDayLabel(k)) + '</b><small>' + c.days[k] + ' of ' + EXP_N + '</small></div>';
    const next = i === days.length;
    return '<div class="cxday' + (next ? " next" : "") + '"><i>' + (i + 1) + '</i><b>' + (next ? (st === "tomorrow" ? "Tomorrow" : "Today") : "Another day") + '</b><small>' + ["First pass", "Second pass", "The medal"][i] + '</small></div>';
  };
  return '<div class="cxpath" role="list">' + [0, 1, 2].map(cell).join("") + '</div>';
}
function expCountdown(){ return '<span id="cxcd">' + (typeof threeClock === "function" ? threeClock() : "") + '</span>'; }
/* tomorrow's test, to the second; at midnight the page redraws and it's open */
function expClockTick(){
  if(EXP_CD) return;
  const day0 = dayKey();
  try{ EXP_CD = setInterval(() => { const el = document.getElementById("cxcd");
    if(!el){ clearInterval(EXP_CD); EXP_CD = null; return; }
    if(dayKey() !== day0){ clearInterval(EXP_CD); EXP_CD = null; if(EXP_VIEW) render(); return; }
    el.textContent = threeClock(); }, 1000); }catch(e){}
}

/* ---------- the picker ---------- */
/* what the search box matches: the name, its code and the country, without accents ("bayern", "MUN", "scotland") */
const expFold = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const expFindKey = slug => { const L = expLook(slug), r = bankClub(slug), land = r ? (EXP_LANDS.find(l => l[0] === r[2]) || [])[1] : ""; return expFold([L.name, L.code, land, slug.replace(/-/g, " ")].join(" ")); };
function expTile(slug, s){
  const c = expClubOf(s, slug), won = expWon(c), L = expLook(slug);
  return '<button class="cxtile' + (won ? " won" : "") + '" data-cxn="' + esc(expFindKey(slug)) + '" onclick="expPick(\'' + slug + '\')" aria-label="' + esc(L.name + (won ? ", Expert medal" : ", " + expPasses(c) + " of " + EXP_DAYS + " passed")) + '">' +
    '<span class="cxtart">' + (won ? expMedalSVG(slug, 46) : expPatch(slug, 36)) + '</span><span class="cxtn"><b>' + esc(L.name) + '</b>' + (won ? '<small>Expert</small>' : expPips(c)) + '</span></button>';
}
function expHero(slug, s){
  const c = expClubOf(s, slug), won = expWon(c), st = expState(c, dayKey()), L = expLook(slug);
  const line = won ? "Expert since " + expDayLong(expMedalDay(c)) : st === "tomorrow" ? "Passed today. Back tomorrow." : expPasses(c) ? expPasses(c) + " of " + EXP_DAYS + " passed. Today’s test is open." : "Three passes for the medal.";
  return '<button class="cxhero" data-cxn="' + esc(expFindKey(slug)) + '" style="--cg:' + clubColours(L).glow + '" onclick="expPick(\'' + slug + '\')">' + (won ? expMedalSVG(slug, 74) : expPatch(slug, 62)) +
    '<span class="cxhm"><small>Your club</small><b>' + esc(L.name) + '</b><em>' + esc(line) + '</em>' + (won ? "" : expPips(c)) + '</span><span class="cxgo" aria-hidden="true">›</span></button>';
}
/* CLUBS AND TABLE: Club Expert's two tabs. The table is Fanbase Battle's page (fanbase.js), now a tab of this game */
function expTabsHTML(on){
  return '<div class="lgseg lgseg2 cxtabs" role="group" aria-label="Club Expert">' + [["pick", "Clubs"], ["table", "Table"]].map(t =>
    '<button aria-pressed="' + (on === t[0]) + '" onclick="expTab(\'' + t[0] + '\')">' + t[1] + '</button>').join("") + '</div>';
}
function expPickHTML(){
  const s = expertStore(), P = expPicker(s), won = BANK_CLUBS.filter(r => expWon(expClubOf(s, r[0]))).length;
  const grid = list => '<div class="cxgrid">' + list.map(k => expTile(k, s)).join("") + '</div>';
  const league = k => compBadge(CLUB_LEAGUE[k], 26) || "";
  const n = BANK_CLUBS.filter(clubExpertReady).length;
  /* How to play is on a club's page (expClubHTML), not at the foot of this one: a hundred clubs down, nobody reads it.
     A small link under the lead opens the same words (fix round wave 3) */
  return b4Page({ title: "Club Expert", ctx: EXP_FOR ? "Pick your club" : won ? won + (won === 1 ? " medal" : " medals") : "Know your club", back: "expBack()", cls: "cxpage cx-pick", body:
    (EXP_FOR ? '<p class="cxlead cxfor">Which club do you play for on the table? Tap it.</p>' : expTabsHTML("pick") +
      '<p class="cxlead">Ten hard questions, eight right to pass. Pass on three different days and the club’s medal is yours.</p>' +
      /* fix round wave 3: the whole How to play is a tap away up here too (it's at the foot of a club's page) */
      (typeof b4RulesTopHTML === "function" ? b4RulesTopHTML("expert") : "")) +
    '<label class="cxfind"><span class="srsay">Find a club</span><input type="search" id="cxfind" placeholder="Find a club, ' + n + ' to pick from" autocomplete="off" enterkeyhint="search" value="' + esc(EXP_FIND) + '" oninput="expFind(this.value)"></label>' +
    (P.fav ? '<section class="cxland">' + expHero(P.fav, s) + '</section>' : "") +
    (P.going.length ? '<section class="cxland"><div class="b6hdr cxh">Your clubs</div>' + grid(P.going) + '</section>' : "") +
    P.lands.map(([k, name, list]) => '<section class="cxland"><div class="b6hdr cxh">' + league(k) + esc(name) + '<span>' + list.length + '</span></div>' + grid(list) + '</section>').join("") +
    '<p class="cxnone" hidden>No club by that name. Try part of it, like “united”.</p>' });
}
/* THE SEARCH: in place, so the box keeps the keyboard; a section with nothing left in it goes */
function expFind(v){
  EXP_FIND = String(v || "");
  const q = expFold(EXP_FIND);
  try{
    const page = document.querySelector("#stage .cx-pick");
    if(!page) return;
    let any = false;
    page.querySelectorAll(".cxland").forEach(sec => {
      let some = false;
      sec.querySelectorAll("[data-cxn]").forEach(b => { const on = !q || b.getAttribute("data-cxn").includes(q); b.hidden = !on; some = some || on; });
      sec.hidden = !some; any = any || some;
    });
    const none = page.querySelector(".cxnone");
    if(none) none.hidden = any;
  }catch(e){}
}

/* ---------- a club's page ---------- */
const expShowBtn = (slug, c) => '<button class="cxshow won" onclick="expMedalSheet(\'' + slug + '\')" aria-label="' + esc(expLook(slug).name + " Expert medal") + '">' + expMedalSVG(slug, 216, { year: String(expMedalDay(c)).slice(0, 4) }) + '</button>';
function expClubHTML(slug){
  const s = expertStore(), c = expClubOf(s, slug), today = dayKey(), st = expState(c, today), L = expLook(slug), id = "club-" + slug, won = st === "medal";
  needQuiz(id);
  const deck = DECKS[id + "-mc"], n = expPasses(c), paid = expPaid(s, slug, today), wait = '<button class="b4btn gold" disabled>Loading the questions…</button>';
  const mate = deck ? b4Btn("Challenge a mate", "expMateOpen('" + slug + "')", "dark") : "";
  let act;
  /* the medal won: the test stays open for fun, and a mate can still be beaten on it */
  if(won){ act = (deck ? b4Btn("Play it again, for fun", "expStart('" + slug + "')", "gold") : wait) + mate + b4Btn("Share the medal", "expShare('" + slug + "')", "dark"); expPic(slug); }
  else if(st === "tomorrow") act = '<div class="cxnext"><small>Passed today. Come back tomorrow</small><b>' + expCountdown() + '</b></div>' + mate + b4Btn("Pick another club", "expBack()", "dark");
  else if(!deck) act = wait;
  else act = b4Btn("Play", "expStart('" + slug + "')", "gold") + mate;   // was Take the test (fix round wave 3: one start word)
  const ten = c.ten ? '<p class="cxten10"><b>Perfect 10</b>' + esc(expDayLong(c.ten)) + '</p>' : "";
  return b4Page({ title: "Club Expert", ctx: L.name, back: "expBack()", cls: "cxpage cx-club", glow: [clubColours(L).glow], rules: ["expert", "club"], body:
    (won ? expShowBtn(slug, c) : '<div class="cxshow">' + expMedalSVG(slug, 216, { stars: n, mute: true }) + '</div>') +
    (won ? '<p class="cxwon"><b>' + esc(L.name) + ' Expert</b>Since ' + esc(expDayLong(expMedalDay(c))) + '</p>' + ten : "") +
    expPath(c, today) +
    '<div class="cxrules"><span><b>' + EXP_N + '</b>questions</span><span><b>' + EXP_SECS + '</b>seconds each</span><span><b>' + EXP_PASS + '</b>right to pass</span></div>' +
    '<p class="cxlead">' + (won ? "The medal is yours for good. Play on for fun: nothing you do now can lose it, and ten right is a Perfect 10."
      : "Hard, Extreme and Ball. A question from a passed test never comes back.") + '</p>' +
    (!paid && st !== "tomorrow" ? '<p class="cxlead cxnoxp">You’ve had a go at ' + esc(L.name) + ' today. Another one earns no XP' + (won ? "." : ", but a pass still counts.") + '</p>' : "") +
    act + b4Btn("Practise with One club ›", "expPractise('" + slug + "')", "quiet") });
}

/* ---------- the test ---------- */
const expQ = () => EX.rows[EX.i];
const expTestKey = () => (EX.names ? EX.p + ":" : "") + EX.i + (EX.cover ? "c" : EX.shown ? "s" : "q");
/* the tier, on the card and in the band; the last of the ten says it's the last, and the hardest */
function expTierLine(Q){
  if(EX.i >= EXP_N) return "Sudden death · " + EXP_TIER[Q.tier];
  return (EX.i === EXP_N - 1 ? "Last question, the hardest · " : "") + EXP_TIER[Q.tier];
}
function expCtx(Q){
  if(EX.i >= EXP_N) return "Sudden death · " + (EX.i - EXP_N + 1) + " of " + Math.min(EXP_SUDDEN, EX.rows.length - EXP_N);
  return EX.i === EXP_N - 1 ? "Last question · " + EXP_TIER[Q.tier] : "Question " + (EX.i + 1) + " of " + EXP_N + " · " + EXP_TIER[Q.tier];
}
/* Challenge a mate: the two names and their tens so far, the one playing lit */
function expMateStrip(){
  const E = EX, sc = p => p === E.p && !E.cover && E.i < EXP_N ? E.right : E.fin[p] ? E.rights[p] : "–";
  return '<div class="cxmstrip" role="img" aria-label="' + esc(E.names.map((n, p) => n + " " + sc(p)).join(", ")) + '">' +
    E.names.map((n, p) => '<span class="' + (p === E.p ? "on" : "") + '"><b>' + esc(n) + '</b><i>' + sc(p) + '</i></span>').join("") + '</div>';
}
function expTestHTML(){
  if(EX.cover) return expCoverHTML();
  const Q = expQ(), L = expLook(EX.slug), shown = EX.shown, picks = EX.picks, mark = !EX.names && !EX.fun;
  const pip = i => '<i class="' + (i < picks.length ? (picks[i] ? "hit" : "miss") : i === EX.i ? "cur" : "") + (mark && i === EXP_PASS - 1 ? " mark" : "") + '"></i>';
  const opts = Q.o.map((t, i) => '<button class="h2opt' + (shown ? (i === Q.k ? " right" : i === EX.pick ? " wrong" : " dim") : "") + '"' + (shown ? " disabled" : "") + ' onclick="expAnswer(' + i + ')"><span class="k">' + "ABCD"[i] + '</span><span class="t">' + esc(String(t)) + '</span></button>').join("");
  const say = mark ? EX.right + " right so far, " + EXP_PASS + " to pass" : EX.right + " right so far";
  /* a right answer goes on by itself; a miss waits here, under the thumb, with the answer and its fact to read */
  const next = shown && !picks[EX.i] ? goOn(b4Btn(expNextLabel(), "expNext()", "gold"), "cxnextq") : "";
  return b4Page({ title: EX.names ? EX.names[EX.p] : L.name, ctx: expCtx(Q), back: "expAskLeave()", leave: "expAskLeave()", cls: "cxpage cx-test qscreen qfit" + (EX.names ? " cx-mateq" : ""), glow: [clubColours(L).glow], body:
    '<span hidden data-cxk="' + expTestKey() + '"></span>' + (EX.names ? expMateStrip() : "") +
    '<div class="cxbar"><div class="cxten qpips" role="img" aria-label="' + say + '">' + Array.from({ length: EXP_N }, (_, i) => pip(i)).join("") + '</div>' +
      (shown ? '<div class="clock cxclock stop"><div class="bar"><i style="width:' + Math.round(100 * Math.max(0, EX.left) / EXP_SECS) + '%"></i></div><div class="digits">' + Math.max(0, EX.left).toFixed(1) + '</div></div>'
        : '<div class="clock cxclock" id="clock" role="timer"><div class="bar"><i style="width:100%"></i></div><div class="digits">' + EXP_SECS + '.0</div></div>') + '</div>' +
    '<div class="qcard cxq' + (shown ? "" : " qin") + '"><div class="cxtier ' + Q.tier + (EX.i >= EXP_N - 1 ? " last" : "") + '">' + expTierLine(Q) + '</div><div class="qtext">' + esc(String(Q.q)) + '</div><div class="h2mc cxopts">' + opts + '</div>' +
      (shown ? '<div class="cxsay">' + esc(EX.say || "") + '</div>' : "") + '</div>' + next });
}
function expNextLabel(){
  const E = EX;
  if(!E.names) return E.i + 1 < EXP_N ? "Next question" : "See how you did";
  if(E.i < EXP_N - 1) return "Next question";
  if(E.i === EXP_N - 1) return E.p === 0 ? "Done · pass to " + esc(E.names[1]) : expMateLevel() ? "Sudden death" : "See who won";
  if(E.p === 0) return "Done · pass to " + esc(E.names[1]);
  return !!E.picksBy[0][E.i] !== !!E.picksBy[1][E.i] || !expMateMore() ? "See who won" : "Another one each";
}
/* level after both tens (the second player's ten is still counting), with a sudden death question to settle it */
const expMateLevel = () => EX.rights[0] === EX.right && EX.rows.length > EXP_N;
const expMateMore = () => EX.i + 1 < EX.rows.length && EX.i + 1 < EXP_N + EXP_SUDDEN;
/* THE COVER, Derby Duel's: whose turn it is, why, the club, and nothing of the question until they tap */
function expCoverLine(){
  const E = EX, to = E.names[E.p], from = E.names[1 - E.p], club = expLook(E.slug).name;
  if(E.i >= EXP_N){
    if(E.p === 0) return E.i === EXP_N ? "Level at " + E.rights[0] + "–" + E.rights[1] + ". Sudden death: one question each, the same one. One right and one wrong ends it. Tap when you’re ready."
      : "Still level. Another one each. Tap when you’re ready.";
    return E.picksBy[0][E.i] ? from + " got it. " + to + ", get this or it’s over." : from + " missed. " + to + ", get this and it’s yours.";
  }
  if(E.p === 0) return to + " goes first: ten questions on " + club + ", twenty seconds each. " + from + ", look away. Tap when you’re ready.";
  return from + " got " + E.rights[0] + " of " + EXP_N + ". " + to + ", the same ten are yours now. " + from + ", no hints. Tap when you’re ready.";
}
function expCoverHTML(){
  const E = EX, L = expLook(E.slug), to = E.names[E.p], Q = expQ(), sd = E.i >= EXP_N;
  return b4Page({ title: "Challenge a mate", ctx: sd ? "Sudden death" : L.name, back: "expAskLeave()", leave: "expAskLeave()", cls: "cxpage cx-cover qfit", glow: [clubColours(L).glow], body:
    '<span hidden data-cxk="' + expTestKey() + '"></span>' + expMateStrip() +
    '<div class="cxcover">' + b4Q("Give the phone to " + esc(to), esc(expCoverLine())) +
    '<div class="cxart" style="--cg:' + clubColours(L).glow + '">' + expPatch(E.slug, 104) + '<b>' + esc(L.name) + '</b><i class="cxtier ' + (sd ? Q.tier : "") + '">' + (sd ? "One question · " + EXP_TIER[Q.tier] : EXP_N + " questions · " + EXP_SECS + " seconds each") + '</i></div>' +
    b4Btn("I’m " + esc(to) + " · show my question" + (sd ? "" : "s"), "expUncover()", "gold") + '</div>' });
}
function expUncover(){
  if(!EX || !EX.cover) return;
  audio();
  EX.cover = false;
  expShow();
}
function expShow(){
  const Q = expQ();
  EX.shown = false; EX.pick = null; EX.say = ""; EX.left = EXP_SECS;
  /* on the seen list as it comes up; on one phone, what the phone's owner has seen */
  if(!EX.names || EX.p === 0){ const s = expertStore(); expMark(s, EX.slug, [expId(Q)]); expertSave(s); }
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  startTimer(EXP_SECS, expTimeUp, "expert:" + EX.n + ":" + (EX.p | 0) + ":" + EX.i);
}
function expAnswer(i){
  if(!EX || EX.shown || EX.cover) return;
  audio();
  EX.left = Math.max(0, (T.deadline - performance.now()) / 1000);
  stopTimer();
  expReveal(i);
}
function expTimeUp(){ if(!EX || EX.shown || EX.cover) return; EX.left = 0; stopTimer(); expReveal(-1); }
/* a miss: the right answer, and the bank's fact when it has one */
const expMissLine = (Q, i) => (i < 0 ? "Out of time. " : "") + "It was " + String(Q.o[Q.k]) + "." + (Q.sub ? " " + String(Q.sub) : "");
function expReveal(i){
  const Q = expQ(), ok = i === Q.k, own = !EX.names || EX.p === 0;
  EX.shown = true; EX.pick = i; EX.picks.push(ok);
  if(ok && EX.i < EXP_N) EX.right++;
  /* XP: the phone's owner's answers, on the day's first go at this club (expPaid) */
  if(own && EX.paid) try{ playAdd(EX, progAnswer({ ok, tier: Q.tier, topic: topicKey("club-" + EX.slug) || "general" })); }catch(e){}
  try{ if(ok) fb.correct(null); else if(i >= 0) fb.wrong(null); else fb.run = 0; }catch(e){}
  const miss = EX.picks.slice(0, EXP_N).filter(x => !x).length, gone = !EX.names && !EX.fun && !ok && EX.i < EXP_N && miss === EXP_N - EXP_PASS + 1;
  EX.say = ok ? "Right." : expMissLine(Q, i) + (gone ? " Eight’s out of reach now. Play on for the practice, or leave it here." : "");
  try{ a11ySay(EX.say); }catch(e){}
  render();
  if(ok) expStreakFx();
  /* a right answer goes on by itself, after a moment to see it go green */
  if(ok){ clearTimeout(EXP_TIMER); const run = EX, at = EX.i, p = EX.p; EXP_TIMER = setTimeout(() => { EXP_TIMER = null; if(EX === run && EX.shown && EX.i === at && EX.p === p) expNext(); }, EXP_RIGHT_MS); }
}
/* FUN ROUND: THE STREAK ON THE SEGMENTS. Three right in a row and each next one flashes its segment in the logo's stripes
   (the kit's streak, silent: the answer has its chime); ten from ten, the whole row waves */
function expStreakFx(){
  try{
    const f = typeof fxk === "function" && fxk(); if(!f || !EX) return;
    let run = 0; for(let k = EX.picks.length - 1; k >= 0 && EX.picks[k]; k--) run++;
    if(run < 3) return;
    const row = document.querySelector("#stage .cx-test .cxten"); if(!row) return;
    const n = EX.picks.length;
    f.streak(row, n >= EXP_N && run >= EXP_N ? EXP_N : n, EXP_N, { sound: false });
  }catch(e){}
}
/* the result's moment (fun round): a Perfect 10 celebrates as one, and one short gets its beat (the row shudders, a buzz) */
function expDoneFx(D){
  try{
    const f = typeof fxk === "function" && fxk(); if(!f || !D || D.mate) return;
    if(D.right === EXP_N && !D.medal) f.celebrate("perfect", { moment: (typeof CELEB !== "undefined" && CELEB.live) || undefined, at: "#stage .cx-done .b4q b" });
    else if(!D.pass && !D.fun && EXP_PASS - D.right === 1){ f.wrong("#stage .cx-done .cxten", { delay: 260, sound: false }); setTimeout(() => f.haptic("wrong"), 260); }
  }catch(e){}
}
function expNext(){
  if(!EX || !EX.shown) return;
  audio();
  clearTimeout(EXP_TIMER); EXP_TIMER = null;
  if(EX.names) return expMateNext();
  EX.i++;
  if(EX.i >= EX.rows.length || EX.i >= EXP_N) return expFinish();
  expShow();
}
/* CHALLENGE A MATE: a player's ten, the cover, the other's ten; level, sudden death a pair at a time */
function expMateNext(){
  const E = EX, at = (p, i) => { E.p = p; E.i = i; E.picks = E.picksBy[p]; E.cover = true; E.shown = false; E.pick = null; E.say = ""; render(); try{ window.scrollTo(0, 0); }catch(e){} };
  if(E.i < EXP_N - 1){ E.i++; return expShow(); }
  if(E.i === EXP_N - 1){
    E.rights[E.p] = E.right; E.fin[E.p] = true; E.right = 0;
    if(E.p === 0) return at(1, 0);
    return E.rights[0] === E.rights[1] && E.rows.length > EXP_N ? at(0, EXP_N) : expMateFinish();
  }
  if(E.p === 0) return at(1, E.i);
  if(!!E.picksBy[0][E.i] !== !!E.picksBy[1][E.i] || !expMateMore()) return expMateFinish();
  at(0, E.i + 1);
}
function expFinish(){
  clearTimeout(EXP_TIMER); EXP_TIMER = null; stopTimer();
  const { slug, rows, right, picks } = EX, fun = !!EX.fun, s = expertStore(), day = dayKey();
  const R = fun ? { pass: false, medal: false, passes: expPasses(expClubOf(s, slug)) } : expRecord(s, slug, rows.slice(0, EXP_N).map(expId), right, day);
  /* after the medal: ten right is the club's Perfect 10, the first day it was done */
  let ten = false;
  if(fun && right === EXP_N && s.clubs && s.clubs[slug] && !s.clubs[slug].ten){ s.clubs[slug].ten = day; ten = true; }
  if(!R.pass) expTried(s, slug, day);
  expertSave(s);
  /* Your games (index.html, playLog): the test, with the XP its answers gave */
  try{ playLog({ game: "expert", xp: EX.xp, score: right, of: EXP_N, label: expLook(slug).name + " · " + right + " of " + EXP_N + (R.medal ? " · the medal" : R.pass ? " · pass" : fun ? " · for fun" : "") }); }catch(e){}
  try{ progSave(progLoad()); }catch(e){}
  try{ tlmEvent("expert_done", { right, pass: R.pass ? 1 : 0, medal: R.medal ? 1 : 0 }); }catch(e){}
  EXD = { slug, right, picks, pass: R.pass, medal: R.medal, passes: R.passes, day, fun, ten, paid: !!EX.paid, xp: EX.xp | 0 };
  EX = null; EXP_VIEW = "done";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  if(R.medal) return expMoment(slug);
  if(R.pass || ten) try{ celebrate(3, { type: "expertPass", n: 60 }); ching(); }catch(e){}
  expDoneFx(EXD);
}
function expMateFinish(){
  clearTimeout(EXP_TIMER); EXP_TIMER = null; stopTimer();
  const E = EX, R = expMateResult(E.picksBy), s = expertStore(), day = dayKey(), L = expLook(E.slug);
  /* the owner's go at this club today: the next one earns no XP. Never the medal: nothing else is booked */
  expTried(s, E.slug, day); expertSave(s);
  try{ progSave(progLoad()); }catch(e){}
  const keys = R.ten.map((t, p) => t * 10 + (R.w === p ? 1 : 0));
  try{ playLog({ game: "expert", xp: E.xp, score: R.ten[0], of: EXP_N, result: R.w == null ? "D" : R.w === 0 ? "W" : "L",
    label: E.names[0] + " " + R.ten[0] + "–" + R.ten[1] + " " + E.names[1] + " · " + L.name + (R.sd ? " · sudden death" : "") }); }catch(e){}
  try{ if(typeof tgSend === "function") tgSend(E, "expert", R.ten, keys); }catch(e){}   // Together: the result, for a league
  EXD = { mate: true, slug: E.slug, names: E.names, by: E.picksBy, ten: R.ten, w: R.w, sd: R.sd, xp: E.xp | 0, paid: !!E.paid };
  EX = null; EXP_VIEW = "done";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  if(R.w != null) try{ celebrate(3, { type: "derbyWin", n: 60 }); ching(); }catch(e){}
}
/* THE CLOCK STOPS UNDER A SHEET: what's left is kept, and the same question goes on from there once the sheet is gone, however it
   went (Keep going, the scrim, Escape, a swipe). Leaving stops the clock for good (stopTimer clears its key) */
function expHold(){
  try{
    if(!T.raf || !EX || EX.shown || EX.cover) return;
    const key = T.key, left = Math.max(0, T.deadline - performance.now()), o = document.getElementById("overlay");
    cancelAnimationFrame(T.raf); T.raf = null;
    const back = () => {
      if(T.key !== key || T.raf || !EX) return;
      if(o && o.classList.contains("show")) return setTimeout(back, 120);
      T.deadline = performance.now() + left; T.raf = requestAnimationFrame(tickTimer);
    };
    setTimeout(back, 120);
  }catch(e){}
}
/* ONE LEAVE SHEET (gold is Keep going), with the clock stopped while it's up */
function expAskLeave(){
  audio();
  if(EXP_TIMER) return;   // a right answer is landing: a moment, and it's the next question
  const mate = EX && EX.names, fun = EX && EX.fun;
  sheet('<h2>' + (mate ? "Leave the game?" : "Leave the test?") + '</h2><p>' + (mate ? "Nobody wins, and nothing counts." : fun ? "Nothing is lost: the medal stays yours." :
    "It won’t count, and the questions you’ve seen may come back in another test.") + '</p>' +
    '<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="expLeave()">Leave</button>');
  expHold();
}
function expLeave(){
  audio(); stopTimer();
  clearTimeout(EXP_TIMER); EXP_TIMER = null;
  const slug = EX ? EX.slug : EXP_SLUG;
  /* a go left after an answer is a go: another one today earns no XP */
  if(EX && (EX.picksBy ? EX.picksBy[0] : EX.picks).length){ const s = expertStore(); expTried(s, slug, dayKey()); expertSave(s); }
  try{ progSave(progLoad()); }catch(e){}
  EX = null; EXP_SLUG = slug; EXP_VIEW = "club"; closeSheet(); render();
}
/* the line under a revealed question reports this question, not whatever Matchday has parked */
function expQrep(){
  if(!EX || !EX.shown || EX.cover) return null;
  const Q = expQ(), anchor = document.querySelector("#stage .cxq");
  return Q && anchor ? { q: Q.q, a: Q.o[Q.k], deck: "club-" + EX.slug, tier: Q.tier, anchor } : null;
}

/* ---------- the result ---------- */
/* what the go earned, honestly: its XP, or why there was none */
/* the XP line, one look in every game (index.html xpLineHTML, the sweep). A test taken again the same day earns none, and says why */
function expXpLine(D, name){
  if(!D.paid) return '<p class="cxxp">' + esc("No XP for this one: it was another go at " + name + " on the same day." + (D.pass ? " The pass still counts." : "")) + '</p>';
  return typeof xpLineHTML === "function" ? xpLineHTML(D.xp, D.mate ? D.names[0] : "") : "";
}
function expDoneHTML(){
  const D = EXD;
  if(D.mate) return expMateDoneHTML();
  const s = expertStore(), c = expClubOf(s, D.slug), L = expLook(D.slug), left = EXP_DAYS - D.passes, won = expWon(c);
  const ten = '<div class="cxten qpips big" role="img" aria-label="' + D.right + ' of ' + EXP_N + ' right">' + D.picks.map(ok => '<i class="' + (ok ? "hit" : "miss") + '"></i>').join("") + '</div>';
  const xpp = expXpLine(D, L.name);
  const score = b4Score({ home: { name: L.name, short: L.code, club: L, flag: expPatchURL(D.slug, 120) }, score: D.right + "/" + EXP_N, label: D.fun ? "Just for fun" : D.pass ? "Pass " + Math.min(D.passes, EXP_DAYS) + " of " + EXP_DAYS : "Eight to pass" });
  const home = b4Btn("Home", "expHome()", "quiet");
  let body;
  if(D.fun){
    body = b4Q(D.right === EXP_N ? "Perfect 10" : D.right + " of " + EXP_N, D.ten ? "Ten out of ten. That’s a Perfect 10, and it goes on " + esc(L.name) + "’s page." :
      D.right === EXP_N ? "Ten out of ten again." : "Just for fun: the medal is yours already, and nothing here can change that.") + ten + xpp +
      b4Btn("Play again", "expStart('" + D.slug + "')", "gold") + b4Btn("Challenge a mate", "expMateOpen('" + D.slug + "')", "dark") + home;
  } else if(won && D.pass){
    body = b4Q(esc(L.name) + " Expert", "Three passes on three different days. It’s yours.") + expShowBtn(D.slug, c) + ten + xpp + expPath(c, D.day, D.day) +
      b4Btn("Share the medal", "expShare('" + D.slug + "')", "gold") + b4Btn("Pick another club", "expBackAll()", "dark") + home;
  } else if(D.pass){
    body = b4Q(D.right === EXP_N ? "Perfect 10" : "Passed", (D.right === EXP_N ? "Ten from ten, and a pass. " : D.right + " of " + EXP_N + ". ") + (left === 1 ? "One more day and the medal is yours." : "Two more days and the medal is yours.")) + ten + xpp + expPath(c, D.day, D.day) +
      '<div class="cxnext"><small>Come back tomorrow</small><b>' + expCountdown() + '</b></div>' +
      '<p class="cxlead">These ten are gone for good. Tomorrow’s test is all new questions.</p>' + b4Btn("Pick another club", "expBackAll()", "gold") +
      b4Btn("See the table ›", "expTab('table')", "quiet") + home;
  } else {
    const short = EXP_PASS - D.right;
    body = b4Q(short === 1 ? "One short" : "Not this time", D.right + " of " + EXP_N + (short === 1 ? ". One more right and it was a pass." : ", " + short + " short.") + " Try again whenever you like" + (D.paid ? ": another go today earns no XP, but a pass still counts." : ".")) + ten + xpp + expPath(c, D.day) +
      b4Btn("Try again", "expStart('" + D.slug + "')", "gold") + b4Btn("Practise with One club", "expPractise('" + D.slug + "')", "dark") + home;
  }
  return b4Page({ title: "Club Expert", ctx: L.name, back: "expBack()", score, cls: "cxpage cx-done", body });
}
/* FULL TIME WITH FRIENDS (the fix round's shared pattern, Letter Box's party full time): everyone, sorted, a shared place for a
   level score, the phone's owner lit; no rating */
function expFullTable(names, scores, places, subs){
  const order = names.map((_, i) => i).sort((a, b) => places[a] - places[b] || a - b);
  return stdHTML({ label: "Full time", rank: true, crest: false, fit: true, head: "Player", cls: "cxfull",
    cols: [{ k: "r", h: "Right", b: true, w: 64, a: "right" }],
    rows: order.map(i => ({ pos: places[i], tie: places.filter(p => p === places[i]).length > 1, name: esc(names[i]), sub: subs && subs[i] ? esc(subs[i]) : "", me: i === 0, vals: { r: scores[i] } })) });
}
function expMateDoneHTML(){
  const D = EXD, L = expLook(D.slug), n = D.names, w = D.w;
  const head = w == null ? "All square" : esc(n[w]) + " wins";
  const sub = w == null ? (D.sd ? "Level after ten, and after sudden death. The draw stands." : "Level after ten, and no question left to settle it.")
    : D.sd ? "Level at " + D.ten[0] + "–" + D.ten[1] + " after ten, settled in sudden death." : D.ten[w] + "–" + D.ten[1 - w] + " on " + esc(L.name) + ".";
  const places = w == null ? [1, 1] : w === 0 ? [1, 2] : [2, 1];
  const subs = n.map((_, p) => D.sd && w === p ? "Won it in sudden death" : "");
  return b4Page({ title: "Challenge a mate", ctx: L.name + " · Full time", back: "expBack()", cls: "cxpage cx-done cx-matedone", glow: [clubColours(L).glow], body:
    b4Q(head, sub) + expXpLine(D, L.name) + expFullTable(n, D.ten, places, subs) +
    '<p class="cxlead cxsmall">It never counts for the medal.</p>' +
    b4Btn("Play again", "expMateAgain()", "gold") + b4Btn("Home", "expHome()", "quiet") });
}
/* THE THIRD PASS: the medal is struck, in front of everything, and it stays on the page behind when you close this */
function expMoment(slug){
  const c = expClubOf(expertStore(), slug), L = expLook(slug), o = document.createElement("div");
  o.className = "pgmoment cxmoment";
  o.innerHTML = '<div class="pgm-in"><div class="cxstrike"><i class="cxrays" aria-hidden="true"></i>' + expMedalSVG(slug, 248, { year: String(expMedalDay(c)).slice(0, 4) }) + '<i class="cxshine" aria-hidden="true"></i></div>' +
    '<span class="pgm-k">Club Expert</span><h2>' + esc(L.name) + ' Expert</h2><p>Three passes on three different days. Thirty questions, and not one of them twice.</p>' +
    '<button class="b6cta" onclick="expShare(\'' + slug + '\')">Share the medal</button><button class="b6dark" onclick="expMomentClose(this)">Done</button></div>';
  document.body.appendChild(o);
  requestAnimationFrame(() => o.classList.add("on"));
  try{ celebrate(4, { type: "expertMedal", n: 170 }); slamfx(); haptic("goal"); }catch(e){}
  expPic(slug);
}
function expMomentClose(btn){ audio(); const o = btn.closest(".pgmoment"); if(o){ o.classList.remove("on"); setTimeout(() => o.remove(), 260); } }

/* ---------- challenge a mate: the set-up ---------- */
function expMateOpen(slug){ audio(); try{ haptic("select"); }catch(e){} EXD = null; EXP_SLUG = slug; EXP_VIEW = "mate"; render(); try{ window.scrollTo(0, 0); }catch(e){} }
function expMateHTML(){
  const slug = EXP_SLUG, L = expLook(slug), raw = partyRaw().names || [], paid = expPaid(expertStore(), slug, dayKey());
  const box = i => '<input class="partyname" maxlength="16" autocomplete="off" placeholder="Player ' + (i + 1) + '" aria-label="Player ' + (i + 1) + '" value="' + esc(String(raw[i] || "")) + '" oninput="expMateName(' + i + ',this.value)">';
  return b4Page({ title: "Challenge a mate", ctx: L.name, back: "expBack()", cls: "cxpage cx-mate", glow: [clubColours(L).glow], body:
    '<div class="cxart" style="--cg:' + clubColours(L).glow + '">' + expPatch(slug, 84) + '<b>' + esc(L.name) + '</b></div>' +
    '<p class="cxlead">Two of you, one phone. You each get the same ten questions on ' + esc(L.name) + ', one after the other, and the phone goes across in between. Higher score wins. Level after ten is sudden death.</p>' +
    '<div class="partynames cxnames">' + box(0) + box(1) + '</div>' +
    '<div class="cxrules"><span><b>' + EXP_N + '</b>questions each</span><span><b>' + EXP_SECS + '</b>seconds each</span><span><b>' + EXP_SUDDEN + '</b>sudden death</span></div>' +
    '<p class="cxlead cxsmall">Player 1 is this phone’s owner: only their answers earn XP' + (paid ? "" : ", and not today, after a go at " + esc(L.name) + " already") + '. It never counts for the medal.</p>' +
    b4Btn("Kick off", "expMateKick()", "gold") });
}
/* a name changes nothing else on the page: a redraw would throw the tap on Kick off away */
function expMateName(i, v){ setPartyName(i, v); }
function expMateKick(){
  audio();
  try{ document.activeElement.blur(); }catch(e){}
  const names = partyNames().slice(0, 2);
  if(names[0].trim().toLowerCase() === names[1].trim().toLowerCase()) return toast("Two different names, or nobody will know who won", true);
  expMateGo(EXP_SLUG, names);
}
function expMateGo(slug, names){
  const deck = DECKS["club-" + slug + "-mc"], s = expertStore();
  if(!deck){ needQuiz("club-" + slug); return toast("Those questions are still loading, give it a second", true); }
  const rows = expMateDeal(slug, deck, s);
  if(!rows) return toast("We’re short of questions for this club. Try another one.", true);
  try{ wakeLock(); }catch(e){}
  clearTimeout(EXP_TIMER); EXP_TIMER = null;
  const by = [[], []];
  EX = { slug, rows, names: names.slice(0, 2), p: 0, i: 0, cover: true, picksBy: by, picks: by[0], right: 0, rights: [0, 0], fin: [false, false], shown: false, pick: null, say: "", left: EXP_SECS,
    paid: expPaid(s, slug, dayKey()), n: ++EXP_UID };
  try{ if(typeof tgTake === "function") EX.tg = tgTake("expert", EX.names); }catch(e){}   // Together: who of the two plays for a league (index.html)
  EXD = null; EXP_SLUG = slug; EXP_VIEW = "test";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function expMateAgain(){ audio(); if(EXD && EXD.mate) expMateGo(EXD.slug, EXD.names); }

/* ---------- getting about ---------- */
function expPick(slug){
  audio(); try{ haptic("select"); }catch(e){}
  /* choosing your club for the table: it's kept, and the table comes back with it */
  if(EXP_FOR === "fan"){ const s = expertStore(); s.fan = slug; expertSave(s); EXP_FOR = null; EXP_FIND = ""; return expTab("table"); }
  if(EXP_VIEW === "pick") EXP_TAB = "pick";
  EXP_SLUG = slug; EXP_VIEW = "club"; render(); try{ window.scrollTo(0, 0); }catch(e){}
}
/* the two tabs. The table is fanbase.js's page, loaded beside this one (fanNeed in index.html) */
function expTab(t){
  audio(); try{ haptic("select"); }catch(e){}
  EXP_FOR = null; FAN_FROM = null;
  if(t === "table"){
    EXP_VIEW = null; EXP_TAB = "table"; FAN_VIEW = "table";
    if(!fanNeed(() => { if(FAN_VIEW){ fanOpened(); render(); try{ window.scrollTo(0, 0); }catch(e){} } })) render();
    return;
  }
  FAN_VIEW = null; EXP_TAB = "pick"; EXP_VIEW = "pick"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function expStart(slug){
  audio();
  clearTimeout(EXP_TIMER); EXP_TIMER = null;
  const s = expertStore(), deck = DECKS["club-" + slug + "-mc"], st = expState(expClubOf(s, slug), dayKey()), fun = st === "medal";
  if(st === "tomorrow") return render();
  if(!deck){ needQuiz("club-" + slug); return toast("Those questions are still loading, give it a second", true); }
  const rows = fun ? expDealAny(slug, deck, s) : expDeal(slug, deck, s);
  if(!rows) return toast("We’re short of questions for this club. Try another one.", true);
  try{ wakeLock(); }catch(e){}
  EX = { slug, rows, i: 0, picks: [], right: 0, shown: false, pick: null, say: "", left: EXP_SECS, fun, paid: expPaid(s, slug, dayKey()), n: ++EXP_UID };
  EXD = null; EXP_SLUG = slug; EXP_VIEW = "test";
  expShow();
}
function expClose(){
  const from = EXP_FROM;
  clearTimeout(EXP_TIMER); EXP_TIMER = null;
  EXP_VIEW = null; EXP_SLUG = null; EXD = null; EX = null; EXP_FROM = "home"; EXP_TAB = "pick"; EXP_FOR = null;
  if(from === "locker") return openLocker();
  if(from === "me") return openMe();
  if(from === "euregio") return ezReturn();
  render();
  try{ feelScrollBack("home"); }catch(e){}
}
/* HOME, from a result: straight out, wherever Club Expert was opened from */
function expHome(){
  audio();
  clearTimeout(EXP_TIMER); EXP_TIMER = null; stopTimer();
  try{ document.querySelectorAll(".cxmoment").forEach(e => e.remove()); }catch(e){}
  EX = null; EXD = null; EXP_VIEW = null; EXP_SLUG = null; EXP_FROM = "home"; EXP_TAB = "pick"; EXP_FOR = null; FAN_VIEW = null; FAN_FROM = null;
  goHome();
}
function expBack(){
  audio();
  try{ document.querySelectorAll(".cxmoment").forEach(e => e.remove()); }catch(e){}
  if(EXP_VIEW === "done" || EXP_VIEW === "mate"){ EXP_VIEW = "club"; EXD = null; render(); return; }
  if(EXP_VIEW === "club" && (EXP_FROM === "fanbase" || EXP_FROM === "euregio")) return expClose();
  /* a club opened from the table goes back to the table */
  if(EXP_VIEW === "club" && EXP_TAB === "table" && typeof fanRender === "function"){ EXP_VIEW = null; FAN_VIEW = "table"; render(); try{ feelScrollBack("fanbase:table"); }catch(e){} return; }
  if(EXP_VIEW === "club"){ EXP_VIEW = "pick"; render(); try{ feelScrollBack("expert:pick"); }catch(e){} return; }
  if(EXP_VIEW === "pick" && EXP_FOR){ EXP_FOR = null; return expTab("table"); }
  expClose();
}
function expBackAll(){ audio(); EXD = null; EXP_TAB = "pick"; EXP_VIEW = "pick"; render(); try{ feelScrollBack("expert:pick"); }catch(e){} }
/* PRACTICE is Matchday's One club: "Which questions?" with this club chosen. b4StartPitch opens that step and clears the choice
   beside the league's deck, so the club is chosen after it (it used to be before, and the player landed on the league instead) */
function expPractise(slug){
  audio();
  const id = "club-" + slug, Q = QUIZZES[id], at = EXP_VIEW;
  if(!Q) return;
  needQuiz(id); needPool(Q.pool);
  const go = () => {
    clearTimeout(EXP_TIMER); EXP_TIMER = null; stopTimer();
    EXP_VIEW = null; EX = null; EXD = null;
    b4StartPitch(Q.pool, Q.league);
    b4QOwn = true; b4QView = "club"; b4QClub = id;
    render();
  };
  if(POOLS[Q.pool] && TEAMS[Q.pool]) return go();
  toast("Getting " + expLook(slug).name + "’s squad, one moment");
  let n = 0;
  const wait = () => { if(EXP_VIEW !== at) return; if(TEAMS[Q.pool]) return go(); if(++n < 40) setTimeout(wait, 200); else toast("That didn’t load. Try again in a moment.", true); };
  setTimeout(wait, 200);
}

/* ---------- the medals elsewhere ---------- */
const expWonList = s => BANK_CLUBS.map(r => r[0]).filter(k => expWon(expClubOf(s, k))).sort((a, b) => expMedalDay(expClubOf(s, b)) - expMedalDay(expClubOf(s, a)));
function expShelfHTML(){
  const s = expertStore();
  return '<div class="lkshelf cxshelf">' + expWonList(s).map(k => '<button class="lktro cxm" onclick="expMedalSheet(\'' + k + '\')" aria-label="' + esc(expLook(k).name + " Expert medal") + '">' + expMedalSVG(k, 66) + '<b>' + esc(expLook(k).name) + '</b><span>EXPERT</span></button>').join("") + '<i class="lkplank"></i></div>';
}
function expMeHTML(){
  const s = expertStore(), list = expWonList(s), n = list.length;
  return '<div class="b6hdr cxmeh">Expert medals<button onclick="openExpert(\'me\')">Club Expert ›</button></div><div class="cxmerow">' + list.slice(0, 5).map(k => '<button onclick="expMedalSheet(\'' + k + '\')" aria-label="' + esc(expLook(k).name + " Expert medal") + '">' + expMedalSVG(k, 56) + '</button>').join("") +
    (n > 5 ? '<button class="cxall" onclick="openLocker()">All ' + n + ' ›</button>' : "") + '</div>';
}
function expMedalSheet(slug){
  audio();
  const c = expClubOf(expertStore(), slug), L = expLook(slug);
  if(!expWon(c)) return;
  expPic(slug);
  sheet('<div class="cxsheet">' + expMedalSVG(slug, 220, { year: String(expMedalDay(c)).slice(0, 4) }) + '<h2>' + esc(L.name) + ' Expert</h2><p>Passed on ' + esc(expDaysOf(c).slice(0, EXP_DAYS).map(expDayLabel).join(", ")) + '.</p>' +
    b4Btn("Share", "expShare('" + slug + "')", "gold") + b4Btn("Close", "closeSheet()", "quiet") + '</div>');
}

/* ---------- the share ---------- */
function expShareText(slug){
  return "BALL · " + expLook(slug).name + " Expert, 3 of 3\nThree tests on three different days, never the same question twice.\nHow well do you know your club?\nballquiz.app";
}
/* the medal for the picture: the SVG's rim, ring and disc, then the patch, the plate and the lettering on the canvas, since
   text in an SVG image can't use the page's fonts */
function expArc(x, str, cx, cy, r, top, size, track, ink){
  x.font = "700 " + size + "px Jost, sans-serif"; x.fillStyle = ink; x.textAlign = "center"; x.textBaseline = "alphabetic";
  const ch = [...str], ws = ch.map(k => x.measureText(k).width + track), total = ws.reduce((a, b) => a + b, 0) - track;
  let a = top ? -Math.PI / 2 - total / 2 / r : Math.PI / 2 + total / 2 / r;
  ch.forEach((k, i) => { const w = (ws[i] - track) / 2 / r, m = top ? a + w : a - w;
    x.save(); x.translate(cx + r * Math.cos(m), cy + r * Math.sin(m)); x.rotate(top ? m + Math.PI / 2 : m - Math.PI / 2); x.fillText(k, 0, 0); x.restore();
    a += (top ? 1 : -1) * ws[i] / r; });
}
function expImage(src){ return new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; }); }
/* THE SHARE PICTURE, in the MLS look (look/mls, phase 3): the share frame of index.html (shareFrame and its friends:
   the page's dark, the logo, Jost, sharePal's colours) with the club's own two colours glowing in the top corners,
   the way its page glows; the medal as it is, its arcs and its name bar included (that is the medal's art); then the
   line and its reason under it. The fonts and the logo's ball are asked for first, so the picture is right the first
   time it is drawn (it is drawn ahead of the tap: expPic) */
async function expCanvas(slug){
  if(typeof document === "undefined" || !document.createElement || typeof shareCanvas !== "function") return null;
  const cv = shareCanvas(1080, 1350);
  if(!cv) return null;
  const { c, x } = cv, P = sharePal(), W = 1080, H = 1350;
  const S = expertStore(), rec = expClubOf(S, slug), L = expLook(slug), T = expTones(L), year = String(expMedalDay(rec) || dayKey()).slice(0, 4);
  await shareReady(); await shareHeadReady();
  const own = clubOf(slug) || L;
  shareFrame(x, W, H, P, shareGlowOf([own.c1, own.c2]));
  shareHead(x, W, P, year);
  shareTitle(x, W, P, 262, "Club Expert", "Three tests on three different days");
  /* the medal, a 256 box scaled to 720 */
  const size = 720, mx = (W - size) / 2, my = 370, k = size / 256, C = 128, svg = expMedalSVG(slug, size, { art: true, stars: EXP_DAYS });
  const im = await expImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
  x.save(); x.shadowColor = "rgba(0,0,0,.5)"; x.shadowBlur = 46; x.shadowOffsetY = 20; if(im) x.drawImage(im, mx, my, size, size); x.restore();
  x.save(); x.translate(mx, my); x.scale(k, k);
  /* the medal's own words, plate and name, as expMedalSVG draws them (look/mls: flat, Jost) */
  const ink = T.ink === EXP_INK ? EXP_INK : "#ffffff";
  expArc(x, "Club Expert", C, C, 100.2, true, 13, .3, ink); expArc(x, year, C, C, 109.6, false, 13, .3, ink);
  /* the club's shirt, its patch (look/crest-shirt), an SVG drawn in at the medal's size */
  let shirt = null; try{ const u = crestURL(slug, "patch", 600, L); if(u) shirt = await expImage(u); }catch(e){}
  if(shirt) x.drawImage(shirt, C - 59, 42, 118, 118 * 7 / 6);
  const up = L.name.toUpperCase(), cy = 174;
  x.beginPath(); if(x.roundRect) x.roundRect(34, cy - 17, 188, 34, 8); else x.rect(34, cy - 17, 188, 34);
  x.fillStyle = EXP_PLATE; x.fill();
  const fs = expFit(up), base = cy + fs * .36; x.textAlign = "center"; x.font = "800 " + fs + "px Jost, sans-serif";
  try{ x.fontStretch = "semi-expanded"; }catch(e){}
  const wide = Math.min(1, 176 / x.measureText(up).width);
  x.save(); x.translate(C, 0); x.scale(wide, 1); x.fillStyle = "#ffffff"; x.fillText(up, 0, base); x.restore();
  try{ x.fontStretch = "normal"; }catch(e){}
  x.restore();
  const line = L.name + " expert, 3 of 3";
  x.textAlign = "center"; x.fillStyle = P.ink; shareFit(x, line, W - 140, 800, 64, true, 34); x.fillText(line, W / 2, 1180);
  shareFoot(x, W, H, P);
  return c;
}
/* the picture is drawn ahead of the tap: a share sheet has to open straight from it, and Safari won't wait for images */
const EXP_PIC = {};
function expPic(slug){
  return EXP_PIC[slug] || (EXP_PIC[slug] = expCanvas(slug).then(c => c && c.toBlob ? new Promise(ok => c.toBlob(ok, "image/png")) : null).catch(() => null));
}
async function expShare(slug){
  audio();
  try{ tlmEvent("share", { what: "expert" }); }catch(e){}
  const text = expShareText(slug), blob = await expPic(slug);
  try{ if(blob && typeof File === "function" && navigator.canShare){
    const file = new File([blob], "club-expert-" + slug + ".png", { type: "image/png" });
    if(navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text }).catch(() => {}); } }catch(e){}
  try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
  try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}

/* ---------- the screen ---------- */
function expRender(st){
  /* a deck landing while a question is up calls render(): the question stays where it is, focus and clock with it */
  if(EXP_VIEW === "test" && EX){ try{ if(st.querySelector("[data-cxk='" + expTestKey() + "']")){ b6Paper(true); return; } }catch(e){} }
  if(EXP_VIEW === "test" && !EX) EXP_VIEW = EXP_SLUG ? "club" : "pick";
  if(EXP_VIEW === "done" && !EXD) EXP_VIEW = EXP_SLUG ? "club" : "pick";
  if((EXP_VIEW === "club" || EXP_VIEW === "mate") && !EXP_SLUG) EXP_VIEW = "pick";
  /* typing in the search box redraws nothing (expFind hides tiles in place); a redraw from elsewhere keeps the box and its caret */
  let caret = null;
  try{ const a = document.activeElement; if(a && a.id === "cxfind") caret = a.selectionStart; }catch(e){}
  st.innerHTML = EXP_VIEW === "test" ? expTestHTML() : EXP_VIEW === "done" ? expDoneHTML() : EXP_VIEW === "club" ? expClubHTML(EXP_SLUG) : EXP_VIEW === "mate" ? expMateHTML() : expPickHTML();
  if(EXP_VIEW === "pick"){
    expFill();
    if(EXP_FIND) expFind(EXP_FIND);
    if(caret != null) try{ const f = document.getElementById("cxfind"); f.focus(); f.setSelectionRange(caret, caret); }catch(e){}
    if(!CLUBID) setTimeout(() => { if(EXP_VIEW === "pick") render(); }, 600);
    /* the Table tab is fanbase.js: fetched while the picker is read, so the tap lands on the table at once */
    try{ if(typeof fanRender !== "function" && FAN_LOAD === 0 && document.head) fanNeed(); }catch(e){}
  } else if(EXP_VIEW === "mate"){ expFill(); try{ if(typeof tgPlace === "function") tgPlace(st, ".cxnames", "expert"); }catch(e){} }   // Together: right above the two names
  else expFill();
  if(document.getElementById && document.getElementById("cxcd")) expClockTick();
}
