/* BALL 4 · TIME MACHINE: the game (_plans/games-round.md, round 3). "Survive each decade, all the way to today."

   Pick a route through football history. Five multiple-choice questions a decade, fifteen seconds each, three lives for the whole
   trip: a wrong answer or a timeout costs one. Lose the third and you're stranded in a year of that decade; get through the 2020s and
   you're home. Between decades the year rolls on like an odometer. Every question earns XP; the best is how far you got. Loaded by index.html
   (tmNeed) on the first open; the door, the store's load and save and the shelf's line are there, next to Transfer Trail's. A plain
   script with plain globals, like trail.js.

   THE SHAPE
     - TM_ROUTES is the game's data: every route, every stop, the decks a stop deals from and its line. Nothing else knows the routes.
     - ball4-tm (tmStore, always read fresh): {v, level, best: {"route-level": right}, far: {"route-level": year}, home: {…}, runs: {…},
       seen: [ids]}. A level is chosen on the route page, never on a screen of its own. Everything but seen follows the account
       (assets/sync/sync.js); seen is the last TM_SEEN_MAX questions you met, a preference, and it stays on the phone.
     - The rules are plain functions of the store and the decks (tmDeal, tmYear, tmRecord…), so _tests/timemachine-test.js can run them.
     - TM is the trip under way and TMD the last result; neither is saved. A reload is a trip abandoned: its questions went on seen as
       they came up, so reloading to get kinder ones gets you the others.
     - The right count alone orders the trips: you stop at three wrong, so more right is always further, on the same route.
     - A deck comes straight from assets/q/ (bankDecks, then qrRetier), not through needQuiz: QUIZZES only has the Eredivisie's four
       blocks, and a route wants its decades. All of a route's decks load at the tap, so the pub's wifi can't drop out at 1987.
     - The clock is the app's (startTimer). A right answer moves on by itself; a wrong one waits for a tap, since there are at most
       three in a trip and that's when you want to read the answer, or report it.

   THE LINES were checked claim by claim on 5 Nov 2026, twice, the second time by a reader told to break them (about 135 claims): champions
   against Wikipedia's lists of national champions for all six countries, finals against its list of European Cup and Champions League
   finals, the rest against a page of their own. The 2020s lines hold to the end of 2025-26 and the 2026 World Cup, and "take the next
   three", "share the rest" and the like need a look after each season.

   THE FIX ROUND (4 Dec 2026, _plans/fix-solo.md)
     - Lives by level (TM_LIFE): Easy five and one back at each new decade, Normal three and one back, Hard three for the whole trip.
       Three across 25 to 35 questions stranded a casual player in the first or second decade. The route page says the rule.
     - The Leave sheet is the shared one (Keep going, Leave) and holds the clock while it's open, a right answer about to move on too.
     - The end card's wheels stand on the decade before they roll, and say the year they land on (it said 1980 over 1983). Home on it.
     - TWO TRAVELLERS (up to four, one phone): a mode on the route page. Every decade each traveller gets their own five, in turn,
       behind a cover, with their own lives; the deal goes round them a place of the plan at a time, so a decade is as hard for each
       (tmDealGroup). Whoever gets furthest wins, level on that the most right. Only the phone's owner (the first) earns XP; a group
       trip leaves the bests alone. Together: tgTake("tm") at the start, tgSend at the end, TG_SEATS.tm from here. */

const TM_PER_STOP = 5, TM_LIVES = 3, TM_SECS = 15, TM_RIGHT_MS = 720, TM_SEEN_MAX = 700, TM_PASS_MS = 1200, TM_GROUP_MAX = 4;
/* LIVES BY LEVEL: [at the start, back at each new decade]. A decade's refill never goes over the start */
const TM_LIFE = { easy: [5, 1], normal: [3, 1], hard: [3, 0] };
const tmLives = level => (TM_LIFE[level] || TM_LIFE.normal)[0];
const tmRefill = level => (TM_LIFE[level] || TM_LIFE.normal)[1];
const tmLifeRule = level => level === "easy" ? "Five lives, and one back at each new decade" : level === "hard" ? "Three lives for the whole trip" : "Three lives, and one back at each new decade";
const TM_NUM = ["no", "one", "two", "three", "four", "five"];
const tmLivesLeft = n => n <= 0 ? "That was your last life." : n === 1 ? "One life left." : TM_NUM[n].charAt(0).toUpperCase() + TM_NUM[n].slice(1) + " lives left.";
const TM_ROLL_MS = 1500, TM_BACK_MS = 1900, TM_STRAND_MS = 900;
const TM_LEVELS = [["easy", "Easy"], ["normal", "Normal"], ["hard", "Hard"]];
const TM_TIERS = ["easy", "normal", "hard", "extreme", "ball"];
const TM_LETTER = { e: "easy", n: "normal", h: "hard", x: "extreme", b: "ball" };
/* WHAT A STOP DEALS, easier first. The 1960s are hard for nearly everyone and last season isn't, so the same level asks more of you the
   nearer home you get, and a trip doesn't end in the first decade because nobody remembers Sparta's 1959. */
const TM_PLAN = {
  easy:   { old: "eeeen", mid: "eeenn", now: "eennn" },
  normal: { old: "eeenn", mid: "eennh", now: "ennhh" },
  hard:   { old: "nnhhx", mid: "nhhxx", now: "nhhxb" } };
const TM_FAV_CC = { nl: "ere", de: "bundesliga", it: "seriea", en: "premier", england: "premier", "gb-eng": "premier", es: "laliga", fr: "ligue1" };
const TM_WORDS = ["", "One decade", "Two decades", "Three decades", "Four decades", "Five decades", "Six decades", "Seven decades"];

