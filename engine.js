/* Pack It — puzzle engine: item catalogue, generator, exact-cover solver.
   Works in the browser (window.PackEngine) and in Node (module.exports). */
(function (root) {
  // Shapes, drawn as rows ('#' = filled). Items rotate in 90° steps, never flip,
  // so mirror pairs (L4/J4, S4/Z4, P5/Q5) are different shapes.
  const SHAPES = {
    mono: ["#"], dom: ["##"], I3: ["###"], L3: ["#.", "##"],
    I4: ["####"], O4: ["##", "##"], T4: ["###", ".#."], L4: ["#.", "#.", "##"], J4: [".#", ".#", "##"],
    S4: [".##", "##."], Z4: ["##.", ".##"],
    I5: ["#####"], U5: ["###", "#.#"], P5: ["##", "##", "#."], Q5: ["##", "##", ".#"],
    T5: ["###", ".#.", ".#."], V5: ["#..", "#..", "###"],
    R6: ["###", "###"], G6: ["#.", "#.", "##", "##"]
  };

  // Real things people pack, each drawn in art.js to fill its shape. themes: "*" = fits any trip.
  const ITEMS = [
    ["apple", "Apple", "mono", "*"],
    ["keys", "Keys", "mono", "*"],
    ["phone", "Phone", "dom", "*"],
    ["sandwich", "Sandwich", "dom", "*"],
    ["choc", "Chocolate", "dom", "*"],
    ["bottle", "Drink bottle", "I3", "*"],
    ["sneakers", "Sneakers", "L3", "*"],
    ["umbrella", "Umbrella", "I4", "*"],
    ["sweater", "Sweater", "O4", "*"],
    ["book", "Book", "O4", "*"],
    ["tshirt", "T-shirt", "T4", "*"],
    ["scarf", "Scarf", "S4", "*"],
    ["socks", "Socks", "Z4", "*"],
    ["headphones", "Headphones", "U5", "*"],
    ["shorts", "Shorts", "U5", "*"],
    ["teddy", "Teddy bear", "P5", "*"],
    ["lunchbox", "Lunch box", "Q5", "*"],
    ["raincoat", "Raincoat", "T5", "*"],
    ["laptop", "Laptop", "R6", "*"],
    // beach
    ["shell", "Seashell", "mono", "beach"],
    ["sunnies", "Sunglasses", "dom", "beach roadtrip themepark festival overseas"],
    ["sunscreen", "Sunscreen", "dom", "beach themepark festival"],
    ["thongs", "Flip-flops", "dom", "beach festival"],
    ["snorkel", "Snorkel", "L3", "beach"],
    ["ball", "Beach ball", "O4", "beach picnic"],
    ["kite", "Kite", "Z4", "beach picnic"],
    ["rod", "Fishing rod", "I5", "beach camping jungle fishing"],
    ["guitar", "Guitar", "G6", "beach camping festival"],
    ["boomerang", "Boomerang", "V5", "beach hike"],
    ["basket", "Picnic basket", "Q5", "beach picnic"],
    // camping / hike
    ["torch", "Torch", "dom", "camping hike festival jungle"],
    ["compass", "Compass", "mono", "camping hike jungle"],
    ["can", "Baked beans", "mono", "camping fishing"],
    ["wood", "Firewood", "I3", "camping"],
    ["sleeping", "Sleeping bag", "I4", "camping festival"],
    ["pan", "Frying pan", "J4", "camping"],
    ["tent", "Tent", "I5", "camping festival"],
    ["boots", "Hiking boots", "L4", "camping hike ski jungle fishing"],
    ["map", "Map", "dom", "hike city roadtrip overseas jungle"],
    ["bananas", "Bananas", "L3", "hike jungle"],
    ["trailmix", "Trail mix", "mono", "hike"],
    // ski
    ["beanie", "Beanie", "mono", "ski"],
    ["goggles", "Goggles", "dom", "ski"],
    ["flask", "Thermos", "I3", "ski"],
    ["gloves", "Gloves", "Z4", "ski hike"],
    ["snowboots", "Snow boots", "J4", "ski city"],
    ["skis", "Skis", "I5", "ski"],
    // city
    ["tickets", "Tickets", "mono", "city themepark overseas"],
    ["camera", "Camera", "O4", "city roadtrip themepark overseas"],
    ["croissant", "Croissant", "L3", "city"],
    ["baguette", "Baguette", "I5", "city"],
    // school
    ["crayons", "Crayons", "mono", "school"],
    ["calc", "Calculator", "dom", "school"],
    ["pencils", "Pencil case", "I3", "school"],
    ["books", "Textbooks", "O4", "school"],
    ["ruler", "Ruler", "I5", "school"],
    // more everyday things
    ["watch", "Watch", "mono", "*"],
    ["earbuds", "Earbuds", "mono", "*"],
    ["passport", "Passport", "mono", "city overseas"],
    ["orange", "Orange", "mono", "beach hike themepark picnic sports"],
    ["cookie", "Cookie", "mono", "school sleepover picnic"],
    ["wallet", "Wallet", "dom", "*"],
    ["toothbrush", "Toothbrush", "dom", "sleepover city camping overseas"],
    ["powerbank", "Power bank", "dom", "*"],
    ["gluestick", "Glue stick", "dom", "school"],
    ["toothpaste", "Toothpaste", "I3", "sleepover camping overseas"],
    ["towelroll", "Rolled towel", "I3", "beach sports"],
    ["glowsticks", "Glow sticks", "I3", "camping sleepover roadtrip festival"],
    ["mug", "Travel mug", "L3", "camping ski roadtrip fishing"],
    ["skates", "Ice skates", "L3", "ski"],
    ["waterpistol", "Water pistol", "L3", "beach themepark"],
    ["yogamat", "Yoga mat", "I4", "*"],
    ["selfiestick", "Selfie stick", "I4", "city beach roadtrip themepark overseas"],
    ["pillow", "Pillow", "O4", "sleepover camping roadtrip overseas"],
    ["tablet", "Tablet", "O4", "*"],
    ["firstaid", "First aid kit", "O4", "camping hike sports jungle fishing"],
    ["towel", "Beach towel", "O4", "beach sports"],
    ["hairdryer", "Hair dryer", "T4", "sleepover city overseas"],
    ["hockey", "Hockey stick", "L4", "school sports"],
    ["noodle", "Pool noodle", "V5", "beach"],
    ["slippers", "Slippers", "S4", "sleepover"],
    ["mittens", "Mittens", "S4", "ski"],
    ["fins", "Swim fins", "Z4", "beach"],
    ["paddle", "Kayak paddle", "I5", "beach camping fishing"],
    ["magnet", "Magnet", "U5", "school"],
    ["washbag", "Wash bag", "P5", "*"],
    ["stove", "Camp stove", "P5", "camping hike"],
    ["kettle", "Camp kettle", "Q5", "camping"],
    ["hoodie", "Hoodie", "T5", "*"],
    ["blanket", "Picnic blanket", "R6", "beach sleepover roadtrip festival picnic"],
    ["boardgame", "Board game", "R6", "sleepover school roadtrip"],
    ["racket", "Tennis racket", "G6", "beach school sports"],
    ["magnifier", "Magnifying glass", "G6", "school hike jungle"],
    ["binoculars", "Binoculars", "O4", "jungle fishing hike camping"],
    ["soccerball", "Soccer ball", "O4", "sports picnic"],
    ["bugspray", "Bug spray", "dom", "jungle fishing camping"],
    ["popcorn", "Popcorn", "mono", "roadtrip themepark sleepover"],
    ["sunhat", "Sun hat", "I3", "beach picnic festival jungle fishing"],
    ["frisbee", "Frisbee", "mono", "picnic beach sports"],
    // batch 1
    ["lipbalm", "Lip balm", "mono", "*"],
    ["donut", "Doughnut", "mono", "picnic themepark roadtrip sleepover"],
    ["dice", "Dice", "mono", "sleepover school roadtrip"],
    ["baseball", "Baseball", "mono", "sports"],
    ["tennisball", "Tennis ball", "mono", "sports beach"],
    ["pass", "VIP pass", "mono", "festival city themepark"],
    ["sushi", "Sushi", "mono", "city overseas"],
    ["cupcake", "Cupcake", "mono", "picnic sleepover"],
    ["headlamp", "Head torch", "mono", "camping hike jungle"],
    ["harmonica", "Harmonica", "dom", "camping festival"],
    ["hotdog", "Hot dog", "dom", "themepark sports picnic festival"],
    ["plasters", "Plasters", "dom", "hike sports camping jungle"],
    ["earmuffs", "Earmuffs", "dom", "ski city"],
    ["juicebox", "Juice box", "dom", "picnic school roadtrip"],
    ["bat", "Baseball bat", "I3", "sports"],
    ["flute", "Flute", "I3", "festival school"],
    ["pegs", "Tent pegs", "I3", "camping"],
    ["churros", "Churros", "I3", "themepark city"],
    ["cutlery", "Cutlery roll", "I3", "picnic camping"],
    ["cowboy", "Cowboy boots", "L3", "jungle festival roadtrip"],
    ["pole", "Hiking pole", "I4", "hike jungle"],
    ["fishnet", "Fishing net", "I4", "fishing beach"],
    ["telescope", "Telescope", "I4", "camping school"],
    ["snowglobe", "Snow globe", "O4", "overseas city ski"],
    ["notebook", "Notebook", "O4", "school overseas"],
    ["basketball", "Basketball", "O4", "sports"],
    ["cube", "Puzzle cube", "O4", "sleepover roadtrip school"],
    ["helmet", "Helmet", "O4", "ski sports"],
    ["lantern", "Lantern", "O4", "camping festival jungle"],
    ["trophy", "Trophy", "T4", "sports school"],
    ["buckethat", "Bucket hat", "T4", "beach festival fishing"],
    ["skiboot", "Ski boots", "L4", "ski"],
    ["rainboots", "Rain boots", "J4", "city overseas school"],
    ["snake", "Toy snake", "S4", "sleepover jungle"],
    ["rope", "Rope", "Z4", "camping fishing hike"],
    ["surfboard", "Surfboard", "I5", "beach"],
    ["skateboard", "Skateboard", "I5", "city themepark roadtrip"],
    ["flag", "Team flag", "I5", "festival sports"],
    ["swimgoggles", "Swim goggles", "U5", "beach sports"],
    ["neckpillow", "Neck pillow", "U5", "overseas roadtrip"],
    ["coolbox", "Cool box", "P5", "picnic fishing beach"],
    ["snack", "Snack combo", "Q5", "themepark festival roadtrip"],
    ["pajamas", "Pyjamas", "T5", "sleepover"],
    ["wetsuit", "Wetsuit", "T5", "beach"],
    ["pizza", "Pizza box", "R6", "sleepover roadtrip city"],
    ["sketchbook", "Sketchbook", "R6", "school overseas"],
    ["ukulele", "Ukulele", "G6", "beach festival"],
    ["butterflynet", "Butterfly net", "G6", "jungle school"]
  ].map(([id, name, shape, themes]) => ({ id, name, shape, themes: themes.split(" ") }));

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const shuffle = (a, R) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Trips = a kind of trip × a destination that suits it (no ski trips in Fiji).
  // A trip's items come from its kind's tags plus the everyday "*" items.
  const KINDS = [
    ["beach", "Beach day", "🏖️", "beach", "c"], ["snorkel", "Snorkelling trip", "🤿", "beach", "c"],
    ["island", "Island hopping", "🏝️", "beach overseas", "c"], ["cruise", "Cruise", "🛳️", "beach overseas city", "c"],
    ["surf", "Surf camp", "🏄", "beach camping", "c"], ["camping", "Camping trip", "🏕️", "camping", "w"],
    ["lake", "Lake weekend", "🛶", "fishing camping", "w"], ["fishing", "Fishing trip", "🎣", "fishing", "cw"],
    ["hike", "Mountain hike", "⛰️", "hike", "m"], ["backpack", "Backpacking", "🎒", "hike overseas", "*"],
    ["jungle", "Jungle adventure", "🌴", "jungle", "t"], ["safari", "Safari", "🦒", "jungle hike", "v"],
    ["desert", "Desert trek", "🐪", "jungle hike", "d"], ["ski", "Ski weekend", "🎿", "ski", "s"],
    ["snowboard", "Snowboarding", "🏂", "ski", "s"], ["city", "City break", "🏙️", "city", "y"],
    ["museum", "Museum day", "🏛️", "school city", "y"], ["concert", "Concert night", "🎤", "festival city", "y"],
    ["festival", "Music festival", "🎪", "festival", "*"], ["food", "Food tour", "🍜", "city picnic", "y"],
    ["overseas", "Overseas holiday", "✈️", "overseas", "*"], ["roadtrip", "Road trip", "🚗", "roadtrip", "*"],
    ["themepark", "Theme park", "🎢", "themepark", "y"], ["school", "School excursion", "🚌", "school", "*"],
    ["sports", "Sports tournament", "⚽", "sports", "*"], ["picnic", "Picnic", "🧺", "picnic", "*"],
    ["sleepover", "Sleepover", "🛏️", "sleepover", "*"]
  ];
  // c coast · w wilderness · m mountains · s snow · y city · t tropical · v savanna · d desert
  const PLACES = ("Bali:ctwm Hawaii:ctwm Fiji:ct Thailand:ctyw Vietnam:ctym Japan:cysmw Iceland:csmw Norway:csmwy " +
    "Switzerland:smyw Canada:csmwy New_Zealand:cmswy Australia:cwdytv Kenya:vwyc Tanzania:vwcm South_Africa:cvymw " +
    "Egypt:dyc Morocco:dymc Spain:cym Italy:cyms Greece:cy France:cyms Scotland:cmwy Peru:mtwyd Brazil:ctwy " +
    "Mexico:cdyt Costa_Rica:ctw Chile:cmsdwy Argentina:msyw USA:csmdywt Indonesia:ctw Philippines:ct Maldives:ct " +
    "Singapore:ytc UK:ycw Ireland:cwy Germany:ywsm Austria:smy Finland:swyc Namibia:dvwc Jordan:dy Sri_Lanka:ctwy " +
    "India:ytdmc China:ymws South_Korea:ymsc Portugal:cy Croatia:cy Turkey:cyd Botswana:vw Madagascar:ctw Galápagos:ctw")
    .split(" ").map(x => { const [n, a] = x.split(":"); return { name: n.replace(/_/g, " "), a }; });

  // Any search becomes a trip: match words to kinds of trip (coffee shop → city & food),
  // known destinations to what they have (Iceland → snow, coast...). Unknown places count as overseas.
  const WORDS = [
    ["beach sea ocean surf island coast bay reef snorkel swim pool cruise", "beach", "🏖️"],
    ["camp camping forest woods tent bush cabin", "camping", "🏕️"],
    ["ski snow ice winter glacier snowboard alps arctic", "ski", "🎿"],
    ["hike hiking mountain trail trek volcano climb walk", "hike", "⛰️"],
    ["city town shop shopping mall cafe café coffee restaurant cinema movie movies bank office market downtown", "city", "🏙️"],
    ["school class college uni university library museum gallery lesson exam", "school", "🚌"],
    ["sleepover sleep party home hotel grandma grandmas grandpa nan friends house birthday", "sleepover", "🛏️"],
    ["road drive car van bus train", "roadtrip", "🚗"],
    ["theme fair carnival amusement rides zoo aquarium waterpark", "themepark", "🎢"],
    ["festival concert music gig show band disco dance", "festival", "🎪"],
    ["abroad airport flight plane holiday vacation travel overseas", "overseas", "✈️"],
    ["picnic park garden food coffee cafe café bakery lunch brunch dinner bbq barbecue", "picnic", "🧺"],
    ["sport sports game match gym football soccer tennis basketball rugby cricket netball training", "sports", "⚽"],
    ["jungle rainforest safari desert outback savanna", "jungle", "🌴"],
    ["fish fishing river boat lake kayak canoe sailing", "fishing", "🎣"]
  ].map(([w, tag, emoji]) => ({ words: w.split(" "), tag, emoji }));
  const ATTR_TAGS = { c: "beach", w: "camping", m: "hike", s: "ski", y: "city", t: "jungle", v: "jungle", d: "jungle" };
  function customTrip(query) {
    const q = query.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!q) return null;
    const lower = q.toLowerCase(), words = lower.split(/[^a-zà-ÿ]+/).filter(Boolean);
    const tags = new Set();
    let emoji = "";
    for (const g of WORDS) if (g.words.some(w => words.includes(w) || (w.includes(" ") && lower.includes(w)))) { tags.add(g.tag); emoji = emoji || g.emoji; }
    const place = PLACES.find(p => lower.includes(p.name.toLowerCase()));
    if (place) { [...place.a].forEach(ch => tags.add(ATTR_TAGS[ch])); tags.add("overseas"); emoji = emoji || "📍"; }
    if (!tags.size) { tags.add("overseas"); tags.add("city"); emoji = "📍"; }
    const name = q.replace(/(^|\s)\S/g, m => m.toUpperCase());
    return { id: "custom:" + lower, name, emoji, kind: "Your trip", tags: [...tags] };
  }
  // Every kind × every place that suits it, interleaved so neighbours differ.
  const PAIRS = (() => {
    const R0 = rng(2026);
    const lists = KINDS.map(([id, name, emoji, tags, need]) => {
      const ok = PLACES.filter(p => need === "*" || [...need].some(ch => p.a.includes(ch)));
      return shuffle(ok.slice(), R0).map(p => ({ id: `${id}-${p.name.toLowerCase().replace(/[^a-z]+/g, "-")}`, kind: name, place: p.name, emoji, tags: tags.split(" ") }));
    });
    const out = [];
    for (let i = 0; ; i++) {
      let added = false;
      for (const l of lists) if (l[i]) { out.push(l[i]); added = true; }
      if (!added) return out;
    }
  })();
  // ...then who you go with and what kind of occasion it is.
  const WITH = ["", "with family", "with friends", "with your class", "with grandparents", "with cousins", "with the dog", "with your best friend",
    "with your team", "with the scouts", "with your siblings", "with mum", "with dad", "with neighbours", "with your club", "solo"];
  const WHEN = ["", "Birthday", "Holiday", "Last-minute", "Long weekend", "Summer", "Winter", "Spring", "Autumn", "Rainy", "Sunny",
    "Surprise", "Weekend", "Week-long", "School break", "Overnight", "Budget", "Luxury", "Adventure", "Relaxing"];
  const TRIP_TOTAL = Math.min(70000, PAIRS.length * WITH.length * WHEN.length);
  const lc = t => t.charAt(0).toLowerCase() + t.slice(1);
  function tripAt(i) {
    const p = PAIRS[i % PAIRS.length], m = Math.floor(i / PAIRS.length);
    const w = WITH[m % WITH.length], when = WHEN[Math.floor(m / WITH.length)];
    const name = (when ? `${when} ${lc(p.kind)}` : p.kind) + ` · ${p.place}` + (w ? ` ${w}` : "");
    return { id: i < PAIRS.length ? p.id : "t" + i, name, emoji: p.emoji, kind: p.kind, tags: p.tags };
  }
  function tripById(id) {
    if (/^t\d+$/.test(id)) { const i = +id.slice(1); return i < TRIP_TOTAL ? tripAt(i) : null; }
    const k = PAIRS.findIndex(p => p.id === id);
    return k < 0 ? null : tripAt(k);
  }
  let NAMES = null;
  function searchTrips(q, limit) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!NAMES) NAMES = Array.from({ length: TRIP_TOTAL }, (_, i) => tripAt(i).name.toLowerCase());
    let total = 0; const list = [];
    for (let i = 0; i < TRIP_TOTAL; i++) if (words.every(w => NAMES[i].includes(w))) { total++; if (list.length < limit) list.push(tripAt(i)); }
    return { total, list };
  }
  const THEMES = PAIRS.map((_, i) => tripAt(i));

  const EASY = ["dom", "I3", "L3", "I4", "O4", "T4", "L4", "J4", "R6"];
  const MED = EASY.concat(["mono", "S4", "Z4"]);
  const ALL = Object.keys(SHAPES);
  const DIFFS = {
    easy: { name: "Easy", w: 4, h: 3, n: [3, 4], blocks: [1, 1], shapes: EASY },
    medium: { name: "Medium", w: 4, h: 4, n: [5, 6], blocks: [1, 2], shapes: MED },
    hard: { name: "Hard", w: 5, h: 5, n: [6, 7], blocks: [1, 2], shapes: ALL },
    extreme: { name: "Extreme", w: 6, h: 6, n: [8, 9], blocks: [1, 3], shapes: ALL }
  };

  // Round ladder: bag size for a round that needs at least n items.
  // Every item in a round has a different shape, so bigger rounds need bigger bags.
  const LADDER = [
    [3, 4, 3, [1, 1], EASY], [4, 4, 4, [1, 2], EASY], [5, 4, 4, [1, 2], MED],
    [6, 5, 5, [1, 3], ALL], [7, 6, 5, [1, 3], ALL], [8, 6, 6, [1, 3], ALL],
    [9, 7, 6, [1, 3], ALL], [10, 7, 7, [1, 3], ALL]
  ];
  const MAX_ITEMS = LADDER[LADDER.length - 1][0];
  function roundCfg(n) {
    const [m, w, h, blocks, shapes] = LADDER.find(x => x[0] >= Math.min(n, MAX_ITEMS));
    return { w, h, n: [m, m + 1], blocks, shapes, spare: 3, maxPocket: 4 };
  }

  // cells of a shape as [r,c]
  function shapeCells(key) {
    const out = [];
    SHAPES[key].forEach((row, r) => [...row].forEach((ch, c) => ch === "#" && out.push([r, c])));
    return out;
  }
  function norm(cells) {
    const mr = Math.min(...cells.map(p => p[0])), mc = Math.min(...cells.map(p => p[1]));
    return cells.map(([r, c]) => [r - mr, c - mc]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }
  // rotate 90° clockwise `rot` times
  function rotate(cells, rot) {
    let cs = cells;
    for (let i = 0; i < ((rot % 4) + 4) % 4; i++) {
      const h = Math.max(...cs.map(p => p[0])) + 1;
      cs = norm(cs.map(([r, c]) => [c, h - 1 - r]));
    }
    return norm(cs);
  }
  function dims(cells) {
    return { h: Math.max(...cells.map(p => p[0])) + 1, w: Math.max(...cells.map(p => p[1])) + 1 };
  }

  // Count exact covers of the free cells by every piece once (stop at `limit`).
  function solve(w, h, blocked, shapes, limit = 2) {
    const N = w * h, board = new Array(N).fill(-1);
    blocked.forEach(i => (board[i] = -2));
    // placements[piece][cell] = list of {rot,r,c,cells} whose first cell (row-major) is `cell`
    const placements = shapes.map(key => {
      const byCell = Array.from({ length: N }, () => []);
      const seen = new Set();
      for (let rot = 0; rot < 4; rot++) {
        const cs = rotate(shapeCells(key), rot), d = dims(cs);
        for (let r = 0; r + d.h <= h; r++) for (let c = 0; c + d.w <= w; c++) {
          const idx = cs.map(([a, b]) => (r + a) * w + c + b);
          const sig = idx.join(",");
          if (seen.has(sig) || idx.some(i => board[i] === -2)) continue;
          seen.add(sig);
          byCell[idx[0]].push({ rot, r, c, idx });
        }
      }
      return byCell;
    });
    const used = new Array(shapes.length).fill(false), cur = new Array(shapes.length);
    let count = 0, first = null, second = null;
    (function rec() {
      if (count >= limit) return;
      let cell = board.indexOf(-1);
      if (cell < 0) {
        count++;
        const s = cur.map(p => ({ rot: p.rot, r: p.r, c: p.c, idx: p.idx }));
        if (!first) first = s; else if (!second) second = s;
        return;
      }
      for (let p = 0; p < shapes.length; p++) {
        if (used[p]) continue;
        for (const pl of placements[p][cell]) {
          if (pl.idx.some(i => board[i] !== -1)) continue;
          pl.idx.forEach(i => (board[i] = p)); used[p] = true; cur[p] = pl;
          rec();
          pl.idx.forEach(i => (board[i] = -1)); used[p] = false;
          if (count >= limit) return;
        }
      }
    })();
    return { count, solution: first, other: second };
  }

  const area = k => shapeCells(k).length;

  // Build a puzzle with exactly one solution.
  function generate(diffKey, seed = Date.now()) {
    const D = typeof diffKey === "string" ? DIFFS[diffKey] : diffKey, R = rng(seed);
    for (let attempt = 0; attempt < 3000; attempt++) {
      const theme = D.custom || (D.theme && tripById(D.theme)) || tripAt(Math.floor(R() * TRIP_TOTAL));
      const pool = ITEMS.filter(it => it.themes.includes("*") || theme.tags.some(t => it.themes.includes(t)));
      const avail = [...new Set(pool.map(i => i.shape))].filter(s => D.shapes.includes(s));
      const k = D.blocks[0] + Math.floor(R() * (D.blocks[1] - D.blocks[0] + 1));
      const blocked = shuffle([...Array(D.w * D.h).keys()], R).slice(0, k).sort((a, b) => a - b);
      const free = D.w * D.h - k;
      const n = D.n[0] + Math.floor(R() * (D.n[1] - D.n[0] + 1));
      // Start with a couple of spare small items. While the puzzle has 2+ solutions,
      // turn one item that differs between two solutions into a built-in compartment
      // (blocked cells): that kills the second solution without touching the first.
      const spare = D.w * D.h > 16 ? Math.floor(R() * (D.spare || 3)) : 0;
      let shapes = null;
      for (let t = 0; t < 400 && !shapes; t++) {
        const pick = shuffle(avail.slice(), R).slice(0, n + spare);
        if (pick.length === n + spare && pick.reduce((s, x) => s + area(x), 0) === free) shapes = pick;
      }
      if (!shapes) continue;
      shapes.sort((a, b) => area(b) - area(a));
      let res = solve(D.w, D.h, blocked, shapes, 2);
      while (res.count > 1 && shapes.length > D.n[0]) {
        const A = res.solution, B = res.other;
        const diff = shapes.map((s, i) => i).filter(i => A[i].idx.join() !== B[i].idx.join() && area(shapes[i]) <= (D.maxPocket || 4));
        if (!diff.length) break;
        const i = diff.sort((x, y) => area(shapes[x]) - area(shapes[y]))[0];
        blocked.push(...A[i].idx); blocked.sort((a, b) => a - b);
        shapes.splice(i, 1);
        res = solve(D.w, D.h, blocked, shapes, 2);
      }
      if (res.count !== 1 || shapes.length < D.n[0] || shapes.length > D.n[1]) continue;
      res.solution = res.solution.map(({ rot, r, c }) => ({ rot, r, c }));
      // one item per shape; trip-specific items first
      const items = shapes.map(s => {
        const own = pool.filter(i => i.shape === s && !i.themes.includes("*"));
        const any = pool.filter(i => i.shape === s);
        const from = own.length && R() < 0.75 ? own : any;
        return from[Math.floor(R() * from.length)];
      });
      return { diff: typeof diffKey === "string" ? diffKey : "", w: D.w, h: D.h, blocked, theme, items, solution: res.solution, seed, attempts: attempt + 1 };
    }
    return null;
  }

  const api = { rng, SHAPES, ITEMS, THEMES, KINDS, customTrip, TRIP_TOTAL, tripAt, tripById, searchTrips, DIFFS, LADDER, MAX_ITEMS, roundCfg, shapeCells, rotate, dims, solve, generate };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PackEngine = api;
})(typeof self !== "undefined" ? self : this);
