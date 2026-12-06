/* The Draw's field: twenty more fictional players, on top of Match point's ten (app/rally.js, app/names.js). All made
   up: no real player's name, nickname or likeness, no tour or event. Four a level, from the qualifiers to the champions,
   half men and half women, each with a nation, a nickname, one line, and the numbers app/rally.js (the flat court) and
   app/3d/hang.js (3D) read. Their look in 3D is face: [skin, hair colour, hair style, beard] (app/3d/match3d.js's
   arrays); w: a woman. Match point's picker keeps its own ten (R.rally.OPP); R.rally.opp(id) finds anyone in either,
   so the match screens, the 3D court and the share cards take a field player as they take the ten.
   The weakest come first: a level's first two are softer than Match point's two of that level (the Draw's early
   rounds), its last two harder (its seeds). */
(function(R){
  const RA = R.rally;
  const FIELD = [
    /* level 0: the qualifiers and the club */
    { id: "rookie", lvl: 0, name: "Cillian Brennock", flag: "IRL", hand: "R", col: "#2f9e5a", face: [0, 7, 1, 0],
      nick: ["The Rookie", "Het Groentje"], style: ["First time in a main draw. Plays every point like his last.", "Voor het eerst in het hoofdschema. Speelt elk punt alsof het zijn laatste is."],
      srv: 0.22, first: 0.64, ace: 0.01, df: 0.08, ret: 0.08, rally: -0.4, clutch: -0.05, surf: { grass: 0.05 }, retW: 0.01 },
    { id: "metronome", lvl: 0, name: "Ola Brzezińska", flag: "POL", hand: "R", col: "#c9405a", face: [0, 6, 4, 0], w: 1,
      nick: ["The Metronome", "De Metronoom"], style: ["The same height, the same pace, every ball. Waits for you to miss.", "Dezelfde hoogte, hetzelfde tempo, elke bal. Wacht tot jij mist."],
      srv: 0.24, first: 0.72, ace: 0.01, df: 0.03, ret: 0.12, rally: -0.36, clutch: 0, surf: { clay: 0.08 }, retW: 0.01 },
    { id: "showman", lvl: 0, name: "Bruno Echeverry", flag: "ARG", hand: "R", col: "#5aa0d8", face: [2, 1, 2, 1],
      nick: ["The Showman", "De Showman"], style: ["Tweeners, the crowd, the applause. The points, less so.", "Tweeners, het publiek, het applaus. De punten wat minder."],
      srv: 0.34, first: 0.6, ace: 0.03, df: 0.07, ret: 0.14, rally: -0.24, clutch: -0.08, surf: { clay: 0.1 }, retW: 0.03 },
    { id: "junior", lvl: 0, name: "Aino Lehtovaara", flag: "FIN", hand: "L", col: "#3d6fd1", face: [0, 7, 4, 0], w: 1,
      nick: ["The Prodigy", "Het Wonderkind"], style: ["Sixteen and fearless. Hits everything flat and hard.", "Zestien en onbevreesd. Slaat alles vlak en hard."],
      srv: 0.36, first: 0.62, ace: 0.03, df: 0.06, ret: 0.18, rally: -0.16, clutch: 0, surf: { hard: 0.08 }, retW: 0.03 },
    /* level 1: county */
    { id: "slicer", lvl: 1, name: "Oksana Danylenko", flag: "UKR", hand: "R", col: "#e2b52b", face: [0, 5, 4, 0], w: 1,
      nick: ["The Slicer", "De Snijder"], style: ["A backhand slice that stays low and stings. Hates a high ball.", "Een backhandslice die laag blijft en pijn doet. Haat een hoge bal."],
      srv: 0.3, first: 0.68, ace: 0.02, df: 0.05, ret: 0.2, rally: -0.12, clutch: 0, surf: { grass: 0.1, clay: -0.05 }, retW: 0.02 },
    { id: "mountain", lvl: 1, name: "Lars Fjellheim", flag: "NOR", hand: "R", col: "#7b8fa6", face: [0, 6, 0, 2],
      nick: ["The Mountain", "De Berg"], style: ["Tall, patient and hard to pass. Likes it cold and slow.", "Lang, geduldig en moeilijk te passeren. Houdt van koud en traag."],
      srv: 0.4, first: 0.66, ace: 0.04, df: 0.05, ret: 0.18, rally: -0.1, clutch: 0.03, surf: { clay: 0.06 }, retW: 0.02 },
    { id: "feather", lvl: 1, name: "Ileana Vrânceanu", flag: "ROU", hand: "R", col: "#d06aa8", face: [1, 2, 4, 0], w: 1,
      nick: ["The Feather", "De Veer"], style: ["Drop shots from anywhere. Makes you run, then lobs you.", "Dropshots van overal. Laat je rennen en lobt je dan."],
      srv: 0.34, first: 0.67, ace: 0.02, df: 0.04, ret: 0.3, rally: 0.02, clutch: 0.06, surf: { clay: 0.12, grass: -0.1 }, retW: 0.04 },
    { id: "sprinter", lvl: 1, name: "Emeka Onwuasor", flag: "NGR", hand: "R", col: "#1f9a6b", face: [7, 0, 0, 1],
      nick: ["The Sprinter", "De Sprinter"], style: ["The fastest feet in the draw. Still learning the rest.", "De snelste benen van het schema. De rest leert hij nog."],
      srv: 0.48, first: 0.6, ace: 0.05, df: 0.07, ret: 0.26, rally: 0.0, clutch: -0.04, surf: { hard: 0.1 }, retW: 0.04 },
    /* level 2: tour pros */
    { id: "architect", lvl: 2, name: "Tobias Reinholt", flag: "GER", hand: "R", col: "#6c7480", face: [1, 4, 3, 1],
      nick: ["The Architect", "De Architect"], style: ["Builds every point brick by brick. At home on clay.", "Bouwt elk punt steen voor steen op. Thuis op gravel."],
      srv: 0.4, first: 0.7, ace: 0.03, df: 0.04, ret: 0.24, rally: 0.06, clutch: 0.04, surf: { clay: 0.14, grass: -0.1 }, retW: 0.04 },
    { id: "sunshine", lvl: 2, name: "Valeria Quintero", flag: "COL", hand: "R", col: "#f0a020", face: [3, 0, 4, 0], w: 1,
      nick: ["Sunshine", "Zonnetje"], style: ["Always smiling, always attacking. Best on a hard court.", "Altijd lachen, altijd aanvallen. Op haar best op hardcourt."],
      srv: 0.52, first: 0.63, ace: 0.06, df: 0.06, ret: 0.24, rally: 0.08, clutch: 0, surf: { hard: 0.12 }, retW: 0.05 },
    { id: "volleyer", lvl: 2, name: "Wout Vervaecke", flag: "BEL", hand: "R", col: "#d9a514", face: [0, 4, 2, 1],
      nick: ["The Volleyer", "De Volleyeur"], style: ["Serve, rush the net, finish. Grass is home.", "Opslaan, naar het net, afmaken. Gras is thuis."],
      srv: 0.62, first: 0.62, ace: 0.08, df: 0.06, ret: 0.2, rally: 0.1, clutch: 0.04, surf: { grass: 0.18, clay: -0.15 }, retW: 0.04 },
    { id: "chess", lvl: 2, name: "Réka Szentmiklósi", flag: "HUN", hand: "L", col: "#3f8f5a", face: [0, 3, 4, 0], w: 1,
      nick: ["The Chess Player", "De Schaker"], style: ["Thinks three shots ahead. Rarely the same pattern twice.", "Denkt drie slagen vooruit. Zelden twee keer hetzelfde patroon."],
      srv: 0.46, first: 0.68, ace: 0.04, df: 0.03, ret: 0.3, rally: 0.16, clutch: 0.12, surf: {}, retW: 0.05 },
    /* level 3: the top 20 */
    { id: "condor", lvl: 3, name: "Sebastián Larraín", flag: "CHI", hand: "R", col: "#b8433a", face: [2, 0, 1, 2],
      nick: ["The Condor", "De Condor"], style: ["Long arms, longer reach. Covers the whole baseline.", "Lange armen, nog langer bereik. Dekt de hele baseline af."],
      srv: 0.52, first: 0.68, ace: 0.05, df: 0.04, ret: 0.4, rally: 0.3, clutch: 0.04, surf: { clay: 0.12 }, retW: 0.05 },
    { id: "laser", lvl: 3, name: "Priya Venkatesan", flag: "IND", hand: "R", col: "#e46b2e", face: [4, 0, 4, 0], w: 1,
      nick: ["The Laser", "De Laser"], style: ["Flat, early, on the line. Blink and it’s gone.", "Vlak, vroeg, op de lijn. Knipper en hij is weg."],
      srv: 0.6, first: 0.64, ace: 0.06, df: 0.05, ret: 0.4, rally: 0.32, clutch: 0, surf: { hard: 0.1, clay: -0.05 }, retW: 0.08 },
    { id: "tank", lvl: 3, name: "Rasmus Kaljurand", flag: "EST", hand: "R", col: "#2b6cb0", face: [0, 5, 0, 1],
      nick: ["The Tank", "De Tank"], style: ["A huge serve, a huge forehand, little patience.", "Een enorme opslag, een enorme forehand, weinig geduld."],
      srv: 0.78, first: 0.6, ace: 0.12, df: 0.07, ret: 0.34, rally: 0.32, clutch: -0.04, surf: { grass: 0.14, clay: -0.12 }, retW: 0.06 },
    { id: "silk", lvl: 3, name: "Akosua Ampofo", flag: "GHA", hand: "R", col: "#a0522d", face: [6, 0, 4, 0], w: 1,
      nick: ["Silk", "Zijde"], style: ["Everything looks easy. It isn’t.", "Alles ziet er makkelijk uit. Dat is het niet."],
      srv: 0.62, first: 0.66, ace: 0.07, df: 0.04, ret: 0.44, rally: 0.4, clutch: 0.1, surf: {}, retW: 0.07 },
    /* level 4: the champions */
    { id: "monsoon", lvl: 4, name: "Kanya Srisuk", flag: "THA", hand: "R", col: "#5b4bc4", face: [3, 0, 4, 0], w: 1,
      nick: ["The Monsoon", "De Moesson"], style: ["Relentless. Wave after wave from the baseline.", "Onvermoeibaar. Golf na golf vanaf de baseline."],
      srv: 0.6, first: 0.68, ace: 0.05, df: 0.03, ret: 0.5, rally: 0.48, clutch: 0.1, surf: { clay: 0.06 }, retW: 0.07 },
    { id: "general", lvl: 4, name: "Joaquín Velarde", flag: "PER", hand: "R", col: "#c0392b", face: [3, 0, 3, 2],
      nick: ["The General", "De Generaal"], style: ["Runs the court like a battle plan. Never loses his head.", "Leidt de baan als een veldslag. Verliest nooit het hoofd."],
      srv: 0.72, first: 0.66, ace: 0.08, df: 0.03, ret: 0.5, rally: 0.5, clutch: 0.16, surf: {}, retW: 0.07 },
    { id: "phoenix", lvl: 4, name: "Rūta Šimkutė", flag: "LTU", hand: "L", col: "#d4572a", face: [0, 8, 4, 0], w: 1,
      nick: ["The Phoenix", "De Feniks"], style: ["A set and a break down, and still she wins.", "Een set en een break achter, en toch wint ze."],
      srv: 0.66, first: 0.66, ace: 0.07, df: 0.04, ret: 0.54, rally: 0.52, clutch: 0.22, surf: { hard: 0.05 }, retW: 0.08 },
    { id: "professor", lvl: 4, name: "Ivo Hristakiev", flag: "BUL", hand: "R", col: "#2e7d5b", face: [1, 1, 3, 1],
      nick: ["The Professor", "De Professor"], style: ["Ten years at the top. Knows the answer before you do.", "Tien jaar aan de top. Weet het antwoord eerder dan jij."],
      srv: 0.8, first: 0.67, ace: 0.1, df: 0.03, ret: 0.52, rally: 0.56, clutch: 0.14, surf: { grass: 0.06 }, retW: 0.08 }
  ];
  const old = RA.opp;
  RA.FIELD = FIELD;
  /* Match point's ten first (their ids stay theirs), then the field; an unknown id is the Club player, as before */
  RA.opp = id => RA.OPP.find(o => o.id === id) || FIELD.find(o => o.id === id) || old(id);
  /* everyone, weakest level first */
  RA.all = () => RA.OPP.concat(FIELD).slice().sort((a, b) => a.lvl - b.lvl);
})(window.RACKET);