const tmS = (from, to, name, decks, line) => ({ from, to, name, decks, line });
const TM_ROUTES = [
  { id: "all", league: null, name: "All football", share: "the All football route", stops: [
    tmS(1960, 1969, "The 1960s", ["ere-1956-1969", "bundesliga-1960s"], "Real Madrid’s run of five European Cups ends in 1961. Benfica, Milan and Inter win the next five, and England win the World Cup at home in 1966."),
    tmS(1970, 1979, "The 1970s", ["ere-1970s", "bundesliga-1970s"], "Total Football. Ajax win three European Cups in a row, Bayern the next three, and West Germany beat Cruyff’s Netherlands in the 1974 World Cup final."),
    tmS(1980, 1989, "The 1980s", ["ere-1980s", "bundesliga-1980s", "seriea-1980s"], "Maradona wins the 1986 World Cup for Argentina. After Heysel in 1985, English clubs are banned from Europe for five years, Liverpool for six."),
    tmS(1990, 1999, "The 1990s", ["ere-1990s", "bundesliga-1990s", "seriea-1990s", "premier-1990s", "laliga-1990s", "ligue1-1990s"], "The European Cup becomes the Champions League in 1992. The Bosman ruling lets EU players walk free when a contract ends, and France win the 1998 World Cup at home."),
    tmS(2000, 2009, "The 2000s", ["ere-2000s", "bundesliga-2000s", "seriea-2000s", "premier-2000s", "laliga-2000s", "ligue1-2000s"], "Greece win Euro 2004. Zidane is sent off in the 2006 World Cup final, and Ronaldo and Messi win their first Ballons d’Or in 2008 and 2009."),
    tmS(2010, 2019, "The 2010s", ["ere-2010s", "bundesliga-2010s", "seriea-2010s", "premier-2010s", "laliga-2010s", "ligue1-2010s"], "Spain win their first World Cup in 2010. Germany beat Brazil 7-1 in 2014, and VAR arrives at the 2018 World Cup."),
    tmS(2020, 2029, "The 2020s", ["ere-2020s", "bundesliga-2020s", "seriea-2020s", "premier-2020s", "laliga-2020s", "ligue1-2020s"], "Covid empties the grounds in 2020. Messi wins the World Cup in Qatar in 2022, and Spain win it in New Jersey in 2026.")] },
  { id: "ere", league: "ere", name: "Eredivisie", share: "the Eredivisie route", stops: [
    tmS(1956, 1969, "The 1950s and 60s", ["ere-1956-1969"], "The Eredivisie starts in 1956 and Ajax are the first champions. Rinus Michels takes over at Ajax in 1965, with a teenage Johan Cruyff in the side."),
    tmS(1970, 1979, "The 1970s", ["ere-1970s"], "Feyenoord win the European Cup in 1970, the first Dutch club to do it. Ajax win the next three."),
    tmS(1980, 1989, "The 1980s", ["ere-1980s"], "AZ take the title in 1981. Cruyff wins the double with Feyenoord in 1984, and PSV win the Treble in 1988, European Cup included."),
    tmS(1990, 1999, "The 1990s", ["ere-1990s"], "Louis van Gaal’s young Ajax go unbeaten in the league and win the Champions League in 1995. By 1997 Bosman has taken Davids, Reiziger and Kluivert to Milan for free."),
    tmS(2000, 2009, "The 2000s", ["ere-2000s"], "Feyenoord win the UEFA Cup in 2002, in their own ground. PSV win four titles in a row from 2005, and AZ end the run in 2009."),
    tmS(2010, 2019, "The 2010s", ["ere-2010s"], "Twente win their first title in 2010. Frank de Boer’s Ajax take the next four, and in 2019 a young Ajax fall seconds short of the Champions League final."),
    tmS(2020, 2029, "The 2020s", ["ere-2020s"], "The 2019-20 season stops for Covid with no champion. Arne Slot’s Feyenoord win the title in 2023, then PSV take the next three.")] },
  { id: "bundesliga", league: "bundesliga", name: "Bundesliga", share: "the Bundesliga route", stops: [
    tmS(1963, 1969, "The 1960s", ["bundesliga-1960s"], "The Bundesliga starts in 1963 without Bayern Munich, who only arrive in 1965. Köln are the first champions."),
    tmS(1970, 1979, "The 1970s", ["bundesliga-1970s"], "Borussia Mönchengladbach win five titles. Bayern Munich win three European Cups in a row."),
    tmS(1980, 1989, "The 1980s", ["bundesliga-1980s"], "Bayern win six titles, but Hamburg are the champions of Europe in 1983. Stuttgart and Werder Bremen each get a title too."),
    tmS(1990, 1999, "The 1990s", ["bundesliga-1990s"], "Reunification brings Hansa Rostock and Dynamo Dresden in 1991. Dortmund win the Champions League in 1997, and Kaiserslautern win the title straight after promotion in 1998."),
    tmS(2000, 2009, "The 2000s", ["bundesliga-2000s"], "In May 2001 Schalke’s fans are on the pitch celebrating the title when Bayern equalise in stoppage time in Hamburg. Days later Bayern win the Champions League."),
    tmS(2010, 2019, "The 2010s", ["bundesliga-2010s"], "Jürgen Klopp’s Dortmund win two titles in a row. Bayern beat them in the 2013 Champions League final, and win every title from then to 2019."),
    tmS(2020, 2029, "The 2020s", ["bundesliga-2020s"], "Bayern’s run reaches eleven in 2023. Xabi Alonso’s Leverkusen end it in 2024 without losing a league game.")] },
  { id: "seriea", league: "seriea", name: "Serie A", share: "the Serie A route", stops: [
    tmS(1980, 1989, "The 1980s", ["seriea-1980s"], "Italy lifts its ban on foreign players in 1980. Platini wins three Ballons d’Or at Juventus, and Maradona gives Napoli their first title in 1987."),
    tmS(1990, 1999, "The 1990s", ["seriea-1990s"], "Italy hosts the 1990 World Cup. Sampdoria win their only title in 1991, and Milan go 58 league games unbeaten."),
    tmS(2000, 2009, "The 2000s", ["seriea-2000s"], "Calciopoli breaks in 2006. Juventus lose two titles and go down to Serie B, and that same summer Italy win the World Cup."),
    tmS(2010, 2019, "The 2010s", ["seriea-2010s"], "José Mourinho’s Inter win the Treble in 2010. Juventus then win eight titles in a row, from 2012 to 2019."),
    tmS(2020, 2029, "The 2020s", ["seriea-2020s"], "Juventus make it nine in 2020, then Inter end the run. Napoli win their first title since Maradona’s day in 2023.")] },
  { id: "premier", league: "premier", name: "Premier League", share: "the Premier League route", stops: [
    tmS(1990, 1999, "The 1990s", ["premier-1990s"], "The Premier League starts in 1992. Alex Ferguson’s Manchester United win five of the first seven titles, the last of them in their Treble year of 1999."),
    tmS(2000, 2009, "The 2000s", ["premier-2000s"], "Roman Abramovich buys Chelsea in 2003. Arsenal go the whole 2003-04 league season unbeaten, Chelsea win the next two titles, then Manchester United win three in a row."),
    tmS(2010, 2019, "The 2010s", ["premier-2010s"], "Sergio Agüero wins Manchester City the title in stoppage time in 2012. Leicester are champions in 2016, and Pep Guardiola’s City reach 100 points in 2018."),
    tmS(2020, 2029, "The 2020s", ["premier-2020s"], "Liverpool end a 30-year wait in 2020. City win four in a row, the first men’s side in England to do it, and Arsenal end a 22-year wait in 2026.")] },
  { id: "laliga", league: "laliga", name: "La Liga", share: "the La Liga route", stops: [
    tmS(1990, 1999, "The 1990s", ["laliga-1990s"], "Johan Cruyff’s Barcelona win four titles in a row. Deportivo lose the 1994 title on a missed penalty in the last minute of the season."),
    tmS(2000, 2009, "The 2000s", ["laliga-2000s"], "Deportivo win their only title in 2000, and Valencia two under Rafa Benítez. Pep Guardiola’s Barcelona win the Treble in 2009."),
    tmS(2010, 2019, "The 2010s", ["laliga-2010s"], "Messi against Ronaldo. Barcelona and Real Madrid win nine titles in ten years, and only Diego Simeone’s Atlético break in, in 2014."),
    tmS(2020, 2029, "The 2020s", ["laliga-2020s"], "Messi leaves Barcelona in 2021, the year Atlético win the league. Real Madrid and Barcelona share the rest.")] },
  { id: "ligue1", league: "ligue1", name: "Ligue 1", share: "the Ligue 1 route", stops: [
    tmS(1990, 1999, "The 1990s", ["ligue1-1990s"], "Marseille win the Champions League in 1993, the first French club to do it. A match-fixing scandal then costs them the title and sends them down."),
    tmS(2000, 2009, "The 2000s", ["ligue1-2000s"], "Lyon win seven titles in a row from 2002 to 2008, with Juninho’s free kicks. Bordeaux stop them in 2009."),
    tmS(2010, 2019, "The 2010s", ["ligue1-2010s"], "Qatar Sports Investments buy Paris Saint-Germain in 2011, and Neymar arrives for a world record in 2017. From 2013 to 2019 only Monaco, in 2017, stop them winning the title."),
    tmS(2020, 2029, "The 2020s", ["ligue1-2020s"], "Lille beat PSG to the title in 2021. Mbappé leaves for Real Madrid in 2024, and a year later PSG win the Champions League for the first time.")] }];

let TM = null, TMD = null, TM_TIMER = null, TM_BUSY = null, TM_WATCH = null;
const TM_DECKS = {};

/* ---------- the rules ---------- */
const tmRoute = id => TM_ROUTES.find(r => r.id === id) || null;
const tmId = r => r.id || r.q;
const tmSlot = (route, level) => route + "-" + level;
const tmNow = () => new Date().getFullYear();
const tmEra = stop => stop.from < 1990 ? "old" : stop.from < 2010 ? "mid" : "now";
const tmPlan = (level, stop) => [...TM_PLAN[level][tmEra(stop)]].map(c => TM_LETTER[c]);
const tmLevelName = l => (TM_LEVELS.find(x => x[0] === l) || [])[1] || "";
/* THE YEAR YOU'VE REACHED, from how far through the stop you are: the fourth question of the 1980s is 1987. The 2020s aren't over, so
   a stop never runs past this year. */
