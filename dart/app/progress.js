/* Progress: the match log, XP, levels and titles, achievements, personal bests and the stats
   page. Owned by the caller/progress work. match.js calls at the end of a match:
     const res = D.progress.record(match)   match = { mode: "501", start, best, opponent: {id, name} | null,
                                             when, players: [{ idx (store player index, -1 = computer), name, cpu,
                                             won, legs, darts, scored, avg, n180, n140, hiCo, coHits, coDarts,
                                             qRight, qAll, pressRight, pressAll, perfect, hits: [[x, y, label], ...] }] }
       optional per player (unlock more; everything works without them):
         legDarts: [17, 24]          darts used in each leg this player WON (fewest darts, 9-darter, sub-15)
         checkouts: [[121, "D8"], …] each finish: the score and the last dart's label (Madhouse D1, Bull finish)
         robin, bounce, busts        counts in this match
       x, y in hits are board millimetres (D.board coordinates, centre 0,0), as the darts landed.
       opponent: { id (a character in hand.js OPP, or an old "easy" … "expert"), name, nick, level }; friends come from players[].
     D.progress.render(el, res, wait)       fills el (an element on the end screen) with XP gained,
                                             level-up, new achievements, personal bests; the bar
                                             starts filling after wait ms (a sting may be on screen)
   Also used by app.js: D.progress.page(el, idx) (#stats), info(idx), h2h(a, b), badge(), ACH, TITLES.
   Saved under "dart.progress.v1" in localStorage; only human players (idx >= 0) are recorded. */
