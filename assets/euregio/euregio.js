/* BALL 4 · EUREGIO ZONE: the region's home (Martijn, 6 Nov 2026). "BALL starts in the Euregio."

   It opens on the Euregio League: a map of the region on grass, a road of twelve away days out of your own town and a final at the Three-Country Point. Behind
   it, on the second tab, the Euregio Quiz, the region's clubs and how far you are with each, the Limburg League ready to start, and the region's next European
   night. Loaded by index.html (ezNeed) on the first open with geo.js, the borders and the Maas; the door, the store's load and save and the shelf's line are
   there, next to World Tour's. A plain script with plain globals, like tour.js.

   THE ROAD
     - You pick who you take on the road: any club on the map, or your own founded club. A real club is its real squad, name and kit (its eleven comes from the pool, so
       Roda JC and Aachen can be played here though CLUB_NO_SIDE keeps them out of Matchday) and its town is home, its stop gone. A founded club plays from Maastricht with
       MVV's men, or your favourite's if that's one of the region's. Each club keeps its own road, so changing club wipes nothing.
     - The roads run both ways (EZ_ROADS), so any town can be home: a ground is open next to home or next to one you've won. The final, at the Three-Country Point, opens
       when every other ground is won. ezStates reads that from one club's wins and nothing else. The coordinates are the grounds', so the kilometres are worked out.
     - TWO GAMES A DAY, in all, on any open grounds and as any club (dayKey's day). A win and a loss each use one; leaving uses nothing. A won ground can't be played again
       while there's more to win; once the whole road and the final are won, all of them can.
     - An away day is a real Matchday: you against them, every question from their deck (S.qdeck), first to three or ninety minutes then penalties, all Matchday's own. The
       sides are one small pool, assets/euregio/clubs.json (_tools/build-euregio-clubs.js says where each came from, and which nationalities were filled in).
     - S.ez marks the match, and Matchday's code knows it in a handful of guarded places, each one line, so nothing changes for any other match: save (never
       parked), toMenu and askEnd (leaving counts as nothing), endGame (full time is ezFullTime), h2PoolOk (the pool), h2Draw (a thin tier goes to the next tier of the same club,
       never to the whole of football), progMatchEnd and progQueueMatch (the scarf is theirs, here and on the server).
     - The opposition's level is a decision, not a law: Easy next door, Medium along the road, Hard far away and in the final (ezLevelOf).
     - THE FRIENDS' TABLE is a Call It league: supabase/migrations/021_euregio.sql. ezReport puts each finished game on a small queue on this phone and sends it from there;
       its id is a uuid made on the phone, so a retry counts once. The app works in full without 021: a missing function just keeps the game for later, and the table says Coming
       soon. The phone's own games are the player's two a day, whatever the server says: a game it refuses goes off the queue and stays in s.games.
     - The Euregio XI are built at the kick off: a 4-3-3 of the other clubs' first-choice men, shared out evenly, against every deck on the road.
     - The map is the design's scale and pans sideways (EZ_LONS), opening on home, with the dock staying put: shrinking it to fit Leverkusen would collide Sittard, Kerkrade
       and Aachen. geo.js is cut from Natural Earth by _tools/build-euregio-geo.js. The grey dots (EZ_SOON) are the closest clubs of all, with no questions or squads yet.
       grass.jpg is its own: the app's grass has a pitch's white lines in it, and on a map those read as roads.

   THE CLUBS
     - EZ_CLUBS is the region, by the bank's slug. A club is on the Zone while clubExpertReady says so, so Lommel, which sits right on the bar, comes and goes with
       the bank and needs no code. key is the fixture feed's: only the clubs with one are in the Limburg League or on a European night. The three far Bundesliga clubs are
       on the road and in the tiles, and stay out of the quiz, which is the region's own.
     - A club's look is generated (clubOf, through crestURL): never a real crest. The bank spells Roda JC differently from clubs-identity.json,
       and BANK_SPELT is read backwards to find it. Before CLUBID lands a club is the house's green and cream, for the moment that takes.
     - Your favourite goes first if it's one of them, then the Dutch, the Belgians and the Germans.

   THE QUIZ
     - Ten multiple choice, twenty seconds each, EZ_PLAN's climb, at most two from one club, never an answer twice. The questions come straight
       from assets/q/club-<slug>.json (bankDecks, then qrRetier), all of them at the tap, like World Tour's. The decks share questions (a
       transfer from Fortuna to MVV is in both), so ezPool takes each one once.
     - A question names its club, so it reads fine out of its own deck. The club's patch shows only once it's answered: "Which Belgian club..."
       with Lommel's patch beside it would be a gift.
     - XP on every question, the app's clock, a right answer moves on by itself and a wrong one waits for a tap, because that's when the bank's
       fact is worth reading. All World Tour's.
     - topicKey reads a club's league from QUIZZES, and CLUB_NO_SIDE's five have no view there, so MVV, Roda JC, VVV, Aachen and Düsseldorf
       count as "general" and the other five as their league.

   THE SHAPE
     - ball4-euregio (ezStore, always read fresh): {v, best, runs, seen: [ids], as, roads: {as: {stop: {m, o, p, t}}}, games: [{day, stop, club, gf, ga, win, id}], out: [games not reported yet]}. best is out of ten; as is who you
       play as; m and o the goals, p the shootout or null, t when. games is every finished game, the friends' table's raw material: ezReport is the one place it leaves the
       phone. seen and out stay on the phone (assets/sync/sync.js), the rest follows the account: best can only rise, a won ground is never lost and a game is kept by its id.
     - The rules are plain functions of the store and the decks (ezStates, ezPlayable, ezLeft, ezResult, ezEleven, ezPool, ezDeal, ezRecord, ezNightOf...), so _tests/euregio-test.js can run them.
     - EZ is the quiz under way and EZD its result, EZW the win on screen; none of them is saved. A reload is a quiz abandoned: its questions went on seen as they came up.
     - EZ_NIGHT is memory only and the page never waits for it: it draws without the card, and the slot fills if the answer comes.

   THE FIX ROUND (4 Dec 2026, from the games audit)
     - Walking off after half time is a defeat, the way football awards one: 0-3, or the score on the pitch if that was worse, and it's one of the day's two games
       (ezWalkOff). Before half time leaving still counts for nothing. The clock holds while the Leave sheet is open (ezClockHold).
     - One code a club, on the cards and in the match (EZ_CODE, ezCodes): the identity file has JGK for Genk and FOR for Düsseldorf, the pool GLA for Gladbach.
     - A loss gets its own page with the grounds still open (ezLostHTML); the final gets a real one, the trophy and the whole road (ezChampHTML).
     - An away day asks about the host club only: a club's deck keeps the questions that name the club, its town or its ground (ezOnClub). The MVV deck had
       the 1978 World Cup final in it. A tier that would be left with fewer than four keeps the lot.
     - THE LOCAL DERBY: two of you on one phone pick two clubs off the map and play one Matchday against each other on both clubs' questions (ezDerby*). It's
       Matchday's friend mode, the phone going across after every attack. Nothing on the road moves and it uses none of the day's games; the result goes on a
       record between the two names (s.derby) and, with Together's control, on a league's table as any Matchday against a friend does.

   GETTING ABOUT
     - A club's tile goes to its Club Expert page and back here: EZ_VIEW goes to null on the way out, as Fanbase Battle's does, so nothing else
       on the phone can land on a stale Zone, and expClose brings it back (ezReturn).
     - The Limburg League is Call It's own new-league page with the name and the clubs filled in (clNewFilled in pl.js), so a guest, a player
       with no username and an under-16 meet exactly what New league does to them. */

const EZ_N = 10, EZ_SECS = 20, EZ_MAX_CLUB = 2, EZ_SEEN_MAX = 1000, EZ_RIGHT_MS = 720, EZ_NIGHT_MS = 10 * 60e3;
const EZ_TIERS = ["easy", "normal", "hard", "extreme", "ball"];
const EZ_LETTER = { e: "easy", n: "normal", h: "hard", x: "extreme", b: "ball" };
const EZ_WORD = { easy: "Easy", normal: "Normal", hard: "Hard", extreme: "Extreme", ball: "Ball" };
/* World Tour's climb: three Easy, three Normal, three Hard and one Extreme to finish */
const EZ_PLAN = "eeennnhhhx";
/* the region. team is the side in the pool; far is on the road and in the tiles but not in the quiz */
const EZ_CLUBS = [
  { slug: "mvv-maastricht", key: "af:412", team: "MVV Maastricht" }, { slug: "roda-jc", key: "af:414", team: "Roda JC Kerkrade" }, { slug: "fortuna-sittard", key: "af:205", team: "Fortuna Sittard" },
  { slug: "vvv-venlo", key: "af:204", team: "VVV-Venlo" }, { slug: "genk", key: "af:742", team: "Genk" }, { slug: "sint-truidense", key: "af:735", team: "Sint-Truiden" },
  { slug: "standard-liege", key: "af:733", team: "Standard Liège" }, { slug: "lommel", key: "af:259", team: "Lommel" },
  { slug: "alemannia-aachen", key: null, team: "Alemannia Aachen" }, { slug: "fortuna-dusseldorf", key: null, team: "Fortuna Düsseldorf" },
  { slug: "borussia-monchengladbach", key: null, team: "Gladbach", far: true }, { slug: "koln", key: null, team: "Köln", far: true }, { slug: "bayer-leverkusen", key: null, team: "Bayer Leverkusen", far: true }];
/* the thirteen grounds, where they really are. dx and dy keep the three in the east apart; lab t puts a name above its shield */
const EZ_STOPS = [
  { id: "mvv", slug: "mvv-maastricht", city: "Maastricht", ground: "De Geusselt", lat: 50.8574, lon: 5.7136 },
  { id: "for", slug: "fortuna-sittard", city: "Sittard", ground: "Fortuna Sittard Stadion", lat: 50.9975, lon: 5.8553 },
  { id: "gnk", slug: "genk", city: "Genk", ground: "Cegeka Arena", lat: 51.0047, lon: 5.5333 },
  { id: "stv", slug: "sint-truidense", city: "Sint-Truiden", ground: "Stayen", lat: 50.8136, lon: 5.1650 },
  { id: "rod", slug: "roda-jc", city: "Kerkrade", ground: "Parkstad Limburg Stadion", lat: 50.8561, lon: 6.0069, lab: "t", dx: -9, dy: -9 },
  { id: "sta", slug: "standard-liege", city: "Liège", ground: "Sclessin", lat: 50.6100, lon: 5.5436 },
  { id: "lom", slug: "lommel", city: "Lommel", ground: "Soevereinstadion", lat: 51.2067, lon: 5.3100 },
  { id: "ale", slug: "alemannia-aachen", city: "Aachen", ground: "Tivoli", lat: 50.7936, lon: 6.0969, dx: 16, dy: 14 },
  { id: "vvv", slug: "vvv-venlo", city: "Venlo", ground: "Covebo Stadion De Koel", lat: 51.3644, lon: 6.1683 },
  { id: "bmg", slug: "borussia-monchengladbach", city: "Mönchengladbach", short: "Gladbach", ground: "Borussia-Park", lat: 51.1746, lon: 6.3855 },
  { id: "f95", slug: "fortuna-dusseldorf", city: "Düsseldorf", ground: "Merkur Spiel-Arena", lat: 51.2616, lon: 6.7331 },
  { id: "koe", slug: "koln", city: "Cologne", ground: "RheinEnergieStadion", lat: 50.9335, lon: 6.8750 },
  { id: "b04", slug: "bayer-leverkusen", city: "Leverkusen", ground: "BayArena", lat: 51.0383, lon: 7.0023, lab: "t", dx: 6, dy: -4 }];
const EZ_FINAL = { id: "final", city: "Three-Country Point", ground: "Three-Country Point", lat: 50.7548, lon: 6.0208, dx: -14, dy: 22 };
/* THE ROADS RUN BOTH WAYS. A third entry bends a road the other way, so it doesn't lie across a label. EZ_LAST is the walk to the final, drawn but opened by ezStates */
const EZ_ROADS = [["mvv", "for"], ["mvv", "gnk"], ["mvv", "stv", 1], ["mvv", "sta"], ["for", "rod"], ["gnk", "lom"], ["rod", "ale"], ["for", "vvv"], ["vvv", "bmg"], ["ale", "bmg"],
  ["bmg", "f95"], ["ale", "koe"], ["f95", "koe"], ["koe", "b04"]];
const EZ_LAST = ["ale", "final"];
const EZ_GAMES = 2, EZ_GAMES_MAX = 400, EZ_SCARF_CROP = 9;
const EZ_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/* the report queue: the most it holds, how long it waits after a bad moment, and how long after slow_down or a server without 021. Only these two codes are worth asking again */
const EZ_OUT_MAX = 20, EZ_HOLD_MS = 120000, EZ_SLOW_MS = 600000, EZ_RETRY = ["slow_down", "not_signed_in"];
const EZ_POOL = "euregio-clubs", EZ_XI = "Euregio XI", EZ_ALL = "euregio-all";
const EZ_SHAPE = [["GK", 1], ["DF", 4], ["MF", 3], ["FW", 3]];
/* how far the map runs, west to east, and north to south for the fit */
const EZ_LONS = [4.98, 7.26], EZ_LATS = [51.3644, 50.61], EZ_OPEN_AT = .57;
/* the closest clubs of all, with no questions or squads yet */
const EZ_SOON = [["Patro Eisden", 50.98, 5.70], ["RFC Liège", 50.65, 5.57], ["Sporting Hasselt", 50.93, 5.33], ["Seraing", 50.60, 5.50], ["KAS Eupen", 50.63, 6.04]];
/* English on the map like everywhere else; the rivers keep the names people use for them */
const EZ_PLACES = [["Netherlands", 5.72, 51.25], ["Belgium", 5.27, 50.69], ["Germany", 6.55, 50.72], ["Maas", 5.263, 50.568, 0, "river"], ["Rhine", 6.93, 51.13, 0, "river"]];
const EZ_LANDS = ["nl", "be", "de"];
/* Martijn's list, in his order. Standard is in as the region's big neighbour, whatever the name says */
const EZ_LEAGUE = { name: "Limburg League", slugs: ["mvv-maastricht", "roda-jc", "vvv-venlo", "fortuna-sittard", "genk", "sint-truidense", "lommel", "standard-liege"] };
const EZ_COMPS = { "fb.CL": ["ucl", "Champions League"], "fb.EL": ["uel", "Europa League"], "fb.ECL": ["uecl", "Conference League"] };

let EZT = null, EZ_FLUSHING = false, EZ_HOLD = 0, EZ_MIGRATED = false;
let EZ = null, EZD = null, EZW = null, EZ_TIMER = null, EZ_BUSY = false, EZ_NIGHT = null, EZ_NIGHT_AT = 0, EZ_STOP = null, EZ_PAN = null;
const EZ_DECKS = {};

/* ---------- the clubs ---------- */
const ezClubs = () => EZ_CLUBS.filter(c => clubExpertReady(bankClub(c.slug)));
const ezQuizClubs = () => ezClubs().filter(c => !c.far);
const ezDeckOf = slug => "club-" + slug;
/* ONE CODE A CLUB, on the cards and in the match: the ones people use. The identity file says JGK for Genk and FOR for Düsseldorf (Fortuna Sittard's), and the
   pool says GLA for Gladbach; the pool's own is set from these at the kick off (ezCodes) */
const EZ_CODE = { genk: "GNK", "sint-truidense": "STV", "borussia-monchengladbach": "BMG", "fortuna-dusseldorf": "F95", koln: "KOE", "bayer-leverkusen": "B04" };
function ezLook(slug){
  const r = bankClub(slug), name = r ? r[1] : slug, id = Object.keys(BANK_SPELT).find(k => BANK_SPELT[k] === slug) || slug;
  return Object.assign({ code: name.slice(0, 3).toUpperCase(), c1: "#123D24", c2: "#F8F1DD", p: "plain" }, clubOf(slug) || clubOf(id) || {}, { name }, EZ_CODE[slug] ? { code: EZ_CODE[slug] } : {});
}
function ezCodes(T){ for(const c of EZ_CLUBS){ const t = T && T[c.team]; if(t) t.abbr = ezLook(c.slug).code; } }
/* ABOUT THE CLUB: an away day asks about its host. A question counts when it names the club, its town or its ground in the question or the answer (or the
   bank tagged it to the club); a deck carries a few that don't (MVV's had the 1978 World Cup final). A tier left with fewer than four keeps the lot */
const EZ_ALSO = { "mvv-maastricht": ["MVV"], "roda-jc": ["Roda"], "fortuna-sittard": ["Fortuna"], "vvv-venlo": ["VVV"], genk: ["Waterschei", "Winterslag"],
  "sint-truidense": ["STVV", "Sint-Truidense", "Truiden"], "standard-liege": ["Standard"], "alemannia-aachen": ["Alemannia"], "fortuna-dusseldorf": ["Fortuna", "Düsseldorf"],
  "borussia-monchengladbach": ["Gladbach", "Borussia"], koln: ["Köln", "Cologne"], "bayer-leverkusen": ["Leverkusen", "Bayer"] };