function tmYear(stop, i){
  const last = Math.min(stop.to, tmNow()), span = last - stop.from + 1;
  return stop.from + Math.floor((i + .5) * span / TM_PER_STOP);
}
/* A QUESTION THAT BELONGS IN THE STOP'S YEARS. The bank files a row under every decade it mentions, so the 1990s hold "Which coach won
   Ligue 1 with PSG in 2012-13, their first title since 1994?". Nobody in a time machine should be asked about a year they haven't reached,
   and a row that only names years before the stop is in the wrong decade. A row that names no year stays where the bank put it. */
function tmInEra(r, stop){
  const ys = (String(r.q).match(/\b(?:19|20)\d\d\b/g) || []).map(Number);
  if(!ys.length) return true;
  return !ys.some(y => y > stop.to + 1) && ys.some(y => y >= stop.from - 1);
}
/* everything a stop can deal: four options, in its years, once, with its tier and deck */
function tmPool(stop, decks){
  const out = [], have = new Set();
  for(const id of stop.decks) for(const t of TM_TIERS) for(const r of ((decks[id] || {})[t] || [])){
    if(!Array.isArray(r.o) || r.o.length !== 4 || r.k == null || r.o[r.k] !== r.a || !tmInEra(r, stop) || have.has(tmId(r))) continue;
    have.add(tmId(r)); out.push(Object.assign({}, r, { tier: t, deck: id }));
  }
  return out;
}
/* A WHOLE TRIP, a list of five per stop. A question comes once, on the row's id: 219 of them are filed under two decades. For each place
   in the stop's plan, in this order: never an answer the stop already has while there's a choice, since one would give the other
   away; a question you haven't met, the tier asked for first, up to two tiers off (the small decades have four Easy rows, and a new
   question beats an old one); then one you have met, the longest ago first; a tier three off only when all that has run out. Between
   equals the deck the stop has used least, so All football's 2010s really are a mix, then chance. Within a stop the tiers climb. */
