const TOUR_N = 10, TOUR_PASS = 7, TOUR_SECS = 20, TOUR_BAR = 40, TOUR_SEEN_MAX = 500, TOUR_RIGHT_MS = 720, TOUR_PER_PAGE = 9;
const TOUR_DROP_MS = 520, TOUR_HIT_MS = 250, TOUR_VISA_MS = 760;
const TOUR_TIERS = ["easy", "normal", "hard", "extreme", "ball"];
const TOUR_LETTER = { e: "easy", n: "normal", h: "hard", x: "extreme", b: "ball" };
const TOUR_PLAN = "eeennnhhhx";
const TOUR_TITLE = "Citizen of the World";
const TOUR_REGIONS = [
{ id: "europe", name: "Europe", short: "Europe",
more: "scotland cz pl gr tr wales northern-ireland republic-of-ireland ie se fi is ro bg hu sk si rs ba me mk al xk ua ru by md lt lv ee cy il ge am az kz lu mt li ad sm fo gi" },
{ id: "samerica", name: "South America", short: "S. America", more: "py pe cl bo ve gy sr" },
{ id: "africa", name: "Africa", short: "Africa",
more: "cm ml bf gn gm tn ly sd ss et ug tz rw bi zm zw mw ao mz cd cg ga gq cf tg bj na bw sz ls mg mu cv mr so dj er sl lr gw ne td km st sc" },
{ id: "namerica", name: "North America & the Caribbean", short: "N. America", more: "cr pa hn gt sv ni bz cu ht do pr bs bb gd lc vc ag kn dm bm" },
{ id: "asia", name: "Asia & Oceania", short: "Asia",
more: "kr kp cn sa qa ae kw bh om iq jo sy lb ps ye uz tj tm kg af pk in bd lk np bt mv th my sg ph kh mm la bn tl hk mo tw mn nz fj pg sb nc vu ws to" }];
const TOUR_NAMES = { scotland: "Scotland", cz: "Czechia", pl: "Poland", gr: "Greece", tr: "Turkey" };
const TOUR_AT = { es: [40, -4], fr: [47, 2], england: [53.2, -1.8], pt: [39.5, -8], nl: [52.2, 5.3], de: [51, 10], it: [42.8, 12.8], be: [50.6, 4.6], hr: [45.2, 15.5],
ch: [46.8, 8.2], dk: [56, 10], no: [61, 9], at: [47.5, 14.5], scotland: [55.9, -4], cz: [49.8, 15.5], pl: [52, 19.5], gr: [39, 22], tr: [39, 35],
ar: [-34, -64], br: [-14, -52], uy: [-33, -56], co: [4, -73], ec: [-1.5, -78], ma: [32, -6], sn: [14.5, -14.5], ng: [9, 8], gh: [8, -1.2], ci: [7.5, -5.5],
eg: [27, 30], dz: [28, 2.5], za: [-29, 25], ke: [.5, 38], mx: [23, -102], us: [39, -98], ca: [50, -90], jm: [18.1, -77.3], tt: [10.5, -61.3], jp: [36, 138],
ir: [32, 53], au: [-25, 134], id: [-3, 118], vn: [16, 107] };
const TOUR_LANG = { nl: "nl", de: "de", fr: "fr", es: "es", it: "it", pt: "pt", ja: "jp", pl: "pl", hr: "hr", da: "dk", no: "no", nb: "no", cs: "cz", el: "gr", tr: "tr", fa: "ir", id: "id", vi: "vn" };
const TOUR_INKS = ["hsl(218,70%,56%)", "hsl(354,68%,56%)", "hsl(152,52%,38%)", "hsl(272,46%,60%)", "hsl(192,72%,38%)", "hsl(22,78%,48%)", "hsl(216,22%,52%)"];
const TOUR_SHAPES = ["round", "box", "oval", "cut"];
let TOUR = null, TOURD = null, TOUR_TIMER = null, TOUR_BUSY = null, TOUR_STOPS = null, TOUR_FAIL = false, TOUR_MAN = null, TOUR_PAGE = null, TOUR_RACE = null;
const TOUR_DECKS = {};
try{ if(typeof TG_SEATS !== "undefined" && !TG_SEATS.tour) TG_SEATS.tour = { len: 16, max: () => 2, get: () => ({ n: 2, names: tgPad(partyRaw().names, 2) }),
put: (n, names) => { tgPad(names, 2).forEach((v, i) => setPartyName(i, v)); }, draw: () => render() }; }catch(e){}
function tourRegionOf(cc){
const g = NATS.find(x => x[1].some(c => (c[2] || c[0]) === cc));
return g ? TOUR_REGIONS.find(r => r.name === g[0]) || null : TOUR_REGIONS.find(r => r.more.split(" ").includes(cc)) || null;
}
function tourName(cc, nat){
for(const g of NATS) for(const c of g[1]) if((c[2] || c[0]) === cc) return c[1];
if(TOUR_NAMES[cc]) return TOUR_NAMES[cc];
if(nat && nat.label) return nat.label;
try{ return new Intl.DisplayNames(["en"], { type: "region" }).of(cc.toUpperCase()); }catch(e){}
return cc.toUpperCase();
}
function tourRank(cc){
for(const g of NATS){ const i = g[1].findIndex(c => (c[2] || c[0]) === cc); if(i >= 0) return i; }
return 999;
}
function tourStopsFrom(man){
const by = {};
for(const d of (man && man.decks) || []){
if((d.kind !== "league" && d.kind !== "nation") || !d.cc || !(d.mc > 0)) continue;
(by[d.cc] = by[d.cc] || []).push(d);
}
const out = [];
for(const cc of Object.keys(by)){
const list = by[cc], region = tourRegionOf(cc), n = list.reduce((a, d) => a + d.mc, 0);
if(n < TOUR_BAR || !region) continue;
const leagues = list.filter(d => d.kind === "league").sort((a, b) => b.mc - a.mc), nat = list.find(d => d.kind === "nation");
out.push({ cc, name: tourName(cc, nat), region: region.id, n, top: leagues.length ? leagues[0].id : null, league: leagues.length ? leagues[0].label : null,
decks: leagues.map(d => d.id).concat(nat ? [nat.id] : []), parts: leagues.map(d => d.label).concat(nat ? ["the national team"] : []) });
}
const at = r => TOUR_REGIONS.findIndex(x => x.id === r);
return out.sort((a, b) => at(a.region) - at(b.region) || tourRank(a.cc) - tourRank(b.cc) || a.name.localeCompare(b.name));
}
const tourFind = cc => (TOUR_STOPS || []).find(x => x.cc === cc) || null;
const tourQuizKey = deck => deck ? Object.keys(QUIZZES).find(k => QUIZZES[k].deck === deck && QUIZZES[k].ic === "stripes") || null : null;
function tourMedal(stop, px){ try{ return compBadge(tourQuizKey(stop.top), px) || ""; }catch(e){ return ""; } }
const tourFlag = cc => "assets/natflags/" + cc + ".png";
const tourAnd = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const tourAbout = x => "Ten questions from " + tourAnd((x.parts && x.parts.length ? x.parts : [x.league || "the national team"])) + ", easy to hard, twenty seconds each.";
function tourHome(stops){
const has = c => { const k = c === "gb" || c === "gb-eng" ? "england" : c; return k && stops.some(x => x.cc === k) ? k : null; };
let f = {}, club = null, reg = null, lang = null;
try{ f = acctLocal().fav || {}; }catch(e){}
try{ club = f.club || (mine().fav || {}).club || null; }catch(e){}
let langs = [];
try{ langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""]).map(String); }catch(e){}
for(const l of langs){ const [a, b] = l.toLowerCase().split("-"); if(!(a === "en" && (b === "gb" || b === "us"))) reg = reg || has(b); lang = lang || has(TOUR_LANG[a]); }
let cc = null;
if(club){ try{ cc = (clubOf(club) || {}).cc || null; }catch(e){} if(!cc) try{ cc = (bankClub(club) || [])[2] || null; }catch(e){} if(!cc) try{ cc = CLUBCC ? CLUBCC[club] : null; }catch(e){} }
return has(f.country) || has(f.nation) || reg || has(cc) || lang || null;
}
function tourOrder(stops, home){
const h = stops.find(x => x.cc === home);
if(!h) return stops.slice();
const mine = stops.filter(x => x.region === h.region && x !== h), rest = stops.filter(x => x.region !== h.region);
return [h].concat(mine, rest);
}
function tourPages(order){
const out = [];
for(const id of [...new Set(order.map(x => x.region))]){
const reg = TOUR_REGIONS.find(r => r.id === id), list = order.filter(x => x.region === id), parts = Math.ceil(list.length / TOUR_PER_PAGE), per = Math.ceil(list.length / parts);
for(let i = 0; i < parts; i++) out.push({ reg, list, part: i, parts, stops: list.slice(i * per, (i + 1) * per) });
}
return out;
}
const tourId = r => r.id || r.q;
const tourAns = a => String(a).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const tourOptsOk = r => Array.isArray(r.o) && r.o.length === 4 && r.k != null && r.o[r.k] === r.a && new Set(r.o.map(tourAns)).size === 4;
function tourPool(stop, decks){
const out = [], ids = new Set(), asked = new Set();
stop.decks.forEach((id, rank) => {
for(const t of TOUR_TIERS) for(const r of ((decks[id] || {})[t] || [])){
const q = tourAns(r.q);
if(!tourOptsOk(r) || ids.has(tourId(r)) || asked.has(q)) continue;
ids.add(tourId(r)); asked.add(q); out.push(Object.assign({}, r, { tier: t, deck: id, rank, ans: tourAns(r.a), at: TOUR_TIERS.indexOf(t) }));
}
});
return out;
}
function tourDeal(pool, seen, rnd){
rnd = rnd || Math.random;
const met = new Map((seen || []).map((id, i) => [id, i])), used = new Set(), answers = new Set(), got = [];
for(const c of TOUR_PLAN){
const w = TOUR_TIERS.indexOf(TOUR_LETTER[c]);
let best = null, low = Infinity;
for(const r of pool){
const id = r.id || r.q;
if(used.has(id) || answers.has(r.ans)) continue;
const off = r.at > w ? r.at - w : w - r.at, again = met.has(id);
const band = again ? (off < 2 ? 3 : off < 3 ? 4 : 6) : off < 3 ? off : 5;
const score = band * 1e7 + (again ? met.get(id) * 100 : 0) + r.rank * 10 + rnd();
if(score < low){ low = score; best = r; }
}
if(!best) return null;
used.add(best.id || best.q); answers.add(best.ans); got.push(best);
}
return got.map((r, i) => [r.at, i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
function tourMark(s, ids){
const list = (s.seen || []).filter(x => !ids.includes(x)).concat(ids);
s.seen = list.slice(Math.max(0, list.length - TOUR_SEEN_MAX));
}
const tourCount = (stops, s) => stops.filter(x => (s.stamps || {})[x.cc]).length;
function tourAward(s, stops, now){
s.stamps = s.stamps || {}; s.visas = s.visas || {};
const out = { visas: [], title: false };
for(const r of TOUR_REGIONS){
const list = stops.filter(x => x.region === r.id);
if(list.length && !s.visas[r.id] && list.every(x => s.stamps[x.cc])){ s.visas[r.id] = now; out.visas.push(r.id); }
}
if(stops.length && !s.title && stops.every(x => s.stamps[x.cc])){ s.title = now; out.title = true; }
return out;
}
function tourRecord(s, stops, cc, right, now){
s.stamps = s.stamps || {}; s.best = s.best || {}; s.runs = s.runs || {};
const pass = right >= TOUR_PASS, first = pass && !s.stamps[cc], before = s.best[cc] | 0;
s.runs[cc] = (s.runs[cc] | 0) + 1;
if(right > before) s.best[cc] = right;
if(first) s.stamps[cc] = { t: now, n: right };
else if(pass && right > (s.stamps[cc].n | 0)) s.stamps[cc].n = right;
const won = tourAward(s, stops, now);
return { pass, first, best: right > before, visas: won.visas, title: won.title };
}
const tourMiles = (a, b) => {
const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) * r / 2), y = (b[0] - a[0]) * r;
return 6371 * Math.sqrt(x * x + y * y);
};
const tourLastOf = (stops, s) => stops.filter(x => (s.stamps || {})[x.cc]).sort((a, b) => s.stamps[b.cc].t - s.stamps[a.cc].t)[0] || null;
function tourWhere(stops, s, home){
const left = tourOrder(stops, home).filter(x => !(s.stamps || {})[x.cc]);
if(!left.length) return null;
const last = tourLastOf(stops, s);
if(!last) return { stop: left[0], from: null, near: 0 };
const at = TOUR_AT[last.cc], far = x => at && TOUR_AT[x.cc] ? tourMiles(at, TOUR_AT[x.cc]) : Infinity;
const stop = left.slice().sort((a, b) => far(a) - far(b) || (b.region === last.region) - (a.region === last.region))[0], d = far(stop);
const same = left.find(x => x.region === last.region);
if(d === Infinity) return { stop: same || left[0], from: last, near: same ? 2 : 3 };
return { stop, from: last, near: d < 1200 ? 1 : d < 3500 ? 2 : 3 };
}
function tourShareText(stops, s){
const last = tourLastOf(stops, s);
return "BALL · World Tour: " + tourCount(stops, s) + " of " + stops.length + " stamps" + (last ? ", last stop " + last.name : "") +
"\nA stamp per country: ten questions, seven right.\nhttps://ballquiz.app/?go=tour&from=share";
}
function tourLoad(stop){
const want = stop.decks.filter(d => !TOUR_DECKS[d]);
return Promise.all(want.map(d => fetch("assets/q/" + d + ".json").then(r => { if(!r.ok) throw new Error(d); return r.json(); })
.then(b => { TOUR_DECKS[d] = qrRetier(bankDecks(b).mc); })));
}
function tourFetch(){
if(TOUR_MAN) return TOUR_MAN;
return (TOUR_MAN = fetch("assets/q/manifest.json").then(r => { if(!r.ok) throw new Error("manifest"); return r.json(); }).then(m => {
TOUR_STOPS = tourStopsFrom(m); TOUR_MAN = null;
if(TOUR_VIEW) render();
return TOUR_STOPS;
}, () => { TOUR_MAN = null; TOUR_FAIL = true; if(TOUR_VIEW) render(); return null; }));
}
function tourRetry(){ audio(); TOUR_FAIL = false; render(); }
const tourHash = t => { let h = 7; for(const ch of String(t)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return h >>> 0; };
function tourLook(cc){
const h = tourHash(cc), r = (h % 13) - 6;
return { shape: TOUR_SHAPES[(h >>> 4) % TOUR_SHAPES.length], ink: TOUR_INKS[(h >>> 9) % TOUR_INKS.length], r: r || 3, x: ((h >>> 14) % 7) - 3, y: ((h >>> 18) % 7) - 3 };
}
const TOUR_MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
function tourDate(t){ const d = new Date(t); return String(d.getDate()).padStart(2, "0") + " " + TOUR_MON[d.getMonth()] + " " + d.getFullYear(); }
const tourDateLong = t => { try{ return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); }catch(e){ return tourDate(t); } };
const tourTxt = (x, y, size, t, cls, more) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" class="' + (cls || "") + '"' + (more || "") + '>' + esc(String(t)) + '</text>';
const TOUR_EM = (() => {
const W = {
900: { " ": .18, "'": .278, ".-": .333, "I": .369, "FJL0123456789": .667, "EPSTZ": .722, "ABCDRVXY": .778, "GHKNOQU": .833, "&": .889, "M": .972, "W": 1 },
800: { " ": .189, "'": .263, "j": .286, "il": .288, ".": .318, "I": .329, "-": .333, "f": .352, "t": .385, "r": .407, "z": .535, "vy": .574, "s": .579, "k": .61,
"cx": .612, "a": .616, "e": .619, "L": .623, "0123456789": .626, "hnu": .629, "J": .63, "g": .632, "bdpq": .633, "o": .635, "F": .641, "T": .675, "Z": .682,
"S": .697, "P": .698, "E": .699, "V": .729, "Y": .732, "X": .736, "B": .745, "A": .746, "R": .75, "C": .752, "D": .755, "K": .77, "U": .783, "HN": .787,
"OQ": .81, "G": .815, "&": .816, "w": .859, "M": .914, "m": .937, "W": .979 },
700: { " ": .196, "'": .253, "I": .301, ".": .307, "-": .333, "L": .591, "0123456789": .597, "J": .603, "F": .622, "T": .641, "Z": .653, "S": .679, "P": .681,
"E": .683, "V": .694, "Y": .699, "X": .706, "B": .722, "A": .724, "K": .725, "R": .73, "C": .733, "D": .739, "U": .748, "HN": .754, "&": .764, "OQ": .793, "G": .802,
"M": .872, "W": .964 } };
const out = {};
for(const w of Object.keys(W)){ out[w] = {}; for(const k of Object.keys(W[w])) for(const ch of k) out[w][ch] = W[w][k]; }
return out;
})();
const TOUR_CAP = .686;
function tourEm(t, w, ls){
const m = TOUR_EM[w] || TOUR_EM[900], s = String(t).normalize("NFD").replace(/[̀-ͯ]/g, "");
let e = 0; for(const ch of s) e += m[ch] != null ? m[ch] : 1.05;
return e + (ls || 0) * s.length;
}
const TOUR_ROOM = {
round: y => { const d = y - 60; return d * d < 2550.25 ? Math.sqrt(2550.25 - d * d) : 0; },
oval: y => { const d = (y - 53) / 43.5; return d * d < 1 ? 64.5 * Math.sqrt(1 - d * d) : 0; },
box: y => y > 9 && y < 91 ? 65 : 0,
cut: y => y < 10 || y > 110 ? 0 : y < 29 ? 31 + (y - 10) : y > 91 ? 31 + (110 - y) : 50 };
const TOUR_PAD = 3;
function tourSize(shape, lines, w, ls, big, x){
const S = TOUR_OUT[shape], room = TOUR_ROOM[shape];
for(let s = big; s >= 6; s -= .25){
const ok = lines.every(l => {
const y = typeof l.y === "function" ? l.y(s) : l.y, hw = Math.min(room(y - TOUR_CAP * s), room(y)), wd = tourEm(l.t, w, ls) * s;
return x != null ? x + wd <= S.cx + hw - TOUR_PAD : wd / 2 + TOUR_PAD <= hw;
});
if(ok) return +s.toFixed(2);
}
return 6;
}
const TOUR_ARC = { r: 44, cy: 68, path: "M16 68a44 44 0 0 1 88 0" };
function tourArcSize(t, big){
const em = tourEm(t, 900, .02), R0 = TOUR_ARC.r, off = TOUR_ARC.cy - 60;
for(let s = big; s >= 6; s -= .25){
const phi = em * s / 2 / R0, R = R0 + TOUR_CAP * s;
if(phi < 1.4 && Math.sqrt(R * R + off * off - 2 * off * R * Math.cos(phi)) <= 50.5 - 1.5) return +s.toFixed(2);
}
return 6;
}
const TOUR_REST_Y = 40;
const tourUnderArc = (t, y, s) => { const hw = tourEm(t, 900, .02) * s / 2, dy = TOUR_ARC.cy - (y - TOUR_CAP * s); return Math.hypot(hw, dy) <= TOUR_ARC.r - 2; };
function tourTwo(name){
const w = name.split(" ");
if(w.length < 2) return [name];
let cut = 1, best = Infinity;
for(let i = 1; i < w.length; i++){ const d = Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length); if(d < best){ best = d; cut = i; } }
return [w.slice(0, cut).join(" "), w.slice(cut).join(" ")];
}
const tourSplits = name => { const w = name.split(" "); return w.slice(1).map((_, i) => [w.slice(0, i + 1).join(" "), w.slice(i + 1).join(" ")]); };
function tourLines(name, fit, small){
const one = fit([name]);
let lines = [name], size = one;
if(one < small) for(const two of tourSplits(name)){ const s = fit(two); if(s > size){ size = s; lines = two; } }
return { lines, size };
}
const TOUR_OUT = {
round: { w: 120, h: 120, cx: 60, cy: 60, a: '<circle cx="60" cy="60" r="56.5" class="o"/>', b: '<circle cx="60" cy="60" r="50.5" class="i"/>' },
oval: { w: 148, h: 106, cx: 74, cy: 53, a: '<ellipse cx="74" cy="53" rx="70.5" ry="49.5" class="o"/>', b: '<ellipse cx="74" cy="53" rx="64.5" ry="43.5" class="i"/>' },
box: { w: 148, h: 100, cx: 74, cy: 50, a: '<rect x="3.5" y="3.5" width="141" height="93" rx="7" class="o"/>', b: '<rect x="9" y="9" width="130" height="82" rx="3" class="i"/>' },
cut: { w: 120, h: 120, cx: 60, cy: 60, a: '<path d="M26 4H94L116 26V94L94 116H26L4 94V26Z" class="o"/>', b: '<path d="M29 10H91L110 29V91L91 110H29L10 91V29Z" class="i"/>' } };
function tourLayout(stop, shape, rec){
const S = TOUR_OUT[shape], name = stop.name.toUpperCase(), N = (t, y, s, x) => ({ t, y, s, x, w: 900, ls: .02, cls: "n" });
const at = (t, y, s, cls, w, ls, x, end) => ({ t, y, s, x, w, ls, cls, end });
if(!rec){
const ys = n => (s, i) => S.cy - (n - 1) * s * .56 + s * .34 + i * s * 1.12;
const L = tourLines(stop.name, lines => tourSize(shape, lines.map((t, i) => ({ t, y: s => ys(lines.length)(s, i) })), 800, 0, 15), 12.5);
return { flag: null, arc: null, lines: L.lines.map((t, i) => at(t, +ys(L.lines.length)(L.size, i).toFixed(1), L.size, "n", 800, 0)) };
}
const date = tourDate(rec.t), out = { lines: [], flag: null, arc: null };
if(shape === "round"){
let arc = { t: name, s: tourArcSize(name, 15) }, rest = null;
if(arc.s < 11) for(const [p1, p2] of tourSplits(name)){
let s2 = tourSize(shape, [{ t: p2, y: TOUR_REST_Y }], 900, .02, 13);
while(s2 > 6 && !tourUnderArc(p2, TOUR_REST_Y, s2)) s2 -= .25;
const sz = Math.min(tourArcSize(p1, 13), s2);
if(sz > arc.s){ arc = { t: p1, s: sz }; rest = p2; }
}
out.arc = arc;
if(rest) out.lines.push(N(rest, TOUR_REST_Y, arc.s));
out.flag = rest ? [42, 44, 36, 22] : [37, 34, 46, 30];
out.lines.push(at(date, 82, tourSize(shape, [{ t: date, y: 82 }], 800, .06, 12.5), "d", 800, .06), at("BALL", 99, 8.5, "k", 700, .17));
} else if(shape === "oval"){
const L = tourLines(name, l => l.length === 1 ? tourSize(shape, [{ t: l[0], y: 31 }], 900, .02, 15.5) : tourSize(shape, [{ t: l[0], y: 24 }, { t: l[1], y: 36 }], 900, .02, 13), 12);
const two = L.lines.length > 1;
L.lines.forEach((t, i) => out.lines.push(N(t, two ? 24 + i * 12 : 31, L.size)));
out.flag = two ? [55, 40, 38, 24] : [54, 37, 40, 26];
const dy = two ? 79 : 78;
out.lines.push(at(date, dy, tourSize(shape, [{ t: date, y: dy }], 800, .06, 12.5), "d", 800, .06), at("BALL", 90, 8, "k", 700, .17));
} else if(shape === "box"){
const L = tourLines(name, l => l.length === 1 ? tourSize(shape, [{ t: l[0], y: 28 }], 900, .02, 17, 16) : tourSize(shape, [{ t: l[0], y: 20 }, { t: l[1], y: 31 }], 900, .02, 12, 16), 11);
L.lines.forEach((t, i) => out.lines.push(N(t, L.lines.length > 1 ? 20 + i * 11 : 28, L.size, 16)));
out.rule = true; out.flag = [16, 41, 54, 36];
const dm = date.slice(0, 6), yr = date.slice(7);
out.lines.push(at(dm, 57, tourSize(shape, [{ t: dm, y: 57 }], 800, .06, 15, 78), "d", 800, .06, 78), at(yr, 73, tourSize(shape, [{ t: yr, y: 73 }], 800, .06, 13, 78), "d", 800, .06, 78),
at("BALL", 86, 7.5, "k", 700, .17, 135, true));
} else {
const L = tourLines(name, l => l.length === 1 ? tourSize(shape, [{ t: l[0], y: 36 }], 900, .02, 15.5) : tourSize(shape, [{ t: l[0], y: 26 }, { t: l[1], y: 38 }], 900, .02, 12), 11);
L.lines.forEach((t, i) => out.lines.push(N(t, L.lines.length > 1 ? 26 + i * 12 : 36, L.size)));
out.flag = [36, 43, 48, 32];
out.lines.push(at(date, 88, tourSize(shape, [{ t: date, y: 88 }], 800, .06, 12.5), "d", 800, .06), at("BALL", 100, 8, "k", 700, .17));
}
return out;
}
function tourStamp(stop, rec, o){
o = o || {};
const L = tourLook(stop.cc), S = TOUR_OUT[L.shape], P = tourLayout(stop, L.shape, rec);
const open = '<svg class="tourst ' + L.shape + (rec ? " inked" : " mt") + '" viewBox="0 0 ' + S.w + ' ' + S.h + '" aria-hidden="true"' + (rec ? ' style="color:' + L.ink + '"' : "") + '>';
const line = l => tourTxt(l.x != null ? l.x : S.cx, l.y, l.s, l.t, l.cls, l.end ? ' text-anchor="end"' : l.x != null ? "" : ' text-anchor="middle"');
if(!rec){
const first = P.lines[0], last = P.lines[P.lines.length - 1];
return open + S.a + P.lines.map(line).join("") +
(o.home ? tourTxt(S.cx, (first.y - first.s - 3).toFixed(1), 8.5, "Home", "k", ' text-anchor="middle"') : "") +
(o.best ? tourTxt(S.cx, (last.y + 13).toFixed(1), 9, "Best " + o.best + "/" + TOUR_N, "k", ' text-anchor="middle"') : "") + '</svg>';
}
const id = "tp" + stop.cc + (o.id || ""), f = P.flag;
const flag = '<image href="' + tourFlag(stop.cc) + '" x="' + f[0] + '" y="' + f[1] + '" width="' + f[2] + '" height="' + f[3] + '" preserveAspectRatio="xMidYMid slice"/><rect x="' + f[0] + '" y="' + f[1] + '" width="' + f[2] + '" height="' + f[3] + '" class="i"/>';
const arc = P.arc ? '<path id="' + id + '" d="' + TOUR_ARC.path + '" fill="none"/><text font-size="' + P.arc.s + '" class="n" text-anchor="middle"><textPath href="#' + id + '" startOffset="50%">' + esc(P.arc.t) + '</textPath></text>' : "";
const inner = arc + P.lines.map(line).join("") + (P.rule ? '<path d="M16 34H132" class="i"/>' : "") + flag;
return open + '<g' + tourInkAttr() + '>' + S.a + S.b + inner + '</g></svg>';
}
function tourInkAttr(){ return ""; }
const tourDefs = () => '<svg class="tourdefs" width="0" height="0" aria-hidden="true"><defs><filter id="tourink" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">' +
'<feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="3" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5.2 4.15" result="holes"/>' +
'<feComposite in="SourceGraphic" in2="holes" operator="in" result="ink"/><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="9" result="w"/>' +
'<feDisplacementMap in="ink" in2="w" scale="1.3" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>';
const tourGlobe = () => '<svg class="tourglobe" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>';
const tourStar = () => '<svg class="tourstar" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.4l6.5-.9z"/></svg>';
function tourSlot(stop, s, o){
const rec = (s.stamps || {})[stop.cc], L = tourLook(stop.cc), land = o.land === stop.cc, best = (s.best || {})[stop.cc] | 0;
const say = stop.name + (rec && !land ? ", stamped " + tourDateLong(rec.t) : ", no stamp yet" + (best ? ", best " + best + " of " + TOUR_N : "")) + (o.next === stop.cc ? ", next stop" : "");
const cls = "tourslot " + L.shape + (rec && !land ? " done" : "") + (land ? " landing" : "") + (o.next === stop.cc ? " next" : "");
const art = land ? tourStamp(stop, null, { home: o.home === stop.cc }) + tourStamp(stop, rec, { id: "l" }) : tourStamp(stop, rec || null, { home: o.home === stop.cc, best });
return '<button class="' + cls + '" style="--r:' + L.r + 'deg;--x:' + L.x + 'px;--y:' + L.y + 'px" onclick="tourOpen(\'' + stop.cc + '\')" aria-label="' + esc(say) + '"' + (TOUR_BUSY ? " disabled" : "") + '>' + art + '</button>';
}
function tourVisa(reg, s, n, land){
const t = (s.visas || {})[reg.id];
if(t && !land) return '<div class="tourvisa on" role="img" aria-label="' + esc("Gold visa for " + reg.name + ", " + tourDateLong(t)) + '">' + tourStar() + '<span><small>Visa</small><b>' + esc(reg.name) + '</b></span><time>' + tourDate(t) + '</time></div>';
return '<div class="tourvisa' + (land ? " landing" : "") + '" aria-hidden="' + (land ? "false" : "true") + '">' + tourStar() + '<span><small>Visa</small><b>' + esc(land ? reg.name : "All " + n + " stamps, then this page gets its visa") + '</b></span>' + (land ? '<time>' + tourDate(t) + '</time>' : "") + '</div>';
}
function tourPageHTML(P, n, s, o){
const got = P.list.filter(x => (s.stamps || {})[x.cc]).length, c = P.stops.length, foot = P.part === P.parts - 1 || o.visa === P.reg.id;
const lay = c === 5 ? "wide five" : c <= 6 ? "wide" : "tight";
return '<section class="tourpg" aria-label="' + esc(P.reg.name + ", page " + n) + '" data-r="' + P.reg.id + '"><header><span class="r">' + esc(P.reg.name) + (P.parts > 1 ? ' <i>' + (P.part + 1) + '/' + P.parts + '</i>' : "") + '</span><span class="c">' + got + ' of ' + P.list.length + '</span></header>' +
'<div class="tourslots ' + lay + '">' + P.stops.map(x => tourSlot(x, s, o)).join("") + '</div>' +
'<footer>' + (foot ? tourVisa(P.reg, s, P.list.length, o.visa === P.reg.id) : '<div class="tourover">Over the page</div>') + '<span class="no">' + n + '</span></footer></section>';
}
function tourIdHTML(stops, s, home){
const n = tourCount(stops, s), v = Object.keys(s.visas || {}).length, first = Math.min(...Object.values(s.stamps || {}).map(x => x.t).concat(Date.now()));
const H = stops.find(x => x.cc === home), who = (typeof mpName === "function" && mpName()) || "Football fan", last = tourLastOf(stops, s), rows = [["Holder", who], ["Home", H ? H.name : "The world"], ["Issued", tourDate(first)], ["Stamps", n + " of " + stops.length], ["Visas", v + " of " + TOUR_REGIONS.length]].concat(last ? [["Last stop", last.name]] : [], s.title ? [["Title", TOUR_TITLE]] : []);
const mrz = t => String(t).toUpperCase().normalize("NFD").replace(/[^A-Z0-9]+/g, "<");
const line = t => (t + "<".repeat(44)).slice(0, 44);
return '<section class="tourpg tourid" aria-label="Your passport"><header><span class="r">Passport</span><span class="c">World Tour</span></header>' +
'<div class="touridrow"><div class="tourphoto">' + (H ? '<img src="' + tourFlag(H.cc) + '" alt="">' : tourGlobe()) + '</div><dl>' + rows.map(r => '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>').join("") + '</dl></div>' +
'<div class="tourvisas">' + TOUR_REGIONS.map(r => '<span class="' + ((s.visas || {})[r.id] ? "on" : "") + '">' + tourStar() + '<small>' + esc(r.short) + '</small></span>').join("") + '</div>' +
'<div class="tourmrz" aria-hidden="true">' + esc(line("P<BALL<<" + mrz(who))) + '<br>' + esc(line(mrz(H ? H.name : "WORLD").slice(0, 3) + "<<STAMPS<" + String(n).padStart(3, "0") + "<OF<" + String(stops.length).padStart(3, "0"))) + '</div></section>';
}
function tourNextHTML(stops, s, home){
const N = tourWhere(stops, s, home);
if(!N) return '<div class="tournext won">' + tourStar() + '<span class="m"><small>Every stop stamped</small><b>' + TOUR_TITLE + '</b><i>Since ' + esc(tourDateLong(s.title || Date.now())) + '</i></span></div>';
const X = N.stop, busy = TOUR_BUSY === X.cc;
const why = busy ? "One moment…" : !N.from ? (X.cc === home ? "Home comes first" : "Start anywhere") : (N.near === 1 ? "Next door to " : N.near === 2 ? "Not far from " : "On from ") + N.from.name;
return '<button class="tournext" onclick="tourStart(\'' + X.cc + '\')" aria-label="' + esc((N.from ? "Next stop, " : "Your first stamp, ") + X.name + ". " + why) + '"' + (TOUR_BUSY ? " disabled" : "") + '><img src="' + tourFlag(X.cc) + '" alt=""><span class="m"><small>' + (N.from ? "Next stop" : "Your first stamp") + '</small><b>' + esc(X.name) + '</b><i>' + esc(why) + '</i></span><span class="go">Play</span></button>';
}
function tourBookHTML(){
const stops = TOUR_STOPS, s = tourStore(), home = tourHome(stops), order = tourOrder(stops, home), pages = tourPages(order), n = tourCount(stops, s), next = tourWhere(stops, s, home), nx = next ? next.stop.cc : null;
const open = TOUR_PAGE != null && TOUR_PAGE <= pages.length ? TOUR_PAGE : next ? 1 + pages.findIndex(P => P.stops.includes(next.stop)) : 1;
TOUR_PAGE = open;
const tabs = [...new Set(pages.map(P => P.reg))];
const tab = (r, i) => { const P = pages.findIndex(x => x.reg === r), list = order.filter(x => x.region === r.id), got = list.filter(x => (s.stamps || {})[x.cc]).length, on = open > 0 && pages[open - 1].reg === r;
return '<button class="tourtab tapchip' + (on ? " on" : "") + ((s.visas || {})[r.id] ? " gold" : "") + '" data-r="' + r.id + '" onclick="tourTurn(' + (P + 1) + ')" aria-pressed="' + on + '">' + esc(r.short) + '<small>' + got + '/' + list.length + '</small></button>'; };
return b4Page({ title: "World Tour", ctx: n ? n + " of " + stops.length + " stamps" : stops.length + " stops", back: "tourBack()", cls: "tourpage tour-book", rules: "tour", body:
tourDefs() + tourNextHTML(stops, s, home) +
'<div class="tourtabs" role="group" aria-label="Regions"><button class="tourtab tapchip id' + (open ? "" : " on") + '" onclick="tourTurn(0)" aria-pressed="' + !open + '" aria-label="Your passport">' + tourGlobe() + '</button>' + tabs.map(tab).join("") + '</div>' +
'<div class="tourbook" id="tourbook" onscroll="tourTurned(this)">' + tourIdHTML(stops, s, home) + pages.map((P, i) => tourPageHTML(P, i + 1, s, { next: nx, home })).join("") + '</div>' +
'<p class="tourlead">Ten questions a stop, from the country’s leagues and its national team, easy to hard, twenty seconds each. Seven right wins the stamp, and a miss costs nothing.</p>' +
'<p class="tourlead tourfine">Two of you? Tap a stop for a Passport race.</p>' +
(n ? b4Btn("Share", "tourShare()", "dark") : "") });
}
function tourTurn(i){
audio();
const el = document.getElementById("tourbook");
if(!el) return;
let still = false; try{ still = reducedMotion(); }catch(e){}
try{ el.scrollTo({ left: i * el.clientWidth, behavior: still ? "auto" : "smooth" }); }catch(e){ el.scrollLeft = i * el.clientWidth; }
}
function tourTurned(el){
const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
if(i === TOUR_PAGE) return;
TOUR_PAGE = i;
try{
const r = i ? el.children[i].getAttribute("data-r") : null;
document.querySelectorAll(".tourtabs .tourtab").forEach(t => { const on = i ? t.getAttribute("data-r") === r : t.classList.contains("id"); t.classList.toggle("on", on); t.setAttribute("aria-pressed", on); });
}catch(e){}
tourTabInView(true);
}
function tourTabInView(move){
try{
const on = document.querySelector(".tourtabs .tourtab.on"), p = on && on.parentNode;
if(!p || p.scrollWidth <= p.clientWidth) return;
let still = !move; try{ still = still || reducedMotion(); }catch(e){}
p.scrollTo({ left: Math.max(0, on.offsetLeft - (p.clientWidth - on.offsetWidth) / 2), behavior: still ? "auto" : "smooth" });
}catch(e){}
}
function tourOpen(cc){
audio();
const x = tourFind(cc);
if(!x || TOUR_BUSY) return;
const s = tourStore(), rec = s.stamps[cc], best = (s.best || {})[cc] | 0;
const art = rec ? '<div class="tourshow">' + tourStamp(x, rec, { id: "s" }) + '</div>' : '<div class="tourshow head"><img src="' + tourFlag(cc) + '" alt="">' + tourMedal(x, 44) + '</div>';
const line = rec ? "Stamped on " + tourDateLong(rec.t) + (rec.n ? ", best " + rec.n + " of " + TOUR_N : "") + "." : esc(tourAbout(x)) + " Seven right wins the stamp." + (best ? " Your best is " + best + "." : "");
sheet('<h2>' + esc(x.name) + '</h2><p>' + line + '</p>' + art + b4Btn(rec ? "Play again" : "Play", "closeSheet();tourStart('" + cc + "')", rec ? "dark" : "gold") +
b4Btn("Passport race · two of you", "tourRaceOpen('" + cc + "')", "dark") + '<button class="b4btn quiet" onclick="closeSheet()">Not now</button>');
}
const TOUR_TIER = { easy: "Easy", normal: "Normal", hard: "Hard", extreme: "Extreme", ball: "Ball" };
const tourQ = () => TOUR.deal[TOUR.i];
const tourViewKey = () => (TOUR.names ? TOUR.p + ":" : "") + TOUR.i + (TOUR.cover ? "c" : TOUR.shown ? "s" : "q");
const tourTierLine = Q => (TOUR.i === TOUR_N - 1 ? "Last question, the hardest · " : "") + (TOUR_TIER[Q.tier] || Q.tier);
const tourCtx = Q => TOUR.i === TOUR_N - 1 ? "Last question · " + (TOUR_TIER[Q.tier] || Q.tier) : "Question " + (TOUR.i + 1) + " of " + TOUR_N + " · " + (TOUR_TIER[Q.tier] || Q.tier);
function tourRaceStrip(){
const R = TOUR, sc = p => p === R.p && !R.cover ? R.right : R.fin[p] ? R.rights[p] : "–";
return '<div class="tourrstrip" role="img" aria-label="' + esc(R.names.map((n, p) => n + " " + sc(p)).join(", ")) + '">' +
R.names.map((n, p) => '<span class="' + (p === R.p ? "on" : "") + '"><b>' + esc(n) + '</b><i>' + sc(p) + '</i></span>').join("") + '</div>';
}
function tourRunHTML(){
if(TOUR.cover) return tourCoverHTML();
const x = tourFind(TOUR.cc), Q = tourQ(), shown = TOUR.shown, picks = TOUR.picks, right = picks.filter(Boolean).length;
const pip = i => '<i class="' + (i < picks.length ? (picks[i] ? "hit" : "miss") : i === TOUR.i ? "cur" : "") + (i === TOUR_PASS - 1 ? " gate" : "") + '"></i>';
const opts = Q.o.map((t, i) => '<button class="h2opt' + (shown ? (i === Q.k ? " right" : i === TOUR.pick ? " wrong" : " dim") : "") + '"' + (shown ? " disabled" : "") + ' onclick="tourAnswer(' + i + ')"><span class="k">' + "ABCD"[i] + '</span>' + esc(String(t)) + '</button>').join("");
const clock = shown ? "" : '<div class="clock tourclock" id="clock" role="timer"><div class="bar"><i style="width:100%"></i></div><div class="digits">' + TOUR_SECS + '.0</div></div>';
const next = shown && !picks[TOUR.i] ? goOn(b4Btn(tourNextLabel(), "tourNext()", "gold")) : "";
return b4Page({ title: TOUR.names ? TOUR.names[TOUR.p] : x.name, ctx: (TOUR.names ? x.name + " · " : "") + tourCtx(Q), back: "tourAskLeave()", leave: "tourAskLeave()", cls: "tourpage tour-run qscreen qbare qfit" + (TOUR.names ? " tour-racing" : ""), body:
'<span hidden data-tourk="' + tourViewKey() + '"></span>' + (TOUR.names ? tourRaceStrip() : "") +
'<div class="tourdash"><img src="' + tourFlag(x.cc) + '" alt=""><span class="tourten qpips dots" role="img" aria-label="' + right + ' right so far, ' + TOUR_PASS + ' for the stamp">' + Array.from({ length: TOUR_N }, (_, i) => pip(i)).join("") + '</span><b>' + right + '<small>/' + TOUR_PASS + '</small></b></div>' + clock +
'<div class="qcard tourq' + (shown ? "" : " qin") + '"><div class="tourtier ' + Q.tier + (TOUR.i === TOUR_N - 1 ? " last" : "") + '">' + esc(tourTierLine(Q)) + '</div><div class="qtext">' + esc(String(Q.q)) + '</div><div class="h2mc touropts">' + opts + '</div>' +
'<div class="toursay" role="status">' + esc(TOUR.say || "") + '</div></div>' + next });
}
function tourNextLabel(){
if(TOUR.i + 1 < TOUR_N) return "Next question";
if(!TOUR.names) return "See how you did";
return TOUR.p === 0 ? "Done · pass to " + esc(TOUR.names[1]) : "See who won";
}
function tourCoverLine(){
const R = TOUR, to = R.names[R.p], from = R.names[1 - R.p], x = tourFind(R.cc);
if(R.p === 0) return to + " goes first: ten questions on " + x.name + ", twenty seconds each. " + from + ", look away. Tap when you’re ready.";
return from + " got " + R.rights[0] + " of " + TOUR_N + ". " + to + ", the same ten are yours now. " + from + ", no hints. Tap when you’re ready.";
}
function tourCoverHTML(){
const R = TOUR, x = tourFind(R.cc), to = R.names[R.p];
return b4Page({ title: "Passport race", ctx: x.name, back: "tourAskLeave()", leave: "tourAskLeave()", cls: "tourpage tour-cover qfit", body:
'<span hidden data-tourk="' + tourViewKey() + '"></span>' + tourRaceStrip() +
'<div class="tourcover">' + b4Q("Give the phone to " + esc(to), esc(tourCoverLine())) +
'<div class="tourcart"><img src="' + tourFlag(x.cc) + '" alt=""><b>' + esc(x.name) + '</b><i>' + TOUR_N + ' questions · ' + TOUR_SECS + ' seconds each</i></div>' +
b4Btn("I’m " + esc(to) + " · show my questions", "tourUncover()", "gold") + '</div>' });
}
function tourUncover(){ if(!TOUR || !TOUR.cover) return; audio(); TOUR.cover = false; tourShow(); }
function tourShow(){
const Q = tourQ();
TOUR.shown = false; TOUR.pick = null; TOUR.say = ""; TOUR.left = TOUR_SECS;
if(!TOUR.names || TOUR.p === 0){ const s = tourStore(); tourMark(s, [tourId(Q)]); tourSave(s); }
render();
try{ window.scrollTo(0, 0); }catch(e){}
startTimer(TOUR_SECS, tourTimeUp, "tour:" + TOUR.n + ":" + (TOUR.p | 0) + ":" + TOUR.i);
}
function tourAnswer(i){
if(!TOUR || TOUR.shown || TOUR.cover || TOUR_VIEW !== "run") return;
audio();
stopTimer();
tourReveal(i);
}
function tourTimeUp(){ if(!TOUR || TOUR.shown || TOUR.cover) return; stopTimer(); tourReveal(-1); }
function tourReveal(i){
const Q = tourQ(), ok = i === Q.k, own = !TOUR.names || TOUR.p === 0;
TOUR.shown = true; TOUR.pick = i;
TOUR.picks.push(ok);
if(ok) TOUR.right++;
if(own) try{ playAdd(TOUR, progAnswer({ ok, tier: Q.tier, topic: topicKey(Q.deck) || "general" })); }catch(e){}
try{ if(ok) fb.correct(null); else if(i >= 0) fb.wrong(null); else fb.run = 0; }catch(e){}
TOUR.say = ok ? "Right." : (i < 0 ? "Out of time. " : "") + "It was " + String(Q.o[Q.k]) + "." + (Q.sub ? " " + String(Q.sub) : "");
try{ a11ySay(TOUR.say); }catch(e){}
render();
if(ok){ clearTimeout(TOUR_TIMER); const run = TOUR, at = TOUR.i, p = TOUR.p; TOUR_TIMER = setTimeout(() => { TOUR_TIMER = null; if(TOUR === run && TOUR.shown && TOUR.i === at && TOUR.p === p) tourNext(); }, TOUR_RIGHT_MS); }
}
function tourNext(){
if(!TOUR || !TOUR.shown) return;
audio();
clearTimeout(TOUR_TIMER); TOUR_TIMER = null;
TOUR.i++;
if(TOUR.i < TOUR_N) return tourShow();
if(TOUR.names) return tourRaceNext();
tourFinish();
}
function tourStart(cc, race){
audio();
const x = tourFind(cc);
if(!x || TOUR_BUSY) return;
if(x.decks.some(d => !TOUR_DECKS[d])){
TOUR_BUSY = cc; render();
return tourLoad(x).then(() => { TOUR_BUSY = null; if(TOUR_VIEW) tourStart(cc, race); },
() => { TOUR_BUSY = null; render(); toast("That didn’t load. Try again in a moment.", true); });
}
const s = tourStore(), deal = tourDeal(tourPool(x, TOUR_DECKS), s.seen || []);
if(!deal) return toast("We’re short of questions for this stop. Try another one.", true);
try{ wakeLock(); }catch(e){}
try{ fb.run = 0; }catch(e){}
clearTimeout(TOUR_TIMER); TOUR_TIMER = null;
TOUR = { cc, deal, n: Date.now() + Math.random(), i: 0, right: 0, picks: [], shown: false, pick: null, say: "", left: TOUR_SECS };
TOURD = null;
TOUR_VIEW = "run";
if(race){
const by = [[], []];
Object.assign(TOUR, { names: race.slice(0, 2), p: 0, cover: true, picksBy: by, picks: by[0], rights: [0, 0], fin: [false, false] });
try{ if(typeof tgTake === "function") TOUR.tg = tgTake("tour", TOUR.names); }catch(e){}
render();
try{ window.scrollTo(0, 0); }catch(e){}
return;
}
tourShow();
}
function tourBook(cc, right){
const s = tourStore(), rec = tourRecord(s, TOUR_STOPS, cc, right, Date.now());
tourSave(s);
return rec;
}
function tourFinish(){
if(!TOUR) return;
clearTimeout(TOUR_TIMER); TOUR_TIMER = null; stopTimer();
try{ progSave(progLoad()); }catch(e){}
const cc = TOUR.cc, right = TOUR.right, rec = tourBook(cc, right);
try{ const x = tourFind(cc); playLog({ game: "tour", xp: TOUR.xp, score: right, of: TOUR_N, label: String((x && x.name) || cc) + " · " + right + " of " + TOUR_N + (rec.first ? " · a new stamp" : rec.pass ? " · pass" : "") }); }catch(e){}
try{ tlmEvent("tour_done", { cc, right, pass: rec.pass ? 1 : 0, stamp: rec.first ? 1 : 0 }); }catch(e){}
TOURD = { cc, right, picks: TOUR.picks, pass: rec.pass, first: rec.first, best: rec.best, visas: rec.visas, title: rec.title, landed: false, xp: TOUR.xp | 0 };
TOUR = null; TOUR_VIEW = rec.first ? "land" : "done"; TOUR_PAGE = null;
render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function tourRaceNext(){
const R = TOUR;
R.rights[R.p] = R.right; R.fin[R.p] = true;
if(R.p === 0){
R.p = 1; R.i = 0; R.right = 0; R.picks = R.picksBy[1]; R.cover = true; R.shown = false; R.pick = null; R.say = "";
render(); try{ window.scrollTo(0, 0); }catch(e){}
return;
}
tourRaceFinish();
}
function tourRaceFinish(){
clearTimeout(TOUR_TIMER); TOUR_TIMER = null; stopTimer();
const R = TOUR, x = tourFind(R.cc), sc = R.rights, w = sc[0] === sc[1] ? null : sc[0] > sc[1] ? 0 : 1;
try{ progSave(progLoad()); }catch(e){}
const rec = tourBook(R.cc, sc[0]);
try{ playLog({ game: "tour", xp: R.xp, score: sc[0], of: TOUR_N, result: w == null ? "D" : w === 0 ? "W" : "L", label: R.names[0] + " " + sc[0] + "–" + sc[1] + " " + R.names[1] + " · " + x.name }); }catch(e){}
try{ if(typeof tgSend === "function") tgSend(R, "tour", sc, sc); }catch(e){}
try{ tlmEvent("tour_race", { cc: R.cc, a: sc[0], b: sc[1] }); }catch(e){}
TOURD = { race: true, cc: R.cc, names: R.names, ten: sc, by: R.picksBy, w, pass: rec.pass, first: rec.first, visas: rec.visas, title: rec.title, xp: R.xp | 0 };
TOUR = null; TOUR_VIEW = "done"; TOUR_PAGE = null;
render();
try{ window.scrollTo(0, 0); }catch(e){}
if(w != null || rec.first) try{ celebrate(3, { type: "derbyWin", n: 60 }); ching(); }catch(e){}
}
function tourHold(){
try{
if(!T.raf || !TOUR || TOUR.shown || TOUR.cover) return;
const key = T.key, left = Math.max(0, T.deadline - performance.now()), o = document.getElementById("overlay");
cancelAnimationFrame(T.raf); T.raf = null;
const back = () => {
if(T.key !== key || T.raf || !TOUR) return;
if(o && o.classList.contains("show")) return setTimeout(back, 120);
T.deadline = performance.now() + left; T.raf = requestAnimationFrame(tickTimer);
};
setTimeout(back, 120);
}catch(e){}
}
function tourAskLeave(){
audio();
if(TOUR_TIMER) return;
const race = TOUR && TOUR.names;
sheet('<h2>' + (race ? "Leave the race?" : "Leave the test?") + '</h2><p>' + (race ? "Nobody wins, and your passport stays as it is." : TOUR && TOUR.right ? "You’d lose these " + TOUR.right + " right. Your passport keeps everything else." : "Nothing is lost. Your passport stays as it is.") + '</p>' +
'<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="tourLeave()">Leave</button>');
tourHold();
}
function tourLeave(){
audio(); closeSheet();
clearTimeout(TOUR_TIMER); TOUR_TIMER = null; stopTimer();
TOUR = null; TOUR_VIEW = "book"; render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function tourQrep(){
if(!TOUR || !TOUR.shown || TOUR.cover) return null;
const Q = tourQ(), anchor = document.querySelector("#stage .tourq");
return Q && anchor ? { q: Q.q, a: Q.o[Q.k], deck: Q.deck, tier: Q.tier, anchor } : null;
}
const TOUR_RACE_SEATS = 2;
function tourRaceOpen(cc){ audio(); closeSheet(); TOUR_RACE = cc; TOURD = null; TOUR_VIEW = "race"; render(); try{ window.scrollTo(0, 0); }catch(e){} }
function tourRaceHTML(){
const x = tourFind(TOUR_RACE), raw = partyRaw().names || [], busy = TOUR_BUSY === x.cc;
const box = i => '<input class="partyname" maxlength="16" autocomplete="off" placeholder="Player ' + (i + 1) + '" aria-label="Player ' + (i + 1) + '" value="' + esc(String(raw[i] || "")) + '" oninput="setPartyName(' + i + ',this.value)">';
return b4Page({ title: "Passport race", ctx: x.name, back: "tourBack()", cls: "tourpage tour-race", body:
'<div class="tourcart"><img src="' + tourFlag(x.cc) + '" alt=""><b>' + esc(x.name) + '</b></div>' +
'<p class="tourlead">Two of you, one phone. You each get the same ten questions on ' + esc(x.name) + ', one after the other, and the phone goes across in between. Higher score wins.</p>' +
'<div class="partynames tourrnames">' + box(0) + box(1) + '</div>' +
'<div class="tourrules"><span><b>' + TOUR_N + '</b>questions each</span><span><b>' + TOUR_SECS + '</b>seconds each</span><span><b>' + TOUR_PASS + '</b>for the stamp</span></div>' +
'<p class="tourlead tourfine">Player 1 is this phone’s owner: only their answers earn XP, and their passport gets the stamp if they get seven. The other player’s score is just for the race.</p>' +
b4Btn(busy ? "One moment…" : "Kick off", "tourRaceKick()", "gold") });
}
function tourRaceKick(){
audio();
try{ document.activeElement.blur(); }catch(e){}
const names = partyNames().slice(0, TOUR_RACE_SEATS);
if(names[0].trim().toLowerCase() === names[1].trim().toLowerCase()) return toast("Two different names, or nobody will know who won", true);
tourStart(TOUR_RACE, names);
}
function tourRaceAgain(){ audio(); const D = TOURD; if(D && D.race){ TOUR_RACE = D.cc; tourStart(D.cc, D.names); } }
const tourTen = picks => '<span class="tourten qpips dots big" role="img" aria-label="' + picks.filter(Boolean).length + ' of ' + TOUR_N + ' right">' + picks.map(p => '<i class="' + (p ? "hit" : "miss") + '"></i>').join("") + '</span>';
const tourXpLine = D => typeof xpLineHTML === "function" ? xpLineHTML(D.xp, D.race ? D.names[0] : "") : "";
function tourLandHTML(){
const D = TOURD, stops = TOUR_STOPS, s = tourStore(), x = tourFind(D.cc), home = tourHome(stops), order = tourOrder(stops, home), pages = tourPages(order), i = pages.findIndex(P => P.stops.includes(x)), n = tourCount(stops, s);
const next = tourWhere(stops, s, home), visa = D.visas[0] || null;
const say = D.title ? "That’s every stop. You’re a " + TOUR_TITLE + "." : visa ? "And that’s " + TOUR_REGIONS.find(r => r.id === visa).name + " done: the gold visa is yours." : D.right + " of " + TOUR_N + ". Stamped.";
return b4Page({ title: x.name, ctx: "Stamp " + n + " of " + stops.length, back: "tourBack()", cls: "tourpage tour-land", body:
'<span hidden data-tourk="land"></span>' + tourDefs() + '<div class="tourbook one">' + tourPageHTML(pages[i], i + 1, s, { land: D.landed ? null : D.cc, visa: D.landed ? null : visa, home }) + '</div>' +
'<div class="tourafter' + (D.landed ? " on" : "") + '"><p class="tourlead" role="status">' + esc(say) + '</p>' + tourXpLine(D) + '</div>' +
(next ? b4Btn("Next stop: " + esc(next.stop.name), "tourStart('" + next.stop.cc + "')", "gold") : "") + b4Btn("Share", "tourShare()", next ? "dark" : "gold") +
b4Btn("Back to the passport", "tourBack()", "quiet") + b4Btn("Home", "tourGoHome()", "quiet") });
}
function tourLand(st){
const D = TOURD;
if(!D || D.landed) return;
D.landed = true;
const x = tourFind(D.cc), slot = st.querySelector(".tourslot.landing"), page = st.querySelector(".tourpg"), visa = st.querySelector(".tourvisa.landing");
let still = true; try{ still = !slot || reducedMotion() || lowEnd(); }catch(e){}
const after = st.querySelector(".tourafter");
const hit = () => { try{ if(after) after.classList.add("on"); snd.thud(); haptic("goal"); a11ySay(x.name + " stamped."); }catch(e){} };
const gold = () => { if(D.title || visa) try{ if(TOURD === D) celebrate(D.title ? 4 : 3, { type: "tourVisa", n: D.title ? 150 : 90 }); slamfx(); }catch(e){}
else if(D.right === TOUR_N) try{ if(TOURD !== D) return; const m = celebrate(3, { type: "tourPerfect" }), f = typeof fxk === "function" ? fxk() : null;
if(m && f) f.celebrate("perfect", { moment: m, at: "#stage .tourbook", sound: false }); }catch(e){} };
if(still){ try{ if(slot) slot.classList.add("down", "still"); if(visa) visa.classList.add("down", "still"); }catch(e){} hit(); return gold(); }
setTimeout(() => {
if(TOURD !== D) return;
slot.classList.add("down");
setTimeout(() => {
if(TOURD !== D) return;
page.classList.add("thud"); hit();
if(visa) return setTimeout(() => { if(TOURD !== D) return; visa.classList.add("down"); page.classList.remove("thud"); gold(); }, TOUR_VISA_MS);
gold();
}, TOUR_HIT_MS);
}, TOUR_DROP_MS);
}
function tourDoneHTML(){
const D = TOURD;
if(D.race) return tourRaceDoneHTML();
const x = tourFind(D.cc), s = tourStore(), rec = s.stamps[D.cc], short = TOUR_PASS - D.right;
const sub = D.pass ? "You’ve had this stamp since " + tourDateLong(rec.t) + "." : (short === 1 ? "One short of the stamp." : short + " short of the stamp.") + " Nothing’s lost, and the ones you’ve just seen come last next time.";
return b4Page({ title: x.name, ctx: D.pass ? "Stamped already" : "No stamp yet", back: "tourBack()", cls: "tourpage tour-done", body:
tourDefs() + '<div class="tourwait">' + tourStamp(x, rec || null, { id: "d" }) + tourTen(D.picks) + '</div>' + b4Q(esc(D.right + " of " + TOUR_N), esc(sub)) + tourXpLine(D) +
b4Btn(D.pass ? "Sit it again" : "Try again", "tourStart('" + D.cc + "')", D.pass ? "dark" : "gold") + b4Btn("Back to the passport", "tourBack()", "quiet") + b4Btn("Home", "tourGoHome()", "quiet") });
}
function tourRaceDoneHTML(){
const D = TOURD, x = tourFind(D.cc), n = D.names, w = D.w, s = tourStore(), rec = s.stamps[D.cc];
const head = w == null ? "All square" : esc(n[w]) + " wins";
const sub = w == null ? "Level at " + D.ten[0] + "–" + D.ten[1] + " on " + esc(x.name) + "." : D.ten[w] + "–" + D.ten[1 - w] + " on " + esc(x.name) + ".";
const places = w == null ? [1, 1] : w === 0 ? [1, 2] : [2, 1], order = [0, 1].sort((a, b) => places[a] - places[b] || a - b);
const table = stdHTML({ label: "Full time", rank: true, crest: false, fit: true, head: "Player", cls: "tourfull",
cols: [{ k: "r", h: "Right", b: true, w: 64, a: "right" }],
rows: order.map(i => ({ pos: places[i], tie: w == null, name: esc(n[i]), sub: i === 0 ? "This phone" : "", me: i === 0, vals: { r: D.ten[i] } })) });
const visa = D.visas && D.visas[0] ? " And the gold visa for " + TOUR_REGIONS.find(r => r.id === D.visas[0]).name + "." : "";
const stamp = D.first ? esc(n[0]) + "’s passport has the " + esc(x.name) + " stamp now." + visa : D.pass ? esc(n[0]) + " had the " + esc(x.name) + " stamp already." :
esc(n[0]) + " needed " + TOUR_PASS + " for the " + esc(x.name) + " stamp. Next time.";
return b4Page({ title: "Passport race", ctx: x.name + " · Full time", back: "tourBack()", cls: "tourpage tour-done tour-racedone", body:
tourDefs() + b4Q(head, sub) + tourXpLine(D) + table +
'<div class="tourracestamp">' + (rec ? tourStamp(x, rec, { id: "r" }) : tourStamp(x, null, { id: "r" })) + '<p>' + stamp + '</p></div>' +
b4Btn("Play again", "tourRaceAgain()", "gold") + b4Btn("Back to the passport", "tourBack()", "quiet") + b4Btn("Home", "tourGoHome()", "quiet") });
}
function tourShare(){
audio();
const s = tourStore(), text = tourShareText(TOUR_STOPS, s);
try{ tlmEvent("share", { what: "tour" }); }catch(e){}
try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}
function tourClose(){
clearTimeout(TOUR_TIMER); TOUR_TIMER = null;
stopTimer();
TOUR_VIEW = null; TOUR = null; TOURD = null; TOUR_PAGE = null; TOUR_RACE = null;
render();
try{ feelScrollBack("home"); }catch(e){}
}
function tourGoHome(){
audio();
clearTimeout(TOUR_TIMER); TOUR_TIMER = null; stopTimer();
TOUR_VIEW = null; TOUR = null; TOURD = null; TOUR_PAGE = null; TOUR_RACE = null;
goHome();
}
function tourBack(){
audio();
if(TOUR_VIEW === "done" || TOUR_VIEW === "land" || TOUR_VIEW === "race"){ TOURD = null; TOUR_VIEW = "book"; render(); try{ window.scrollTo(0, 0); }catch(e){} return; }
tourClose();
}
function tourSettle(){
const s = tourStore(), n = TOUR_STOPS.length, won = tourAward(s, TOUR_STOPS, Date.now());
if(s.total !== n || won.visas.length || won.title){ s.total = n; tourSave(s); }
}
function tourAfter(st){
if(TOUR_VIEW === "land") return tourLand(st);
if(TOUR_VIEW === "book"){ const el = st.querySelector("#tourbook"); try{ if(el) el.scrollLeft = (TOUR_PAGE | 0) * el.clientWidth; }catch(e){} tourTabInView(false); }
if(TOUR_VIEW === "race") try{ if(typeof tgPlace === "function") tgPlace(st, ".tourrnames", "tour"); }catch(e){}
}
function tourRender(st){
if(!TOUR_STOPS){
if(!TOUR_FAIL) tourFetch();
st.innerHTML = b4Page({ title: "World Tour", ctx: TOUR_FAIL ? "Couldn’t open it" : "One moment", back: "tourBack()", cls: "tourpage", body: TOUR_FAIL ? b4Q("The map didn’t load", "Check the connection and try again.") + b4Btn("Try again", "tourRetry()", "gold") : "" });
return;
}
if((TOUR && TOUR_VIEW === "run") || TOUR_VIEW === "land"){ try{ if(st.querySelector("[data-tourk='" + (TOUR_VIEW === "land" ? "land" : tourViewKey()) + "']")){ b6Paper(true); return; } }catch(e){} }
if(TOUR_VIEW === "run" && !TOUR) TOUR_VIEW = "book";
if((TOUR_VIEW === "done" || TOUR_VIEW === "land") && !TOURD) TOUR_VIEW = "book";
if(TOUR_VIEW === "race" && !tourFind(TOUR_RACE)) TOUR_VIEW = "book";
tourSettle();
st.innerHTML = TOUR_VIEW === "run" ? tourRunHTML() : TOUR_VIEW === "land" ? tourLandHTML() : TOUR_VIEW === "done" ? tourDoneHTML() : TOUR_VIEW === "race" ? tourRaceHTML() : tourBookHTML();
try{ tourAfter(st); }catch(e){}
}