function ezWordsOf(slug){
  const x = EZ_STOPS.find(t => t.slug === slug) || {}, c = ezClubBy(slug) || {};
  return [...new Set([ezLook(slug).name, c.team, x.city, x.ground, x.short].concat(EZ_ALSO[slug] || []).filter(Boolean).map(ezAns).filter(Boolean))];
}
const ezAbout = (slug, r, words) => { if(r && r.club === slug) return true; const t = " " + ezAns((r && r.q || "") + " " + (r && r.a || "")) + " "; return (words || ezWordsOf(slug)).some(w => t.indexOf(" " + w + " ") > -1); };
function ezOnClub(slug, D){
  if(!D) return D;
  const words = ezWordsOf(slug), out = Object.assign({}, D);
  for(const t of EZ_TIERS){ const all = D[t] || [], on = all.filter(r => ezAbout(slug, r, words)); out[t] = on.length >= Math.min(4, all.length) ? on : all; }
  return out;
}
const ezOnCount = slug => { const D = EZ_DECKS[slug] ? ezOnClub(slug, EZ_DECKS[slug]) : null; return D ? EZ_TIERS.reduce((n, t) => n + (D[t] || []).filter(r => !r.x).length, 0) : (bankClub(slug) || [0, 0, 0, 0])[3]; };
/* the generated patch; anywhere that can't draw (no canvas, tests) its colours and its code stand in */
function ezPatch(slug, w, cls){
  const L = ezLook(slug), u = crestURL(slug, "patch", w * 3, L), c = "ezpatch" + (cls ? " " + cls : "");
  if(u) return '<img class="' + c + '" width="' + w + '" height="' + Math.round(w * 7 / 6) + '" alt="" src="' + u + '">';
  return '<span class="' + c + ' plain" style="--ec1:' + L.c1 + ';--ec2:' + L.c2 + ';width:' + w + 'px;height:' + Math.round(w * 7 / 6) + 'px" aria-hidden="true">' + esc(L.code) + '</span>';
}
/* A CLUB'S COLOURS IN THE MLS LOOK (look/mls): clubColours() on its look, so Roda JC's spelling still finds it. glow is for a soft glow on the page, data the
   colour at full strength; a phone without index.html's helper (the tests) gets none and the CSS falls back */
function ezCol(slug){ try{ return clubColours(ezLook(slug)); }catch(e){ return { glow: "", data: "" }; } }
const ezGlowCss = c => c && c.glow ? "--eg:" + c.glow + ";--ec:" + c.data : "";
/* your club, on the phone's account or in the Daily's save, when it's one of ours */
function ezFav(list){
  let f = null;
  try{ f = (acctLocal().fav || {}).club; }catch(e){}
  if(!f) try{ f = (mine().fav || {}).club; }catch(e){}
  const r = f ? bankClub(f) : null;
  return r && list.some(c => c.slug === r[0]) ? r[0] : null;
}
/* YOUR FAVOURITE, THEN THE DUTCH, THE BELGIANS AND THE GERMANS */
function ezOrder(list, fav){
  const land = c => { const r = bankClub(c.slug), i = EZ_LANDS.indexOf(r ? r[2] : ""); return i < 0 ? EZ_LANDS.length : i; };
  return list.map((c, i) => [c, i]).sort((a, b) => (b[0].slug === fav) - (a[0].slug === fav) || land(a[0]) - land(b[0]) || a[1] - b[1]).map(x => x[0]);
}
/* Club Expert's three passes, from its own store: the Zone never needs expert.js to say how you stand */
const ezPasses = (s, slug) => Object.keys(((s.clubs || {})[slug] || {}).days || {}).length;
const ezTeams = () => EZ_LEAGUE.slugs.map(x => EZ_CLUBS.find(c => c.slug === x).key);
const ezNames = () => { const o = {}; for(const x of EZ_LEAGUE.slugs) o[EZ_CLUBS.find(c => c.slug === x).key] = ezLook(x).name; return o; };

/* ---------- the rules of a quiz ---------- */
const ezId = r => r.id || r.q;
const ezAns = a => String(a).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const ezOptsOk = r => Array.isArray(r.o) && r.o.length === 4 && r.k != null && r.o[r.k] === r.a && new Set(r.o.map(ezAns)).size === 4;
/* everything the region can deal: four clean options, each question once, with its tier and its club. decks is by slug */
function ezPool(clubs, decks){
  const out = [], ids = new Set(), asked = new Set();
  for(const c of clubs) for(const t of EZ_TIERS) for(const r of ((decks[c.slug] || {})[t] || [])){
    const q = ezAns(r.q);
    if(!ezOptsOk(r) || ids.has(ezId(r)) || asked.has(q)) continue;
    ids.add(ezId(r)); asked.add(q);
    out.push(Object.assign({}, r, { tier: t, deck: ezDeckOf(c.slug), slug: c.slug, ans: ezAns(r.a), at: EZ_TIERS.indexOf(t) }));
  }
  return out;
}
/* A WHOLE QUIZ, World Tour's way. For each place in the plan: never an answer the quiz already has, and never a third from one club. Then a
   question you haven't met, the tier asked for first and up to two off; then one you have, the longest ago first; a tier further off only when
   all that has run out. Between equals the club with the fewest so far, then chance, so ten clubs share ten questions. The tiers climb. Null if it can't. */
