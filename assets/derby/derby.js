const DBY_SECS = 12, DBY_EACH = 5, DBY_TEN = 10, DBY_SUDDEN = 3, DBY_KEEP = 60;
const DBY_BAR = { hp: 20, en: 12 };
const DBY_STEPS = ["easy", "normal", "normal", "hard", "hard", "hard", "hard", "hard"];
const DBY_NEAR = {
easy: ["easy", "normal", "hard", "extreme", "ball"],
normal: ["normal", "easy", "hard", "extreme", "ball"],
hard: ["hard", "extreme", "normal", "ball", "easy"] };
const DBY_TIER = { easy: "Easy", normal: "Normal", hard: "Hard", extreme: "Extreme", ball: "Ball" };
const DBY_LANDS = [["nl", "Netherlands"], ["be", "Belgium"], ["en", "England"], ["de", "Germany"], ["es", "Spain"], ["it", "Italy"], ["pt", "Portugal"], ["sc", "Scotland"]];
const DBY_ALIAS = { "excelsior-rotterdam": "excelsior", "oud-heverlee-leuven": "oh-leuven", "raal-la-louviere": "la-louviere" };
const DBY_IDENT = { excelsior: "excelsior-rotterdam", "oh-leuven": "oud-heverlee-leuven", "la-louviere": "raal-la-louviere", "roda-jc": "roda-jc-kerkrade", "patro-eisden": "patro-eisden-maasmechelen" };
const DBY_DERBIES = [
["ajax", "feyenoord", "De Klassieker"],
["ajax", "psv", "De Topper"],
["feyenoord", "sparta-rotterdam", "The Rotterdam derby"],
["feyenoord", "excelsior", "The Rotterdam derby"],
["sparta-rotterdam", "excelsior", "The Rotterdam derby"],
["ajax", "az-alkmaar", "The North Holland derby"],
["az-alkmaar", "telstar", "The North Holland derby"],
["feyenoord", "ado-den-haag", "The South Holland derby"],
["fc-groningen", "sc-heerenveen", "The Derby of the North"],
["sc-heerenveen", "sc-cambuur", "The Frisian derby"],
["go-ahead-eagles", "pec-zwolle", "The IJssel derby"],
["twente", "go-ahead-eagles", "The Derby of the East"],
["anderlecht", "club-brugge", "The Topper"],
["anderlecht", "standard-liege", "The Clasico"],
["anderlecht", "union-saint-gilloise", "The Brussels derby"],
["club-brugge", "cercle-brugge", "The Bruges derby"],
["club-brugge", "gent", "The Battle of Flanders"],
["standard-liege", "charleroi", "The Walloon derby"],
["charleroi", "la-louviere", "The Hainaut derby"],
["genk", "sint-truidense", "The Limburg derby"],
["zulte-waregem", "kortrijk", "The South West Flanders derby"],
["mechelen", "oh-leuven", "The Dijle derby"],
["arsenal", "tottenham", "The North London derby"],
["liverpool", "everton", "The Merseyside derby"],
["manchester-united", "manchester-city", "The Manchester derby"],
["manchester-united", "liverpool", "The North West derby"],
["manchester-united", "leeds-united", "The Roses rivalry"],
["newcastle", "sunderland", "The Tyne-Wear derby"],
["chelsea", "fulham", "The West London derby"],
["crystal-palace", "brighton", "The M23 derby"],
["leeds-united", "hull-city", "The Yorkshire derby"],
["borussia-dortmund", "schalke-04", "The Revierderby"],
["bayern-munchen", "borussia-dortmund", "Der Klassiker"],
["bayern-munchen", "vfb-stuttgart", "The Südderby"],
["hamburger-sv", "werder-bremen", "The Nordderby"],
["koln", "borussia-monchengladbach", "The Rhine derby"],
["koln", "bayer-leverkusen", "The Rhine derby"],
["eintracht-frankfurt", "mainz-05", "The Rhine-Main derby"],
["real-madrid", "barcelona", "El Clásico"],
["real-madrid", "atletico-madrid", "The Madrid derby"],
["barcelona", "espanyol", "The Barcelona derby"],
["sevilla", "real-betis", "The Seville derby"],
["athletic-club", "real-sociedad", "The Basque derby"],
["valencia", "villarreal", "The Valencian derby"],
["celta", "deportivo-la-coruna", "The Galician derby"],
["inter", "milan", "The Derby della Madonnina"],
["inter", "juventus", "The Derby d’Italia"],
["roma", "lazio", "The Derby della Capitale"],
["juventus", "torino", "The Derby della Mole"],
["napoli", "roma", "The Derby del Sole"],
["fiorentina", "bologna", "The Derby dell’Appennino"],
["benfica", "sporting-cp", "The Lisbon derby"],
["benfica", "fc-porto", "O Clássico"],
["fc-porto", "sporting-cp", "O Clássico"],
["sc-braga", "vitoria-de-guimaraes", "The Minho derby"],
["celtic", "rangers", "The Old Firm"],
["hearts", "hibernian", "The Edinburgh derby"],
["aberdeen", "rangers"],
["fiorentina", "juventus"] ];
const DBY_PASS = ["{from}, look away. {to}, this one’s on {club}.", "{from}, no hints. {to}, this one’s on {club}.", "{from}, no faces. {to}, this one’s on {club}.", "{from}, hands off. {to}, twelve seconds on {club}."];
const DBY_RIGHT = ["Right. Know your enemy.", "Right. {other} did not enjoy that.", "Right. How do you even know that?", "Right. Suspiciously well read on {club}."];
const DBY_WRONG = ["No. {other} is already smiling.", "No. {other} will be bringing that one up.", "No. A little respect for {club}, please.", "No. {other} has questions."];
const DBY_LATE = ["Out of time. {other} counted it down.", "Twelve seconds and nothing. {other} will take that."];
const DBY_TEASE = {
sudden: ["It took sudden death. {L}, this one comes up at weddings.", "Sudden death, and {L} blinked first. That’s the story now, for ever."],
nil: ["Nil. {L}, {WC} is a real club. You could look it up.", "Not one right on {WC}. {L}, have you met football?"],
full: ["Five of five on {LC}. {W}, is there something you want to tell {L}?", "Five of five on {LC}. {W} may need to explain that at home."],
poor: ["{W} wins with {wn}. Nobody here should be giving lectures.", "{wn} is enough, apparently. Neither of you comes out of this well."],
close: ["One question in it. {L} will be blaming the clock for weeks.", "One in it, and {L} already has a theory about the last question."],
clear: ["{W} knows {LC} better than {L} knows {WC}. Frame that.", "{W} knows {LC} better than {L} knows {WC}, and that’s now in writing."],
rout: ["{L}, that wasn’t a duel. That was a lesson in {WC}.", "A hiding. {L} may want to sit with the away fans for a while."],
draw: ["Level after ten, level after sudden death. The draw stands, and so does the argument.", "Three pairs of sudden death and nobody blinked. Same again next week."] };
const DBY_CPU = {
easy: { label: "Easy", name: "The Tourist", rate: .4, say: "The Tourist knows the badge and the big names. About 4 in 10 right." },
normal: { label: "Medium", name: "The Regular", rate: .6, say: "The Regular never misses a home game. About 6 in 10 right." },
hard: { label: "Hard", name: "The Know-it-all", rate: .8, say: "The Know-it-all has read every programme since 1970. About 8 in 10 right." } };
const DBY_THINK = 1500, DBY_READ = 1800;
const DBY_CPU_RIGHT = ["{cpu} knew that. Of course.", "Right. {cpu} has done the reading on {club}.", "{cpu} gets it, and says so twice."];
const DBY_CPU_WRONG = ["No. {cpu} doesn’t know {club} as well as they think.", "Wrong. Enjoy that one.", "{cpu} missed. Say nothing, just smile."];
const DBY_FAN = { psv: "PSV", "heracles-almelo": "Heracles", "nac-breda": "NAC", "rkc-waalwijk": "RKC", "de-graafschap": "Graafschap", "go-ahead-eagles": "Go Ahead", "sparta-rotterdam": "Sparta", "pec-zwolle": "PEC", "fortuna-sittard": "Sittard", "ado-den-haag": "ADO",
"vvv-venlo": "VVV", "mvv-maastricht": "MVV", "roda-jc": "Roda", "club-brugge": "Brugge", "cercle-brugge": "Cercle", "union-saint-gilloise": "Union", "standard-liege": "Standard",
"zulte-waregem": "Zulte", "bayern-munchen": "Bayern", "borussia-dortmund": "Dortmund", "bayer-leverkusen": "Leverkusen", "rb-leipzig": "Leipzig", "eintracht-frankfurt": "Frankfurt",
"vfb-stuttgart": "Stuttgart", freiburg: "Freiburg", "werder-bremen": "Werder", "mainz-05": "Mainz", hoffenheim: "Hoffenheim", augsburg: "Augsburg", "hamburger-sv": "HSV",
"schalke-04": "Schalke", "sv-elversberg": "Elversberg", paderborn: "Paderborn", "alemannia-aachen": "Aachen", "fortuna-dusseldorf": "Düsseldorf", "aston-villa": "Villa",
brighton: "Brighton", "crystal-palace": "Palace", "leeds-united": "Leeds", "manchester-city": "City", "manchester-united": "United", newcastle: "Newcastle",
"nottingham-forest": "Forest", tottenham: "Spurs", ipswich: "Ipswich", "hull-city": "Hull", "athletic-club": "Athletic", "atletico-madrid": "Atlético", celta: "Celta",
"rayo-vallecano": "Rayo", "real-betis": "Betis", "deportivo-la-coruna": "Depor", inter: "Inter", milan: "Milan", "fc-porto": "Porto", "sporting-cp": "Sporting",
"vitoria-de-guimaraes": "Vitória", "sc-braga": "Braga" };
const dbyFan = slug => (DBY_FAN[slug] || String((bankClub(slug) || [])[1] || slug).replace(/^(FC|AFC|SC|AC) /, "").replace(/ (FC|AFC)$/, "")) + " fan";
let DBY = null, DBR = null, DBS = null, DBY_SIDE = 0, DBY_T = null, DBY_CW = null;
const dbyReady = c => !!c && c[3] >= CLUB_QUIZ_MIN && c[4] >= DBY_BAR.hp && c[5] >= DBY_BAR.en;
const dbyClubs = () => BANK_CLUBS.filter(dbyReady);
const dbyFold = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const dbySame = n => String(n).trim().toLowerCase();
const dbyAns = r => { const t = String(r.o[r.k]); return dbyFold(t).replace(/^(the|fc|sc|ac|as|afc|cf|rc|ssc|sv|vfb) /, "").replace(/ (fc|cf|afc)$/, "") || t; };
const dbyId = r => r.id || r.q;
const dbyHas = (hay, word) => (" " + hay + " ").includes(" " + word + " ");
const dbyCalled = slug => { const c = clubOf(DBY_IDENT[slug] || slug) || {}; return [(bankClub(slug) || [])[1] || slug, c.name, c.code].filter(Boolean); };
function dbyGives(r, names){
const says = (t, w) => { const a = dbyFold(t); return !!a && (dbyHas(a, w) || dbyHas(w, a)); };
return [].concat(names).map(dbyFold).some(w => says(r.o[r.k], w) && !r.o.some((t, i) => i !== r.k && says(t, w)));
}
function dbyPools(side, rnd){
const seen = side.seen || [], names = dbyCalled(side.slug), fresh = {}, again = {};
for(const t of Object.keys(DBY_TIER)){
const rows = ((side.deck && side.deck[t]) || []).filter(r => Array.isArray(r.o) && r.o.length >= 4 && r.k != null && !dbyGives(r, names));
for(let i = rows.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
fresh[t] = rows.filter(r => !seen.includes(dbyId(r)));
again[t] = rows.filter(r => seen.includes(dbyId(r))).sort((a, b) => seen.indexOf(dbyId(a)) - seen.indexOf(dbyId(b)));
}
return { fresh, again };
}
function dbyTake(pool, tier, answers){
for(const list of [pool.fresh, pool.again]) for(const t of DBY_NEAR[tier]){
const i = list[t].findIndex(r => !answers.has(dbyAns(r)));
if(i < 0) continue;
const r = list[t].splice(i, 1)[0];
answers.add(dbyAns(r));
return Object.assign({}, r, { tier: t, want: tier });
}
return null;
}
function dbyDeal(sides, rnd){
rnd = rnd || Math.random;
const pools = sides.map(s => dbyPools(s, rnd)), answers = new Set(), rows = [[], []];
for(const tier of DBY_STEPS) for(const p of [0, 1]){
const r = dbyTake(pools[p], tier, answers);
if(!r) return null;
rows[p].push(r);
}
return rows;
}
const dbyWho = (first, i) => (first + i) % 2;
const dbyScore = (picks, first) => { const s = [0, 0]; picks.forEach((ok, i) => { if(ok) s[dbyWho(first, i)]++; }); return s; };
function dbyEnd(picks, first){
const n = picks.length;
if(n < DBY_TEN || n % 2) return null;
const s = dbyScore(picks, first);
if(s[0] !== s[1]) return { w: s[0] > s[1] ? 0 : 1 };
return n >= DBY_TEN + DBY_SUDDEN * 2 ? { w: null } : null;
}
const dbySeat = (name, club) => dbySame(name) + "|" + club;
const dbyPairKey = (names, clubs) => [dbySeat(names[0], clubs[0]), dbySeat(names[1], clubs[1])].sort().join("~");
function dbyRec(s, names, clubs){
const r = (s.pairs || {})[dbyPairKey(names, clubs)];
if(!r) return null;
const same = dbySeat(names[0], clubs[0]) === dbySeat(r.a, r.ca);
return { w: same ? [r.wa | 0, r.wb | 0] : [r.wb | 0, r.wa | 0], d: r.d | 0 };
}
function dbyBook(s, names, clubs, w, day){
s.pairs = s.pairs || {};
const key = dbyPairKey(names, clubs), a = dbySeat(names[0], clubs[0]) < dbySeat(names[1], clubs[1]) ? 0 : 1, b = 1 - a, old = s.pairs[key] || {};
const r = s.pairs[key] = { a: names[a], b: names[b], ca: clubs[a], cb: clubs[b], wa: old.wa | 0, wb: old.wb | 0, d: old.d | 0, t: day };
if(w == null) r.d++; else if(w === a) r.wa++; else r.wb++;
const keys = Object.keys(s.pairs).sort((x, y) => (s.pairs[y].t | 0) - (s.pairs[x].t | 0));
for(const k of keys.slice(DBY_KEEP)) if(k !== key){ delete s.pairs[k]; if(s.seen) delete s.seen[k]; }
return r;
}
function dbyLead(s, names, clubs){
const R = dbyRec(s, names, clubs);
if(!R) return "";
const [a, b] = R.w, d = R.d ? R.d + (R.d === 1 ? " draw" : " draws") : "";
if(a === b) return a ? "All square at " + a + "–" + b + (d ? ", " + d : "") : d;
return (a > b ? names[0] + " leads " + a + "–" + b : names[1] + " leads " + b + "–" + a) + (d ? ", " + d : "");
}
function dbyMark(s, key, id){
s.seen = s.seen || {};
s.seen[key] = (s.seen[key] || []).filter(x => x !== id).concat([id]);
}
const dbySeen = (s, key) => (s.seen || {})[key] || [];
function dbyCpuBook(s, lv, w){
s.cpu = s.cpu && typeof s.cpu === "object" ? s.cpu : {};
const r = s.cpu[lv] = Object.assign({ w: 0, l: 0, d: 0 }, s.cpu[lv]);
if(w == null) r.d++; else if(w === 0) r.w++; else r.l++;
return r;
}
function dbyCpuLine(s, lv){
const r = ((s && s.cpu) || {})[lv]; if(!r || !(r.w + r.l + r.d)) return "";
const bits = [r.w ? "won " + r.w : "", r.l ? "lost " + r.l : "", r.d ? "drew " + r.d : ""].filter(Boolean);
return "Against " + dbyLow("x " + DBY_CPU[lv].name).slice(2) + ": " + bits.join(", ");
}
const dbyMode = () => { const s = derbyStore(); return { vs: s.vs === "cpu" ? "cpu" : "two", lv: DBY_CPU[s.lv] ? s.lv : "normal" }; };
function dbySetMode(k, v){
audio();
if(!((k === "vs" && (v === "two" || v === "cpu")) || (k === "lv" && DBY_CPU[v]))) return;
const s = derbyStore(); s[k] = v; derbySave(s);
try{ document.activeElement.blur(); }catch(e){}
render();
}
function dbyNames(clubs, vs){
const raw = partyRaw().names || [], c = clubs || (DBS && DBS.clubs) || [], M = dbyMode();
const own = i => String(raw[i] || "").trim().slice(0, 16) || (c[i] ? dbyFan(c[i]) : "Player " + (i + 1));
return (vs || M.vs) === "cpu" ? [own(0), DBY_CPU[M.lv].name] : [own(0), own(1)];
}
const dbyTyped = () => [0, 1].map(i => dbySame(String((partyRaw().names || [])[i] || "").trim()));
const dbyRivals = slug => DBY_DERBIES.filter(d => d[0] === slug || d[1] === slug).map(d => d[0] === slug ? d[1] : d[0]).filter(k => dbyReady(bankClub(k)));
const dbyDerby = (a, b) => (DBY_DERBIES.find(d => (d[0] === a && d[1] === b) || (d[0] === b && d[1] === a)) || [])[2] || null;
function dbyFav(){
let f = null;
try{ f = (acctLocal().fav || {}).club; }catch(e){}
if(!f) try{ f = (mine().fav || {}).club; }catch(e){}
f = DBY_ALIAS[f] || f;
return f && dbyReady(bankClub(f)) ? f : null;
}
function dbyLook(slug){
const r = bankClub(slug), name = r ? r[1] : slug;
return Object.assign({ code: name.slice(0, 3).toUpperCase(), c1: "#123D24", c2: "#F8F1DD", p: "plain" }, clubOf(DBY_IDENT[slug] || slug) || {}, { name });
}
const dbyPatchURL = (slug, px) => crestURL(DBY_IDENT[slug] || slug, "patch", px, dbyLook(slug));
const DBY_BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
function dbyPatch(slug, w){
const px = w <= 40 ? 96 : w * 3, ready = crestCache.has((DBY_IDENT[slug] || slug) + "|patch|" + px);
return '<img class="dbypatch" width="' + w + '" height="' + Math.round(w * 7 / 6) + '" alt="" src="' + (ready ? dbyPatchURL(slug, px) : DBY_BLANK) + '"' + (ready ? "" : ' data-dbp="' + slug + '" data-px="' + px + '"') + '>';
}
function dbyFill(){
let list; try{ list = [...document.querySelectorAll("img[data-dbp]")]; }catch(e){ return; }
const step = () => {
const end = performance.now() + 9;
while(list.length && performance.now() < end){ const im = list.shift(), u = dbyPatchURL(im.getAttribute("data-dbp"), +im.getAttribute("data-px")); if(u) im.src = u; im.removeAttribute("data-dbp"); }
if(list.length) requestAnimationFrame(step);
};
step();
}
const dbyColor = L => L.c1 === "#ffffff" ? L.c2 : L.c1;
function dbyPair(clubs){
const a = clubs[0] ? dbyLook(clubs[0]) : null, b = clubs[1] ? dbyLook(clubs[1]) : null;
return a && b ? clubPair(a, b) : [a ? clubColours(a) : null, b ? clubColours(b) : null];
}
const dbyGlow = clubs => { const c = dbyPair(clubs); return c[0] || c[1] ? [(c[0] || c[1]).glow, (c[1] || c[0]).glow] : null; };
const dbyLow = t => String(t).replace(/([^.!?:]\s)The (Tourist|Regular|Know-it-all)\b/g, "$1the $2");
const dbySay = (t, o) => dbyLow(t.replace(/\{(\w+)\}/g, (m, k) => o[k]));
const dbyTag = (D, p) => D && D.cpu && p === 1 ? DBY_CPU[D.cpu].name.replace(/^The /, "") : D.names[p];
function dbyDeck(slug){ return DECKS["club-" + slug + "-mc"] || null; }
function dbyFetch(slug, again){
const id = "club-" + slug, r = QUIZZES[id];
if(again && r && !dbyDeck(slug)) r._asked = false;
needQuiz(id);
}
function dbyInit(){
const s = derbyStore(), L = s.last;
let clubs = [dbyFav(), null];
if(L && Array.isArray(L.n) && Array.isArray(L.c)){
const here = Array.isArray(L.r) ? dbyTyped() : partyNames().slice(0, 2).map(dbySame), then = (Array.isArray(L.r) ? L.r : L.n).map(dbySame);
if(here[0] === then[0] && here[1] === then[1]) clubs = L.c.slice(0, 2);
else if(here[0] === then[1] && here[1] === then[0]) clubs = [L.c[1], L.c[0]];
}
clubs = clubs.map(c => c && dbyReady(bankClub(c)) ? c : null);
if(clubs[0] === clubs[1]) clubs[1] = null;
DBS = { clubs };
clubs.forEach(c => { if(c) dbyFetch(c); });
}
function dbySideHTML(i, name, cc, cpu){
const slug = DBS.clubs[i], L = slug ? dbyLook(slug) : null, raw = (partyRaw().names || [])[i];
const box = cpu ? '<div class="dbyname dbycpu" role="note" aria-label="' + esc("The computer, " + name) + '">' + esc(name) + '</div>'
: '<input class="dbyname" maxlength="16" placeholder="' + esc(slug ? dbyFan(slug) : "Player " + (i + 1)) + '" aria-label="Player ' + (i + 1) + '" value="' + esc(String(raw || "")) + '" oninput="dbyName(' + i + ',this.value)">';
return '<div class="dbyside"><button class="dbyclub' + (slug ? "" : " none") + '"' + (cc && cc[i] ? ' style="--cg:' + cc[i].glow + '"' : "") + ' onclick="dbyOpenPick(' + i + ')" aria-label="' + esc((slug ? "Change club, now " + L.name : "Pick a club") + ", " + name) + '">' +
(slug ? dbyPatch(slug, 70) : '<span class="dbyempty" aria-hidden="true">?</span>') + '<b>' + esc(slug ? L.name : "Pick a club") + '</b>' + (slug ? '<small>Change</small>' : "") + '</button>' +
box + '</div>';
}
function dbyChipsHTML(){
const c = DBS.clubs, i = c[0] && !c[1] ? 1 : c[1] && !c[0] ? 0 : -1;
if(i < 0) return "";
const from = c[1 - i], list = dbyRivals(from).slice(0, 3);
if(!list.length) return "";
return '<div class="dbyriv"><small>' + esc(dbyLook(from).name) + '’s rivals</small><div class="dbychips">' +
list.map(k => '<button class="dbychip" onclick="dbySet(' + i + ",'" + k + '\')">' + dbyPatch(k, 26) + '<b>' + esc(dbyLook(k).name) + '</b></button>').join("") + '</div></div>';
}
const dbyRecLine = () => { const c = DBS.clubs, M = dbyMode(); return M.vs === "cpu" ? dbyCpuLine(derbyStore(), M.lv) : c[0] && c[1] ? dbyLead(derbyStore(), dbyNames(c, "two"), c) : ""; };
function dbySetupHTML(){
const M = dbyMode(), cpu = M.vs === "cpu", c = DBS.clubs, names = dbyNames(c, M.vs), both = c[0] && c[1], title = both ? dbyDerby(c[0], c[1]) : null, cc = dbyPair(c), glow = dbyGlow(c);
const seg = (label, opts, cur, k) => typeof bdSeg === "function" ? bdSeg(label, opts, cur, v => "dbySetMode('" + k + "','" + v + "')") : "";
return b4Page({ title: "Derby Duel", ctx: cpu ? "Know your rival" : "Two friends, one phone", back: "dbyBack()", cls: "dbypage dby-setup" + (cpu ? " dby-cpu" : ""), glow: glow || undefined, rules: "derby", body:
seg("Who’s playing", [["two", "Two friends"], ["cpu", "The computer"]], M.vs, "vs") +
'<p class="dbylead">' + (cpu ? "Five questions each. You answer on the computer’s club, it answers on yours. Know your rival." : "Five questions each, all on the other one’s club. You’d better know your rival.") + '</p>' +
'<div class="dbyface">' + dbySideHTML(0, names[0], cc) + '<span class="dbyvs" aria-hidden="true">v</span>' + dbySideHTML(1, names[1], cc, cpu) + '</div>' +
dbyChipsHTML() + (title ? '<div class="dbytitle">' + esc(title) + '</div>' : "") +
(cpu ? seg("Level", Object.keys(DBY_CPU).map(k => [k, DBY_CPU[k].label]), M.lv, "lv") + '<p class="dbylead dbysays">' + esc(DBY_CPU[M.lv].say) + '</p>' : "") +
'<div class="dbyrec" id="dbyrec">' + esc(dbyRecLine()) + '</div>' +
(both ? b4Btn("Kick off", "dbyKick()", "gold") : '<button class="b4btn gold" disabled>Pick two clubs</button>') });
}
function dbyName(i, v){
setPartyName(i, v);
try{ const el = document.getElementById("dbyrec"); if(el && DBS) el.textContent = dbyRecLine(); }catch(e){}
}
function dbyPicker(side, clubs){
const other = clubs[1 - side], rows = dbyClubs().filter(r => r[0] !== other), fav = dbyFav();
const derby = other ? dbyRivals(other) : [], mine = fav && fav !== other && !derby.includes(fav) ? fav : null;
const cc = other ? bankClub(other)[2] : fav ? bankClub(fav)[2] : null;
const lands = DBY_LANDS.slice().sort((a, b) => (b[0] === cc) - (a[0] === cc))
.map(([k, name]) => [k, name, rows.filter(r => r[2] === k && !derby.includes(r[0]) && r[0] !== mine).map(r => r[0])]).filter(l => l[2].length);
return { derby, mine, lands };
}
function dbyTile(slug, side){
const L = dbyLook(slug), on = DBS.clubs[side] === slug;
return '<button class="dbytile' + (on ? " on" : "") + '" onclick="dbySet(' + side + ",'" + slug + '\')" aria-pressed="' + on + '">' + dbyPatch(slug, 36) + '<b>' + esc(L.name) + '</b></button>';
}
function dbyPickHTML(){
const i = DBY_SIDE, P = dbyPicker(i, DBS.clubs), other = DBS.clubs[1 - i], names = dbyNames(DBS.clubs);
const grid = list => '<div class="dbygrid">' + list.map(k => dbyTile(k, i)).join("") + '</div>';
const league = k => { try{ return compBadge(CLUB_LEAGUE[k], 26) || ""; }catch(e){ return ""; } };
return b4Page({ title: names[i] + "’s club", ctx: "Pick a club", back: "dbyBack()", cls: "dbypage dby-pick", body:
(P.derby.length ? '<div class="b6hdr dbyh">' + esc(dbyLook(other).name) + '’s rivals</div>' + grid(P.derby) : "") +
(P.mine ? '<div class="b6hdr dbyh">Your club</div>' + grid([P.mine]) : "") +
P.lands.map(([k, name, list]) => '<div class="b6hdr dbyh">' + league(k) + esc(name) + '<span>' + list.length + '</span></div>' + grid(list)).join("") });
}
const dbyAt = D => dbyWho(D.first, D.i);
const dbyQ = D => D.rows[dbyAt(D)][Math.floor(D.i / 2)];
const dbyCtx = D => D.i < DBY_TEN ? "Question " + (D.i + 1) + " of " + DBY_TEN : "Sudden death · " + (Math.floor((D.i - DBY_TEN) / 2) + 1) + " of " + DBY_SUDDEN;
function dbyStrip(D, on){
const s = dbyScore(D.picks, D.first), turn = D.cover || !D.shown;
const pips = p => {
const own = D.picks.filter((_, i) => dbyWho(D.first, i) === p), n = Math.max(DBY_EACH, own.length + (turn && dbyAt(D) === p ? 1 : 0));
return '<span class="dbypips qpips">' + Array.from({ length: n }, (_, i) => '<i class="' + (i < own.length ? (own[i] ? "hit" : "miss") : i === own.length && turn && dbyAt(D) === p ? "cur" : "") + '"></i>').join("") + '</span>'; };
const cc = dbyPair(D.clubs), side = p => '<div class="dbypl' + (p === on ? " on" : "") + '" style="--tc:' + cc[p].data + '"><b>' + esc(dbyTag(D, p)) + '</b>' + pips(p) + '</div>';
return '<div class="dbystrip" role="img" aria-label="' + esc(D.names[0] + " " + s[0] + ", " + D.names[1] + " " + s[1]) + '">' + side(0) + '<div class="dbysc"><b>' + s[0] + '</b><s></s><b>' + s[1] + '</b></div>' + side(1) + '</div>';
}
function dbyCoverLine(D){
const p = dbyAt(D), to = D.names[p], from = D.names[1 - p], club = dbyLook(D.clubs[1 - p]).name, s = dbyScore(D.picks, D.first);
if(D.i === 0) return to + " starts, on " + club + ". Twelve seconds a question. " + from + ", you can’t help. You wouldn’t anyway.";
if(D.i >= DBY_TEN){
if(D.i % 2 === 0) return "Level at " + s[0] + "–" + s[1] + ". One question each, on your rival’s club. One right and one wrong ends it.";
return D.picks[D.i - 1] ? from + " got it. " + to + ", get this or it’s over." : from + " missed. " + to + ", get this and it’s yours.";
}
const line = dbySay(DBY_PASS[D.i % DBY_PASS.length], { to, from, club });
return D.i === DBY_TEN - 1 ? "Last one. " + line : line;
}
function dbyCpuCoverLine(D){
const club = dbyLook(D.clubs[1]).name, cpu = DBY_CPU[D.cpu].name, s = dbyScore(D.picks, D.first), last = D.picks[D.i - 1];
if(D.i === 0) return "You start, on " + club + ". Twelve seconds a question. " + cpu + " goes next, on yours.";
if(D.i >= DBY_TEN){
if(D.i % 2 === 0) return "Level at " + s[0] + "–" + s[1] + ". One question each, on your rival’s club. One right and one wrong ends it.";
return last ? cpu + " got it. Get this or it’s over." : cpu + " missed. Get this and it’s yours.";
}
const line = (last ? cpu + " got that one. " : cpu + " missed that one. ") + "Your go, on " + club + ".";
return D.i === DBY_TEN - 1 ? "Last one. " + line : line;
}
function dbyCoverHTML(){
const D = DBY, p = dbyAt(D), slug = D.clubs[1 - p], Q = dbyQ(D), L = dbyLook(slug);
return b4Page({ title: "Derby Duel", ctx: dbyCtx(D), back: "dbyAskLeave()", leave: "dbyAskLeave()", cls: "dbypage dby-cover qfit", glow: dbyGlow(D.clubs), body:
dbyStrip(D, p) + '<div class="dbycover">' + (D.cpu ? b4Q("Your go", esc(dbyLow(dbyCpuCoverLine(D)))) : b4Q("Give the phone to " + esc(D.names[p]), esc(dbyCoverLine(D)))) +
'<div class="dbyart" style="--cg:' + dbyPair(D.clubs)[1 - p].glow + '">' + dbyPatch(slug, 110) + '<b>' + esc(L.name) + '</b><i class="dbytier ' + Q.tier + '">' + DBY_TIER[Q.tier] + '</i></div>' +
b4Btn(D.cpu ? "Show my question" : "I’m " + esc(D.names[p]) + " · show my question", "dbyUncover()", "gold") + '</div>' });
}
const dbyQKey = D => D.i + (D.shown ? "s" : D.wait ? "w" : "q");
const dbyWhy = Q => 'The answer: <b>' + esc(String(Q.o[Q.k])) + '</b>.' + (Q.sub ? " " + esc(String(Q.sub)) : "");
const dbyCpuSide = D => !!(D && D.cpu) && dbyAt(D) === 1;
function dbyQHTML(){
const D = DBY, p = dbyAt(D), Q = dbyQ(D), L = dbyLook(D.clubs[1 - p]), shown = D.shown, think = dbyCpuSide(D) && !shown, hold = think || (!shown && !!D.wait);
const opts = Q.o.map((t, i) => '<button class="h2opt' + (shown ? (i === Q.k ? " right" : i === D.pick ? " wrong" : " dim") : "") + '"' + (shown || hold ? " disabled" : "") + ' onclick="dbyAnswer(' + i + ')"><span class="k">' + "ABCD"[i] + '</span><span class="t">' + esc(String(t)) + '</span></button>').join("");
const clock = shown || hold ? '<div class="clock dbyclock stop"><div class="bar"><i style="width:' + Math.round(100 * Math.max(0, D.left) / DBY_SECS) + '%"></i></div><div class="digits">' + Math.max(0, D.left).toFixed(1) + '</div></div>'
: '<div class="clock dbyclock" id="clock" role="timer"><div class="bar"><i style="width:100%"></i></div><div class="digits">' + DBY_SECS + '.0</div></div>';
return b4Page({ title: D.names[p], ctx: dbyCtx(D), back: "dbyAskLeave()", leave: "dbyAskLeave()", cls: "dbypage dby-q qscreen qfit" + (think ? " dby-think" : ""), glow: dbyGlow(D.clubs), body:
'<span hidden data-dbk="' + dbyQKey(D) + '"></span>' + dbyStrip(D, p) + clock +
'<div class="qcard dbyq' + (shown || think || D.went ? "" : " qin") + '"><div class="dbyon">' + dbyPatch(D.clubs[1 - p], 30) + '<span><small>On</small><b>' + esc(L.name) + '</b></span><i class="dbytier ' + Q.tier + '">' + DBY_TIER[Q.tier] + '</i></div>' +
'<div class="qtext">' + esc(String(Q.q)) + '</div><div class="h2mc dbyopts">' + opts + '</div><div class="dbysay" role="status">' + esc(D.say || "") + '</div>' +
(shown ? '<div class="dbywhy">' + dbyWhy(Q) + '</div>' : "") + '</div>' +
(shown ? '<div class="dbynext goon">' + b4Btn(dbyNextLabel(D), "dbyNext()", "gold") + '</div>' : '<div class="dbynext off" aria-hidden="true"></div>') });
}
function dbyNextLabel(D){
if(dbyEnd(D.picks, D.first)) return "See who won";
if(D.i === DBY_TEN - 1) return "Sudden death";
if(D.cpu) return dbyAt(D) === 1 ? "Your go" : "Done · " + esc(dbyLow("x " + DBY_CPU[D.cpu].name).slice(2)) + "’s go";
return "Done · pass to " + esc(D.names[1 - dbyAt(D)]);
}
const DBY_BEAT = 1300;
function dbyUncover(say, beat){
if(!DBY || !DBY.cover) return;
audio();
const D = DBY, Q = dbyQ(D), s = derbyStore();
D.cover = false; D.shown = false; D.pick = null; D.say = typeof say === "string" ? say : ""; D.left = DBY_SECS; D.wait = !!beat; D.went = false;
dbyMark(s, D.key, dbyId(Q)); derbySave(s);
render();
try{ window.scrollTo(0, 0); }catch(e){}
if(beat) return dbyLater(dbyGo, beat);
startTimer(DBY_SECS, dbyTimeUp, "derby:" + D.i);
}
function dbyGo(){
const D = DBY; if(!D || !D.wait || D.cover || D.shown) return;
D.wait = false; D.went = true;
render();
startTimer(DBY_SECS, dbyTimeUp, "derby:" + D.i);
}
function dbyAnswer(i){
if(!DBY || DBY.cover || DBY.shown || DBY.wait || dbyCpuSide(DBY)) return;
audio();
DBY.left = Math.max(0, (T.deadline - performance.now()) / 1000);
stopTimer();
dbyReveal(i);
}
function dbyTimeUp(){ if(!DBY || DBY.cover || DBY.shown || DBY.wait || dbyCpuSide(DBY)) return; DBY.left = 0; stopTimer(); dbyReveal(-1); }
function dbyLater(fn, ms){
clearTimeout(DBY_T); const D = DBY; if(!D) return;
D.tFn = fn; D.tAt = Date.now() + ms;
DBY_T = setTimeout(() => { if(DBY !== D) return; D.tFn = null; fn(); }, ms);
}
function dbyCpuTurn(){
const D = DBY; if(!D || !dbyCpuSide(D)) return;
const Q = dbyQ(D), s = derbyStore();
D.cover = false; D.shown = false; D.pick = null; D.left = DBY_SECS;
D.say = DBY_CPU[D.cpu].name + " is thinking…";
dbyMark(s, D.key, dbyId(Q)); derbySave(s);
render();
try{ window.scrollTo(0, 0); }catch(e){}
dbyLater(dbyCpuPick, DBY_THINK);
}
const dbyCpuRate = (lv, tier) => Math.max(.1, Math.min(.95, DBY_CPU[lv].rate + (tier === "easy" ? .1 : tier === "normal" ? 0 : -.05)));
function dbyCpuPick(){
const D = DBY; if(!D || !dbyCpuSide(D) || D.shown || D.cover) return;
const Q = dbyQ(D), rnd = D.rnd || Math.random, ok = rnd() < dbyCpuRate(D.cpu, Q.tier), wrong = [0, 1, 2, 3].filter(i => i !== Q.k && i < Q.o.length);
D.left = Math.round(DBY_SECS * (.3 + .5 * rnd()) * 10) / 10;
dbyReveal(ok ? Q.k : wrong[Math.floor(rnd() * wrong.length)]);
dbyLater(dbyNext, DBY_READ);
}
function dbyReveal(i){
const D = DBY, Q = dbyQ(D), ok = i === Q.k, p = dbyAt(D), o = { other: D.names[1 - p], club: dbyLook(D.clubs[1 - p]).name, cpu: D.cpu ? DBY_CPU[D.cpu].name : "" };
D.shown = true; D.pick = i; D.picks.push(ok);
const cpu = dbyCpuSide(D);
try{ if(cpu) beep(ok ? 330 : 520, .06, "triangle", .04); else if(ok) fb.correct(null, 1); else if(i >= 0) fb.wrong(null); else fb.run = 0; }catch(e){}
const list = cpu ? (ok ? DBY_CPU_RIGHT : DBY_CPU_WRONG) : ok ? DBY_RIGHT : i < 0 ? DBY_LATE : DBY_WRONG;
D.say = dbySay(list[(D.spin + D.i) % list.length], o);
try{ a11ySay(D.say); }catch(e){}
render();
if(D.cpu && !cpu && ok && !dbyEnd(D.picks, D.first)) dbyLater(dbyNext, DBY_RIGHT_MS);
}
const DBY_RIGHT_MS = 900;
function dbyNext(){
const D = DBY;
if(!D || !D.shown) return;
audio();
clearTimeout(DBY_T); D.tFn = null;
if(dbyEnd(D.picks, D.first)) return dbyFinish();
D.i++; D.cover = true; D.shown = false; D.pick = null; D.say = "";
if(dbyCpuSide(D)) return dbyCpuTurn();
if(D.cpu){ dbyUncover(dbyCpuCoverLine(D), DBY_BEAT); return; }
render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function dbyFinish(){
const D = DBY, R = dbyEnd(D.picks, D.first), score = dbyScore(D.picks, D.first), s = derbyStore(), sudden = D.picks.length > DBY_TEN, cpu = D.cpu;
clearTimeout(DBY_T);
if(cpu) dbyCpuBook(s, cpu, R.w); else dbyBook(s, D.names, D.clubs, R.w, dayKey());
derbySave(s);
let x = 0;
try{ x = progAnswer({ ok: R.w === 0, tier: cpu === "hard" ? "hard" : cpu === "easy" ? "easy" : "normal", topic: "derby" }); }catch(e){}
const res = R.w === 0 ? "W" : R.w === 1 ? "L" : "D";
try{ playLog(cpu ? { game: "derby", xp: x, score: score[0], result: res, label: { W: "Won ", L: "Lost ", D: "Drew " }[res] + score[0] + "–" + score[1] + " v " + dbyLow("x " + DBY_CPU[cpu].name).slice(2) + (sudden ? " · sudden death" : "") }
: { game: "derby", xp: x, label: D.names[0] + " " + score[0] + "–" + score[1] + " " + D.names[1] + (sudden ? " · sudden death" : "") }); }catch(e){}
try{ if(!cpu && typeof tgSend === "function") tgSend(D, "derby", score); }catch(e){}
try{ tlmEvent("derby_done", { sudden: sudden ? 1 : 0, draw: R.w == null ? 1 : 0, margin: Math.abs(score[0] - score[1]) }); }catch(e){}
DBR = { names: D.names, clubs: D.clubs, first: D.first, picks: D.picks, score, w: R.w, sudden, spin: D.spin, cpu, xp: x,
lead: cpu ? dbyCpuLine(s, cpu) : dbyLead(s, D.names, D.clubs), meets: cpu ? 0 : (r => r.w[0] + r.w[1] + r.d)(dbyRec(s, D.names, D.clubs)) };
DBY = null; DBY_VIEW = "done"; dbyKeepNow();
render();
try{ window.scrollTo(0, 0); }catch(e){}
if(R.w != null && !(cpu && R.w === 1)) try{ celebrate(3, { type: "derbyWin", n: 60 }); ching(); }catch(e){}
else if(cpu && R.w === 1) try{ buzzer(); }catch(e){}
}
function dbyPause(){
const D = DBY; if(!D) return;
if(D.tFn){ D.held = { fn: D.tFn, left: Math.max(0, D.tAt - Date.now()) }; clearTimeout(DBY_T); D.tFn = null; }
if(!D.cover && !D.shown && !dbyCpuSide(D) && T.raf && D.clock == null){ D.clock = Math.max(0, T.deadline - performance.now()); stopTimer(); }
}
function dbyResume(){
const D = DBY; if(!D) return;
if(D.clock != null){
const left = D.clock; D.clock = null;
if(!D.cover && !D.shown){ startTimer(left / 1000, dbyTimeUp, "derby:" + D.i); T.total = DBY_SECS * 1000; T.deadline = performance.now() + left; }
}
if(D.held){ const h = D.held; D.held = null; dbyLater(h.fn, Math.max(400, h.left)); }
}
function dbyAskLeave(){
if(typeof bdAskLeave === "function") return bdAskLeave("Leave the duel?", "It won’t count, and nobody has to know who was losing.", "dbyLeave()", dbyPause, dbyResume);
audio();
sheet('<h2>Leave the duel?</h2><p>It won’t count, and nobody has to know who was losing.</p>' +
'<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="dbyLeave()">Leave</button>');
}
function dbyLeave(){ audio(); stopTimer(); clearTimeout(DBY_T); try{ bdWatch(null); }catch(e){} DBY = null; DBY_VIEW = "setup"; dbyKeepNow(); closeSheet(); render(); }
const DBY_GAME = "ball4-derby-duel";
function dbyKeepNow(){
if(typeof bdKeep !== "function") return;
bdKeep(DBY_GAME, DBY_VIEW === "duel" && DBY ? Object.assign({}, DBY, { tFn: null, tAt: null, held: null, clock: null }) : null);
}
function dbyKept(){ const d = typeof bdKept === "function" ? bdKept(DBY_GAME) : null; return d && Array.isArray(d.rows) && Array.isArray(d.picks) && Array.isArray(d.clubs) ? d : null; }
function dbyCarryOn(){
audio();
const d = dbyKept(); if(!d){ render(); return; }
stopTimer(); clearTimeout(DBY_T);
DBY = Object.assign(d, { rnd: Math.random, tFn: null, held: null, clock: null, wait: false, went: false });
DBR = null; DBY_VIEW = "duel";
if(dbyCpuSide(DBY)){
if(DBY.shown){ render(); dbyLater(dbyNext, DBY_READ); }
else { DBY.cover = true; dbyCpuTurn(); }
return;
}
if(!DBY.shown) DBY.cover = true;
render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function dbyStartFresh(){ audio(); if(typeof bdKeep === "function") bdKeep(DBY_GAME, null); render(); }
function dbyQrep(){
const D = DBY;
if(!D || D.cover || !D.shown) return null;
const Q = dbyQ(D), anchor = document.querySelector("#stage .dbynext");
return Q && anchor ? { q: Q.q, a: Q.o[Q.k], deck: "club-" + D.clubs[1 - dbyAt(D)], tier: Q.tier, anchor } : null;
}
function dbyTease(D){
if(D.w == null) return DBY_TEASE.draw[D.spin % DBY_TEASE.draw.length];
const w = D.w, l = 1 - w, wn = D.score[w], ln = D.score[l], gap = wn - ln;
const kind = D.sudden ? "sudden" : !ln ? "nil" : wn === DBY_EACH ? "full" : wn <= 2 ? "poor" : gap === 1 ? "close" : gap >= 3 ? "rout" : "clear", list = DBY_TEASE[kind];
return dbySay(list[D.spin % list.length], { W: D.names[w], L: D.names[l], WC: dbyLook(D.clubs[w]).name, LC: dbyLook(D.clubs[l]).name, wn });
}
function dbyHead(D){
if(D.w == null) return "All square";
const t = dbyDerby(D.clubs[0], D.clubs[1]);
return esc(D.names[D.w]) + " wins " + esc(t ? t.replace(/^The /, "the ") : "the duel");
}
function dbyRows(D){
const row = p => { const own = D.picks.filter((_, i) => dbyWho(D.first, i) === p);
return '<div class="dbyrow">' + dbyPatch(D.clubs[p], 30) + '<b>' + esc(dbyTag(D, p)) + '</b><span class="dbypips qpips">' + own.map(ok => '<i class="' + (ok ? "hit" : "miss") + '"></i>').join("") + '</span></div>'; };
return '<div class="dbyrows" role="img" aria-label="' + esc(D.names[0] + " " + D.score[0] + ", " + D.names[1] + " " + D.score[1]) + '">' + row(0) + row(1) + '</div>';
}
function dbyDoneHTML(){
const D = DBR, next = 1 - D.first, side = p => { const L = dbyLook(D.clubs[p]); return { name: dbyTag(D, p), club: L, flag: dbyPatchURL(D.clubs[p], 120) }; };
const score = b4Score({ home: side(0), away: side(1), score: D.score, label: D.sudden ? "After sudden death" : "Full time" });
return b4Page({ title: "Derby Duel", ctx: dbyLook(D.clubs[0]).name + " v " + dbyLook(D.clubs[1]).name, back: "dbyBack()", score, cls: "dbypage dby-done", body:
b4Q(dbyHead(D), esc(dbyTease(D))) + (typeof xpLineHTML === "function" ? xpLineHTML(D.xp, D.cpu ? "" : D.names[0]) : "") + dbyRows(D) + (D.lead ? '<div class="dbyrec big">' + esc(D.lead) + '</div>' : "") +
b4Btn("Rematch · " + esc(D.cpu && next === 0 ? "you start" : dbyLow("x " + D.names[next]).slice(2) + " starts"), "dbyRematch()", "gold") +
'<div class="dbyacts">' + b4Btn("Home", "bdHome(dbyClose)", "dark") + b4Btn("Share", "dbyShare()", "dark") + '</div>' + b4Btn("New duel", "dbyBack()", "quiet") });
}
function dbyShareText(D){
const who = p => D.cpu && p === 1 ? "the computer (" + dbyLook(D.clubs[1]).name + ", " + DBY_CPU[D.cpu].label + ")" : D.names[p] + " (" + dbyLook(D.clubs[p]).name + ")";
const said = D.w == null ? who(0) + " and " + who(1) + " drew " + D.score[0] + "–" + D.score[1]
: who(D.w) + " beat " + who(1 - D.w) + " " + D.score[D.w] + "–" + D.score[1 - D.w] + (D.sudden ? " after sudden death" : ""), line = said.charAt(0).toUpperCase() + said.slice(1);
return "BALL · Derby Duel: " + line + (D.meets > 1 && D.lead ? "\n" + D.lead : "") + "\nhttps://ballquiz.app/?go=derby&from=share";
}
function dbyShare(){
audio();
if(!DBR) return;
try{ tlmEvent("share", { what: "derby" }); }catch(e){}
const text = dbyShareText(DBR);
try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}
function dbyStart(names, clubs, first, lv){
const decks = clubs.map(dbyDeck);
lv = DBY_CPU[lv] ? lv : null;
if(!decks[0] || !decks[1]){ clubs.forEach(c => dbyFetch(c, true)); return toast("Those questions are still loading, give it a second", true); }
const s = derbyStore(), key = dbyPairKey(names, clubs), seen = dbySeen(s, key);
const rows = dbyDeal([0, 1].map(p => ({ slug: clubs[1 - p], deck: decks[1 - p], seen })));
if(!rows) return toast("We’re short of questions for those two clubs. Try another pair.", true);
s.last = { n: names.slice(), c: clubs.slice(), r: dbyTyped() }; derbySave(s);
try{ wakeLock(); }catch(e){}
clearTimeout(DBY_T);
DBY = { names, clubs, first, key, rows, i: 0, picks: [], cover: true, shown: false, pick: null, say: "", left: DBY_SECS, spin: Math.floor(Math.random() * 1e6), cpu: lv, rnd: Math.random };
if(!lv && typeof tgTake === "function") DBY.tg = tgTake("derby", names);
DBR = null; DBY_VIEW = "duel";
if(dbyCpuSide(DBY)) return dbyCpuTurn();
render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function dbyKick(){
audio();
const M = dbyMode(), clubs = DBS.clubs.slice(), names = dbyNames(clubs, M.vs);
if(!clubs[0] || !clubs[1]) return toast("Pick two clubs first", true);
if(clubs[0] === clubs[1]) return toast("One club each. That’s the whole point.", true);
if(dbySame(names[0]) === dbySame(names[1])) return toast("Two different names, or nobody will know who won", true);
dbyStart(names, clubs, 0, M.vs === "cpu" ? M.lv : null);
}
function dbyRematch(){ audio(); if(DBR) dbyStart(DBR.names, DBR.clubs, 1 - DBR.first, DBR.cpu); }
function dbyOpenPick(i){ audio(); try{ haptic("select"); }catch(e){} DBY_SIDE = i; DBY_VIEW = "pick"; render(); try{ window.scrollTo(0, 0); }catch(e){} }
function dbySet(i, slug){
audio();
if(!dbyReady(bankClub(slug))) return;
if(slug === DBS.clubs[1 - i]) return toast("One club each. That’s the whole point.", true);
try{ haptic("select"); }catch(e){}
try{ document.activeElement.blur(); }catch(e){}
DBS.clubs[i] = slug; dbyFetch(slug);
DBY_VIEW = "setup"; render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function dbyClose(){
stopTimer(); clearTimeout(DBY_T);
if(DBY_VIEW === "duel" && DBY) dbyKeepNow();
DBY_VIEW = null; DBY = null; DBR = null; DBS = null;
render();
try{ feelScrollBack("home"); }catch(e){}
}
function dbyBack(){
audio();
if(DBY_VIEW === "pick" || DBY_VIEW === "done"){ DBR = null; DBY_VIEW = "setup"; render(); try{ window.scrollTo(0, 0); }catch(e){} return; }
dbyClose();
}
function dbyRender(st){
if(DBY_VIEW === "duel" && DBY) dbyKeepNow();
if(DBY_VIEW === "setup" && !DBY){ const d = dbyKept(); if(d && typeof bdKeptPage === "function"){ const sc = dbyScore(d.picks, d.first);
st.innerHTML = bdKeptPage("Derby Duel", "dbypage", dbyLook(d.clubs[0]).name + " " + sc[0] + "–" + sc[1] + " " + dbyLook(d.clubs[1]).name + " · " + dbyCtx(d), "dbyCarryOn()", "dbyStartFresh()", "dbyClose()"); dbyFill(); return; } }
if(DBY_VIEW === "duel" && DBY && !DBY.cover){ try{ if(st.querySelector("[data-dbk='" + dbyQKey(DBY) + "']")){ b6Paper(true); return; } }catch(e){} }
if(DBY_VIEW === "setup" && DBS){ try{ const a = document.activeElement; if(a && a.classList && a.classList.contains("dbyname") && st.querySelector(".dby-setup")){ b6Paper(true); return; } }catch(e){} }
if(DBY_VIEW === "duel" && !DBY) DBY_VIEW = "setup";
if(DBY_VIEW === "done" && !DBR) DBY_VIEW = "setup";
if(!DBS) dbyInit();
st.innerHTML = DBY_VIEW === "duel" ? (DBY.cover ? dbyCoverHTML() : dbyQHTML()) : DBY_VIEW === "done" ? dbyDoneHTML() : DBY_VIEW === "pick" ? dbyPickHTML() : dbySetupHTML();
dbyFill();
if(DBY_VIEW === "setup" && dbyMode().vs === "two" && typeof tgPlace === "function") tgPlace(st, ".dbyface", "derby");
if(!CLUBID && (DBY_VIEW === "pick" || DBY_VIEW === "setup") && !DBY_CW) DBY_CW = setInterval(() => {
if(DBY_VIEW !== "pick" && DBY_VIEW !== "setup"){ clearInterval(DBY_CW); DBY_CW = null; return; }
let pressed = false; try{ pressed = !!document.querySelector("#stage :active"); }catch(e){}
if(!CLUBID || pressed) return;
clearInterval(DBY_CW); DBY_CW = null; render();
}, 150);
}
