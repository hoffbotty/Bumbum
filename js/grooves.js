'use strict';
/* BUMBUM – Groove-Datenbank: House, Tech House, Techno, Electro
   Jeder Groove belegt die 8 Spuren: 1 Kick · 2 Clap/Snare · 3 Closed Hat · 4 Open Hat · 5 Bass · 6 Perc · 7 Chord/Stab · 8 Lead/Pad/FX */
(function (BB) {
  const G = BB.Grooves = {};
  G.ROLES = ['KICK', 'CLAP', 'HAT', 'OPEN HAT', 'BASS', 'PERC', 'CHORD', 'LEAD'];

  /* ---------- Rhythmus-Bausteine (16 Steps; x = Akzent, o = mittel, g = leise) ---------- */
  const R = {
    kick: {
      four: 'x...x...x...x...', fourPush: 'x...x...x...x..o', fourSkip: 'x...x...x...x.x.', fourDbl: 'x...x...x..xx...',
      broken: 'x.....x...x.....', electro1: 'x..x..x...x.....', electro2: 'x.....x.x.......', electro3: 'x..x......x..x..',
      breaks: 'x.........x..x..', halftime: 'x.......x.o.....',
    },
    clap: {
      backbeat: '....x.......x...', backPush: '....x.......x..o', backGhost: '....x..g....x...', backDbl: '....x.......x.x.',
      sparse: '............x...', late: '.....x.......x..', none: '................', roll: '....x.......xoxx',
    },
    hat: {
      off: '..x...x...x...x.', offGhost: 'g.x.g.x.g.x.g.x.', eighths: 'x.x.x.x.x.x.x.x.', sixteen: 'xgogxgogxgogxgog',
      sixteenFlat: 'oooooooooooooooo', shuffle: 'x.ogx.ogx.ogx.og', electro: 'x.xxx.xxx.xxx.xx', tick: 'x.x.x.xxx.x.x.xo',
      gallop: 'x.ox.ox.x.ox.ox.', sparse: '..x.......x.....',
    },
    ohat: {
      off: '..x...x...x...x.', offSparse: '......x.......x.', last: '..............x.', none: '................', push: '..x...x...x...xo',
    },
    perc: {
      shaker: 'oxoxoxoxoxoxoxox', rim: '...x..x....x..x.', conga: 'x..x..x...x.x...', ride: '..x...x...x...x.',
      cow: '..x.....x.x.....', rimTech: 'x..x..x..x..x.x.', latin: 'x..xo.x.o.x.xo..', clave: 'x..x..x...x.x...',
      tom: '......x.......x.', bongo: '.x.x..x..x.x..x.', none: '................',
    },
  };

  /* Basslinien: [Step, Halbton zum Grundton, Länge] */
  const BASS = {
    houseOff: [[2, 0, 2], [6, 0, 2], [10, 0, 2], [14, 0, 2]],
    houseWalk: [[2, 0, 1], [6, 0, 1], [7, 12, 1], [10, 3, 1], [14, 5, 1]],
    houseFunk: [[0, 0, 2], [3, 0, 1], [6, 7, 1], [8, 0, 2], [11, 10, 1], [14, 7, 1]],
    houseDeep: [[0, 0, 3], [6, 0, 1], [7, 3, 2], [10, 0, 2], [14, -2, 2]],
    jack: [[0, 0, 1], [3, 0, 1], [4, 12, 1], [7, 0, 1], [10, 3, 1], [12, 0, 1], [14, 5, 2]],
    afro: [[0, 0, 2], [3, 7, 1], [6, 0, 2], [10, 5, 1], [11, 7, 1], [14, 0, 2]],
    rolling: [[1, 0, 1], [2, 0, 1], [3, 0, 1], [5, 0, 1], [6, 0, 1], [7, 0, 1], [9, 0, 1], [10, 0, 1], [11, 0, 1], [13, 3, 1], [14, 3, 1], [15, 5, 1]],
    techGroove: [[1, 0, 1], [3, 0, 1], [4, 12, 1], [6, 0, 1], [9, 0, 1], [11, 3, 1], [12, 0, 1], [14, 7, 1]],
    techMin: [[2, 0, 1], [3, 0, 1], [7, 0, 1], [10, 0, 1], [11, 0, 1], [15, 3, 1]],
    techLatin: [[0, 0, 1], [3, 0, 1], [6, 0, 1], [7, 7, 1], [10, 0, 1], [13, 5, 1], [14, 0, 1]],
    rumble: [[1, 0, 1], [2, 0, 1], [3, 0, 1], [5, 0, 1], [6, 0, 1], [7, 0, 1], [9, 0, 1], [10, 0, 1], [11, 0, 1], [13, 0, 1], [14, 0, 1], [15, 0, 1]],
    offTech: [[2, 0, 1], [6, 0, 1], [10, 0, 1], [14, 0, 1]],
    hypno: [[0, 0, 1], [2, 12, 1], [3, 0, 1], [6, 0, 1], [8, 0, 1], [10, 12, 1], [11, 0, 1], [14, 3, 1]],
    acid: [[0, 0, 1], [1, 12, 1], [3, 0, 1], [4, 3, 1], [6, 0, 1], [7, 15, 1], [9, 0, 1], [10, 12, 1], [12, 7, 1], [14, 0, 1], [15, 10, 1]],
    electroA: [[0, 0, 1], [3, 0, 1], [6, 12, 1], [8, 0, 1], [11, 3, 1], [14, 7, 1]],
    electroB: [[0, 0, 2], [6, 0, 1], [8, 0, 1], [10, 5, 1], [12, 7, 2]],
    electroHouse: [[2, 0, 1], [3, 0, 1], [6, 0, 1], [7, 0, 1], [10, 0, 1], [11, 0, 1], [14, 3, 1], [15, 5, 1]],
    clash: [[0, 0, 1], [2, 0, 1], [4, 0, 1], [6, 0, 1], [8, 3, 1], [10, 3, 1], [12, 5, 1], [14, 7, 1]],
  };

  /* Akkord-Rhythmen: [Step, Länge] und Akkordfolge (Halbtöne zum Grundton) */
  const CHORD = {
    stab: [[3, 1], [11, 1]], stabOff: [[2, 1], [6, 1], [10, 1], [14, 1]], house: [[3, 2], [7, 2], [11, 1], [14, 2]],
    pad: [[0, 16]], dub: [[2, 1], [7, 1], [10, 1], [15, 1]], push: [[0, 2], [6, 2], [12, 2]], sparse: [[6, 1]],
    none: [],
  };
  /* Leads: [Step, Halbton (über Grundton+24), Länge] */
  const LEAD = {
    none: [], riff: [[0, 12, 1], [3, 15, 1], [6, 19, 1], [10, 17, 1], [12, 15, 2]], arp: [[0, 12, 1], [2, 15, 1], [4, 19, 1], [6, 22, 1], [8, 24, 1], [10, 22, 1], [12, 19, 1], [14, 15, 1]],
    stabLead: [[0, 12, 2], [6, 12, 1], [8, 15, 2], [14, 10, 1]], pad: [[0, 0, 16]], blip: [[7, 24, 1], [15, 19, 1]], rise: [[12, 0, 4]],
  };

  /* ---------- Genres & Unterstile ---------- */
  const GENRES = {
    HOUSE: {
      label: 'House',
      subs: {
        'Deep House': { bpm: [118, 123], swing: [0.12, 0.25], kick: ['four'], clap: ['backbeat', 'backGhost', 'late'], hat: ['offGhost', 'off', 'shuffle'], ohat: ['offSparse', 'off'], perc: ['shaker', 'rim', 'conga'], bass: ['houseDeep', 'houseOff', 'houseWalk'], chord: ['house', 'pad', 'push'], lead: ['none', 'pad'],
          snd: { kick: ['Deep Kick', '909 Punch'], clap: ['Classic Clap', 'Low Clap', 'Rimshot'], hat: ['Closed Hat', 'Shaker'], ohat: ['Open Hat'], perc: ['Shaker', 'Conga', 'Rimshot'], bass: ['Sub 808', 'Pluck Bass', 'Moog Fat'], chord: ['Lofi Keys', 'Minor Stab', 'Chord Pad'], lead: ['Glass Pad', 'Warm Pad'] } },
        'Classic House': { bpm: [122, 126], swing: [0.08, 0.18], kick: ['four', 'fourPush'], clap: ['backbeat', 'backPush'], hat: ['off', 'eighths'], ohat: ['off'], perc: ['shaker', 'cow', 'ride'], bass: ['houseOff', 'houseFunk', 'houseWalk'], chord: ['house', 'stabOff', 'push'], lead: ['none', 'stabLead'],
          snd: { kick: ['909 Punch'], clap: ['Classic Clap', 'Big Clap'], hat: ['Closed Hat'], ohat: ['Open Hat'], perc: ['Shaker', 'Cowbell', 'Ride'], bass: ['Funky Pulse', 'Moog Fat', 'Pluck Bass'], chord: ['House Organ', 'Bright Stab'], lead: ['Square Lead', 'Sine Lead'] } },
        'Jackin House': { bpm: [124, 127], swing: [0.18, 0.3], kick: ['four', 'fourDbl'], clap: ['backbeat', 'backDbl', 'backPush'], hat: ['shuffle', 'offGhost', 'gallop'], ohat: ['off', 'push'], perc: ['conga', 'rim', 'bongo'], bass: ['jack', 'houseFunk'], chord: ['stab', 'dub', 'stabOff'], lead: ['none', 'blip'],
          snd: { kick: ['909 Punch', 'Tekk Kick'], clap: ['Big Clap', 'Tight Clap'], hat: ['Closed Hat', 'Tick Hat'], ohat: ['Open Hat'], perc: ['Conga', 'Rimshot', 'Tom High'], bass: ['Funky Pulse', 'Acid Squelch'], chord: ['Bright Stab', 'House Organ'], lead: ['Blip', 'FM Bell'] } },
        'Afro House': { bpm: [118, 122], swing: [0.1, 0.2], kick: ['four'], clap: ['backGhost', 'late', 'sparse'], hat: ['shuffle', 'offGhost'], ohat: ['offSparse'], perc: ['latin', 'conga', 'bongo', 'clave'], bass: ['afro', 'houseDeep'], chord: ['pad', 'sparse', 'push'], lead: ['pad', 'none'],
          snd: { kick: ['Deep Kick'], clap: ['Rimshot', 'Classic Clap'], hat: ['Shaker', 'Closed Hat'], ohat: ['Open Hat'], perc: ['Conga', 'Tom High', 'Wood Block'], bass: ['Sub 808', 'Pluck Bass'], chord: ['Chord Pad', 'Lofi Keys'], lead: ['Warm Pad', 'Glass Pad'] } },
      },
    },
    TECHHOUSE: {
      label: 'Tech House',
      subs: {
        'Groovy Tech House': { bpm: [124, 127], swing: [0.06, 0.16], kick: ['four', 'fourPush'], clap: ['backbeat', 'backGhost'], hat: ['sixteen', 'shuffle'], ohat: ['off'], perc: ['rimTech', 'conga', 'shaker'], bass: ['techGroove', 'rolling'], chord: ['none', 'sparse', 'dub'], lead: ['none', 'blip'],
          snd: { kick: ['909 Punch', 'Tekk Kick'], clap: ['Tight Clap', 'Classic Clap'], hat: ['Closed Hat', 'Tick Hat'], ohat: ['Open Hat'], perc: ['Rimshot', 'Conga', 'Shaker'], bass: ['Tekk Rolling', 'Square Sub', 'Funky Pulse'], chord: ['Dub Chord', 'Minor Stab'], lead: ['Blip', 'FM Bell'] } },
        'Minimal Tech': { bpm: [124, 128], swing: [0.04, 0.12], kick: ['four'], clap: ['sparse', 'backbeat', 'late'], hat: ['tick', 'offGhost', 'sixteenFlat'], ohat: ['offSparse', 'last'], perc: ['rimTech', 'clave', 'tom'], bass: ['techMin', 'offTech'], chord: ['none', 'sparse'], lead: ['none', 'blip'],
          snd: { kick: ['Short Click', 'Deep Kick'], clap: ['Rimshot', 'Tight Clap'], hat: ['Tick Hat', 'Closed Hat'], ohat: ['Open Hat'], perc: ['Wood Block', 'Rimshot', 'Blip'], bass: ['Square Sub', 'Electro Zap'], chord: ['Dub Chord'], lead: ['Blip'] } },
        'Peak-Time Tech House': { bpm: [126, 129], swing: [0, 0.08], kick: ['four', 'fourSkip'], clap: ['backbeat', 'backDbl', 'roll'], hat: ['sixteen', 'eighths'], ohat: ['off', 'push'], perc: ['ride', 'rimTech', 'shaker'], bass: ['rolling', 'techGroove'], chord: ['stab', 'none'], lead: ['none', 'rise', 'stabLead'],
          snd: { kick: ['Tekk Kick', 'Rumble Kick'], clap: ['Big Clap', 'Clap Delay'], hat: ['Closed Hat'], ohat: ['Open Hat', 'Long Open'], perc: ['Ride', 'Rimshot'], bass: ['Tekk Rolling', 'Moog Fat', 'Gabber Bass'], chord: ['Rave Stab', 'Bright Stab'], lead: ['Riser Noise', 'Rave Stab'] } },
        'Latin Tech House': { bpm: [124, 126], swing: [0.1, 0.2], kick: ['four'], clap: ['backGhost', 'backbeat'], hat: ['shuffle', 'offGhost'], ohat: ['off'], perc: ['latin', 'bongo', 'conga', 'cow'], bass: ['techLatin', 'techGroove'], chord: ['sparse', 'stab', 'none'], lead: ['none', 'blip'],
          snd: { kick: ['909 Punch'], clap: ['Classic Clap', 'Rimshot'], hat: ['Shaker', 'Closed Hat'], ohat: ['Open Hat'], perc: ['Conga', 'Cowbell', 'Tom High'], bass: ['Funky Pulse', 'Tekk Rolling'], chord: ['Minor Stab', 'Dub Chord'], lead: ['FM Bell', 'Blip'] } },
      },
    },
    TECHNO: {
      label: 'Techno',
      subs: {
        'Peak-Time Techno': { bpm: [130, 136], swing: [0, 0.04], kick: ['four', 'fourSkip'], clap: ['backbeat', 'none', 'sparse'], hat: ['sixteen', 'sixteenFlat', 'eighths'], ohat: ['off'], perc: ['ride', 'rimTech'], bass: ['rumble', 'offTech'], chord: ['stab', 'none'], lead: ['none', 'rise'],
          snd: { kick: ['Rumble Kick', 'Tekk Kick'], clap: ['Clap Delay', 'Big Clap'], hat: ['Closed Hat'], ohat: ['Open Hat', 'Long Open'], perc: ['Ride', 'Rimshot'], bass: ['Reese Wide', 'Dark Drone', 'Moog Fat'], chord: ['Rave Stab', 'Dub Chord'], lead: ['Riser Noise', 'Noise Wash'] } },
        'Hypnotic Techno': { bpm: [128, 132], swing: [0, 0.06], kick: ['four'], clap: ['none', 'sparse', 'late'], hat: ['offGhost', 'sixteenFlat', 'tick'], ohat: ['off', 'offSparse'], perc: ['rimTech', 'tom', 'clave'], bass: ['hypno', 'offTech'], chord: ['dub', 'pad', 'none'], lead: ['blip', 'pad', 'none'],
          snd: { kick: ['Deep Kick', 'Rumble Kick'], clap: ['Rimshot', 'Clap Delay'], hat: ['Tick Hat', 'Closed Hat'], ohat: ['Open Hat'], perc: ['Rimshot', 'Tom Low', 'Wood Block'], bass: ['Dark Drone', 'Square Sub'], chord: ['Dub Chord', 'Chord Pad'], lead: ['FM Bell', 'Noise Wash'] } },
        'Dub Techno': { bpm: [120, 126], swing: [0.04, 0.1], kick: ['four'], clap: ['sparse', 'backbeat'], hat: ['off', 'offGhost'], ohat: ['offSparse'], perc: ['shaker', 'rim'], bass: ['houseDeep', 'offTech'], chord: ['dub', 'stabOff'], lead: ['pad', 'none'],
          snd: { kick: ['Deep Kick'], clap: ['Reverb Snare', 'Rimshot'], hat: ['Closed Hat', 'Shaker'], ohat: ['Open Hat'], perc: ['Shaker', 'Rimshot'], bass: ['Sub 808', 'Dark Drone'], chord: ['Dub Chord'], lead: ['Noise Wash', 'Warm Pad'] } },
        'Acid Techno': { bpm: [132, 140], swing: [0, 0.05], kick: ['four', 'fourSkip'], clap: ['backbeat', 'none'], hat: ['sixteen', 'off'], ohat: ['off'], perc: ['rimTech', 'cow'], bass: ['acid'], chord: ['none', 'stab'], lead: ['none', 'blip'],
          snd: { kick: ['Tekk Kick', 'Hardcore Kick'], clap: ['Tight Clap', 'Crushed Snare'], hat: ['Closed Hat', 'Tick Hat'], ohat: ['Open Hat'], perc: ['Rimshot', 'Cowbell'], bass: ['Acid Squelch'], chord: ['Rave Stab'], lead: ['Laser', 'Blip'] } },
        'Industrial Techno': { bpm: [134, 142], swing: [0, 0.02], kick: ['four', 'fourDbl', 'fourSkip'], clap: ['backbeat', 'roll'], hat: ['sixteenFlat', 'gallop'], ohat: ['off', 'push'], perc: ['rimTech', 'tom'], bass: ['rumble', 'offTech'], chord: ['none', 'stab'], lead: ['none', 'rise'],
          snd: { kick: ['Hardcore Kick', 'Lo-Fi Kick'], clap: ['Crushed Snare', 'Fat Snare'], hat: ['Tick Hat', 'Closed Hat'], ohat: ['Long Open', 'Crash'], perc: ['Tom Low', 'Noise Hit'], bass: ['Gabber Bass', 'Reese Wide'], chord: ['Rave Stab'], lead: ['Crush Noise', 'Riser Noise'] } },
      },
    },
    ELECTRO: {
      label: 'Electro',
      subs: {
        'Classic Electro': { bpm: [120, 128], swing: [0, 0.08], kick: ['electro1', 'electro2', 'electro3'], clap: ['backbeat'], hat: ['electro', 'sixteen'], ohat: ['last', 'none'], perc: ['cow', 'clave', 'tom'], bass: ['electroA', 'electroB'], chord: ['none', 'sparse'], lead: ['riff', 'arp'],
          snd: { kick: ['808 Boom', 'Short Click'], clap: ['Fat Snare', 'Tight Snare'], hat: ['Closed Hat', 'Tick Hat'], ohat: ['Open Hat'], perc: ['Cowbell', 'Wood Block', 'Tom High'], bass: ['Electro Zap', 'Square Sub', 'Funky Pulse'], chord: ['Bright Stab'], lead: ['Chip Lead', 'Square Lead'] } },
        'Electro Breaks': { bpm: [126, 134], swing: [0.04, 0.12], kick: ['breaks', 'broken', 'electro3'], clap: ['backbeat', 'backGhost'], hat: ['eighths', 'tick'], ohat: ['offSparse', 'last'], perc: ['tom', 'rim'], bass: ['electroB', 'electroA'], chord: ['stab', 'none'], lead: ['riff', 'blip'],
          snd: { kick: ['Lo-Fi Kick', '808 Boom'], clap: ['Break Snare', 'Fat Snare'], hat: ['Closed Hat'], ohat: ['Open Hat'], perc: ['Tom Low', 'Rimshot'], bass: ['Moog Fat', 'Electro Zap'], chord: ['Bright Stab', 'Rave Stab'], lead: ['Acid Lead', 'Square Lead'] } },
        'Electro House': { bpm: [126, 130], swing: [0, 0.04], kick: ['four', 'fourSkip'], clap: ['backbeat', 'roll'], hat: ['off', 'sixteen'], ohat: ['off'], perc: ['ride', 'shaker'], bass: ['electroHouse', 'offTech'], chord: ['push', 'stabOff'], lead: ['stabLead', 'riff'],
          snd: { kick: ['Tekk Kick', '909 Punch'], clap: ['Big Clap', 'Tight Clap'], hat: ['Closed Hat'], ohat: ['Open Hat'], perc: ['Ride', 'Shaker'], bass: ['Gabber Bass', 'Wobble 1/8', 'Hoover'], chord: ['Rave Stab', 'Bright Stab'], lead: ['Supersaw Lead', 'Rave Stab'] } },
        'Electroclash': { bpm: [124, 130], swing: [0, 0.06], kick: ['four', 'electro1'], clap: ['backbeat'], hat: ['eighths', 'electro'], ohat: ['off', 'none'], perc: ['cow', 'clave'], bass: ['clash', 'electroA'], chord: ['none', 'stab'], lead: ['arp', 'riff'],
          snd: { kick: ['Lo-Fi Kick', 'Short Click'], clap: ['Crushed Snare', 'Tight Snare'], hat: ['Tick Hat'], ohat: ['Open Hat'], perc: ['Cowbell', 'Wood Block'], bass: ['Square Sub', 'Funky Pulse'], chord: ['Bright Stab'], lead: ['Chip Lead', 'Acid Lead'] } },
      },
    },
  };
  G.GENRES = GENRES;

  const KEYS = [['Am', 33], ['Fm', 29], ['Gm', 31], ['Dm', 26], ['Cm', 24], ['Em', 28], ['Bbm', 34], ['F#m', 30]];
  const WORDS = {
    HOUSE: [['Sunset', 'Velvet', 'Midnight', 'Warm', 'Soulful', 'Golden', 'Basement', 'Garden', 'Sunday', 'Analog', 'Disco', 'Lazy'], ['Jack', 'Glow', 'Shuffle', 'Swing', 'Groove', 'Motion', 'Bounce', 'Drift', 'Pulse', 'Feeling', 'Organ', 'Step']],
    TECHHOUSE: [['Rolling', 'Dirty', 'Late', 'Funky', 'Tight', 'Club', 'After', 'Tool', 'Stripped', 'Bumpy', 'Rubber', 'Low'], ['Roller', 'Shuffle', 'Bounce', 'Groove', 'Tool', 'Hours', 'Swing', 'Session', 'Shaker', 'Weapon', 'Ride', 'Slide']],
    TECHNO: [['Warehouse', 'Concrete', 'Hypnotic', 'Dark', 'Steel', 'Deep', 'Raw', 'Tunnel', 'Static', 'Acid', 'Night', 'Machine'], ['Pulse', 'Drive', 'Loop', 'Ritual', 'System', 'Signal', 'Engine', 'Motion', 'Grid', 'Rumble', 'Voltage', 'Circuit']],
    ELECTRO: [['Robot', 'Neon', 'Chrome', 'Laser', 'Electric', 'Planet', 'Digital', 'Retro', 'Cyber', 'Funk', 'Vector', 'Pixel'], ['Funk', 'Breaker', 'Lock', 'Bounce', 'Rocker', 'Jam', 'Glide', 'Zap', 'Pop', 'Strut', 'Wave', 'Machine']],
  };

  /* Deterministischer Zufall (gleiche Datenbank bei jedem Start) */
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  function stepsToNotes(str, pitch, velMap) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if (c === 'x' || c === 'o' || c === 'g') out.push({ s: i, p: pitch, v: velMap ? velMap[c] : (c === 'x' ? 1 : c === 'o' ? 0.65 : 0.38), l: 1 });
    }
    return out;
  }
  const shift = (notes, by) => notes.map((n) => Object.assign({}, n, { s: n.s + by }));

  /* Einen Groove bauen */
  function build(genreKey, subName, sub, r, idx) {
    const [keyName, root] = pick(r, KEYS);
    const bpm = Math.round(sub.bpm[0] + r() * (sub.bpm[1] - sub.bpm[0]));
    const swing = Math.round((sub.swing[0] + r() * (sub.swing[1] - sub.swing[0])) * 100) / 100;
    const len = r() < 0.4 ? 32 : 16;
    const ch = {
      kick: pick(r, sub.kick), clap: pick(r, sub.clap), hat: pick(r, sub.hat), ohat: pick(r, sub.ohat), perc: pick(r, sub.perc),
      bass: pick(r, sub.bass), chord: pick(r, sub.chord), lead: pick(r, sub.lead),
    };
    const snd = {}; Object.keys(sub.snd).forEach((k) => { snd[k] = pick(r, sub.snd[k]); });
    const tracks = [];
    const drum = (str) => { let n = stepsToNotes(str, 60); if (len === 32) n = n.concat(shift(n, 16)); return n; };
    // 1 Kick, 2 Clap, 3 Hat, 4 Open Hat, 6 Perc
    tracks[0] = drum(R.kick[ch.kick]);
    tracks[1] = drum(R.clap[ch.clap]);
    tracks[2] = drum(R.hat[ch.hat]);
    tracks[3] = drum(R.ohat[ch.ohat]);
    tracks[5] = drum(R.perc[ch.perc]);
    // Fill im 2. Takt
    if (len === 32 && r() < 0.7) {
      const fill = r() < 0.5 ? 'clap' : 'perc';
      const ti = fill === 'clap' ? 1 : 5;
      tracks[ti] = tracks[ti].filter((n) => n.s < 28).concat([28, 29, 30, 31].filter(() => r() < 0.8).map((s, k) => ({ s, p: 60, v: 0.45 + k * 0.18, l: 1 })));
    }
    // 5 Bass
    const bl = BASS[ch.bass];
    tracks[4] = bl.map(([s, st, l]) => ({ s, p: root + 12 + st, v: s % 4 === 2 ? 1 : 0.8, l }));
    if (len === 32) {
      const varUp = r() < 0.5 ? 0 : pick(r, [3, 5, -2]);
      tracks[4] = tracks[4].concat(bl.map(([s, st, l], k) => ({ s: s + 16, p: root + 12 + st + (k >= bl.length - 2 ? varUp : 0), v: s % 4 === 2 ? 1 : 0.8, l })));
    }
    // 7 Chord (Moll-Akkord über Grundton, 2. Takt evtl. Wechsel)
    const cr = CHORD[ch.chord];
    const chordRoot = root + 24;
    const prog = pick(r, [[0, 0], [0, -4], [0, 3], [0, 5], [0, -2]]);
    tracks[6] = [];
    cr.forEach(([s, l]) => tracks[6].push({ s, p: chordRoot + prog[0], v: 0.85, l: Math.min(l, 16 - s) }));
    if (len === 32) cr.forEach(([s, l]) => tracks[6].push({ s: s + 16, p: chordRoot + prog[1], v: 0.85, l: Math.min(l, 16 - s) }));
    // 8 Lead/Pad/FX
    const ld = LEAD[ch.lead];
    const leadIsPad = ch.lead === 'pad' || ch.lead === 'rise';
    const leadRoot = leadIsPad ? root + 24 : root + 36;
    tracks[7] = ld.map(([s, st, l]) => ({ s, p: leadRoot + st, v: 0.8, l }));
    if (len === 32) tracks[7] = tracks[7].concat(ld.map(([s, st, l]) => ({ s: s + 16, p: leadRoot + st + (ch.lead === 'riff' && s > 8 ? -2 : 0), v: 0.8, l })));
    if (ch.lead === 'rise' && len === 32) tracks[7] = [{ s: 24, p: root + 24, v: 0.8, l: 8 }];

    const [w1, w2] = WORDS[genreKey];
    const name = `${w1[(idx * 5 + Math.floor(r() * 12)) % w1.length]} ${w2[(idx * 7 + Math.floor(r() * 12)) % w2.length]}`;
    const sounds = [snd.kick, snd.clap, snd.hat, snd.ohat, snd.bass, snd.perc, snd.chord, ch.lead === 'none' ? null : snd.lead];
    const tags = [ch.kick.startsWith('four') ? '4/4' : 'broken', len === 32 ? '2 Takte' : '1 Takt', swing >= 0.12 ? 'swing' : 'straight', ch.bass];
    return { id: `${genreKey}-${idx}`, name, genre: genreKey, genreLabel: GENRES[genreKey].label, sub: subName, bpm, swing, key: keyName, root, length: len, sounds, tracks, tags, parts: ch };
  }

  /* Datenbank erzeugen: 8 Grooves pro Unterstil → 136 Grooves */
  let DB = null;
  G.all = function () {
    if (DB) return DB;
    DB = [];
    Object.entries(GENRES).forEach(([gk, g], gi) => {
      let idx = 0;
      Object.entries(g.subs).forEach(([sn, sub], si) => {
        const per = 8 + (si === 0 ? 2 : 0);
        for (let k = 0; k < per; k++) {
          const r = rng(1000 * (gi + 1) + 97 * si + 13 * k + 7);
          DB.push(build(gk, sn, sub, r, idx++));
        }
      });
    });
    // Namensdubletten auflösen
    const seen = {};
    DB.forEach((g) => { const k = g.name; seen[k] = (seen[k] || 0) + 1; if (seen[k] > 1) g.name += ' ' + ['II', 'III', 'IV', 'V'][seen[k] - 2]; });
    return DB;
  };

  /* Eigene Grooves */
  G.mine = function () { try { return JSON.parse(localStorage.getItem('bb-mygrooves') || '[]'); } catch (e) { return []; } };
  G.saveMine = function (name, genre) {
    const P = BB.project;
    const g = {
      id: 'MY-' + Date.now(), name: name || 'Mein Groove', genre: genre || P.genre || 'MINE', genreLabel: 'Meine', sub: P.sub || 'Eigener', bpm: P.bpm, swing: P.swing,
      key: P.key || '–', length: P.length, mine: true, project: JSON.parse(JSON.stringify(P)), tags: ['eigener'],
      tracks: P.parts.map((p) => p.notes.map((n) => Object.assign({}, n))),
    };
    const list = G.mine(); list.unshift(g);
    try { localStorage.setItem('bb-mygrooves', JSON.stringify(list.slice(0, 100))); } catch (e) { BB.UI.toast('Speicher voll'); }
    return g;
  };
  G.deleteMine = function (id) {
    const list = G.mine().filter((g) => g.id !== id);
    try { localStorage.setItem('bb-mygrooves', JSON.stringify(list)); } catch (e) { /* */ }
  };

  /* Sound (Name) auf eine Spur legen */
  G.applySound = function (i, ref) {
    if (!ref) return;
    if (BB.Synth.presetByName[ref]) BB.Synth.applyPreset(i, BB.Synth.presetByName[ref], ref);
    else if (BB.Library.presetByName[ref]) BB.Library.applyPreset(i, BB.Library.presetByName[ref]);
    BB.project.parts[i].soundName = ref;
  };

  /* Groove ins Projekt laden. withSounds=false → nur Noten/Tempo */
  G.load = function (g, withSounds) {
    if (g.mine && g.project && withSounds) {
      BB.loadProject(g.project);
      return;
    }
    const P = BB.project;
    P.bpm = g.bpm; P.swing = g.swing; P.length = g.length;
    P.genre = g.genre; P.sub = g.sub; P.key = g.key; P.name = g.name; P.grooveId = g.id;
    P.parts.forEach((part, i) => {
      part.notes = (g.tracks[i] || []).map((n) => Object.assign({}, n));
      part.mute = false; part.solo = false;
      if (withSounds && g.sounds && g.sounds[i]) G.applySound(i, g.sounds[i]);
    });
    BB.Audio.applyAll(); BB.Audio.syncTempo();
    BB.emit('bpm');
  };

  /* Zufällige neue Spur passend zum Genre (für RANDOM im GRID) */
  G.randomTrack = function (role, genre, len, root) {
    const gk = GENRES[genre] ? genre : pick(Math.random, Object.keys(GENRES));
    const sub = pick(Math.random, Object.values(GENRES[gk].subs));
    const r = Math.random;
    const L = len || 16, rootN = root != null ? root : 33;
    const rep = (n) => (L === 32 ? n.concat(shift(n, 16)) : n);
    switch (role) {
      case 0: return rep(stepsToNotes(R.kick[pick(r, sub.kick)], 60));
      case 1: return rep(stepsToNotes(R.clap[pick(r, sub.clap.filter((c) => c !== 'none'))], 60));
      case 2: return rep(stepsToNotes(R.hat[pick(r, sub.hat)], 60));
      case 3: return rep(stepsToNotes(R.ohat[pick(r, sub.ohat.filter((c) => c !== 'none'))] || R.ohat.off, 60));
      case 5: return rep(stepsToNotes(R.perc[pick(r, sub.perc.filter((c) => c !== 'none'))], 60));
      case 4: return rep(BASS[pick(r, sub.bass)].map(([s, st, l]) => ({ s, p: rootN + 12 + st, v: s % 4 === 2 ? 1 : 0.8, l })));
      case 6: { const cr = CHORD[pick(r, sub.chord.filter((c) => c !== 'none'))] || CHORD.stab; return rep(cr.map(([s, l]) => ({ s, p: rootN + 24, v: 0.85, l }))); }
      default: { const ld = LEAD[pick(r, ['riff', 'arp', 'stabLead', 'blip'])]; return rep(ld.map(([s, st, l]) => ({ s, p: rootN + 36 + st, v: 0.8, l }))); }
    }
  };
})(window.BB);