function tmDeal(route, decks, level, seen, rnd){
  rnd = rnd || Math.random;
  const met = new Map((seen || []).map((id, i) => [id, i])), used = new Set();
  return route.stops.map(stop => {
    const pool = tmPool(stop, decks), got = [], answers = new Set(), byDeck = {};
    for(const want of tmPlan(level, stop)){
      const best = tmBest(pool, want, used, answers, byDeck, met, rnd);
      if(!best) return null;
      tmTake(best, used, answers, byDeck); got.push(best);
    }
    return tmClimb(got);
  });
}
/* one place of a plan: the row that scores lowest by the rules above */
function tmBest(pool, want, used, answers, byDeck, met, rnd){
  const w = TM_TIERS.indexOf(want);
  let best = null, low = Infinity;
  for(const r of pool){
    const id = tmId(r);
    if(used.has(id)) continue;
    const off = Math.abs(TM_TIERS.indexOf(r.tier) - w), again = met.has(id);
    const band = again ? (off < 2 ? 3 : off < 3 ? 4 : 6) : off < 3 ? off : 5;
    const score = (answers.has(String(r.a).toLowerCase()) ? 1e9 : 0) + band * 1e7 + (again ? met.get(id) * 100 : 0) + (byDeck[r.deck] | 0) * 10 + rnd();
    if(score < low){ low = score; best = r; }
  }
  return best;
}
const tmTake = (r, used, answers, byDeck) => { used.add(tmId(r)); answers.add(String(r.a).toLowerCase()); byDeck[r.deck] = (byDeck[r.deck] | 0) + 1; };
const tmClimb = got => got.map((r, i) => [TM_TIERS.indexOf(r.tier), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
/* TWO TRAVELLERS' TRIP (the fix round): every traveller their own five a stop, from the same plan, never a question twice in the whole
   trip. The places of the plan go round the travellers, and who picks first moves on one each place, so the Easy rows a small decade has
   are shared out and nobody always gets the nearest tier. A traveller's five never share an answer. deal[stop][traveller] = five rows */
function tmDealGroup(route, decks, level, seen, n, rnd){
  rnd = rnd || Math.random;
  const met = new Map((seen || []).map((id, i) => [id, i])), used = new Set();
  return route.stops.map(stop => {
    const pool = tmPool(stop, decks), got = Array.from({ length: n }, () => []), answers = Array.from({ length: n }, () => new Set()), byDeck = {}, plan = tmPlan(level, stop);
    for(let j = 0; j < plan.length; j++) for(let k = 0; k < n; k++){
      const p = (j + k) % n, best = tmBest(pool, plan[j], used, answers[p], byDeck, met, rnd);
      if(!best) return null;
      tmTake(best, used, answers[p], byDeck); got[p].push(best);
    }
    return got.map(tmClimb);
  });
}
/* on the list as they come up, so an abandoned trip counts as met; the newest at the end, the list capped */
function tmMark(s, ids){
  const list = (s.seen || []).filter(x => !ids.includes(x)).concat(ids);
  s.seen = list.slice(Math.max(0, list.length - TM_SEEN_MAX));
}
/* a trip over. best and far only ever rise, and a level has its own */
function tmRecord(s, route, level, right, year, home){
  const k = tmSlot(route, level);
  s.best = s.best || {}; s.far = s.far || {}; s.home = s.home || {}; s.runs = s.runs || {};
  const before = s.best[k] | 0, wasHome = (s.home[k] | 0) > 0, best = right > before;
  if(best) s.best[k] = right;
  if(year > (s.far[k] | 0)) s.far[k] = year;
  if(home) s.home[k] = (s.home[k] | 0) + 1;
  s.runs[k] = (s.runs[k] | 0) + 1;
  return { best, before, firstHome: home && !wasHome };
}
/* your favourite's league first: fav.club is an identity slug, and an identity knows its country */
function tmFavRoute(){
  let f = null, cc = null;
  try{ f = (acctLocal().fav || {}).club; }catch(e){}
  if(!f) try{ f = (mine().fav || {}).club; }catch(e){}
  if(!f) return null;
  try{ cc = (clubOf(f) || {}).cc || null; }catch(e){}
  if(!cc) try{ cc = (bankClub(f) || [])[2] || null; }catch(e){}
  if(!cc) try{ cc = CLUBCC ? CLUBCC[f] : null; }catch(e){}
  return TM_FAV_CC[cc] || null;
}
function tmRoutes(){
  const fav = tmFavRoute();
  return fav ? [tmRoute(fav)].concat(TM_ROUTES.filter(r => r.id !== fav)) : TM_ROUTES.slice();
}

/* ---------- the decks ---------- */
function tmLoad(route){
  const want = [...new Set(route.stops.flatMap(s => s.decks))].filter(d => !TM_DECKS[d]);
  return Promise.all(want.map(d => fetch("assets/q/" + d + ".json").then(r => { if(!r.ok) throw new Error(d); return r.json(); })
    .then(b => { TM_DECKS[d] = qrRetier(bankDecks(b).mc); })));
}

/* ---------- the odometer ---------- */
/* WHERE EACH WHEEL STANDS at year v, thousands first. The last wheel turns all the time; a wheel above only turns while the one below it
   goes from 9 to 0, like the real thing, so 1989 to 1990 moves two wheels and 1999 to 2000 moves all four. */
function tmWheels(v){
  return [1000, 100, 10, 1].map(p => {
    if(p === 1) return ((v % 10) + 10) % 10;
    const under = ((v % p) + p) % p, turn = Math.max(0, under - (p - 1));
    return (Math.floor(v / p) + turn) % 10;
  });
}
const tmShift = pos => "translateY(" + (-pos * 100 / 11).toFixed(3) + "%)";
/* say: the year a screen reader hears, when the wheels are drawn where they start and roll on to it (the fix round: the end card said
   1980 over 1983) */
function tmOdo(year, size, say){
  const w = tmWheels(year), strip = "0123456789".split("").concat("0").map(d => '<i>' + d + '</i>').join("");
  return '<span class="tmodo ' + (size || "big") + '" role="img" aria-label="' + Math.round(say == null ? year : say) + '">' + w.map((p, i) => '<span class="tmw' + (i === 3 ? " last" : "") + '"><span class="tms" style="transform:' + tmShift(p) + '">' + strip + '</span></span>').join("") + '</span>';
}
/* the wheels from one year to another; a tick for a year passing, a clunk on landing. Reduced motion and slow phones get the end */
function tmRoll(el, from, to, ms, done, quiet){
  let strips = [];
  try{ strips = [...el.querySelectorAll(".tms")]; }catch(e){}
  const set = v => { const w = tmWheels(v); strips.forEach((s, i) => { s.style.transform = tmShift(w[i]); }); };
  const end = () => { set(to); try{ if(!quiet) popfx(); }catch(e){} if(done) done(); };
  let still = true;
  try{ still = !strips.length || reducedMotion() || lowEnd() || typeof requestAnimationFrame !== "function"; }catch(e){}
  if(still) return end();
  const t0 = performance.now();
  let last = from, heard = 0;
  const step = now => {
    if(!el.isConnected) return;
    const t = Math.min(1, Math.max(0, (now - t0) / ms)), v = from + (to - from) * (1 - Math.pow(1 - t, 3));
    set(v);
    if(!quiet && Math.floor(v) !== Math.floor(last) && now - heard > 70){ heard = now; try{ tick(); }catch(e){} }
    last = v;
    if(t < 1) requestAnimationFrame(step); else end();
  };
  requestAnimationFrame(step);
}

/* ---------- the pieces ---------- */
/* THE LIVES ARE THREE VALVES: glass tubes with a lit filament, the sort that kept a machine running before chips. One blows when you lose a life */
const tmValve = (on, blow, lit) => '<svg class="tmv' + (on ? " on" : "") + (blow ? " blow" : "") + (lit ? " lit" : "") + '" viewBox="0 0 20 34" aria-hidden="true"><path class="g" d="M4 25V11a6 6 0 0 1 12 0v14z"/><path class="f" d="M7.5 24v-7c0-3.2 1.2-5 2.5-5s2.5 1.8 2.5 5v7"/><path class="b" d="M3 25h14v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path class="p" d="M7 30v3M13 30v3"/></svg>';
function tmValves(lives, blow, max, lit){
  return '<span class="tmvs" role="img" aria-label="' + lives + (lives === 1 ? " life" : " lives") + ' left">' + Array.from({ length: max || TM_LIVES }, (_, i) => tmValve(i < lives, blow && i === lives, lit != null && i === lit)).join("") + '</span>';
}
/* THE FUN ROUND (assets/fx through fxk()): a life lost, the valve blows (it jumps and shakes as it flickers out, a small
   burst off it); a decade cleared, a burst off the odometer, and a life given back lights its valve up again. Once each
   (TM.fxBlow, TM.fxRoll), never on a redraw; with no motion, the words and the valves say it as before */
function tmFx(){
  const f = typeof fxk === "function" ? fxk() : null;
  if(!f || !TM) return;
  try{
    if(TM_VIEW === "run" && TM.blow && TM.fxBlow !== TM.s + ":" + TM.i){
      TM.fxBlow = TM.s + ":" + TM.i;
      setTimeout(() => { try{ const p = f.at("#stage .tmv.blow"); if(p) f.burst(p.x, p.y, { size: "s" }); }catch(e){} }, 60);
    }
    if(TM_VIEW === "roll" && TM.s > 0 && TM.fxRoll !== TM.s){
      TM.fxRoll = TM.s;
      setTimeout(() => { try{ const p = f.at("#stage .tmdeck .tmvs .tmv.lit") || f.at("#stage .tmdeck"); if(p) f.burst(p.x, p.y, { size: "s" }); if(TM.back) f.haptic("streak"); }catch(e){} }, 420);
    }
  }catch(e){}
}
/* the decades of a route, as far as you've been: gold behind you, ringed where you are, red where you fell */
function tmPath(R, at, fell){
  return '<span class="tmpath" aria-hidden="true">' + R.stops.map((s, i) => '<i class="' + (fell && i === at ? "fell" : i < at ? "past" : i === at ? "now" : "") + '">' + String(s.from).slice(2, 3) + '0</i>').join("") + '</span>';
}
/* the furthest stop a year reaches on this route */
const tmStopOf = (R, year) => R.stops.reduce((n, s, i) => year >= s.from ? i : n, -1);
const tmGlobe = () => '<svg class="tmglobe" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>';

/* ---------- the route page ---------- */
function tmCard(R, s, level, fav, group){
  const k = tmSlot(R.id, level), far = (s.far || {})[k] | 0, right = (s.best || {})[k] | 0, home = (s.home || {})[k] | 0, busy = TM_BUSY === R.id;
  const first = R.stops[0], at = group ? -1 : home ? R.stops.length : far ? tmStopOf(R, far) : -1;
  const since = "from the " + Math.floor(first.from / 10) * 10 + "s", sub = busy ? "One moment…" : fav ? "Your league · " + since : TM_WORDS[R.stops.length] + ", " + since;
  /* a group trip leaves the bests alone, so its cards don't show them */
  const end = group ? '<b class="n go">›</b>' : home ? '<b class="h">Home</b><small>' + right + ' right</small>' : far ? '<b>' + far + '</b><small>' + right + ' right</small>' : '<b class="n">–</b><small>Best</small>';
  const say = R.name + ", " + TM_WORDS[R.stops.length].toLowerCase() + (group ? ", travel together" : home ? ", made it home" : far ? ", reached " + far : "");
  return '<button class="tmroute' + (R.id === "all" ? " head" : "") + '" onclick="tmStart(\'' + R.id + '\')" aria-label="' + esc(say) + '"' + (TM_BUSY ? " disabled" : "") + '>' +
    '<span class="a">' + (R.league ? (compBadge(R.league, 44) || tmGlobe()) : tmGlobe()) + '</span><span class="m"><b>' + esc(R.name) + '</b><small>' + esc(sub) + '</small>' + tmPath(R, at) + '</span><span class="r">' + end + '</span></button>';
}
/* who's travelling: on your own, or with friends on one phone (the fix round), a choice on the route page itself */
const tmGroupOn = s => (s || tmStore()).mode === "group";
const tmGroupN = s => Math.max(2, Math.min(TM_GROUP_MAX, ((s || tmStore()).gn | 0) || 2));
/* the travellers' names are the party's (Derby Duel's and Season's too); a blank one is its number */
const tmNames = n => Array.from({ length: n }, (_, i) => String((partyRaw().names || [])[i] || "").trim().slice(0, 16) || "Player " + (i + 1));
function tmPickHTML(){
  const s = tmStore(), level = TM_PLAN[s.level] ? s.level : "normal", fav = tmFavRoute(), tried = Object.keys(s.far || {}).length, group = tmGroupOn(s), n = tmGroupN(s), raw = partyRaw().names || [];
  const pill = l => '<button class="' + (l[0] === level ? "on" : "") + '" onclick="tmLevel(\'' + l[0] + '\')" aria-pressed="' + (l[0] === level) + '">' + l[1] + '</button>';
  const mode = '<div class="b6seg b6ans tmmode" role="group" aria-label="Who’s travelling"><button aria-pressed="' + !group + '" onclick="tmMode(\'solo\')">On my own</button>' +
    '<button aria-pressed="' + group + '" onclick="tmMode(\'group\')">With friends</button></div>';
  const crew = !group ? "" : '<div class="b6hdr tmh">How many</div><div class="b6seg b6ans tmcount" role="group" aria-label="How many">' +
      [2, 3, 4].map(k => '<button aria-pressed="' + (k === n) + '" onclick="tmCount(' + k + ')">' + k + '</button>').join("") + '</div>' +
    '<div class="partynames tmnames">' + Array.from({ length: n }, (_, i) => '<input class="partyname" maxlength="16" autocomplete="off" placeholder="Player ' + (i + 1) + '" aria-label="Player ' + (i + 1) +
      '" value="' + esc(String(raw[i] || "")) + '" oninput="tmName(' + i + ',this.value)">').join("") + '</div>' +
    '<p class="tmrule">Each decade you take turns: your own five questions and your own lives, with a cover while the phone goes round. Whoever gets furthest wins; level on that, the most right. The first player is the phone’s owner, and only their answers earn XP.</p>';
  return b4Page({ title: "Time Machine", ctx: group ? "Travel together" : tried ? "Your furthest trips" : "Survive every decade", back: "tmBack()", cls: "tmpage tm-pick" + (group ? " group" : ""), rules: "tm", body:
    mode + (group ? crew : '<p class="tmlead">Five questions a decade. Get through them all and you’re home.</p>') +
    '<div class="tmlevels" role="group" aria-label="Level">' + TM_LEVELS.map(pill).join("") + '</div>' +
    '<p class="tmrule lives">' + tmLifeRule(level) + '. A wrong answer or the clock running out costs one.</p>' +
    (group ? '<div class="b6hdr tmh">Pick a route to set off</div>' : "") +
    tmRoutes().map(R => tmCard(R, s, level, R.id === fav, group)).join("") });
}
function tmLevel(l){
  audio();
  if(!TM_PLAN[l]) return;
  try{ haptic("select"); }catch(e){}
  try{ document.activeElement.blur(); }catch(e){}
  const s = tmStore(); s.level = l; tmSave(s);
  render();
}
function tmMode(m){
  audio();
  try{ haptic("select"); }catch(e){}
  try{ document.activeElement.blur(); }catch(e){}
  const s = tmStore(); s.mode = m === "group" ? "group" : "solo"; tmSave(s);
  render();
}
function tmCount(k){
  audio();
  try{ haptic("select"); }catch(e){}
  try{ document.activeElement.blur(); }catch(e){}
  const s = tmStore(); s.gn = Math.max(2, Math.min(TM_GROUP_MAX, k | 0)); tmSave(s);
  render();
}
/* a name changes nothing else on the page: no redraw, which would throw the tap on a route away */
function tmName(i, v){ setPartyName(i, v); }

/* ---------- between decades ---------- */
const tmStopName = st => st.name.replace(/^The/, "the");
function tmRollHTML(){
  const R = tmRoute(TM.route), st = R.stops[TM.s], n = R.stops.length;
  /* a group's lives, a row a traveller; who is stranded says where */
  const crew = TM.group ? '<div class="tmcrew">' + TM.pl.map(P => '<div class="tmc' + (P.out ? " out" : "") + '"><b>' + esc(P.name) + '</b>' +
      (P.out ? '<small>Stranded in ' + P.year + '</small>' : tmValves(P.lives, false, TM.max)) + '</div>').join("") + '</div>' : tmValves(TM.lives, false, TM.max, TM.back && TM.fxRoll !== TM.s ? TM.lives - 1 : null);
  const back = TM.back ? '<p class="tmback">' + (TM.group ? "One life back each for the new decade." : "One life back for the new decade.") + '</p>' : "";
  return b4Page({ title: "Time Machine", ctx: R.name + " · Stop " + (TM.s + 1) + " of " + n, back: "tmAskLeave()", leave: "tmAskLeave()", cls: "tmpage tm-roll qfit" + (TM.s ? "" : " first") + (TM.group ? " group" : ""), body:
    '<span hidden data-tmk="' + tmViewKey() + '"></span>' +
    '<div class="tmdeck">' + tmOdo(TM.rollFrom, "big", st.from) + tmPath(R, TM.s) + crew + back + '</div>' +
    '<div class="tmline"><b>' + esc(st.name) + '</b><p>' + esc(st.line) + '</p></div>' +
    b4Btn("Into " + esc(tmStopName(st)), "tmGo()", "gold") });
}
function tmGo(){
  if(!TM || TM_VIEW !== "roll" || TM.hold) return;
  audio();
  try{ haptic("select"); }catch(e){}
  TM_VIEW = "run";
  if(TM.group){ TM.p = TM.pl.findIndex(P => !P.out); TM.i = 0; return tmCover(); }
  tmShow();
}

/* ---------- the trip ---------- */
const tmViewKey = () => TM_VIEW === "roll" ? "r" + TM.s : TM.s + "-" + (TM.group ? TM.p + "-" : "") + TM.i + (TM.cover ? "c" : TM.shown ? "s" : "q");
const tmQ = () => TM.group ? TM.deal[TM.s][TM.p][TM.i] : TM.deal[TM.s][TM.i];
const tmClockKey = () => "tm:" + TM.n + ":" + TM.s + ":" + (TM.group ? TM.p + ":" : "") + TM.i;
/* who's on the question: the trip itself on your own, the traveller with the phone in a group */
const tmMe = () => TM.group ? TM.pl[TM.p] : TM;
function tmRunHTML(){
  if(TM.group && TM.cover) return tmCoverHTML();
  const R = tmRoute(TM.route), st = R.stops[TM.s], Q = tmQ(), shown = TM.shown, me = tmMe(), picks = me.picks[TM.s] || [];
  const pip = i => '<i class="' + (i < picks.length ? (picks[i] ? "hit" : "miss") : i === TM.i ? "cur" : "") + '"></i>';
  const opts = Q.o.map((t, i) => '<button class="h2opt' + (shown ? (i === Q.k ? " right" : i === TM.pick ? " wrong" : " dim") : "") + '"' + (shown ? " disabled" : "") + ' onclick="tmAnswer(' + i + ')"><span class="k">' + "ABCD"[i] + '</span><span class="t">' + esc(String(t)) + '</span></button>').join("");
  const clock = shown ? '<div class="clock tmclock stop"><div class="bar"><i style="width:' + Math.round(100 * Math.max(0, TM.left) / TM_SECS) + '%"></i></div><div class="digits">' + Math.max(0, TM.left).toFixed(1) + '</div></div>'
    : '<div class="clock tmclock" id="clock" role="timer"><div class="bar"><i style="width:100%"></i></div><div class="digits">' + TM_SECS + '.0</div></div>';
  const next = shown && !picks[TM.i] ? goOn(b4Btn(tmNextLabel(), "tmNext()", "gold")) : "";
  return b4Page({ title: TM.group ? me.name : st.name, ctx: (TM.group ? st.name : R.name) + " · " + (TM.i + 1) + " of " + TM_PER_STOP, back: "tmAskLeave()", leave: "tmAskLeave()",
    cls: "tmpage tm-run qscreen qfit" + (TM.group ? " group" : "") + (TM.hold ? " held" : ""), body:
    '<span hidden data-tmk="' + tmViewKey() + '"></span>' +
    '<div class="tmdash">' + tmOdo(st.from, "mini") +
      '<span class="tmfive qpips dots" role="img" aria-label="' + picks.filter(Boolean).length + ' right this decade">' + Array.from({ length: TM_PER_STOP }, (_, i) => pip(i)).join("") + '</span>' + tmValves(me.lives, TM.blow, TM.max) + '</div>' +
    clock +
    '<div class="qcard tmq' + (shown ? "" : " qin") + '"><div class="qtext">' + esc(String(Q.q)) + '</div><div class="h2mc tmopts">' + opts + '</div>' +
      '<div class="tmsay" role="status">' + esc(TM.say || "") + '</div></div>' + next });
}
/* the gold button after a wrong answer: what comes next, in words */
function tmNextLabel(){
  const me = tmMe();
  if(me.lives <= 0) return TM.group && tmNextSeat() >= 0 ? "Out of lives · pass to " + esc(TM.pl[tmNextSeat()].name) : "Out of lives";
  if(TM.i < TM_PER_STOP - 1) return "Next question";
  if(!TM.group) return "Next question";
  const q = tmNextSeat();
  return q >= 0 ? "Pass to " + esc(TM.pl[q].name) : "On to the next decade";
}
function tmShow(){
  const Q = tmQ();
  TM.shown = false; TM.pick = null; TM.say = ""; TM.blow = false; TM.left = TM_SECS; TM.cover = false; TM.hold = null;
  const s = tmStore(); tmMark(s, [tmId(Q)]); tmSave(s);
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  startTimer(TM_SECS, tmTimeUp, tmClockKey());
}
function tmAnswer(i){
  if(!TM || TM.shown || TM.cover || TM.hold || TM_VIEW !== "run") return;
  audio();
  TM.left = Math.max(0, (T.deadline - performance.now()) / 1000);
  stopTimer();
  tmReveal(i);
}
function tmTimeUp(){ if(!TM || TM.shown || TM.cover || TM.hold) return; TM.left = 0; stopTimer(); tmReveal(-1); }
function tmReveal(i){
  const Q = tmQ(), ok = i === Q.k, me = tmMe();
  TM.shown = true; TM.pick = i;
  (me.picks[TM.s] = me.picks[TM.s] || []).push(ok);
  if(ok) me.right++;
  else { me.lives--; me.wrong++; TM.blow = true; }
  /* XP: the phone's owner, the first traveller, for their own answers only */
  if(!TM.group || TM.p === 0) try{ playAdd(TM, progAnswer({ ok, tier: Q.tier, topic: topicKey(Q.deck) || "general" })); }catch(e){}
  try{ if(ok) fb.correct(null); else if(i >= 0) fb.wrong(null); else fb.run = 0; }catch(e){}
  TM.say = ok ? "Right." : (i < 0 ? "Out of time. " : "") + tmLivesLeft(me.lives);   // the green option is the answer: an answer can be a whole sentence
  try{ a11ySay(ok ? TM.say : "It was " + Q.o[Q.k] + ". " + TM.say); }catch(e){}
  render();
  tmFx();
  if(ok){ clearTimeout(TM_TIMER); const run = TM; TM_TIMER = setTimeout(() => { if(TM === run) tmNext(); }, TM.group ? TM_PASS_MS : TM_RIGHT_MS); }
}
/* the next question, the next decade, stranded, or home */
function tmNext(){
  if(!TM || !TM.shown || TM.hold) return;
  audio();
  clearTimeout(TM_TIMER); TM_TIMER = null;
  if(TM.group) return tmGroupNext();
  if(TM.lives <= 0) return tmFinish("stranded");
  TM.i++;
  if(TM.i < TM_PER_STOP) return tmShow();
  const R = tmRoute(TM.route);
  if(TM.s + 1 >= R.stops.length) return tmFinish("home");
  tmRollOn(R);
}
/* on to the next decade: the wheels roll from the last, and a level that gives a life back gives it now, up to the start */
function tmRollOn(R){
  TM.rollFrom = R.stops[TM.s].from;
  TM.s++; TM.i = 0; TM.shown = false; TM.blow = false; TM.cover = false;
  const up = P => { const was = P.lives; P.lives = Math.min(TM.max, P.lives + tmRefill(TM.level)); return P.lives - was; };
  TM.back = TM.group ? TM.pl.filter(P => !P.out).map(up).some(Boolean) : up(TM) > 0;
  TM_VIEW = "roll"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
  tmFx();
}
/* a route picked: its decks first, then the trip, starting with the fall back through the years */
function tmStart(id){
  audio();
  const R = tmRoute(id);
  if(!R || TM_BUSY) return;
  if(R.stops.some(st => st.decks.some(d => !TM_DECKS[d]))){
    TM_BUSY = id; render();
    return tmLoad(R).then(() => { TM_BUSY = null; if(TM_VIEW === "pick" || TM_VIEW === "done") tmStart(id); },
      () => { TM_BUSY = null; render(); toast("That didn’t load. Try again in a moment.", true); });
  }
  const s = tmStore(), level = TM_PLAN[s.level] ? s.level : "normal";
  if(tmGroupOn(s)) return tmGroupStart(R, s, level);
  const deal = tmDeal(R, TM_DECKS, level, s.seen || []);
  if(!deal || deal.some(x => !x)) return toast("We’re short of questions for this route. Try another one.", true);
  try{ wakeLock(); }catch(e){}
  try{ fb.run = 0; }catch(e){}
  try{ document.activeElement.blur(); }catch(e){}
  const max = tmLives(level);
  TM = { route: id, level, deal, n: Date.now(), s: 0, i: 0, lives: max, max, right: 0, wrong: 0, picks: [], shown: false, pick: null, say: "", blow: false, left: TM_SECS, rollFrom: tmNow(), back: false, hold: null };
  TMD = null;
  TM_VIEW = "roll"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function tmFinish(how){
  if(!TM) return;
  clearTimeout(TM_TIMER); TM_TIMER = null; stopTimer(); clearInterval(TM_WATCH); TM_WATCH = null;
  if(TM.group) return tmGroupFinish(how);
  try{ progSave(progLoad()); }catch(e){}
  const R = tmRoute(TM.route), home = how === "home", answered = TM.right + TM.wrong;
  if(how === "left" && !answered){ TM = null; TM_VIEW = "pick"; render(); return; }
  const stop = R.stops[TM.s], year = home ? tmNow() : tmYear(stop, Math.min(TM.i, TM_PER_STOP - 1));
  const s = tmStore(), rec = tmRecord(s, TM.route, TM.level, TM.right, year, home);
  tmSave(s);
  try{ tlmEvent("tm_done", { route: TM.route, level: TM.level, right: TM.right, year, home: home ? 1 : 0 }); }catch(e){}
  const cleared = home ? R.stops.length : TM.s;
  /* Your games (index.html, playLog): the trip, with the XP its answers gave */
  try{ playLog({ game: "tm", xp: TM.xp, score: TM.right, label: (home ? "Made it home" : how === "left" ? "Stepped out in " + year : "Stranded in " + year) + " · " + TM.right + " right" }); }catch(e){}
  TMD = { route: TM.route, level: TM.level, how, home, year, right: TM.right, wrong: TM.wrong, lives: TM.lives, max: TM.max, at: TM.s, cleared, best: rec.best, before: rec.before, firstHome: rec.firstHome, rolled: false, xp: TM.xp | 0 };
  TM = null; TM_VIEW = "done";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}

/* ---------- the Leave sheet: the clock holds (the fix round) ----------
   The shared sheet: Keep going in gold, Leave under it. While it's up the clock stops and the question hides, and a right answer that
   was about to move on waits too. However the sheet goes (Keep going, a tap beside it, Escape, a pull down) the clock comes back with
   what it had left, on the same question */
function tmHold(){
  if(!TM || TM.hold) return;
  const live = TM_VIEW === "run" && !TM.shown && !TM.cover;
  TM.hold = { left: live ? Math.max(0, (T.deadline - performance.now()) / 1000) : null, adv: !!TM_TIMER };
  if(TM.hold.left != null) stopTimer();
  clearTimeout(TM_TIMER); TM_TIMER = null;
  tmHeld(true);
  clearInterval(TM_WATCH); TM_WATCH = setInterval(() => { try{ if(!$("#overlay").classList.contains("show")) tmResume(); }catch(e){ tmResume(); } }, 150);
}
const tmHeld = on => { try{ const el = document.querySelector("#stage .tm-run"); if(el) el.classList.toggle("held", on); }catch(e){} };
function tmResume(){
  clearInterval(TM_WATCH); TM_WATCH = null;
  const H = TM && TM.hold;
  if(!H) return;
  TM.hold = null; tmHeld(false);
  if(TM_VIEW !== "run") return;
  if(H.left != null && !TM.shown){ startTimer(H.left, tmTimeUp, tmClockKey()); T.total = TM_SECS * 1000; }
  if(H.adv){ const run = TM; TM_TIMER = setTimeout(() => { if(TM === run) tmNext(); }, TM_RIGHT_MS / 2); }
}
function tmAskLeave(){
  audio();
  if(!TM) return tmClose();
  const st = tmRoute(TM.route).stops[TM.s], live = TM_VIEW === "run" && !TM.shown && !TM.cover;
  const answered = TM.group ? TM.pl.some(P => P.right + P.wrong) : TM.right + TM.wrong;
  tmHold();
  const stop = live ? "The clock has stopped. " : "";
  const say = !answered ? stop + "You’re only just setting off."
    : TM.group ? stop + "If you leave, the trip ends here: everyone stays where they’ve got to, and whoever is furthest wins."
    : stop + "If you leave, you stay in " + tmYear(st, Math.min(TM.i, TM_PER_STOP - 1)) + ", with " + TM.right + " right.";
  sheet('<h2>End the trip?</h2><p>' + say + '</p>' +
    '<button class="b4btn gold" onclick="closeSheet();tmResume()">Keep going</button><button class="b4btn quiet" onclick="tmLeave()">Leave</button>');
}
function tmLeave(){ audio(); clearInterval(TM_WATCH); TM_WATCH = null; closeSheet(); if(TM) tmFinish("left"); }
/* the line under a revealed question reports this question */
function tmQrep(){
  if(!TM || !TM.shown || TM.cover) return null;
  const Q = tmQ(), anchor = document.querySelector("#stage .tmq");
  return Q && anchor ? { q: Q.q, a: Q.o[Q.k], deck: Q.deck, tier: Q.tier, anchor } : null;
}

/* ---------- the end card ---------- */
function tmHeadline(D){ return D.home ? "Made it home" : D.how === "left" ? "Stepped out in " + D.year : "Stranded in " + D.year; }
/* "+N XP" for the trip's answers, the app's one line (index.html, xpLineHTML; the fix round's sweep): as a group, only the
   first traveller's, the phone's owner */
const tmXpLine = (xp, who) => typeof xpLineHTML === "function" ? xpLineHTML(xp, who) : "";
function tmDoneHTML(){
  if(TMD.group) return tmGroupDoneHTML();
  const D = TMD, R = tmRoute(D.route), s = tmStore(), k = tmSlot(D.route, D.level), best = (s.best || {})[k] | 0, st = R.stops[D.at], n = R.stops.length;
  const spare = D.lives === 1 ? "one life" : TM_NUM[D.lives] + " lives";
  const sub = D.home ? (!D.wrong ? "Every decade, and not a life lost." : "Every decade, with " + spare + " to spare.")
    : D.cleared ? "You got through " + D.cleared + " of " + n + " decades." : "You never got out of " + tmStopName(st) + ".";
  return b4Page({ title: "Time Machine", ctx: R.name + (D.level === "normal" ? "" : " · " + tmLevelName(D.level)), back: "tmBack()", cls: "tmpage tm-done", body:
    '<div class="tmdeck' + (D.home ? " home" : " out") + (D.rolled ? " rested" : "") + '">' + tmOdo(D.rolled ? D.year : st.from, "big", D.year) + tmPath(R, D.home ? n : D.at, !D.home) + tmValves(D.lives, false, D.max) + '</div>' +
    b4Q(esc(tmHeadline(D)), esc(sub)) + tmXpLine(D.xp) +
    '<div class="tmscore"><span><b>' + D.right + '</b>right</span><span><b>' + D.cleared + '</b>' + (D.cleared === 1 ? "decade" : "decades") + '</span>' + (D.best ? '<span class="g nb"><b>New</b>best</span>' : '<span class="g"><b>' + best + '</b>best</span>') + '</div>' +
    b4Btn("Go again", "tmStart('" + D.route + "')", "gold") + b4Btn("Share", "tmShare()", "dark") + b4Btn("Change route", "tmBack()", "quiet") + b4Btn("Home", "tmHome()", "quiet") });
}
const tmLifeShort = level => level === "easy" ? "five lives and one back each decade" : level === "hard" ? "three lives for the whole trip" : "three lives and one back each decade";
function tmShareText(D){
  const R = tmRoute(D.route), lvl = D.level === "normal" ? "" : " (" + tmLevelName(D.level) + ")", did = D.home ? "made it home" : D.how === "left" ? "stepped out in " + D.year : "stranded in " + D.year;
  return "BALL · Time Machine: " + did + " with " + R.share + ", " + D.right + " right" + lvl + "\nFive questions a decade, " + tmLifeShort(D.level) + ". Can you get home?\nballquiz.app";
}
function tmShare(){
  audio();
  if(!TMD) return;
  try{ tlmEvent("share", { what: "tm" }); }catch(e){}
  const text = TMD.group ? tmGroupShareText(TMD) : tmShareText(TMD);
  try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
  try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}

/* ---------- two travellers (the fix round) ----------
   TM.group: { names, pl: [{name, lives, right, wrong, picks: [[bool…] a stop], out, year, stop}], p: the traveller with the phone,
   deal[stop][traveller], tg (Together), xp (the owner's) } next to the solo trip's s, i, max, shown, cover, hold. A decade goes round
   the travellers who still have a life, each their own five behind a cover; the wheels roll on when everyone has had theirs. Nothing of
   it is saved, as a solo trip isn't, and it leaves the bests alone: they're one traveller's */
function tmGroupStart(R, s, level){
  const n = tmGroupN(s), names = tmNames(n);
  if(new Set(names.map(x => x.trim().toLowerCase())).size < n) return toast("Everyone needs their own name, or nobody will know who won", true);
  const deal = tmDealGroup(R, TM_DECKS, level, s.seen || [], n);
  if(!deal || deal.some(x => !x)) return toast("We’re short of questions for this route. Try another one.", true);
  try{ wakeLock(); }catch(e){}
  try{ fb.run = 0; }catch(e){}
  try{ document.activeElement.blur(); }catch(e){}
  const max = tmLives(level);
  TM = { group: true, route: R.id, level, deal, n: Date.now(), s: 0, p: 0, i: 0, max, names, tg: null, xp: 0,
    pl: names.map(name => ({ name, lives: max, right: 0, wrong: 0, picks: [], out: false, year: null, stop: null })),
    shown: false, cover: false, pick: null, say: "", blow: false, left: TM_SECS, rollFrom: tmNow(), back: false, hold: null };
  try{ if(typeof tgTake === "function") TM.tg = tgTake("tm", names); }catch(e){}
  TMD = null;
  TM_VIEW = "roll"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
/* the phone goes across: nothing of the next question shows, and no clock runs, until its traveller taps */
function tmCover(){
  stopTimer();
  Object.assign(TM, { cover: true, shown: false, pick: null, say: "", blow: false, left: TM_SECS });
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function tmUncover(){
  if(!TM || !TM.group || !TM.cover || TM.hold || TM_VIEW !== "run") return;
  audio();
  tmShow();
}
function tmCoverHTML(){
  const R = tmRoute(TM.route), st = R.stops[TM.s], P = TM.pl[TM.p], first = TM.s === 0 && TM.p === TM.pl.findIndex(x => !x.out);
  const line = (first ? "First to travel. " : "") + "Your five in " + tmStopName(st) + ", " + (P.lives === 1 ? "one life" : TM_NUM[P.lives] + " lives") + " left. Tap when you’re ready.";
  return b4Page({ title: "Time Machine", ctx: R.name, back: "tmAskLeave()", leave: "tmAskLeave()", cls: "tmpage tm-cover qfit", body:
    '<span hidden data-tmk="' + tmViewKey() + '"></span>' +
    '<div class="tmcover">' + b4Q("Give the phone to " + esc(P.name), esc(line)) +
    '<div class="tmdeck">' + tmOdo(st.from, "big") + tmPath(R, TM.s) + tmValves(P.lives, false, TM.max) + '</div>' +
    b4Btn("I’m " + esc(P.name) + " · show my question", "tmUncover()", "gold") + '</div>' });
}
/* the next traveller this decade who still has a life; -1 when everyone has had their five */
const tmNextSeat = () => { for(let q = TM.p + 1; q < TM.pl.length; q++) if(!TM.pl[q].out) return q; return -1; };
function tmGroupNext(){
  const P = TM.pl[TM.p], R = tmRoute(TM.route), st = R.stops[TM.s];
  if(P.lives <= 0){ P.out = true; P.year = tmYear(st, TM.i); P.stop = TM.s; }
  else if(TM.i + 1 < TM_PER_STOP){ TM.i++; return tmShow(); }
  const q = tmNextSeat();
  if(q >= 0){ TM.p = q; TM.i = 0; return tmCover(); }
  if(TM.pl.every(x => x.out)) return tmFinish("stranded");
  if(TM.s + 1 >= R.stops.length) return tmFinish("home");
  tmRollOn(R);
}
/* THE SHARED FULL TIME: the furthest first, home beating any year, then the most right; level on both is a shared place */
const tmKey = r => (r.home ? 99999 : r.year) * 1000 + r.right;
function tmGroupRows(how){
  const R = tmRoute(TM.route), st = R.stops[TM.s];
  const rows = TM.pl.map((P, k) => {
    const home = !P.out && how === "home", inStop = (P.picks[TM.s] || []).length;
    const year = P.out ? P.year : home ? tmNow() : tmYear(st, Math.min(inStop, TM_PER_STOP - 1));
    return { k, name: P.name, right: P.right, wrong: P.wrong, lives: P.lives, home, out: P.out, year, cleared: home ? R.stops.length : P.out ? P.stop : TM.s + (inStop >= TM_PER_STOP ? 1 : 0) };
  });
  rows.forEach(r => { r.pos = 1 + rows.filter(x => tmKey(x) > tmKey(r)).length; r.tie = rows.filter(x => tmKey(x) === tmKey(r)).length > 1; });
  return rows;
}
function tmGroupWords(rows, how){
  const order = rows.slice().sort((a, b) => tmKey(b) - tmKey(a) || a.k - b.k), top = order[0], two = order[1], wins = order.filter(r => tmKey(r) === tmKey(top));
  const where = r => r.home ? "home" : String(r.year);
  if(wins.length === rows.length) return ["All square", rows.length === 2 ? "You both reached " + where(top) + ", with " + top.right + " right each." : "Everyone reached " + where(top) + ", with " + top.right + " right each."];
  if(wins.length > 1) return [wins.map(r => r.name).join(" and ").replace(/ and (?=[^]* and )/g, ", ") + " share first", "Level on " + where(top) + " and " + top.right + " right."];
  if(two.home === top.home && two.year === top.year) return [top.name + " wins", "Level on " + where(top) + ": " + top.name + " had more right, " + top.right + " to " + two.right + "."];
  return [top.name + " wins", top.home ? top.name + " made it home, with " + top.right + " right." : top.name + (how === "left" ? " was furthest on, in " : " got furthest, stranded in ") + top.year + "."];
}
function tmGroupFinish(how){
  try{ progSave(progLoad()); }catch(e){}
  if(how === "left" && !TM.pl.some(P => P.right + P.wrong)){ TM = null; TM_VIEW = "pick"; render(); return; }
  const rows = tmGroupRows(how), words = tmGroupWords(rows, how);
  TMD = { group: true, route: TM.route, level: TM.level, how, rows, head: words[0], sub: words[1], names: TM.names.slice(), max: TM.max, tg: TM.tg, rolled: true, xp: TM.xp | 0 };
  /* Together: the places for a league, the furthest first */
  try{ if(typeof tgSend === "function") tgSend(TMD, "tm", rows.map(r => r.right), rows.map(tmKey)); }catch(e){}
  /* Your games: one line, with what the phone's owner earned */
  try{ playLog({ game: "tm", xp: TM.xp, score: rows[0].right, label: "With " + TM.names.slice(1).join(", ") + " · " + words[0] }); }catch(e){}
  TM = null; TM_VIEW = "done";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  try{ celebrate(2, { type: "tmHome", n: 60 }); }catch(e){}
}
function tmGroupDoneHTML(){
  const D = TMD, R = tmRoute(D.route);
  const rows = D.rows.slice().sort((a, b) => a.pos - b.pos || a.k - b.k).map(r => ({ pos: r.pos, tie: r.tie, name: esc(r.name), me: r.k === 0,
    sub: esc(r.home ? "Made it home" : r.out ? "Stranded in " + r.year : "Stepped out in " + r.year), vals: { far: r.home ? "Home" : String(r.year), right: r.right } }));
  const tbl = stdHTML({ label: "Who got furthest", key: "tm:group", cls: "tmtable", head: "Traveller", fit: true, crest: false, rows,
    cols: [{ k: "far", h: "Reached", w: 92, a: "reached" }, { k: "right", h: "Right", b: true, w: 52, a: "right" }] });
  return b4Page({ title: "Time Machine", ctx: R.name + " · " + tmLevelName(D.level), back: "tmBack()", cls: "tmpage tm-done group", body:
    b4Q(esc(D.head), esc(D.sub)) + tmXpLine(D.xp, D.names[0]) + tbl +
    b4Btn("Play again", "tmAgain()", "gold") + b4Btn("Share", "tmShare()", "dark") + b4Btn("Home", "tmHome()", "quiet") + b4Btn("Change route", "tmBack()", "quiet") });
}
function tmGroupShareText(D){
  const R = tmRoute(D.route), order = D.rows.slice().sort((a, b) => a.pos - b.pos || a.k - b.k);
  return "BALL · Time Machine together, " + R.share + ": " + order.map(r => r.name + " " + (r.home ? "home" : r.year)).join(", ") + "\nballquiz.app";
}
/* the same travellers, the same route and level, a new deal */
function tmAgain(){
  if(!TMD || !TMD.group) return;
  const s = tmStore(); s.mode = "group"; s.gn = TMD.names.length; tmSave(s);
  TMD.names.forEach((v, i) => { if(!/^Player \d+$/.test(v)) setPartyName(i, v); });
  tmStart(TMD.route);
}
/* Together: the travellers' places for a league, as Letter Box's (the party's names, two to four) */
try{ if(typeof TG_SEATS === "object" && TG_SEATS && !TG_SEATS.tm) TG_SEATS.tm = { len: 16, max: () => TM_GROUP_MAX,
  get: () => { const n = tmGroupN(); return { n, names: tgPad(partyRaw().names, n) }; },
  put: (n, names) => { const s = tmStore(); s.gn = Math.max(2, Math.min(TM_GROUP_MAX, n)); tmSave(s); tgPad(names, s.gn).forEach((v, i) => setPartyName(i, v)); },
  draw: () => render() }; }catch(e){}

/* ---------- getting about ---------- */
function tmHome(){ audio(); tmClose(); }
function tmClose(){
  clearTimeout(TM_TIMER); TM_TIMER = null; clearInterval(TM_WATCH); TM_WATCH = null;
  stopTimer();
  TM_VIEW = null; TM = null; TMD = null;
  render();
  try{ feelScrollBack("home"); }catch(e){}
}
function tmBack(){
  audio();
  if(TM_VIEW === "done"){ TMD = null; TM_VIEW = "pick"; render(); try{ window.scrollTo(0, 0); }catch(e){} return; }
  tmClose();
}

/* ---------- the screen ---------- */
/* what moves once a screen is up: the year on to the next decade, and at the end on from the decade you were in, to this year or to
   wherever the machine gave out. The dash holds the decade while you play, since a year that ticked on would say 1957 over a question
   about 1967-68. */
function tmAfter(st){
  if(TM_VIEW === "roll"){
    const R = tmRoute(TM.route), to = R.stops[TM.s].from;
    tmRoll(st.querySelector(".tmodo"), TM.rollFrom, to, TM.s ? TM_ROLL_MS : TM_BACK_MS);
  }else if(TM_VIEW === "done" && !TMD.rolled && !TMD.group){
    TMD.rolled = true;
    const D = TMD, from = tmRoute(D.route).stops[D.at].from, el = st.querySelector(".tmodo");
    if(!D.home) return tmRoll(el, from, D.year, TM_STRAND_MS, () => { try{ el.classList.add("gave"); }catch(e){} }, true);
    tmRoll(el, from, D.year, TM_ROLL_MS, () => { try{ if(TMD === D) celebrate(D.firstHome ? 4 : 3, { type: "tmHome", n: D.firstHome ? 150 : 80 }); slamfx(); haptic("goal"); }catch(e){} });
  }
}
function tmRender(st){
  /* something landing while a screen is up calls render(): the question, its clock and the rolling wheels stay where they are */
  if(TM && (TM_VIEW === "run" || TM_VIEW === "roll")){ try{ if(st.querySelector("[data-tmk='" + tmViewKey() + "']")){ b6Paper(true); return; } }catch(e){} }
  /* a name being typed on the route page holds the redraw back, as Derby Duel's */
  if(TM_VIEW === "pick"){ try{ const a = document.activeElement; if(a && a.classList && a.classList.contains("partyname") && st.querySelector(".tm-pick .tmnames")){ b6Paper(true); return; } }catch(e){} }
  if((TM_VIEW === "run" || TM_VIEW === "roll") && !TM) TM_VIEW = "pick";
  if(TM_VIEW === "done" && !TMD) TM_VIEW = "pick";
  st.innerHTML = TM_VIEW === "run" ? tmRunHTML() : TM_VIEW === "roll" ? tmRollHTML() : TM_VIEW === "done" ? tmDoneHTML() : tmPickHTML();
  if(TM_VIEW !== "run" && TM_VIEW !== "roll" && TM_VIEW !== "done" && tmGroupOn() && typeof tgPlace === "function") tgPlace(st, ".tmnames", "tm");   // Together: right above the travellers (index.html)
  try{ tmAfter(st); }catch(e){}
}