function ezDeal(pool, seen, rnd){
  rnd = rnd || Math.random;
  const met = new Map((seen || []).map((id, i) => [id, i])), used = new Set(), answers = new Set(), per = {}, got = [];
  for(const c of EZ_PLAN){
    const w = EZ_TIERS.indexOf(EZ_LETTER[c]);
    let best = null, low = Infinity;
    for(const r of pool){
      const id = ezId(r), n = per[r.slug] | 0;
      if(used.has(id) || answers.has(r.ans) || n >= EZ_MAX_CLUB) continue;
      const off = Math.abs(r.at - w), again = met.has(id);
      const band = again ? (off < 2 ? 3 : off < 3 ? 4 : 6) : off < 3 ? off : 5;
      const score = band * 1e7 + (again ? met.get(id) * 100 : 0) + n * 10 + rnd();
      if(score < low){ low = score; best = r; }
    }
    if(!best) return null;
    used.add(ezId(best)); answers.add(best.ans); per[best.slug] = (per[best.slug] | 0) + 1; got.push(best);
  }
  return got.map((r, i) => [r.at, i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
/* on the list as they come up, so an abandoned quiz counts as met; the newest at the end, the list capped */
function ezMark(s, ids){
  const list = (s.seen || []).filter(x => !ids.includes(x)).concat(ids);
  s.seen = list.slice(Math.max(0, list.length - EZ_SEEN_MAX));
}
/* a quiz finished: the best out of ten only ever rises */
function ezRecord(s, right){
  const had = s.best | 0, first = !(s.runs | 0);
  s.runs = (s.runs | 0) + 1;
  s.best = Math.max(had, right);
  return { best: right > had, first };
}

/* ---------- the decks ---------- */
function ezLoad(list){
  const want = list.filter(c => !EZ_DECKS[c.slug]);
  /* one deck that won't come costs its club this quiz, not the quiz: ezDeal says when too few are left */
  return Promise.all(want.map(c => fetch("assets/q/" + ezDeckOf(c.slug) + ".json").then(r => { if(!r.ok) throw new Error(c.slug); return r.json(); })
    .then(b => { EZ_DECKS[c.slug] = qrRetier(bankDecks(b).mc); }).catch(() => null)));
}

/* ---------- European nights ---------- */
/* THE REGION'S NEXT MATCH IN EUROPE, from the fixture rows: not played, not kicked off, the earliest first. A local derby in Europe goes to your
   club, else the home side. Null when there's nothing */
function ezNightOf(rows, now, fav){
  const mine = new Map(EZ_CLUBS.filter(c => c.key).map(c => [c.key, c.slug]));
  const list = (rows || []).filter(x => EZ_COMPS[x.competition_id] && /^(scheduled|tbd)$/.test(x.status) && Date.parse(x.kickoff_at) > now && (mine.has(x.home_key) || mine.has(x.away_key)))
    .sort((a, b) => Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at));
  if(!list.length) return null;
  const x = list[0], h = mine.get(x.home_key) || null, a = mine.get(x.away_key) || null, slug = a === fav && a ? a : h || a;
  return { ko: Date.parse(x.kickoff_at), comp: x.competition_id, tbd: x.status === "tbd", slug,
    home: h ? ezLook(h).name : String(x.home_name || ""), away: a ? ezLook(a).name : String(x.away_name || "") };
}
function ezNightWhen(N){
  try{
    const d = new Date(N.ko), day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    return N.tbd ? day : day + " · " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }catch(e){ return ""; }
}
function ezNightHTML(){
  const N = EZ_NIGHT;
  if(!N || N.ko <= Date.now()) return "";
  const C = EZ_COMPS[N.comp], L = ezLook(N.slug), say = N.home + " v " + N.away + ", " + C[1] + ", " + ezNightWhen(N) + ". " + L.name + "’s Club Expert";
  return '<button class="eznight" onclick="ezClub(\'' + N.slug + '\')" aria-label="' + esc(say) + '">' + (compBadge(C[0], 46) || "") +
    '<span class="m"><small>European night · ' + esc(C[1]) + '</small><b>' + esc(N.home) + ' v ' + esc(N.away) + '</b><i>' + esc(ezNightWhen(N)) + '</i></span><span class="go" aria-hidden="true">›</span></button>';
}
/* one read of the public table, at most every ten minutes. Everything that can go wrong here just means no card */
async function ezNightAsk(){
  if(Date.now() - EZ_NIGHT_AT < EZ_NIGHT_MS) return;
  try{
    if(typeof navigator !== "undefined" && navigator.onLine === false) return;
    const sb = sbClient();
    if(!sb || !sb.from) return;
    EZ_NIGHT_AT = Date.now();
    const keys = EZ_CLUBS.filter(c => c.key).map(c => '"' + c.key + '"').join(",");
    const r = await sb.from("pl_fixtures").select("competition_id,kickoff_at,status,home_key,home_name,away_key,away_name")
      .in("competition_id", Object.keys(EZ_COMPS)).or("home_key.in.(" + keys + "),away_key.in.(" + keys + ")")
      .gte("kickoff_at", new Date().toISOString()).order("kickoff_at").limit(12);
    if(r.error) return;
    EZ_NIGHT = ezNightOf(r.data, Date.now(), ezFav(ezClubs()));
    const el = document.getElementById("eznight");
    if(el && EZ_VIEW === "zone") el.innerHTML = ezNightHTML();
  }catch(e){}
}

/* ---------- the Euregio League: the road ---------- */
const ezStop = id => id === "final" ? EZ_FINAL : EZ_STOPS.find(x => x.id === id) || null;
const ezClubBy = slug => EZ_CLUBS.find(c => c.slug === slug) || null;
const ezTeamOf = id => ezClubBy(ezStop(id).slug).team;
const ezOthers = home => EZ_STOPS.filter(x => x.id !== home).map(x => x.id);
const ezTotal = () => EZ_STOPS.length - 1;
const ezWon = (home, wins) => ezOthers(home).filter(id => (wins || {})[id]).length;
/* THE WHOLE MAP, from one club's wins: home, won, open or locked. The roads run both ways, so any town can be home: a ground is open next to home or next to a
   ground you've won. The final opens when every other ground is won */
function ezStates(home, wins){
  const out = {}, w = wins || {};
  for(const x of EZ_STOPS) out[x.id] = x.id === home ? "home" : w[x.id] ? "won" : "locked";
  const on = id => out[id] === "home" || out[id] === "won";
  for(const [a, b] of EZ_ROADS){ if(on(a) && out[b] === "locked") out[b] = "open"; if(on(b) && out[a] === "locked") out[a] = "open"; }
  out.final = ezOthers(home).every(id => w[id]) ? (w.final ? "won" : "open") : "locked";
  return out;
}
/* a won ground stays won while there's anything left to win; with the whole road and the final won, every ground can be played again */
const ezPlayable = (st, id) => st[id] === "open" || (st[id] === "won" && st.final === "won");
/* TWO GAMES A DAY, on any grounds and as any club. Only a finished game counts */
const ezGamesOn = (s, day) => (s.games || []).filter(g => g.day === day).length;
const ezLeft = (s, day) => Math.max(0, EZ_GAMES - ezGamesOn(s, day));
const ezLeftSay = n => n === 1 ? "1 game left today" : n + " games left today";
const ezKm = (a, b) => { const r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon), h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2; return Math.round(2 * 6371 * Math.asin(Math.sqrt(h))); };
/* how many roads a ground is from home: the opposition gets better the further you go. Easy next door, Medium along the road, Hard far away; the final is Hard */
function ezHops(home){
  const d = { [home]: 0 }, go = [home];
  while(go.length){ const a = go.shift(); for(const [x, y] of EZ_ROADS){ const n = x === a ? y : y === a ? x : null; if(n && d[n] == null){ d[n] = d[a] + 1; go.push(n); } } }
  return d;
}
const ezLevelOf = (home, id) => { if(id === "final") return "champs"; const n = ezHops(home)[id] | 0; return n < 2 ? "sunday" : n < 4 ? "ere" : "champs"; };
/* the dock: the final once it's open, else the nearest open ground; null when there's no more road */
function ezNextStop(home, st){
  if(st.final === "open") return "final";
  const H = ezStop(home), open = EZ_STOPS.filter(x => st[x.id] === "open").sort((a, b) => ezKm(H, a) - ezKm(H, b));
  return open.length ? open[0].id : null;
}
const ezScore = w => w.m + "–" + w.o + (w.p ? " P" : "");
/* A GAME OVER. Every finished game goes on the list, win or lose, as a plain record: the friends' table will read these. A win also writes the ground on this club's
   road for good, and a later win never moves its score or date. as is whose road, club the name you played as. Out comes the game */
function ezResult(s, as, id, club, gf, ga, pens, now, day){
  s.roads = s.roads || {};
  const w = s.roads[as] = s.roads[as] || {}, win = gf > ga || (gf === ga && !!pens && pens[0] > pens[1]);
  if(win && !w[id]) w[id] = { m: gf, o: ga, p: pens || null, t: now };
  const game = { day, stop: id, club, gf, ga, win, id: ezGameId() };
  s.games = (s.games || []).concat([game]).slice(-EZ_GAMES_MAX);
  return game;
}
/* THE EUREGIO XI: 4-3-3, a place at a time, always from the club with the fewest in the side so far, and each club's own order says who's its best */
function ezEleven(T, teams){
  const taken = new Set(), per = {}, xi = [], best = pos => { let hit = null;
    for(const t of teams) if(!hit || (per[t] | 0) < (per[hit.t] | 0)){ const p = ((T[t] || {}).xi || []).find(m => m.pos === pos && !taken.has(m.full)); if(p) hit = { t, p }; }
    return hit; };
  for(const [pos, n] of EZ_SHAPE) for(let i = 0; i < n; i++){
    const hit = best(pos);
    if(!hit) return null;
    taken.add(hit.p.full); per[hit.t] = (per[hit.t] | 0) + 1; xi.push(Object.assign({}, hit.p, { no: xi.length + 1 }));
  }
  const bench = teams.flatMap(t => ((T[t] || {}).xi || []).filter(m => !taken.has(m.full))).slice(0, 12).map((m, i) => Object.assign({}, m, { no: 12 + i }));
  return { kit: "#e9b84c", abbr: "EUR", flag: null, slug: null, squad: 11 + bench.length, xi, bench };
}

/* ---------- who you take on the road ---------- */
const ezOwnOk = () => { try{ return !!fycClubOn(); }catch(e){ return false; } };
/* A REAL CLUB IS ITS REAL SQUAD, NAME AND KIT, and its town is home. YOUR OWN FOUNDED CLUB plays from Maastricht with MVV's men, or your favourite's if it's one of
   the region's. Nothing chosen yet, or a founded club that's gone (a sign-out), reads as MVV */
function ezSide(s){
  s = s || ezStore();
  if(s.as === "own" && ezOwnOk()){
    let d = null; try{ d = clubMine(); }catch(e){}
    const fav = ezFav(EZ_CLUBS);
    if(d) return { as: "own", home: "mvv", design: d, base: ((fav && ezClubBy(fav)) || {}).team || "MVV Maastricht", name: d.name };
  }
  const id = ezStop(s.as) && s.as !== "final" ? s.as : "mvv", x = ezStop(id);
  return { as: id, home: id, design: null, base: ezClubBy(x.slug).team, name: ezLook(x.slug).name };
}
const ezWinsOf = (s, me) => (s.roads || {})[me.as] || {};
/* in the pool: a real club is already there. A founded club is a copy of a squad in the club's colours, under its own name (FC on the end if that's taken), and it
   borrows MVV's men on the day it meets the side whose men it has */
function ezSideKey(me, opp){
  if(!me.design) return me.base;
  const T = TEAMS[EZ_POOL] || {}, k = T[me.name] && !T[me.name].mine ? me.name + " FC" : me.name, base = me.base === opp ? "MVV Maastricht" : me.base;
  T[k] = Object.assign({}, T[base], { kit: me.design.colours[0], abbr: clubInitials(me.design.name), flag: null, slug: null, mine: true });
  return k;
}
function ezPickHTML(){
  const s = ezStore(), me = ezSide(s), fav = ezFav(EZ_CLUBS), first = !s.as, total = ezTotal();
  const order = ezOrder(EZ_STOPS.map(x => ezClubBy(x.slug)), fav).map(c => EZ_STOPS.find(x => x.slug === c.slug));
  const row = (id, art, name, sub, on, c) => '<button class="ezpick' + (on ? " on" : "") + '"' + (c && c.glow ? ' style="' + ezGlowCss(c) + '"' : "") + ' onclick="ezAs(\'' + id + '\')" aria-pressed="' + on + '">' + art + '<span class="m"><b>' + esc(name) + '</b><small>' + esc(sub) + '</small></span></button>';
  const road = id => { const n = ezWon(id === "own" ? "mvv" : id, (s.roads || {})[id]); return n ? n + " of " + total + " won" : ""; };
  let own = "";
  if(ezOwnOk()){ try{ const d = clubMine(); own = '<div class="b6hdr ezh">Your own club</div><div class="ezpicks one">' + row("own", '<span class="ezownc">' + clubCrestSVG(d, 40, { year: false }) + '</span>', d.name, road("own") || "Home in Maastricht", !first && me.as === "own", (() => { try{ return clubColours(d); }catch(e){ return null; } })()) + '</div>'; }catch(e){} }
  return b4Page({ title: "Pick your club", ctx: "Euregio Zone", back: "ezBack()", cls: "ezpage ezpickp", rules: ["euregio", "pick"], body:
    '<p class="ezline">Who do you take on the road? Their squad, their kit, and their town is home. Change it any time: each club keeps its own road.</p>' + own +
    '<div class="b6hdr ezh">A club on the map</div><div class="ezpicks">' + order.map(x => row(x.id, ezPatch(x.slug, 34), ezLook(x.slug).name, road(x.id) || "Home in " + x.city, !first && me.as === x.id, ezCol(x.slug))).join("") + '</div>' });
}
function ezAs(id){
  audio();
  try{ haptic("select"); }catch(e){}
  const s = ezStore();
  s.as = id; ezSave(s);
  EZ_PAN = null; EZ_VIEW = "map"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
/* the first word of a name is enough next to its shield, a short one whole */
const ezShort = name => name.length <= 12 ? name : name.split(" ")[0];
function ezPickOpen(){ audio(); EZ_VIEW = "pick"; render(); try{ window.scrollTo(0, 0); }catch(e){} }

/* ---------- the map ---------- */
/* THE DESIGN'S SCALE, ON A WIDER MAP. The height sets the scale and the map runs as far east as it must: it pans sideways rather than shrinking until Sittard, Kerkrade
   and Aachen collide. Venlo sits under the title and Liège over the dock.
   Round 3, fixes: the north ground's ring clears the header's pills (EZ_TOP), and the south ground's patch clears the dock, which is compact on a phone 700 or
   less tall (EZ_FOOT; its name and score find their own side, ezPlace). Should that not fit, the map gives a little height, north to south, rather than
   slide a ground under the dock */
const EZ_TOP = 172, EZ_FOOT = h => h <= 700 ? 126 : 156;
function ezView(w, h){
  const s = Math.min(w / 390, h / 844), kx = 346 * s, span = kx * (EZ_LONS[1] - EZ_LONS[0]), W = Math.max(w, Math.round(span)), lat = EZ_LATS[0] - EZ_LATS[1], foot = EZ_FOOT(h);
  const ky = 548 * s * Math.min(1, (h - EZ_TOP - foot) / (lat * 548 * s)), reach = lat * ky;
  const top = Math.max(EZ_TOP, Math.min(150 + (h - 270 - reach) * .25, h - foot - reach));
  return { w: W, h, s, kx, ky, lon0: EZ_LONS[0] - (W - span) / 2 / kx, lat0: EZ_LATS[0] + top / ky };
}
/* near enough to read, wide enough to hold both ends of the road just won */
function ezZoom(w, h, a, b){
  const dx = Math.abs(a.lon - b.lon), dy = Math.abs(a.lat - b.lat), kx = Math.min(640, (w - 96) / Math.max(dx, .01), (h - 110) / Math.max(dy * 1.583, .01)), ky = kx * 1.583;
  return { w, h, s: 1, kx, ky, lon0: (a.lon + b.lon) / 2 - w / 2 / kx, lat0: (a.lat + b.lat) / 2 + (h - 16) / 2 / ky };
}
const ezAt = (V, x) => { const k = Math.max(V.s, .84); return { x: (x.lon - V.lon0) * V.kx + (x.dx || 0) * k, y: (V.lat0 - x.lat) * V.ky + (x.dy || 0) * k }; };
function ezGeoPaths(V){
  const G = typeof window !== "undefined" && window.EGGEO;
  if(!G) return { nl: "", be: "", de: "", maas: "", rhine: "" };
  const line = r => { let d = ""; r.forEach((p, i) => { d += (i ? "L" : "M") + ((p[0] - V.lon0) * V.kx).toFixed(1) + " " + ((V.lat0 - p[1]) * V.ky).toFixed(1); }); return d; };
  const c = a => (G.countries[a] || []).map(r => line(r) + "Z").join("");
  return { nl: c("NLD"), be: c("BEL"), de: c("DEU"), maas: (G.maas || []).map(line).join(""), rhine: (G.rhine || []).map(line).join("") };
}
/* a road is gold between two grounds that are yours, dotted to one you can go to next, faint otherwise. The arrow points at the open end, whichever way the road was written */
function ezRoadsSVG(V, st, r){
  let out = "";
  const on = id => st[id] === "home" || st[id] === "won", next = id => st[id] === "open" || (id === "final" && st.final === "won");
  for(const [a, b, flip] of EZ_ROADS.concat([EZ_LAST])){
    const p = ezAt(V, ezStop(a)), q = ezAt(V, ezStop(b)), dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy);
    if(L < 1) continue;
    const ux = dx / L, uy = dy / L, r0 = a === "final" ? r * .8 : r, r1 = b === "final" ? r * .8 : r, bend = (flip ? -.1 : .1) * L, cx = (p.x + q.x) / 2 - uy * bend, cy = (p.y + q.y) / 2 + ux * bend;
    const to = (x, y) => { const d = Math.hypot(cx - x, cy - y) || 1; return [(cx - x) / d, (cy - y) / d]; };
    const [ax, ay] = to(p.x, p.y), [bx, by] = to(q.x, q.y), x0 = p.x + ax * r0, y0 = p.y + ay * r0, x1 = q.x + bx * r1, y1 = q.y + by * r1;
    const d = "M" + x0.toFixed(1) + " " + y0.toFixed(1) + "Q" + cx.toFixed(1) + " " + cy.toFixed(1) + " " + x1.toFixed(1) + " " + y1.toFixed(1);
    if((on(a) || st[a] === "won") && (on(b) || st[b] === "won")){ out += '<path d="' + d + '" class="ezr done"/>'; continue; }
    if((on(a) && next(b)) || (on(b) && next(a))){
      out += '<path d="' + d + '" class="ezr open"/>';
      const hx = on(a) ? x1 : x0, hy = on(a) ? y1 : y0, t = Math.atan2(hy - cy, hx - cx), h = 9, wing = o => (hx - Math.cos(t + o) * h).toFixed(1) + " " + (hy - Math.sin(t + o) * h).toFixed(1);
      out += '<path class="ezarrow" d="M' + wing(-.5) + "L" + hx.toFixed(1) + " " + hy.toFixed(1) + "L" + wing(.5) + '"/>';
    }else out += '<path d="' + d + '" class="ezr lock"/>';
  }
  return out;
}
const EZ_STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.9 6.2 6.8.8-5 4.6 1.4 6.7-6.1-3.4-6.1 3.4 1.4-6.7-5-4.6 6.8-.8z"/></svg>';
function ezMapHTML(V, st, wins, o){
  o = o || {};
  const g = ezGeoPaths(V), w = Math.round((o.patch || 42) * Math.max(V.s, .84)), r = Math.round(w * .6), say = { home: "home", won: "won", open: "open", locked: "locked" };
  let nodes = "";
  for(const x of EZ_STOPS){
    const t = st[x.id], p = ezAt(V, x);
    if(p.x < -30 || p.x > V.w + 30 || p.y < -30 || p.y > V.h + 30) continue;
    nodes += '<button class="eznd ' + t + (t === "won" && o.flip === x.id ? " ezflip" : "") + ' lab-' + (x.lab || "b") + '" style="left:' + p.x.toFixed(1) + 'px;top:' + p.y.toFixed(1) + 'px' + (t === "won" ? ";" + ezGlowCss(ezCol(x.slug)) : "") + '" onclick="ezOpen(\'' + x.id + '\')" aria-label="' + esc(x.city + ", " + say[t] + (t === "won" ? " " + ezScore(wins[x.id]) : "")) + '">' +
      ezPatch(x.slug, w) + (t === "home" ? '<span class="eztag home">Home</span>' : t === "won" ? '<span class="eztag">' + esc(ezScore(wins[x.id])) + '</span>' : "") + '<em>' + esc(x.short || x.city) + '</em></button>';
  }
  const f = ezAt(V, EZ_FINAL);
  nodes += '<button class="ezstar ' + (st.final || "locked") + '" style="left:' + f.x.toFixed(1) + 'px;top:' + f.y.toFixed(1) + 'px" onclick="ezOpen(\'final\')" aria-label="' + esc("The final, the Three-Country Point, " + say[st.final || "locked"]) + '">' + EZ_STAR + '</button>';
  /* the closest clubs of all, with no questions or squads yet: a place on the map, not a stop */
  const soon = o.noSoon ? "" : EZ_SOON.map(c => { const p = ezAt(V, { lon: c[2], lat: c[1] }); return '<i class="ezsoon" style="left:' + p.x.toFixed(1) + 'px;top:' + p.y.toFixed(1) + 'px" title="' + esc(c[0] + ", coming") + '"></i>'; }).join("");
  const labels = (o.labels || []).map(l => { const c = ezAt(V, { lon: l[1], lat: l[2] }); return '<span class="ezlab ' + (l[4] || "") + '" style="left:' + c.x.toFixed(1) + 'px;top:' + c.y.toFixed(1) + 'px' + (l[3] ? ";transform:rotate(" + l[3] + "deg)" : "") + '">' + esc(l[0]) + '</span>'; }).join("");
  return '<div class="ezmap' + (o.cls ? " " + o.cls : "") + '" style="width:' + V.w + 'px;height:' + V.h + 'px"><svg class="ezgeo" viewBox="0 0 ' + V.w + ' ' + V.h + '" width="' + V.w + '" height="' + V.h + '" aria-hidden="true">' +
    '<path class="ezc nl" d="' + g.nl + '"/><path class="ezc be" d="' + g.be + '"/><path class="ezc de" d="' + g.de + '"/><path class="ezborder" d="' + g.nl + '"/><path class="ezborder" d="' + g.be + '"/>' +
    '<path class="ezmaas2" d="' + g.maas + g.rhine + '"/><path class="ezmaas" d="' + g.maas + g.rhine + '"/>' + ezRoadsSVG(V, st, r) + '</svg>' + labels + soon + nodes + '</div>';
}
/* the next games come at midnight: the day is dayKey's, the player's own calendar */
function ezNextGames(now){
  const d = now || new Date(), m = Math.max(1, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4)), h = Math.floor(m / 60);
  return (h ? h + " h " : "") + (m % 60 ? m % 60 + " min" : "");
}
function ezDockHTML(me, st, left){
  const home = me.home, n = ezNextStop(home, st);
  if(!left) return '<div class="ezgo still"><span class="m"><small>No games left today</small><b>Back at midnight</b><i>Two more games in ' + esc(ezNextGames()) + '.</i></span></div>';
  if(n === "final") return '<button class="ezgo gold" onclick="ezOpen(\'final\')">' + EZ_STAR + '<span class="m"><small>The final</small><b>Euregio XI</b><i>At the Three-Country Point, Vaals</i></span><span class="go">Go</span></button>';
  if(n){
    const x = ezStop(n);
    return '<button class="ezgo" style="' + ezGlowCss(ezCol(x.slug)) + '" onclick="ezOpen(\'' + n + '\')">' + ezPatch(x.slug, 46) + '<span class="m"><small>Next away day</small><b>' + esc(ezLook(x.slug).name) + '</b><i>' + esc(x.ground + ", " + x.city + " · " + ezKm(ezStop(home), x) + " km") + '</i></span><span class="go">Go</span></button>';
  }
  return '<div class="ezgo gold still">' + EZ_STAR + '<span class="m"><small>Euregio League</small><b>Champions</b><i>Tap any ground to play it again.</i></span></div>';
}
function ezMapPage(){
  const s = ezStore(), me = ezSide(s), wins = ezWinsOf(s, me), st = ezStates(me.home, wins), left = ezLeft(s, dayKey()), n = ezWon(me.home, wins);
  let w = 390, h = 844; try{ w = window.innerWidth || w; h = window.innerHeight || h; }catch(e){}
  const V = ezView(w, h), homeX = Math.round(ezAt(V, ezStop(me.home)).x);
  return '<div class="b6 step b6m b4page ezpage ezfull"><div class="b6band"></div><div class="ezscroll" id="ezscroll" data-home="' + homeX + '" onscroll="ezPanned(this)">' + ezMapHTML(V, st, wins, { labels: EZ_PLACES, flip: ezFlipTake() }) + '</div>' +
    '<div class="b6body">' + b6MatchHead(n + " of " + ezTotal() + " won" + (left ? " · " + left + " left today" : ""), "ezBack()", null, "Euregio Zone") + '</div>' +
    '<button class="ezas" onclick="ezPickOpen()" aria-label="' + esc("Playing as " + me.name + ". Change club") + '">' + (me.design ? "" : ezPatch(ezStop(me.home).slug, 18)) + esc(me.design ? clubInitials(me.design.name) : ezShort(me.name)) + ' ›</button><span class="ezpills">' + (PL_ON ? '<button class="ezmore" onclick="ezTableOpen()">Table</button>' : "") + '<button class="ezmore" onclick="ezTab()">Quiz &amp; clubs</button></span>' +
    '<button class="ezpan l" onclick="ezPan(-1)" aria-label="Pan the map west">‹</button><button class="ezpan r" onclick="ezPan(1)" aria-label="Pan the map east">›</button>' +
    /* How to play at the foot of the map, under the next away day, shut */
    '<div class="ezdock">' + ezDockHTML(me, st, left) + b4RulesHTML("euregio", "map") + '</div></div>';
}
/* the map opens on home and stays where you left it, until you change club */
function ezMapAfter(st){
  const el = st.querySelector && st.querySelector("#ezscroll");
  if(!el) return;
  el.scrollLeft = EZ_PAN != null ? EZ_PAN : Math.max(0, (+el.getAttribute("data-home") || 0) - el.clientWidth * EZ_OPEN_AT);
  const map = el.querySelector(".ezmap");
  if(map){
    ezPlace(map);
    /* the names are measured: once Jost is in, again */
    try{ if(document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(() => { if(map.isConnected){ ezPlace(map); if(EZ_PAN == null) ezEdges(el); } }); }catch(e){}
  }
  if(EZ_PAN == null) ezEdges(el);
  ezPanned(el, true);
}
/* WHERE A GROUND'S NAME AND SCORE GO (look/mls, round 3, fixes). The grounds sit at their real places, and on a smaller phone the ones in the east (Sittard,
   Kerkrade, Aachen, home) are closer together than their names are long. So once the map is on screen each ground's name and score take a side: the first of
   below, above, right and left (a ground drawn with lab "t" tries above first) that touches no other ground, ring, star, name or score, keeps out from under
   the header's pills and off the dock, and stays on the map; failing that, the side that touches least. Measured on the page, so it holds at any size */
/* where a country's or river's name may step to: these first, then (round 4) a finer grid, nearest first, for a narrow phone where none of them is clear
   (on a 320 phone the Maas sits between the pan arrow and Liège's ring) */
const EZ_LAB_STEPS = [[0, 0], [0, -22], [0, 22], [-36, 0], [36, 0], [-36, -22], [36, -22], [-36, 22], [36, 22], [0, -44], [0, 44]].concat(
  Array.from({ length: 17 * 9 }, (_, i) => [(i % 17 - 8) * 6, (Math.floor(i / 17) - 4) * 11]).sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])));
function ezPlace(map){
  try{
    const nodes = [...map.querySelectorAll(".eznd")];
    if(!nodes.length || !document.createRange) return;
    const m = map.getBoundingClientRect(), page = map.closest(".ezfull");
    const R = (r, p) => ({ l: r.left - m.left - (p || 0), t: r.top - m.top - (p || 0), r: r.right - m.left + (p || 0), b: r.bottom - m.top + (p || 0) });
    const text = el => { const g = document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect(); };
    const area = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
    const spot = n => { const c = n.getBoundingClientRect(), k = n.classList.contains("home") ? 30 : n.classList.contains("open") ? 26 : 23;   /* a ring is round: its corners are clear */
      return R({ left: c.left - k, top: c.top - k, right: c.left + k, bottom: c.top + k }); };
    const grounds = nodes.map(spot), stars = [...map.querySelectorAll(".ezstar")].map(s => R(s.getBoundingClientRect(), 6));
    /* the bands the header and the dock hold on screen, as the map's own rows */
    const pill = page && page.querySelector(".ezas"), dock = page && page.querySelector(".ezdock");
    const top = pill ? pill.getBoundingClientRect().bottom - m.top + 2 : 0, foot = dock ? dock.getBoundingClientRect().top - m.top - 4 : m.height;
    /* the screen's own edges where the ground itself is on screen, and the pan arrows standing at them */
    const sc = map.parentNode, vx = sc ? sc.scrollLeft : 0, vw = sc ? sc.clientWidth : m.width;
    const arrows = page ? [...page.querySelectorAll(".ezpan")].filter(a => a.getBoundingClientRect().height && getComputedStyle(a).display !== "none").map(a => R(a.getBoundingClientRect(), 2)) : [];
    /* a name or score never straddles the screen's edge, and a ground that is on screen keeps its own on screen */
    const lo = (on, b) => (on ? Math.max(0, vx - b.l) + Math.max(0, b.r - (vx + vw)) : 0) + (b.l < vx && b.r > vx ? Math.min(vx - b.l, b.r - vx) : 0) + (b.l < vx + vw && b.r > vx + vw ? Math.min(vx + vw - b.l, b.r - vx - vw) : 0);
    const out = (b, on) => Math.max(0, top - b.t) * (b.r - b.l) + Math.max(0, b.b - foot) * (b.r - b.l) + (Math.max(0, -b.l) + Math.max(0, b.r - m.width) + lo(on, b)) * (b.b - b.t);
    const sidesOf = n => n.classList.contains("lab-t") ? ["t", "b", "r", "l"] : ["b", "t", "r", "l"];
    const put = (n, side) => { n.classList.remove("cap-b", "cap-t", "cap-r", "cap-l"); n.classList.add("cap-" + side); };
    /* ground i's name and score on one side, and how much they touch: the other grounds, the star, the arrows, the names and scores given, the screen's edges */
    const at = (i, side, others) => {
      const n = nodes[i], g = grounds[i], on = g.r > vx && g.l < vx + vw;
      put(n, side);
      const parts = [], em = n.querySelector("em"), tag = n.querySelector(".eztag");
      if(em) parts.push(R(text(em), 2));
      if(tag) parts.push(R(tag.getBoundingClientRect(), 1));
      let cost = 0;
      for(const p of parts){
        grounds.forEach((g, j) => { if(j !== i) cost += area(p, g); });
        stars.forEach(s => { cost += area(p, s); });
        others.forEach(q => { cost += area(p, q); });
        arrows.forEach(a => { cost += area(p, a); });
        cost += out(p, on) * 2;
      }
      return { side, cost, parts };
    };
    const caps = [];
    nodes.forEach((n, i) => {
      const others = caps.flatMap(c => c.parts);
      let best = null;
      for(const side of sidesOf(n)){
        const t = at(i, side, others);
        if(!best || t.cost < best.cost) best = t;
        if(!t.cost) break;
      }
      put(n, best.side); caps[i] = best;
    });
    /* A SECOND LOOK (round 4): the first pass weighs a ground only against the ones before it, so one placed early can take the only side left to one placed
       later (on a 320 phone, Venlo's name sat where Gladbach's score had to go, Gladbach being at the screen's edge). Now each ground that still touches
       something tries its sides again against every other ground's, and moves only to a side that touches less; one that touches nothing stays put */
    for(let round = 0; round < 2; round++) nodes.forEach((n, i) => {
      const others = caps.filter((c, j) => j !== i).flatMap(c => c.parts), now = at(i, caps[i].side, others);
      let best = now;
      if(now.cost) for(const side of sidesOf(n)) if(side !== now.side){ const t = at(i, side, others); if(t.cost < best.cost) best = t; }
      put(n, best.side); caps[i] = best;
    });
    const placed = caps.flatMap(c => c.parts);
    /* the countries' and rivers' names are the map's own and make way: a step up, down or aside to where they touch nothing, the pan arrows included */
    const taken = grounds.concat(placed, stars, arrows);
    map.querySelectorAll(".ezlab").forEach(l => {
      l.style.marginLeft = l.style.marginTop = "";
      const r = R(text(l)); let best = null;
      for(const [dx, dy] of EZ_LAB_STEPS){
        const b = { l: r.l + dx, r: r.r + dx, t: r.t + dy, b: r.b + dy };
        let cost = out(b, false) * 4; taken.forEach(q => { cost += area(b, q); });
        if(!best || cost < best.cost) best = { dx, dy, cost };
        if(!cost) break;
      }
      if(best.dx || best.dy){ l.style.marginLeft = best.dx + "px"; l.style.marginTop = best.dy + "px"; }
    });
  }catch(e){}
}
/* THE OPENING VIEW CUTS NO GROUND IN TWO (look/mls, round 3, fixes): where a ground's patch would sit across the left or the right edge, or under a pan
   arrow, the view moves the least it can, either way and by at most under half the screen, until every patch is wholly in or wholly out; failing that, to
   where the fewest are cut. The names and scores then keep to the screen themselves (ezPlace). An open ground's ring may show at an edge: that reads as
   more of the road that way */