(function(D){
  const KEY = "dart.progress.v1", KEEP = 200, KEEP_HITS = 60, CAP_HITS = 120;
  const T = (en, nl) => D.T(en, nl);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fx = () => D.fx || null;
  const calm = () => { const f = fx(); return f ? f.calm() : !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); };
  const r1 = v => Math.round(v * 10) / 10;

  let S;
  function load(){
    try { S = JSON.parse(localStorage.getItem(KEY) || "null"); } catch(e){ S = null; }
    if(!S || typeof S !== "object" || !S.p) S = { v: 1, p: {} };
  }
  load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} };
  const blankP = () => ({ xp: 0, ach: {}, best: {}, tot: { n: 0, w: 0, t180: 0, t140: 0, legs: 0, darts: 0, sc: 0, qr: 0, qa: 0, pr: 0, pa: 0, ch: 0, cd: 0, rb: 0, pf: 0 }, beat: {}, log: [] });
  const P = i => (S.p[i] = S.p[i] || blankP());
  const peek = i => S.p[i] || blankP();

  /* ---------- levels and titles ---------- */
  const TITLES = [
    ["Pub Thrower", "Kroeggooier"], ["Pub Regular", "Vaste klant"], ["League Night", "Competitieavond"], ["Club Player", "Clubspeler"],
    ["Team Captain", "Teamcaptain"], ["County B", "Regio B"], ["County A", "Regio A"], ["County Champ", "Regiokampioen"],
    ["Qualifier", "Kwalificant"], ["Full-time Pro", "Fulltime prof"], ["Travelling Pro", "Reizende prof"], ["Seeded Pro", "Geplaatste prof"],
    ["TV Player", "Tv-speler"], ["Prime-time Pro", "Primetime-prof"], ["Major Finalist", "Finalist major"], ["Major Winner", "Winnaar major"],
    ["World Top 16", "Wereldtop 16"], ["World Top 4", "Wereldtop 4"], ["World Champion", "Wereldkampioen"], ["Legend", "Legende"]
  ];
  const MAXLV = TITLES.length;
  /* total XP needed to reach level n */
  const need = n => n <= 1 ? 0 : Math.round(150 * Math.pow(n - 1, 1.8) / 10) * 10;
  function lvOf(xp){ let n = 1; while(n < MAXLV && xp >= need(n + 1)) n++; return n; }
  const title = n => { const t = TITLES[Math.max(1, Math.min(MAXLV, n)) - 1]; return T(t[0], t[1]); };
  const frac = xp => { const n = lvOf(xp); if(n >= MAXLV) return 1; return (xp - need(n)) / (need(n + 1) - need(n)); };
  function info(i){
    const p = peek(i), lv = lvOf(p.xp);
    return { xp: p.xp, lv, title: title(lv), frac: frac(p.xp), next: lv >= MAXLV ? null : need(lv + 1), from: need(lv), matches: p.tot.n + (p.sn ? p.sn.tot.n : 0) };
  }

  /* ---------- computer levels and strength ---------- */
  const CPU_RANK = { easy: 1, medium: 2, hard: 3, expert: 4 };
  const cpuId = o => String((o && (o.id || o.level)) || "cpu").replace(/^cpu:/, "").toLowerCase();
  const cpuOf = id => ((D.hand && D.hand.OPP) || []).find(o => o.id === id) || null;
  const cpuName = id => { const o = cpuOf(id), c = D.hand && D.hand.CPU && D.hand.CPU[id]; return o ? T(o.nick[0], o.nick[1]) : c ? T(c.name[0], c.name[1]) : id === "cpu" ? T("Computer", "Computer") : id.charAt(0).toUpperCase() + id.slice(1); };
  /* a computer's level, 0 Pub … 4 World stage (hand.js LEVELS): from its character, or from the Easy … Expert ids of old records; -1 unknown */
  const cpuLvl = id => { const o = cpuOf(id); return o ? o.lvl : CPU_RANK[id] ? CPU_RANK[id] - 1 : -1; };
  /* has this player beaten a computer of level lv or higher? p.beat keeps the character, so wins from before this counted too */
  const beatLv = (s, lv) => Object.keys(s.beat).some(k => /^cpu:/.test(k) && cpuLvl(k.slice(4)) >= lv);
  function rankOf(id, avg){
    const lv = cpuLvl(id);
    if(lv >= 0) return Math.min(4, lv + 1);
    const a = +avg || 0; return a < 45 ? 1 : a < 70 ? 2 : a < 100 ? 3 : 4;
  }

  /* ---------- achievements ---------- */
  /* g: the badge glyph (short text, or an icon key), tier: b(ronze) s(ilver) g(old) l(egend) */
  const ACH = [
    { id: "debut", g: "dart", tier: "b", n: ["Oche Debut", "Debuut"], d: ["Play your first 501 Match", "Speel je eerste 501 Match"], t: (e, s) => s.tot.n >= 1 },
    { id: "firstwin", g: "trophy", tier: "b", n: ["First Win", "Eerste zege"], d: ["Win a match", "Win een match"], t: e => e.w },
    { id: "first180", g: "180", tier: "g", n: ["Maximum!", "Maximum!"], d: ["Throw your first 180", "Gooi je eerste 180"], t: e => e.n180 > 0 },
    { id: "hat180", g: "3×", tier: "l", n: ["Hat-trick", "Hattrick"], d: ["Three 180s in one match", "Drie keer 180 in één match"], t: e => e.n180 >= 3 },
    { id: "ton40", g: "140", tier: "s", n: ["Ton-forty Club", "Ton-forty Club"], d: ["Five visits of 140+ in one match", "Vijf beurten van 140+ in één match"], t: e => e.n140 + e.n180 >= 5 },
    { id: "tonco", g: "100+", tier: "g", n: ["Ton-plus Finish", "Ton-plus finish"], d: ["Check out 100 or more", "Gooi 100 of meer uit"], t: e => e.co >= 100 },
    { id: "bigfish", g: "fish", tier: "l", n: ["Big Fish", "Big Fish"], d: ["The 170 checkout", "De 170 uitgooien"], t: e => e.co === 170 },
    { id: "madhouse", g: "D1", tier: "s", n: ["Madhouse", "Madhouse"], d: ["Finish on double 1", "Uitgooien op dubbel 1"], t: e => (e.cos || []).some(c => /^D1$/i.test(c[1])) },
    { id: "bullfin", g: "bull", tier: "g", n: ["Bullseye Finish", "Bull-finish"], d: ["Check out on the bull", "Uitgooien op de bull"], t: e => (e.cos || []).some(c => /bull|^50$|^D25$/i.test(c[1])) },
    { id: "robin", g: "arrow", tier: "g", n: ["Robin Hood", "Robin Hood"], d: ["Land a dart in another dart", "Een pijl in een andere pijl"], t: e => e.rb > 0 },
    { id: "nine", g: "9", tier: "l", n: ["Perfection", "Perfectie"], d: ["A nine-darter (501 in nine darts)", "Een negendarter (501 in negen pijlen)"], t: e => e.st === 501 && (e.ld || []).some(x => x <= 9) },
    { id: "sub15", g: "15", tier: "s", n: ["Sub-15", "Onder de 15"], d: ["Win a 501 leg in 15 darts or fewer", "Een 501-leg in 15 pijlen of minder"], t: e => e.st === 501 && (e.ld || []).some(x => x <= 15) },
    { id: "avg60", g: "60", tier: "b", n: ["Sixty Club", "Sixty Club"], d: ["Average 60+ in a match", "Een gemiddelde van 60+ in een match"], t: e => e.d >= 9 && e.a >= 60 },
    { id: "avg80", g: "80", tier: "s", n: ["Tour Average", "Tourgemiddelde"], d: ["Average 80+ in a match", "Een gemiddelde van 80+ in een match"], t: e => e.d >= 9 && e.a >= 80 },
    { id: "avg100", g: "100", tier: "g", n: ["Ton Average", "Ton-gemiddelde"], d: ["Average 100+ in a match", "Een gemiddelde van 100+ in een match"], t: e => e.d >= 9 && e.a >= 100 },
    { id: "perfv", g: "star", tier: "b", n: ["Perfect Visit", "Perfecte beurt"], d: ["A right answer, then a PERFECT release with every dart of the visit", "Een goed antwoord, en daarna elke pijl van de beurt een PERFECT-worp"], t: e => e.pf > 0 },
    { id: "brain", g: "q", tier: "s", n: ["Know-it-all", "Weetal"], d: ["Every question right in a match (5+)", "Alle vragen goed in een match (5+)"], t: e => e.q[1] >= 5 && e.q[0] === e.q[1] },
    { id: "ice", g: "ice", tier: "g", n: ["Ice in the Veins", "IJskoud"], d: ["Three or more pressure questions, all right", "Drie of meer drukvragen, allemaal goed"], t: e => e.pq[1] >= 3 && e.pq[0] === e.pq[1] },
    { id: "whitewash", g: "W", tier: "s", n: ["Whitewash", "Whitewash"], d: ["Win a best of 3+ without dropping a leg", "Win een best of 3+ zonder een leg te verliezen"], t: e => e.w && e.bo >= 3 && e.l[1] === 0 },
    { id: "beat_easy", g: "1", tier: "b", n: ["Warm-up Done", "Warming-up klaar"], d: ["Beat a Pub player", "Versla een kroegspeler"], t: (e, s) => beatLv(s, 0) },
    { id: "beat_medium", g: "2", tier: "b", n: ["Club Night", "Clubavond"], d: ["Beat a County player", "Versla een regiospeler"], t: (e, s) => beatLv(s, 1) },
    { id: "beat_hard", g: "3", tier: "s", n: ["Giant Killer", "Reuzendoder"], d: ["Beat an Open player", "Versla een speler van niveau Open"], t: (e, s) => beatLv(s, 2) },
    { id: "beat_expert", g: "4", tier: "g", n: ["Ready for the Stage", "Klaar voor het podium"], d: ["Beat a TV-stage player", "Versla een speler van het tv-podium"], t: (e, s) => beatLv(s, 3) },
    { id: "beat_world", g: "crown", tier: "l", n: ["World Stage", "Wereldpodium"], d: ["Beat a World-stage player", "Versla een speler van het wereldpodium"], t: (e, s) => beatLv(s, 4) },
    { id: "bragging", g: "fist", tier: "b", n: ["Bragging Rights", "Opscheppen mag"], d: ["Beat a friend", "Versla een vriend"], t: (e, s) => Object.keys(s.beat).some(k => /^p\d/.test(k)) },
    { id: "pubking", g: "crown", tier: "s", n: ["King of the Pub", "Koning van de kroeg"], d: ["Beat every friend on this phone", "Versla al je vrienden op deze telefoon"], t: (e, s, i) => { const F = D.store.players || []; return F.length > 1 && F.every((x, j) => j === i || s.beat["p" + j]); } },
    { id: "m10", g: "10", tier: "b", n: ["Regular", "Vaste gast"], d: ["Play 10 matches", "Speel 10 matches"], t: (e, s) => s.tot.n >= 10 },
    { id: "m50", g: "50", tier: "s", n: ["Season Ticket", "Seizoenkaart"], d: ["Play 50 matches", "Speel 50 matches"], t: (e, s) => s.tot.n >= 50 },
    { id: "m100", g: "100", tier: "g", n: ["Centurion", "Centurion"], d: ["Play 100 matches", "Speel 100 matches"], t: (e, s) => s.tot.n >= 100 },
    { id: "tons", g: "flame", tier: "g", n: ["Ton Machine", "Tonmachine"], d: ["50 visits of 140+ in total", "In totaal 50 beurten van 140+"], t: (e, s) => s.tot.t140 + s.tot.t180 >= 50 },
    { id: "bust3", g: "bust", tier: "b", n: ["Bust Master", "Bustkoning"], d: ["Bust three times in one match", "Drie keer bust in één match"], t: e => e.bu >= 3 },
    { id: "tourcard", g: "card", tier: "s", n: ["Turned Pro", "Prof geworden"], d: ["Reach level 10", "Haal level 10"], t: (e, s) => lvOf(s.xp) >= 10, late: true },
    { id: "legend", g: "star", tier: "l", n: ["Legend", "Legende"], d: ["Reach the top level", "Haal het hoogste level"], t: (e, s) => lvOf(s.xp) >= MAXLV, late: true }
  ];
  /* the snooker trophies (Frame) */
  const SACH = [
    { id: "s_debut", g: "ball", tier: "b", n: ["First Frame", "Eerste frame"], d: ["Play your first Frame", "Speel je eerste Frame"], t: (e, s) => s.tot.n >= 1 },
    { id: "s_win", g: "trophy", tier: "b", n: ["Frame Winner", "Framewinnaar"], d: ["Win a frame", "Win een frame"], t: e => e.f[0] > 0 },
    { id: "s_b20", g: "20", tier: "b", n: ["Twenty Break", "Twintig-break"], d: ["A break of 20 or more", "Een break van 20 of meer"], t: e => e.hb >= 20 },
    { id: "s_b50", g: "50", tier: "s", n: ["Half-century", "Halve century"], d: ["A break of 50 or more", "Een break van 50 of meer"], t: e => e.hb >= 50 },
    { id: "s_cent", g: "100", tier: "g", n: ["Century Maker", "Centurymaker"], d: ["A century break (fifteen reds)", "Een century-break (vijftien rode)"], t: e => e.hb >= 100 },
    { id: "s_max6", g: "75", tier: "l", n: ["Six-red Maximum", "Six-red-maximum"], d: ["The 75: every red with the black, then all the colours", "De 75: elke rode met zwart, dan alle kleuren"], t: e => e.reds === 6 && e.mx > 0 },
    { id: "s_147", g: "147", tier: "l", n: ["The 147", "De 147"], d: ["A maximum break with fifteen reds", "Een maximale break met vijftien rode"], t: e => e.reds === 15 && e.mx > 0 },
    { id: "s_long", g: "cue", tier: "s", n: ["Long Pot", "Lange pot"], d: ["Pot a ball from 2.5 m or more", "Pot een bal van 2,5 m of verder"], t: e => e.lp >= 2500 },
    { id: "s_safe", g: "lock", tier: "s", n: ["Safety First", "Safety eerst"], d: ["Five safeties that held in one match", "Vijf geslaagde safety's in één match"], t: e => e.so >= 5 },
    { id: "s_clean", g: "star", tier: "s", n: ["Clean Cue", "Schone keu"], d: ["Win a match without a foul", "Win een match zonder fout"], t: e => e.w && e.fo === 0 },
    { id: "s_snk", g: "fist", tier: "g", n: ["Snookers Found", "Snookers gevonden"], d: ["Win a frame after needing snookers", "Win een frame nadat je snookers nodig had"], t: e => e.cb > 0 },
    { id: "s_rb", g: "8", tier: "g", n: ["Re-spotted Black", "Herplaatste zwarte"], d: ["Win a frame on a re-spotted black", "Win een frame op een herplaatste zwarte"], t: e => e.rbw > 0 },
    { id: "s_ice", g: "ice", tier: "s", n: ["Ice Cue", "IJskoude keu"], d: ["Three ice cues in one match", "Drie ijskoude keuen in één match"], t: e => e.ice >= 3 },
    { id: "s_brain", g: "q", tier: "s", n: ["Snooker Brain", "Snookerbrein"], d: ["Every question right in a match (5+)", "Alle vragen goed in een match (5+)"], t: e => e.q[1] >= 5 && e.q[0] === e.q[1] },
    { id: "s_nerve", g: "ice", tier: "g", n: ["Nerves of Steel", "Zenuwen van staal"], d: ["Three or more pressure questions, all right", "Drie of meer drukvragen, allemaal goed"], t: e => e.pq[1] >= 3 && e.pq[0] === e.pq[1] },
    { id: "s_beat0", g: "1", tier: "b", n: ["Pub Champion", "Kroegkampioen"], d: ["Beat a Pub player at Frame", "Versla een kroegspeler in Frame"], t: (e, s) => s.lvl >= 0 },
    { id: "s_beat1", g: "2", tier: "b", n: ["Club Champion", "Clubkampioen"], d: ["Beat a Club player", "Versla een clubspeler"], t: (e, s) => s.lvl >= 1 },
    { id: "s_beat2", g: "3", tier: "s", n: ["Pro-Am Winner", "Pro-Am-winnaar"], d: ["Beat a Pro-Am player", "Versla een Pro-Am-speler"], t: (e, s) => s.lvl >= 2 },
    { id: "s_beat3", g: "4", tier: "g", n: ["On the TV Table", "Op de tv-tafel"], d: ["Beat a TV-table player", "Versla een tv-tafelspeler"], t: (e, s) => s.lvl >= 3 },
    { id: "s_beat4", g: "crown", tier: "l", n: ["World Stage", "Wereldpodium"], d: ["Beat a World-stage player", "Versla een speler van het wereldpodium"], t: (e, s) => s.lvl >= 4 },
    { id: "s_brag", g: "fist", tier: "b", n: ["Bragging Rights at the Table", "Opscheppen aan tafel"], d: ["Beat a friend at Frame", "Versla een vriend in Frame"], t: (e, s) => Object.keys(s.beat).some(k => /^p\d/.test(k)) },
    { id: "s_m10", g: "10", tier: "s", n: ["Table Regular", "Vaste klant aan tafel"], d: ["Play 10 Frame matches", "Speel 10 Frame-matches"], t: (e, s) => s.tot.n >= 10 }
  ];
  /* THE OTHER GAMES' TROPHIES (round 4): every game gives XP and has trophies of its own, not only the 501 Match. on: the
     game whose finish checks it (award below), never a match's record. e: what award() was given for that finish */
  const GACH = [
    { id: "q_full", on: "quiz", g: "q", tier: "s", n: ["Full House", "Volle bak"], d: ["All ten right in a Quiz", "Alle tien goed in een Quiz"], t: e => e.right >= 10 },
    { id: "q_1500", on: "quiz", g: "flame", tier: "g", n: ["Quick on the Draw", "Snel van begrip"], d: ["1,500 points or more in a Quiz", "1500 punten of meer in een Quiz"], t: e => e.score >= 1500 },
    { id: "co_30", on: "checkout", g: "30", tier: "g", n: ["Perfect Ten", "Perfecte tien"], d: ["30 out of 30 in Checkout’s ten scores", "30 van de 30 bij Checkout, tien stuks"], t: e => e.mode === "co10" && e.score >= 30 },
    { id: "co_bogey", on: "checkout", g: "lock", tier: "b", n: ["Bogey Spotter", "Bogeykenner"], d: ["Spot a bogey number in Checkout: tap No out", "Herken een bogey-nummer in Checkout: tik op Kan niet"], t: e => e.bogey > 0 },
    { id: "co_race", on: "checkout", g: "fist", tier: "b", n: ["Race Winner", "Racewinnaar"], d: ["Win a Checkout race against a friend", "Win een Checkout-race tegen een vriend"], t: e => e.race === true },
    { id: "d_all", on: "daily", g: "dart", tier: "b", n: ["All Four", "Alle vier"], d: ["Play all four games of the daily throw", "Speel alle vier de spellen van de worp van de dag"], t: e => (e.games || []).length >= 4 },
    { id: "d_week", on: "daily", g: "7", tier: "s", n: ["Seven in a Row", "Zeven op rij"], d: ["The daily throw seven days in a row", "De worp van de dag zeven dagen op rij"], t: e => e.streak >= 7 },
    { id: "g_one", on: "guess", g: "1", tier: "g", n: ["First Guess", "In één keer"], d: ["Find the darter with your first guess", "Raad de darter in één keer"], t: e => e.won && e.n === 1 },
    { id: "g_week", on: "guess", g: "q", tier: "s", n: ["Walking Encyclopedia", "Wandelende encyclopedie"], d: ["Guess the darter seven days in a row", "Zeven dagen op rij Raad de darter"], t: e => e.streak >= 7 },
    { id: "p_qf", on: "palace", g: "8", tier: "b", n: ["Quarter-finalist", "Kwartfinalist"], d: ["Reach the quarter-finals on the Road to the Palace", "Haal de kwartfinale op weg naar het Paleis"], t: e => e.reached >= 4 },
    { id: "p_final", on: "palace", g: "2", tier: "s", n: ["Finalist", "Finalist"], d: ["Reach the final on the Road to the Palace", "Haal de finale op weg naar het Paleis"], t: e => e.reached >= 6 },
    { id: "p_title", on: "palace", g: "trophy", tier: "g", n: ["Palace Champion", "Kampioen van het Paleis"], d: ["Win the Road to the Palace", "Win Op weg naar het Paleis"], t: e => !!e.title },
    { id: "p_world", on: "palace", g: "crown", tier: "l", n: ["World-class Champion", "Kampioen in wereldklasse"], d: ["Win the Road to the Palace in the World-class field", "Win Op weg naar het Paleis in het veld Wereldklasse"], t: e => !!e.title && e.field === "world" },
    /* round 5: the games with friends, each from its own game only */
    { id: "mu_win", on: "multi", g: "crown", tier: "s", n: ["Top of the Group", "De beste van het stel"], d: ["Win a Match for 3–4", "Win een Match voor 3–4"], t: e => !!e.won },
    { id: "k_win", on: "killer", g: "fist", tier: "s", n: ["Last One Standing", "Als laatste over"], d: ["Win a game of Killer", "Win een potje Killer"], t: e => !!e.won },
    { id: "k_hat", on: "killer", g: "3", tier: "g", n: ["Hat-trick", "Hattrick"], d: ["Take three lives in one visit of Killer", "Pak drie levens in één beurt bij Killer"], t: e => e.best >= 3 },
    { id: "pub_win", on: "pub", g: "q", tier: "s", n: ["Quizmaster", "Quizmaster"], d: ["Win a pub quiz, or share the win", "Win een kroegquiz, of win hem samen"], t: e => !!e.won },
    /* round 6: Top 10s, the Timeline, Netherlands v England */
    { id: "ls_gold", on: "lists", g: "crown", tier: "s", n: ["The Whole List", "De hele lijst"], d: ["Name a whole Top 10s list on your own", "Noem in je eentje een hele lijst bij de Top 10’s"], t: e => e.medal === "gold" && !e.each },
    { id: "ls_five", on: "lists", g: "trophy", tier: "g", n: ["Record Keeper", "Archivaris"], d: ["Gold on five Top 10s lists", "Goud op vijf lijsten bij de Top 10’s"], t: e => e.golds >= 5 },
    { id: "tl_15", on: "timeline", g: "flame", tier: "s", n: ["Darts Historian", "Dartshistoricus"], d: ["15 cards in order in one Timeline run", "15 kaarten op volgorde in één run van de Tijdlijn"], t: e => e.mode === "run" && e.right >= 15 },
    { id: "tl_ten", on: "timeline", g: "10", tier: "g", n: ["Ten Out of Ten", "Tien uit tien"], d: ["All of today’s ten in order on the Timeline", "Alle tien van vandaag op volgorde op de Tijdlijn"], t: e => e.mode === "day" && e.right >= 10 },
    { id: "nl_win", on: "nleng", g: "fist", tier: "b", n: ["Shoot-out Winner", "Winnaar van de shoot-out"], d: ["Win a Netherlands v England duel", "Win een duel Nederland – Engeland"], t: e => !!e.won }
  ];
  ACH.forEach(a => a.sp = a.late ? "all" : "darts");
  GACH.forEach(a => { a.sp = "darts"; ACH.splice(ACH.length - 2, 0, a); });
  SACH.forEach(a => { a.sp = "snooker"; ACH.splice(ACH.length - 2, 0, a); });
  const ACH_XP = { b: 20, s: 40, g: 75, l: 120 };
  const byId = id => ACH.find(a => a.id === id);

  /* the badge: a shield in the tier colour with a glyph (text or a small drawn icon) */
  const ICON = {
    dart: '<path d="M-7 7 4-4M4-4l1.5-5 4 4-5 1.5M2.5-6.5l4 4"/>',
    trophy: '<path d="M-5-8h10v4a5 5 0 0 1-10 0zM0 1v4M-4 8h8M-5-6h-3v1a3 3 0 0 0 3 3M5-6h3v1a3 3 0 0 1-3 3"/>',
    fish: '<path d="M-9 0c3-5 9-6 13-3l4-3v12l-4-3c-4 3-10 2-13-3z"/><circle cx="-3" cy="-1" r=".9" fill="currentColor"/>',
    bull: '<circle r="8"/><circle r="4"/><circle r="1.2" fill="currentColor"/>',
    arrow: '<path d="M-8 8 7-7M2-7h5v5M-8 8l1-4M-8 8l4-1M-4 4l-2-2M-2 2l-2-2"/>',
    star: '<path d="M0-9l2.6 5.6 6 .7-4.5 4.1 1.2 6L0 4.4l-5.3 3 1.2-6-4.5-4.1 6-.7z"/>',
    q: '<path d="M-3.5-3.5a3.6 3.6 0 1 1 5 3.3c-1 .5-1.5 1.2-1.5 2.2v.6"/><circle cx="0" cy="6.3" r=".9" fill="currentColor"/>',
    ice: '<path d="M0-9v18M-7.8-4.5l15.6 9M-7.8 4.5l15.6-9M-2.5-7.5 0-5l2.5-2.5M-2.5 7.5 0 5l2.5 2.5"/>',
    crown: '<path d="M-8 6-9-5l5 4 4-7 4 7 5-4-1 11z"/>',
    fist: '<path d="M-6-2v-3a1.6 1.6 0 0 1 3.2 0v-1a1.6 1.6 0 0 1 3.2 0v1a1.6 1.6 0 0 1 3.2 0v1a1.6 1.6 0 0 1 3.2 0V3a6 6 0 0 1-6 6h-1a6 6 0 0 1-5.8-4.5z"/>',
    flame: '<path d="M0-9c1 4 6 5 6 10a6 6 0 0 1-12 0c0-3 2-4 2.5-6.5C-2.5-3-1-2 .3-2-.5-4.5-1-6.5 0-9z"/>',
    bust: '<path d="M-6-6 6 6M6-6-6 6"/><circle r="8.5"/>',
    card: '<rect x="-8" y="-6" width="16" height="12" rx="2"/><path d="M-5-1h6M-5 2.5h4"/>',
    ball: '<circle r="8"/><circle cx="-2.6" cy="-2.8" r="2" fill="currentColor"/>',
    cue: '<path d="M-9 9 7-7"/><circle cx="8.5" cy="-8.5" r="2.2"/><path d="M-6 3.5-3.5 6"/>',
    lock: '<rect x="-6.5" y="-1" width="13" height="9" rx="2"/><path d="M-4-1v-3a4 4 0 0 1 8 0v3"/>'
  };
  function badge(a, locked){
    const g = a.g, glyph = ICON[g] ? '<g class="ic" transform="translate(24 25)">' + ICON[g] + "</g>" :
      '<text x="24" y="25" class="tx' + (g.length > 3 ? " t4" : g.length > 2 ? " t3" : "") + '">' + esc(g) + "</text>";
    return '<svg class="pg-badge t-' + a.tier + (locked ? " lock" : "") + '" viewBox="0 0 48 48" aria-hidden="true">' +
      '<path class="sh" d="M24 2.5 42 9v14c0 11-8 19.5-18 22.5C14 42.5 6 34 6 23V9z"/><path class="in" d="M24 7.5 37.5 12.3v10.9c0 8.6-6 15.4-13.5 18-7.5-2.6-13.5-9.4-13.5-18V12.3z"/>' +
      (locked ? '<g class="ic" transform="translate(24 25)"><rect x="-5" y="-1" width="10" height="8" rx="1.6"/><path d="M-3-1v-3a3 3 0 0 1 6 0v3"/></g>' : glyph) + "</svg>";
  }

  /* ---------- the log ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function cosOf(pl){
    const c = pl.checkouts || pl.cos;
    if(!Array.isArray(c)) return [];
    return c.map(x => Array.isArray(x) ? [+x[0] || 0, String(x[1] || "")] : typeof x === "number" ? [x, ""] : x && typeof x === "object" ? [+(x.score || x.s) || 0, String(x.label || x.bed || x.double || x.dbl || "")] : null).filter(Boolean).slice(0, 15);
  }
  function hitsOf(pl){
    const h = Array.isArray(pl.hits) ? pl.hits.filter(x => Array.isArray(x) && isFinite(x[0]) && isFinite(x[1])) : [];
    /* keep it small: at most CAP_HITS darts, spread evenly over the match */
    const step = h.length > CAP_HITS ? h.length / CAP_HITS : 1, out = [];
    for(let k = 0; k < h.length && out.length < CAP_HITS; k += step){ const x = h[Math.floor(k)]; out.push([Math.round(x[0]), Math.round(x[1])]); }
    return out;
  }
  function entryOf(m, pl, opp, oppKey){
    const darts = +pl.darts || 0, scored = +pl.scored || 0;
    const avg = pl.avg != null && isFinite(pl.avg) ? +pl.avg : darts ? scored / darts * 3 : 0;
    let ld = Array.isArray(pl.legDarts) ? pl.legDarts.map(Number).filter(x => x > 0) : [];
    /* without legDarts: a one-leg match won is one leg */
    if(!ld.length && pl.won && (+pl.legs || 0) === 1 && (!opp || !(+opp.legs)) && darts) ld = [darts];
    return {
      id: m._id, t: +m.when || Date.now(), st: +pl.start || +m.start || 501, bo: +m.best || 1, o: oppKey, on: opp ? String(opp.name || "") : "",
      w: pl.won ? 1 : 0, l: [+pl.legs || 0, opp ? +opp.legs || 0 : 0], d: darts, sc: scored, a: r1(avg),
      n180: +pl.n180 || 0, n140: +pl.n140 || 0, co: +pl.hiCo || 0, ch: +pl.coHits || 0, cd: +pl.coDarts || 0,
      q: [+pl.qRight || 0, +pl.qAll || 0], pq: [+pl.pressRight || 0, +pl.pressAll || 0], pf: +pl.perfect || 0,
      ld: ld.slice(0, 11), cos: cosOf(pl), rb: +pl.robin || 0, bu: +pl.busts || 0, h: hitsOf(pl)
    };
  }

  /* XP for one match: [[key, xp], ...] */
  const WHY = {
    played: ["Match played", "Match gespeeld"], legs: ["Legs won", "Legs gewonnen"], win: ["Match won", "Match gewonnen"],
    upset: ["Beat a stronger opponent", "Sterkere tegenstander verslagen"], avg: ["Average", "Gemiddelde"], q: ["Questions right", "Vragen goed"],
    pq: ["Pressure questions", "Drukvragen"], pf: ["Perfect visits", "Perfecte beurten"], t140: ["140+ visits", "Beurten van 140+"],
    t180: ["180s", "180's"], co: ["Checkouts", "Uitgooien"], bigco: ["Ton-plus checkout", "Ton-plus finish"], ach: ["Achievements", "Prestaties"],
    fplayed: ["Frame match played", "Frame-match gespeeld"], frames: ["Frames won", "Frames gewonnen"], brk: ["Highest break", "Hoogste break"], pots: ["Pots", "Gepot"],
    safe: ["Safeties that held", "Geslaagde safety's"], b50: ["50+ breaks", "Breaks van 50+"], cent: ["Centuries", "Centuries"], max: ["Maximum", "Maximum"], spf: ["Perfect strikes", "Perfecte stoten"],
    /* round 4: the other games */
    quiz: ["Quiz", "Quiz"], checkout: ["Checkout", "Checkout"], daily: ["The daily throw", "De worp van de dag"], guess: ["Guess the darter", "Raad de darter"],
    round: ["Round won", "Ronde gewonnen"], title: ["Title", "Titel"], race: ["Race won", "Race gewonnen"],
    multi: ["Match for 3–4", "Match voor 3–4"], killer: ["Killer", "Killer"], pub: ["Pub quiz", "Kroegquiz"],
    lists: ["Top 10s", "Top 10’s"], timeline: ["Timeline", "Tijdlijn"], nleng: ["Netherlands v England", "Nederland – Engeland"]
  };
  /* the games XP comes from, for Me's line (round 4). Before round 4 only matches gave XP, so XP no game claims is the 501 Match's */
  const GAMES = { match: ["501 Match", "501 Match"], quick: ["Quick match", "Snelle match"], palace: ["Road to the Palace", "Op weg naar het Paleis"], quiz: ["Quiz", "Quiz"],
    checkout: ["Checkout", "Checkout"], daily: ["The daily throw", "De worp van de dag"], guess: ["Guess the darter", "Raad de darter"],
    multi: ["Match for 3–4", "Match voor 3–4"], killer: ["Killer", "Killer"], pub: ["Pub quiz", "Kroegquiz"],
    lists: ["Top 10s", "Top 10’s"], timeline: ["Timeline", "Tijdlijn"], nleng: ["Netherlands v England", "Nederland – Engeland"] };
  function xpFor(e, strong, rank){
    const x = [];
    const add = (k, v) => { v = Math.round(v); if(v > 0) x.push([k, v]); };
    add("played", 15);
    add("legs", e.l[0] * 20);
    if(e.w) add("win", rank ? 25 + 15 * rank : 60);
    if(e.w && strong) add("upset", 40);
    if(e.d >= 9) add("avg", e.a / 2);
    add("q", e.q[0] * 3);
    add("pq", e.pq[0] * 5);
    add("pf", e.pf * 5);
    add("t140", e.n140 * 10);
    add("t180", e.n180 * 25);
    add("co", e.ch * 10);
    if(e.co >= 100) add("bigco", e.co / 2);
    return x;
  }

  function record(m){
    if(!m || !Array.isArray(m.players)) return null;
    m._id = uid();
    const out = [];
    m.players.forEach(pl => {
      const i = +pl.idx;
      if(!(i >= 0) || pl.cpu) return;
      const opp = m.players.find(x => x !== pl) || null;
      const oppHuman = opp && +opp.idx >= 0 && !opp.cpu;
      const cid = oppHuman ? "" : cpuId(m.opponent);
      const oppKey = !opp ? "solo" : oppHuman ? "p" + opp.idx : "cpu:" + cid;
      const e = entryOf(m, pl, opp, oppKey);
      const p = P(i), before = p.xp, lvB = lvOf(before);
      /* stronger: a computer above your stage (level 1-5 = stage 1 …), or a friend on a higher level */
      const rank = oppHuman || !opp ? 0 : rankOf(cid, opp.avg);
      const stage = Math.min(4, 1 + Math.floor((lvB - 1) / 5));
      const strong = oppHuman ? lvOf(peek(opp.idx).xp) > lvB : rank > stage;
      const why = xpFor(e, strong, rank);

      /* personal bests (a "new" best only when there was one before) */
      const bests = [];
      const bump = (k, v, lower) => {
        if(v == null || !(v > 0)) return;
        const old = p.best[k];
        if(old == null || (lower ? v < old : v > old)){
          if(old != null) bests.push({ k, old, val: v });
          p.best[k] = v;
        }
      };
      if(e.d >= 9) bump("avg", e.a);
      bump("co", e.co);
      bump("m180", e.n180);
      if(e.st === 501 && e.ld.length) bump("leg", Math.min(...e.ld), true);

      /* totals */
      const t = p.tot;
      t.n++; t.w += e.w; t.t180 += e.n180; t.t140 += e.n140; t.legs += e.l[0]; t.darts += e.d; t.sc += e.sc;
      t.qr += e.q[0]; t.qa += e.q[1]; t.pr += e.pq[0]; t.pa += e.pq[1]; t.ch += e.ch; t.cd += e.cd; t.rb += e.rb; t.pf += e.pf;
      if(e.w && opp) p.beat[oppKey] = (p.beat[oppKey] || 0) + 1;

      /* achievements, then XP, then the level ones */
      const got = [];
      const check = late => ACH.forEach(a => {
        if(!!a.late !== late || p.ach[a.id] || a.sp === "snooker" || a.on) return;
        let ok = false; try { ok = !!a.t(e, p, i); } catch(err){}
        if(ok){ p.ach[a.id] = e.t; got.push(a.id); }
      });
      check(false);
      let gain = why.reduce((s, x) => s + x[1], 0);
      const achXp = got.reduce((s, id) => s + ACH_XP[byId(id).tier], 0);
      p.xp = before + gain + achXp;
      const n0 = got.length; check(true);
      const lateXp = got.slice(n0).reduce((s, id) => s + ACH_XP[byId(id).tier], 0);
      p.xp += lateXp;
      if(achXp + lateXp) why.push(["ach", achXp + lateXp]);
      gain = p.xp - before;

      e.xp = gain; e.ach = got;
      /* XP per game (round 4): a match counts under its game (501 Match, Quick match, Road to the Palace) */
      if(m.game){ p.gx = p.gx || {}; p.gx[m.game] = (p.gx[m.game] || 0) + gain; }
      p.log.push(e);
      if(p.log.length > KEEP) p.log.splice(0, p.log.length - KEEP);
      p.log.forEach((x, k) => { if(k < p.log.length - KEEP_HITS && x.h) delete x.h; });
      out.push({ idx: i, name: pl.name || D.store.players[i], xp: gain, xpBefore: before, xpAfter: p.xp, lvBefore: lvB, lvAfter: lvOf(p.xp), why, ach: got, bests, won: !!e.w });
    });
    save();
    return out.length ? { id: m._id, players: out } : null;
  }

  /* ---------- XP FROM EVERY GAME (round 4) ----------
     award(i, game, xp, e, o): player i finished a game that isn't a match record (the Quiz, Checkout, the daily throw, Guess
     the darter) or earned a Road to the Palace bonus on top of its match. xp: what the game gives (the same number BALL is
     sent); e: the finish, for that game's trophies (GACH, on: game); o.why: the lines on the end screen ([key, xp]);
     o.into: a record() result to add this to (the match and its bonus show as one card). Returns a result for render().
     Nothing is ever taken away: XP only goes up, and every game stays open at every level */
  function award(i, game, xp, e, o){
    i = +i; o = o || {};
    if(!(i >= 0)) return null;
    xp = Math.max(0, Math.round(+xp || 0)); e = e || {};
    const p = P(i), before = p.xp, lvB = lvOf(before), got = [];
    const check = late => ACH.forEach(a => {
      if(p.ach[a.id] || (late ? !a.late : a.on !== game)) return;
      let ok = false; try { ok = !!a.t(e, p, i); } catch(err){}
      if(ok){ p.ach[a.id] = Date.now(); got.push(a.id); }
    });
    check(false);
    p.xp = before + xp + got.reduce((s, id) => s + ACH_XP[byId(id).tier], 0);
    const n0 = got.length; check(true);
    p.xp += got.slice(n0).reduce((s, id) => s + ACH_XP[byId(id).tier], 0);
    const gain = p.xp - before;
    p.gx = p.gx || {}; p.gx[game] = (p.gx[game] || 0) + gain;
    /* round 7: the games with friends keep a small record each for Stats and Me (gr), as the others keep theirs */
    if(GREC[game] && !o.into){ p.gr = p.gr || {}; GREC[game](p.gr[game] = p.gr[game] || {}, e); }
    save();
    const why = (o.why || [[game, xp]]).filter(w => w[1] > 0);
    if(gain > xp) why.push(["ach", gain - xp]);
    const into = o.into && o.into.players && o.into.players.find(r => r.idx === i);
    if(into){
      into.xp += gain; into.xpAfter = p.xp; into.lvAfter = lvOf(p.xp);
      const ach = why.find(w => w[0] === "ach"), was = into.why.find(w => w[0] === "ach");
      into.why = into.why.filter(w => w[0] !== "ach").concat(why.filter(w => w[0] !== "ach"));
      if(ach || was) into.why.push(["ach", (ach ? ach[1] : 0) + (was ? was[1] : 0)]);
      into.ach = into.ach.concat(got);
      return o.into;
    }
    return { id: uid(), players: [{ idx: i, name: D.store.players[i], xp: gain, xpBefore: before, xpAfter: p.xp, lvBefore: lvB, lvAfter: lvOf(p.xp), why, ach: got, bests: [], won: false }] };
  }
  /* THE RECORDS OF THE GAMES WITH FRIENDS (round 7): gr[game] in a player's progress, counted at each finish (award).
     multi { n, w }; killer { n, w, tk (lives taken), bt (most in a visit) }; pub { n, w (a shared win counts), best (points) } */
  const inc = (r, k, v) => { r[k] = (r[k] | 0) + (v == null ? 1 : v | 0); };
  const GREC = {
    multi: (r, e) => { inc(r, "n"); if(e.won) inc(r, "w"); },
    killer: (r, e) => { inc(r, "n"); if(e.won) inc(r, "w"); inc(r, "tk", e.taken); r.bt = Math.max(r.bt | 0, e.best | 0); },
    pub: (r, e) => { inc(r, "n"); if(e.won) inc(r, "w"); r.best = Math.max(r.best | 0, e.score | 0); }
  };
  /* a player's records in the games that keep their own (Top 10s, the Timeline, Netherlands v England: their keys) and in
     the games with friends (gr): [{ k, n: name, v: the big figure, s: the line under it, on: played }], for Stats and Me */
  function records(i){
    const p = peek(i), gr = p.gr || {}, out = [];
    const got = (o, k) => o && o.p && o.p[i] ? o.p[i] : null;
    const ls = D.lists ? got(D.lists.readAll()) : null, lsN = ls && ls.best ? Object.keys(ls.best).length : 0, all = D.lists && D.lists.data ? D.lists.data.lists.length : 0;
    out.push({ k: "lists", n: T("Top 10s", "Top 10’s"), on: lsN > 0, v: lsN ? (ls.golds | 0) + T(" gold", " goud") : "–",
      s: !lsN ? T("No list yet", "Nog geen lijst") : all ? T(lsN + " of " + all + " lists done", lsN + " van " + all + " lijsten gedaan") : T(lsN + (lsN === 1 ? " list done" : " lists done"), lsN + (lsN === 1 ? " lijst gedaan" : " lijsten gedaan")) });
    const tl = D.timeline ? got(D.timeline.readAll()) : null, days = tl && tl.days ? Object.keys(tl.days).filter(k => tl.days[k] && tl.days[k].done).length : 0;
    out.push({ k: "timeline", n: T("Timeline", "Tijdlijn"), on: !!(tl && (tl.runs || days)), v: tl && tl.best ? String(tl.best) : "–", s: T("best run · ", "beste run · ") + ((tl && tl.runs) | 0) + T(" runs · ", " runs · ") + days + T(days === 1 ? " day" : " days", days === 1 ? " dag" : " dagen") });
    const nl = D.nleng ? got(D.nleng.readAll()) : null, nlN = nl ? (nl.w | 0) + (nl.l | 0) + (nl.d | 0) : 0;
    out.push({ k: "nleng", n: T("Netherlands v England", "Nederland – Engeland"), on: nlN > 0, v: nlN ? (nl.w | 0) + "–" + (nl.d | 0) + "–" + (nl.l | 0) : "–", s: nlN ? T("won, level, lost · best " + (nl.best | 0) + " right", "gewonnen, gelijk, verloren · beste " + (nl.best | 0) + " goed") : T("No duel yet", "Nog geen duel") });
    const m = gr.multi || {}, k = gr.killer || {}, q = gr.pub || {};
    out.push({ k: "multi", n: T("Match for 3–4", "Match voor 3–4"), on: !!m.n, v: m.n ? (m.w | 0) + "/" + m.n : "–", s: m.n ? T("won of " + m.n + " played", "gewonnen van " + m.n + " gespeeld") : T("Not played yet", "Nog niet gespeeld") });
    out.push({ k: "killer", n: "Killer", on: !!k.n, v: k.n ? (k.w | 0) + "/" + k.n : "–", s: k.n ? T("won · " + (k.tk | 0) + " lives taken", "gewonnen · " + (k.tk | 0) + " levens gepakt") + (k.bt >= 2 ? T(" · " + k.bt + " in a visit", " · " + k.bt + " in een beurt") : "") : T("Not played yet", "Nog niet gespeeld") });
    out.push({ k: "pub", n: T("Pub quiz", "Kroegquiz"), on: !!q.n, v: q.n ? (q.w | 0) + "/" + q.n : "–", s: q.n ? T("won · best " + (q.best | 0) + " points", "gewonnen · beste " + (q.best | 0) + " punten") : T("Not played yet", "Nog niet gespeeld") });
    return out;
  }
  /* XP per game for Me: [[name, xp], …], the most first */
  function byGame(i){
    const p = peek(i), gx = p.gx || {}, out = [];
    let rest = p.xp;
    Object.keys(gx).forEach(k => { rest -= gx[k]; });
    Object.keys(GAMES).forEach(k => { const v = (gx[k] || 0) + (k === "match" ? Math.max(0, rest) : 0); if(v > 0) out.push([T(GAMES[k][0], GAMES[k][1]), v, k]); });
    return out.sort((a, b) => b[1] - a[1]);
  }

  /* ---------- Frame (snooker): its own totals, log and trophies; the XP and level are shared ----------
     frame.js calls D.progress.recordFrame(m) at the end of a match:
       m = { mode: "frame", reds: 6 | 15, best, when, opponent: { id, name, lvl } | null,
             players: [{ idx, name, cpu, won, frames, pts, hb, pots, att, saf, safOk, fouls, b20, b50,
                         cent, max, q: [right, all], pq: [right, all], perf, ice, pk: [6 pockets], lp, rbw, comeback }] } */
  const blankS = () => ({ tot: { n: 0, w: 0, fw: 0, fl: 0, pots: 0, att: 0, saf: 0, so: 0, fo: 0, qr: 0, qa: 0, pr: 0, pa: 0, b50: 0, cent: 0, pts: 0, pf: 0, pk: [0, 0, 0, 0, 0, 0] }, best: {}, beat: {}, lvl: -1, log: [] });
  const SN = p => (p.sn = p.sn || blankS());
  const snPeek = i => (S.p[i] && S.p[i].sn) || blankS();
  const n0 = v => +v || 0;
  function frameEntry(m, pl, opp, oppKey){
    return { id: m._id, t: +m.when || Date.now(), sp: "snooker", reds: +m.reds || 6, bo: +m.best || 1, o: oppKey, on: opp ? String(opp.cpu && m.opponent ? m.opponent.name : opp.name || "") : "",
      w: pl.won ? 1 : 0, f: [n0(pl.frames), opp ? n0(opp.frames) : 0], sc: n0(pl.pts), hb: n0(pl.hb), pots: n0(pl.pots), att: n0(pl.att), saf: n0(pl.saf), so: n0(pl.safOk),
      fo: n0(pl.fouls), b50: n0(pl.b50), cent: n0(pl.cent), mx: n0(pl.max), q: Array.isArray(pl.q) ? pl.q.map(n0) : [0, 0], pq: Array.isArray(pl.pq) ? pl.pq.map(n0) : [0, 0],
      pf: n0(pl.perf), ice: n0(pl.ice), pk: Array.isArray(pl.pk) ? pl.pk.slice(0, 6).map(n0) : [0, 0, 0, 0, 0, 0], lp: n0(pl.lp), rbw: n0(pl.rbw), cb: n0(pl.comeback) };
  }
  function xpFrame(e, strong, rank){
    const x = [], add = (k, v) => { v = Math.round(v); if(v > 0) x.push([k, v]); };
    add("fplayed", 15);
    add("frames", e.f[0] * 20);
    if(e.w) add("win", rank ? 25 + 15 * rank : 60);
    if(e.w && strong) add("upset", 40);
    add("brk", e.hb / 2);
    add("pots", e.pots * 3);
    add("safe", e.so * 4);
    add("q", e.q[0] * 3);
    add("pq", e.pq[0] * 5);
    add("spf", e.pf * 5);
    add("b50", e.b50 * 15);
    add("cent", e.cent * 40);
    if(e.mx) add("max", 100);
    return x;
  }
  function recordFrame(m){
    if(!m || !Array.isArray(m.players)) return null;
    m._id = uid();
    const out = [];
    m.players.forEach(pl => {
      const i = +pl.idx;
      if(!(i >= 0) || pl.cpu) return;
      const opp = m.players.find(x => x !== pl) || null, oppHuman = opp && +opp.idx >= 0 && !opp.cpu;
      const oppKey = !opp ? "solo" : oppHuman ? "p" + opp.idx : "cpu:" + (m.opponent ? m.opponent.id : "cpu");
      const e = frameEntry(m, pl, opp, oppKey);
      const p = P(i), sn = SN(p), before = p.xp, lvB = lvOf(before);
      const rank = oppHuman || !m.opponent ? 0 : (+m.opponent.lvl || 0) + 1;
      const stage = Math.min(5, 1 + Math.floor((lvB - 1) / 4));
      const strong = oppHuman ? lvOf(peek(opp.idx).xp) > lvB : rank > stage;
      const why = xpFrame(e, strong, rank);
      const bests = [];
      const bump = (k, v) => { if(!(v > 0)) return; const old = sn.best[k]; if(old == null || v > old){ if(old != null) bests.push({ k, old, val: v }); sn.best[k] = v; } };
      bump("hb", e.hb); bump("lp", e.lp);
      const t = sn.tot;
      t.n++; t.w += e.w; t.fw += e.f[0]; t.fl += e.f[1]; t.pots += e.pots; t.att += e.att; t.saf += e.saf; t.so += e.so; t.fo += e.fo;
      t.qr += e.q[0]; t.qa += e.q[1]; t.pr += e.pq[0]; t.pa += e.pq[1]; t.b50 += e.b50; t.cent += e.cent; t.pts += e.sc; t.pf += e.pf;
      e.pk.forEach((v, k) => t.pk[k] += v);
      if(e.w && opp){ sn.beat[oppKey] = (sn.beat[oppKey] || 0) + 1; if(!oppHuman && m.opponent) sn.lvl = Math.max(sn.lvl, +m.opponent.lvl || 0); }
      const got = [];
      const check = late => ACH.forEach(a => {
        if(!!a.late !== late || p.ach[a.id] || a.sp === "darts") return;
        let ok = false; try { ok = !!a.t(e, a.sp === "snooker" ? sn : p, i); } catch(err){}
        if(ok){ p.ach[a.id] = e.t; got.push(a.id); }
      });
      check(false);
      const gain0 = why.reduce((s, x) => s + x[1], 0), achXp = got.reduce((s, id) => s + ACH_XP[byId(id).tier], 0);
      p.xp = before + gain0 + achXp;
      const k0 = got.length; check(true);
      const lateXp = got.slice(k0).reduce((s, id) => s + ACH_XP[byId(id).tier], 0);
      p.xp += lateXp;
      if(achXp + lateXp) why.push(["ach", achXp + lateXp]);
      e.xp = p.xp - before; e.ach = got;
      sn.log.push(e);
      if(sn.log.length > KEEP) sn.log.splice(0, sn.log.length - KEEP);
      out.push({ idx: i, name: pl.name || D.store.players[i], xp: p.xp - before, xpBefore: before, xpAfter: p.xp, lvBefore: lvB, lvAfter: lvOf(p.xp), why, ach: got, bests, won: !!e.w });
    });
    save();
    return out.length ? { id: m._id, players: out } : null;
  }

  /* ---------- the end-screen block ---------- */
  const BEST_L = {
    hb: [T.bind(null, "Highest break", "Hoogste break"), v => v], lp: [T.bind(null, "Longest pot", "Langste pot"), v => (v / 1000).toFixed(2).replace(".", D.store.lang === "nl" ? "," : ".") + " m"],
    avg: [T.bind(null, "Best average", "Beste gemiddelde"), v => v.toFixed(1)], co: [T.bind(null, "Highest checkout", "Hoogste finish"), v => v],
    m180: [T.bind(null, "Most 180s in a match", "Meeste 180's in een match"), v => v], leg: [T.bind(null, "Fewest darts in a leg", "Minste pijlen in een leg"), v => v]
  };
  const lvBadge = n => '<span class="pg-lv"><small>LV</small><b>' + n + "</b></span>";
  /* IN BALL (bridge v2): player 0 is BALL's player, and their level is BALL's. Their card shows BALL's level (the one log()
     gave back, else user()'s) with DART's level name as a title under it, and no level-up of DART's own: BALL shows its
     own moment over the frame. A friend on the phone keeps DART's level. null outside such a BALL */
  const ballLv = i => +i === 0 && D.ball && D.ball.v2 && D.ball.lv ? D.ball.lv() : null;
  const pct1 = v => (Math.max(0, Math.min(1, +v || 0)) * 100).toFixed(1) + "%";
  const ballBarl = L => '<span class="pg-xpn">' + T("BALL level ", "BALL-level ") + L.n + "</span><span>" + (L.next > 0 ? L.cur + "/" + L.next + " XP" : esc(L.title || "")) + "</span>";
  function ballCard(r, k, L, still){
    return '<section class="pg-card d-ballcard" data-k="' + k + '" style="--d:' + k + '">' +
      '<header>' + lvBadge(L.n) + '<div class="pg-who"><b>' + esc(r.name) + '</b><small class="pg-ttl">' + esc(title(r.lvAfter)) + " · " + T("darts", "darts") + '</small></div>' +
      '<span class="pg-gain">+<b>' + (still ? r.xp : 0) + "</b> XP</span></header>" +
      '<div class="pg-bar"><i style="width:' + (still ? pct1(L.pct) : pct1(L.from && L.from.n === L.n ? L.from.pct : 0)) + '"></i></div>' +
      '<div class="pg-barl">' + ballBarl(L) + "</div>";
  }
  /* o.party === false: no confetti (the computer won the match) */
  function render(el, res, wait, o){
    if(!el) return;
    if(!res || !res.players || !res.players.length){ el.innerHTML = ""; return; }
    const still = calm();
    el.classList.add("pg-end");
    el.innerHTML = res.players.map((r, k) => {
      const f0 = frac(r.xpBefore), L = ballLv(r.idx);
      if(L) return ballCard(r, k, L, still) +
        '<div class="pg-why">' + r.why.map(w => { const l = WHY[w[0]] || w[2] || [w[0], w[0]]; return "<span>" + esc(T(l[0], l[1])) + " <b>+" + w[1] + "</b></span>"; }).join("") + "</div>" +
        (r.bests.length ? '<div class="pg-bests">' + r.bests.map(b => '<div class="pg-best"><span>' + T("New personal best", "Nieuw persoonlijk record") + " · " + BEST_L[b.k][0]() + "</span><b>" + BEST_L[b.k][1](b.old) + ' <i>›</i> <em>' + BEST_L[b.k][1](b.val) + "</em></b></div>").join("") + "</div>" : "") +
        (r.ach.length ? '<div class="pg-new"><p class="lbl">' + T("Unlocked", "Ontgrendeld") + '</p><div class="pg-achs">' + r.ach.map((id, j) => { const a = byId(id); return '<div class="pg-ach t-' + a.tier + '" style="--j:' + j + '">' + badge(a) + "<div><b>" + esc(T(a.n[0], a.n[1])) + "</b><span>" + esc(T(a.d[0], a.d[1])) + "</span></div></div>"; }).join("") + "</div></div>" : "") +
        "</section>";
      return '<section class="pg-card" data-k="' + k + '" style="--d:' + k + '">' +
        '<header>' + lvBadge(r.lvBefore) + '<div class="pg-who"><b>' + esc(r.name) + '</b><small class="pg-ttl">' + esc(title(r.lvBefore)) + '</small></div>' +
        '<span class="pg-gain">+<b>' + (still ? r.xp : 0) + "</b> XP</span></header>" +
        '<div class="pg-bar"><i style="width:' + (f0 * 100).toFixed(1) + '%"></i></div>' +
        '<div class="pg-barl"><span class="pg-xpn">' + r.xpBefore + " XP</span><span>" + (r.lvBefore >= MAXLV ? T("Top level", "Hoogste level") : T("Next: ", "Volgende: ") + need(r.lvBefore + 1) + " XP") + "</span></div>" +
        '<div class="pg-up" hidden></div>' +
        '<div class="pg-why">' + r.why.map(w => { const l = WHY[w[0]] || w[2] || [w[0], w[0]]; return "<span>" + esc(T(l[0], l[1])) + " <b>+" + w[1] + "</b></span>"; }).join("") + "</div>" +
        (r.bests.length ? '<div class="pg-bests">' + r.bests.map(b => '<div class="pg-best"><span>' + T("New personal best", "Nieuw persoonlijk record") + " · " + BEST_L[b.k][0]() + "</span><b>" + BEST_L[b.k][1](b.old) + ' <i>›</i> <em>' + BEST_L[b.k][1](b.val) + "</em></b></div>").join("") + "</div>" : "") +
        (r.ach.length ? '<div class="pg-new"><p class="lbl">' + T("Unlocked", "Ontgrendeld") + '</p><div class="pg-achs">' + r.ach.map((id, j) => { const a = byId(id); return '<div class="pg-ach t-' + a.tier + '" style="--j:' + j + '">' + badge(a) + "<div><b>" + esc(T(a.n[0], a.n[1])) + "</b><span>" + esc(T(a.d[0], a.d[1])) + "</span></div></div>"; }).join("") + "</div></div>" : "") +
        "</section>";
    }).join("");
    res.players.forEach((r, k) => animate(el.querySelector('.pg-card[data-k="' + k + '"]'), r, still, k, wait, !(o && o.party === false)));
  }
  /* BALL's level as it comes back from log() (perhaps a moment later): the card follows */
  if(typeof window !== "undefined" && window.addEventListener) window.addEventListener("dart:balllevel", e => {
    const L = e.detail; if(!L || !(L.n > 0) || typeof document === "undefined") return;
    document.querySelectorAll(".pg-card.d-ballcard").forEach(card => {
      const b = card.querySelector(".pg-lv b"), bar = card.querySelector(".pg-bar i"), bl = card.querySelector(".pg-barl");
      if(b) b.textContent = L.n;
      if(bl) bl.innerHTML = ballBarl(L);
      if(bar && card.dataset.filled) bar.style.width = pct1(L.pct);
    });
  });
  /* a BALL card: the XP counts up and BALL's bar fills to where it is now; no level-up here (BALL has its own) */
  function animateBall(card, r, still, k, wait, party){
    const bar = card.querySelector(".pg-bar i"), gain = card.querySelector(".pg-gain b"), achs = card.querySelectorAll(".pg-ach"), F = fx();
    const L = () => ballLv(0) || { pct: 0 };
    if(still){ card.dataset.filled = 1; bar.style.width = pct1(L().pct); achs.forEach(a => a.classList.add("in")); return; }
    const at = (f, ms) => setTimeout(() => { if(card.isConnected) f(); }, ms);
    let t = (wait || 0) + 450 + k * 650;
    at(() => { if(F) F.count(gain, r.xp, { dur: 1100 }); else gain.textContent = r.xp; }, t);
    at(() => { card.dataset.filled = 1; bar.style.transition = "width 900ms cubic-bezier(.3,.7,.3,1)"; bar.style.width = pct1(L().pct); }, t);
    t += 1020;
    achs.forEach((a, j) => at(() => {
      a.classList.add("in");
      if(F && j === 0 && (a.classList.contains("t-g") || a.classList.contains("t-l"))) F.sparks(a.querySelector(".pg-badge"));
      if(D.sfx && D.sfx.tick) D.sfx.tick();
    }, t + j * 260));
    if(r.bests.length && F && party) at(() => F.party(), t + achs.length * 260 + 100);
  }
  function animate(card, r, still, k, wait, party){
    if(!card) return;
    if(card.classList.contains("d-ballcard")) return animateBall(card, r, still, k, wait, party);
    const bar = card.querySelector(".pg-bar i"), lv = card.querySelector(".pg-lv b"), ttl = card.querySelector(".pg-ttl"), up = card.querySelector(".pg-up");
    const xpn = card.querySelector(".pg-xpn"), nxt = card.querySelector(".pg-barl span:last-child");
    const setLv = n => {
      lv.textContent = n; ttl.textContent = title(n);
      nxt.textContent = n >= MAXLV ? T("Top level", "Hoogste level") : T("Next: ", "Volgende: ") + need(n + 1) + " XP";
    };
    const showUp = n => { up.hidden = false; up.innerHTML = "<span>" + T("Level up", "Level omhoog") + "</span><b>" + n + " · " + esc(title(n)) + "</b>"; };
    const achs = card.querySelectorAll(".pg-ach");
    if(still){
      bar.style.width = (frac(r.xpAfter) * 100).toFixed(1) + "%"; setLv(r.lvAfter); xpn.textContent = r.xpAfter + " XP";
      if(r.lvAfter > r.lvBefore){ showUp(r.lvAfter); card.classList.add("lvup"); }
      achs.forEach(a => a.classList.add("in"));
      return;
    }
    const at = (f, ms) => setTimeout(() => { if(card.isConnected) f(); }, ms);
    const t0 = (wait || 0) + 450 + k * 650;
    const gain = card.querySelector(".pg-gain b"), F = fx();
    at(() => { if(F) F.count(gain, r.xp, { dur: 1100 }); else gain.textContent = r.xp; if(F) F.count(xpn, r.xpAfter, { from: r.xpBefore, dur: 1100 }); }, t0);
    /* the bar: fill to the top of each level crossed, flash, start again from empty */
    let t = t0, lvNow = r.lvBefore;
    const SEG = 700;
    while(lvNow < r.lvAfter){
      const n = lvNow + 1;
      at(() => { bar.style.transition = "width " + SEG + "ms cubic-bezier(.3,.7,.3,1)"; bar.style.width = "100%"; }, t);
      t += SEG;
      at(() => {
        setLv(n); showUp(n); card.classList.remove("lvup"); void card.offsetWidth; card.classList.add("lvup");
        if(F){ F.bump(card.querySelector(".pg-lv")); F.sparks(card.querySelector(".pg-lv")); F.buzz([20, 40, 60]); }
        if(D.sfx && D.sfx.good) D.sfx.good();
        bar.style.transition = "none"; bar.style.width = "0%"; void bar.offsetWidth;
      }, t);
      t += 520; lvNow = n;
    }
    at(() => {
      bar.style.transition = "width " + SEG + "ms cubic-bezier(.3,.7,.3,1)"; bar.style.width = (frac(r.xpAfter) * 100).toFixed(1) + "%";
      xpn.textContent = r.xpAfter + " XP";
    }, t);
    t += SEG + 120;
    achs.forEach((a, j) => at(() => {
      a.classList.add("in");
      if(F && j === 0 && (a.classList.contains("t-g") || a.classList.contains("t-l"))) F.sparks(a.querySelector(".pg-badge"));
      if(D.sfx && D.sfx.tick) D.sfx.tick();
    }, t + j * 260));
    if(r.bests.length && F && party) at(() => F.party(), t + achs.length * 260 + 100);
  }

  /* ---------- reading the log ---------- */
  const logOf = i => peek(i).log;
  /* a player's form for the friend handicap: the average of the last five 501 matches, null with none */
  function form(i){
    const a = logOf(i).filter(e => e.d >= 9).slice(-5).map(e => e.a);
    return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  }
  function h2h(a, b){
    /* the matches between friends a and b, from a's log: { w, l, legs:[a, b], list (newest last) } */
    const list = logOf(a).filter(e => e.o === "p" + b);
    const w = list.filter(e => e.w).length;
    return { w, l: list.length - w, legs: list.reduce((s, e) => [s[0] + e.l[0], s[1] + e.l[1]], [0, 0]), list };
  }
  function vsCpu(i){
    const out = {};
    logOf(i).forEach(e => {
      if(!/^cpu:/.test(e.o)) return;
      const k = e.o.slice(4), o = out[k] = out[k] || { w: 0, l: 0 };
      if(e.w) o.w++; else o.l++;
    });
    return out;
  }
  function favDouble(i){
    const n = {};
    let all = 0;
    logOf(i).forEach(e => (e.h || []).forEach(h => {
      const d = D.board.hit(h[0], h[1]);
      if(d.m === 2 && d.n){ const k = d.n === 25 ? "Bull" : "D" + d.n; n[k] = (n[k] || 0) + 1; all++; }
    }));
    (logOf(i)).forEach(e => (e.cos || []).forEach(c => { if(c[1]) n[c[1]] = (n[c[1]] || 0) + 0.5; }));
    const top = Object.entries(n).sort((x, y) => y[1] - x[1])[0];
    return top ? { k: top[0], n: Math.round(top[1]) } : null;
  }
  function ago(t){
    const d = Math.floor((Date.now() - t) / 864e5);
    if(d <= 0) return T("today", "vandaag");
    if(d === 1) return T("yesterday", "gisteren");
    if(d < 14) return T(d + " days ago", d + " dagen geleden");
    return new Date(t).toLocaleDateString(D.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "short" });
  }

  /* ---------- the stats page (#stats-i) ---------- */
  function spark(vals){
    const W = 300, H = 76, pad = 6;
    if(vals.length < 2) return '<p class="note">' + T("Play two matches to see your form line.", "Speel twee matches voor je vormlijn.") + "</p>";
    const lo = Math.min(...vals), hi = Math.max(...vals), span = Math.max(1, hi - lo);
    const X = k => pad + k * (W - pad * 2) / (vals.length - 1), Y = v => pad + 8 + (1 - (v - lo) / span) * (H - pad * 2 - 14);
    const pts = vals.map((v, k) => X(k).toFixed(1) + "," + Y(v).toFixed(1));
    const mean = vals.reduce((s, v) => s + v, 0) / vals.length, last = vals[vals.length - 1];
    return '<svg class="pg-spark" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + T("Average per match", "Gemiddelde per match") + '">' +
      '<line class="mean" x1="' + pad + '" x2="' + (W - pad) + '" y1="' + Y(mean).toFixed(1) + '" y2="' + Y(mean).toFixed(1) + '"/>' +
      '<polygon class="area" points="' + X(0).toFixed(1) + "," + H + " " + pts.join(" ") + " " + X(vals.length - 1).toFixed(1) + "," + H + '"/>' +
      '<polyline class="ln" points="' + pts.join(" ") + '"/>' +
      '<circle class="dot" cx="' + X(vals.length - 1).toFixed(1) + '" cy="' + Y(last).toFixed(1) + '" r="4"/></svg>' +
      '<div class="pg-spark-l"><span>' + T("low ", "laagste ") + "<b>" + lo.toFixed(1) + "</b></span><span>" + T("mean ", "gemiddeld ") + "<b>" + mean.toFixed(1) + "</b></span><span>" + T("high ", "hoogste ") + "<b>" + hi.toFixed(1) + "</b></span></div>";
  }
  function heat(i){
    const hs = [];
    logOf(i).forEach(e => (e.h || []).forEach(h => hs.push(h)));
    if(!hs.length) return { html: D.board.svg({ cls: "pg-heatb" }), n: 0, m: 0 };
    const m = logOf(i).filter(e => e.h && e.h.length).length;
    /* the glow: blurred soft circles that add up; the darts: small dots */
    const glow = hs.map(h => '<circle cx="' + h[0] + '" cy="' + h[1] + '" r="11"/>').join("");
    const dots = hs.map(h => '<circle cx="' + h[0] + '" cy="' + h[1] + '" r="2.2"/>').join("");
    const ov = '<defs><filter id="pghb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter></defs>' +
      '<g class="pg-glow" filter="url(#pghb)">' + glow + '</g><g class="pg-dots">' + dots + "</g>";
    return { html: D.board.svg({ cls: "pg-heatb" }).replace('<g class="lit"></g>', '<g class="lit">' + ov + "</g>"), n: hs.length, m };
  }
  /* the pockets a player pots into: a small table with a count per pocket (snooker's heatmap) */
  function pocketMap(pk){
    const P = D.phys, TB = D.table; if(!P || !TB) return null;
    const max = Math.max(1, ...pk), all = pk.reduce((s, v) => s + v, 0);
    const marks = P.POCKETS.map((p, k) => {
      const x = p.at[0] + (p.at[0] ? -250 : 250), y = p.corner ? p.at[1] + (p.at[1] ? -320 : 380) : p.at[1] + 60;
      const r = 70 + 170 * Math.sqrt(pk[k] / max);
      return (pk[k] ? '<circle class="pg-pkg" cx="' + p.at[0] + '" cy="' + p.at[1] + '" r="' + r.toFixed(0) + '"/>' : "") + '<text class="pg-pkn" x="' + x + '" y="' + y + '">' + pk[k] + "</text>";
    }).join("");
    return { html: TB.svg({ cls: "pg-pockets", mini: true }).replace('<g class="fx"></g>', '<g class="fx">' + marks + "</g>"), all };
  }
  function page(el, idx, sport){
    const players = D.store.players;
    let i = +idx; if(!(i >= 0 && i < players.length)) i = D.store.me;
    const own = D.store.sportOf ? D.store.sportOf(i) : null;
    sport = !D.SNOOKER ? "darts" : sport === "snooker" || sport === "darts" ? sport : own === "snooker" ? "snooker" : "darts";
    const p = peek(i), inf = info(i), sn = snPeek(i), BL = ballLv(i);
    const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "–";
    const tile = (lbl, val, sub, cls) => '<div class="pg-tile' + (cls ? " " + cls : "") + '"><span>' + lbl + "</span><b>" + val + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</div>";
    const mine = ACH.filter(a => a.sp === sport || a.sp === "all"), unlocked = mine.filter(a => p.ach[a.id]).length;
    const trophies = '<h2 class="sub-h">' + T("Trophies ", "Bekers ") + unlocked + "/" + mine.length + '</h2><div class="pg-grid">' +
      mine.map(a => { const on = !!p.ach[a.id]; return '<div class="pg-tr' + (on ? " on t-" + a.tier : "") + '" title="' + esc(T(a.d[0], a.d[1])) + '">' + badge(a, !on) + "<b>" + esc(T(a.n[0], a.n[1])) + "</b><span>" + esc(on ? ago(p.ach[a.id]) : T(a.d[0], a.d[1])) + "</span></div>"; }).join("") + "</div>";
    let body;
    if(sport === "darts"){
      const t = p.tot, log = p.log;
      const last = log.slice(-20).filter(e => e.d >= 9).map(e => e.a);
      const avgAll = t.darts ? t.sc / t.darts * 3 : 0;
      const fav = favDouble(i), hm = heat(i);
      /* head to head */
      const friends = players.map((n, j) => j).filter(j => j !== i).map(j => {
        const h = h2h(i, j), lastE = h.list[h.list.length - 1];
        return '<div class="pg-h2h"><span class="pl">' + D.av(j) + "<span>" + T("vs ", "tegen ") + esc(players[j]) + "<small>" + (lastE ? (lastE.w ? T("Won ", "Gewonnen ") : T("Lost ", "Verloren ")) + lastE.l[0] + "–" + lastE.l[1] + " · " + ago(lastE.t) : T("Not played yet", "Nog niet gespeeld")) + "</small></span></span>" +
          '<span class="pg-wl' + (h.list.length ? "" : " none") + '"><b class="w">' + h.w + "</b><i>–</i><b class=\"l\">" + h.l + "</b></span></div>";
      }).join("");
      /* the twelve characters, easiest first, and whoever else is in an old log */
      const vc = vsCpu(i), lvls = ((D.hand && D.hand.OPP) || []).map(o => o.id).concat(Object.keys(vc).filter(k => !cpuOf(k)));
      const cpus = lvls.map(k => { const o = vc[k] || { w: 0, l: 0 }; return '<div class="pg-cpu' + (o.w ? " beat" : "") + '"><span>' + esc(cpuName(k)) + "</span><b>" + o.w + "<i>–</i>" + o.l + "</b></div>"; }).join("");
      body = (t.n ? "" : '<p class="lead pg-empty">' + T("No matches yet. Play a 501 Match to start the record: XP, trophies and a heatmap of your darts.", "Nog geen matches. Speel een 501 Match om te beginnen: XP, bekers en een heatmap van je pijlen.") + "</p>") +
        '<h2 class="sub-h">' + T("Numbers", "Cijfers") + '</h2><div class="pg-tiles">' +
          tile(T("Matches", "Matches"), t.n, t.n ? t.w + T(" won", " gewonnen") : "") +
          tile(T("Average", "Gemiddelde"), avgAll ? avgAll.toFixed(1) : "–", T("all matches", "alle matches")) +
          tile(T("Best average", "Beste gemiddelde"), p.best.avg != null ? p.best.avg.toFixed(1) : "–", "", "gold") +
          tile(T("High checkout", "Hoogste finish"), p.best.co || "–", "", "gold") +
          tile(T("Best leg", "Beste leg"), p.best.leg ? p.best.leg : "–", p.best.leg ? T("darts", "pijlen") : "", "gold") +
          tile(T("180s", "180's"), t.t180, p.best.m180 ? T("best ", "record ") + p.best.m180 + T(" in a match", " in een match") : "") +
          tile(T("Checkout %", "Uitgooi-%"), pct(t.ch, t.cd), t.cd ? t.ch + "/" + t.cd + T(" at a double", " op een dubbel") : "") +
          tile(T("Favourite double", "Favoriete dubbel"), fav ? esc(fav.k) : "–", fav ? fav.n + T(" hits", " raak") : "") +
          tile(T("Questions", "Vragen"), pct(t.qr, t.qa), t.qa ? t.qr + "/" + t.qa + T(" right", " goed") : "") +
          tile(T("Pressure", "Druk"), pct(t.pr, t.pa), t.pa && t.qa && t.pr / t.pa > t.qr / t.qa ? T("clutch", "koelbloedig") : t.pa ? t.pr + "/" + t.pa : "") +
        "</div>" +
        '<h2 class="sub-h">' + T("Form · average, last ", "Vorm · gemiddelde, laatste ") + Math.max(last.length, 0) + '</h2><div class="pg-box">' + spark(last) + "</div>" +
        '<h2 class="sub-h">' + T("Where your darts land", "Waar je pijlen landen") + '</h2><div class="pg-box pg-heat">' + hm.html +
          '<p class="note">' + (hm.n ? T(hm.n + " darts from the last " + hm.m + (hm.m === 1 ? " match" : " matches") + ". The brighter, the more often.", hm.n + " pijlen uit de laatste " + hm.m + (hm.m === 1 ? " match" : " matches") + ". Hoe feller, hoe vaker.") : T("Your darts show up here after a match.", "Na een match zie je hier je pijlen.")) + "</p></div>" +
        '<h2 class="sub-h">' + T("Head to head", "Onderling") + "</h2>" + (friends ? '<div class="pg-h2hs">' + friends + "</div>" : "") + '<div class="pg-cpus">' + cpus + "</div>" +
        /* round 7: the other games' records */
        '<h2 class="sub-h">' + T("More games", "Meer spellen") + '</h2><div class="pg-tiles pg-recs">' + records(i).map(r => tile(esc(r.n), r.v, esc(r.s), r.on ? "" : "off")).join("") + "</div>";
    } else {
      const t = sn.tot, log = sn.log, b = sn.best, frames = t.fw + t.fl;
      const last = log.slice(-20).map(e => e.hb);
      const pm = pocketMap(t.pk), fav = t.pk.indexOf(Math.max(...t.pk));
      const PKN = [["top left", "linksboven"], ["top right", "rechtsboven"], ["bottom left", "linksonder"], ["bottom right", "rechtsonder"], ["left middle", "midden links"], ["right middle", "midden rechts"]];
      const friends = players.map((n, j) => j).filter(j => j !== i).map(j => {
        const list = log.filter(e => e.o === "p" + j), w = list.filter(e => e.w).length, lastE = list[list.length - 1];
        return '<div class="pg-h2h"><span class="pl">' + D.av(j) + "<span>" + T("vs ", "tegen ") + esc(players[j]) + "<small>" + (lastE ? (lastE.w ? T("Won ", "Gewonnen ") : T("Lost ", "Verloren ")) + lastE.f[0] + "–" + lastE.f[1] + " · " + ago(lastE.t) : T("Not played yet", "Nog niet gespeeld")) + "</small></span></span>" +
          '<span class="pg-wl' + (list.length ? "" : " none") + '"><b class="w">' + w + "</b><i>–</i><b class=\"l\">" + (list.length - w) + "</b></span></div>";
      }).join("");
      const opps = (D.cue && D.cue.OPP) || [];
      const cpus = opps.map(o => { const list = log.filter(e => e.o === "cpu:" + o.id), w = list.filter(e => e.w).length; return '<div class="pg-cpu' + (w ? " beat" : "") + '"><span>' + esc(T(o.nick[0], o.nick[1])) + "</span><b>" + w + "<i>–</i>" + (list.length - w) + "</b></div>"; }).join("");
      body = (t.n ? "" : '<p class="lead pg-empty">' + T("No frames yet. Play a Frame to start the record: XP, trophies and the pockets you pot into.", "Nog geen frames. Speel een Frame om te beginnen: XP, bekers en de zakken waarin je pot.") + "</p>") +
        '<h2 class="sub-h">' + T("Numbers", "Cijfers") + '</h2><div class="pg-tiles">' +
          tile(T("Matches", "Matches"), t.n, t.n ? t.w + T(" won", " gewonnen") : "") +
          tile(T("Frames", "Frames"), frames, frames ? t.fw + T(" won", " gewonnen") : "") +
          tile(T("Highest break", "Hoogste break"), b.hb || "–", "", "gold") +
          tile(T("Longest pot", "Langste pot"), b.lp ? BEST_L.lp[1](b.lp) : "–", "", "gold") +
          tile(T("Pot success", "Potsucces"), pct(t.pots, t.att), t.att ? t.pots + "/" + t.att : "") +
          tile(T("Safety success", "Safetysucces"), pct(t.so, t.saf), t.saf ? t.so + "/" + t.saf + T(" held", " geslaagd") : "") +
          tile(T("50+ breaks", "Breaks van 50+"), t.b50, t.cent ? t.cent + T(" centuries", " centuries") : "") +
          tile(T("Fouls", "Fouten"), frames ? (t.fo / frames).toFixed(1) : "–", T("per frame", "per frame")) +
          tile(T("Questions", "Vragen"), pct(t.qr, t.qa), t.qa ? t.qr + "/" + t.qa + T(" right", " goed") : "") +
          tile(T("Pressure", "Druk"), pct(t.pr, t.pa), t.pa && t.qa && t.pr / t.pa > t.qr / t.qa ? T("nerves of steel", "zenuwen van staal") : t.pa ? t.pr + "/" + t.pa : "") +
        "</div>" +
        '<h2 class="sub-h">' + T("Form · highest break, last ", "Vorm · hoogste break, laatste ") + last.length + '</h2><div class="pg-box">' + spark(last) + "</div>" +
        '<h2 class="sub-h">' + T("Your pockets", "Jouw zakken") + '</h2><div class="pg-box pg-pk">' + (pm ? pm.html : "") +
          '<p class="note">' + (pm && pm.all ? T(pm.all + " balls potted. Favourite: " + PKN[fav][0] + ".", pm.all + " ballen gepot. Favoriet: " + PKN[fav][1] + ".") : T("Your pots show up here after a Frame.", "Na een Frame zie je hier je pots.")) + "</p></div>" +
        '<h2 class="sub-h">' + T("Head to head", "Onderling") + "</h2>" + (friends ? '<div class="pg-h2hs">' + friends + "</div>" : "") + '<div class="pg-cpus">' + cpus + "</div>";
    }

    el.innerHTML = D.top("Stats") +
      (players.length < 2 ? "" : '<div class="chips pg-sw" role="tablist">' + players.map((n, j) => '<button data-i="' + j + '" role="tab" aria-selected="' + (j === i) + '"' + (j === i ? ' class="on"' : "") + ">" + D.av(j) + "<span>" + esc(n) + "</span></button>").join("") + "</div>") +
      /* in BALL (v2) player 0's level is BALL's, DART's level name a title under it */
      (BL ? '<section class="pg-me d-balllv">' + lvBadge(BL.n) + '<div class="pg-who"><b>' + esc(players[i]) + '</b><small>' + esc(inf.title) + " · " + T("darts", "darts") + '</small><div class="pg-bar"><i style="width:' + pct1(BL.pct) + '"></i></div>' +
        '<div class="pg-barl">' + ballBarl(BL) + "</div></div></section>" :
      '<section class="pg-me">' + lvBadge(inf.lv) + '<div class="pg-who"><b>' + esc(players[i]) + '</b><small>' + esc(inf.title) + '</small><div class="pg-bar"><i style="width:' + (inf.frac * 100).toFixed(1) + '%"></i></div>' +
        '<div class="pg-barl"><span>' + inf.xp + " XP</span><span>" + (inf.next ? T("Level ", "Level ") + (inf.lv + 1) + T(" at ", " bij ") + inf.next : T("Top level", "Hoogste level")) + "</span></div></div></section>") +
      (!D.SNOOKER ? "" : '<div class="chips seg pg-sport' + (sport === "snooker" ? " r" : "") + '" id="pgsp"><button data-v="darts"' + (sport === "darts" ? ' class="on"' : "") + ">Darts</button><button data-v=\"snooker\"" + (sport === "snooker" ? ' class="on"' : "") + ">Snooker</button></div>") +
      body + trophies;
    const F = fx();
    if(F){ F.stagger(el, ".pg-me, .pg-tiles > div, .pg-box, .pg-h2h, .pg-cpus, .pg-grid", 1); }
    el.querySelectorAll(".pg-sw button").forEach(b => b.onclick = () => {
      const j = +b.dataset.i; if(j === i) return;
      if(D.sfx && D.sfx.tick) D.sfx.tick();
      history.replaceState(null, "", "#stats-" + j + "-" + sport);
      page(el, j, sport);
    });
    el.querySelectorAll("#pgsp button").forEach(b => b.onclick = () => {
      if(b.dataset.v === sport) return;
      if(D.sfx && D.sfx.tick) D.sfx.tick();
      history.replaceState(null, "", "#stats-" + i + "-" + b.dataset.v);
      page(el, i, b.dataset.v);
    });
  }

  D.progress = {
    record, recordFrame, render, page, info, h2h, vsCpu, badge, ACH, TITLES, need, lvOf, title, ago, award, byGame, GAMES, records, GREC,
    data: i => peek(i), snooker: i => snPeek(i), form,
    /* tests and a fresh start */
    _reset(){ S = { v: 1, p: {} }; save(); },
    _reload: load
  };
})(window.DART);