function ezEdges(el){
  try{
    const cw = el.clientWidth, max = el.scrollWidth - cw, o = el.getBoundingClientRect().left - el.scrollLeft;
    if(max <= 0) return;
    const boxes = [], arrows = [...el.parentNode.querySelectorAll(".ezpan")].map(a => a.getBoundingClientRect()).filter(a => a.height);
    el.querySelectorAll(".eznd .ezpatch").forEach(p => { const q = p.getBoundingClientRect(); if(q.width) boxes.push([q.left - o, q.right - o, q.top, q.bottom]); });
    /* cut by an edge, or under a pan arrow (they stand at the edges, so a ground under one is as good as cut) */
    const under = (l, r, t, b, x) => arrows.some(a => b > a.top && t < a.bottom && (a.left < 40 ? l < x + a.right && r > x : r > x + a.left && l < x + cw));
    const cuts = x => boxes.filter(([l, r, t, b]) => (l < x && r > x) || (l < x + cw && r > x + cw) || under(l, r, t, b, x)).length;
    const x0 = el.scrollLeft;
    let best = x0, least = cuts(x0);
    const scan = step => { for(let d = step; least && d <= cw * .45; d += step) for(const x of [x0 - d, x0 + d]) if(x >= 0 && x <= max){ const n = cuts(x); if(n < least){ best = x; least = n; } } };
    scan(2);
    /* then, should every second pixel still cut one, a pixel at a time (round 4): on a 320 phone the one view that cuts nothing, Sint-Truiden just in at the
       left and Gladbach just in at the right, is under a pixel wide. A wider phone keeps the view it had */
    if(least) scan(1);
    el.scrollLeft = best;
    ezPlace(el.querySelector(".ezmap"));
  }catch(e){}
}
function ezPanned(el, quiet){
  if(!quiet){ EZ_PAN = el.scrollLeft; clearTimeout(ezPanned.t); ezPanned.t = setTimeout(() => { if(el.isConnected) ezPlace(el.querySelector(".ezmap")); }, 140); }
  const page = el.parentNode, max = el.scrollWidth - el.clientWidth;
  try{ page.classList.toggle("atw", el.scrollLeft < 8); page.classList.toggle("ate", el.scrollLeft > max - 8); }catch(e){}
}
function ezPan(dir){
  audio();
  const el = document.getElementById("ezscroll");
  if(!el) return;
  let still = false; try{ still = reducedMotion(); }catch(e){}
  try{ el.scrollBy({ left: dir * el.clientWidth * .7, behavior: still ? "auto" : "smooth" }); }catch(e){ el.scrollLeft += dir * el.clientWidth * .7; }
}
function ezOpen(id){
  audio();
  const s = ezStore(), me = ezSide(s), st = ezStates(me.home, ezWinsOf(s, me)), x = ezStop(id);
  if(st[id] === "home") return toast("Home. Every road starts here.");
  if(st[id] === "locked") return toast(id === "final" ? "Every ground first, then the final." : "Win a ground next to " + x.city + " first.");
  try{ haptic("select"); }catch(e){}
  EZ_STOP = id; EZ_VIEW = "away"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function ezTab(){ audio(); EZ_VIEW = "zone"; render(); try{ window.scrollTo(0, 0); }catch(e){} }

/* ---------- the away day ---------- */
const ezFact = (k, v) => '<div class="ezfact"><small>' + esc(k) + '</small><b>' + esc(v) + '</b></div>';
const ezScarfBand = (who, cell) => '<canvas class="ezscarf" data-who="' + esc(who) + '" data-cell="' + cell + '"></canvas>';
const ezDecks = () => EZ_STOPS.map(x => ezClubBy(x.slug));
/* THE MATCH HEADER (look/mls): b4Score, the one every match shares, with each side's patch as its badge and its code under it. b4Score takes a picture, so a
   founded club's crest goes in as one, and the Euregio XI wear their gold star. b4Page reads the two clubs' glows from it (clubPair decides a clash) */
const ezSvgUrl = svg => "data:image/svg+xml," + encodeURIComponent(svg);
const ezPatchUrl = slug => { try{ return crestURL(slug, "patch", 150, ezLook(slug)) || null; }catch(e){ return null; } };
function ezHeadSide(me){
  if(me.design){ let f = null; try{ f = ezSvgUrl(clubCrestSVG(me.design, 60, { year: false })); }catch(e){} return { name: me.name, short: clubInitials(me.design.name), flag: f, club: me.design }; }
  const slug = ezStop(me.home).slug, L = ezLook(slug);
  return { name: L.name, short: L.code, flag: ezPatchUrl(slug), club: L };
}
function ezHead(me, id, score, label){
  const final = id === "final", L = final ? null : ezLook(ezStop(id).slug);
  const them = final ? { name: EZ_XI, short: "EUR", flag: ezSvgUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#e9b84c" d="M12 2.2l2.9 6.2 6.8.8-5 4.6 1.4 6.7-6.1-3.4-6.1 3.4 1.4-6.7-5-4.6 6.8-.8z"/></svg>'), club: "#e9b84c" }
    : { name: L.name, short: L.code, flag: ezPatchUrl(ezStop(id).slug), club: L };
  try{ return b4Score({ home: ezHeadSide(me), away: them, score, label }); }catch(e){ return ""; }
}
function ezAwayHTML(){
  const s = ezStore(), me = ezSide(s), wins = ezWinsOf(s, me), home = ezStop(me.home), st = ezStates(me.home, wins), id = EZ_STOP, t = st[id], w = wins[id], final = id === "final", x = ezStop(id), left = ezLeft(s, dayKey()), play = ezPlayable(st, id);
  const name = final ? EZ_XI : ezLook(x.slug).name, n = ezWon(me.home, wins);
  const total = final ? ezDecks().reduce((a, c) => a + ezOnCount(c.slug), 0) : ezOnCount(x.slug);
  const line = !play ? (w ? "You won here on " + ezDateLong(w.t) + ". Every ground can be played again once the whole road is won." : "Win a ground next to " + x.city + " first.") : !left ? "That’s today’s two games. Two more at midnight." : "First to three, or ninety minutes and then penalties. Two games a day, win or lose.";
  /* the MLS match preview (look/mls): both sides in the shared match header, its band in their two glows; before kick-off the pill is how good they are, a
     ground already won shows how it went */
  const head = w ? ezHead(me, id, [w.m, w.o], "Won" + (w.p ? " · " + w.p[0] + "–" + w.p[1] + " on penalties" : "")) : ezHead(me, id, ["", ""], (typeof AI_NAME !== "undefined" && AI_NAME[ezLevelOf(me.home, id)]) || "Away day");
  return b4Page({ title: final ? "The final" : "Away day", ctx: w ? "Won already" : final ? "Three-Country Point" : "Stop " + Math.min(n + 1, ezTotal()) + " of " + ezTotal(), back: "ezBack()", cls: "ezpage ezaway", score: head, rules: ["pitch", "ezaway"], body:
    b4SbNames({ name: me.name, sub: "Home in " + home.city }, { name, sub: final ? "Vaals" : x.city }) +
    '<div class="ezscarfrow">' + ezScarfBand(final ? "final" : x.slug, 4) + '</div>' +
    '<div class="ezfacts">' + ezFact("Ground", x.ground) + ezFact("The road", ezKm(home, x) + " km from home") + ezFact("The questions", nf(total) + (final ? " from the whole region" : ", all on " + name)) + ezFact("Take home", final ? "The Euregio League trophy" : "Their scarf, for your Locker") + '</div>' +
    '<p class="ezline">' + esc(line) + '</p>' + (play ? '<div class="ezleft on' + (left ? "" : " none") + '">' + esc(ezLeftSay(left)) + '</div>' : "") +
    (play && left ? b4Btn(EZ_BUSY ? "One moment…" : "Kick off", "ezKick()", "gold") : play ? '<button class="b4btn gold" disabled>Back at midnight</button>' : b4Btn("Back to the map", "ezBack()", "gold")) });
}
const ezDateLong = t => { try{ return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long" }); }catch(e){ return "the day"; } };
/* a scarf is knitted once the canvas is on the page: their real one, or the Euregio's own in gold for the final */
function ezPaint(st){
  if(typeof Crests === "undefined" || !st.querySelectorAll) return;
  st.querySelectorAll("canvas.ezscarf").forEach(c => { try{
    const who = c.getAttribute("data-who"), L = who === "final" ? { name: EZ_XI, code: "EUR", c1: "#e9b84c", c2: "#123D24", p: "plain" } : ezLook(who);
    const cell = +c.getAttribute("data-cell") || 4, room = (c.parentNode && c.parentNode.clientWidth) || 0;
    Crests.scarf(c, L, { cell });
    if(room && c.width > room && (cell < 4 || L.name.length > EZ_SCARF_CROP)){ c.style.width = room + "px"; c.style.height = "auto"; }
  }catch(e){} });
}

/* ---------- kick off ---------- */
/* THE QUESTIONS AND THE SIDES FIRST. A deck comes down the quiz's way (ezLoad) and goes where the pitch looks for it; the final's is every deck on the road */
function ezKick(){
  audio();
  const id = EZ_STOP, final = id === "final", list = final ? ezDecks() : [ezClubBy(ezStop(id).slug)], s = ezStore(), me = ezSide(s);
  if(EZ_BUSY || !ezPlayable(ezStates(me.home, ezWinsOf(s, me)), id) || !ezLeft(s, dayKey())) return render();
  const ready = () => list.every(c => EZ_DECKS[c.slug]) && TEAMS[EZ_POOL];
  needPool(EZ_POOL);
  if(!ready()){
    EZ_BUSY = true; render();
    let n = 0;
    const wait = () => { if(TEAMS[EZ_POOL] || ++n > 40) return ezKickNow(id, ready()); setTimeout(wait, 100); };
    return ezLoad(list).then(wait);
  }
  ezKickNow(id, true);
}
function ezKickNow(id, ok){
  EZ_BUSY = false;
  if(!ok){ render(); return toast("That didn’t load. Try again in a moment.", true); }
  b4Explain("pitch", () => {
    const final = id === "final", x = ezStop(id), me = ezSide(), T = TEAMS[EZ_POOL], opp = final ? EZ_XI : ezTeamOf(id), mine = ezSideKey(me, opp), level = setupAiLevel;
    if(final){
      T[EZ_XI] = ezEleven(T, ezOthers(me.home).map(ezTeamOf));
      const D = {}, seen = new Set();
      for(const t of EZ_TIERS){ D[t] = []; for(const c of ezDecks()) for(const r of ((ezOnClub(c.slug, EZ_DECKS[c.slug]) || {})[t] || [])){ const q = ezAns(r.q); if(!seen.has(q) && !r.x){ seen.add(q); D[t].push(r); } } }
      DECKS[EZ_ALL + "-mc"] = D;
    }else{
      DECKS["club-" + x.slug + "-mc"] = DECKS["club-" + x.slug + "-mc"] || EZ_DECKS[x.slug];
      DECKS["ezq-" + x.slug + "-mc"] = ezOnClub(x.slug, EZ_DECKS[x.slug] || DECKS["club-" + x.slug + "-mc"]);
      /* the kept deck counts for XP where the club's own deck does (Genk's questions are Belgian football): topicOf reads the deck's id */
      try{ const tk = topicKey("club-" + x.slug); if(tk) TOPIC_OF["ezq-" + x.slug] = tk; }catch(e){}
    }
    ezCodes(T);
    closeSheet();
    EZ_VIEW = null;
    /* starting a match saves it before it can be marked as ours (save knows S.ez only from here on), so the match that was parked goes back where it was */
    let parked = null; try{ parked = localStorage.getItem(SAVE_KEY); }catch(e){}
    b4Go("classic", "pitch", { level: ezLevelOf(me.home, id), src: "own" });
    setupAiLevel = level;
    if(!S || !isPitch(S.play)){ EZ_VIEW = "away"; render(); return toast("That didn’t load. Try again in a moment.", true); }
    S.mc = true; S.qdeck = final ? EZ_ALL : "ezq-" + x.slug; S.pool = EZ_POOL; S.lockPool = true;
    S.ez = { stop: id, scarf: final ? null : opp, as: me.as, name: me.name };
    try{ if(parked != null) localStorage.setItem(SAVE_KEY, parked); else clearSave(); }catch(e){}
    const H = h2();
    H.teams = [mine, opp];
    H.tossed = true; H.coin = "heads"; H.call = "heads"; H.who = 0; H.at = 0;
    b4Step = null;
    try{ tlmEvent("euregio_kick", { stop: id }); }catch(e){}
    h2KickOff();
  });
}
/* LEAVING BEFORE HALF TIME USES NOTHING: no game is written, and there is no parked match to come back to, so it asks first. AFTER HALF TIME it's a defeat
   and one of the day's games (ezWalkOff): "two games a day, win or lose" was a loss anybody could dodge by leaving at 0-1 */
const ezPastHalf = () => !!(S && S.h2h && (S.h2h.min | 0) >= (typeof H2_MINUTES !== "undefined" ? H2_MINUTES : 90) / 2);
function ezAskMatchLeave(){
  audio();
  ezClockHold();
  sheet('<h2>Leave the match?</h2><p>' + (S && S.ezd ? "The derby ends here and counts for neither of you."
    : ezPastHalf() ? "It’s past half time, so leaving counts as a defeat and uses one of today’s games."
    : "It won’t count, and it won’t use up a game. After half time, leaving counts as a defeat.") + '</p>' +
    '<button class="b4btn gold" onclick="ezKeepGoing()">Keep going</button><button class="b4btn quiet" onclick="ezMatchLeave()">Leave</button>');
}
/* THE CLOCK HOLDS while the sheet is open: what was left goes back on when it closes, by Keep going or any other way (a sheet can be swiped away) */
let EZ_HELD = null, EZ_HELD_T = null;
function ezClockHold(){
  clearInterval(EZ_HELD_T); EZ_HELD_T = null; EZ_HELD = null;
  try{ if(T.raf){ cancelAnimationFrame(T.raf); T.raf = null; EZ_HELD = Math.max(0, T.deadline - performance.now()); } }catch(e){}
  if(EZ_HELD == null) return;
  EZ_HELD_T = setInterval(() => { let open = false; try{ open = document.querySelector("#overlay").classList.contains("show"); }catch(e){} if(!open) ezClockGo(); }, 250);
}
function ezClockGo(){
  clearInterval(EZ_HELD_T); EZ_HELD_T = null;
  const left = EZ_HELD; EZ_HELD = null;
  if(left == null || !S || !T.onDone) return;
  try{ T.deadline = performance.now() + left; T.raf = requestAnimationFrame(tickTimer); }catch(e){}
}
function ezKeepGoing(){ closeSheet(); ezClockGo(); }
function ezMatchLeave(){
  closeSheet(); clearInterval(EZ_HELD_T); EZ_HELD_T = null; EZ_HELD = null; stopTimer();
  if(S && S.ez && ezPastHalf()) return ezWalkOff();
  const derby = !!(S && S.ezd);
  S = null; EZ_VIEW = derby ? "derby" : "map";
  render();
}
/* WALKED OFF: 0-3, or the score on the pitch if it was worse, as football awards it. Written, reported and logged like any defeat, and its page says so */
function ezWalkOff(){
  const z = S.ez, id = z.stop, gf = S.players[0].score | 0, ga = S.players[1].score | 0, worse = ga - gf >= 3, f = worse ? gf : 0, a = worse ? ga : 3;
  const s = ezStore(), game = ezResult(s, z.as, id, z.name, f, a, null, Date.now(), dayKey()), they = id === "final" ? EZ_XI : ezLook(ezStop(id).slug).name;
  ezSave(s);
  ezReport(game);
  try{ playLog({ id: "m-" + (S.mid || playId()), game: "euregio", xp: 0, score: f, result: "L", label: "Walked off, lost " + f + "–" + a + " v " + they }); }catch(e){}
  S = null;
  EZL = { id, gf: f, ga: a, pens: null, off: true, line: z.name + " " + f + "–" + a + " " + they };
  EZ_VIEW = "lost"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
/* FULL TIME, from endGame, with the match still in S. Win or lose it's one of the day's two; a win writes the ground and gets its page, a loss goes back to the map. The
   XP, the scarf and the rest are the match's own, done by now (recordMatch). What's still queued (a rank, a title) comes up on the way back to the map */
function ezFullTime(){
  const z = S && S.ez;
  if(!z) return;
  const gf = S.players[0].score, ga = S.players[1].score, pens = S.pens || null, id = z.stop, final = id === "final", x = ezStop(id);
  const s = ezStore(), first = !((s.roads || {})[z.as] || {})[id], game = ezResult(s, z.as, id, z.name, gf, ga, pens, Date.now(), dayKey()), they = final ? EZ_XI : ezLook(x.slug).name;
  ezSave(s);
  ezReport(game);
  /* Your games (index.html, playLog): the away day, once (the match's id), with the XP its full time gave (progMatchEnd's
     summary) and the trophy's when the final brings the first one */
  const sum = S.progSum || {}, mid = S.mid, more = S.playBonus | 0, had = !!(progLoad().trophies || {})["euregio:league"];
  if(game.win && final && first){
    const t = progTrophy("euregio", "league", "Euregio League", "gold"), p = progLoad();
    p.moments.push({ kind: "trophy", name: "Euregio League", sub: "The whole road, and the Euregio XI. It’s in your Locker.", metal: t.metal, shape: t.shape });
    progSave(p);
  }
  S = null; EZD = null;
  const line = z.name + " " + gf + "–" + ga + " " + they;
  try{ const bonus = !had && (progLoad().trophies || {})["euregio:league"] ? XP.trophy : 0;
    playLog({ id: "m-" + (mid || playId()), game: "euregio", xp: (+sum.xp || 0) + more + bonus, score: gf, result: game.win ? "W" : "L",
      label: (game.win ? "Won " : "Lost ") + gf + "–" + ga + (pens ? " (" + pens[0] + "–" + pens[1] + " pens)" : "") + " v " + they }); }catch(e){}
  if(!game.win){
    EZL = { id, gf, ga, pens, line: line + (pens ? " (" + pens[0] + "–" + pens[1] + " pens)" : "") };
    ezMoments();   // on the way back to the map, never over the defeat
    EZ_VIEW = "lost"; render();
    try{ window.scrollTo(0, 0); }catch(e){}
    return;
  }
  EZW = { id, line: line + (pens ? " (" + pens[0] + "–" + pens[1] + " pens)" : ""), gf, ga, pens };
  ezMoments();
  EZ_VIEW = "won"; render();
  try{ window.scrollTo(0, 0); celebrate(3, { type: "matchWon" }); }catch(e){}
}
/* what the full time queued (a rank, a title, the trophy) comes up on the map, the next calm screen (index.html, popsMaybe) */
function ezMoments(){ try{ progMomentsLater(); }catch(e){} }
function ezWonHTML(){
  if(EZW.id === "final") return ezChampHTML();
  const W = EZW, id = W.id, final = id === "final", x = ezStop(id), s = ezStore(), me = ezSide(s), wins = ezWinsOf(s, me), st = ezStates(me.home, wins), home = ezStop(me.home);
  /* the road just won: from the nearest ground of yours next to it */
  const next = EZ_ROADS.concat([EZ_LAST]).flatMap(([a, b]) => a === id ? [b] : b === id ? [a] : []).map(ezStop).filter(n => st[n.id] === "home" || st[n.id] === "won").sort((a, b) => ezKm(a, x) - ezKm(b, x));
  let w = 390; try{ w = Math.min(window.innerWidth || w, 560); }catch(e){}
  const V = ezZoom(w - 32, 300, next[0] || home, x);
  /* the result in the match header (look/mls): this game's score, or the one the road keeps when the page has nothing else */
  const r = W.gf != null ? { m: W.gf, o: W.ga, p: W.pens } : wins[id] || null, pens = r && r.p ? " · " + r.p[0] + "–" + r.p[1] + " on penalties" : "";
  return b4Page({ title: (final ? "The Euregio" : x.city) + " is yours", ctx: W.line, back: "ezBack()", cls: "ezpage ezwon", score: r ? ezHead(me, id, [r.m, r.o], "Full time" + pens) : "", body:
    '<div class="ezcard">' + ezMapHTML(V, st, wins, { cls: "zoom", patch: 50, noSoon: true, labels: EZ_PLACES.slice(0, 3) }) + '</div>' +
    (final ? '<div class="ezgift"><span class="ezbigstar">' + EZ_STAR + '</span><b>The Euregio League trophy is in your Locker</b></div>'
      : '<div class="ezgift">' + ezScarfBand(x.slug, 2) + '<b>Their scarf is in your Locker</b></div>') +
    b4Btn("Back to the map", "ezBack()", "gold") });
}

/* THE FINAL WON (fix round): the trophy in gold, big, and the whole road under it, every ground with its score. It was a cropped map and a plain white star */
function ezChampHTML(){
  const W = EZW, s = ezStore(), me = ezSide(s), wins = ezWinsOf(s, me), home = ezStop(me.home);
  const r = W.gf != null ? { m: W.gf, o: W.ga, p: W.pens } : wins.final || null, pens = r && r.p ? " · " + r.p[0] + "–" + r.p[1] + " on penalties" : "";
  const road = ezOthers(me.home).map(ezStop).sort((a, b) => ezKm(home, a) - ezKm(home, b)).map(x => { const w = wins[x.id];
    return '<div class="ezroadc" style="' + ezGlowCss(ezCol(x.slug)) + '">' + ezPatch(x.slug, 30) + '<span><b>' + esc(x.short || x.city) + '</b><i>' + (w ? esc(ezScore(w)) : "") + '</i></span></div>'; }).join("");
  let cup = ""; try{ cup = trophySVG("star", "gold", 120); }catch(e){ cup = '<span class="ezbigstar">' + EZ_STAR + '</span>'; }
  return b4Page({ title: "Champions", ctx: "Euregio League", back: "ezBack()", cls: "ezpage ezwon ezchamp", score: r ? ezHead(me, "final", [r.m, r.o], "Full time" + pens) : "", body:
    '<div class="ezcup"><span class="ezcupart">' + cup + '</span><b>The Euregio League</b><i>' + esc(me.name) + ' won all twelve away days and beat the Euregio XI at the Three-Country Point. The trophy is in your Locker.</i></div>' +
    '<div class="b6hdr ezh">Your road</div><div class="ezroad">' + road + '</div>' +
    b4Btn("Back to the map", "ezBack()", "gold") + b4Btn("Home", "ezClose()", "quiet") });
}
/* A LOSS GETS A PAGE (fix round): who held on, the score, the grounds still open nearest first, and the same ground again while there's a game left today */
let EZL = null;
function ezLostHTML(){
  const L = EZL, id = L.id, final = id === "final", x = ezStop(id), s = ezStore(), me = ezSide(s), wins = ezWinsOf(s, me), st = ezStates(me.home, wins), left = ezLeft(s, dayKey()), home = ezStop(me.home);
  const they = final ? EZ_XI : ezLook(x.slug).name, open = EZ_STOPS.filter(o => o.id !== id && ezPlayable(st, o.id)).sort((a, b) => ezKm(home, a) - ezKm(home, b)).slice(0, 3);
  const pens = L.pens ? " · " + L.pens[0] + "–" + L.pens[1] + " on penalties" : "";
  const row = o => '<button class="ezpick" style="' + ezGlowCss(ezCol(o.slug)) + '" onclick="ezOpen(\'' + o.id + '\')">' + ezPatch(o.slug, 34) + '<span class="m"><b>' + esc(ezLook(o.slug).name) + '</b><small>' + esc(o.ground + ", " + o.city + " · " + ezKm(home, o) + " km") + '</small></span></button>';
  const sub = L.off ? "You walked off after half time, so it counts as a defeat, " + L.gf + "–" + L.ga + "."
    : L.pens ? (final ? "The Euregio XI" : they) + " won it on penalties after " + L.gf + "–" + L.ga + " at " + x.ground + "."
    : (final ? "The Euregio XI" : they) + " won it " + L.ga + "–" + L.gf + " at " + x.ground + ".";
  return b4Page({ title: L.off ? "You walked off" : (final ? "The XI" : ezShort(they)) + " held on", ctx: final ? "The final" : "Away day", back: "ezBack()", cls: "ezpage ezlost", score: ezHead(me, id, [L.gf, L.ga], (L.off ? "Forfeit" : "Full time") + pens), body:
    '<p class="ezline">' + esc(sub + " " + (left ? ezLeftSay(left) + "." : "That’s today’s two games. Two more at midnight.")) + '</p>' +
    (open.length ? '<div class="b6hdr ezh">Try another ground</div><div class="ezpicks">' + open.map(row).join("") + '</div>' : "") +
    '<div class="pgbtns">' + (left ? b4Btn("Play again", "ezOpen(\'" + id + "\')", "gold") : '<button class="b4btn gold" disabled>Back at midnight</button>') + b4Btn("Home", "ezClose()", "quiet") + '</div>' });
}

/* ---------- THE LOCAL DERBY (fix round, 4 Dec 2026) ----------
   Two of you on one phone, two clubs off the map, one Matchday: first to three or ninety minutes, then penalties, Matchday's friend mode with the phone going across
   after every attack. The questions are both clubs', each deck kept to its own club (ezOnClub), so each of you is asked about one of the two. Nothing on the road moves
   and it uses none of the day's games. Who's playing is the party's two names (the same two as Derby Duel); Together's control is Derby Duel's seats ("derby"), and the
   result goes on a league's table as any Matchday against a friend does (S.tg, tgMatch). The record between two names is s.derby */
const EZ_DERBY = "euregio-derby";
let EZDB = null, EZDR = null;
const ezDerbyNames = () => { const raw = partyRaw().names || []; return [0, 1].map(i => String(raw[i] || "").trim().slice(0, 16) || "Player " + (i + 1)); };
const ezDerbyKey = names => names.map(n => String(n).trim().toLowerCase()).sort().join("|");
function ezDerbyOpen(){
  audio();
  if(!EZDB){ const me = ezSide(); EZDB = { at: me.design ? 0 : 1, picks: [me.design ? null : ezStop(me.home).slug, null] }; }
  EZ_VIEW = "derby"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function ezDerbyName(i, v){ setPartyName(i, v); render(); }
function ezDerbySeat(i){ audio(); EZDB.at = i ? 1 : 0; render(); }
/* a club tapped goes to whoever's turn it is, then the turn goes to the one without */
function ezDerbyPick(slug){
  audio();
  const D = EZDB, o = 1 - D.at;
  if(D.picks[o] === slug) return toast(ezLook(slug).name + " is " + ezDerbyNames()[o] + "’s.", true);
  D.picks[D.at] = slug;
  if(!D.picks[o]) D.at = o;
  try{ haptic("select"); }catch(e){}
  render();
}
function ezDerbyRec(names){ const r = (ezStore().derby || {})[ezDerbyKey(names)]; return r && r.w ? r : null; }
function ezDerbyRecSay(names){
  const r = ezDerbyRec(names);
  if(!r) return "";
  const of = n => r.w[r.n.map(x => String(x).toLowerCase()).indexOf(String(n).toLowerCase())] | 0;
  return "Between you: " + names[0] + " " + of(names[0]) + ", " + names[1] + " " + of(names[1]) + (r.d ? ", " + r.d + " level" : "") + ".";
}
function ezDerbyHTML(){
  const D = EZDB, names = ezDerbyNames(), raw = partyRaw().names || [], ready = !!(D.picks[0] && D.picks[1]);
  const seat = i => '<button class="ezdseat' + (D.at === i ? " on" : "") + '" aria-pressed="' + (D.at === i) + '" onclick="ezDerbySeat(' + i + ')">' + (D.picks[i] ? ezPatch(D.picks[i], 30) : '<span class="ezdnone" aria-hidden="true"></span>') +
    '<span class="m"><b>' + esc(names[i]) + '</b><small>' + esc(D.picks[i] ? ezLook(D.picks[i]).name : D.at === i ? "Tap a club below" : "No club yet") + '</small></span></button>';
  const club = x => { const who = D.picks.indexOf(x.slug);
    return '<button class="ezdclub' + (who > -1 ? " on" : "") + '" style="' + ezGlowCss(ezCol(x.slug)) + '" onclick="ezDerbyPick(\'' + x.slug + '\')"' + (who > -1 ? ' aria-pressed="true"' : "") + '>' + ezPatch(x.slug, 30) +
      '<span class="m"><b>' + esc(ezLook(x.slug).name) + '</b><small>' + esc(who > -1 ? names[who] : x.city) + '</small></span></button>'; };
  const rec = ready ? ezDerbyRecSay(names) : "";
  return b4Page({ title: "Local derby", ctx: "Two of you, one phone", back: "ezBack()", cls: "ezpage ezderby", rules: "ezderby", body:
    '<p class="ezline">Two clubs from the map and one match on this phone. Every question is about one of the two clubs. First to three, or ninety minutes and then penalties. It doesn’t use a game.</p>' +
    tgCtlHTML("derby") +
    '<div class="b6hdr ezh">Who’s playing</div><div class="partynames">' + [0, 1].map(i => '<input class="partyname" maxlength="16" placeholder="Player ' + (i + 1) + '" aria-label="Player ' + (i + 1) + '" value="' +
      esc(String(raw[i] || "")) + '" onchange="ezDerbyName(' + i + ',this.value)">').join("") + '</div>' +
    '<div class="ezdseats" role="group" aria-label="Whose turn to pick">' + seat(0) + '<span class="ezdvs" aria-hidden="true">v</span>' + seat(1) + '</div>' +
    (ready ? (rec ? '<p class="ezline">' + esc(rec) + '</p>' : "") + b4Btn(EZ_BUSY ? "One moment…" : "Kick off", "ezDerbyGo()", "gold") : '<p class="ezline ezdturn"><b>' + esc(names[D.at]) + ', tap your club.</b></p>') +
    '<div class="b6hdr ezh">The clubs</div><div class="ezdclubs">' + EZ_STOPS.map(club).join("") + '</div>' });
}
/* both clubs' questions and the sides, then the phone goes to the one who kicks off */
function ezDerbyGo(){
  audio();
  const D = EZDB;
  if(EZ_BUSY || !D || !D.picks[0] || !D.picks[1]) return render();
  const list = D.picks.map(ezClubBy), ready = () => list.every(c => EZ_DECKS[c.slug]) && TEAMS[EZ_POOL];
  needPool(EZ_POOL);
  const cover = ok => { EZ_BUSY = false; if(!ok){ render(); return toast("That didn’t load. Try again in a moment.", true); } EZ_VIEW = "dcover"; render(); try{ window.scrollTo(0, 0); }catch(e){} };
  if(ready()) return cover(true);
  EZ_BUSY = true; render();
  let n = 0;
  const wait = () => { if(TEAMS[EZ_POOL] || ++n > 40) return cover(ready()); setTimeout(wait, 100); };
  return ezLoad(list).then(wait);
}
function ezDerbyCoverHTML(){
  const D = EZDB, names = ezDerbyNames(), a = ezLook(D.picks[0]).name, b = ezLook(D.picks[1]).name;
  return b4Page({ title: "Local derby", ctx: a + " v " + b, back: "ezBack()", cls: "ezpage ezderby ezdcover", body:
    '<div class="ezdcov">' + b4Q("Give the phone to " + esc(names[0]), esc(names[0] + " calls the toss for " + a + ", and the phone goes across after every attack. " + names[1] + ", no peeking.")) +
    '<div class="ezdpair">' + ezPatch(D.picks[0], 56) + '<span>v</span>' + ezPatch(D.picks[1], 56) + '</div>' +
    b4Btn("I’m " + esc(names[0]) + " · kick off", "ezDerbyKick()", "gold") + '</div>' });
}
function ezDerbyKick(){
  audio();
  const D = EZDB, T = TEAMS[EZ_POOL], names = ezDerbyNames();
  if(!D || !D.picks[0] || !D.picks[1] || !T) return render();
  const ca = ezClubBy(D.picks[0]), cb = ezClubBy(D.picks[1]), deck = {}, seen = new Set();
  for(const t of EZ_TIERS){ deck[t] = []; for(const c of [ca, cb]) for(const r of ((ezOnClub(c.slug, EZ_DECKS[c.slug]) || {})[t] || [])){ const q = ezAns(r.q); if(!seen.has(q) && !r.x){ seen.add(q); deck[t].push(r); } } }
  DECKS[EZ_DERBY + "-mc"] = deck;
  ezCodes(T);
  closeSheet();
  EZ_VIEW = null;
  /* as an away day: starting a match parks it before it's marked as ours, so a match that was parked goes back where it was */
  let parked = null; try{ parked = localStorage.getItem(SAVE_KEY); }catch(e){}
  b4Go("classic", "pitch", { mate: true, src: "own" });
  if(!S || !isPitch(S.play)){ EZ_VIEW = "derby"; render(); return toast("That didn’t load. Try again in a moment.", true); }
  S.players[0].name = names[0]; S.players[1].name = names[1]; S.players[1].ai = null;
  S.mc = true; S.qdeck = EZ_DERBY; S.pool = EZ_POOL; S.lockPool = true;
  S.ezd = { a: ca.slug, b: cb.slug };
  try{ if(parked != null) localStorage.setItem(SAVE_KEY, parked); else clearSave(); }catch(e){}
  try{ S.tg = tgTake("derby", names); }catch(e){ S.tg = null; }
  const H = h2();
  H.teams = [ca.team, cb.team];
  b4Step = null;
  try{ tlmEvent("euregio_derby", { a: ca.slug, b: cb.slug }); }catch(e){}
  /* the toss is Matchday's own, called by the first of you: from there the match hands the phone over itself */
  S.phase = "h_toss";
  render();
}
/* FULL TIME, from endGame (S.ezd) once the match is filed (recordMatch: the owner's XP for seat 1, Together). A winner, or a level score shared */
function ezDerbyFullTime(){
  const z = S && S.ezd;
  if(!z) return;
  const names = S.players.map(p => p.name), gf = S.players[0].score, ga = S.players[1].score, pens = S.pens || null;
  const w = gf > ga ? 0 : gf < ga ? 1 : pens ? (pens[0] > pens[1] ? 0 : pens[1] > pens[0] ? 1 : -1) : -1;
  const s = ezStore(), k = ezDerbyKey(names), d = s.derby = s.derby || {}, r = d[k] = d[k] || { n: names.slice(), w: [0, 0], d: 0 };
  if(w < 0) r.d++; else r.w[r.n.map(x => String(x).toLowerCase()).indexOf(String(names[w]).toLowerCase())]++;
  ezSave(s);
  /* what seat 1 (the phone's owner) earned, as Your games has it: the match and anything won on it */
  let xp = 0; try{ const p = progSumNow(); xp = p && !S.noXp ? (+p.xp || 0) + (S.playBonus | 0) : 0; }catch(e){}
  EZDR = { a: z.a, b: z.b, names, gf, ga, pens, w, xp };
  S = null;   // never parked (save), so a match parked before the derby is still there
  EZ_VIEW = "dft"; render();
  try{ window.scrollTo(0, 0); if(w > -1) celebrate(3, { type: "matchWon" }); }catch(e){}
}
function ezDerbyFtHTML(){
  const R = EZDR, la = ezLook(R.a), lb = ezLook(R.b), pens = R.pens ? " · " + R.pens[0] + "–" + R.pens[1] + " on penalties" : "";
  let head = ""; try{ head = b4Score({ home: { name: la.name, short: la.code, flag: ezPatchUrl(R.a), club: la }, away: { name: lb.name, short: lb.code, flag: ezPatchUrl(R.b), club: lb }, score: [R.gf, R.ga], label: "Full time" + pens }); }catch(e){}
  const rows = [0, 1].map(i => ({ i, name: R.names[i], club: i ? lb.name : la.name, slug: i ? R.b : R.a, goals: i ? R.ga : R.gf, place: R.w < 0 ? 1 : R.w === i ? 1 : 2 })).sort((a, b) => a.place - b.place || a.i - b.i);
  const say = R.w < 0 ? "All square" : R.names[R.w] + " wins" + (R.pens ? " on penalties" : "");
  return b4Page({ title: "Full time", ctx: "Local derby", back: "ezBack()", cls: "ezpage ezderby ezdft", score: head, body:
    b4Q(esc(say), esc(ezDerbyRecSay(R.names))) + ezXpLine({ xp: R.xp, party: true, names: R.names }) +
    '<div class="ezdrows" role="list" aria-label="Full time">' + rows.map(r => '<div class="ezdrow' + (R.w === r.i ? " w" : "") + '" role="listitem"><span class="pos">' + r.place + '</span>' + ezPatch(r.slug, 28) +
      '<span class="m"><b>' + esc(r.name) + '</b><small>' + esc(r.club) + '</small></span><span class="g">' + r.goals + (R.pens ? ' <small>(' + R.pens[r.i] + ')</small>' : "") + '</span></div>').join("") + '</div>' +
    '<div class="pgbtns">' + b4Btn("Play again", "ezDerbyAgain()", "gold") + b4Btn("Home", "ezClose()", "quiet") + '</div>' });
}
/* the same two names and the same two clubs, straight to the cover */
function ezDerbyAgain(){
  audio();
  const R = EZDB && EZDR ? EZDR : null;
  if(R) EZDB.picks = [R.a, R.b];
  EZDR = null;
  ezDerbyGo();
}

/* ---------- the friends' table: a game goes out ---------- */
/* AN ID IS MADE ON THE PHONE AND KEPT, so a retry carries the same one and the server counts it once. crypto.randomUUID is only there on https and localhost, so
   an http page takes the same random bytes another way */
const ezUuidOf = b => { const x = Array.from(b); x[6] = (x[6] & 15) | 64; x[8] = (x[8] & 63) | 128; const h = x.map(n => n.toString(16).padStart(2, "0")).join(""); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20); };
function ezGameId(){
  try{ if(crypto.randomUUID) return crypto.randomUUID(); }catch(e){}
  const b = new Uint8Array(16);
  try{ crypto.getRandomValues(b); }catch(e){ for(let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); }
  return ezUuidOf(b);
}
/* an id from before ids were uuids becomes the same uuid on every phone, so the cloud save still sees one game */
function ezUuidFrom(old){
  const b = []; let h = 2166136261;
  for(let i = 0; i < 16; i++){ for(const ch of old + ":" + i) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; b.push(h & 255); }
  return ezUuidOf(b);
}
function ezMigrate(s){
  let moved = false;
  const seen = new Set(), list = [];
  for(const g of s.games || []){
    const id = EZ_UUID.test(g.id) ? g.id : ezUuidFrom(String(g.id));
    if(id !== g.id || seen.has(id)) moved = true;
    if(!seen.has(id)){ seen.add(id); list.push(id === g.id ? g : Object.assign({}, g, { id })); }
  }
  if(moved) s.games = list;
  return moved;
}
/* what eg_report takes: whole goals from 0 to 9 and a boolean win, which on a level score is who took the penalties */
const ezGoals = n => Math.max(0, Math.min(9, Math.round(+n) || 0));
const ezWire = g => ({ id: g.id, day: g.day, stop: g.stop, club: String(g.club || "").trim().slice(0, 40), gf: ezGoals(g.gf), ga: ezGoals(g.ga), win: !!g.win });
const ezDayOf = k => new Date(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100);
const ezDaysApart = (a, b) => Math.round((ezDayOf(b) - ezDayOf(a)) / 864e5);
/* the server takes yesterday, today and tomorrow by its own date, so past two days a game can only come back bad_day. A small queue, newest kept */
const ezOutKeep = (list, day) => list.filter(g => ezDaysApart(g.day, day) <= 2).slice(-EZ_OUT_MAX);
/* what a server without 021 answers: PostgREST's "no such function" */
const ezNoFn = e => !!e && (e.code === "PGRST202" || e.status === 404 || /could not find the function/i.test(String(e.message || "")));
/* THE ONE PLACE A FINISHED GAME LEAVES THE PHONE. It goes on the queue first and is sent from there, so a game is never lost to a bad moment */
function ezReport(game){
  try{ tlmEvent("euregio_done", { stop: game.stop, won: game.win ? 1 : 0 }); }catch(e){}
  const s = ezStore();
  s.out = ezOutKeep((s.out || []).concat([ezWire(game)]), game.day);
  ezSave(s);
  return ezFlush(true);
}
/* THE QUEUE, oldest first. A network error, a server without 021, slow_down and not_signed_in keep the game for later, quietly. An answer in any other form takes it off
   the queue: {ok: true} and {already: true} because it's in, and every other code because it's final. That is the queue and not the phone: a game the server won't have stays
   in s.games and in the player's two a day, and the server's left and day_full never change that count. A guest (an anonymous account) is asked about first: what a guest
   does stays on the phone unless they're in a league, which is what the privacy page promises, so with no league nothing is sent at all */
async function ezFlush(now){
  if(EZ_FLUSHING || (!now && Date.now() < EZ_HOLD)) return;
  const first = ezStore(), kept = ezOutKeep(first.out || [], dayKey());
  if((first.out || []).length !== kept.length){ first.out = kept; ezSave(first); }
  if(!kept.length) return;
  let a = null, sb = null; try{ a = acct(); sb = sbClient(); }catch(e){}
  if(!a || !a.signedIn || !sb || !sb.rpc) return;
  try{ if(navigator.onLine === false) return; }catch(e){}
  const hold = ms => { EZ_HOLD = Date.now() + ms; };
  EZ_FLUSHING = true;
  try{
    if(a.anon){
      const r = await sb.rpc("pl_my_leagues");
      if(r.error || !r.data){ hold(EZ_HOLD_MS); return; }
      if(!(r.data.leagues || []).length){ const s = ezStore(); s.out = []; ezSave(s); return; }
    }
    for(let n = 0; n < EZ_OUT_MAX + 4; n++){
      const g = (ezStore().out || [])[0];
      if(!g) break;
      const r = await sb.rpc("eg_report", { p: g }), d = r.data;
      if(r.error || !d || typeof d.ok !== "boolean"){ hold(ezNoFn(r.error) ? EZ_SLOW_MS : EZ_HOLD_MS); break; }
      if(!d.ok && EZ_RETRY.includes(d.code)){ hold(d.code === "slow_down" ? EZ_SLOW_MS : EZ_HOLD_MS); break; }
      const s = ezStore(); s.out = (s.out || []).filter(x => x.id !== g.id); ezSave(s);
    }
  }catch(e){ hold(EZ_HOLD_MS); }
  finally{ EZ_FLUSHING = false; }
}

/* ---------- the friends' table: the screen ---------- */
const ezGd = n => n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0";
/* a shield as a league row draws it (clCrest in pl.js, which may not be here yet): the member's own club, or their initials */
function ezRowCrest(r, px){
  if(r && r.club){ try{ return clubCrestSVG(r.club, px, { mini: true }); }catch(e){} }
  const n = String((r && r.display_name) || "").replace(/[^A-Za-z0-9 ]/g, "").trim().split(/\s+/).map(w => w[0] || "").join("").slice(0, 2).toUpperCase() || "?";
  return '<span class="ezinit" style="width:' + px + 'px;height:' + px + 'px;font-size:' + Math.round(px * .4) + 'px">' + esc(n) + '</span>';
}
/* a dot per ground won, in each ground's colour, then the ones still to win; a star for the final. A player who has played as two clubs can have all thirteen */
function ezDots(stops){
  const got = Array.isArray(stops) ? stops : [], won = EZ_STOPS.filter(x => got.includes(x.id));
  return '<span class="ezdots" role="img" aria-label="' + won.length + (won.length === 1 ? " ground won" : " grounds won") + '">' +
    won.map(x => '<i style="background:' + ezLook(x.slug).c1 + '"></i>').join("") + '<i class="mt"></i>'.repeat(Math.max(0, ezTotal() - won.length)) + (got.includes("final") ? '<i class="fin"></i>' : "") + '</span>';
}
/* the week starts again on the server's clock, so it's the server's clock that says how long is left */
function ezWeekLeft(d){
  const h = Math.max(0, Math.ceil(((+d.resets_at || 0) - (+d.server_now || 0)) / 36e5));
  return h > 47 ? "New week in " + Math.ceil(h / 24) + " days" : h > 1 ? "New week in " + h + " hours" : "New week within the hour";
}
/* the table (look/mls round 3: MLS's standings, stdHTML in index.html): the place, the member's crest, the name, then
   Pts and sideways P W L GD and the grounds won as dots; the leader in MLS's slate, the foot the wooden spoon, your
   row the quiet white lift. The place is the server's for the tab (a shared place shows "=") */
function ezTableRows(d, tab){
  const n = (r, k) => +((r[tab] || {})[k]) || 0, rows = (d.rows || []).slice().sort((a, b) => n(a, "pos") - n(b, "pos")), tied = {};
  rows.forEach(r => { const p = n(r, "pos"); tied[p] = (tied[p] || 0) + 1; });
  const last = rows.reduce((m, r) => Math.max(m, n(r, "pos")), 0), played = rows.some(r => n(r, "played") > 0);
  const zone = r => !played || last < 2 ? "" : n(r, "pos") === 1 ? "lead" : rows.length >= 3 && n(r, "pos") === last ? "spoon" : "";
  return stdHTML({ label: "The table", key: "ez:" + tab, cls: "ez-std", head: "Club", nameW: 150,
    zones: { lead: { label: "Top of the table", c: "lead", s: 1 }, spoon: { label: "The wooden spoon", c: "spoon", s: 1 } },
    cols: [{ k: "pts", h: "Pts", b: true, w: 50, a: "points" }, { k: "p", h: "P", w: 44, a: "played" }, { k: "w", h: "W", w: 44, a: "won" }, { k: "l", h: "L", w: 44, a: "lost" },
      { k: "gd", h: "GD", w: 52, a: "goal difference" }, { k: "dots", h: "Grounds", w: 150, a: "" }],
    rows: rows.map(r => ({ pos: n(r, "pos") || null, tie: tied[n(r, "pos")] > 1, crest: ezRowCrest(r, 36), name: esc(String(r.display_name || "")), me: !!r.me, zone: zone(r),
      vals: { pts: n(r, "pts"), p: n(r, "played"), w: n(r, "won"), l: n(r, "lost"), gd: ezGd(n(r, "gd")), dots: ezDots((r[tab] || {}).stops) } })) });
}
function ezTableHTML(){
  const T = EZT || {}, s = ezStore(), left = ezLeft(s, dayKey()), d = T.data;
  const page = (ctx, body) => b4Page({ title: "Your league", ctx, back: "ezBack()", cls: "ezpage eztablep", body });
  const count = '<div class="ezleft on' + (left ? "" : " none") + '">' + esc(ezLeftSay(left)) + '</div>';
  const say = (b, t, more) => '<div class="lgempty"><b>' + esc(b) + '</b><span>' + esc(t) + '</span></div>' + (more || "") + count + b4Btn("Back to the map", "ezBack()", "quiet");
  if(T.state === "under16") return page("Euregio League", say("Leagues are for 16 and over", "Your road, your scarves and your two games a day are all yours. Leagues and a public username open up when you turn 16."));
  if(T.state === "age") return page("Euregio League", say("One question first", "Friends and leagues are for players aged 16 and over.", b4Btn("Answer it", "ezTableAge()", "gold")));
  if(T.state === "soon") return page("Euregio League", say("Coming soon", "The table opens shortly. Your road and your games are safe on this phone."));
  if(T.state === "off") return page("Euregio League", say("Not available right now", "Check the connection and try again.", b4Btn("Try again", "ezTableOpen()", "gold")));
  if(T.state === "slow") return page("Euregio League", say("One moment", "That’s a lot of looks at the table. Try again in a while."));
  if(T.state === "none") return page("Euregio League",
    '<div class="b4card dark eztableoffer"><h2>Take on your mates</h2><p>Same twelve grounds, your own road, three points a win. The table lives in a Call It league: start one and share the code, or join theirs.</p>' +
      b4Btn("Start a league", "ezToLeague('new')", "gold") + b4Btn("Join with a code", "ezToLeague('join')", "dark") + '</div>' + count + b4Btn("Back to the map", "ezBack()", "quiet"));
  if(T.state !== "ok" || !d) return page("Euregio League", '<div class="lgskel"></div>');
  const tab = T.tab === "all" ? "all" : "week", leagues = T.leagues || [], name = (d.league && d.league.name) || "Euregio League";
  const seg = (k, t) => '<button aria-pressed="' + (tab === k) + '" onclick="ezTableTab(\'' + k + '\')">' + t + '</button>';
  return page(name,
    (leagues.length > 1 ? '<div class="ezleagues" role="group" aria-label="Your leagues">' + leagues.map(l => '<button class="tapchip" aria-pressed="' + (l.id === T.league) + '" onclick="ezTablePick(\'' + esc(String(l.id)) + '\')">' + esc(String(l.name || "")) + '</button>').join("") + '</div>' : "") +
    '<div class="lgseg lgseg2 ezseg" role="group" aria-label="The table">' + seg("week", "This week") + seg("all", "All time") + '</div>' +
    ezTableRows(d, tab) +
    ((d.rows || []).length < 2 ? '<p class="ezline">Just you so far. Share the code and the table fills up.</p>' : "") +
    stdNotesHTML('<p>Twelve away days, three points a win. Everyone plays the same twelve grounds; a dot is a ground won.' + (tab === "week" ? " " + esc(ezWeekLeft(d)) + "." : "") + '</p>') +
    count + b4Btn("Back to the map", "ezBack()", "quiet"));
}
function ezTableOpen(){
  audio();
  const was = EZT || {};
  EZT = { tab: was.tab || "week", league: was.league || null, leagues: null, data: null, state: "loading" };
  EZ_VIEW = "table"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
  return ezTableLoad(EZT);
}
const ezTableSet = (T, o) => { if(EZT !== T) return; Object.assign(T, o); if(EZ_VIEW === "table") render(); };
/* WHO GETS WHAT: a guest and anyone in no league the offer, an under-16 what leagues show them, and a member the table. Whatever goes wrong here is a calm line and never a toast */
async function ezTableLoad(T){
  let a = null, sb = null; try{ a = acct(); sb = sbClient(); }catch(e){}
  if(!a || !a.signedIn) return ezTableSet(T, { state: "none" });
  if(!a.asked16) return ezTableSet(T, { state: "age" });
  if(!a.ageOk) return ezTableSet(T, { state: "under16" });
  if(!sb || !sb.rpc) return ezTableSet(T, { state: "off" });
  try{
    const r = await sb.rpc("pl_my_leagues");
    if(r.error) return ezTableSet(T, { state: ezNoFn(r.error) ? "soon" : "off" });
    const L = (r.data && r.data.leagues) || [];
    if(!L.length) return ezTableSet(T, { state: "none", leagues: [] });
    T.leagues = L;
    if(!L.some(l => l.id === T.league)) T.league = L[0].id;
    await ezTableRead(T);
  }catch(e){ ezTableSet(T, { state: "off" }); }
}
async function ezTableRead(T){
  const r = await sbClient().rpc("eg_table", { p_league: T.league }), d = r.data;
  if(r.error) return ezTableSet(T, { state: ezNoFn(r.error) ? "soon" : "off" });
  if(!d || !d.ok){
    const c = d && d.code;
    if(c === "slow_down") return ezTableSet(T, { state: "slow" });
    if(c === "not_signed_in") return ezTableSet(T, { state: "none" });
    /* not_member: that league has gone from under us, so ask again which ones are left */
    if(c === "not_member" && !T.again){ T.again = true; T.league = null; return ezTableLoad(T); }
    return ezTableSet(T, { state: "off" });
  }
  ezTableSet(T, { state: "ok", data: d });
}
function ezTableTab(k){ audio(); if(EZT){ EZT.tab = k === "all" ? "all" : "week"; render(); } }
function ezTablePick(id){
  audio();
  if(!EZT || EZT.league === id) return;
  EZT.league = id; EZT.state = "loading"; EZT.data = null; render();
  ezTableRead(EZT).catch(() => ezTableSet(EZT, { state: "off" }));
}
function ezTableAge(){ audio(); try{ acctAgeSheet(); }catch(e){} }
/* NO LEAGUE YET: Call It's own pages. A guest meets its guest card, or goes straight to the code, as pl_join allows; a new league keeps every rule clNew has. Their ‹ comes back here */
function ezToLeague(what){
  EZ_VIEW = null;
  openLeague("callit");
  plNeed(() => {
    if(!LEAGUE_VIEW) return;
    const why = clBlocked();
    if(what === "join" && why === "guest") return clGuestStart("join");
    if(why) return render();
    if(what === "join") return clGo("join", { back: "ezTableBack()" });
    clNew();
    if(clV().s === "new"){ LEAGUE_VIEW.cl.back = "ezTableBack()"; render(); }
  });
}
function ezTableBack(){ LEAGUE_VIEW = null; ezTableOpen(); }

/* ---------- the Zone: the second tab ---------- */
function ezTile(slug, s){
  const L = ezLook(slug), n = Math.min(ezPasses(s, slug), 3), won = n >= 3;
  return '<button class="eztile' + (won ? " won" : "") + '" style="--ec1:' + L.c1 + ';--ec2:' + L.c2 + ";" + ezGlowCss(ezCol(slug)) + '" onclick="ezClub(\'' + slug + '\')" aria-label="' + esc(L.name + (won ? ", Expert medal" : ", " + n + " of 3 passed")) + '">' +
    ezPatch(slug, 34) + '<span class="ezn"><b>' + esc(L.name) + '</b>' + (won ? '<small>Expert</small>' : ezPips(n)) + '</span></button>';
}
const ezPips = n => '<span class="ezpips" aria-hidden="true">' + [0, 1, 2].map(i => '<i' + (i < n ? ' class="on"' : "") + '></i>').join("") + '</span>';
function ezHero(slug, s){
  const L = ezLook(slug), n = Math.min(ezPasses(s, slug), 3), won = n >= 3;
  return '<button class="ezfav" style="--ec1:' + L.c1 + ';--ec2:' + L.c2 + ";" + ezGlowCss(ezCol(slug)) + '" onclick="ezClub(\'' + slug + '\')" aria-label="' + esc("Your club, " + L.name + (won ? ", Expert medal" : ", " + n + " of 3 passed")) + '">' + ezPatch(slug, 54) +
    '<span class="m"><small>Your club</small><b>' + esc(L.name) + '</b>' + (won ? '<i>Expert</i>' : ezPips(n)) + '</span><span class="go" aria-hidden="true">›</span></button>';
}
function ezZoneHTML(){
  const list = ezClubs(), fav = ezFav(list), order = ezOrder(list, fav), s = ezStore(), xs = expertStore(), medals = list.filter(c => ezPasses(xs, c.slug) >= 3).length;
  const rest = order.filter(c => c.slug !== fav);
  const stat = s.runs ? '<span class="ezbest"><b>' + (s.best | 0) + '<small>/' + EZ_N + '</small></b><i>Your best</i></span>' : "";
  return b4Page({ title: "Euregio Zone", ctx: "Three countries, " + list.length + " clubs", back: "ezBack()", cls: "ezpage ez-zone", body:
    '<section class="ezquiz" aria-label="Euregio Quiz"><div class="ezqtop"><div class="m"><small>Euregio Quiz</small><b>The whole region, easy to hard</b><i>Ten questions, twenty seconds each.</i></div>' + stat + '</div>' +
      '<button class="b4btn gold" onclick="ezStart()"' + (EZ_BUSY ? " disabled" : "") + '>' + (EZ_BUSY ? "One moment…" : s.runs ? "Play again" : "Play") + '</button>' +
      /* the fix round: two to four on one phone, the same ten each (ezPartyOpen) */
      '<button class="b4btn dark ezfriends" onclick="ezPartyOpen()"' + (EZ_BUSY ? " disabled" : "") + '>Play with friends</button>' +
      /* How to play in the quiz's own card, under its Play, shut: never on a question, whose clock is running (rules-inline) */
      b4RulesHTML("ezquiz", "zone") + '</section>' +
    '<div id="eznight" class="ezslot">' + ezNightHTML() + '</div>' +
    '<div class="b6hdr ezh">The clubs<span>' + (medals ? medals + " of " + list.length + " medals" : "Club Expert") + '</span></div>' +
    (fav ? ezHero(fav, xs) : "") + '<div class="ezgrid">' + rest.map(c => ezTile(c.slug, xs)).join("") + '</div>' +
    '<div class="b6hdr ezh">With your mates</div>' +
    '<section class="ezleague ezdcard" aria-label="Local derby"><div class="ezlrow" aria-hidden="true">' + ezPatch("mvv-maastricht", 26) + ezPatch("roda-jc", 26) + '</div>' +
      '<b>Local derby</b><p>Two of you on one phone. Pick two clubs off the map and play one match on both clubs’ questions.</p>' + b4Btn("Play a derby", "ezDerbyOpen()", "dark") + '</section>' +
    (PL_ON ? '<section class="ezleague" aria-label="' + esc(EZ_LEAGUE.name) + '"><div class="ezlrow" aria-hidden="true">' + EZ_LEAGUE.slugs.map(x => ezPatch(x, 26)).join("") + '</div>' +
      '<b>' + esc(EZ_LEAGUE.name) + '</b><p>Eight local clubs, every match they play. Call the scores, beat your mates.</p>' + b4Btn("Start the league", "ezLeague()", "dark") + '</section>' : "") });
}

/* ---------- a quiz ----------
   THE FIX ROUND (Dec 2026, _plans/fix-club.md): the tier on every card and the tenth announced as the last and hardest; a miss says the
   answer and the bank's fact; the clock stops under the Leave sheet (ezHold); the result lists what you missed, with the answers, and has
   Home. WITH FRIENDS: two to four on one phone, the same ten each behind Derby Duel's cover, best score wins, full time as a table, Together
   for a league. The phone's owner (player 1) earns the XP, and their ten count for their best. It's all on the "run" and "done" screens,
   so the Zone's road and map are left as they are */
const EZ_PARTY_MAX = 4;
const ezQ = () => EZ.deal[EZ.i];
/* the screen's key: a set-up always redraws (the Together control, a count), a question stays put while it's up */
const ezViewKey = () => EZ.setup ? "setup" + Date.now() : (EZ.names ? EZ.p + ":" : "") + EZ.i + (EZ.cover ? "c" : EZ.shown ? "s" : "q");
/* Together (index.html): the party's names and count, two to four here */
const ezPartyN = () => Math.max(2, Math.min(EZ_PARTY_MAX, partyRaw().n | 0 || 2));
try{ if(typeof TG_SEATS !== "undefined" && !TG_SEATS.ezquiz) TG_SEATS.ezquiz = { len: 16, max: () => EZ_PARTY_MAX, get: () => { const n = ezPartyN(); return { n, names: tgPad(partyRaw().names, n) }; },
  put: (n, names) => { const p = partyRaw(); p.n = Math.max(2, Math.min(EZ_PARTY_MAX, n)); p.names = tgMerge(p.names, names); partySave(p); }, draw: () => render() }; }catch(e){}
const ezTierLine = Q => (EZ.i === EZ_N - 1 ? "Last question, the hardest · " : "") + EZ_WORD[Q.tier];
/* the names and their tens so far, the one playing lit */
function ezStripHTML(){
  const P = EZ, sc = p => p === P.p && !P.cover ? P.right : P.fin[p] ? P.rights[p] : "–";
  return '<div class="ezpstrip n' + P.names.length + '" role="img" aria-label="' + esc(P.names.map((n, p) => n + " " + sc(p)).join(", ")) + '">' +
    P.names.map((n, p) => '<span class="' + (p === P.p ? "on" : "") + '"><b>' + esc(n) + '</b><i>' + sc(p) + '</i></span>').join("") + '</div>';
}
function ezRunHTML(){
  if(EZ.setup) return ezPartyHTML();
  if(EZ.cover) return ezCoverHTML();
  const Q = ezQ(), shown = EZ.shown, picks = EZ.picks, right = picks.filter(Boolean).length;
  const pip = i => '<i class="' + (i < picks.length ? (picks[i] ? "hit" : "miss") : i === EZ.i ? "cur" : "") + '"></i>';
  const opts = Q.o.map((t, i) => '<button class="h2opt' + (shown ? (i === Q.k ? " right" : i === EZ.pick ? " wrong" : " dim") : "") + '"' + (shown ? " disabled" : "") + ' onclick="ezAnswer(' + i + ')"><span class="k">' + "ABCD"[i] + '</span>' + esc(String(t)) + '</button>').join("");
  const clock = shown ? "" : '<div class="clock ezclock" id="clock" role="timer"><div class="bar"><i style="width:100%"></i></div><div class="digits">' + EZ_SECS + '.0</div></div>';
  const next = shown && !picks[EZ.i] ? goOn(b4Btn(ezNextLabel(), "ezNext()", "gold")) : "";
  const ctx = EZ.i === EZ_N - 1 ? "Last question · " + EZ_WORD[Q.tier] : (EZ.i + 1) + " of " + EZ_N + " · " + EZ_WORD[Q.tier];
  return b4Page({ title: EZ.names ? EZ.names[EZ.p] : "Euregio Quiz", ctx, back: "ezAskLeave()", leave: "ezAskLeave()", cls: "ezpage ez-run qscreen qbare qfit" + (EZ.names ? " ez-partyq" : ""), body:
    '<span hidden data-ezk="' + ezViewKey() + '"></span>' + (EZ.names ? ezStripHTML() : "") +
    '<div class="ezdash"><span class="ezmark">' + (shown ? ezPatch(Q.slug, 26) : "") + '</span><span class="ezten qpips dots" role="img" aria-label="' + right + ' right so far">' + Array.from({ length: EZ_N }, (_, i) => pip(i)).join("") + '</span><b>' + right + '<small>/' + EZ_N + '</small></b></div>' + clock +
    '<div class="qcard ezq' + (shown ? "" : " qin") + '"><div class="eztier ' + Q.tier + (EZ.i === EZ_N - 1 ? " last" : "") + '">' + esc(ezTierLine(Q)) + '</div><div class="qtext">' + esc(String(Q.q)) + '</div><div class="h2mc ezopts">' + opts + '</div>' +
      '<div class="ezsay" role="status">' + esc(EZ.say || "") + '</div></div>' + next });
}
function ezNextLabel(){
  if(EZ.i + 1 < EZ_N) return "Next question";
  if(!EZ.names) return "See how you did";
  return EZ.p + 1 < EZ.names.length ? "Done · pass to " + esc(EZ.names[EZ.p + 1]) : "See who won";
}
/* THE COVER (Derby Duel's): whose turn, why; nothing of the questions and no clock until they tap */
function ezCoverLine(){
  const P = EZ, to = P.names[P.p], prev = P.names[P.p - 1], rest = P.names.filter((_, i) => i !== P.p);
  if(P.p === 0) return to + " goes first: ten questions from the whole region, twenty seconds each. " + (rest.length === 1 ? rest[0] + ", look away." : "Everyone else, look away.") + " Tap when you’re ready.";
  return prev + " got " + P.rights[P.p - 1] + " of " + EZ_N + ". " + to + ", the same ten are yours now. No hints from the others. Tap when you’re ready.";
}
function ezCoverHTML(){
  const to = EZ.names[EZ.p];
  return b4Page({ title: "Euregio Quiz", ctx: "With friends · " + (EZ.p + 1) + " of " + EZ.names.length, back: "ezAskLeave()", leave: "ezAskLeave()", cls: "ezpage ez-cover qfit", body:
    '<span hidden data-ezk="' + ezViewKey() + '"></span>' + ezStripHTML() +
    '<div class="ezcover">' + b4Q("Give the phone to " + esc(to), esc(ezCoverLine())) +
    '<div class="ezcart" aria-hidden="true"><span class="ezcrow">' + ezQuizClubs().slice(0, 5).map(c => ezPatch(c.slug, 34)).join("") + '</span><b>Euregio Quiz</b><i>' + EZ_N + ' questions · ' + EZ_SECS + ' seconds each</i></div>' +
    b4Btn("I’m " + esc(to) + " · show my questions", "ezUncover()", "gold") + '</div>' });
}
function ezUncover(){ if(!EZ || !EZ.cover) return; audio(); EZ.cover = false; ezShow(); }
function ezShow(){
  const Q = ezQ();
  EZ.shown = false; EZ.pick = null; EZ.say = "";
  /* on the seen list as it comes up; with friends, what the phone's owner has seen */
  if(!EZ.names || EZ.p === 0){ const s = ezStore(); ezMark(s, [ezId(Q)]); ezSave(s); }
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  startTimer(EZ_SECS, ezTimeUp, "euregio:" + EZ.n + ":" + (EZ.p | 0) + ":" + EZ.i);
}
function ezAnswer(i){
  if(!EZ || EZ.shown || EZ.cover || EZ.setup || EZ_VIEW !== "run") return;
  audio();
  stopTimer();
  ezReveal(i);
}
function ezTimeUp(){ if(!EZ || EZ.shown || EZ.cover || EZ.setup) return; stopTimer(); ezReveal(-1); }
function ezReveal(i){
  const Q = ezQ(), ok = i === Q.k, own = !EZ.names || EZ.p === 0;
  EZ.shown = true; EZ.pick = i;
  EZ.picks.push(ok);
  if(ok) EZ.right++;
  if(own) try{ playAdd(EZ, progAnswer({ ok, tier: Q.tier, topic: topicKey(Q.deck) || "general" })); }catch(e){}
  try{ if(ok) fb.correct(null); else if(i >= 0) fb.wrong(null); else fb.run = 0; }catch(e){}
  /* a miss says the answer in words as well as in green, then the bank's fact */
  EZ.say = ok ? "Right." : (i < 0 ? "Out of time. " : "") + "It was " + String(Q.o[Q.k]) + "." + (Q.sub ? " " + String(Q.sub) : "");
  try{ a11ySay(EZ.say); }catch(e){}
  render();
  if(ok){ clearTimeout(EZ_TIMER); const run = EZ, at = EZ.i, p = EZ.p; EZ_TIMER = setTimeout(() => { EZ_TIMER = null; if(EZ === run && EZ.shown && EZ.i === at && EZ.p === p) ezNext(); }, EZ_RIGHT_MS); }
}
function ezNext(){
  if(!EZ || !EZ.shown) return;
  audio();
  clearTimeout(EZ_TIMER); EZ_TIMER = null;
  EZ.i++;
  if(EZ.i < EZ_N) return ezShow();
  if(EZ.names) return ezPartyNext();
  ezFinish();
}
/* the decks first, then the quiz. names: with friends */
function ezStart(names){
  audio();
  if(EZ_BUSY) return;
  const list = ezQuizClubs();
  if(list.some(c => !EZ_DECKS[c.slug])){
    EZ_BUSY = true; render();
    return ezLoad(list).then(() => { EZ_BUSY = false; ezGo(list, names); });
  }
  ezGo(list, names);
}
function ezGo(list, names){
  /* alone from the Zone or a result (no quiz up); with friends only from their set-up, still open once the decks are down */
  if(!EZ_VIEW || (names ? !(EZ && EZ.setup) : EZ)) return;
  const s = ezStore(), deal = ezDeal(ezPool(list, EZ_DECKS), s.seen || []);
  if(!deal){ render(); return toast("That didn’t load. Try again in a moment.", true); }
  try{ wakeLock(); }catch(e){}
  try{ fb.run = 0; }catch(e){}
  clearTimeout(EZ_TIMER); EZ_TIMER = null;
  EZ = { deal, n: Date.now() + Math.random(), i: 0, right: 0, picks: [], shown: false, pick: null, say: "" };
  EZD = null;
  EZ_VIEW = "run";
  if(Array.isArray(names) && names.length > 1){
    const by = names.map(() => []);
    Object.assign(EZ, { names: names.slice(0, EZ_PARTY_MAX), p: 0, cover: true, picksBy: by, picks: by[0], rights: names.map(() => 0), fin: names.map(() => false) });
    try{ if(typeof tgTake === "function") EZ.tg = tgTake("ezquiz", EZ.names); }catch(e){}   // Together: who of them plays for a league
    render();
    try{ window.scrollTo(0, 0); }catch(e){}
    return;
  }
  ezShow();
}
/* what the result lists: every question, its answer, its club, and whether it was got */
const ezRowsOf = (deal, picks) => deal.map((r, i) => ({ q: String(r.q), a: String(r.o[r.k]), slug: r.slug, ok: !!picks[i] }));
function ezFinish(){
  if(!EZ) return;
  clearTimeout(EZ_TIMER); EZ_TIMER = null; stopTimer();
  try{ progSave(progLoad()); }catch(e){}
  const s = ezStore(), right = EZ.right, rec = ezRecord(s, right);
  ezSave(s);
  /* Your games (index.html, playLog): the Euregio Quiz, its own game beside the road's away days */
  try{ playLog({ game: "euregio-quiz", xp: EZ.xp, score: right, of: EZ.picks.length || 10, label: "Euregio Quiz · " + right + " of " + (EZ.picks.length || 10) }); }catch(e){}
  try{ tlmEvent("euregio_done", { right, best: rec.best ? 1 : 0 }); }catch(e){}
  EZD = { right, picks: EZ.picks, clubs: EZ.deal.map(r => r.slug), rows: ezRowsOf(EZ.deal, EZ.picks), best: rec.best, first: rec.first, xp: EZ.xp | 0 };
  EZ = null; EZ_VIEW = "done";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
/* WITH FRIENDS: the next one's cover, or full time */
function ezPartyNext(){
  const P = EZ;
  P.rights[P.p] = P.right; P.fin[P.p] = true;
  if(P.p + 1 < P.names.length){
    P.p++; P.i = 0; P.right = 0; P.picks = P.picksBy[P.p]; P.cover = true; P.shown = false; P.pick = null; P.say = "";
    render(); try{ window.scrollTo(0, 0); }catch(e){}
    return;
  }
  ezPartyFinish();
}
/* places for scores, the higher the better: level scores share one, and the next is skipped (1, 1, 3) */
const ezPlaces = sc => sc.map(x => 1 + sc.filter(y => y > x).length);
function ezPartyFinish(){
  clearTimeout(EZ_TIMER); EZ_TIMER = null; stopTimer();
  const P = EZ, sc = P.rights, places = ezPlaces(sc), top = places.filter(x => x === 1).length;
  try{ progSave(progLoad()); }catch(e){}
  /* the owner's ten are a quiz of their own too: their best can rise */
  const s = ezStore(), rec = ezRecord(s, sc[0]); ezSave(s);
  const result = places[0] === 1 ? (top > 1 ? "D" : "W") : "L";
  try{ playLog({ game: "euregio-quiz", xp: P.xp, score: sc[0], of: EZ_N, result, label: ("Euregio Quiz · " + P.names.map((n, i) => n + " " + sc[i]).join(", ")).slice(0, 80) }); }catch(e){}
  try{ if(typeof tgSend === "function") tgSend(P, "euregio-quiz", sc, sc); }catch(e){}   // Together: the result, for a league
  try{ tlmEvent("euregio_party", { n: P.names.length, right: sc[0] }); }catch(e){}
  const got = P.deal.map((_, i) => P.picksBy.filter(b => b[i]).length);
  EZD = { party: true, names: P.names, ten: sc, places, rows: ezRowsOf(P.deal, P.deal.map((_, i) => got[i] === P.names.length)), got, best: rec.best, xp: P.xp | 0 };
  EZ = null; EZ_VIEW = "done";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  try{ celebrate(3, { type: "derbyWin", n: 60 }); ching(); }catch(e){}
}
/* THE CLOCK STOPS UNDER A SHEET, and the same question goes on with what was left once it's gone (Keep going, the scrim, Escape) */
function ezHold(){
  try{
    if(!T.raf || !EZ || EZ.shown || EZ.cover || EZ.setup) return;
    const key = T.key, left = Math.max(0, T.deadline - performance.now()), o = document.getElementById("overlay");
    cancelAnimationFrame(T.raf); T.raf = null;
    const back = () => {
      if(T.key !== key || T.raf || !EZ) return;
      if(o && o.classList.contains("show")) return setTimeout(back, 120);
      T.deadline = performance.now() + left; T.raf = requestAnimationFrame(tickTimer);
    };
    setTimeout(back, 120);
  }catch(e){}
}
function ezAskLeave(){
  audio();
  if(EZ_TIMER) return;   // the answer is landing: a moment, and it's the next question
  const party = EZ && EZ.names;
  sheet('<h2>' + (party ? "Leave the game?" : "Leave the quiz?") + '</h2><p>' + (party ? "Nobody wins, and nothing counts." : EZ && EZ.right ? "You’d lose these " + EZ.right + " right. Your best stays as it is." : "Nothing is lost. Your best stays as it is.") + '</p>' +
    '<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="ezLeave()">Leave</button>');
  ezHold();
}
function ezLeave(){
  audio(); closeSheet();
  clearTimeout(EZ_TIMER); EZ_TIMER = null; stopTimer();
  EZ = null; EZ_VIEW = "zone"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
/* the line under a revealed question reports this question */
function ezQrep(){
  if(!EZ || !EZ.shown || EZ.cover || EZ.setup) return null;
  const Q = ezQ(), anchor = document.querySelector("#stage .ezq");
  return Q && anchor ? { q: Q.q, a: Q.o[Q.k], deck: Q.deck, tier: Q.tier, anchor } : null;
}

/* ---------- with friends: the set-up ----------
   on the "run" screen (EZ.setup), so the Zone's screens and ezRender stay as the road's work left them */
function ezPartyOpen(){
  audio();
  if(EZ_BUSY || (EZ && !EZ.setup)) return;
  clearTimeout(EZ_TIMER); EZ_TIMER = null;
  EZ = { setup: true }; EZD = null; EZ_VIEW = "run";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function ezPartyHTML(){
  const n = ezPartyN(), raw = partyRaw().names || [];
  const box = i => '<input class="partyname" maxlength="16" autocomplete="off" placeholder="Player ' + (i + 1) + '" aria-label="Player ' + (i + 1) + '" value="' + esc(String(raw[i] || "")) + '" oninput="setPartyName(' + i + ',this.value)">';
  /* how many: full-width segmented buttons, 44 tall (the fix round's rule: no small number tabs) */
  const seg = '<div class="b6hdr">Who’s playing</div><div class="ezpcount" role="group" aria-label="How many players">' + [2, 3, 4].map(k => '<button aria-pressed="' + (k === n) + '" onclick="ezPartyCount(' + k + ')">' + k + ' players</button>').join("") + '</div>';
  /* Together's control, as tgPlace would put it: right above the names (the screen is drawn whole, here) */
  let tg = ""; try{ if(typeof tgCtlHTML === "function") tg = tgCtlHTML("ezquiz") || ""; }catch(e){}
  return b4Page({ title: "Euregio Quiz", ctx: "With friends", back: "ezPartyBack()", cls: "ezpage ez-party", body:
    '<span hidden data-ezk="' + ezViewKey() + '"></span>' +
    '<p class="ezlead">Two to four of you, one phone. You each get the same ten questions from the whole region, one after the other, and the phone goes round in between. Best score wins.</p>' +
    seg + tg + '<div class="partynames ezpnames">' + Array.from({ length: n }, (_, i) => box(i)).join("") + '</div>' +
    '<div class="ezprules"><span><b>' + EZ_N + '</b>questions each</span><span><b>' + EZ_SECS + '</b>seconds each</span><span><b>' + n + '</b>players</span></div>' +
    '<p class="ezlead ezfine">Player 1 is this phone’s owner: only their answers earn XP, and their ten count for their best.</p>' +
    b4Btn(EZ_BUSY ? "One moment…" : "Kick off", "ezPartyKick()", "gold") });
}
function ezPartyCount(k){
  audio(); try{ haptic("select"); }catch(e){}
  const p = partyRaw(); p.n = Math.max(2, Math.min(EZ_PARTY_MAX, k | 0)); partySave(p);
  render();
}
function ezPartyKick(){
  audio();
  try{ document.activeElement.blur(); }catch(e){}
  const n = ezPartyN(), raw = partyRaw().names || [], names = Array.from({ length: n }, (_, i) => String(raw[i] || "").trim().slice(0, 16) || "Player " + (i + 1));
  if(new Set(names.map(x => x.toLowerCase())).size < n) return toast("Everyone needs their own name, or nobody will know who won", true);
  ezStart(names);
}
function ezPartyBack(){ audio(); EZ = null; EZ_VIEW = "zone"; render(); try{ window.scrollTo(0, 0); }catch(e){} }
/* the same names again, a new ten: straight to the first cover (the set-up shows only while decks come down) */
function ezPartyAgain(){ const D = EZD; if(!D || !D.party || EZ_BUSY) return; EZ = { setup: true }; EZ_VIEW = "run"; ezStart(D.names); }
/* HOME, from a result: straight out */
function ezHome(){
  audio();
  clearTimeout(EZ_TIMER); EZ_TIMER = null; stopTimer();
  EZ = null; EZD = null; EZ_VIEW = null;
  goHome();
}

/* ---------- after a quiz ---------- */
/* WHAT YOU MISSED: each question you didn't get, the answer, and its club's patch; with friends, every question and how many got it */
function ezMissedHTML(D){
  const rows = D.party ? D.rows.map((r, i) => Object.assign({}, r, { got: D.got[i] })) : D.rows.filter(r => !r.ok);
  if(!rows.length) return '<p class="ezlead ezall">Ten out of ten. Nothing missed.</p>';
  return '<section class="ezmissed" aria-label="' + (D.party ? "The ten questions" : "What you missed") + '"><div class="b6hdr ezh">' + (D.party ? "The ten, and who got them" : "What you missed") + '<span>' + (D.party ? "" : rows.length) + '</span></div><ol>' +
    rows.map(r => '<li>' + ezPatch(r.slug, 26) + '<div><p>' + esc(r.q) + '</p><b>' + esc(r.a) + '</b>' + (D.party ? '<small>' + (r.got === D.names.length ? "Everyone got it" : r.got ? r.got + " of " + D.names.length + " got it" : "Nobody got it") + '</small>' : "") + '</div></li>').join("") + '</ol></section>';
}
/* the XP line, the same look in every game (index.html xpLineHTML, the sweep): with friends it is the phone's player's */
const ezXpLine = D => typeof xpLineHTML === "function" ? xpLineHTML(D.xp, D.party ? D.names[0] : "") : "";
function ezDoneHTML(){
  const D = EZD;
  if(D.party) return ezPartyDoneHTML();
  const s = ezStore(), best = s.best | 0;
  const sub = D.first ? "That’s your score to beat." : D.best ? "A new best." : D.right === best ? "Level with your best." : "Your best is " + best + " of " + EZ_N + ".";
  const row = D.clubs.map((x, i) => '<span class="' + (D.picks[i] ? "hit" : "miss") + '">' + ezPatch(x, 24) + '</span>').join("");
  return b4Page({ title: "Euregio Quiz", ctx: D.best && !D.first ? "New best" : "Full time", back: "ezBack()", cls: "ezpage ez-done", body:
    '<div class="ezres" role="img" aria-label="' + D.right + ' of ' + EZ_N + ' right">' + row + '</div>' + b4Q(esc(D.right + " of " + EZ_N), esc(sub + " The ones you’ve just seen come last next time.")) + ezXpLine(D) +
    b4Btn("Play again", "ezStart()", "gold") + b4Btn("Play with friends", "ezPartyOpen()", "dark") + (D.rows ? ezMissedHTML(D) : "") +
    b4Btn("Back to the Zone", "ezBack()", "quiet") + b4Btn("Home", "ezHome()", "quiet") });
}
/* FULL TIME WITH FRIENDS (the fix round's shared pattern): everyone, sorted, a shared place for a level score, the owner lit */
function ezPartyDoneHTML(){
  const D = EZD, n = D.names, top = n.filter((_, i) => D.places[i] === 1);
  const head = top.length === n.length ? "All square" : top.length > 1 ? esc(top.slice(0, -1).join(", ")) + " and " + esc(top[top.length - 1]) + " share it" : esc(top[0]) + " wins";
  const sub = top.length === n.length ? "Everyone on " + D.ten[0] + "." : "With " + D.ten[n.indexOf(top[0])] + " of " + EZ_N + ".";
  const order = n.map((_, i) => i).sort((a, b) => D.places[a] - D.places[b] || a - b);
  const table = stdHTML({ label: "Full time", rank: true, crest: false, fit: true, head: "Player", cls: "ezptable",
    cols: [{ k: "r", h: "Right", b: true, w: 64, a: "right" }],
    rows: order.map(i => ({ pos: D.places[i], tie: D.places.filter(p => p === D.places[i]).length > 1, name: esc(n[i]), sub: i === 0 ? "This phone" : "", me: i === 0, vals: { r: D.ten[i] } })) });
  return b4Page({ title: "Euregio Quiz", ctx: "With friends · Full time", back: "ezBack()", cls: "ezpage ez-done ez-partydone", body:
    b4Q(head, sub) + ezXpLine(D) + table + b4Btn("Play again", "ezPartyAgain()", "gold") + ezMissedHTML(D) +
    b4Btn("Back to the Zone", "ezBack()", "quiet") + b4Btn("Home", "ezHome()", "quiet") });
}

/* ---------- getting about ---------- */
function ezClose(){
  clearTimeout(EZ_TIMER); EZ_TIMER = null;
  stopTimer();
  EZ_VIEW = null; EZ = null; EZD = null;
  render();
  try{ feelScrollBack("home"); }catch(e){}
}
/* THE GROUND JUST TAKEN, flipped once on the map's next draw (fun round), and the kit's stripes off it as it lands */
let EZ_FLIP = null;
function ezFlipTake(){ const id = EZ_FLIP; EZ_FLIP = null; return id; }
function ezFlipFx(id){
  try{ setTimeout(() => { try{ const f = typeof fxk === "function" && fxk(); if(!f || !f.ok()) return; const el = document.querySelector("#stage .eznd.ezflip .ezpatch"); const p = el && f.at(el); if(p) f.burst(p.x, p.y, { size: "m" }); }catch(e){} }, 760); }catch(e){}
}
function ezBack(){
  audio();
  if(EZ_VIEW === "done"){ EZD = null; EZ_VIEW = "zone"; render(); try{ window.scrollTo(0, 0); }catch(e){} return; }
  if(EZ_VIEW === "pick" && !ezStore().as) return ezClose();   // nothing chosen yet: there's no map to go back to
  if(EZ_VIEW === "derby"){ EZ_VIEW = "zone"; render(); try{ window.scrollTo(0, 0); }catch(e){} return; }
  if(EZ_VIEW === "dcover" || EZ_VIEW === "dft"){ EZDR = null; EZ_VIEW = "derby"; render(); try{ window.scrollTo(0, 0); }catch(e){} return; }
  /* fun round: from a ground just won, back to the map through the wipe, and that ground's patch flips into your colours */
  if(EZ_VIEW === "won" && EZW && EZW.id !== "final" && typeof h2Wipe === "function"){ const id = EZW.id; return h2Wipe(() => { EZ_FLIP = id; EZW = null; EZL = null; EZ_VIEW = "map"; render(); ezFlipFx(id); }); }
  if(EZ_VIEW === "zone" || EZ_VIEW === "away" || EZ_VIEW === "won" || EZ_VIEW === "lost" || EZ_VIEW === "pick" || EZ_VIEW === "table"){ EZW = null; EZL = null; EZ_VIEW = "map"; render(); return; }
  ezClose();
}
/* A CLUB'S TILE: its Club Expert page, once Club Expert is here, and back comes back (expBack, expClose). Fanbase Battle's way in */
function ezClub(slug){
  audio();
  expertSeen();
  b4Explain("expert", () => {
    if(EXP_LOAD === -1) EXP_LOAD = 0;
    EZ_VIEW = null; EXP_FROM = "euregio"; EXP_VIEW = "pick"; ME_VIEW = null; LOCKER_VIEW = null; closeSheet();
    expNeed(() => { if(EXP_VIEW) expPick(slug); });
    if(EXP_LOAD !== 2) render();
  });
}
/* THE LIMBURG LEAGUE: Call It's new-league page, filled in, whatever else Call It has to say first. Its back comes back here */
function ezLeague(){
  EZ_VIEW = null;
  openLeague("callit");
  plNeed(() => { if(LEAGUE_VIEW) clNewFilled({ name: EZ_LEAGUE.name, teams: ezTeams(), names: ezNames(), back: "ezLeagueBack()" }); });
}
function ezLeagueBack(){ audio(); LEAGUE_VIEW = null; ezReturn(); }

/* ---------- the screen ---------- */
function ezRender(st){
  /* something landing while a question is up calls render(): the question and its clock stay where they are */
  if(EZ && EZ_VIEW === "run"){ try{ if(st.querySelector("[data-ezk='" + ezViewKey() + "']")){ b6Paper(true); return; } }catch(e){} }
  if(EZ_VIEW === "run" && !EZ) EZ_VIEW = "zone";
  if(EZ_VIEW === "done" && !EZD) EZ_VIEW = "zone";
  if(EZ_VIEW === "won" && !EZW) EZ_VIEW = "map";
  if(EZ_VIEW === "lost" && !EZL) EZ_VIEW = "map";
  if((EZ_VIEW === "derby" || EZ_VIEW === "dcover") && !EZDB) EZ_VIEW = "zone";
  if(EZ_VIEW === "dcover" && !(EZDB.picks[0] && EZDB.picks[1])) EZ_VIEW = "derby";
  if(EZ_VIEW === "dft" && !EZDR) EZ_VIEW = EZDB ? "derby" : "zone";
  if(EZ_VIEW === "map" && !ezStore().as) EZ_VIEW = "pick";   // the first time in: who do you take on the road?
  if(EZ_VIEW === "away" && !ezStop(EZ_STOP)) EZ_VIEW = "map";
  b6Paper(true);
  st.innerHTML = EZ_VIEW === "run" ? ezRunHTML() : EZ_VIEW === "done" ? ezDoneHTML() : EZ_VIEW === "zone" ? ezZoneHTML() : EZ_VIEW === "away" ? ezAwayHTML() : EZ_VIEW === "won" ? ezWonHTML() : EZ_VIEW === "lost" ? ezLostHTML() : EZ_VIEW === "derby" ? ezDerbyHTML() : EZ_VIEW === "dcover" ? ezDerbyCoverHTML() : EZ_VIEW === "dft" ? ezDerbyFtHTML() : EZ_VIEW === "pick" ? ezPickHTML() : EZ_VIEW === "table" ? ezTableHTML() : ezMapPage();
  ezPaint(st);
  ezMapAfter(st);
  if(!EZ_MIGRATED){ EZ_MIGRATED = true; const s = ezStore(); if(ezMigrate(s)) ezSave(s); }
  if(EZ_VIEW === "map") ezFlush();
  if(EZ_VIEW !== "zone") return;
  /* back from a club: b6Screen puts every new screen at the top on its next frame, so the page goes back where it was on the one after */
  if(EZ_BACK_Y != null){ const y = EZ_BACK_Y; EZ_BACK_Y = null; requestAnimationFrame(() => requestAnimationFrame(() => { try{ window.scrollTo(0, y); }catch(e){} })); }
  ezNightAsk();
  if(!CLUBID) setTimeout(() => { if(EZ_VIEW === "zone") render(); }, 600);
}
try{ window.addEventListener("resize", () => { if(EZ_VIEW === "map") render(); }); window.addEventListener("online", () => ezFlush(true)); }catch(e){}
