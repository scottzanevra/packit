/* Pack It — game UI: menu, drag & drop, rotation, hints, win effects, sound. */
{
  const E = window.PackEngine;
  const $ = s => document.querySelector(s);
  // Each player (account) keeps their own things on this device, so two tabs can be two players.
  const ACC = window.PackAcc || { key: "", name: "", at: 0, lsKey: k => k, logout() { location.reload(); }, adminGate: async () => false, status() {}, blocked: false };
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(ACC.lsKey(k)); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(ACC.lsKey(k), JSON.stringify(v)); } catch {} }
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Every mode is a run: each round you pack adds at least one more item.
  const MODES = [
    { id: "easy", name: "Easy", hue: 160, start: 3 },
    { id: "medium", name: "Medium", hue: 190, start: 5 },
    { id: "hard", name: "Hard", hue: 280, start: 7 },
    { id: "extreme", name: "Extreme", hue: 330, start: 9 },
    { id: "endless", name: "Never-ending", hue: 300, start: 3, endless: true }
  ];
  // Never-ending: a countdown per round. Seconds per item shrink every round, so once
  // the bag is at full size the clock keeps making it harder. Run ends when time runs out.
  const secsPerItem = round => Math.max(6, 30 - 2 * (round - 1));
  const multiplier = round => 1 + 0.1 * (round - 1);
  const isEndless = () => S && S.mode === "endless";
  const remaining = () => S.limit - elapsed();
  // Coins for every square of the bag you fill correctly.
  const COIN_RATE = { easy: 1, medium: 3, hard: 5, extreme: 10, endless: 5 };
  const HINT_COST = 100;      // points lost when you use the round's hint
  const NO_HINT_BONUS = 150;  // points for packing without the hint
  const ITEM_POINTS = 100;
  const bestKey = m => "packit.bestScore." + m;

  /* ---------------- coins, power-ups and backpack styles ---------------- */
  let coins = LS.get("packit.coins", 200);
  // 💎 Gems and 💠 diamonds: prizes from admin abuse. Swap them for coins.
  let gems = LS.get("packit.gems", 0), diamonds = LS.get("packit.diamonds", 0);
  const GEM_COINS = 1e6, DIA_COINS = 1e9;
  let inv = LS.get("packit.inv", {});
  let owned = new Set(LS.get("packit.owned", ["0-0"]));
  const equip = Object.assign({ bag: LS.get("packit.style", "0-0"), pet: "", charm: "", effect: "classic", title: "", scene: "none", music: "none", mover: "none" }, LS.get("packit.equip", {}));
  owned.add("scenes:none"); owned.add("music:none"); owned.add("movers:none");
  owned.add("effects:classic");
  const saveShop = () => { LS.set("packit.coins", coins); LS.set("packit.gems", gems); LS.set("packit.diamonds", diamonds); LS.set("packit.inv", inv); LS.set("packit.owned", [...owned]); LS.set("packit.equip", equip); };
  const EX = 10000000; // exclusive price: 10 million and up
  const ICON = {
    hint: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/>',
    rotate: '<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>',
    xray: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    double: '<path d="M4 8l6 8M10 8l-6 8M14 9a3 3 0 016 0c0 2-6 4-6 7h6"/>',
    time: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    skip: '<path d="M5 5l9 7-9 7z"/><path d="M18 5v14"/>'
  };
  const BOOSTS = [
    { id: "hint", name: "Extra hint", price: 45000000000, desc: "One more hint this round. Using a hint still costs 100 points." },
    { id: "rotate", name: "Turn helper", price: 30000000000, desc: "Turns every item on the shelf the right way round." },
    { id: "xray", name: "X-ray scan", price: 50000000000, desc: "Shows where every item goes for 3 seconds." },
    { id: "double", name: "Double points", price: 40000000000, desc: "Doubles this round's points (once per round)." },
    { id: "time", name: "Time boost", price: 35000000000, desc: "Adds 30 seconds to the clock in Never-ending." },
    { id: "skip", name: "Skip trip", price: 32000000000, desc: "Swap this trip for a new one the same size. No points." }
  ];
  // 24 colours × 25 patterns = 600 backpack styles
  const COLORS = [["Neon cyan", 186, 300], ["Magenta", 305, 190], ["Lime", 100, 170], ["Sunset", 20, 330], ["Ocean", 205, 175], ["Lava", 5, 35],
    ["Mint", 155, 190], ["Grape", 275, 320], ["Gold", 45, 25], ["Ice", 190, 220], ["Coral", 10, 345], ["Forest", 135, 90],
    ["Bubblegum", 325, 280], ["Midnight", 235, 265], ["Peach", 28, 350], ["Aqua", 175, 140], ["Cherry", 350, 15], ["Lemon", 58, 90],
    ["Violet", 260, 210], ["Teal", 170, 200], ["Tangerine", 30, 50], ["Sky", 200, 240], ["Rose", 335, 15], ["Emerald", 145, 175], ["Ruby", 350, 320], ["Ice blue", 195, 230], ["Jade", 150, 120], ["Amber", 38, 15], ["Lilac", 285, 320], ["Electric", 215, 185], ["Toxic", 85, 125], ["Plum", 300, 260], ["Sea", 185, 160], ["Flame", 12, 45], ["Berry", 330, 290], ["Glacier", 205, 170]];
  const col = (h, a) => `hsl(${h} 100% 60% / ${a})`;
  const PATTERNS = [
    ["Plain", () => ""],
    ["Stripes", (x) => `repeating-linear-gradient(45deg,${col(x, .22)} 0 6px,transparent 6px 18px)`],
    ["Bold stripes", (x, y) => `repeating-linear-gradient(45deg,${col(x, .3)} 0 14px,${col(y, .12)} 14px 30px)`],
    ["Pinstripes", (x) => `repeating-linear-gradient(90deg,${col(x, .3)} 0 2px,transparent 2px 12px)`],
    ["Bold pinstripes", (x, y) => `repeating-linear-gradient(90deg,${col(x, .3)} 0 6px,${col(y, .1)} 6px 22px)`],
    ["Bars", (x) => `repeating-linear-gradient(0deg,${col(x, .22)} 0 6px,transparent 6px 18px)`],
    ["Bold bars", (x, y) => `repeating-linear-gradient(0deg,${col(x, .3)} 0 14px,${col(y, .12)} 14px 34px)`],
    ["Dots", (x) => `radial-gradient(${col(x, .45)} 2px,transparent 3px) 0 0/16px 16px`],
    ["Polka", (x, y) => `radial-gradient(${col(x, .4)} 6px,transparent 7px) 0 0/30px 30px,radial-gradient(${col(y, .3)} 4px,transparent 5px) 15px 15px/30px 30px`],
    ["Grid", (x) => `linear-gradient(${col(x, .28)} 1px,transparent 1px) 0 0/20px 20px,linear-gradient(90deg,${col(x, .28)} 1px,transparent 1px) 0 0/20px 20px`],
    ["Bold grid", (x, y) => `linear-gradient(${col(x, .3)} 3px,transparent 3px) 0 0/34px 34px,linear-gradient(90deg,${col(y, .3)} 3px,transparent 3px) 0 0/34px 34px`],
    ["Checks", (x) => `repeating-conic-gradient(${col(x, .22)} 0 25%,transparent 0 50%) 0 0/28px 28px`],
    ["Bold checks", (x, y) => `repeating-conic-gradient(${col(x, .3)} 0 25%,${col(y, .1)} 0 50%) 0 0/48px 48px`],
    ["Zigzag", (x) => `linear-gradient(135deg,${col(x, .3)} 25%,transparent 25%) -10px 0/20px 20px,linear-gradient(225deg,${col(x, .3)} 25%,transparent 25%) -10px 0/20px 20px`],
    ["Bold zigzag", (x, y) => `linear-gradient(135deg,${col(x, .35)} 25%,transparent 25%) -18px 0/36px 36px,linear-gradient(225deg,${col(y, .35)} 25%,transparent 25%) -18px 0/36px 36px`],
    ["Diamonds", (x, y) => `repeating-linear-gradient(45deg,${col(x, .2)} 0 2px,transparent 2px 16px),repeating-linear-gradient(-45deg,${col(y, .2)} 0 2px,transparent 2px 16px)`],
    ["Bold diamonds", (x, y) => `repeating-linear-gradient(45deg,${col(x, .25)} 0 5px,transparent 5px 30px),repeating-linear-gradient(-45deg,${col(y, .25)} 0 5px,transparent 5px 30px)`],
    ["Rings", (x) => `repeating-radial-gradient(circle at 50% 40%,${col(x, .22)} 0 3px,transparent 3px 16px)`],
    ["Bold rings", (x, y) => `repeating-radial-gradient(circle at 50% 40%,${col(x, .28)} 0 8px,${col(y, .08)} 8px 30px)`],
    ["Sunburst", (x) => `repeating-conic-gradient(from 0deg at 50% 30%,${col(x, .2)} 0 6deg,transparent 6deg 18deg)`],
    ["Bold sunburst", (x, y) => `repeating-conic-gradient(from 0deg at 50% 30%,${col(x, .28)} 0 12deg,${col(y, .08)} 12deg 36deg)`],
    ["Plaid", (x, y) => `repeating-linear-gradient(0deg,${col(x, .18)} 0 8px,transparent 8px 26px),repeating-linear-gradient(90deg,${col(y, .18)} 0 8px,transparent 8px 26px)`],
    ["Bold plaid", (x, y) => `repeating-linear-gradient(0deg,${col(x, .24)} 0 16px,transparent 16px 44px),repeating-linear-gradient(90deg,${col(y, .24)} 0 16px,transparent 16px 44px)`],
    ["Glow", (x) => `radial-gradient(circle at 50% 30%,${col(x, .45)},transparent 70%)`],
    ["Twin glow", (x, y) => `radial-gradient(circle at 20% 20%,${col(x, .4)},transparent 50%),radial-gradient(circle at 80% 80%,${col(y, .4)},transparent 50%)`]
  ];
  const STYLES = [];
  COLORS.forEach(([cn, h1, h2], ci) => PATTERNS.forEach(([pn, fn], pi) => {
    const pat = fn(h1, h2);
    STYLES.push({ id: `${ci}-${pi}`, name: `${cn} ${pn.toLowerCase()}`, h1, h2,
      bg: (pat ? pat + "," : "") + `linear-gradient(160deg,${col(h1, .14)},${col(h2, .08)} 60%,rgba(10,20,44,.78))`,
      price: pi === 0 ? 60 : 80 + (pi % 5) * 40 + (ci % 3) * 20 });
  }));
  const sp = (x, y, c = "#fff", r = 2) => `radial-gradient(${r}px ${r}px at ${x}% ${y}%,${c},transparent)`;
  const BAGS = [
    ["galaxy", "Galaxy", 600, 270, 200, `${sp(20, 30)},${sp(70, 60)},${sp(40, 80, "#fff", 1.5)},${sp(85, 20, "#fff", 1.5)},${sp(55, 15)},radial-gradient(circle at 30% 40%,hsl(280 90% 45%/.6),transparent 60%),radial-gradient(circle at 75% 70%,hsl(200 90% 45%/.5),transparent 55%),#070418`],
    ["lava", "Lava flow", 900, 15, 45, `linear-gradient(120deg,#3a0500,#ff4d00,#ffb300,#ff2a00,#3a0500,#ff4d00)`, 1],
    ["aurora", "Aurora", 900, 150, 280, `linear-gradient(120deg,#021a2a,#00c98d,#2ef2ff,#8a3dff,#021a2a,#00c98d)`, 1],
    ["gold", "Solid gold", 1500, 45, 35, `linear-gradient(135deg,#7a5200,#ffd23d 30%,#fff3b0 45%,#c98a00 60%,#7a5200,#ffd23d)`, 1],
    ["chrome", "Chrome", 1200, 210, 200, `linear-gradient(135deg,#556,#eef 30%,#889 50%,#fff 65%,#445)`],
    ["camo", "Neon camo", 500, 110, 90, `radial-gradient(circle at 20% 30%,#2f5d1e 0 18%,transparent 19%),radial-gradient(circle at 70% 60%,#4a7a24 0 20%,transparent 21%),radial-gradient(circle at 40% 85%,#1d3a12 0 16%,transparent 17%),radial-gradient(circle at 85% 15%,#3d6b1a 0 14%,transparent 15%),#16260d`],
    ["rainbow", "Rainbow", 1000, 0, 300, `linear-gradient(90deg,hsl(0 90% 55%/.55),hsl(40 90% 55%/.55),hsl(60 90% 55%/.55),hsl(130 90% 50%/.55),hsl(190 90% 55%/.55),hsl(240 90% 60%/.55),hsl(300 90% 60%/.55),hsl(0 90% 55%/.55)),#0a1020`, 1],
    ["ice", "Ice crystal", 700, 195, 210, `repeating-linear-gradient(60deg,rgba(255,255,255,.18) 0 2px,transparent 2px 22px),repeating-linear-gradient(-60deg,rgba(191,248,255,.18) 0 2px,transparent 2px 22px),linear-gradient(160deg,#bff8ff55,#2e6cff44,#0a1830)`],
    ["matrix", "Code rain", 800, 130, 130, `repeating-linear-gradient(180deg,rgba(0,255,120,.35) 0 6px,transparent 6px 14px),repeating-linear-gradient(90deg,rgba(0,0,0,.9) 0 10px,transparent 10px 14px),#001a08`, 1],
    ["candy", "Candy cane", 500, 345, 0, `repeating-linear-gradient(45deg,#ff3b4e88 0 14px,#ffffff33 14px 28px),#200810`],
    ["ocean", "Ocean wave", 700, 200, 180, `repeating-radial-gradient(circle at 50% 120%,#2ef2ff44 0 6px,transparent 6px 18px),linear-gradient(180deg,#0a3a6a,#02101f)`, 1],
    ["thunder", "Thunderstorm", 800, 55, 260, `linear-gradient(115deg,transparent 45%,#ffd23d 46% 49%,transparent 50%),linear-gradient(65deg,transparent 52%,#ffd23d 53% 55%,transparent 56%),radial-gradient(circle at 50% 0,#4a2a8a,#0b0620)`],
    ["zebra", "Zebra", 600, 0, 0, `repeating-linear-gradient(70deg,#f4f8ff55 0 10px,#0000 10px 22px),#05070d`],
    ["leopard", "Leopard", 700, 35, 30, `radial-gradient(circle,#3a2008 0 5px,transparent 6px) 0 0/26px 26px,radial-gradient(circle,#3a2008 0 4px,transparent 5px) 13px 13px/26px 26px,#c98a3a`],
    ["carbon", "Carbon fibre", 900, 220, 210, `repeating-conic-gradient(#1a1d26 0 25%,#262a36 0 50%) 0 0/10px 10px`],
    ["holo", "Holo foil", 1400, 300, 180, `conic-gradient(from 0deg,#ff3df277,#2ef2ff77,#5dff9e77,#ffd23d77,#ff3df277),#101020`, 1],
    ["pixel", "Pixel party", 600, 120, 300, `repeating-conic-gradient(#ff3df255 0 25%,#2ef2ff55 0 50%) 0 0/24px 24px,#0a0a1a`],
    ["tiger", "Neon tiger", 800, 25, 30, `repeating-linear-gradient(100deg,#0000 0 18px,#000 18px 24px,#0000 24px 34px),linear-gradient(160deg,#ff8a1a,#c84a00)`],
    ["sakura", "Cherry blossom", 700, 340, 330, `${sp(20, 20, "#ffd0e6", 5)},${sp(60, 40, "#ffd0e6", 6)},${sp(35, 70, "#ffd0e6", 5)},${sp(80, 80, "#ffd0e6", 6)},${sp(85, 25, "#ffd0e6", 4)},linear-gradient(160deg,#5a1a3a,#1a0a20)`],
    ["starry", "Starry night", 800, 230, 50, `${sp(15, 25, "#ffd23d", 3)},${sp(45, 15, "#fff", 2)},${sp(75, 35, "#ffd23d", 3)},${sp(30, 65, "#fff", 2)},${sp(65, 75, "#ffd23d", 3)},repeating-radial-gradient(circle at 70% 30%,#2e6cff44 0 4px,transparent 4px 16px),#06102e`],
    ["circuit", "Circuit board", 900, 160, 160, `radial-gradient(#5dff9e 2px,transparent 3px) 0 0/28px 28px,linear-gradient(#5dff9e33 2px,transparent 2px) 0 0/28px 28px,linear-gradient(90deg,#5dff9e33 2px,transparent 2px) 0 0/28px 28px,#03160d`],
    ["sunset", "Sunset", 600, 20, 300, `linear-gradient(180deg,#ff3df266,#ff7a1a66 50%,#ffd23d66),#1a0820`],
    ["toxic", "Toxic slime", 700, 90, 120, `radial-gradient(circle at 30% 80%,#b6ff3d88 0 20%,transparent 21%),radial-gradient(circle at 70% 90%,#7dff3d88 0 25%,transparent 26%),radial-gradient(circle at 50% 30%,#3dff6a33,transparent 60%),#0a1a04`],
    ["mermaid", "Mermaid scales", 900, 175, 280, `radial-gradient(circle at 50% 0,transparent 9px,#2ef2ff55 10px 12px,transparent 13px) 0 0/22px 14px,linear-gradient(160deg,#1a6a8a,#4a1a8a)`],
    ["diamond", "Diamond", EX, 190, 300, `conic-gradient(from 45deg,#ffffffcc,#bff8ffaa,#ff9af5aa,#ffffffcc,#bff8ffaa,#ffffffcc),${sp(30, 30, "#fff", 4)},#cfefff`, 1],
    ["blackhole", "Black hole", EX, 30, 270, `radial-gradient(circle at 50% 50%,#000 0 22%,#ff8a1a 24%,#ff3df2 30%,transparent 44%),${sp(15, 20)},${sp(80, 15)},${sp(85, 80)},${sp(10, 85)},#05020f`, 1]
  ].map(([id, name, price, h1, h2, bg, flow]) => ({ id: "bp:" + id, name, price, h1, h2, bg, flow: !!flow }));
  const lookOf = id => (id.startsWith("bp:") ? INDEX.bags.get(id) : INDEX.styles.get(id)) || ((id.startsWith("vip~") || id.startsWith("xv~")) && vipFind(id.split("~")[1], id)) || (id.startsWith("ax~") && admFind(id.split("~")[1], id)) || (id.startsWith("az~") && azFind(id.split("~")[1], id)) || STYLES[0];
  const styleOf = lookOf;
  function applyStyle(el = $("#pack"), st = lookOf(equip.bag)) {
    el.style.setProperty("--bagLine", col(st.h1, .8));
    el.style.setProperty("--bagLine2", col(st.h2, .7));
    el.style.setProperty("--bagGlow", col(st.h1, .35));
    el.style.background = st.bg;
    el.classList.toggle("flow", !!st.flow);
  }

  // Pets sit by your backpack, keychains hang off it, titles show under the trip name.
  const PETS = [["cat", "Cat", "🐱", 300], ["dog", "Puppy", "🐶", 300], ["bunny", "Bunny", "🐰", 350], ["hamster", "Hamster", "🐹", 350], ["fox", "Fox", "🦊", 500],
    ["panda", "Panda", "🐼", 600], ["koala", "Koala", "🐨", 600], ["penguin", "Penguin", "🐧", 500], ["frog", "Frog", "🐸", 400], ["owl", "Owl", "🦉", 600],
    ["turtle", "Turtle", "🐢", 450], ["octopus", "Octopus", "🐙", 700], ["monkey", "Monkey", "🐵", 500], ["chick", "Chick", "🐥", 300], ["unicornfish", "Tropical fish", "🐠", 400],
    ["hedgehog", "Hedgehog", "🦔", 650], ["sloth", "Sloth", "🦥", 900], ["otter", "Otter", "🦦", 900], ["parrot", "Parrot", "🦜", 800], ["dolphin", "Dolphin", "🐬", 1000],
    ["lion", "Lion cub", "🦁", 1200], ["tiger", "Tiger cub", "🐯", 1200], ["wolf", "Wolf", "🐺", 1100], ["bear", "Bear", "🐻", 900], ["polar", "Polar bear", "🐻‍❄️", 1300],
    ["llama", "Llama", "🦙", 1000], ["giraffe", "Giraffe", "🦒", 1100], ["elephant", "Elephant", "🐘", 1300], ["shark", "Shark", "🦈", 1500], ["dino", "Dinosaur", "🦖", 2000],
    ["robot", "Robot buddy", "🤖", 2500], ["alien", "Alien", "👽", 2500], ["ghost", "Ghost", "👻", 1800], ["butterfly", "Butterfly", "🦋", 600], ["snail", "Snail", "🐌", 250],
    ["ladybug", "Ladybird", "🐞", 250], ["peacock", "Peacock", "🦚", 1600], ["flamingo", "Flamingo", "🦩", 1400],
    ["dragon", "Golden dragon", "🐉", EX], ["unicorn", "Unicorn", "🦄", EX],
    ["horse", "Horse", "🐴", 3000], ["racehorse", "Racehorse", "🐎", 6000], ["pony", "Pink pony", "🐴", 2500], ["pegasus", "Pegasus", "🪽", EX], ["griffin", "Griffin", "🦅", EX], ["phoenix", "Phoenix", "🐦‍🔥", EX],
    ["eagle", "Giant eagle", "🦅", 4000], ["icedragon", "Ice dragon", "🐲", EX], ["shadowdragon", "Shadow dragon", "🐲", EX], ["firedragon", "Fire dragon", "🐲", EX], ["raccoon", "Raccoon", "🦝", 700], ["pig", "Piglet", "🐷", 400],
    ["cow", "Cow", "🐮", 900], ["sheep", "Sheep", "🐑", 500], ["goat", "Goat", "🐐", 500], ["deer", "Deer", "🦌", 1500], ["camel", "Camel", "🐪", 2500], ["zebra", "Zebra", "🦓", 3000], ["rhino", "Rhino", "🦏", 4500],
    ["hippo", "Hippo", "🦛", 4000], ["mammoth", "Woolly mammoth", "🦣", EX], ["leopard", "Leopard", "🐆", 3500], ["blackcat", "Black cat", "🐈‍⬛", 400], ["poodle", "Poodle", "🐩", 600], ["retriever", "Golden retriever", "🦮", 700],
    ["husky", "Husky", "🐕", 2500], ["bison", "Bison", "🦬", 3500], ["croc", "Crocodile", "🐊", 4000], ["gorilla", "Gorilla", "🦍", 1500], ["kangaroo", "Kangaroo", "🦘", 1400], ["mouse", "Mouse", "🐭", 200],
    ["squirrel", "Squirrel", "🐿️", 300], ["beaver", "Beaver", "🦫", 600], ["capybara", "Capybara", "🦫", 800], ["bat", "Bat", "🦇", 500], ["duck", "Duck", "🦆", 300], ["swan", "Swan", "🦢", 900], ["whale", "Blue whale", "🐋", EX],
    ["seal", "Seal", "🦭", 900], ["crab", "Crab", "🦀", 400], ["bee", "Bumblebee", "🐝", 250], ["snake", "Snake", "🐍", 700], ["longneck", "Long-neck dino", "🦕", EX], ["trex", "T-rex", "🦖", 9000], ["stego", "Spiky dino", "🦕", 7000],
    ["slime", "Slime", "🟢", 300], ["cyberdog", "Cyber dog", "🤖", 3000],
    ["cheetah", "Cheetah", "🐆", 4000], ["jaguar", "Jaguar", "🐆", 4500], ["panther", "Black panther", "🐈‍⬛", 5000], ["liger", "Liger", "🦁", 6000], ["sabertooth", "Sabertooth cat", "🐯", 8000], ["moose", "Moose", "🫎", 4000], ["reindeer", "Reindeer", "🦌", 3500], ["alpaca", "Alpaca", "🦙", 3000], ["yak", "Yak", "🐃", 3500], ["buffalo", "Buffalo", "🐃", 3500], ["bull", "Bull", "🐂", 3000], ["donkey", "Donkey", "🫏", 2500], ["mustang", "Wild mustang", "🐎", 4500], ["okapi", "Okapi", "🦓", 4000], ["gazelle", "Gazelle", "🦌", 900], ["lynx", "Lynx", "🐈", 900], ["hyena", "Hyena", "🐕", 800], ["coyote", "Coyote", "🐺", 700], ["boar", "Wild boar", "🐗", 600], ["badger", "Badger", "🦡", 600], ["skunk", "Skunk", "🦨", 500], ["armadillo", "Armadillo", "🦔", 600], ["anteater", "Anteater", "🐜", 700], ["redpanda", "Red panda", "🦊", 1200], ["tapir", "Tapir", "🐖", 800], ["wombat", "Wombat", "🐻", 700], ["dalmatian", "Dalmatian", "🐕", 600], ["corgi", "Corgi", "🐕", 700], ["pug", "Pug", "🐶", 600], ["shiba", "Shiba", "🐕", 800], ["dachshund", "Sausage dog", "🌭", 600], ["siamese", "Siamese cat", "🐈", 600], ["persian", "Fluffy cat", "🐈", 700], ["lemur", "Lemur", "🐒", 800], ["orangutan", "Orangutan", "🦧", 1200], ["chimp", "Chimpanzee", "🐒", 1000], ["meerkat", "Meerkat", "🐾", 500], ["chinchilla", "Chinchilla", "🐭", 500], ["guineapig", "Guinea pig", "🐹", 400], ["toucan", "Toucan", "🦜", 900], ["crow", "Crow", "🐦‍⬛", 400], ["puffin", "Puffin", "🐧", 700], ["pelican", "Pelican", "🦢", 800], ["rooster", "Rooster", "🐓", 400], ["hummingbird", "Hummingbird", "🐦", 900], ["goose", "Goose", "🪿", 400], ["orca", "Orca", "🐋", 9000], ["narwhal", "Narwhal", "🦄", 10000], ["clownfish", "Clownfish", "🐠", 400], ["pufferfish", "Pufferfish", "🐡", 500], ["goldfish", "Goldfish", "🐟", 300], ["walrus", "Walrus", "🦭", 1500], ["axolotl", "Axolotl", "🦎", 1200], ["tortoise", "Tortoise", "🐢", 600], ["lobster", "Lobster", "🦞", 500]];
  const CHARMS = [["star", "Star", "⭐", 150], ["heart", "Heart", "💖", 150], ["moon", "Moon", "🌙", 200], ["bolt", "Lightning", "⚡", 200], ["rainbow", "Rainbow", "🌈", 250],
    ["clover", "Lucky clover", "🍀", 250], ["cherry", "Cherries", "🍒", 150], ["pizza", "Pizza", "🍕", 150], ["donut", "Doughnut", "🍩", 150], ["icecream", "Ice cream", "🍦", 150],
    ["ball", "Soccer ball", "⚽", 200], ["guitar", "Guitar", "🎸", 300], ["rocket", "Rocket", "🚀", 400], ["planet", "Planet", "🪐", 400], ["fire", "Fire", "🔥", 300],
    ["snow", "Snowflake", "❄️", 200], ["shell", "Shell", "🐚", 200], ["mushroom", "Mushroom", "🍄", 250], ["dice", "Dice", "🎲", 200], ["game", "Game controller", "🎮", 400],
    ["skull", "Skull", "💀", 300], ["alienc", "Alien", "👾", 350], ["paw", "Paw print", "🐾", 200], ["sun", "Sun", "☀️", 200], ["trophy", "Trophy", "🏆", 600],
    ["medal", "Gold medal", "🥇", 800], ["key", "Old key", "🗝️", 300], ["bell", "Bell", "🔔", 200],
    ["crown", "Royal crown", "👑", EX], ["gem", "Giant gem", "💎", EX]];
  const EFFECTS = [["classic", "Neon classic", ["#2ef2ff", "#ff3df2", "#5dff9e", "#ffd23d", "#8a7dff"], "sq", 0],
    ["confetti", "Party confetti", ["#ff3b4e", "#ffd23d", "#3fd16b", "#2e6cff", "#ff7a1a"], "sq", 300], ["hearts", "Hearts", ["#ff3df2", "#ff9ac8", "#ff3b4e"], "♥", 500],
    ["stars", "Stars", ["#ffd23d", "#fff6a8", "#fff"], "★", 500], ["bubbles", "Bubbles", ["#bff8ff", "#2ef2ff", "#ffffff"], "o", 400], ["fire", "Fire sparks", ["#ff2a00", "#ff7a1a", "#ffd23d"], "o", 600],
    ["ice", "Snowfall", ["#ffffff", "#bff8ff", "#8ad8ff"], "❄", 600], ["toxic", "Slime", ["#b6ff3d", "#5dff9e", "#3dff6a"], "o", 500], ["music", "Music notes", ["#2ef2ff", "#ff3df2", "#ffd23d"], "♪", 700],
    ["money", "Coin shower", ["#ffd23d", "#e0b020", "#fff3b0"], "o", 900], ["pixel", "Pixel blast", ["#ff3df2", "#2ef2ff", "#5dff9e", "#ffd23d"], "sq", 400],
    ["galaxy", "Galaxy fireworks", ["#ffd23d", "#ff3df2", "#2ef2ff", "#ffffff", "#8a7dff"], "★", EX], ["rainbowfx", "Rainbow explosion", ["#ff3b4e", "#ff7a1a", "#ffd23d", "#3fd16b", "#2ef2ff", "#8a7dff"], "♥", EX]];
  const TITLES = ["Rookie Packer:100", "Snack Smuggler:200", "Sock Wrangler:200", "Zip Master:300", "Tetris Brain:400", "Space Saver:400", "Globe Trotter:500",
    "Neat Freak:300", "Trip Boss:600", "Bag Wizard:800", "Suitcase Slayer:800", "Pocket Ninja:900", "Road Warrior:700", "Beach Bum:300", "Snow Legend:700",
    "Jungle Explorer:700", "Festival King:900", "Festival Queen:900", "Camp Captain:600", "Puzzle Pro:1000", "Speed Packer:1200", "Never Late:500", "Map Reader:400",
    "World Champion:2500", "Grand Master:3000", "Legend of the Pack:" + EX, "Billionaire Backpacker:" + EX].map(t => { const [n, p] = t.split(":"); return [n.toLowerCase().replace(/\s+/g, "-"), n, +p]; });

  // ---- every shop tab holds 900 things, about 100 of them exclusive ----
  const N = 900;
  const NEON = [["Cyan", 186], ["Magenta", 305], ["Lime", 100], ["Gold", 48], ["Coral", 8], ["Violet", 270], ["Sky", 205], ["Mint", 155], ["Rose", 335], ["Orange", 28],
    ["Teal", 172], ["Blue", 225], ["Pink", 320], ["Green", 130], ["Purple", 285], ["Red", 355], ["Lemon", 58], ["Aqua", 180], ["Indigo", 245], ["Peach", 20],
    ["Ice", 195], ["Ruby", 345], ["Jade", 150], ["Amber", 38], ["Lilac", 290], ["Electric", 215], ["Toxic", 85], ["Sunset", 15], ["Ocean", 200], ["Candy", 315], ["Plasma", 260], ["Laser", 0], ["Frost", 190], ["Spark", 52], ["Venom", 110]];
  const round10 = x => Math.max(10, Math.round(x / 10) * 10);
  // Every ninth new item is an exclusive until a tab has 100.
  function withExclusives(list, baseCount) {
    let ex = list.filter(x => x.price >= EX).length;
    list.forEach((x, i) => { if (i >= baseCount && ex < 100 && (i - baseCount) % 8 === 7 && x.price < EX) { x.price = EX; x.name = "✦ " + x.name; ex++; } });
    return list;
  }
  // Glow variants of a base list: the plain one keeps its old id.
  function glowVariants(base) {
    const out = [];
    for (let v = 0; out.length < N; v++) for (const b of base) {
      if (out.length >= N) break;
      if (v === 0) { out.push({ ...b }); continue; }
      const [cn, hue] = NEON[(v - 1) % NEON.length];
      out.push({ ...b, id: `${b.id}~${v}`, name: `${cn} ${b.name}`, hue, price: b.price >= EX ? EX : round10(b.price * (1 + v * 0.12)) });
    }
    return withExclusives(out, base.length);
  }
  const BAG900 = (() => {
    const out = [];
    for (let v = 0; out.length < N; v++) for (const b of BAGS) {
      if (out.length >= N) break;
      if (v === 0) { out.push(b); continue; }
      const [cn, hue] = NEON[(v - 1) % NEON.length];
      out.push({ ...b, id: `${b.id}~${v}`, name: `${cn} ${b.name}`, h1: hue, h2: (hue + 60) % 360, bg: `linear-gradient(${col(hue, .22)},${col((hue + 60) % 360, .12)}),${b.bg}`,
        price: b.price >= EX ? EX : round10(b.price * (1 + v * 0.1)) });
    }
    return withExclusives(out, BAGS.length);
  })();
  STYLES.forEach((x, i) => { if (i % 9 === 8) { x.price = EX; x.name = "✦ " + x.name; } });

  // Win effects: 5 motions × 8 shapes × colour palettes.
  const SHAPES8 = [["Pixel", "sq"], ["Orb", "o"], ["Star", "★"], ["Heart", "♥"], ["Snow", "❄"], ["Note", "♪"], ["Sparkle", "✦"], ["Gem", "◆"]];
  const MOTIONS = [["blast", "Blast"], ["fountain", "Fountain"], ["rain", "Rain"], ["spiral", "Spiral"], ["ring", "Ring"]];
  const EFF900 = (() => {
    const out = EFFECTS.map(([id, name, cols, shape, price]) => ({ id, name, cols, shape, price, motion: "blast" }));
    const base = out.length;
    for (let p = 0; out.length < N; p++) for (const [mid, mn] of MOTIONS) for (const [sn, sh] of SHAPES8) {
      if (out.length >= N) break;
      const [cn, h] = NEON[p % NEON.length];
      out.push({ id: `fx-${mid}-${sh === "sq" ? "sq" : sh === "o" ? "o" : sn.toLowerCase()}-${p}`, name: `${cn} ${sn.toLowerCase()} ${mn.toLowerCase()}`, shape: sh, motion: mid,
        cols: [`hsl(${h} 100% 60%)`, `hsl(${(h + 40) % 360} 100% 65%)`, `hsl(${(h + 320) % 360} 100% 60%)`, "#ffffff"], price: round10(200 + p * 25 + sn.length * 10) });
    }
    return withExclusives(out, base);
  })();
  // Titles: the originals plus adjective + noun.
  const ADJ = ["Neon", "Cosmic", "Turbo", "Mega", "Ultra", "Hyper", "Pixel", "Golden", "Crystal", "Shadow", "Thunder", "Rocket", "Galaxy", "Laser", "Electric",
    "Legendary", "Epic", "Mystic", "Atomic", "Royal", "Super", "Quantum", "Frosty", "Blazing", "Lucky", "Secret", "Cyber", "Wild", "Sonic", "Stellar"];
  const NOUN = ["Packer", "Explorer", "Traveller", "Champion", "Wizard", "Ninja", "Captain", "Pilot", "Genius", "Legend", "Hero", "Master", "Ranger", "Voyager", "Boss",
    "Dragon", "Tiger", "Falcon", "Panda", "Phoenix", "Knight", "Robot", "Astronaut", "Pirate", "Detective", "Inventor", "Rockstar", "Speedster", "Builder", "Collector"];
  const TITLE900 = (() => {
    const out = TITLES.map(([id, name, price]) => ({ id, name, price })), seen = new Set(out.map(x => x.name));
    for (let i = 0; out.length < N && i < ADJ.length * NOUN.length; i++) {
      const name = `${ADJ[i % ADJ.length]} ${NOUN[Math.floor(i / ADJ.length)]}`;
      if (!seen.has(name)) out.push({ id: name.toLowerCase().replace(/\s+/g, "-"), name, price: round10(150 + (i % 37) * 40) });
    }
    return withExclusives(out, TITLES.length);
  })();

  // Backgrounds: 30 scenes × 30 colourways, painted behind the whole game.
  const SCENES = [
    ["Nebula", (a, b) => `radial-gradient(50% 40% at 25% 30%,${col(a, .35)},transparent 70%),radial-gradient(45% 40% at 75% 70%,${col(b, .35)},transparent 70%),#05030f`],
    ["Grid horizon", (a, b) => `linear-gradient(transparent 0 58%,${col(a, .6)} 58% 58.3%,transparent 58.3%),repeating-linear-gradient(90deg,${col(a, .16)} 0 1px,transparent 1px 64px),linear-gradient(#05030f 0 58%,${col(b, .25)})`],
    ["Aurora", (a, b) => `linear-gradient(160deg,${col(a, .3)},transparent 35%,${col(b, .3)} 65%,transparent),#030a14`, 1],
    ["Starfield", (a) => `radial-gradient(1.5px 1.5px at 20px 30px,#fff,transparent) 0 0/120px 120px,radial-gradient(1px 1px at 80px 90px,${col(a, 1)},transparent) 0 0/120px 120px,radial-gradient(1px 1px at 50px 60px,#fff,transparent) 0 0/90px 90px,#02030a`],
    ["Sunset bands", (a, b) => `linear-gradient(180deg,${col(b, .35)},${col(a, .3)} 55%,#06040f)`],
    ["Checker", (a) => `repeating-conic-gradient(${col(a, .12)} 0 25%,transparent 0 50%) 0 0/80px 80px,#050816`],
    ["Stripes", (a, b) => `repeating-linear-gradient(45deg,${col(a, .14)} 0 30px,${col(b, .07)} 30px 60px),#050816`, 1],
    ["Polka", (a, b) => `radial-gradient(${col(a, .25)} 10px,transparent 11px) 0 0/60px 60px,radial-gradient(${col(b, .2)} 6px,transparent 7px) 30px 30px/60px 60px,#050816`],
    ["Rings", (a) => `repeating-radial-gradient(circle at 50% 50%,${col(a, .15)} 0 3px,transparent 3px 40px),#050816`],
    ["Sunburst", (a, b) => `repeating-conic-gradient(from 0deg at 50% 100%,${col(a, .14)} 0 5deg,${col(b, .05)} 5deg 15deg),#050816`],
    ["Waves", (a, b) => `radial-gradient(circle at 50% 0,transparent 20px,${col(a, .2)} 21px 24px,transparent 25px) 0 0/60px 30px,linear-gradient(#050816,${col(b, .2)})`, 1],
    ["Plaid", (a, b) => `repeating-linear-gradient(0deg,${col(a, .12)} 0 20px,transparent 20px 70px),repeating-linear-gradient(90deg,${col(b, .12)} 0 20px,transparent 20px 70px),#050816`],
    ["Diamonds", (a, b) => `repeating-linear-gradient(45deg,${col(a, .14)} 0 2px,transparent 2px 50px),repeating-linear-gradient(-45deg,${col(b, .14)} 0 2px,transparent 2px 50px),#050816`],
    ["Bubbles", (a, b) => `radial-gradient(circle at 20% 80%,${col(a, .2)} 0 60px,transparent 61px),radial-gradient(circle at 70% 30%,${col(b, .18)} 0 90px,transparent 91px),radial-gradient(circle at 85% 85%,${col(a, .15)} 0 40px,transparent 41px),#050816`],
    ["Lava lamp", (a, b) => `radial-gradient(30% 25% at 30% 70%,${col(a, .45)},transparent),radial-gradient(25% 30% at 70% 30%,${col(b, .45)},transparent),#0a0410`, 1],
    ["Circuit", (a) => `radial-gradient(${col(a, .5)} 2px,transparent 3px) 0 0/50px 50px,linear-gradient(${col(a, .12)} 1px,transparent 1px) 0 0/50px 50px,linear-gradient(90deg,${col(a, .12)} 1px,transparent 1px) 0 0/50px 50px,#020c08`],
    ["Code rain", (a) => `repeating-linear-gradient(180deg,${col(a, .25)} 0 8px,transparent 8px 22px),repeating-linear-gradient(90deg,#000 0 14px,transparent 14px 20px),#010a04`, 1],
    ["Spotlights", (a, b) => `conic-gradient(from 160deg at 20% 0,transparent 0 10deg,${col(a, .2)} 10deg 30deg,transparent 30deg),conic-gradient(from 170deg at 80% 0,transparent 0 10deg,${col(b, .2)} 10deg 30deg,transparent 30deg),#05030f`],
    ["Prism", (a, b) => `conic-gradient(from 0deg at 50% 50%,${col(a, .2)},${col(b, .2)},${col((a + 120) % 360, .2)},${col(a, .2)}),#05030f`, 1],
    ["Deep ocean", (a, b) => `linear-gradient(180deg,${col(a, .3)},${col(b, .15)} 40%,#01040c)`],
    ["Clouds", (a, b) => `radial-gradient(20% 12% at 20% 30%,${col(a, .25)},transparent),radial-gradient(25% 14% at 70% 20%,${col(b, .25)},transparent),radial-gradient(22% 12% at 50% 70%,${col(a, .2)},transparent),#060a18`, 1],
    ["Confetti", (a, b) => `radial-gradient(${col(a, .6)} 2px,transparent 3px) 0 0/47px 53px,radial-gradient(${col(b, .6)} 2px,transparent 3px) 20px 10px/61px 41px,radial-gradient(#fff 1.5px,transparent 2px) 10px 30px/37px 59px,#050816`],
    ["Tiles", (a, b) => `linear-gradient(90deg,#050816 4px,transparent 4px) 0 0/80px 80px,linear-gradient(#050816 4px,transparent 4px) 0 0/80px 80px,linear-gradient(135deg,${col(a, .2)},${col(b, .2)})`],
    ["Zigzag", (a) => `linear-gradient(135deg,${col(a, .16)} 25%,transparent 25%) -30px 0/60px 60px,linear-gradient(225deg,${col(a, .16)} 25%,transparent 25%) -30px 0/60px 60px,#050816`],
    ["Galaxy swirl", (a, b) => `conic-gradient(from 90deg at 60% 40%,${col(a, .3)},transparent 25%,${col(b, .3)} 50%,transparent 75%,${col(a, .3)}),#03020a`, 1],
    ["Neon frame", (a, b) => `linear-gradient(90deg,${col(a, .5)} 0 4px,transparent 4px calc(100% - 4px),${col(b, .5)} 0),linear-gradient(${col(a, .5)} 0 4px,transparent 4px calc(100% - 4px),${col(b, .5)} 0),#050816`],
    ["Fog", (a, b) => `linear-gradient(180deg,#050816,${col(a, .15)} 50%,${col(b, .3)})`, 1],
    ["Glow", (a) => `radial-gradient(60% 60% at 50% 50%,${col(a, .3)},transparent),#03030a`],
    ["Laser show", (a, b) => `repeating-conic-gradient(from 0deg at 50% 110%,${col(a, .25)} 0 1deg,transparent 1deg 12deg),linear-gradient(transparent 60%,${col(b, .2)}),#03030a`, 1],
    ["Mountains", (a, b) => `linear-gradient(160deg,transparent 60%,${col(a, .25)} 60%) 0 100%/50% 50% repeat-x,linear-gradient(200deg,transparent 60%,${col(a, .25)} 60%) 0 100%/50% 50% repeat-x,linear-gradient(${col(b, .2)},#050816 70%)`]
  ];
  const SCENE900 = (() => {
    const out = [{ id: "none", name: "Default night", price: 0, bg: "", flow: false }];
    for (let p = 0; out.length < N; p++) SCENES.forEach(([sn, fn, flow], si) => {
      if (out.length >= N) return;
      const [cn, h] = NEON[p % NEON.length];
      out.push({ id: `sc-${si}-${p}`, name: `${cn} ${sn.toLowerCase()}`, bg: fn(h, (h + 70) % 360), flow: !!flow, price: round10(150 + si * 20 + p * 30) });
    });
    return withExclusives(out, 1);
  })();

  // Music: 12 moods × 15 sounds × 5 grooves = 900 tracks, all made live in the browser.
  const MOODS = [["Chill", [0, 3, 5, 7, 10], 57, 84], ["Happy", [0, 2, 4, 7, 9], 60, 112], ["Epic", [0, 2, 3, 5, 7, 8, 10], 50, 96], ["Space", [0, 2, 4, 6, 7, 9, 11], 62, 72],
    ["Retro", [0, 2, 4, 5, 7, 9, 11], 60, 128], ["Spooky", [0, 1, 3, 5, 6, 8, 10], 52, 90], ["Tropical", [0, 2, 4, 7, 9], 64, 104], ["Dreamy", [0, 4, 7, 11, 14], 60, 70],
    ["Funky", [0, 3, 5, 6, 7, 10], 55, 116], ["Arcade", [0, 4, 7, 12], 64, 140], ["Calm", [0, 2, 4, 7, 9], 57, 64], ["Hype", [0, 3, 5, 7, 10], 52, 150]];
  const SOUNDS = [["synth", "sawtooth", 1800], ["chiptune", "square", 3000], ["glass", "sine", 8000], ["bell", "triangle", 6000], ["pluck", "triangle", 2400],
    ["organ", "square", 1200], ["flute", "sine", 3000], ["bass", "sawtooth", 900], ["laser", "sawtooth", 4000], ["marimba", "sine", 2000],
    ["pad", "triangle", 1000], ["neon lead", "square", 2200], ["music box", "sine", 5000], ["wobble", "sawtooth", 600], ["crystal", "triangle", 9000]];
  const GROOVES = [["steady", 0.7, 1, 0], ["bouncy", 0.55, 1, 1], ["sparse", 0.35, 1, 0], ["busy", 0.9, 1, 1], ["floaty", 0.45, 0, 0]];
  const MUSIC900 = (() => {
    const out = [{ id: "none", name: "No music", price: 0 }];
    let i = 0;
    for (const g in GROOVES) for (const m in MOODS) for (const sd in SOUNDS) {
      if (out.length >= N) break;
      out.push({ id: `m-${m}-${sd}-${g}`, m: +m, sd: +sd, g: +g, name: `${MOODS[m][0]} ${SOUNDS[sd][0]} (${GROOVES[g][0]})`, price: round10(100 + (i++ % 50) * 30) });
    }
    return withExclusives(out, 1);
  })();

  // ---- 🎤 Original songs with real tunes (written for Pack It) ----
  // Each tune: [id, name, bpm, root note, "maj"/"min", tune A, tune B, chords, sound, drums, admin?]
  // Tunes are scale steps, one per eighth note: a number = a note, "." = rest, "-" = hold.
  const SONGS = [
    ["tacos", "🌮 Taco Tuesday Shuffle", 116, 60, "maj", "0 2 4 4 . 4 5 4 2 - 0 2 4 - . .", "5 5 4 2 4 - 2 0 1 2 1 -1 0 - . .", [0, 3, 4, 0], "square", "pop"],
    ["pizza", "🍕 Pizza Party Polka", 140, 62, "maj", "0 . 4 . 2 . 4 . 0 2 4 5 4 - . .", "7 . 5 . 4 . 2 . 3 4 5 4 2 - . .", [0, 4, 0, 4], "square", "march"],
    ["pancake", "🥞 Pancake Flip", 104, 65, "maj", "4 - 2 0 2 4 4 - 5 4 2 - 0 - . .", "2 2 3 4 5 - 4 2 1 - 2 3 2 - . .", [0, 5, 3, 4], "triangle", "chill"],
    ["donut", "🍩 Donut Disco", 122, 57, "min", "0 0 2 . 3 . 2 0 4 - 3 2 0 - . .", "5 . 4 . 3 . 2 . 4 4 3 2 1 - . .", [0, 5, 6, 4], "sawtooth", "four"],
    ["burger", "🍔 Burger Boogie", 126, 60, "maj", "0 2 0 4 . 4 2 4 5 . 4 . 2 - . .", "7 - 5 4 5 - 4 2 4 - 2 0 2 - . .", [0, 3, 0, 4], "square", "pop"],
    ["icecream", "🍦 Ice Cream Truck Jam", 112, 67, "maj", "4 4 5 7 7 5 4 2 0 0 2 4 4 - 2 -", "2 2 4 5 5 4 2 0 -1 -1 0 2 0 - . .", [0, 4, 5, 3], "triangle", "chill"],
    ["noodles", "🍜 Noodle Slurp Song", 98, 62, "min", "0 - 2 3 4 - 3 2 0 - . 0 2 - . .", "4 4 5 . 4 3 2 . 3 2 0 . -1 - . .", [0, 3, 4, 0], "triangle", "chill"],
    ["cookies", "🍪 Cookie Crumble Funk", 108, 55, "min", "0 . 0 3 . 4 . 3 0 . 6 . 5 4 . .", "7 . 6 . 4 . 3 . 4 . 3 . 0 - . .", [0, 3, 0, 4], "sawtooth", "funk"],
    ["banana", "🍌 Banana Split Bounce", 132, 64, "maj", "0 4 2 4 0 4 2 4 5 4 2 0 2 - . .", "5 7 5 4 2 4 2 0 1 2 3 4 4 - . .", [0, 4, 5, 4], "square", "four"],
    ["popcorn", "🍿 Popcorn Popping", 150, 69, "maj", "4 . 4 . 4 . 2 4 5 . 5 . 4 2 0 .", "0 2 4 0 2 4 5 4 2 4 2 0 -1 - . .", [0, 0, 4, 0], "square", "pop"],
    ["roadtrip", "🚗 Summer Road Trip", 118, 62, "maj", "0 - 0 2 4 - 4 5 4 - 2 - 0 - . .", "5 - 5 4 2 - 4 2 1 - . 2 4 - . .", [0, 4, 5, 3], "triangle", "pop"],
    ["anthem", "🎒 The Backpack Anthem", 124, 60, "maj", "4 - 4 5 7 - 5 4 2 - 4 - 0 - . .", "5 - 5 4 5 - 7 - 4 - 2 - 4 - . .", [0, 4, 5, 3], "sawtooth", "pop"],
    ["sunset", "🌅 Sunset Highway", 96, 57, "min", "0 - 2 - 3 - 4 - 3 - 2 - 0 - . .", "4 - 5 - 6 - 7 - 6 4 3 - 2 - . .", [0, 5, 2, 6], "triangle", "chill"],
    ["airport", "✈️ Airport Dance", 128, 65, "maj", "0 2 4 2 0 2 4 7 5 4 2 4 2 - . .", "4 5 7 5 4 5 7 9 7 5 4 2 4 - . .", [0, 3, 4, 4], "square", "four"],
    ["beach", "🏖️ Beach Day Bop", 110, 67, "maj", "2 4 . 4 2 4 . 4 5 4 2 0 2 - . .", "0 2 4 5 4 2 0 -1 0 2 0 -1 0 - . .", [0, 3, 0, 4], "triangle", "funk"],
    ["rainbow", "🌈 Rainbow Skateboard", 136, 60, "maj", "0 4 7 4 2 5 9 5 4 7 11 7 9 - . .", "7 5 4 2 5 4 2 0 2 4 2 0 0 - . .", [0, 3, 4, 0], "sawtooth", "four"],
    ["sleepy", "😴 Sleepy Camp Song", 80, 60, "maj", "4 - 2 - 0 - 2 - 4 - 4 - 4 - . .", "2 - 2 - 2 - . . 4 - 7 - 7 - . .", [0, 4, 0, 4], "sine", "chill"],
    ["robots", "🤖 Robot Packing Party", 120, 55, "min", "0 0 0 3 0 0 4 3 0 0 0 6 5 4 3 .", "7 . 7 . 6 . 6 . 4 . 4 . 3 - . .", [0, 0, 5, 4], "square", "four"],
    ["jungle", "🦜 Jungle Drum Dash", 134, 62, "min", "0 . 3 . 0 3 4 . 3 . 0 . -1 - . .", "4 4 3 4 6 4 3 . 0 3 4 3 0 - . .", [0, 6, 5, 4], "triangle", "funk"],
    ["snowday", "⛄ Snow Day Waltz", 92, 64, "maj", "0 2 4 - 4 - 5 4 2 - 2 - 0 - . .", "7 5 4 - 4 - 2 4 5 - 4 - 2 - . .", [0, 5, 3, 4], "sine", "chill"],
    ["victory", "🏆 Victory Lap", 130, 60, "maj", "0 0 4 4 7 - 7 - 9 7 5 4 7 - . .", "5 5 4 4 2 - 2 - 4 2 0 -1 0 - . .", [0, 3, 4, 0], "sawtooth", "march"],
    ["spacecamp", "🚀 Space Camp", 114, 57, "min", "0 - 4 - 7 - 6 4 3 - 4 - 0 - . .", "3 - 4 - 6 - 7 - 9 7 6 4 3 - . .", [0, 5, 6, 4], "sawtooth", "chill"],
    ["bubbles", "🫧 Bubble Gum Pop", 126, 65, "maj", "4 4 2 0 2 4 . 4 5 5 4 2 4 - . .", "0 0 2 4 5 7 . 7 5 4 2 0 2 - . .", [0, 5, 3, 4], "square", "pop"],
    ["hiking", "🥾 Happy Hiking Tune", 120, 62, "maj", "0 2 4 0 0 2 4 0 4 5 7 - 4 5 7 -", "7 9 7 5 4 - 0 - 7 9 7 5 4 - 0 -", [0, 4, 0, 4], "triangle", "march"],
    // 👑 Epic admin songs (admin shop only)
    ["kraken", "🐙 Kraken Rising", 88, 45, "min", "0 - - . 0 3 . 4 5 - - . 4 3 0 -", "7 - 6 - 5 - 4 - 3 - 4 - 0 - - -", [0, 5, 6, 4], "sawtooth", "epic", 1],
    ["throne", "👑 Throne of the Owner", 100, 48, "min", "0 - 4 - 7 - 7 - 8 - 7 - 4 - 0 -", "3 - 4 - 6 - 7 - 8 7 6 4 7 - - -", [0, 5, 3, 4], "sawtooth", "epic", 1],
    ["dragonfire", "🐲 Dragon Fire March", 120, 50, "min", "0 . 0 . 0 3 4 . 0 . 0 . 6 5 4 .", "7 - 6 - 5 - 4 3 4 - 3 - 0 - - .", [0, 0, 5, 4], "sawtooth", "march", 1],
    ["galaxy", "🌌 Galaxy Overlord", 110, 52, "min", "0 4 7 11 9 7 4 2 0 4 7 9 7 - - .", "5 7 9 7 5 4 2 4 3 4 6 4 0 - - .", [0, 5, 6, 4], "square", "four", 1],
    ["storm", "⛈️ Admin Storm Anthem", 140, 47, "min", "0 0 3 0 4 0 3 0 6 5 4 3 4 - . .", "7 7 6 7 9 7 6 4 3 4 3 0 0 - . .", [0, 3, 5, 4], "sawtooth", "four", 1],
    ["titans", "🗿 Clash of Titans", 92, 43, "min", "0 - - 0 3 - - 3 4 - 5 - 4 - 3 -", "7 - - 7 6 - - 6 4 - 3 - 0 - - -", [0, 6, 5, 4], "sawtooth", "epic", 1],
    ["victoryroyale", "🏰 Royal Castle Victory", 116, 55, "maj", "0 - 4 - 7 - 9 7 11 - 9 - 7 - - .", "9 - 7 - 5 - 4 5 7 - 4 - 0 - - .", [0, 3, 4, 0], "sawtooth", "march", 1],
    ["leviathan", "🌊 Leviathan Deep", 76, 41, "min", "0 - - - 3 - 2 - 0 - - - -1 - - -", "4 - - - 6 - 5 - 4 - 3 - 0 - - -", [0, 5, 3, 4], "sine", "epic", 1],
    ["cyberboss", "🟩 Cyber Boss Battle", 150, 50, "min", "0 0 7 0 6 0 5 0 4 0 3 0 4 5 6 7", "0 3 0 4 0 6 0 7 9 7 6 4 3 - . .", [0, 0, 6, 5], "square", "four", 1],
    ["phoenix", "🔥 Phoenix Reborn", 124, 53, "maj", "0 2 4 7 - 4 7 9 - 7 11 - 9 - 7 -", "12 - 11 9 7 - 9 7 4 - 2 - 0 - - -", [0, 5, 3, 4], "sawtooth", "pop", 1],
    ["goldenhour", "🏆 Golden Crown Parade", 112, 60, "maj", "0 0 4 4 7 7 9 - 7 - 5 5 4 4 2 -", "4 4 5 7 9 - 7 - 5 4 2 0 0 - - -", [0, 3, 4, 0], "square", "march", 1],
    ["finalboss", "💀 The Final Boss", 132, 45, "min", "0 1 0 . 0 1 0 . 3 4 3 . 6 - 4 -", "7 8 7 . 6 7 6 . 4 3 1 . 0 - - -", [0, 1, 5, 4], "sawtooth", "epic", 1]
  ];
  const SONG_ITEMS = SONGS.map(([id, name, bpm, root, sc, a, b, prog, wave, drums, adm], i) => ({ id: `song~${id}`, name, song: { bpm, root, sc, a, b, prog, wave, drums }, price: adm ? 1 : round10(500 + i * 150), ...(adm ? { adminOnly: 1 } : {}) }));
  MUSIC900.splice(1, 0, ...SONG_ITEMS);

  // Moving things: 60 objects × 15 ways of moving, floating behind the game.
  const OBJS = "⭐ 🌟 ✨ 💫 🌙 ☁️ ❄️ 🍂 🍁 🌸 🌼 🌺 🍀 🎈 🎉 💎 💖 💜 💙 💚 💛 🧡 🔥 ⚡ 🌈 🦋 🐟 🐠 🐬 🐳 🪐 🚀 🛸 👾 🎵 🎶 🍕 🍩 🍭 🍬 🍪 🧁 🍓 🍉 ⚽ 🏀 🎾 🎒 ✈️ 🌍 🌴 🐚 🦄 🐉 👻 🎃 🌊 💧 ☀️ 🎮".split(" ");
  const OBJN = "Stars,Big stars,Sparkles,Dizzy stars,Moons,Clouds,Snowflakes,Leaves,Maple leaves,Blossoms,Daisies,Hibiscus,Clovers,Balloons,Party poppers,Gems,Hearts,Purple hearts,Blue hearts,Green hearts,Yellow hearts,Orange hearts,Flames,Lightning,Rainbows,Butterflies,Fish,Tropical fish,Dolphins,Whales,Planets,Rockets,UFOs,Space invaders,Notes,Melodies,Pizza,Doughnuts,Lollipops,Sweets,Cookies,Cupcakes,Strawberries,Watermelon,Soccer balls,Basketballs,Tennis balls,Backpacks,Planes,Globes,Palm trees,Shells,Unicorns,Dragons,Ghosts,Pumpkins,Waves,Raindrops,Suns,Game pads".split(",");
  const MOVES = ["rise", "fall", "drift", "sway", "spin", "float", "twinkle", "orbit", "zigzag", "bounce", "pulse", "diagonal", "swirl", "wave", "dash"];
  const MOVER900 = (() => {
    const out = [{ id: "none", name: "Nothing moving", price: 0 }];
    for (let mv = 0; out.length < N; mv++) OBJS.forEach((em, o) => {
      if (out.length >= N) return;
      out.push({ id: `mv-${o}-${mv}`, em, move: MOVES[mv % MOVES.length], name: `${OBJN[o]} that ${MOVES[mv % MOVES.length]}`, price: round10(120 + o * 15 + mv * 40) });
    });
    return withExclusives(out, 1);
  })();

  const CATS = {
    bags: { tab: "Backpacks", slot: "bag", list: BAG900 },
    styles: { tab: "Patterns", slot: "bag", list: STYLES },
    pets: { tab: "Pets", slot: "pet", list: (() => { const cut = PETS.findIndex(p => p[0] === "cheetah"), toIt = ([id, name, em, price]) => ({ id, name, em, price, sp: id });
      // The first 92 kinds keep exactly the same pets as before, so nobody loses one they own. The new kinds come after.
      const l = glowVariants(PETS.slice(0, cut).map(toIt));
      PETS.slice(cut).forEach(p => { const b = toIt(p); l.push(b); NEON.slice(0, 8).forEach(([cn, hue], v) => l.push({ ...b, id: `${b.id}~${v + 1}`, name: `${cn} ${b.name}`, hue, price: round10(b.price * (1 + (v + 1) * 0.12)) })); });
      return l; })() },
    charms: { tab: "Keychains", slot: "charm", list: glowVariants(CHARMS.map(([id, name, em, price]) => ({ id, name, em, price }))) },
    effects: { tab: "Win effects", slot: "effect", list: EFF900 },
    titles: { tab: "Titles", slot: "title", list: TITLE900 },
    scenes: { tab: "Backgrounds", slot: "scene", list: SCENE900 },
    music: { tab: "Music", slot: "music", list: MUSIC900 },
    movers: { tab: "Moving things", slot: "mover", list: MOVER900 }
  };
  // Every shop tab has 16 collections (Classic + 15 themes) of 900 each.
  const COLL = [["", "Classic", 0], ["lava", "Lava", 15], ["ice", "Ice", 195], ["galaxy", "Galaxy", 275], ["jungle", "Jungle", 120], ["ocean", "Ocean", 215], ["candy", "Candy", 320], ["shadow", "Shadow", 255], ["gold", "Gold", 45], ["neon", "Neon", 300], ["sakura", "Sakura", 340], ["desert", "Desert", 35], ["cyber", "Cyber", 160], ["royal", "Royal", 260], ["toxic", "Toxic", 90], ["sunset", "Sunset", 20]];
  Object.entries(CATS).forEach(([cat, c]) => {
    const base = c.list.slice();
    COLL.slice(1).forEach(([t, tn, h], ti) => base.forEach(x => {
      if (x.id === "none") return;
      const y = { ...x, id: `${x.id}^${t}`, name: `${tn} ${x.name.replace(/^✦ /, "")}`, t, price: x.price >= EX ? EX : round10(x.price * 1.5 + 50) };
      if (x.price >= EX) y.name = "✦ " + y.name;
      const h2 = (h + 40) % 360, dark = t === "shadow" ? "rgba(0,0,0,.45)," : "";
      if (cat === "bags" || cat === "styles") { y.h1 = h; y.h2 = h2; y.bg = `${dark}linear-gradient(160deg,${col(h, .32)},${col(h2, .18)}),${x.bg}`; }
      if (cat === "pets" || cat === "charms" || cat === "movers") y.hue = h;
      if (cat === "effects") y.cols = [`hsl(${h} 100% 60%)`, `hsl(${(h + 25) % 360} 100% 65%)`, `hsl(${(h + 335) % 360} 100% 55%)`, "#ffffff"];
      if (cat === "scenes") y.bg = `${dark}linear-gradient(${col(h, .22)},${col(h2, .08)}),${x.bg}`;
      if (cat === "music") { y.tp = (ti % 9) - 4; y.tm = 0.84 + (ti % 9) * 0.045 + (ti >= 9 ? 0.02 : 0); }
      c.list.push(y);
    }));
  });
  const INDEX = Object.fromEntries(Object.entries(CATS).map(([k, c]) => [k, new Map(c.list.map(x => [x.id, x]))]));
  // ---- Prices run from 1 coin up to 700,000,000,000 coins (game coins, not real money) ----
  const MAXP = 8e11;
  // Exclusive and VIP pets cost 10 to 40 billion. Admin animals go from 1 coin up to 500 trillion.
  const PET_LO = 1e10, PET_HI = 4e10, ADM_PET_HI = 5e14;
  const nicePrice = v => { if (v < 100) return Math.max(1, Math.round(v)); const m = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / m) * m; };
  // Fair prices: what players actually pay. Cheap things stay the same and big prices shrink, so every
  // item can be reached by playing: 10 million → about 22,000 coins, 10 billion → about 150,000, the top → about 500,000.
  const FAIR_K = Math.log(250) / Math.log(4e8);
  const fair = p => !(p > 2000) ? p : nicePrice(2000 * Math.pow(p / 2000, FAIR_K));
  // Every exclusive and VIP thing costs 10 billion to 40 billion coins (the admin's choice).
  const PREM_LO = 1e10, PREM_HI = 4e10;
  // Each item gets its own steady price in that range, from its name tag, so it never changes between visits.
  const premP = (p, id) => { if (p >= PREM_LO && p <= PREM_HI) return p; let h = 2166136261; for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return nicePrice(PREM_LO + (PREM_HI - PREM_LO) * ((h >>> 0) % 1000) / 999); };
  const priceAt = (n, i, lo, hi) => (n > 1 && i >= n - 1) || n === 1 ? hi : nicePrice(lo * Math.pow(hi / lo, n > 1 ? i / (n - 1) : 1));
  function reprice(list, regHi, exLo, exStart = exLo) {
    const reg = list.map((x, i) => [x, i]).filter(([x]) => x.price > 0 && x.price < exLo).sort((a, b) => a[0].price - b[0].price || a[1] - b[1]).map(([x]) => x);
    const ex = list.filter(x => x.price >= exLo);
    reg.forEach((x, i) => (x.price = priceAt(reg.length, i, 1, regHi)));
    ex.forEach((x, i) => (x.price = priceAt(ex.length, i, exStart, MAXP)));
  }
  // ---- 600 more animals, 500 exclusive pets, 500 VIP pets and admin-only things ----
  {
    const pl = CATS.pets.list, emOf = sp => (PETS.find(p => p[0] === PackPets.baseOf(sp)) || ["", "", "🐾"])[2], nameOfBase = sp => (PETS.find(p => p[0] === sp) || ["", sp])[1];
    Object.entries(PackPets.MORPH_NAMES).forEach(([sp, [base, mn]], i) => { const bp = (PETS.find(p => p[0] === base) || [0, 0, 0, 500])[3]; pl.push({ id: sp, sp, name: `${mn} ${nameOfBase(base)}`, em: emOf(sp), price: bp >= EX ? EX : round10(bp * 1.4 + 150 + (i % 9) * 40) }); });
    const MYTH = ["Phoenix", "Celestial", "Void", "Eternal", "Astral", "Inferno", "Glacier", "Thunder", "Nebula", "Titan", "Crystal", "Shadow king", "Sun god", "Moon queen", "Storm", "Galaxy", "Rainbow", "Cyber", "Ancient", "Legendary"];
    const GEMS = [["Diamond", 190], ["Ruby", 350], ["Emerald", 145], ["Sapphire", 220], ["Gold", 45], ["Platinum", 210], ["Amethyst", 275], ["Topaz", 35], ["Opal", 300], ["Onyx", 0], ["Jade", 150], ["Garnet", 355], ["Citrine", 50], ["Aquamarine", 180], ["Moonstone", 220], ["Rose gold", 15], ["Tanzanite", 250], ["Peridot", 85], ["Black diamond", 240], ["Pink diamond", 330]];
    const BASES = PETS.map(p => p[0]);
    for (let i = 0; i < 1100; i++) { const sp = BASES[(i * 7) % BASES.length], m = MYTH[i % MYTH.length]; pl.push({ id: `xp~${i}`, sp, name: `✦ ${m} ${nameOfBase(sp)}`, em: emOf(sp), hue: (i * 47) % 360, price: EX }); }
    for (let i = 0; i < 1100; i++) { const sp = BASES[(i * 11 + 3) % BASES.length], [g, h] = GEMS[i % GEMS.length]; pl.push({ id: `vp~${i}`, sp, vip: 1, name: `💎 ${g} ${nameOfBase(sp)}`, em: emOf(sp), hue: h, price: EX }); }
    Object.entries(CATS).forEach(([cat, c]) => { const base = c.list.filter(x => !x.t && x.id !== "none" && x.id !== "0-0" && !x.vip && !String(x.id).includes("~")); const n = cat === "pets" ? 100 : 50;
      for (let i = 0; i < n && base.length; i++) { const x = base[(i * 13) % base.length]; c.list.push({ ...x, id: `adm~${cat}~${i}`, name: `🛡️ Admin ${x.name.replace(/^✦ /, "")}`, adminOnly: 1, hue: cat === "pets" || cat === "charms" ? (i * 29) % 360 : x.hue, price: 1, t: undefined }); } });
  }
  Object.values(CATS).forEach(c => reprice(c.list, 250000, EX));
  Object.values(CATS).forEach(c => c.list.forEach(x => { if (x.adminOnly) x.price = 1; }));
  { const pl = CATS.pets.list, exP = pl.filter(x => !x.adminOnly && x.price >= EX), adP = pl.filter(x => x.adminOnly);
    exP.forEach((x, i) => { x.price = priceAt(exP.length, i, PET_LO, PET_HI); });
    adP.forEach((x, i) => { x.price = priceAt(adP.length, i, 1, ADM_PET_HI); }); }
  // ---- VIP (owner only): 10 kinds × 60 gems = 600 sections, 600 items each = 360,000, made on demand ----
  const VIP_MATS = [["Diamond", 190, 85], ["Ruby", 350, 55], ["Emerald", 145, 50], ["Sapphire", 220, 55], ["Gold", 45, 55], ["Platinum", 210, 80], ["Amethyst", 275, 60], ["Topaz", 35, 60], ["Opal", 300, 78], ["Pearl", 40, 88],
    ["Onyx", 0, 18], ["Jade", 150, 45], ["Obsidian", 260, 20], ["Rose gold", 15, 70], ["Citrine", 50, 60], ["Aquamarine", 180, 65], ["Garnet", 355, 40], ["Peridot", 85, 55], ["Tanzanite", 250, 55], ["Tourmaline", 330, 60],
    ["Moonstone", 220, 85], ["Sunstone", 25, 60], ["Black diamond", 240, 15], ["Pink diamond", 330, 80], ["Blue diamond", 205, 75], ["Yellow diamond", 55, 75], ["Red diamond", 0, 55], ["Green diamond", 130, 70], ["Crystal", 195, 88], ["Titanium", 200, 60],
    ["Silver", 210, 78], ["Bronze", 28, 45], ["Copper", 20, 50], ["Neon diamond", 180, 60], ["Galaxy diamond", 270, 45], ["Fire opal", 15, 58], ["Ice crystal", 195, 80], ["Lava ruby", 8, 50], ["Royal gold", 48, 50], ["Chrome", 200, 85],
    ["Ivory", 45, 90], ["Coral", 10, 68], ["Lapis", 225, 45], ["Malachite", 155, 40], ["Turquoise", 175, 55], ["Quartz", 320, 88], ["Morganite", 340, 78], ["Alexandrite", 290, 50], ["Spinel", 345, 55], ["Zircon", 190, 70],
    ["Iolite", 240, 55], ["Kunzite", 315, 80], ["Diamond dust", 190, 92], ["Starlight", 230, 80], ["Solar gold", 40, 60], ["Lunar silver", 220, 82], ["Meteor", 20, 40], ["Aurora", 160, 62], ["Prism", 0, 70], ["Infinity", 280, 55],
    ["Rainbow diamond", 300, 75], ["Dragon glass", 120, 40], ["Star sapphire", 230, 65], ["Blood ruby", 352, 38], ["Phoenix gold", 30, 55], ["Void crystal", 265, 30]];
  const VIP_KINDS = [["bags", "Backpacks"], ["styles", "Patterns"], ["pets", "Pets"], ["charms", "Keychains"], ["effects", "Win effects"], ["titles", "Titles"], ["scenes", "Backgrounds"], ["music", "Music"], ["movers", "Moving things"], ["boosts", "Power-up chests"]];
  const VIP_SECTIONS = VIP_KINDS.length * VIP_MATS.length, VIP_EACH = 600;
  const vipBase = {};
  const vipBaseOf = cat => vipBase[cat] || (vipBase[cat] = CATS[cat].list.filter(x => !x.t && x.id !== "none"));
  const gemL = (h, l, a) => `hsl(${h} 100% ${l}% / ${a})`;
  function vipItem(cat, mi, bi) {
    const [mn, h, l] = VIP_MATS[mi], h2 = (h + 30) % 360, legend = bi >= VIP_EACH - 30;
    if (cat === "boosts") {
      const b = BOOSTS[bi % BOOSTS.length], qty = (Math.floor(bi / BOOSTS.length) + 1) * 5;
      return { id: `vip~${cat}~${mi}~${bi}`, vip: 1, chest: b.id, qty, name: `${mn} chest: ${qty} × ${b.name}`, price: nicePrice(1e10 * Math.pow(4, ((mi * 7 + bi * 13) % 100) / 99)), h };
    }
    const base = vipBaseOf(cat), x = base[bi % base.length], lap = Math.floor(bi / base.length);
    const y = { ...x, id: `vip~${cat}~${mi}~${bi}`, vip: 1, t: undefined, name: `💎 ${mn} ${x.name.replace(/^✦ /, "")}${lap ? " II" : ""}`, price: cat === "pets" ? priceAt(VIP_EACH, bi, PET_LO, PET_HI) : priceAt(VIP_EACH, bi, EX, MAXP) };
    const shine = `radial-gradient(circle at 20% 25%,#fff 0 1.5px,transparent 2.5px) 0 0/26px 26px,radial-gradient(circle at 70% 60%,${gemL(h, 92, .9)} 0 1.2px,transparent 2px) 0 0/19px 19px`;
    const gem = `conic-gradient(from ${mi * 6}deg,${gemL(h, l, .55)},${gemL(h2, Math.min(95, l + 20), .35)},${gemL(h, l, .55)},${gemL(h2, Math.min(95, l + 20), .35)},${gemL(h, l, .55)})`;
    if (cat === "bags" || cat === "styles") { y.h1 = h; y.h2 = h2; y.bg = `${shine},${gem},${x.bg}`; y.flow = legend || x.flow; }
    if (cat === "pets" || cat === "charms" || cat === "movers") y.hue = h;
    if (cat === "effects") y.cols = [gemL(h, l, 1), gemL(h2, Math.min(95, l + 15), 1), "#ffd23d", "#ffffff"];
    if (cat === "scenes") { y.bg = `${shine},linear-gradient(${gemL(h, l, .25)},${gemL(h2, l, .1)}),${x.bg || "#05030f"}`; y.flow = legend; }
    if (cat === "music") { y.tp = (mi % 12) - 6; y.tm = 0.8 + (mi % 10) * 0.05; }
    if (cat === "titles") y.name = `💎 ${mn} ${x.name.replace(/^✦ /, "")}${lap ? " II" : ""}`;
    return y;
  }
  const VAULT_A = [["Midnight", 235], ["Phoenix", 18], ["Dragon", 130], ["Aurora", 165], ["Nebula", 285], ["Titan", 205], ["Celestial", 195], ["Inferno", 5], ["Glacier", 190], ["Thunder", 55], ["Mythic", 310], ["Eclipse", 260]];
  const VAULT_B = ["", " Prime", " Ultra", " Omega", " Infinity"];
  const VAULTS = VAULT_B.flatMap((b, bi) => VAULT_A.map(([a, h]) => [`${a}${b}`, (h + bi * 12) % 360, 55 + bi * 6]));
  const VAULT_EACH = 50, VAULT_CATS = Object.keys(CATS);
  function vaultItem(cat, v, i) {
    if (VAULT_CATS[i % VAULT_CATS.length] !== cat) return undefined;
    const [vn, h, l] = VAULTS[v], h2 = (h + 40) % 360, base = vipBaseOf(cat), x = base[(v * 37 + i * 11) % base.length];
    const y = { ...x, id: `xv~${cat}~${v}~${i}`, t: undefined, name: `✦ ${vn} ${x.name.replace(/^✦ /, "")}`, price: cat === "pets" ? priceAt(VAULTS.length * VAULT_EACH, v * VAULT_EACH + i, PET_LO, PET_HI) : priceAt(VAULTS.length * VAULT_EACH, v * VAULT_EACH + i, EX, MAXP) };
    const shine = `radial-gradient(circle at 30% 30%,#fff 0 1.5px,transparent 2.5px) 0 0/22px 22px`;
    if (cat === "bags" || cat === "styles") { y.h1 = h; y.h2 = h2; y.bg = `${shine},conic-gradient(from ${v * 6}deg,${gemL(h, l, .6)},${gemL(h2, l, .35)},${gemL(h, l, .6)}),${x.bg}`; y.flow = true; }
    if (cat === "pets" || cat === "charms" || cat === "movers") y.hue = h;
    if (cat === "effects") y.cols = [gemL(h, l, 1), gemL(h2, l, 1), "#ffffff", "#ffd23d"];
    if (cat === "scenes") { y.bg = `${shine},linear-gradient(${gemL(h, l, .3)},${gemL(h2, l, .12)}),${x.bg || "#05030f"}`; y.flow = true; }
    if (cat === "music") { y.tp = (v % 12) - 6; y.tm = 0.8 + (v % 9) * 0.05; }
    return y;
  }
  const vaultList = v => Array.from({ length: VAULT_EACH }, (_, i) => { const cat = VAULT_CATS[i % VAULT_CATS.length]; return [cat, vaultItem(cat, v, i)]; });
  const vipCache = new Map();
  /* ---------------- 🛒 Admin shop: 600 sections × 600 admin-only things ---------------- */
  const ADM_MATS = ["Obsidian", "Crown", "Inferno", "Abyssal", "Celestial", "Royal", "Thunder", "Phantom", "Cosmic", "Titan", "Molten", "Frostbite", "Venom", "Solar", "Lunar", "Storm", "Dragonscale", "Shadow", "Prism", "Omega"];
  const ADM_CATS = ["pets", "bags", "styles", "charms", "effects", "titles", "scenes", "music", "movers"].filter(c => CATS[c]);
  const ADM_PER = { pets: 160 }, ADM_EACH = 600;
  const admBase = {}, admCache = new Map();
  const admBaseOf = cat => admBase[cat] || (admBase[cat] = CATS[cat].list.filter(x => !x.vip && !x.adminOnly && !String(x.id).includes("~") && x.id !== "none" && x.id !== "0-0" && !x.t));
  const ADM_SECS = []; // [cat, k]
  { const rest = Math.floor((600 - ADM_PER.pets) / (ADM_CATS.length - 1)); ADM_CATS.forEach(c => { const n = c === "pets" ? ADM_PER.pets : rest; for (let k = 0; k < n; k++) ADM_SECS.push([c, k]); }); let k = 0; while (ADM_SECS.length < 600) ADM_SECS.push(["pets", ADM_PER.pets + k++]); }
  function admItem(cat, k, i) {
    const m = ADM_MATS[(k + i) % ADM_MATS.length], hue = (k * 37 + i * 61) % 360, price = cat === "pets" ? priceAt(600, i, 1, ADM_PET_HI) : 1;
    if (cat === "pets") { const AS = Object.keys(PackPets.ADMIN_NAMES), all = PETS.map(p => p[0]);
      const sp = i % 3 === 0 ? all[(k * 13 + i) % all.length] : AS[(k * 7 + i) % AS.length], nm = PackPets.ADMIN_NAMES[sp] || (PETS.find(p => p[0] === sp) || [0, sp])[1];
      return { id: `ax~pets~${k}~${i}`, sp, name: `🛡️ ${m} ${nm}`, em: "🐾", hue, price, adminOnly: 1 }; }
    const b = admBaseOf(cat), x = b[(k * 131 + i * 17) % b.length];
    return { ...x, id: `ax~${cat}~${k}~${i}`, name: `🛡️ ${m} ${String(x.name).replace(/^✦ /, "")}`, hue: x.hue != null ? (x.hue + hue) % 360 : hue, price, adminOnly: 1, t: undefined };
  }
  function admFind(cat, id) {
    if (!id || !String(id).startsWith("ax~")) return undefined;
    if (!admCache.has(id)) { const [, c, k, i] = id.split("~"); admCache.set(id, c === cat && CATS[c] && +i >= 0 && +i < ADM_EACH ? admItem(c, +k, +i) : undefined); }
    return admCache.get(id);
  }
  // ---- 🛒 Admin shop v2: every shop is ONE kind of thing, with 1,000 of it ----
  const ASHOP_EACH = 1000, ASHOP_MAX = 1600;
  const ASHOPS = (() => {
    const out = [], AN = PackPets.ADMIN_NAMES, petName = sp => AN[sp] || (PETS.find(p => p[0] === sp) || [0, sp])[1];
    const plural = n => /(s|sh|ch|x)$/i.test(n) ? n + "es" : /[^aeiou]y$/i.test(n) ? n.slice(0, -1) + "ies" : n + "s";
    out.push({ cat: "pets", name: "🐾 Admin pets (every kind)", all: 1 });
    Object.keys(AN).forEach(sp => out.push({ cat: "pets", sp, name: `🛡️ Admin ${plural(petName(sp)).toLowerCase()}` }));
    PETS.forEach(([sp, nm, em]) => out.push({ cat: "pets", sp, name: `${em} Admin ${plural(nm).toLowerCase()}` }));
    const CAT_N = { bags: ["🎒", "backpacks"], styles: ["🎨", "patterns"], charms: ["🔑", "keychains"], effects: ["🎆", "win effects"], titles: ["🏷️", "titles"], scenes: ["🌄", "backgrounds"], music: ["🎵", "music"], movers: ["✨", "moving things"] };
    const cats = Object.keys(CAT_N).filter(c => CATS[c]);
    cats.forEach(c => out.push({ cat: c, name: `${CAT_N[c][0]} Admin ${CAT_N[c][1]} (every kind)`, all: 1 }));
    // Then one shop for each different thing in each normal shop, taking turns so every shop type gets lots.
    const bases = Object.fromEntries(cats.map(c => { const seen = new Set(); return [c, admBaseOf(c).filter(x => { const k = String(x.name).replace(/^[^A-Za-z]+/, "").toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })]; }));
    const used = new Set();
    for (let i = 0; out.length < ASHOP_MAX; i++) { let added = false; for (const c of cats) { const x = bases[c][i]; if (x && out.length < ASHOP_MAX) { used.add(x); out.push({ cat: c, base: x, name: `${CAT_N[c][0]} Admin ${String(x.name).replace(/^✦ /, "")}` }); added = true; } } if (!added) break; }
    SONG_ITEMS.filter(x => x.adminOnly).forEach(x => out.push({ cat: "music", base: x, name: `🎤 Admin song: ${x.name.replace(/^\S+ /, "")}` }));
    out.push({ cat: "music", songs: 1, name: "🎤 Admin epic songs (all remixes)" });
    // ---- 1,000 more admin shops (added after the others so nothing already bought changes) ----
    const start = out.length, MORE = 3000;
    // every normal-shop thing that did not have its own admin shop yet
    for (let i = 0, go = true; go && out.length < start + MORE; i++) { go = false; for (const c of cats) { const x = bases[c][i]; if (x) { go = true; if (!used.has(x) && out.length < start + MORE) out.push({ cat: c, base: x, name: `${CAT_N[c][0]} Admin ${String(x.name).replace(/^✦ /, "")}` }); } } }
    // admin pets made of one material, and admin pets from one admin world
    ADM_MATS.forEach((m, mi) => out.length < start + MORE && out.push({ cat: "pets", mat: mi, name: `🛡️ ${m} admin pets` }));
    PackPets.ADMIN_WORLDS.forEach(w => out.length < start + MORE && out.push({ cat: "pets", world: w, name: `🌌 Admin pets from ${(PackPets.WORLDS[w] && PackPets.WORLDS[w].name) || w}` }));
    // one material for each shop type
    ADM_MATS.forEach((m, mi) => cats.forEach(c => out.length < start + MORE && out.push({ cat: c, mat: mi, name: `${CAT_N[c][0]} ${m} admin ${CAT_N[c][1]}` })));
    // each admin creature in each material, then each animal in each material, until there are 1,000 more
    const AS = Object.keys(AN), ALL = AS.concat(PETS.map(p => p[0]));
    for (let k = 0; out.length < start + MORE; k++) { const sp = ALL[k % ALL.length], mi = Math.floor(k / ALL.length) % ADM_MATS.length; out.push({ cat: "pets", sp, mat: mi, name: `🛡️ ${ADM_MATS[mi]} admin ${plural(petName(sp)).toLowerCase()}` }); }
    return out;
  })();
  function ashopItem(si, i) {
    const S = ASHOPS[si]; if (!S) return undefined;
    const m = S.mat != null ? ADM_MATS[S.mat] : ADM_MATS[(i + si) % ADM_MATS.length], hue = (si * 47 + i * 37) % 360, AW = PackPets.ADMIN_WORLDS, world = S.world || AW[(i + si) % AW.length];
    if (S.cat === "pets") {
      const AS = Object.keys(PackPets.ADMIN_NAMES), all = PETS.map(p => p[0]).concat(AS);
      const sp = S.sp || all[(si * 13 + i * 7) % all.length], nm = PackPets.ADMIN_NAMES[sp] || (PETS.find(p => p[0] === sp) || [0, sp])[1];
      const tag = ["", " King", " Queen", " Lord", " Titan", " Prime", " X", " Ultra", " Mega", " Omega"][Math.floor(i / ADM_MATS.length) % 10];
      return { id: `az~pets~${si}~${i}`, sp, name: `🛡️ ${m} ${nm}${tag}`, em: "🐾", hue, world, price: priceAt(ASHOP_EACH, i, 1, ADM_PET_HI), adminOnly: 1 };
    }
    const AS2 = SONG_ITEMS.filter(x => x.adminOnly), b = S.songs ? AS2[i % AS2.length] : S.base || admBaseOf(S.cat)[(si * 131 + i * 17) % admBaseOf(S.cat).length];
    if (S.cat === "music" && b.song) { const RM = ["", " (remix)", " (fast)", " (slow)", " (high)", " (deep)", " (turbo)", " (chill)"], r = Math.floor(i / (S.songs ? AS2.length : 1)) % RM.length;
      return { ...b, id: `az~music~${si}~${i}`, name: `🛡️ ${b.name}${RM[r]}${i >= RM.length * (S.songs ? AS2.length : 1) ? " " + (Math.floor(i / (RM.length * (S.songs ? AS2.length : 1))) + 1) : ""}`, tp: [0, 0, 0, 0, 5, -5, 2, -2][r] + (Math.floor(i / 8) % 5) - 2, tm: [1, 1.05, 1.2, 0.85, 1, 0.95, 1.3, 0.8][r], price: 1, adminOnly: 1 }; }
    return { ...b, id: `az~${S.cat}~${si}~${i}`, name: `🛡️ ${m} ${String(b.name).replace(/^✦ /, "")}${i >= ADM_MATS.length ? " " + (Math.floor(i / ADM_MATS.length) + 1) : ""}`, hue: b.hue != null ? (b.hue + hue) % 360 : hue, price: 1, adminOnly: 1, t: undefined };
  }
  const azCache = new Map();
  function azFind(cat, id) {
    if (!id || !String(id).startsWith("az~")) return undefined;
    if (!azCache.has(id)) { const [, c, si, i] = id.split("~"), it = +i >= 0 && +i < ASHOP_EACH ? ashopItem(+si, +i) : undefined; azCache.set(id, it && c === cat && ASHOPS[+si].cat === c ? it : undefined); }
    return azCache.get(id);
  }
  function vipFind(cat, id) {
    if (!id || !(id.startsWith("vip~") || id.startsWith("xv~"))) return undefined;
    const k = cat + "|" + id;
    if (!vipCache.has(k)) { const [pre, c, mi, bi] = id.split("~"); vipCache.set(k, c !== cat ? undefined : pre === "xv" ? (VAULTS[+mi] && +bi >= 0 && +bi < VAULT_EACH ? vaultItem(cat, +mi, +bi) : undefined) : VIP_MATS[+mi] && +bi >= 0 && +bi < VIP_EACH ? vipItem(cat, +mi, +bi) : undefined); }
    return vipCache.get(k);
  }
  // Patterns keep their old save keys; everything else is saved as "category:id".
  const key = (cat, id) => (cat === "styles" || cat === "bags" ? id : `${cat}:${id}`);
  const find = (cat, id) => (INDEX[cat] && INDEX[cat].get(id)) || vipFind(cat, id) || admFind(cat, id) || azFind(cat, id);
  const fxOf = () => find("effects", equip.effect) || CATS.effects.list[0];
  const petSp = it => it.sp || (PETS.find(p => p[2] === it.em) || ["dog"])[0];
  const petPoses = () => LS.get("packit.petPose", {});
  const petKey = it => { const sp = petSp(it), ok = PackPets.poses(sp), want = petPoses()[sp]; return `${sp}:${it.hue != null ? Math.round(it.hue) : ""}:${ok.includes(want) ? want : ok[0]}${it.world ? ":" + it.world : ""}`; };
  const petIcon = (it, size) => PackPets.icon(petSp(it), it.hue != null ? Math.round(it.hue) : null, size);
  function applyGear() {
    applyStyle();
    const pet = equip.pet && find("pets", equip.pet), charm = equip.charm && find("charms", equip.charm), title = equip.title && find("titles", equip.title);
    $("#pet").innerHTML = pet ? petIcon(pet, 64) : ""; $("#pet").hidden = !pet; $("#pet").title = pet ? pet.name : "";
    $("#charm").textContent = charm ? charm.em : ""; $("#charm").hidden = !charm;
    $("#titleTag").textContent = title ? title.name : ""; $("#titleTag").hidden = !title;
    $("#menuPet").innerHTML = pet ? petIcon(pet, 40) : ""; $("#menuPet").hidden = !pet;
    if (profile) { const pk = pet ? petKey(pet) : undefined; if ((profile.avatar || {}).pet !== pk) { profile.avatar = { ...profile.avatar, pet: pk }; if (!pk) delete profile.avatar.pet; saveProfile(); renderProfile(); } }
    const glow = x => x && x.hue != null ? `drop-shadow(0 0 10px hsl(${x.hue} 100% 60%)) drop-shadow(0 0 3px hsl(${x.hue} 100% 70%))` : "";
    $("#pet").style.filter = $("#menuPet").style.filter = glow(pet); $("#charm").style.filter = glow(charm);
    const sc = find("scenes", equip.scene) || SCENE900[0];
    $("#sceneLayer").style.background = sc.bg; $("#sceneLayer").hidden = !sc.bg; $("#sceneLayer").classList.toggle("flow", sc.flow);
    renderMovers();
    playMusic();
  }
  let moverKey = "";
  function renderMovers() {
    const mv = find("movers", equip.mover);
    if ((mv ? mv.id : "") === moverKey) return;
    moverKey = mv ? mv.id : "";
    const box = $("#movers");
    box.innerHTML = "";
    box.style.filter = mv && mv.hue != null ? `drop-shadow(0 0 8px hsl(${mv.hue} 100% 60%))` : "";
    if (!mv || mv.id === "none") return;
    for (let i = 0; i < 16; i++) {
      const el = document.createElement("span");
      el.textContent = mv.em;
      el.className = "mv mv-" + mv.move;
      el.style.left = (i * 6.3 + Math.random() * 5) % 100 + "%";
      el.style.top = Math.random() * 100 + "%";
      el.style.fontSize = 18 + Math.random() * 26 + "px";
      el.style.animationDuration = 6 + Math.random() * 10 + "s";
      el.style.animationDelay = -Math.random() * 14 + "s";
      box.appendChild(el);
    }
  }
  // 🏆 Beat the game: 10 googol coins (10 × 10^100 = a 1 with 101 zeros).
  function showBeat() {
    let ov = $("#beatOv"); if (ov) ov.remove();
    ov = document.createElement("div"); ov.id = "beatOv"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "You beat the game");
    ov.innerHTML = `<div class="beatCard"><div class="beatTrophy">🏆</div><div class="beatBig">YOU BEAT<br>THE GAME!</div><p>You collected <b>10 googol coins</b>: that's a 1 with 101 zeros! Nobody has ever packed that much!</p><div class="comingSoon beatSoon">COMING<br>SOON</div><p class="muted">What happens after you beat the game is coming soon.</p><button class="btn pri" data-beatok="1">🎉 Woohoo!</button></div>`;
    document.body.appendChild(ov); ov.querySelector("[data-beatok]").onclick = () => ov.remove();
    try { sfx.win(); burst(); } catch {}
  }
  function checkBeat() { const BEAT_GOAL = 1e101; if (typeof coins === "number" && coins >= BEAT_GOAL && !LS.get("packit.beat", false)) { LS.set("packit.beat", true); setTimeout(showBeat, 400); } }
  if (window.__packitTest) window.__beat = showBeat;
  function renderCoins() { checkBeat(); document.querySelectorAll(".coinsVal").forEach(e => (e.textContent = coins.toLocaleString()));
    document.querySelectorAll(".gemsVal").forEach(e => (e.textContent = gems.toLocaleString())); document.querySelectorAll(".diaVal").forEach(e => (e.textContent = diamonds.toLocaleString())); }
  function openSwap() {
    let ov = $("#swapOv"); if (!ov) { ov = document.createElement("div"); ov.className = "overlay"; ov.id = "swapOv"; document.body.appendChild(ov); ov.addEventListener("click", e => {
      if (e.target === ov || e.target.closest("[data-swapclose]")) { ov.hidden = true; return; }
      const b = e.target.closest("[data-swap]"); if (!b) return;
      if (b.dataset.swap === "gems" && gems > 0) { const n = gems * GEM_COINS; gems = 0; coins += n; toast(`💱 Swapped your gems for ${n.toLocaleString()} coins`); }
      else if (b.dataset.swap === "dia" && diamonds > 0) { const n = diamonds * DIA_COINS; diamonds = 0; coins += n; toast(`💱 Swapped your diamonds for ${n.toLocaleString()} coins`); }
      else return;
      saveShop(); renderCoins(); playSnd("chaching"); draw(); }); }
    const draw = () => { ov.innerHTML = `<div class="card swapCard" role="dialog" aria-modal="true" aria-labelledby="swapT"><h2 id="swapT">💱 Gems and diamonds</h2>
      <p class="muted">You win these from admin abuse. Swap them for coins whenever you like.</p>
      <div class="swapRow"><span>💎 <b>${gems.toLocaleString()}</b> gems</span><small>1 gem = ${GEM_COINS.toLocaleString()} coins</small><button class="btn ${gems ? "pri" : ""}" data-swap="gems" ${gems ? "" : "disabled"}>Swap for ${(gems * GEM_COINS).toLocaleString()} coins</button></div>
      <div class="swapRow"><span>💠 <b>${diamonds.toLocaleString()}</b> diamonds</span><small>1 diamond = ${DIA_COINS.toLocaleString()} coins</small><button class="btn ${diamonds ? "pri" : ""}" data-swap="dia" ${diamonds ? "" : "disabled"}>Swap for ${(diamonds * DIA_COINS).toLocaleString()} coins</button></div>
      <div class="accBtns"><button class="btn" data-swapclose="1">Close</button></div></div>`; };
    draw(); ov.hidden = false;
  }
  document.addEventListener("click", e => { if (e.target.closest(".gemPill")) openSwap(); });

  /* ---------------- sound ---------------- */
  let actx = null, muted = LS.get("packit.muted", false), musicOff = LS.get("packit.musicOff", false);
  function tone(f, d = 0.08, type = "sine", v = 0.08, f2, delay = 0) {
    if (muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.02);
    } catch {}
  }
  /* ---------------- sound effects for everything that pops up ---------------- */
  function noise(d, type = "lowpass", f = 800, v = 0.1, delay = 0, f2, q = 1) {
    if (muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + delay, len = Math.max(1, Math.floor(actx.sampleRate * d)), buf = actx.createBuffer(1, len, actx.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      const s = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain();
      s.buffer = buf; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.connect(fl).connect(g).connect(actx.destination); s.start(t); s.stop(t + d + 0.02);
    } catch {}
  }
  const SND = {
    chaching: () => { noise(0.12, "highpass", 3000, 0.12); [1318, 1760, 2637].forEach((f, i) => tone(f, 0.5, "sine", 0.08, null, 0.1 + i * 0.06)); tone(4186, 0.35, "triangle", 0.04, null, 0.28); noise(0.25, "bandpass", 6000, 0.05, 0.3, null, 4); },
    coin: () => { tone(1976, 0.08, "square", 0.04); tone(2637, 0.25, "square", 0.04, null, 0.07); },
    poop: () => { for (let k = 0; k < 7; k++) tone(70 + Math.random() * 40, 0.08, "sawtooth", 0.12, 50, k * 0.07); noise(0.5, "lowpass", 220, 0.12, 0); tone(500, 0.18, "sine", 0.12, 110, 0.62); noise(0.12, "lowpass", 600, 0.1, 0.66); },
    rain: () => { noise(1.6, "highpass", 1500, 0.06); for (let k = 0; k < 12; k++) tone(1800 + Math.random() * 1600, 0.03, "sine", 0.03, null, Math.random() * 1.4); },
    snow: () => { [0, .3, .6].forEach(d => tone(2093, 0.6, "sine", 0.03, null, d)); noise(1.2, "highpass", 4000, 0.02); },
    wind: () => noise(1.8, "bandpass", 300, 0.1, 0, 900, 3),
    thunder: () => { noise(0.08, "highpass", 2000, 0.2); noise(2, "lowpass", 400, 0.25, 0.05, 60); },
    fire: () => { noise(1.4, "bandpass", 1200, 0.08, 0, 2500, 2); for (let k = 0; k < 10; k++) noise(0.03, "highpass", 3000, 0.08, Math.random() * 1.3); },
    splash: () => { noise(0.6, "lowpass", 3000, 0.15, 0, 300); tone(300, 0.2, "sine", 0.06, 900, 0.05); },
    quack: () => [0, .25].forEach(d => { tone(600, 0.14, "sawtooth", 0.07, 420, d); noise(0.14, "bandpass", 1100, 0.06, d, null, 5); }),
    cluck: () => [0, .12, .24, .5].forEach((d, i) => tone(i === 3 ? 900 : 700, i === 3 ? 0.3 : 0.07, "square", 0.05, i === 3 ? 1300 : 500, d)),
    bark: () => [0, .3].forEach(d => { tone(420, 0.12, "sawtooth", 0.1, 220, d); noise(0.12, "bandpass", 900, 0.08, d, null, 3); }),
    meow: () => { tone(500, 0.7, "triangle", 0.08, 900); tone(900, 0.4, "sine", 0.04, 600, 0.35); },
    roar: () => { [60, 63, 90].forEach(f => tone(f, 1.4, "sawtooth", 0.1, f * 0.6)); noise(1.4, "lowpass", 600, 0.15, 0, 200); },
    buzz: () => { tone(220, 1.2, "sawtooth", 0.05, 240); tone(226, 1.2, "sawtooth", 0.05, 250); },
    ghost: () => { tone(300, 1.6, "sine", 0.08, 520); tone(304, 1.6, "triangle", 0.04, 500); noise(1.6, "bandpass", 700, 0.03, 0, 1400, 6); },
    robot: () => [0, .1, .2, .3, .4].forEach((d, i) => tone([880, 660, 990, 550, 1320][i], 0.08, "square", 0.05, null, d)),
    alien: () => { tone(700, 1.2, "sine", 0.07, 1400); tone(1400, 1.2, "sine", 0.04, 500); },
    crunch: () => { for (let k = 0; k < 4; k++) noise(0.07, "bandpass", 2500, 0.15, k * 0.12, null, 1.5); },
    boing: () => tone(180, 0.6, "sine", 0.12, 600),
    pop: () => { tone(900, 0.06, "sine", 0.1, 300); noise(0.05, "highpass", 2000, 0.06); },
    magic: () => [0, 1, 2, 3, 4, 5].forEach(i => tone(1046 * Math.pow(1.122, i), 0.25, "sine", 0.05, null, i * 0.05)),
    whoosh: () => noise(0.5, "bandpass", 300, 0.12, 0, 3000, 2),
    party: () => { noise(0.1, "highpass", 2500, 0.2); [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, "triangle", 0.06, null, 0.1 + i * 0.08)); },
    crack: () => { noise(0.05, "highpass", 3000, 0.2); tone(1200, 0.1, "square", 0.04, 300, 0.02); },
    swoosh: () => noise(0.35, "highpass", 1000, 0.1, 0, 6000),
    slurp: () => tone(300, 0.5, "sawtooth", 0.05, 900),
    horn: () => { tone(392, 0.4, "sawtooth", 0.07); tone(523, 0.6, "sawtooth", 0.07, null, 0.35); }
  };
  const EM_SND = [["💩🧻🚽", "poop"], ["🌧️💧☔🌊🐟🐠🐬🐳🐙🦈🐚", "splash"], ["❄️☃️⛄🧊", "snow"], ["🍂🍁🌸🌼🌺🍀🦋🎈🫧☁️", "wind"], ["⚡🌩️⛈️", "thunder"], ["🔥☄️🌋", "fire"], ["🦆", "quack"], ["🐔🐓🐣🥚", "cluck"], ["🐶🐕", "bark"], ["🐱🐈", "meow"],
    ["🦖🐉🐲🦁🐯🐻", "roar"], ["🐝🪳🕷️🦟🐛🐜", "buzz"], ["👻💀☠️🎃🦇", "ghost"], ["🤖", "robot"], ["👽🛸🚀🪐", "alien"], ["🍕🍩🍪🥔🌮🧀🥦🍌🍭🍬🧁🍓🍉", "crunch"], ["⚽🏀🎾", "boing"], ["🤡🎉🎊🥳🪩", "party"],
    ["💎💰🪙💵⭐🌟✨💫👑🎁", "chaching"], ["🐍🐀🧠👀🦷", "slurp"], ["🐸", "boing"], ["🦄🌈", "magic"]];
  function soundFor(em) { const e = String(em || ""); const hit = EM_SND.find(([list]) => [...list].some(c => c.trim() && e.includes(c))); return hit ? hit[1] : "whoosh"; }
  function playSnd(name) { const f = SND[name]; if (f) f(); }
  const sfx = {
    pick: () => tone(520, 0.09, "sine", 0.06, 780),
    snap: () => { tone(880, 0.06, "triangle", 0.08); tone(1320, 0.08, "sine", 0.05, null, 0.04); },
    drop: () => tone(420, 0.1, "sine", 0.05, 260),
    rotate: () => tone(660, 0.07, "triangle", 0.05, 990),
    bad: () => tone(170, 0.18, "sawtooth", 0.04, 120),
    hint: () => [660, 880, 1100].forEach((f, i) => tone(f, 0.12, "sine", 0.05, null, i * 0.06)),
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, "triangle", 0.07, null, i * 0.09))
  };

  /* ---------------- background music ---------------- */
  let musicTimer = null, musicId = "", step = 0, nextT = 0, previewUntil = 0;
  function trackOf(id) { return find("music", id); }
  // Plays one of the original songs: a real tune with chords, bass and drums.
  let noiseBuf = null;
  function playSong(tr) {
    const S = tr.song, scale = S.sc === "min" ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const deg = d => Math.floor(d / 7) * 12 + scale[((d % 7) + 7) % 7];
    const parse = str => { const out = []; str.trim().split(/\s+/).forEach(t => out.push(t === "." ? null : t === "-" ? "-" : +t)); return out; };
    const A = parse(S.a), B = parse(S.b), Aend = A.slice(0, A.length - 4).concat([0, "-", null, null]);
    const tune = [...A, ...A, ...B, ...Aend]; // 8 bars, one note per eighth
    const root = S.root + (tr.tp || 0), bpm = S.bpm * (tr.tm || 1), eighth = 60 / bpm / 2;
    const hz = n => 440 * Math.pow(2, (n - 69) / 12);
    if (!noiseBuf) { noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.3, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const tone = (f, t, d, type, v, cut = 4000) => { const o = actx.createOscillator(), g = actx.createGain(), fl = actx.createBiquadFilter(); o.type = type; o.frequency.value = f; fl.type = "lowpass"; fl.frequency.value = cut; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(fl).connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.05); };
    const kick = t => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.25); };
    const noise = (t, d, v, f) => { const s = actx.createBufferSource(), g = actx.createGain(), fl = actx.createBiquadFilter(); s.buffer = noiseBuf; fl.type = "highpass"; fl.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl).connect(g).connect(actx.destination); s.start(t); s.stop(t + d + 0.02); };
    const snare = t => { noise(t, 0.14, 0.12, 1200); tone(190, t, 0.08, "triangle", 0.05); }, hat = (t, v = 0.03) => noise(t, 0.04, v, 7000);
    let k = 0;
    musicTimer = setInterval(() => {
      if (muted || (previewUntil && Date.now() > previewUntil)) { stopMusic(); previewUntil = 0; playMusic(); return; }
      while (nextT < actx.currentTime + 0.25) {
        const i = k % tune.length, n = tune[i], bar = Math.floor(i / 8), beat = i % 8, chord = S.prog[Math.floor(bar / 2) % S.prog.length];
        if (n != null && n !== "-") { let len = 1; while (tune[(i + len) % tune.length] === "-" && len < 8) len++; tone(hz(root + 12 + deg(n)), nextT, eighth * len * 0.95, S.wave, 0.05, 3000); tone(hz(root + 24 + deg(n)), nextT, eighth * len * 0.6, "sine", 0.012); }
        if (beat % 2 === 0) tone(hz(root - 12 + deg(chord)), nextT, eighth * 1.8, "triangle", 0.07, 700);
        if (beat === 0) { [0, 2, 4].forEach(x => tone(hz(root + deg(chord + x)), nextT, eighth * 7.5, "sine", 0.018, 1500)); }
        const dr = S.drums;
        if (dr === "four") { if (beat % 2 === 0) kick(nextT); if (beat === 2 || beat === 6) snare(nextT); hat(nextT, beat % 2 ? 0.04 : 0.02); }
        else if (dr === "pop") { if (beat === 0 || beat === 5) kick(nextT); if (beat === 2 || beat === 6) snare(nextT); hat(nextT); }
        else if (dr === "march") { if (beat % 4 === 0) kick(nextT); if (beat % 2 === 1 || beat === 7) snare(nextT); }
        else if (dr === "funk") { if (beat === 0 || beat === 3 || beat === 5) kick(nextT); if (beat === 2 || beat === 6) snare(nextT); if (beat % 2) hat(nextT, 0.035); }
        else if (dr === "epic") { if (beat === 0 || beat === 3 || beat === 4) kick(nextT); if (beat === 6) snare(nextT); if (bar % 2 === 1 && beat >= 6) snare(nextT + eighth / 2); }
        else { if (beat === 0) kick(nextT); if (beat === 4) snare(nextT); if (beat % 2) hat(nextT, 0.015); }
        nextT += eighth; k++;
      }
    }, 90);
  }
  function startTrack(tr) {
    stopMusic();
    if (!tr || tr.id === "none" || muted) return;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch { return; }
    musicId = tr.id; step = 0; nextT = actx.currentTime + 0.1;
    if (tr.song) return playSong(tr);
    const [, scale, root0, bpm0] = MOODS[tr.m], [, wave, cut] = SOUNDS[tr.sd], [, dens, bass, hat] = GROOVES[tr.g];
    const root = root0 + (tr.tp || 0), bpm = bpm0 * (tr.tm || 1);
    const R = E.rng ? E.rng(tr.m * 1000 + tr.sd * 10 + tr.g + (tr.tp || 0) * 7919) : Math.random;
    const mel = Array.from({ length: 64 }, (_, i) => (R() < dens || i % 8 === 0) ? scale[Math.floor(R() * scale.length)] + (R() < 0.2 ? 12 : 0) : null);
    const prog = [0, 5, 3, 4], sixteenth = 60 / bpm / 4;
    const hz = n => 440 * Math.pow(2, (n - 69) / 12);
    function note(f, t, d, type, v, cutoff) {
      const o = actx.createOscillator(), g = actx.createGain(), fl = actx.createBiquadFilter();
      o.type = type; o.frequency.value = f; fl.type = "lowpass"; fl.frequency.value = cutoff;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(fl).connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.05);
    }
    musicTimer = setInterval(() => {
      if (muted || (previewUntil && Date.now() > previewUntil)) { stopMusic(); previewUntil = 0; playMusic(); return; }
      while (nextT < actx.currentTime + 0.25) {
        const i = step % 64, bar = Math.floor(i / 16), deg = mel[i];
        const chordRoot = root + scale[prog[bar] % scale.length];
        if (deg != null) note(hz(root + 12 + deg + (prog[bar] > 3 ? 0 : 0)), nextT, sixteenth * 1.8, wave, 0.035, cut);
        if (bass && i % 4 === 0) note(hz(chordRoot - 12), nextT, sixteenth * 3.5, "triangle", 0.05, 600);
        if (hat && i % 2 === 1) note(9000, nextT, 0.03, "square", 0.006, 12000);
        nextT += sixteenth; step++;
      }
    }, 90);
  }
  function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; musicId = ""; }
  function playMusic() {
    if (previewUntil) return;
    const tr = trackOf(equip.music);
    if (!tr || tr.id === "none" || muted || musicOff) { stopMusic(); return; }
    if (musicId !== tr.id) startTrack(tr);
  }
  function previewTrack(id) { previewUntil = Date.now() + 8000; startTrack(trackOf(id)); }
  // Browsers only allow sound after a tap, so start the music on the first one.
  addEventListener("pointerdown", () => { if (!musicTimer) playMusic(); }, { once: false, passive: true });

  /* ---------------- puzzle generation (worker, with fallback) ---------------- */
  let worker, reqId = 0;
  const pending = {};
  function generate(diff) {
    const seed = (Math.random() * 2 ** 32) >>> 0;
    return new Promise(res => {
      const sync = () => setTimeout(() => res(E.generate(diff, seed) || E.generate(diff, seed + 1)), 20);
      if (worker === undefined) {
        try {
          worker = new Worker("worker.js");
          worker.onmessage = e => { const f = pending[e.data.id]; delete pending[e.data.id]; f && f(e.data.puzzle); };
          worker.onerror = () => { worker = null; Object.keys(pending).forEach(k => { const f = pending[k]; delete pending[k]; f(null); }); };
        } catch { worker = null; }
      }
      if (!worker) return sync();
      const id = ++reqId;
      let done = false;
      pending[id] = p => { if (done) return; done = true; p ? res(p) : sync(); };
      setTimeout(() => pending[id] && pending[id](null), 90000);
      worker.postMessage({ id, diff, seed });
    });
  }

  /* ---------------- state ---------------- */
  let S = null;      // current game
  let cs = 56;       // board cell size (px)
  let nextP = null;  // prefetched next puzzle (promise)

  const items = () => S.puzzle.items;
  const hue = i => Math.round((175 + (i * 360) / items().length) % 360);
  const cellsOf = (i, rot = S.rot[i]) => E.rotate(E.shapeCells(items()[i].shape), rot);
  const absCells = (i, p = S.place[i], rot = S.rot[i]) => cellsOf(i, rot).map(([r, c]) => [p.r + r, p.c + c]);

  function occ(except) {
    const { w, h } = S.puzzle, o = new Array(w * h).fill(-1);
    S.puzzle.blocked.forEach(k => (o[k] = -2));
    items().forEach((_, j) => { if (j !== except && S.place[j]) absCells(j).forEach(([r, c]) => (o[r * w + c] = j)); });
    return o;
  }
  function fits(i, rot, r, c) {
    const { w, h } = S.puzzle, o = occ(i);
    return cellsOf(i, rot).every(([a, b]) => { const y = r + a, x = c + b; return y >= 0 && x >= 0 && y < h && x < w && o[y * w + x] === -1; });
  }
  const snap = () => ({ place: JSON.parse(JSON.stringify(S.place)), rot: S.rot.slice() });
  function pushUndo(s) { S.undo.push(s); if (S.undo.length > 200) S.undo.shift(); }
  const elapsed = () => (S.done ? S.final : (performance.now() - S.t0) / 1000);

  /* ---------------- menu ---------------- */
  function renderMenu() {
    renderCoins(); renderRank();
    $("#tripCount").textContent = `${E.TRIP_TOTAL.toLocaleString()} trips to pack for`;
    renderTrips();
    const sv = LS.get("packit.save", null);
    $("#continue").hidden = !(sv && sv.g && sv.g.puzzle);
    if (sv && sv.g && sv.g.puzzle) $("#continueSub").textContent = `${MODES.find(m => m.id === sv.g.mode).name} · round ${sv.g.round} · ${sv.g.score.toLocaleString()} pts · ${sv.g.puzzle.theme.name}`;
    const lm = MODES.find(m => m.id === LS.get("packit.lastMode", "easy")) || MODES[0], cur = tripOf(pinned);
    $("#playSub").textContent = `${lm.name} · ${cur ? cur.name : "a random trip"}`;
    $("#setupBanner").hidden = !LS.get("packit.needSetup", false);
    $("#modes").innerHTML = MODES.filter(m => !m.endless).map(m => {
      const D = E.roundCfg(m.start), best = LS.get(bestKey(m.id), 0);
      const mini = Array.from({ length: D.w * D.h }, (_, k) => `<i class="${[1, 6, 11, 14, 22, 29].includes(k) ? "x" : ""}"></i>`).join("");
      return `<button class="mode" data-mode="${m.id}" style="--h:${m.hue}"><span class="mini" style="grid-template-columns:repeat(${D.w},9px)">${mini}</span><span><b>${m.name}</b><span>Starts with ${m.start} items${best ? ` · Best ${best.toLocaleString()} pts` : ""}</span></span></button>`;
    }).join("") + (() => {
      const best = LS.get(bestKey("endless"), 0), br = LS.get("packit.bestRound", 0);
      return `<button class="mode wide" data-mode="endless" style="--h:300"><span class="inf">∞</span><span><b>Never-ending</b><span>Beat the clock. Every correct pack adds an item and less time${best ? ` · Best ${best.toLocaleString()} pts, round ${br}` : ""}</span></span></button>`;
    })();
  }
  // Trip picker: search the 70,000 trips (or type any trip at all), pin one, or leave it on random.
  const SHOW = 40;
  let pinned = LS.get("packit.trip", "");
  const esc = t => String(t).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const tripOf = id => !id ? null : id.startsWith("custom:") ? E.customTrip(id.slice(7)) : E.tripById(id);
  if (pinned && !tripOf(pinned)) pinned = "";
  function renderTrips() {
    const q = $("#tripSearch").value.trim().toLowerCase();
    const found = q ? E.searchTrips(q, SHOW) : { total: E.TRIP_TOTAL, list: E.THEMES.slice(0, SHOW) };
    const hits = found.list;
    const chip = (id, label) => `<button type="button" data-trip="${esc(id)}" class="${pinned === id ? "on" : ""}">${esc(label)}</button>`;
    const raw = $("#tripSearch").value.trim().replace(/\s+/g, " ").slice(0, 40);
    const mine = raw ? E.customTrip(raw) : null;
    $("#tripList").innerHTML = chip("", "🎲 Any trip") + (mine ? chip("custom:" + raw, `✨ ${mine.emoji} Pack for ${mine.name}`) : "") +
      (pinned && pinned !== "custom:" + raw && !hits.some(t => t.id === pinned) ? chip(pinned, `${pinned.startsWith("custom:") ? "✨ " : ""}${tripOf(pinned).emoji} ${tripOf(pinned).name}`) : "") +
      hits.map(t => chip(t.id, `${t.emoji} ${t.name}`)).join("");
    const cur = tripOf(pinned);
    $("#tripPick").innerHTML = (cur ? `Packing for <b></b>. ` : `A random trip every round. `) +
      (q ? (found.total ? `${found.total.toLocaleString()} ready-made trip${found.total === 1 ? "" : "s"} match${found.total > SHOW ? `, showing ${SHOW}` : ""}, or tap ✨ to pack for exactly what you typed.` : `Tap ✨ to pack for exactly what you typed.`) : "Tap a trip to always pack for it, or type anywhere at all.");
    if (cur) $("#tripPick b").textContent = cur.name;
  }
  $("#tripSearch").addEventListener("input", renderTrips);
  $("#tripList").addEventListener("click", e => {
    const b = e.target.closest("button[data-trip]");
    if (!b) return;
    pinned = pinned === b.dataset.trip ? "" : b.dataset.trip;
    LS.set("packit.trip", pinned);
    renderTrips();
  });
  const cfgFor = n => {
    const t = S.trip && S.trip.startsWith("custom:") ? E.customTrip(S.trip.slice(7)) : null;
    return { ...E.roundCfg(n), theme: t ? "" : S.trip || "", custom: t || undefined };
  };

  $("#playBig").onclick = () => startMode(LS.get("packit.lastMode", "easy"));
  $("#setupBanner").onclick = () => openSignup();
  $("#finishSetup").onclick = () => { $("#win").hidden = true; openSignup(); };
  // The four menu groups open one at a time.
  document.querySelectorAll("[data-hub]").forEach(b => (b.onclick = () => {
    const id = b.dataset.hub, open = !$("#hub-" + id).hidden;
    document.querySelectorAll(".hubSheet").forEach(x => (x.hidden = true)); document.querySelectorAll("[data-hub]").forEach(x => x.classList.remove("on"));
    if (!open) { $("#hub-" + id).hidden = false; b.classList.add("on"); }
  }));
  $("#continue").onclick = () => { const sv = LS.get("packit.save", null); if (sv && sv.g) { resume(sv.g); toast("Welcome back!"); } };
  $("#modes").addEventListener("click", e => {
    const b = e.target.closest(".mode");
    if (b) startMode(b.dataset.mode);
  });

  function show(id) { $("#menu").hidden = id !== "menu"; $("#game").hidden = id !== "game"; if (id === "game" && !LS.get("packit.tutGame", false)) setTimeout(() => { if (!$("#game").hidden) runTour(GAME_STEPS.slice(0, 4), "packit.tutGame"); }, 1600); }

  async function startMode(mode) {
    const m = MODES.find(x => x.id === mode); LS.set("packit.lastMode", mode);
    S = { mode, round: 1, minN: m.start, score: 0, trip: pinned };
    nextP = null;
    await loadTrip();
  }
  async function loadTrip() {
    $("#win").hidden = true;
    $("#loadMsg").textContent = `Building round ${S.round}: ${S.minN}+ items…`;
    $("#loading").hidden = false;
    let p = nextP && S.nextMin === S.minN ? await nextP : null;
    nextP = null;
    while (!p) p = await generate(cfgFor(S.minN));
    $("#loading").hidden = true;
    Object.assign(S, {
      puzzle: p, place: p.items.map(() => null), rot: p.items.map(() => Math.floor(Math.random() * 4)),
      moves: 0, hints: 1 + extraHints(), hintUsed: false, double: false, t0: performance.now(), done: false, final: 0, undo: [], sel: -1, pts: null, over: false,
      limit: p.items.length * secsPerItem(S.round)
    });
    $("#timeLbl").textContent = isEndless() ? "Time left" : "Time";
    show("game");
    layout();
    prefetch();
  }
  const nextMin = () => Math.min(S.puzzle.items.length + 1, E.MAX_ITEMS);
  function prefetch() {
    S.nextMin = nextMin();
    nextP = generate(cfgFor(S.nextMin));
  }

  /* ---------------- rendering ---------------- */
  function pieceEl(i, size, rot) {
    const cells = cellsOf(i, rot), d = E.dims(cells), has = (r, c) => cells.some(p => p[0] === r && p[1] === c);
    const el = document.createElement("div");
    el.className = "piece" + (S.sel === i ? " sel" : "");
    el.dataset.i = i;
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", items()[i].name);
    el.title = items()[i].name;
    el.style.cssText = `width:${d.w * size}px;height:${d.h * size}px;--hue:${hue(i)};--s:${size}px`;
    const col = `hsl(${hue(i)} 100% 60% / .75)`;
    el.innerHTML = cells.map(([r, c]) => {
      const t = !has(r - 1, c), rr = !has(r, c + 1), b = !has(r + 1, c), l = !has(r, c - 1);
      const cls = [t && "t", rr && "r", b && "b", l && "l", t && l && "tl", t && rr && "tr", b && l && "bl", b && rr && "br"].filter(Boolean).join(" ");
      const sh = [t && `0 -4px 10px -4px ${col}`, rr && `4px 0 10px -4px ${col}`, b && `0 4px 10px -4px ${col}`, l && `-4px 0 10px -4px ${col}`].filter(Boolean).join(",");
      return `<i class="${cls}" style="left:${c * size}px;top:${r * size}px;box-shadow:${sh || "none"}"></i>`;
    }).join("") + artSvg(i, rot);
    return el;
  }

  // The item's drawing, made in its base orientation and turned 90° per rotation step.
  function artSvg(i, rot = S.rot[i]) {
    const it = items()[i], draw = window.PackArt && window.PackArt[it.id];
    if (!draw) return "";
    const base = E.dims(E.shapeCells(it.shape));
    let W = base.w * 100, H = base.h * 100, g = draw();
    for (let k = 0; k < rot % 4; k++) { g = `<g transform="matrix(0 1 -1 0 ${H} 0)">${g}</g>`; [W, H] = [H, W]; }
    return `<svg class="art" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`;
  }

  function layout() {
    const { w, h } = S.puzzle, wrap = $("#bagwrap");
    const narrow = innerWidth <= 860;
    const aw = wrap.clientWidth - 40, ah = narrow ? innerHeight * 0.38 : innerHeight - $(".hud").offsetHeight - 120;
    cs = Math.max(34, Math.min(76, Math.floor(Math.min(aw / (w + 1), ah / (h + 1.4)))));
    document.documentElement.style.setProperty("--cs", cs + "px");
    render();
  }

  function render() {
    const P = S.puzzle, { w, h } = P;
    $("#tripEm").textContent = P.theme.emoji;
    $("#tripName").textContent = P.theme.name;
    $("#tripSub").textContent = `${MODES.find(m => m.id === S.mode).name} · ${w}×${h} bag · ${P.items.length} items`;
    $("#round").textContent = S.round;
    $("#score").textContent = S.score.toLocaleString();
    $("#moves").textContent = S.moves;
    $("#hintsLeft").textContent = S.hints;
    $("#hint").disabled = S.hints <= 0 || S.done;
    $("#undo").disabled = !S.undo.length || S.done;
    $("#rotate").disabled = S.sel < 0 || S.done;
    $("#tag").textContent = P.blocked.length ? "Striped squares are built-in pockets" : "";
    renderBoostBar();

    const grid = $("#grid");
    grid.style.width = w * cs + "px";
    grid.style.height = h * cs + "px";
    const bl = new Set(P.blocked);
    grid.innerHTML = Array.from({ length: w * h }, (_, k) =>
      `<div class="gc${bl.has(k) ? " blk" : ""}" data-k="${k}" style="left:${(k % w) * cs}px;top:${Math.floor(k / w) * cs}px"${bl.has(k) ? ' title="Built-in pocket"' : ""}></div>`).join("") + `<div class="scan"></div>`;
    P.items.forEach((_, i) => {
      const p = S.place[i];
      if (!p) return;
      const el = pieceEl(i, cs);
      el.style.left = p.c * cs + "px";
      el.style.top = p.r * cs + "px";
      grid.append(el);
    });

    const shelf = $("#shelf"), sc = Math.max(24, Math.round(cs * 0.62));
    shelf.innerHTML = "";
    const left = P.items.map((_, i) => i).filter(i => !S.place[i] && !(drag && drag.moved && drag.i === i));
    $("#left").textContent = `${P.items.length - P.items.filter((_, i) => S.place[i]).length} left`;
    if (!left.length) shelf.innerHTML = `<div class="empty">${S.done ? "All packed!" : "Everything's in the bag"}</div>`;
    left.forEach(i => {
      const slot = document.createElement("div");
      slot.className = "slot";
      const pw = document.createElement("div");
      pw.className = "pw";
      pw.append(pieceEl(i, sc));
      const lb = document.createElement("label");
      lb.textContent = P.items[i].name;
      slot.append(pw, lb);
      shelf.append(slot);
    });
  }
  function spin(i) {
    if (reduced) return;
    document.querySelectorAll(`.piece[data-i="${i}"]:not(.ghost)`).forEach(el =>
      el.animate([{ transform: "rotate(-90deg) scale(.9)" }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.2,.8,.3,1.2)" }));
  }
  function flash(i) {
    const el = document.querySelector(`#grid .piece[data-i="${i}"]`);
    if (el) { el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1500); }
  }

  /* ---------------- actions ---------------- */
  function select(i) { S.sel = S.sel === i ? -1 : i; render(); }

  function rotateItem(i) {
    if (S.done || i < 0) return;
    window.__tutRot = (window.__tutRot || 0) + 1;
    const before = snap(), nr = (S.rot[i] + 1) % 4;
    const p = S.place[i];
    if (p) {
      // keep the item's centre where it was; send it back to the shelf if it no longer fits
      const old = absCells(i), oc = old.reduce((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]).map(v => v / old.length);
      const nc = cellsOf(i, nr), ncc = nc.reduce((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]).map(v => v / nc.length);
      const cand = [];
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) cand.push({ r: Math.round(oc[0] - ncc[0]) + dr, c: Math.round(oc[1] - ncc[1]) + dc, d: Math.abs(dr) + Math.abs(dc) });
      cand.sort((a, b) => a.d - b.d);
      const hit = cand.find(q => fits(i, nr, q.r, q.c));
      S.rot[i] = nr;
      S.place[i] = hit ? { r: hit.r, c: hit.c } : null;
      if (!hit) toast("No room to turn it there, so it went back to the shelf");
    } else S.rot[i] = nr;
    pushUndo(before);
    if (p) S.moves++;
    sfx.rotate();
    render();
    spin(i);
    checkWin();
  }

  function undo() {
    if (!S.undo.length || S.done) return;
    window.__tutUndo = (window.__tutUndo || 0) + 1;
    const s = S.undo.pop();
    S.place = s.place; S.rot = s.rot; S.sel = -1;
    sfx.drop();
    render();
  }
  function unpack() {
    if (S.done || S.place.every(p => !p)) return;
    pushUndo(snap());
    S.place = S.place.map(() => null);
    S.moves++;
    sfx.drop();
    render();
  }
  function hint() {
    if (S.done || S.hints <= 0) return;
    window.__tutHint = (window.__tutHint || 0) + 1;
    const { w } = S.puzzle, sol = S.puzzle.solution;
    const key = (i, p, rot) => absCells(i, p, rot).map(([r, c]) => r * w + c).sort((a, b) => a - b).join();
    const wrong = items().map((_, i) => i).filter(i => !S.place[i] || key(i, S.place[i], S.rot[i]) !== key(i, sol[i], sol[i].rot));
    if (!wrong.length) return;
    const i = wrong[0]; // items are sorted biggest first
    pushUndo(snap());
    const target = new Set(absCells(i, sol[i], sol[i].rot).map(([r, c]) => r * w + c));
    items().forEach((_, j) => { if (j !== i && S.place[j] && absCells(j).some(([r, c]) => target.has(r * w + c))) S.place[j] = null; });
    S.place[i] = { r: sol[i].r, c: sol[i].c };
    S.rot[i] = sol[i].rot;
    S.hints--; S.hintUsed = true;
    sfx.hint();
    render();
    flash(i);
    toast(`${items()[i].name} is in its spot. Hint used: −${HINT_COST} points`);
    checkWin();
  }

  // Points for a round: every item packed, a speed bonus against a par time,
  // a bonus for not using the hint (or a cost if you did).
  function scoreRound() {
    const n = items().length, par = isEndless() ? S.limit : n * 15, t = S.final;
    const rows = [
      [`${n} items packed`, n * ITEM_POINTS],
      [isEndless() ? `Time left bonus` : `Speed bonus (par ${fmt(par)})`, Math.max(0, Math.round((par - t) * 10))],
      S.hintUsed ? ["Hint used", -HINT_COST] : ["No hint used", NO_HINT_BONUS]
    ];
    if (S.moves <= n && !S.hintUsed) rows.push(["Perfect pack: no wasted moves", 200]);
    let total = Math.max(0, rows.reduce((a, r) => a + r[1], 0));
    if (S.double) { rows.push(["Double points power-up", total]); total *= 2; }
    if (isEndless() && S.round > 1) {
      const extra = Math.round(total * (multiplier(S.round) - 1));
      rows.push([`Round ${S.round} bonus ×${multiplier(S.round).toFixed(1)}`, extra]);
      total += extra;
    }
    return { rows, total };
  }
  function checkWin() {
    if (S.done || S.place.some(p => !p)) return;
    S.final = elapsed();
    S.done = true;
    S.sel = -1;
    S.pts = scoreRound();
    S.score += S.pts.total;
    S.squares = S.puzzle.w * S.puzzle.h - S.puzzle.blocked.length;
    S.mult = coinMult(); S.coinsWon = S.squares * COIN_RATE[S.mode] * S.mult;
    coins += S.coinsWon; saveShop(); renderCoins();
    S.best = S.score > LS.get(bestKey(S.mode), 0);
    if (S.best) LS.set(bestKey(S.mode), S.score);
    if (isEndless() && S.round > LS.get("packit.bestRound", 0)) LS.set("packit.bestRound", S.round);
    LS.set("packit.stat.win", LS.get("packit.stat.win", 0) + 1);
    postScore();
    render();
    $("#pack").classList.add("won");
    sfx.win();
    burst();
    setTimeout(showWin, reduced ? 200 : 1300);
  }
  function showWin() {
    $("#pack").classList.remove("won");
    $("#winT").textContent = `Round ${S.round} packed ✓`;
    $("#winSub").textContent = `${S.puzzle.theme.emoji} ${S.puzzle.theme.name} is ready to go`;
    $("#perfect").innerHTML = S.best ? `<span class="perfect">New best score for ${MODES.find(m => m.id === S.mode).name}</span>` : "";
    $("#winPts").innerHTML = S.pts.rows.map(([l, v]) => `<li><span>${l}</span><b class="${v < 0 ? "neg" : ""}">${v < 0 ? "−" : "+"}${Math.abs(v)}</b></li>`).join("") +
      `<li class="tot"><span>Round total</span><b>${S.pts.total}</b></li>` +
      `<li class="coin"><span>Coins: ${S.squares} squares × ${COIN_RATE[S.mode]}${S.mult > 1 ? ` × ${S.mult} event` : ""}</span><b>+${S.coinsWon}</b></li>`;
    const stats = [[fmt(S.final), "Time"], [S.moves, "Moves"], [S.score.toLocaleString(), "Total score"]];
    $("#winStats").innerHTML = stats.map(([v, l]) => `<div><span class="num">${v}</span><small>${l}</small></div>`).join("");
    $("#next").textContent = items().length >= E.MAX_ITEMS ? (isEndless() ? `Next round: ${secsPerItem(S.round + 1)}s per item` : "Next round: max size") : `Next round: ${nextMin()}+ items`;
    $("#win").hidden = false;
    $("#finishSetup").hidden = !LS.get("packit.needSetup", false);
    $("#next").focus();
  }
  function gameOver() {
    S.final = S.limit;
    S.done = true; S.over = true; S.sel = -1;
    render();
    sfx.bad();
    const br = LS.get("packit.bestRound", 0), best = LS.get(bestKey("endless"), 0);
    $("#winT").textContent = "Out of time";
    $("#winSub").textContent = `You packed ${S.round - 1} trip${S.round === 2 ? "" : "s"} before the clock ran out`;
    $("#perfect").innerHTML = S.score && S.score >= best ? `<span class="perfect">New best score</span>` : "";
    $("#winPts").innerHTML = "";
    const stats = [[S.round - 1, "Rounds packed"], [S.score.toLocaleString(), "Final score"], [`${best.toLocaleString()}`, `Best (round ${br})`]];
    $("#winStats").innerHTML = stats.map(([v, l]) => `<div><span class="num">${v}</span><small>${l}</small></div>`).join("");
    $("#next").textContent = "Play again";
    $("#win").hidden = false;
    $("#finishSetup").hidden = !LS.get("packit.needSetup", false);
    $("#next").focus();
  }
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  let toastT;
  function toast(msg) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
    t.textContent = msg;
    t.style.opacity = 1;
    clearTimeout(toastT);
    toastT = setTimeout(() => (t.style.opacity = 0), 2200);
  }

  /* ---------------- drag & drop ---------------- */
  let drag = null;
  const grid = $("#grid");

  function onDown(e) {
    const p = e.target.closest(".piece");
    if (!p || p.classList.contains("ghost") || !S || S.done || e.button > 0) return;
    e.preventDefault();
    const i = +p.dataset.i, r = p.getBoundingClientRect(), size = r.width / E.dims(cellsOf(i)).w;
    drag = { i, x0: e.clientX, y0: e.clientY, px: e.clientX, py: e.clientY, fx: (e.clientX - r.left) / size, fy: (e.clientY - r.top) / size, moved: false, before: snap(), from: S.place[i] };
  }
  function startDrag() {
    drag.moved = true;
    S.sel = drag.i;
    S.place[drag.i] = null;
    render();
    makeGhost();
    sfx.pick();
  }
  function makeGhost() {
    drag.el && drag.el.remove();
    drag.el = pieceEl(drag.i, cs);
    drag.el.classList.add("ghost");
    document.body.append(drag.el);
    posGhost();
  }
  function posGhost() {
    drag.el.style.transform = `translate(${drag.px - drag.fx * cs}px,${drag.py - drag.fy * cs}px) scale(1.04)`;
  }
  function target() {
    const g = grid.getBoundingClientRect(), { w, h } = S.puzzle;
    const r = Math.round((drag.py - drag.fy * cs - g.top) / cs), c = Math.round((drag.px - drag.fx * cs - g.left) / cs);
    const d = E.dims(cellsOf(drag.i));
    const near = r > -d.h && c > -d.w && r < h && c < w && drag.px > g.left - cs && drag.px < g.right + cs && drag.py > g.top - cs && drag.py < g.bottom + cs;
    return { r, c, near, ok: near && fits(drag.i, S.rot[drag.i], r, c) };
  }
  function preview() {
    grid.querySelectorAll(".gc.ok,.gc.bad").forEach(x => x.classList.remove("ok", "bad"));
    const t = target();
    if (!t.near) return;
    const { w, h } = S.puzzle;
    cellsOf(drag.i).forEach(([a, b]) => {
      const y = t.r + a, x = t.c + b;
      if (y >= 0 && x >= 0 && y < h && x < w) grid.children[y * w + x].classList.add(t.ok ? "ok" : "bad");
    });
  }
  function onMove(e) {
    if (!drag) return;
    drag.px = e.clientX; drag.py = e.clientY;
    if (!drag.moved) { if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return; startDrag(); }
    posGhost();
    preview();
  }
  let lastTap = null;
  function onUp() {
    if (!drag) return;
    const d = drag;
    if (!d.moved) {
      drag = null;
      // Double tap an item to turn it (for touch screens with no keyboard).
      const now = Date.now();
      if (lastTap && lastTap.i === d.i && now - lastTap.t < 400) { lastTap = null; S.sel = d.i; rotateItem(d.i); return; }
      lastTap = { i: d.i, t: now }; select(d.i); return;
    }
    lastTap = null;
    const t = target();
    d.el.remove();
    drag = null;
    if (t.ok) {
      S.place[d.i] = { r: t.r, c: t.c };
      S.moves++;
      pushUndo(d.before);
      sfx.snap();
    } else if (!t.near) {
      S.place[d.i] = null;
      if (d.from) { S.moves++; pushUndo(d.before); }
      sfx.drop();
    } else {
      // didn't fit: put it back where it came from
      if (d.from) { S.place[d.i] = d.before.place[d.i]; S.rot[d.i] = d.before.rot[d.i]; }
      sfx.bad();
    }
    render();
    checkWin();
  }
  function dragRotate() {
    const h = E.dims(cellsOf(drag.i)).h, { fx, fy } = drag;
    S.rot[drag.i] = (S.rot[drag.i] + 1) % 4;
    drag.fx = h - fy; drag.fy = fx;
    makeGhost();
    if (!reduced) drag.el.animate([{ transform: drag.el.style.transform + " rotate(-90deg)" }, { transform: drag.el.style.transform }], { duration: 160 });
    preview();
    sfx.rotate();
  }

  document.addEventListener("pointerdown", onDown);
  addEventListener("pointermove", onMove);
  addEventListener("pointerup", onUp);
  addEventListener("pointercancel", onUp);
  document.addEventListener("contextmenu", e => {
    if ($("#game").hidden) return;
    const p = e.target.closest(".piece");
    if (drag && drag.moved) { e.preventDefault(); dragRotate(); }
    else if (p) { e.preventDefault(); drag = null; S.sel = +p.dataset.i; rotateItem(+p.dataset.i); }
  });
  addEventListener("keydown", e => {
    if ($("#game").hidden || !S || !$("#shop").hidden || !$("#help").hidden || !$("#profileOv").hidden || !$("#boardOv").hidden || !$("#adminOv").hidden || !$("#codeOv").hidden || !$("#vsOv").hidden || !$("#friendsOv").hidden) return;
    if (e.key === "r" || e.key === "R") {
      if (drag && drag.moved) dragRotate();
      else {
        const f = document.activeElement && document.activeElement.closest && document.activeElement.closest(".piece");
        rotateItem(S.sel >= 0 ? S.sel : f ? +f.dataset.i : -1);
      }
    } else if ((e.key === "z" || e.key === "Z") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo(); }
    else if (e.key === "Escape") { if (!$("#win").hidden) return; S.sel = -1; render(); }
    else if ((e.key === "Enter" || e.key === " ") && document.activeElement.classList.contains("piece")) { e.preventDefault(); select(+document.activeElement.dataset.i); }
  });

  /* ---------------- power-ups in play ---------------- */
  const usable = b => !S.done && (b.id !== "time" || isEndless()) && !(b.id === "double" && S.double);
  function renderBoostBar() {
    const have = BOOSTS.filter(b => (inv[b.id] || 0) > 0);
    $("#boosts").innerHTML = (have.length ? have.map(b => `<button class="btn boost" data-boost="${b.id}" ${usable(b) ? "" : "disabled"} title="${b.desc}"><svg viewBox="0 0 24 24">${ICON[b.id]}</svg><span>${b.name}</span><span class="badge">${inv[b.id]}</span></button>`).join("")
        : `<span class="muted">No power-ups yet. Buy some in the shop.</span>`);
    renderCoins();
  }
  function useBoost(id) {
    const b = BOOSTS.find(x => x.id === id);
    if (!b || !(inv[id] > 0) || !usable(b)) return;
    inv[id]--; saveShop();
    const sol = S.puzzle.solution;
    if (id === "hint") { S.hints++; toast("Extra hint added"); }
    if (id === "rotate") { items().forEach((_, i) => { if (!S.place[i]) S.rot[i] = sol[i].rot; }); toast("Shelf items turned the right way"); }
    if (id === "double") { S.double = true; toast("Double points for this round"); }
    if (id === "time") { S.limit += 30; toast("+30 seconds"); }
    if (id === "skip") { nextP = null; toast("Swapping trip…"); loadTrip(); return; }
    sfx.hint();
    render();
    if (id === "rotate") items().forEach((_, i) => !S.place[i] && spin(i));
    if (id === "xray") {
      const { w } = S.puzzle, g = $("#grid");
      items().forEach((_, i) => absCells(i, sol[i], sol[i].rot).forEach(([r, c]) => { const el = g.children[r * w + c]; el.style.background = `hsl(${hue(i)} 100% 60% / .5)`; el.style.borderColor = `hsl(${hue(i)} 100% 70%)`; }));
      toast("X-ray: remember where everything goes");
      setTimeout(() => S && !S.done && render(), 3000);
    }
  }
  $("#boosts").addEventListener("click", e => { const b = e.target.closest("[data-boost]"); if (b) useBoost(b.dataset.boost); });

  /* ---------------- shop ---------------- */
  let shopTab = "hub", shopShow = 48, shopColl = "", vipKind = 0, vipMat = 0, exVault = -1;
  const SECTIONS = 2 + Object.keys(CATS).length * COLL.length;
  const TABS = [["hub", "🏬 Shop"], ["boosts", "Power-ups"], ...Object.entries(CATS).map(([k, c]) => [k, c.tab]), ["exclusive", "👑 Exclusive"]];
  function openShop() { shopShow = 48; $("#shop").hidden = false; renderShop(); $("#shopClose").focus(); }
  function closeShop() { $("#shop").hidden = true; applyGear(); if (S && S.puzzle && !$("#game").hidden) render(); else renderMenu(); }
  let saleOff = 0, saleUntil = 0;
  const listP = it => (it.adminOnly ? it.price : it.vip || it.price >= EX ? premP(it.price, it.id) : fair(it.price));
  const avP = it => (it.vip || it.price >= A.EXA ? premP(it.price, it.id + it.name) : fair(it.price));
  const costOf = it => { const p = listP(it); return Date.now() < saleUntil ? Math.max(1, Math.round(p * (1 - saleOff))) : p; };
  const price = p => `${p.toLocaleString()} coin${p === 1 ? "" : "s"}`;
  function shopPreview(cat, it) {
    if (cat === "bags" || cat === "styles") return `<div class="sw" data-look="${it.id}"></div>`;
    if (cat === "pets") return `<div class="emo petPic" style="${it.hue != null ? `filter:drop-shadow(0 0 8px hsl(${it.hue} 100% 60%))` : ""}">${petIcon(it, 110)}${PackPets.canRide(petSp(it)) ? `<small class="rideTag">🏇 Rideable</small>` : `<small class="rideTag pick">🤲 Pick-up-able</small>`}${(it.world && PackPets.WORLDS[it.world]) || PackPets.worldOf(petSp(it)) ? `<small class="rideTag world">${PackPets.WORLDS[(it.world && PackPets.WORLDS[it.world]) ? it.world : PackPets.worldOf(petSp(it))][0]}</small>` : ""}</div>`;
    if (cat === "charms") return `<div class="emo"><span style="${it.hue != null ? `filter:drop-shadow(0 0 10px hsl(${it.hue} 100% 60%))` : ""}">${it.em}</span></div>`;
    if (cat === "scenes") return `<div class="scsw" data-scene="${it.id}"></div>`;
    if (cat === "music") return `<div class="musw"><span>${it.id === "none" ? "🔇" : "🎵"}</span>${it.id === "none" ? "" : `<button class="btn" data-listen="${it.id}">▶ Listen</button>`}</div>`;
    if (cat === "movers") return `<div class="mvsw">${it.id === "none" ? "" : [0, 1, 2, 3, 4].map(i => `<span class="mv mv-${it.move}" style="left:${8 + i * 19}%;top:${15 + (i * 37) % 60}%;animation-duration:${5 + i}s">${it.em}</span>`).join("")}</div>`;
    if (cat === "effects") return `<div class="fxsw">${it.cols.map((c, i) => `<span style="color:${c};left:${8 + i * 17}%;top:${20 + (i * 37) % 50}%">${it.shape === "sq" ? "■" : it.shape === "o" ? "●" : it.shape}</span>`).join("")}</div>`;
    return `<div class="ttl">${esc(it.name)}</div>`;
  }
  function card(cat, it) {
    const k = key(cat, it.id), slot = CATS[cat].slot, on = equip[slot] === it.id, mine = owned.has(k), ex = it.price >= EX;
    const btn = on ? (slot === "bag" || slot === "effect" || it.id === "none" ? `<button class="btn" disabled>Equipped</button>` : `<button class="btn" data-off="${cat}">Take off</button>`)
      : mine ? `<button class="btn" data-equip="${cat}|${it.id}">Equip</button>`
      : `<button class="btn ${coins >= costOf(it) ? "pri" : ""}" data-get="${cat}|${it.id}" ${coins >= costOf(it) ? "" : "disabled"}>${costOf(it) < listP(it) ? `<s>${listP(it).toLocaleString()}</s> ` : ""}${price(costOf(it))}</button>`;
    return `<div class="scard${on ? " on" : ""}${ex ? " ex" : ""}">${ex ? `<span class="ribbon">EXCLUSIVE</span>` : ""}${shopPreview(cat, it)}<b>${esc(it.name)}</b>${ex && !mine && coins < costOf(it) ? `<small class="muted">${(costOf(it) - coins).toLocaleString()} coins to go</small>` : ""}${btn}</div>`;
  }
  /* ---------------- 🏬 Shop hub: every shop section in one place ---------------- */
  let hubSec = null, hubCache = null, hubKey = "";
  const hubOpen = new Set();
  function hubSections() {
    const k = `${isVip}|${isAdmin}`; if (hubCache && hubKey === k) return hubCache; hubKey = k;
    const H = [], sec = (id, group, name, items, extra = {}) => { let c = null; const get = () => c || (c = items()); H.push({ id, group, name, items: get, count: () => get().length, ...extra }); };
    const act = (id, group, name, run, icon) => H.push({ id, group, name, run, icon });
    act("inv", "⭐ Start here", "🎒 My inventory", () => { closeShop(); openInv(); });
    act("avatar", "⭐ Start here", "👕 Avatar wardrobe", () => { closeShop(); openProfile(false); });
    act("power", "⭐ Start here", "⚡ Power-ups", () => { shopTab = "boosts"; renderShop(); });
    act("ex", "⭐ Start here", "👑 Exclusive vaults", () => { shopTab = "exclusive"; renderShop(); });
    if (isVip) act("vip", "⭐ Start here", "💎 VIP shop", () => { shopTab = "vip"; renderShop(); });
    const pets = CATS.pets.list, P = x => ["pets", x];
    sec("p_all", "🐾 Pets", "🐾 Every pet", () => pets.filter(x => !x.vip && !x.adminOnly).map(P));
    sec("p_ride", "🐾 Pets", "🏇 Pets you can ride", () => pets.filter(x => !x.vip && !x.adminOnly && PackPets.canRide(x.sp)).map(P));
    sec("p_ex", "🐾 Pets", "👑 Exclusive pets", () => pets.filter(x => String(x.id).startsWith("xp~")).map(P), { gold: 1 });
    if (isVip) sec("p_vip", "🐾 Pets", "💎 VIP pets", () => pets.filter(x => String(x.id).startsWith("vp~")).map(P), { gold: 1 });
    PETS.forEach(([sp, name]) => sec(`p_${sp}`, "🐾 Pets", `${name}s`, () => pets.filter(x => !x.vip && !x.adminOnly && x.sp === sp).map(P)));
    Object.entries(PackPets.MORPH_NAMES).forEach(([sp]) => { const x = pets.find(p => p.id === sp); if (x) sec(`p_${sp}`, "🐾 More animals", x.name, () => pets.filter(y => y.sp === sp && !y.vip && !y.adminOnly).map(P)); });
    Object.entries(CATS).forEach(([cat, c]) => COLL.forEach(([t, tn]) => sec(`c_${cat}_${t}`, cat === "scenes" ? "🌄 Backgrounds" : `🛍️ ${c.tab}`, `${tn} ${c.tab.toLowerCase()}`, () => c.list.filter(x => !x.vip && !x.adminOnly && (x.t || "") === t).map(x => [cat, x]))));
    VAULTS.forEach(([vn], v) => sec(`v_${v}`, "✦ Exclusive vaults", `Vault ${v + 1}: ${vn}`, () => vaultList(v), { gold: 1 }));
    if (isAdmin) Object.entries(CATS).forEach(([cat, c]) => sec(`a_${cat}`, "🛡️ Admin shop (admins only)", `🛡️ Admin ${c.tab.toLowerCase()}`, () => c.list.filter(x => x.adminOnly).map(x => [cat, x]), { gold: 1 }));
    hubCache = H; return H;
  }
  function renderShop() {
    renderCoins();
    $("#styleSearch").placeholder = shopTab === "vip" ? "Search this VIP section…" : shopTab === "exclusive" ? "Search exclusives…" : shopTab === "boosts" ? "Search power-ups…" : `Search ${(CATS[shopTab] || { tab: "" }).tab.toLowerCase()}…`;
    if (shopTab === "vip" && !isVip) shopTab = "boosts";
    $("#shopTabs").innerHTML = (isVip ? [...TABS, ["vip", "💎 VIP"]] : TABS).map(([k, n]) => `<button class="btn tab${k === shopTab ? " on" : ""}${k === "exclusive" ? " gold" : ""}${k === "vip" ? " vipTab" : ""}" data-tab="${k}">${n}</button>`).join("");
    $("#styleSearch").hidden = false;
    if (shopTab === "hub") {
      const q = $("#styleSearch").value.trim().toLowerCase(), H = hubSections();
      if (!hubSec || !H.find(h => h.id === hubSec)) {
        $("#styleSearch").placeholder = "Search all shop sections…";
        const shown = H.filter(h => !q || h.name.toLowerCase().includes(q) || h.group.toLowerCase().includes(q)), groups = [...new Set(shown.map(h => h.group))];
        $("#shopBody").innerHTML = `<p class="muted">🏬 ${H.length.toLocaleString()} shop sections. Pick one!</p>` + groups.map(g => { const inG = shown.filter(h => h.group === g); return `<h3 class="hubG">${g} <small>${inG.length}</small></h3><div class="hubGrid">${inG.slice(0, q ? 400 : hubOpen.has(g) ? 1000 : 24).map(h => `<button class="hubCard${h.gold ? " gold" : ""}" data-hub="${h.id}">${h.icon || ""}<b>${esc(h.name)}</b>${h.items ? `<small>${h.count().toLocaleString()} things</small>` : ""}</button>`).join("")}${!q && !hubOpen.has(g) && inG.length > 24 ? `<button class="hubCard more" data-hubmore="${esc(g)}"><b>Show all ${inG.length}</b></button>` : ""}</div>`; }).join("");
        return;
      }
      const h = H.find(x => x.id === hubSec), all = h.items().filter(([, x]) => !q || x.name.toLowerCase().includes(q));
      $("#styleSearch").placeholder = `Search ${h.name.toLowerCase()}…`;
      $("#shopBody").innerHTML = `<p class="muted"><button class="btn" data-hubback="1">← All sections</button> ${esc(h.name)} · ${all.length.toLocaleString()} things</p><div class="sgrid">${all.slice(0, shopShow).map(([c, x]) => card(c, x)).join("")}</div>` + (all.length > shopShow ? `<div class="row"><button class="btn" id="more">Show more</button></div>` : "");
      document.querySelectorAll("#shopBody [data-look]").forEach(el => applyStyle(el, lookOf(el.dataset.look)));
      document.querySelectorAll("#shopBody [data-scene]").forEach(el => { const sc = find("scenes", el.dataset.scene); el.style.background = sc.bg || "linear-gradient(#040814,#0a0626)"; });
      return;
    }
    if (shopTab === "boosts") {
      const bq = $("#styleSearch").value.trim().toLowerCase();
      const bl = BOOSTS.filter(b => !bq || (b.name + " " + b.desc).toLowerCase().includes(bq));
      $("#shopBody").innerHTML = (bl.length ? "" : `<p class="muted">No power-ups match.</p>`) + `<div class="bgrid">` + bl.map(b => `<div class="bcard"><svg viewBox="0 0 24 24">${ICON[b.id]}</svg><b>${b.name}</b><p>${b.desc}</p><small>You have ${inv[b.id] || 0}</small>` +
        `<button class="btn ${coins >= b.price ? "pri" : ""}" data-buy="${b.id}" ${coins >= b.price ? "" : "disabled"}>Buy · ${b.price.toLocaleString()} coins</button></div>`).join("") + `</div>`;
      return;
    }
    let cards, count, note = "";
    if (shopTab === "vip") {
      const q = $("#styleSearch").value.trim().toLowerCase(), [cat, kn] = VIP_KINDS[vipKind], [mn, mh] = VIP_MATS[vipMat];
      const list = Array.from({ length: VIP_EACH }, (_, i) => find(cat, `vip~${cat}~${vipMat}~${i}`)).filter(x => !q || x.name.toLowerCase().includes(q) || (q === "owned" && owned.has(key(cat, x.id))));
      count = list.length;
      cards = list.slice(0, shopShow).map(x => cat === "boosts"
        ? `<div class="scard vipCard" style="--gh:${x.h}"><div class="emo"><svg viewBox="0 0 24 24" class="chestIco">${ICON[x.chest]}</svg></div><b>${esc(x.name)}</b><small class="muted">You have ${inv[x.chest] || 0}</small><button class="btn ${coins >= x.price ? "pri" : ""}" data-chest="${x.id}" ${coins >= x.price ? "" : "disabled"}>${price(x.price)}</button></div>`
        : card(cat, x).replace('class="scard', `style="--gh:${mh}" class="scard vipCard`));
      const sec = vipKind * VIP_MATS.length + vipMat + 1;
      note = `<span class="vipHead">💎 VIP · only you can see this</span>
        <span class="collRow">${VIP_KINDS.map(([c, n], i) => `<button class="btn chip${i === vipKind ? " on" : ""}" data-vk="${i}" style="--ch:#ffd23d">${n}</button>`).join("")}</span>
        <span class="vipNav"><button class="btn" data-vstep="-1" aria-label="Previous section">◀</button>
        <select id="vipMat" aria-label="Gem">${VIP_MATS.map(([n], i) => `<option value="${i}"${i === vipMat ? " selected" : ""}>${n}</option>`).join("")}</select>
        <label>Section <input id="vipSec" type="number" min="1" max="${VIP_SECTIONS}" value="${sec}"> of ${VIP_SECTIONS}</label>
        <button class="btn" data-vstep="1" aria-label="Next section">▶</button></span>
        ${count} ${mn.toLowerCase()} ${kn.toLowerCase()} · ${VIP_SECTIONS} sections × ${VIP_EACH} = ${(VIP_SECTIONS * VIP_EACH).toLocaleString()} VIP items · game coins only`;
    } else if (shopTab === "exclusive") {
      const q = $("#styleSearch").value.trim().toLowerCase();
      const all = (exVault < 0 ? Object.keys(CATS).flatMap(c => CATS[c].list.filter(x => x.price >= EX && !x.vip && !x.adminOnly).map(x => [c, x])) : vaultList(exVault)).filter(([, x]) => !q || x.name.toLowerCase().includes(q));
      count = all.length; cards = all.slice(0, shopShow).map(([c, x]) => card(c, x));
      note = `<span class="vipNav"><button class="btn" data-xstep="-1" aria-label="Previous vault">◀</button><select id="exVault" aria-label="Exclusive section"><option value="-1">All classic exclusives</option>${VAULTS.map(([n], i) => `<option value="${i}"${i === exVault ? " selected" : ""}>Vault ${i + 1}: ${n}</option>`).join("")}</select><button class="btn" data-xstep="1" aria-label="Next vault">▶</button></span>
        ${exVault < 0 ? "The rarest things in Pack It" : `Vault ${exVault + 1} of ${VAULTS.length}: ${VAULTS[exVault][0]}`} · ${count.toLocaleString()} items from ${EX.toLocaleString()} up to ${MAXP.toLocaleString()} coins. These are game coins you earn by packing, not real money.`;
    } else {
      const q = $("#styleSearch").value.trim().toLowerCase();
      const list = CATS[shopTab].list.filter(x => !x.vip && !x.adminOnly && (x.t || "") === shopColl).filter(x => !q || x.name.toLowerCase().includes(q) || (q === "owned" && owned.has(key(shopTab, x.id))));
      count = list.length; cards = list.slice(0, shopShow).map(x => card(shopTab, x));
      const ci = Object.keys(CATS).indexOf(shopTab) * COLL.length + COLL.findIndex(c => c[0] === shopColl) + 2;
      note = `<span class="collRow">${COLL.map(([t, tn, h]) => `<button class="btn chip${t === shopColl ? " on" : ""}" data-coll="${t}" style="--ch:${t ? `hsl(${h} 100% 60%)` : "var(--cy)"}">${tn}</button>`).join("")}</span>
        Section ${ci} of ${SECTIONS} · ${list.length} ${COLL.find(c => c[0] === shopColl)[1].toLowerCase()} ${CATS[shopTab].tab.toLowerCase()}`;
    }
    $("#shopBody").innerHTML = `<p class="muted">${note}</p><div class="sgrid">${cards.join("")}</div>` + (count > cards.length ? `<div class="row"><button class="btn" id="more">Show more</button></div>` : "");
    document.querySelectorAll("#shopBody [data-look]").forEach(el => applyStyle(el, lookOf(el.dataset.look)));
    document.querySelectorAll("#shopBody [data-scene]").forEach(el => { const sc = find("scenes", el.dataset.scene); el.style.background = sc.bg || "linear-gradient(#040814,#0a0626)"; });
  }
  $("#shopBtn").onclick = openShop;
  $("#shopBtn2").onclick = openShop;
  $("#shopClose").onclick = closeShop;
  $("#shop").addEventListener("click", e => {
    if (e.target.id === "shop") return closeShop();
    const t = e.target.closest("[data-tab]");
    const li = e.target.closest("[data-listen]");
    if (li) { if (muted) { toast("Sound is off. Turn it on with the speaker button."); return; } previewTrack(li.dataset.listen); toast("Playing an 8 second preview"); return; }
    const co = e.target.closest("[data-coll]");
    if (co) { shopColl = co.dataset.coll; shopShow = 48; $("#shopBody").scrollTop = 0; return renderShop(); }
    const vk = e.target.closest("[data-vk]"), vs = e.target.closest("[data-vstep]"), ch = e.target.closest("[data-chest]"), xs = e.target.closest("[data-xstep]");
    if (xs) { exVault = ((exVault + 1 + +xs.dataset.xstep) % (VAULTS.length + 1) + VAULTS.length + 1) % (VAULTS.length + 1) - 1; shopShow = 48; $("#shopBody").scrollTop = 0; return renderShop(); }
    if (vk) { vipKind = +vk.dataset.vk; shopShow = 48; $("#shopBody").scrollTop = 0; return renderShop(); }
    if (vs) { vipGo(vipKind * VIP_MATS.length + vipMat + +vs.dataset.vstep); return; }
    if (ch) { if (!isVip) return; const x = find("boosts", ch.dataset.chest); if (!x || coins < x.price) return; coins -= x.price; inv[x.chest] = (inv[x.chest] || 0) + x.qty; saveShop(); sfx.win(); toast(`💎 Opened ${x.name}`); return renderShop(); }
    const hb = e.target.closest("[data-hub]"); if (hb) { const h = hubSections().find(x => x.id === hb.dataset.hub); if (h && h.run) return h.run(); hubSec = hb.dataset.hub; shopShow = 48; $("#styleSearch").value = ""; $("#shopBody").scrollTop = 0; return renderShop(); }
    if (e.target.closest("[data-hubback]")) { hubSec = null; $("#styleSearch").value = ""; return renderShop(); }
    const hm = e.target.closest("[data-hubmore]"); if (hm) { hubOpen.add(hm.dataset.hubmore); return renderShop(); }
    if (t) { shopTab = t.dataset.tab; if (shopTab === "hub") hubSec = null; shopShow = 48; shopColl = ""; $("#styleSearch").value = ""; $("#shopBody").scrollTop = 0; return renderShop(); }
    if (e.target.id === "more") { shopShow += 48; return renderShop(); }
    const buy = e.target.closest("[data-buy]");
    if (buy) { const b = BOOSTS.find(x => x.id === buy.dataset.buy); if (coins >= b.price) { coins -= b.price; LS.set("packit.stat.shop", LS.get("packit.stat.shop", 0) + 1); inv[b.id] = (inv[b.id] || 0) + 1; saveShop(); sfx.snap(); toast(`Bought ${b.name}`); } return renderShop(); }
    const get = e.target.closest("[data-get]"), eq = e.target.closest("[data-equip]"), off = e.target.closest("[data-off]");
    if (get || eq) {
      const [cat, id] = (get || eq).dataset[get ? "get" : "equip"].split("|"), it = find(cat, id);
      if (get) { if (coins < costOf(it)) return; coins -= costOf(it); owned.add(key(cat, id)); LS.set("packit.stat.shop", LS.get("packit.stat.shop", 0) + 1); playSnd("chaching"); toast(it.price >= EX ? `👑 You unlocked ${it.name}!` : `Bought ${it.name}`); }
      else sfx.pick();
      equip[CATS[cat].slot] = id; saveShop(); previewUntil = 0; applyGear(); return renderShop();
    }
    if (off) { const sl = CATS[off.dataset.off].slot; equip[sl] = sl === "scene" || sl === "music" || sl === "mover" ? "none" : ""; saveShop(); applyGear(); sfx.pick(); return renderShop(); }
  });
  $("#styleSearch").addEventListener("input", () => { shopShow = 48; renderShop(); });
  function vipGo(n) { n = (n + VIP_SECTIONS) % VIP_SECTIONS; vipKind = Math.floor(n / VIP_MATS.length); vipMat = n % VIP_MATS.length; shopShow = 48; $("#shopBody").scrollTop = 0; renderShop(); }
  $("#shop").addEventListener("change", e => {
    if (e.target.id === "vipMat") vipGo(vipKind * VIP_MATS.length + +e.target.value);
    if (e.target.id === "exVault") { exVault = +e.target.value; shopShow = 48; $("#shopBody").scrollTop = 0; renderShop(); }
    if (e.target.id === "vipSec") { const n = Math.round(+e.target.value); if (n >= 1 && n <= VIP_SECTIONS) vipGo(n - 1); }
  });
  function openVipShop() { shopTab = "vip"; $("#styleSearch").value = ""; openShop(); }
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("#shop").hidden) closeShop(); });

  /* ---------------- profile & avatar ---------------- */
  const A = window.PackAvatar;
  Object.values(A.PARTS).forEach(p => reprice(p.list, 150000, A.EXA, EX));
  Object.values(A.PARTS).forEach(p => p.list.forEach(x => { if (x.vip) x.price = nicePrice(EX * Math.pow(MAXP / EX, +x.id.split("~")[1] / 499)); }));
  let profile = LS.get("packit.profile", null);
  // If this player's account has a new username, show it everywhere
  if (profile && ACC.fb && ACC.key && ACC.name && profile.name !== ACC.name) { profile.name = ACC.name; LS.set("packit.profile", profile); }
  const avOwned = new Set(LS.get("packit.avOwned", []));
  // Bought avatar items expire if they go 7 months without being worn.
  const EXPIRE = 213 * 864e5, avMeta = LS.get("packit.avMeta", {});
  function markWorn() { const now = Date.now(); [...avOwned].forEach(k => { if (!avMeta[k]) avMeta[k] = now; }); if (profile) Object.entries(profile.avatar || {}).forEach(([p, id]) => { if (avOwned.has(p + ":" + id)) avMeta[p + ":" + id] = now; }); LS.set("packit.avMeta", avMeta); }
  const saveProfile = () => { markWorn(); LS.set("packit.profile", profile); LS.set("packit.avOwned", [...avOwned]); };
  const daysLeft = k => Math.max(0, Math.ceil(((avMeta[k] || Date.now()) + EXPIRE - Date.now()) / 864e5));
  function expireAvatar() {
    markWorn();
    const gone = [...avOwned].filter(k => Date.now() - avMeta[k] > EXPIRE);
    gone.forEach(k => { avOwned.delete(k); delete avMeta[k]; });
    if (gone.length) { LS.set("packit.avMeta", avMeta); LS.set("packit.avOwned", [...avOwned]); setTimeout(() => toast(`⌛ ${gone.length} avatar item${gone.length === 1 ? "" : "s"} expired after 7 months without being worn`), 1500); }
  }
  expireAvatar();
  const BAD = ["fuck", "shit", "bitch", "cunt", "dick", "nigg", "fag", "slut", "whore", "porn", "sex", "rape", "nazi", "hitler", "kill"];
  function nameProblem(n) {
    if (n.length < 3 || n.length > 16) return "Use 3 to 16 characters.";
    if (!/^[A-Za-z0-9_ ]+$/.test(n)) return "Use only letters, numbers, spaces and _.";
    const flat = n.toLowerCase().replace(/[^a-z]/g, "");
    if (BAD.some(w => flat.includes(w))) return "Please pick a friendlier name.";
    return "";
  }
  let draft = null, wardTab = "body", setupMode = false, wardColl = "", wardKind = "", wardShow = 120, wardKey = "";
  const WCOLL = [["", "Classic"], ...A.TINTS.map(([t, n]) => [t, n])];
  const WSECTIONS = Object.keys(A.PARTS).length - A.THEMED.length + A.THEMED.length * WCOLL.length + 1;
  const ownsPart = (part, it) => it.price === 0 || avOwned.has(part + ":" + it.id);
  function openProfile(setup) {
    setupMode = !!setup;
    draft = A.clean(profile ? profile.avatar : A.DEFAULT);
    $("#pName").value = ACC.name || (profile ? profile.name : ""); $("#pName").readOnly = !!ACC.key;
    $("#pRole").value = (profile && profile.role) || "";
    $("#pDo").value = (profile && profile.does) || "";
    $("#pClose").hidden = setupMode;
    $("#pTitle").textContent = setupMode ? "Create your player" : "Your player";
    $("#pErr").textContent = "";
    $("#profileOv").hidden = false;
    renderWardrobe();
    $("#pName").focus();
  }
  const HEAD = ["skin", "hair", "hairCol", "eyes", "hat", "glasses"];
  const thumb = (cfg, part) => { const svg = A.draw(cfg); return HEAD.includes(part) ? svg.replace('viewBox="0 0 100 150"', 'viewBox="16 -8 68 80"') : svg; };
  function renderWardrobe() {
    renderCoins();
    $("#pPreview").innerHTML = A.draw(draft);
    const [psp, , ppose] = (draft.pet || "").split(":");
    $("#petPoseRow").innerHTML = psp && PackPets.SP[psp] ? `<b>🐾 What do you do with your pet?</b> ` + PackPets.poses(psp).map(po => `<button class="btn chip${po === (ppose || PackPets.poses(psp)[0]) ? " on" : ""}" data-pose="${po}">${PackPets.POSE_NAMES[po]}</button>`).join("") : `<small class="muted">🐾 Get a pet in the shop and it shows up here with you. Then pick what you do with it!</small>`;
    $("#pTabs").innerHTML = Object.entries(A.PARTS).map(([k, p]) => `<button class="btn tab${k === wardTab ? " on" : ""}" data-wtab="${k}">${p.name}</button>`).join("") +
      `<button class="btn tab gold${wardTab === "ex" ? " on" : ""}" data-wtab="ex">👑 Exclusive (${A.EXCLUSIVES.length})</button>`;
    const wq = $("#wSearch").value.trim().toLowerCase();
    $("#wSearch").placeholder = `Search ${wardTab === "ex" ? "exclusives" : A.PARTS[wardTab].name.toLowerCase()}…`;
    const tinted = wardTab !== "ex" && A.THEMED.includes(wardTab);
    const rows = (wardTab === "ex" ? A.EXCLUSIVES : A.PARTS[wardTab].list.map(it => ({ part: wardTab, it }))).filter(r => wardTab === "ex" || !tinted || wardKind || (r.it.t || "") === wardColl).filter(r => wardTab === "ex" || (wardKind ? r.it.kind3 === wardKind : !r.it.kind3)).filter(r => !r.it.vip || isVip).filter(r => !wq || r.it.name.toLowerCase().includes(wq));
    const wk = [wardTab, wardColl, wardKind, wq].join("|"); if (wk !== wardKey) { wardKey = wk; wardShow = 120; }
    const kc = k => wardTab === "ex" ? 0 : A.PARTS[wardTab].list.filter(x => x.kind3 === k).length;
    const kindChips = wardTab === "ex" || wardTab === "body" ? "" : `<div class="collRow">${[["", "⭐ Starter & classic"], ["n", `🆕 New styles (${kc("n")})`], ...(isVip ? [["v", `💎 VIP (${kc("v")})`]] : []), ["x", `👑 New exclusives (${kc("x")})`]].map(([k, n]) => `<button class="btn chip${k === wardKind ? " on" : ""}" data-wkind="${k}">${n}</button>`).join("")}</div>`;
    $("#pColl").innerHTML = kindChips + (tinted && !wardKind ? WCOLL.map(([t, n]) => `<button class="btn chip${t === wardColl ? " on" : ""}" data-wcoll="${t}">${n}</button>`).join("") + `<small class="muted">${WSECTIONS} wardrobe sections</small>` : "");
    $("#pGrid").innerHTML = rows.slice(0, wardShow).map(({ part, it }) => {
      const on = draft[part] === it.id, mine = ownsPart(part, it), ex = it.price >= A.EXA;
      const tag = on ? `<span class="pill on">Wearing</span>` : mine ? `<span class="pill">${it.price ? `Owned · ${daysLeft(part + ":" + it.id)}d left` : "Free"}</span>` : `<span class="pill ${coins >= avP(it) ? "buy" : "no"}">${avP(it).toLocaleString()} coins</span>`;
      return `<button class="wcard${on ? " on" : ""}${ex ? " ex" : ""}" data-part="${part}|${it.id}" ${!mine && coins < avP(it) ? 'aria-disabled="true"' : ""}>${ex ? `<span class="ribbon">EXCLUSIVE</span>` : ""}${thumb({ ...draft, [part]: it.id }, part)}<b>${esc(it.name)}</b>${tag}</button>`;
    }).join("") + (rows.length > wardShow ? `<button class="btn wmore" data-wmore="1">Show more (${(rows.length - wardShow).toLocaleString()} left)</button>` : "");
  }
  $("#profileOv").addEventListener("click", e => {
    if (e.target.closest("[data-wmore]")) { wardShow += 120; return renderWardrobe(); }
    const po = e.target.closest("[data-pose]"); if (po && draft.pet) { const [sp, hue, , pw] = draft.pet.split(":"); LS.set("packit.petPose", { ...LS.get("packit.petPose", {}), [sp]: po.dataset.pose }); draft.pet = `${sp}:${hue}:${po.dataset.pose}${pw ? ":" + pw : ""}`; if (profile) { profile.avatar = { ...profile.avatar, pet: draft.pet }; saveProfile(); renderProfile(); postScore(true); } sfx.pick(); return renderWardrobe(); }
    const wkb = e.target.closest("[data-wkind]"); if (wkb) { wardKind = wkb.dataset.wkind; return renderWardrobe(); }
    const t = e.target.closest("[data-wtab]");
    if (t) { wardTab = t.dataset.wtab; wardColl = ""; wardKind = ""; $("#wSearch").value = ""; return renderWardrobe(); }
    const wc = e.target.closest("[data-wcoll]");
    if (wc) { wardColl = wc.dataset.wcoll; return renderWardrobe(); }
    const c = e.target.closest("[data-part]");
    if (!c) return;
    const [part, pid] = c.dataset.part.split("|"), it = A.get(part, pid);
    if (!ownsPart(part, it)) {
      if (coins < avP(it)) { toast(`You need ${(avP(it) - coins).toLocaleString()} more coins`); sfx.bad(); return; }
      coins -= avP(it); LS.set("packit.stat.shop", LS.get("packit.stat.shop", 0) + 1); avOwned.add(part + ":" + it.id); avMeta[part + ":" + it.id] = Date.now(); saveShop(); saveProfile();
      sfx.win(); toast(it.price >= A.EXA ? `👑 You unlocked ${it.name}!` : `Bought ${it.name}`);
    } else sfx.pick();
    draft[part] = it.id;
    if (part === "body") {
      // Starter look for each: swap between the free long and short styles.
      if (it.id === "boy" && draft.hair === "long") draft.hair = "short";
      if (it.id === "girl" && draft.hair === "short") draft.hair = "long";
    }
    renderWardrobe();
  });
  $("#wSearch").addEventListener("input", () => renderWardrobe());
  $("#pDone").onclick = () => {
    const name = ACC.key ? ACC.name : $("#pName").value.trim().replace(/\s+/g, " "), err = ACC.key ? "" : nameProblem(name);
    if (err) { $("#pErr").textContent = err; $("#pName").focus(); return; }
    const first = !profile;
    profile = { name, avatar: draft, role: $("#pRole").value, does: $("#pDo").value.trim().slice(0, 40) };
    saveProfile();
    $("#profileOv").hidden = true;
    renderProfile();
    postScore(true);
    if (first && !LS.get("packit.tutMenu", false)) setTimeout(() => runTour(MENU_STEPS, "packit.tutMenu"), 400);
    else if (first && !LS.get("packit.seenHelp", false)) openHelp();
  };
  $("#pClose").onclick = () => { $("#profileOv").hidden = true; };
  function renderProfile() {
    const html = profile ? A.draw(profile.avatar) : "";
    document.querySelectorAll(".myAv").forEach(el => (el.innerHTML = html));
    document.querySelectorAll(".myName").forEach(el => (el.textContent = profile ? profile.name : ""));
  }
  document.querySelectorAll(".avBtn").forEach(b => (b.onclick = () => openProfile(false)));

  /* ---------------- first-time sign-up: 8 steps ---------------- */
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const SU_STEPS = ["👋 Log in", "🎂 Birthday", "🏷️ Username", "🧑 Avatar", "💼 About you", "🧳 Favourite trip", "🎁 Starter gift", "✅ Game rules"];
  const FAV_TRIPS = ["🏖️ Beach", "🏔️ Snow", "🏙️ City", "⛺ Camping", "🚀 Space", "🌴 Jungle", "🏰 Castles", "🎢 Theme park", "🚢 Cruise", "🏜️ Desert", "🐠 Under the sea", "🎤 Concert"];
  const QUICK_PARTS = ["body", "skin", "hair", "hairCol", "eyes", "top", "topCol", "bottom", "shoes"];
  let su = null;
  const ageOf = d => { if (!d) return null; const n = new Date(); let a = n.getFullYear() - d.y; if (n.getMonth() + 1 < d.m || (n.getMonth() + 1 === d.m && n.getDate() < d.d)) a--; return a; };
  const starterGifts = () => { const pref = ["packs", "pets", "charms", "trails", "wins", "bgs"].filter(c => CATS[c]); const cats = (pref.length >= 3 ? pref : Object.keys(CATS)).slice(0, 3); return cats.map((cat, i) => { const l = giftable(cat).filter(x => !x.t && x.price > 0).sort((a, b) => a.price - b.price); const x = l[Math.min(l.length - 1, 5 + i * 3)]; return x ? [cat, x] : null; }).filter(Boolean); };
  /* ---------------- 🔑 Log in screen for returning players ---------------- */
  function openLogin() {
    $("#loginOv").hidden = false; $("#loginAv").innerHTML = A.draw(profile.avatar, 150); $("#loginErr").textContent = ""; $("#loginName").value = ""; setTimeout(() => $("#loginName").focus(), 50);
  }
  function loginGo() {
    const n = $("#loginName").value.trim();
    if (!n) { $("#loginErr").textContent = "Type your username."; return; }
    if (n.toLowerCase() !== profile.name.toLowerCase()) { $("#loginErr").textContent = `That's not the username saved on this device. Hint: it starts with "${profile.name[0]}".`; sfx.bad && sfx.bad(); return; }
    $("#loginOv").hidden = true; LS.set("packit.loggedIn", profile.name.toLowerCase()); lastAuto = ""; autoSave(); playSnd("chaching"); toast(`🔑 Welcome back, ${profile.name}! You'll stay logged in on this device.`);
    birthdayCheck(); if (!LS.get("packit.seenHelp", false)) openHelp();
  }
  $("#loginGo").onclick = loginGo;
  $("#logoutBtn").onclick = async () => { lastAuto = ""; try { await autoSave(); } catch {} ACC.logout(); };
  $("#loginName").addEventListener("keydown", e => { if (e.key === "Enter") loginGo(); });
  $("#loginNew").onclick = () => { if (!confirm("Make a brand new player? Your old player's coins and things on this device will be replaced.")) return; $("#loginOv").hidden = true; openSignup(); };
  // New players play straight away. Picking their look, birthday and the rest comes after their first bag.
  function quickStart() {
    const look = A.clean(A.DEFAULT);
    ["skin", "hairCol", "eyes", "top", "topCol", "bottom", "shoes"].forEach(part => { const l = A.PARTS[part].list.filter(x => x.price === 0); if (l.length) look[part] = l[Math.floor(Math.random() * l.length)].id; });
    profile = { name: ACC.name || "Player", avatar: look, role: "", does: "", fav: "" };
    saveProfile(); renderProfile(); LS.set("packit.needSetup", true); LS.set("packit.seenHelp", true); LS.set("packit.tutMenu", true);
    LS.set("packit.firstTut", 0); LS.set("packit.tutGame", true); LS.set("packit.tutMenu2", true);
    setTimeout(() => { toast(`👋 Hi ${profile.name}! Let's learn how to play.`); firstTutorial(); }, 400);
  }
  const SU_SKIP = () => (ACC.key ? [0, 2] : []);
  const suVisible = () => [0, 1, 2, 3, 4, 5, 6, 7].filter(i => !SU_SKIP().includes(i));
  function openSignup() { su = { step: suVisible()[0], dob: { d: 0, m: 0, y: 0 }, name: ACC.name || "", draft: A.clean(profile ? profile.avatar : A.DEFAULT), role: "", does: "", fav: "", gift: -1, rules: [false, false, false], err: "" }; $("#signOv").hidden = false; renderSignup(); }
  function renderSignup() {
    const s = su, n = s.step, age = ageOf(s.dob.y ? s.dob : null), kid = age != null && age < 13;
    let body = "";
    if (n === 0) body = `<div class="suBig">🎒</div><h3>Welcome to Pack It!</h3><p>${ACC.key ? `Hi <b>${esc(ACC.name)}</b>! Let's set up your player. Your coins, things and score belong to this player only.` : "You're playing on this device. Your progress saves here."}</p><button class="btn pri big" data-sunext="1">🎒 Let's go</button>`;
    else if (n === 1) { const yNow = new Date().getFullYear(); body = `<h3>When's your birthday?</h3><p class="muted">It stays on this device and is never shown to anyone. On your birthday you get a present!</p>
      <div class="suDob"><select id="suD" class="ain"><option value="0">Day</option>${Array.from({ length: 31 }, (_, i) => `<option ${s.dob.d === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select>
      <select id="suM" class="ain"><option value="0">Month</option>${MONTHS.map((m, i) => `<option value="${i + 1}" ${s.dob.m === i + 1 ? "selected" : ""}>${m}</option>`).join("")}</select>
      <select id="suY" class="ain"><option value="0">Year</option>${Array.from({ length: 90 }, (_, i) => yNow - 3 - i).map(y => `<option ${s.dob.y === y ? "selected" : ""}>${y}</option>`).join("")}</select></div>`; }
    else if (n === 2 && ACC.key) body = `<h3>Your username</h3><p class="suName">${esc(ACC.name)}</p><p class="muted">✅ Checked: it's friendly and nobody else has it. It shows on the leaderboards.</p>`;
    else if (n === 2) body = `<h3>Pick a username</h3><p class="muted">Make one up. Don't use your real name. It shows on the leaderboards.</p><input id="suName" class="ain" maxlength="16" autocomplete="off" placeholder="e.g. NeonPacker42" value="${esc(s.name)}" style="width:100%">`;
    else if (n === 3) body = `<div class="suAv"><div class="suPrev">${A.draw(s.draft)}</div><div class="suParts">${QUICK_PARTS.map(part => `<b>${A.PARTS[part].name}</b><div class="suRow">${A.PARTS[part].list.filter(x => x.price === 0).slice(0, 10).map(x => `<button class="suPick${s.draft[part] === x.id ? " on" : ""}" data-supart="${part}|${x.id}" title="${esc(x.name)}">${thumb({ ...s.draft, [part]: x.id }, part)}</button>`).join("")}</div>`).join("")}</div></div>
      <div class="arow"><button class="btn" id="suRand">🎲 Random look</button><span class="muted">You can buy thousands more items in the wardrobe later.</span></div>`;
    else if (n === 4) body = kid ? `<h3>About you</h3><p>This step is for players 13 and over, so we'll skip it. Press Next!</p>` : `<h3>About you (optional)</h3><p class="muted">This helps the owner find players by what they do. Don't put anything private.</p>
      <label class="muted" for="suRole">What are you?</label><select id="suRole" class="ain" style="width:100%">${[["", "Rather not say"], ...ROLES].map(([v, t]) => `<option value="${v}" ${s.role === v ? "selected" : ""}>${t}</option>`).join("")}</select>
      <label class="muted" for="suDo">What do you do? (e.g. singer, YouTuber, footballer, a company)</label><input id="suDo" class="ain" maxlength="40" value="${esc(s.does)}" style="width:100%">`;
    else if (n === 5) body = `<h3>What's your favourite kind of trip?</h3><div class="quizGrid">${FAV_TRIPS.map(f => `<button class="qcard${s.fav === f ? " on" : ""}" data-sufav="${esc(f)}"><b>${f}</b></button>`).join("")}</div>`;
    else if (n === 6) body = `<h3>Pick one free starter gift</h3><div class="quizGrid">${starterGifts().map(([cat, x], i) => `<button class="qcard${s.gift === i ? " on" : ""}" data-sugift="${i}"><b>${x.em ? x.em + " " : ""}${esc(x.name)}</b><small>${CATS[cat].tab}</small></button>`).join("")}</div>`;
    else body = `<h3>Game rules</h3><p class="muted">Tick all three to start playing.</p>${["🤝 I'll be kind to other players", "🙈 I won't use my real name or share private stuff", "🔑 I'll never share a password with anyone"].map((r, i) => `<label class="suRule"><input type="checkbox" data-surule="${i}" ${s.rules[i] ? "checked" : ""}> ${r}</label>`).join("")}`;
    const vis = suVisible(), at = vis.indexOf(n), first = at === 0;
    $("#signBody").innerHTML = `<div class="suSteps">${vis.map((i, k) => `<span class="${k < at ? "done" : k === at ? "now" : ""}">${SU_STEPS[i]}</span>`).join("")}</div><div class="suBar"><i style="width:${(at + 1) / vis.length * 100}%"></i></div>
      <p class="suCount">Step ${at + 1} of ${vis.length}${LS.get("packit.needSetup", false) ? " · finish to get 500 coins and a free gift" : ""}</p><div class="suMain">${body}</div><p class="err" role="alert">${esc(s.err)}</p>
      ${n ? `<div class="arow suNav">${first ? (LS.get("packit.needSetup", false) ? `<button class="btn" data-sulater="1">Later</button>` : "<span></span>") : `<button class="btn" data-suback="1">← Back</button>`}<button class="btn pri" data-sunext="1">${n === 7 ? "🎉 Done" : "Next →"}</button></div>` : ""}`;
    const nm = $("#suName"); if (nm) { nm.oninput = () => (su.name = nm.value); nm.focus(); }
    const dd = $("#suDo"); if (dd) dd.oninput = () => (su.does = dd.value);
  }
  function suNext() {
    const s = su; s.err = "";
    if (s.step === 1) { s.dob = { d: +$("#suD").value, m: +$("#suM").value, y: +$("#suY").value }; if (!s.dob.d || !s.dob.m || !s.dob.y) s.err = "Pick your day, month and year."; }
    if (s.step === 2) { if (ACC.key) s.name = ACC.name; else { s.name = $("#suName").value.trim().replace(/\s+/g, " "); s.err = nameProblem(s.name) || ""; } }
    if (s.step === 4 && $("#suRole")) { s.role = $("#suRole").value; s.does = $("#suDo").value.trim().slice(0, 40); }
    if (s.step === 5 && !s.fav) s.err = "Pick your favourite kind of trip.";
    if (s.step === 6 && s.gift < 0) s.err = "Pick a starter gift.";
    if (s.step === 7 && !s.rules.every(Boolean)) s.err = "Tick all three rules to start.";
    if (s.err) { sfx.bad(); return renderSignup(); }
    if (s.step < 7) { const vis = suVisible(); s.step = vis[vis.indexOf(s.step) + 1]; sfx.pick(); return renderSignup(); }
    LS.set("packit.dob", s.dob);
    const g = starterGifts()[s.gift]; if (g) owned.add(key(g[0], g[1].id));
    coins += 500; saveShop();
    profile = { name: s.name, avatar: s.draft, role: ageOf(s.dob) < 13 ? "" : s.role, does: ageOf(s.dob) < 13 ? "" : s.does, fav: s.fav };
    saveProfile(); $("#signOv").hidden = true; su = null; LS.set("packit.needSetup", false); lastAuto = ""; setTimeout(autoSave, 500);
    renderProfile(); renderMenu(); postScore(true); playSnd("chaching");
    fxText(`<div class="tp1">🎉 Welcome, ${esc(profile.name)}!</div><div class="tp2">+500 welcome coins${g ? ` and your ${esc(g[1].name)}` : ""}</div>`, 4500);
    if (!LS.get("packit.tutMenu2", false)) setTimeout(() => { if (!$("#menu").hidden) runTour(MENU_STEPS, "packit.tutMenu2"); }, 900);
  }
  $("#signOv").addEventListener("click", e => {
    if (!su) return;
    if (e.target.closest("[data-sunext]")) return suNext();
    if (e.target.closest("[data-suback]")) { su.err = ""; const vis = suVisible(); su.step = vis[Math.max(0, vis.indexOf(su.step) - 1)]; return renderSignup(); }
    if (e.target.closest("[data-sulater]")) { $("#signOv").hidden = true; su = null; renderMenu(); return; }
    const p = e.target.closest("[data-supart]"); if (p) { const [part, id] = p.dataset.supart.split("|"); su.draft[part] = id; if (part === "body") { if (id === "boy" && su.draft.hair === "long") su.draft.hair = "short"; if (id === "girl" && su.draft.hair === "short") su.draft.hair = "long"; } sfx.pick(); return renderSignup(); }
    if (e.target.id === "suRand") { QUICK_PARTS.forEach(part => { const l = A.PARTS[part].list.filter(x => x.price === 0); su.draft[part] = l[Math.floor(Math.random() * l.length)].id; }); return renderSignup(); }
    const f = e.target.closest("[data-sufav]"); if (f) { su.fav = f.dataset.sufav; return renderSignup(); }
    const g = e.target.closest("[data-sugift]"); if (g) { su.gift = +g.dataset.sugift; return renderSignup(); }
    const r = e.target.closest("[data-surule]"); if (r) { su.rules[+r.dataset.surule] = r.checked; }
  });
  function birthdayCheck() {
    const d = LS.get("packit.dob", null), now = new Date(); if (!d || !profile) return;
    if (now.getDate() === d.d && now.getMonth() + 1 === d.m && LS.get("packit.bday", 0) !== now.getFullYear()) {
      LS.set("packit.bday", now.getFullYear()); coins += 1000; saveShop(); renderCoins();
      setTimeout(() => { fxText(`<div class="tp1">🎂 Happy birthday, ${esc(profile.name)}!</div><div class="tp2">Here's 1,000 coins as a present</div>`, 6000); emojiRain("🎂", 8000, 30); playSnd("chaching"); }, 1500);
    }
  }
  /* ---------------- cloud: save progress & leaderboard ---------------- */
  // uid is this player's id in the game (one Claude account can have several players);
  // cuid is the Claude account, used only for that account's private saves.
  let db = null, uid = null, cuid = null, claudeOwner = false, canAdmin = false, adminKey = "";
  const ud = n => ACC.key ? `data/users/${cuid}/${n}_${ACC.key}` : `data/users/${cuid}/${n}`;
  function becomeOwner() {
    isOwner = true; isAdmin = true; $("#adminBtn").hidden = false; setVip(); renderOwnerBadge();
    if (db && profile) db.doc(`admins/${uid}`).set({ owner: true, name: profile.name, at: Date.now() }).catch(() => {});
    toast(`👑 Admin powers on for ${profile ? profile.name : "you"}`);
  }
  // On the website (no claude.ai cloud), the admin is the one player whose password is built into the site.
  function siteAdmin() {
    const cfg = window.PACKIT_ADMIN, local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (!ACC.key || (cfg ? cfg.key !== ACC.key : !(local && window.PACKIT_SETUP))) return;
    canAdmin = true; $("#adminBtn").hidden = false;
    ACC.adminGate(null, null).then(ok => ok && becomeOwner());
  }
  // The admin can change a player's look and details. It reaches the player through acctctl and is applied once.
  function applyAdminEdit(st) {
    const e = st && st.edit; if (!e || !profile || !(e.at > LS.get("packit.adminEditAt", 0))) return;
    LS.set("packit.adminEditAt", e.at);
    if (e.avatar) profile.avatar = A.clean(e.avatar);
    if (e.role != null) profile.role = String(e.role).slice(0, 30);
    if (e.does != null) profile.does = String(e.does).slice(0, 40);
    saveProfile(); renderProfile(); lastAuto = ""; autoSave(); postScore(true);
    toast("✏️ The admin updated your profile");
  }
  async function connectCloud() {
    if (!window.claude || !window.claude.use) return siteAdmin();
    try {
      const [d, u] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
      if (!d || !u) return;
      const id = await u.id();
      if (!id) return;
      db = d; cuid = id; uid = ACC.key ? id + "_" + ACC.key : id;
      // Each step is separate, so one failing can't stop the Admin panel or the others.
      const step = async f => { try { await f(); } catch (e) { console.warn("Pack It cloud step failed", e); } };
      await step(async () => { claudeOwner = !!(await u.isOwner()); });
      if (ACC.key) {
        // Paused or deleted by the admin? Checked now and watched while playing.
        const onCtl = s => { const d = s.exists ? s.data() : null; ACC.status(d, db, cuid); if (!ACC.blocked) applyAdminEdit(d); };
        await step(async () => onCtl(await db.doc("acctctl/" + ACC.key).get()));
        step(async () => db.doc("acctctl/" + ACC.key).onSnapshot(onCtl));
        if (ACC.blocked) return;
        await step(async () => { const s = await db.doc("accounts/" + ACC.key).get(); if (!s.exists) await db.doc("accounts/" + ACC.key).set({ name: ACC.name, cuid, at: ACC.at || Date.now() }); });
        // The admin is one player: the first one the owner's Claude account plays as.
        if (claudeOwner) await step(async () => { const s = await db.doc("acctctl/__admin").get(); adminKey = s.exists ? String(s.data().key || "") : ""; if (!adminKey) { adminKey = ACC.key; await db.doc("acctctl/__admin").set({ key: ACC.key, name: ACC.name, at: Date.now() }); } });
        // Move things saved before accounts existed over to this player, once.
        if (ACC.legacy && !LS.get("packit.legacyCloud", false)) await step(async () => {
          for (const n of ["save", "codes", "friends"]) { const nw = await db.doc(ud(n)).get(); if (!nw.exists) { const old = await db.doc(`data/users/${cuid}/${n}`).get(); if (old.exists) await db.doc(ud(n)).set(old.data()); } }
          const os = await db.doc(`scores/${cuid}`).get(); if (os.exists) await db.doc(`scores/${cuid}`).delete();
          if (claudeOwner) { const oa = await db.doc(`admins/${cuid}`).get(); if (oa.exists && oa.data().owner) await db.doc(`admins/${cuid}`).delete(); }
          LS.set("packit.legacyCloud", true);
        });
      } else isOwner = claudeOwner;
      canAdmin = claudeOwner && (!ACC.key || adminKey === ACC.key);
      if (canAdmin && profile && !LS.get("packit.nameOMGW", false)) {
        LS.set("packit.nameOMGW", true); profile.name = "OMGWforever"; LS.set("packit.profile", profile); renderProfile();
        try { const l = JSON.parse(localStorage.getItem("packit.accounts") || "[]"); l.forEach(a => { if (a.key === ACC.key) a.name = "OMGWforever"; }); localStorage.setItem("packit.accounts", JSON.stringify(l)); } catch {}
        if (ACC.key) db.doc("accounts/" + ACC.key).update({ name: "OMGWforever" }).catch(() => {});
      }
      isAdmin = isOwner || admins.has(uid); $("#adminBtn").hidden = !(isAdmin || canAdmin);
      setVip();
      if (isOwner && profile) await step(() => db.doc(`admins/${uid}`).set({ owner: true, name: profile.name, at: Date.now() }));
      await step(async () => {
        const snap = await db.doc(ud("save")).get();
        if (snap.exists) { const c = snap.data(); if ((c.at || 0) > LS.get("packit.savedAt", 0)) { applySave(c); toast("Loaded your saved progress"); if (profile && !$("#signOv").hidden) { $("#signOv").hidden = true; su = null; } } }
      });
      // The admin player needs their password to get admin powers.
      if (canAdmin && !isOwner && ACC.key) ACC.adminGate(db, cuid).then(ok => ok && becomeOwner());
      for (const f of [listenAdmins, listenEvents, listenGifts, listenInvites, listenCreators]) await step(f);
      if (profile && LS.get("packit.registered", "") !== uid) step(() => postScore(true));
    } catch (e) { console.warn("Pack It couldn't connect", e); /* the game keeps saving on this device */ }
  }
  const bestScore = () => Math.max(0, ...MODES.map(m => LS.get(bestKey(m.id), 0))) + LS.get("packit.bonusPts", 0);
  const claimed = new Set(LS.get("packit.claimed", [])), redeemed = new Set(LS.get("packit.redeemed", []));
  const saveClaims = () => { LS.set("packit.claimed", [...claimed]); LS.set("packit.redeemed", [...redeemed]); };
  function savePayload() {
    return { loggedIn: LS.get("packit.loggedIn", ""), claimed: [...claimed], redeemed: [...redeemed], at: Date.now(), coins, gems, diamonds, inv, owned: [...owned], equip, profile, avOwned: [...avOwned], avMeta, seenHelp: true,
      bests: Object.fromEntries(MODES.map(m => [m.id, LS.get(bestKey(m.id), 0)])), bestRound: LS.get("packit.bestRound", 0),
      run: S && S.puzzle && !S.done && !$("#game").hidden ? runState() : null };
  }
  function applySave(c) {
    (c.claimed || []).forEach(x => claimed.add(x)); (c.redeemed || []).forEach(x => redeemed.add(x)); saveClaims();
    coins = +c.coins || 0; gems = +c.gems || 0; diamonds = +c.diamonds || 0; inv = c.inv || {}; owned = new Set(c.owned || []); Object.assign(equip, c.equip || {});
    if (c.profile) profile = c.profile;
    (c.avOwned || []).forEach(x => avOwned.add(x)); Object.entries(c.avMeta || {}).forEach(([k, v]) => { avMeta[k] = Math.max(avMeta[k] || 0, +v || 0); }); expireAvatar();
    Object.entries(c.bests || {}).forEach(([m, v]) => v > LS.get(bestKey(m), 0) && LS.set(bestKey(m), v));
    if ((c.bestRound || 0) > LS.get("packit.bestRound", 0)) LS.set("packit.bestRound", c.bestRound);
    LS.set("packit.save", c.run ? { g: c.run } : LS.get("packit.save", null));
    LS.set("packit.savedAt", c.at || Date.now());
    saveShop(); saveProfile(); applyGear(); renderProfile(); renderCoins();
    if ($("#game").hidden) renderMenu();
  }
  // Auto-save: your progress goes to your account by itself, every 20 seconds when something changed and when you leave.
  let lastAuto = "";
  async function autoSave() {
    if (!db || !uid || !profile || ACC.blocked) return;
    const c = savePayload(), sig = JSON.stringify({ ...c, at: 0 }); if (sig === lastAuto) return; lastAuto = sig;
    LS.set("packit.savedAt", c.at); if (c.run) LS.set("packit.save", { g: c.run });
    try { await db.doc(ud("save")).set(c); } catch {}
  }
  setInterval(autoSave, 20000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) autoSave(); });
  addEventListener("pagehide", autoSave);
  let saving = false;
  async function saveGame() {
    if (saving) return;
    saving = true;
    const c = savePayload();
    if (c.run) LS.set("packit.save", { g: c.run });
    LS.set("packit.savedAt", c.at);
    let cloud = false;
    if (db && uid && !ACC.blocked) { try { await db.doc(ud("save")).set(c); cloud = true; } catch {} }
    saving = false;
    sfx.snap();
    window.__tutSaved = true;
    toast(cloud ? "Game saved to your account" : "Game saved on this device");
    if ($("#game").hidden) renderMenu();
  }
  $("#saveBtn").onclick = saveGame;
  $("#saveBtn2").onclick = saveGame;

  let posted = LS.get("packit.posted", 0);
  /* ---------------- 600 ranks, from Rookie up to Almost Owner ---------------- */
  const RANKS = ["Rookie", "Beginner", "Trainee", "Day Tripper", "Backpacker", "Camper", "Hiker", "Explorer", "Wanderer", "Adventurer",
    "Trekker", "Voyager", "Scout", "Ranger", "Pathfinder", "Navigator", "Trailblazer", "Globetrotter", "Jetsetter", "Nomad",
    "Bronze Packer", "Silver Packer", "Gold Packer", "Platinum Packer", "Diamond Packer", "Expert", "Pro", "Elite", "Ace", "Veteran",
    "Specialist", "Master", "Grandmaster", "Champion", "Hero", "Superstar", "Legend", "Mythic", "Titan", "Warlord",
    "Knight", "Baron", "Duke", "Prince", "King", "Emperor", "Cosmic", "Galactic", "Immortal", "Ultimate",
    "Supreme", "Godlike", "Overlord", "Grand Overlord", "Mod", "Senior Mod", "Admin Helper", "Head Helper", "Co-Owner", "Almost Owner"];
  const RANK_EM = ["🐣", "🌱", "🎒", "🚶", "🧭", "⛺", "🥾", "🔦", "🗺️", "⛰️", "🏕️", "⛵", "🔭", "🌲", "🪵", "🧭", "🔥", "🌍", "✈️", "🐪", "🥉", "🥈", "🥇", "💿", "💎", "🎯", "⚡", "🌟", "🂡", "🎖️", "🛠️", "🧙", "♛", "🏆", "🦸", "🌠", "🐉", "🦄", "🗿", "⚔️", "🛡️", "🏰", "🦁", "🤴", "👑", "🏛️", "🌌", "🪐", "♾️", "💥", "☄️", "🔱", "😈", "👹", "🔧", "🧰", "🤝", "🎩", "🫅", "💫"];
  // ---- 600 ranks ----
  // The first 9 keep their names. Then each of the middle names gets 12 levels (I to XII), and the top 3 are Owner's Right Hand, Co-Owner and Almost Owner.
  { const B = RANKS.slice(0), E = RANK_EM.slice(0), mid = B.slice(9, 58), midE = E.slice(9, 58), ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
    RANKS.length = 9; RANK_EM.length = 9;
    mid.forEach((nm, j) => ROM.forEach(r => { RANKS.push(`${nm} ${r}`); RANK_EM.push(midE[j]); }));
    RANKS.push("Owner's Right Hand", B[58], B[59]); RANK_EM.push("🤝", E[58], E[59]); }
  const RANK_TOP = RANKS.length; // 600
  // Points you need: Beginner 100, Trainee 1,000, Day Tripper 5,000, Backpacker 10,000, Camper 50,000, Hiker 75,000, Explorer 100,000, Wanderer 150,000,
  // then climbing smoothly up to Almost Owner at 10,000,000 points.
  const RANK_AT = (() => { const fixed = [0, 100, 1000, 5000, 10000, 50000, 75000, 100000, 150000], lo = 150000, hi = 1e7, n = RANK_TOP - 9;
    // Every rank needs more points than the one before (rounded to 1,000, or 10,000 past a million).
    const out = []; RANKS.forEach((_, i) => { let v = i < 9 ? fixed[i] : lo * Math.pow(hi / lo, (i - 8) / n);
      if (i >= 9) { const r = v < 1e6 ? 1000 : 10000; v = Math.max(Math.round(v / r) * r, out[i - 1] + r); } out.push(v); });
    return out; })();
  const rankOf = pts => { let i = 0; while (i + 1 < RANKS.length && pts >= RANK_AT[i + 1]) i++; return i; };
  const myRankN = () => isOwner ? RANK_TOP + 1 : rankOf(bestScore()) + 1;
  const rankLabel = n => n > RANK_TOP ? "👑 Owner" : `${RANK_EM[n - 1]} ${RANKS[n - 1]}`;
  function openRanks() {
    const n = myRankN(), pts = bestScore();
    $("#ranksList").innerHTML = RANKS.map((r, i) => `<li class="${i + 1 === n ? "me" : i + 1 < n ? "done" : ""}"><span class="rn">${i + 1}</span><span class="re">${RANK_EM[i]}</span><b>${r}</b><small>${RANK_AT[i].toLocaleString()} points</small>${i + 1 === n ? `<em>You</em>` : ""}</li>`).join("")
      + (isOwner ? `<li class="me owner"><span class="rn">👑</span><span class="re">👑</span><b>Owner</b><small>Only you. Above every rank.</small><em>You</em></li>` : `<li class="owner"><span class="rn">👑</span><span class="re">👑</span><b>Owner</b><small>Only the owner of Pack It</small></li>`);
    $("#ranksMine").textContent = isOwner ? `You're the 👑 Owner, above all ${RANK_TOP} ranks.` : `You're rank ${n} of ${RANK_TOP}, with ${pts.toLocaleString()} points.`;
    $("#ranksOv").hidden = false; $("#ranksClose").focus();
    const me = $("#ranksList .me"); if (me) me.scrollIntoView({ block: "center" });
  }
  $("#rankChip").onclick = openRanks;
  $("#rankChip").onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openRanks(); } };
  $("#ranksClose").onclick = () => ($("#ranksOv").hidden = true);
  $("#ranksOv").addEventListener("click", e => { if (e.target.id === "ranksOv") $("#ranksOv").hidden = true; });
  function renderRank() {
    const el = $("#rankChip"); if (!el) return;
    const n = myRankN();
    if (n > RANK_TOP) { el.innerHTML = `<b>👑 Rank: Owner</b><small>The very top. Above all ${RANK_TOP} ranks. Tap to see them all.</small>`; return; }
    const pts = bestScore(), next = RANK_AT[n], cur = RANK_AT[n - 1], pct = next ? Math.min(100, Math.round((pts - cur) / (next - cur) * 100)) : 100;
    el.innerHTML = `<b>${rankLabel(n)} <span>· Rank ${n} of ${RANK_TOP}</span></b><i style="--p:${pct}%"></i><small>${next ? `${(next - pts).toLocaleString()} more points to ${RANKS[n]}` : "Top rank! Only the owner is higher."} · Tap to see all ranks</small>`;
  }
  // 🟢 Online: while the game is open and on screen, the player's score card says so every 30 seconds.
  const onlineSince = Date.now();
  function onlineInfo() {
    if (document.hidden) return { seen: 0 };
    const doing = S && S.puzzle && !S.done && !$("#game").hidden ? `Playing ${(MODES.find(m => m.id === S.mode) || {}).name || "a trip"}` : "On the menu";
    return { seen: Date.now(), since: onlineSince, doing };
  }
  // On the website (Firebase, free plan) it checks in less often, to stay inside the free daily limits.
  const ON_BEAT = window.claude && window.claude.fb ? 90000 : 30000;
  setInterval(() => { if (!document.hidden) postScore(true); }, ON_BEAT);
  document.addEventListener("visibilitychange", () => postScore(true));
  addEventListener("pagehide", () => postScore(true));
  async function postScore(force) {
    const best = bestScore();
    const br = LS.get("packit.bestRound", 0), rk = myRankN(), sig = [best, coins, br, rk].join("|");
    if (!db || !uid || !profile || ACC.blocked || (!force && (!best || sig === lastSig))) return;
    try {
      lastSig = sig;
      await db.doc(`scores/${uid}`).set({ name: profile.name, best, coins, bestRound: br, rank: rk, avatar: profile.avatar, role: profile.role || "", does: profile.does || "", at: Date.now(), key: ACC.key || "", ...onlineInfo() });
      posted = best; LS.set("packit.posted", best); LS.set("packit.registered", uid);
      if (isOwner) db.doc(`admins/${uid}`).set({ owner: true, name: profile.name, at: Date.now() }).catch(() => {});
    } catch { /* no write access: the board stays read-only for this player */ }
  }
  let lastSig = "", boardBy = "best";
  const BOARDS = [["best", "🏆 Most points", r => `${Math.round(r.best).toLocaleString()} pts`], ["coins", "🪙 Most coins", r => `${Math.round(r.coins).toLocaleString()} coins`], ["bestRound", "🔁 Best round", r => `Round ${Math.round(r.bestRound).toLocaleString()}`], ["rank", "🎖️ Highest rank", r => `${rankLabel(r.rank)}${r.rank <= RANK_TOP ? ` (${r.rank}/${RANK_TOP})` : ""}`]];
  async function openBoard() {
    $("#boardTabs").innerHTML = BOARDS.map(([id, n]) => `<button class="btn chip${id === boardBy ? " on" : ""}" data-board="${id}">${n}</button>`).join("");
    $("#boardOv").hidden = false;
    $("#boardClose").focus();
    const list = $("#boardList"), note = $("#boardNote");
    list.innerHTML = ""; boardRows = []; $("#boardSearch").value = ""; note.textContent = "Loading the top 100…";
    if (!db) {
      note.textContent = "The leaderboard works when you play from the online version (coming soon) while signed in. Your scores are still saved on this device.";
      return;
    }
    const timer = setTimeout(() => (note.textContent = "The leaderboard can't be reached right now."), 10000);
    try {
      const snap = await db.collection("scores").orderBy(boardBy, "desc").limit(100).get();
      clearTimeout(timer);
      const rows = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(r => typeof r[boardBy] === "number" && r[boardBy] > 0);
      note.textContent = rows.length ? (rows.some(r => r.id === uid) ? "" : "Pack a bag to get on the board.") : "No scores yet. Win a round to be first!";
      boardRows = rows; drawBoard();
    } catch { clearTimeout(timer); note.textContent = "The leaderboard can't be reached right now."; }
  }
  let boardRows = [];
  function drawBoard() {
    const q = $("#boardSearch").value.trim().toLowerCase();
    $("#boardList").innerHTML = boardRows.map((r, i) => [r, i]).filter(([r]) => !q || String(r.name || "").toLowerCase().includes(q)).map(([r, i]) => `<li class="${r.id === uid ? "me" : ""}"><span class="rank">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span><span class="bav">${A.draw(r.avatar)}</span><span class="bname">${esc(String(r.name || "Player").slice(0, 16))}</span><b>${(BOARDS.find(b => b[0] === boardBy) || BOARDS[0])[2](r)}</b></li>`).join("") || (q ? `<li class="muted">No players match.</li>` : "");
  }
  $("#boardSearch").addEventListener("input", drawBoard);
  $("#boardTabs").addEventListener("click", e => { const b = e.target.closest("[data-board]"); if (b) { boardBy = b.dataset.board; openBoard(); } });
  $("#boardBtn").onclick = openBoard;
  $("#boardClose").onclick = () => ($("#boardOv").hidden = true);
  $("#boardOv").addEventListener("click", e => { if (e.target.id === "boardOv") $("#boardOv").hidden = true; });
  addEventListener("keydown", e => { if (e.key === "Escape") { $("#boardOv").hidden = true; if (!setupMode) $("#profileOv").hidden = true; } });

  /* ---------------- gifts: anything the owner sends you ---------------- */
  // A gift: { coins, boosts: {id: n}, items: [[cat, id]], avatar: [[part, id]], note }
  function applyGift(g) {
    if (g.troll) return runTroll(g);
    if (g.take) {
      const lost = [];
      for (const [k, nm] of [["coins", "coins"], ["gems", "💎 gems"], ["diamonds", "💠 diamonds"]]) {
        const want = Math.max(0, Math.min(MONEY_MAX, Math.floor(+g.take[k] || 0))); if (!want) continue;
        const have = k === "coins" ? coins : k === "gems" ? gems : diamonds, n = Math.min(have, want);
        if (k === "coins") coins -= n; else if (k === "gems") gems -= n; else diamonds -= n;
        if (n > 0) lost.push(`${bigName(n)} ${nm}`);
      }
      saveShop(); renderCoins();
      return lost.join(", ") || "nothing (you had none)";
    }
    const got = [];
    const c = Math.max(0, Math.min(g.big ? MONEY_MAX : 1e12, Math.floor(+g.coins || 0)));
    if (c) { coins += c; got.push(`${bigName(c)} coins`); }
    const ge = Math.max(0, Math.min(MONEY_MAX, Math.floor(+g.gems || 0))); if (ge) { gems += ge; got.push(`${bigName(ge)} 💎 gems`); }
    const di = Math.max(0, Math.min(MONEY_MAX, Math.floor(+g.diamonds || 0))); if (di) { diamonds += di; got.push(`${bigName(di)} 💠 diamonds`); }
    Object.entries(g.boosts || {}).forEach(([b, n]) => { if (BOOSTS.some(x => x.id === b) && n > 0) { inv[b] = (inv[b] || 0) + Math.min(9999, Math.floor(n)); got.push(`${n} × ${BOOSTS.find(x => x.id === b).name}`); } });
    let n = 0;
    (g.items || []).forEach(([cat, id]) => { if (CATS[cat] && find(cat, id)) { owned.add(key(cat, id)); n++; } });
    (g.avatar || []).forEach(([part, id]) => { if (A.PARTS[part] && A.PARTS[part].list.some(x => x.id === id)) { avOwned.add(part + ":" + id); avMeta[part + ":" + id] = Date.now(); n++; } });
    if (n) got.push(`${n.toLocaleString()} item${n === 1 ? "" : "s"}`);
    saveShop(); saveProfile(); renderCoins(); applyGear();
    return got.join(", ");
  }
  let isAdmin = false;
  function listenGifts() {
    if (!db || !uid) return;
    try { listenInbox(); } catch {}
    db.collection(`gifts/${uid}/items`).onSnapshot(snap => {
      snap.docs.forEach(d => {
        if (claimed.has(d.id)) return;
        claimed.add(d.id); saveClaims();
        const g = d.data() || {};
        // Pranks only fire if they're fresh; stealing always happens.
        if (g.troll && !g.keep && !String(g.troll).startsWith("steal") && Date.now() - (g.at || 0) > 10 * 60 * 1000) return;
        if (isOwner && g.troll) return; // nobody can troll, steal from or control the owner
        const what = applyGift(g);
        if (what && g.take && g.vanish) { playSnd("pop"); poofFx(what); }
        else if (what && g.take) { playSnd("pop"); toast(`🫳 The owner stole ${what}!`); }
        else if (what && !g.troll) { playSnd("chaching"); toast(`🎁 Gift from the owner: ${what}`); }
      });
      if (!$("#game").hidden && S && S.puzzle) render(); else renderMenu();
    }, () => {});
  }

  /* ---------------- trolls (the owner's pranks) ---------------- */
  const TROLLS = [
    ["beast", "🎒 Backpack Beast", "A monster backpack lunges and swallows their screen with a screeching scream."],
    ["jumpscare", "👻 Ghost BOO", "A ghost leaps at their screen with a spooky sound."],
    ["stealCoins", "💰 Steal coins", "Takes coins from them (type how many)."],
    ["stealItem", "🫳 Steal an item", "Takes one random thing they bought."],
    ["upside", "🙃 Upside down", "Flips their whole game upside down."],
    ["mirror", "🪞 Mirror world", "Flips their game left to right."],
    ["spin", "🌀 Spin", "Their game slowly spins round and round."],
    ["shake", "📳 Earthquake", "Their screen shakes."],
    ["tiny", "🔬 Tiny mode", "Everything shrinks."],
    ["giant", "🦕 Giant mode", "Everything gets huge."],
    ["invert", "🌗 Negative", "Flips all the colours."],
    ["rainbow", "🌈 Rainbow", "Colours slowly cycle through the rainbow."],
    ["comic", "✍️ Silly font", "Every word switches to a goofy font."],
    ["ducks", "🦆 Duck invasion", "Every item turns into a rubber duck."],
    ["rain", "💩 Emoji storm", "Emojis pour down their screen (pick which)."],
    ["stickers", "🤪 Sticker bomb", "Stickers get slapped all over their screen."],
    ["silly", "🎺 Silly sounds", "Every move makes a funny noise."],
    ["fakeWin", "🤑 Fake jackpot", "Says they won 1,000,000 coins… then 'just kidding'."],
    ["fakeCrash", "💥 Fake crash", "Says their backpack exploded… then 'gotcha'."],
    ["ram", "⏳ Download more RAM", "A fake loading bar that goes nowhere."],
    ["noob", "🏷️ Noob title", "Their title becomes 'Certified Noob' for a while."],
    ["message", "💬 Pop-up message", "Shows your own message on their screen."],
    ["stealHalf", "💸 Steal half their coins", "Takes half of everything they have."],
    ["stealBoosts", "🎒 Steal all power-ups", "Empties their power-up pocket."],
    ["freeze", "🧊 Freeze", "Ice covers their screen and they can't move anything."],
    ["blackout", "🔦 Blackout", "Lights out: they only see around their mouse."],
    ["invisible", "🫥 Invisible items", "Their items go almost see-through."],
    ["fakeBan", "🚫 Fake ban", "Says they're banned from Pack It… then 'just kidding'."]
  ];
  const RAIN = ["💩", "🐔", "🦆", "🍌", "🐸", "👻", "🤡", "🧦", "🍕", "💀"];
  // 500+ troll mixes: a screen prank plus a second prank or a themed emoji storm, all at once.
  const STORMS = [["💩", "Poop"], ["🐔", "Chicken"], ["🦆", "Duck"], ["🍌", "Banana"], ["🐸", "Frog"], ["👻", "Ghost"], ["🤡", "Clown"], ["🧦", "Sock"], ["🍕", "Pizza"], ["💀", "Skull"],
    ["🐍", "Snake"], ["🕷️", "Spider"], ["🐀", "Rat"], ["🦄", "Unicorn"], ["🐟", "Fish"], ["🥔", "Potato"], ["🧀", "Cheese"], ["🌮", "Taco"], ["🍩", "Donut"], ["🥦", "Broccoli"],
    ["🐌", "Snail"], ["🦖", "Dino"], ["🐙", "Octopus"], ["🪳", "Bug"], ["🧻", "Toilet paper"], ["🎈", "Balloon"], ["⚽", "Football"], ["💎", "Diamond"], ["🔥", "Fire"], ["❄️", "Snow"],
    ["⚡", "Lightning"], ["👽", "Alien"], ["🤖", "Robot"], ["🐱", "Cat"], ["🐶", "Dog"], ["🦷", "Tooth"], ["👀", "Eyeball"], ["🧠", "Brain"], ["🎃", "Pumpkin"], ["🥚", "Egg"], ["🍔", "Burger"], ["🐝", "Bee"]];
  const SCREEN = [["upside", "🙃 Upside down"], ["mirror", "🪞 Mirror"], ["spin", "🌀 Spin"], ["shake", "📳 Earthquake"], ["tiny", "🔬 Tiny"], ["giant", "🦕 Giant"],
    ["invert", "🌗 Negative"], ["rainbow", "🌈 Rainbow"], ["comic", "✍️ Silly font"], ["ducks", "🦆 Duck items"], ["invisible", "🫥 Invisible items"], ["blackout", "🔦 Blackout"]];
  const COMBOS = [];
  SCREEN.forEach(([a, an], i) => SCREEN.slice(i + 1).forEach(([b, bn]) => COMBOS.push([`combo:${a}+${b}`, `${an} + ${bn}`, "Two screen pranks at once."])));
  SCREEN.forEach(([a, an]) => STORMS.forEach(([e, en]) => COMBOS.push([`combo:${a}+rain=${e}`, `${an} + ${e} ${en} storm`, `${en}s pour down while the screen goes wild.`])));
  let sillyUntil = 0;
  const layer = () => $("#trollLayer");
  function popup(html, ms, after) {
    const el = document.createElement("div");
    el.className = "trollPop"; el.innerHTML = html; layer().appendChild(el);
    if (!html.includes('class="beast"')) playSnd(/🪙|💰|💎|🎁|coins?\b|VIP|prize|won|jackpot|gift|\+\d/i.test(html) ? "chaching" : "pop");
    if (after) setTimeout(() => { el.querySelector(".tp2").textContent = after; }, ms * 0.6);
    setTimeout(() => el.remove(), ms);
    return el;
  }
  function runTroll(g) {
    const t = String(g.troll), dur = 90 * 1000; // every troll lasts 1 min 30 s
    const cls = { upside: 1, mirror: 1, spin: 1, shake: 1, tiny: 1, giant: 1, invert: 1, rainbow: 1, comic: 1, ducks: 1 };
    if (cls[t]) { document.body.classList.add("troll-" + t); setTimeout(() => document.body.classList.remove("troll-" + t), dur); return "prank"; }
    if (t === "beast") {
      const teeth = n => Array.from({ length: n }, (_, i) => `<path d="M${40 + i * (320 / n)} 0 L${40 + (i + .5) * (320 / n)} 46 L${40 + (i + 1) * (320 / n)} 0Z" fill="#f4f0e0" stroke="#000" stroke-width="3"/>`).join("");
      const el = popup(`<div class="beast"><svg viewBox="0 0 400 460" aria-label="The Backpack Beast">
        <path d="M150 40 Q200 -10 250 40" fill="none" stroke="#3a1414" stroke-width="22"/>
        <rect x="20" y="40" width="360" height="410" rx="90" fill="#5a1a1a" stroke="#000" stroke-width="6"/>
        <rect x="-6" y="150" width="40" height="230" rx="18" fill="#3a1414"/><rect x="366" y="150" width="40" height="230" rx="18" fill="#3a1414"/>
        <path d="M60 120 L170 150 L60 175Z" fill="#000"/><path d="M340 120 L230 150 L340 175Z" fill="#000"/>
        <circle class="eye" cx="105" cy="150" r="20" fill="#ff1a1a"/><circle class="eye" cx="295" cy="150" r="20" fill="#ff1a1a"/>
        <circle cx="105" cy="150" r="7" fill="#fff6a8"/><circle cx="295" cy="150" r="7" fill="#fff6a8"/>
        <g class="jawTop"><rect x="40" y="210" width="320" height="22" fill="#c9d6e8" stroke="#000" stroke-width="3"/><g transform="translate(0 232)">${teeth(11)}</g></g>
        <rect x="40" y="240" width="320" height="150" rx="20" fill="#0a0000"/>
        <path d="M120 360 Q200 300 280 360 Q200 330 120 360Z" fill="#a8102a"/>
        <g class="jawBot"><g transform="translate(0 390) scale(1 -1)">${teeth(11)}</g><rect x="40" y="390" width="320" height="22" fill="#c9d6e8" stroke="#000" stroke-width="3"/></g>
      </svg></div>`, 2300);
      el.classList.add("full", "beastPop");
      scream();
      return "prank";
    }
    if (t === "jumpscare") {
      const el = popup(`<div class="scare"><div class="scareFace">👻</div><div class="scareTxt">BOO!</div></div>`, 1600);
      el.classList.add("full");
      if (!muted) { tone(70, 0.9, "sawtooth", 0.25, 40); tone(900, 0.5, "square", 0.08, 200); }
      return "prank";
    }
    if (t === "stealCoins") {
      const n = Math.min(coins, Math.max(0, Math.floor(+g.amount || 0)));
      coins -= n; saveShop(); renderCoins();
      toast(`😈 The owner stole ${n.toLocaleString()} coins!`); sfx.bad();
      return "stolen";
    }
    if (t === "stealItem") {
      const mine = [...owned].filter(k => !/^(0-0|effects:classic|scenes:none|music:none|movers:none)$/.test(k));
      if (!mine.length) { toast("😈 The owner tried to steal something… but you had nothing!"); return "stolen"; }
      const k = mine[Math.floor(Math.random() * mine.length)];
      owned.delete(k);
      const [cat, id] = k.includes(":") ? k.split(/:(.*)/) : [k.startsWith("bp:") ? "bags" : "styles", k];
      const it = CATS[cat] && find(cat, id);
      for (const sl in equip) if (equip[sl] === id) equip[sl] = sl === "bag" ? "0-0" : sl === "effect" ? "classic" : ["scene", "music", "mover"].includes(sl) ? "none" : "";
      saveShop(); applyGear();
      toast(`😈 The owner stole your ${it ? it.name : "item"}!`); sfx.bad();
      return "stolen";
    }
    if (t === "rain" || t === "stickers") {
      const em = STORMS.some(x => x[0] === g.emoji) ? g.emoji : "💩", box = document.createElement("div");
      box.className = "trollRain"; layer().appendChild(box);
      for (let i = 0; i < (t === "rain" ? 40 : 26); i++) {
        const sp = document.createElement("span");
        sp.textContent = t === "rain" ? em : RAIN[Math.floor(Math.random() * RAIN.length)];
        if (t === "rain") { sp.className = "mv mv-fall"; sp.style.animationDuration = 3 + Math.random() * 4 + "s"; sp.style.animationDelay = -Math.random() * 6 + "s"; sp.style.top = "0"; }
        else { sp.className = "sticker"; sp.style.top = Math.random() * 90 + "%"; sp.style.transform = `rotate(${Math.random() * 60 - 30}deg)`; sp.style.animationDelay = i * 0.08 + "s"; }
        sp.style.left = Math.random() * 96 + "%"; sp.style.fontSize = 28 + Math.random() * 40 + "px";
        box.appendChild(sp);
      }
      setTimeout(() => box.remove(), dur);
      return "prank";
    }
    if (t === "act") return runAct(g);
    if (t === "stealPick") return runStealPick(g);
    if (t === "ctl") return runCtl(g);
    if (t.startsWith("combo:")) {
      t.slice(6).split("+").forEach(p => { const [k, e] = p.split("="); runTroll({ ...g, troll: k, emoji: e }); });
      return "prank";
    }
    if (t === "monster") { const m = MONSTERS.find(x => x.id === g.m); if (m) monsterScare(m); return "prank"; }
    if (t === "animalEat") { animalEat(g.sp, g.name, g.hue, g.v); return "prank"; }
    if (t === "monsterV") { const m = MONSTERS.find(x => x.id === g.m); if (!m) return ""; const h = +g.h || 0, m2 = { ...m, name: `${g.adj || ""} ${m.name}`.trim(), skin: `hsl(${h} 62% 42%)`, dark: `hsl(${h} 70% 16%)` };
      const el = popup(`<div class="beast">${monsterSvg(m2)}</div><div class="scareName">${m.em} ${esc(m2.name)}</div>`, 2300); el.classList.add("full", "beastPop"); scream(m.scr, 100 + (+g.v || 0)); return "prank"; }
    if (t === "stealHalf") { const n = Math.floor(coins / 2); coins -= n; saveShop(); renderCoins(); toast(`😈 The owner stole half your coins (${n.toLocaleString()})!`); sfx.bad(); return "stolen"; }
    if (t === "stealBoosts") { const n = Object.values(inv).reduce((a, b) => a + (+b || 0), 0); for (const k in inv) inv[k] = 0; saveShop(); if (!$("#game").hidden && S && S.puzzle) render(); toast(`😈 The owner stole all ${n} of your power-ups!`); sfx.bad(); return "stolen"; }
    if (t === "freeze") { const el = document.createElement("div"); el.className = "trollFreeze"; el.innerHTML = "<b>🧊 FROZEN</b><small>by the owner</small>"; layer().appendChild(el); setTimeout(() => el.remove(), dur); return "prank"; }
    if (t === "blackout") {
      const el = document.createElement("div"); el.className = "trollDark"; layer().appendChild(el);
      const mv = e => { el.style.setProperty("--x", e.clientX + "px"); el.style.setProperty("--y", e.clientY + "px"); };
      addEventListener("pointermove", mv); setTimeout(() => { el.remove(); removeEventListener("pointermove", mv); }, dur); return "prank";
    }
    if (t === "invisible") { document.body.classList.add("troll-invisible"); setTimeout(() => document.body.classList.remove("troll-invisible"), dur); return "prank"; }
    if (t === "fakeBan") { popup(`<div class="tp1">🚫 BANNED</div><div class="tp2">You have been banned from Pack It forever.</div>`, 5000, "😜 Just kidding! Love, the owner"); sfx.bad(); return "prank"; }
    if (t === "silly") { sillyUntil = Date.now() + dur; return "prank"; }
    if (t === "fakeWin") { popup(`<div class="tp1">🤑 JACKPOT!</div><div class="tp2">You won 1,000,000 coins!</div>`, 5000, "…just kidding 😜 Love, the owner"); sfx.win(); return "prank"; }
    if (t === "fakeCrash") { popup(`<div class="tp1">⚠️ ERROR 0xBACKPACK</div><div class="tp2">Your backpack exploded. All items lost.</div>`, 5000, "😜 Gotcha! Everything's fine."); sfx.bad(); return "prank"; }
    if (t === "ram") { popup(`<div class="tp1">⏳ Downloading more RAM…</div><div class="bar"><i></i></div><div class="tp2">Please don't turn off your backpack</div>`, 7000, "😜 There's no such thing. Gotcha!"); return "prank"; }
    if (t === "noob") {
      const tag = $("#titleTag"), was = [tag.textContent, tag.hidden];
      tag.textContent = "Certified Noob"; tag.hidden = false;
      setTimeout(() => { tag.textContent = was[0]; tag.hidden = was[1]; }, dur);
      return "prank";
    }
    if (t === "message") { const el = popup(`<div class="tp1">💬 Message from the owner</div><div class="tp2"></div>`, 6000); el.querySelector(".tp2").textContent = String(g.text || "").slice(0, 140); sfx.pick(); return "prank"; }
    return "";
  }
  // A screeching scream: detuned saws with a wild wobble plus a noise burst. Loud, but capped
  // by a limiter so it can't blast past a safe level, and it stays silent when sound is off.
  // Horror-movie monster roar: an impact hit, a distorted rattling growl, a ripping shriek and a
  // roaring breath, all in a cave-like echo. A limiter caps the peak so it can't hurt ears, and
  // it stays silent when sound is off.
  // Every monster gets its own scream, built from start to end out of its own mix of horror sounds.
  function scream(p, vi) {
    if (muted) return;
    if (vi == null) vi = Math.floor(Math.random() * 46);
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      let sd = Math.imul(vi + 1, 2654435761) >>> 0;
      const R = () => { sd = (sd + 0x6D2B79F5) >>> 0; let z = sd; z = Math.imul(z ^ (z >>> 15), z | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61); return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
      const rr = (a, b) => a + (b - a) * R(), SR = actx.sampleRate, T = actx.currentTime + 0.02, pit = p && p[0] ? p[0] / 380 : 1;
      const lim = actx.createDynamicsCompressor(), master = actx.createGain();
      lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; master.gain.value = 1.6;
      const echo = actx.createDelay(1), fb = actx.createGain(), wet = actx.createGain();
      echo.delayTime.value = rr(0.05, 0.4); fb.gain.value = rr(0.15, 0.5); wet.gain.value = rr(0.2, 0.6);
      master.connect(lim); master.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(lim); lim.connect(actx.destination);
      const dist = amt => { const w = actx.createWaveShaper(), c = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = i / 1024 - 1; c[i] = (1 + amt) * x / (1 + amt * Math.abs(x)); } w.curve = c; return w; };
      const nbuf = actx.createBuffer(1, SR * 2, SR), nd = nbuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      const seg = (type, s0, d, peak) => {
        const s = T + s0, e = s + d, k = pit * rr(0.7, 1.45), out = actx.createGain(), dv = dist(rr(4, 90));
        out.gain.setValueAtTime(0.0001, s); out.gain.exponentialRampToValueAtTime(peak, s + rr(0.005, 0.08)); out.gain.setValueAtTime(peak, e - d * 0.25); out.gain.exponentialRampToValueAtTime(0.0001, e);
        dv.connect(out).connect(master);
        const osc = (ty, f) => { const o = actx.createOscillator(); o.type = ty; o.frequency.setValueAtTime(f, s); o.start(s); o.stop(e + 0.05); return o; };
        const noise = () => { const n = actx.createBufferSource(); n.buffer = nbuf; n.loop = true; n.playbackRate.value = rr(0.5, 1.5); n.start(s); n.stop(e + 0.05); return n; };
        const filt = (ty, f, q) => { const b = actx.createBiquadFilter(); b.type = ty; b.frequency.setValueAtTime(f, s); b.Q.value = q; return b; };
        const lfo = (rate, depth, param) => { const l = osc("sine", rate), g = actx.createGain(); g.gain.value = depth; l.connect(g).connect(param); };
        const gate = (rate, node) => { const g = actx.createGain(); g.gain.value = 0.5; lfo(rate, 0.5, g.gain); node.connect(g); return g; };
        switch (type) {
          case 0: [0, rr(5, 15), -rr(5, 15)].forEach(dt => { const o = osc("sawtooth", rr(500, 1100) * k); o.detune.value = dt * 10; o.frequency.exponentialRampToValueAtTime(rr(1800, 3400) * k, s + d * rr(0.2, 0.5)); o.frequency.exponentialRampToValueAtTime(rr(600, 1500) * k, e); lfo(rr(4, 13), rr(30, 160), o.frequency); o.connect(filt("bandpass", rr(1200, 2600) * k, rr(1, 5))).connect(dv); }); break; // wail
          case 1: { const g = gate(rr(6, 26), dv); [1, rr(1.03, 1.09), 1.5].forEach(m => { const o = osc("sawtooth", rr(40, 95) * m * k); o.frequency.linearRampToValueAtTime(rr(60, 140) * m * k, s + d * 0.4); o.frequency.linearRampToValueAtTime(rr(30, 70) * m * k, e); o.connect(g); }); break; } // growl
          case 2: { const o = osc("square", rr(800, 2600) * k); gate(rr(14, 55), dv); o.connect(gate(rr(14, 55), dv)); break; } // clicking mandibles
          case 3: { const c = osc("sine", rr(600, 1700) * k), m = osc("sine", rr(70, 420)), g = actx.createGain(); g.gain.setValueAtTime(rr(100, 400), s); g.gain.linearRampToValueAtTime(rr(1200, 4200), e); m.connect(g).connect(c.frequency); c.frequency.exponentialRampToValueAtTime(rr(900, 2600) * k, e); c.connect(dv); break; } // metal screech
          case 4: { const f = filt("lowpass", rr(250, 750) * k, rr(10, 25)); lfo(rr(4, 15), rr(200, 600), f.frequency); noise().connect(f).connect(dv); break; } // gurgle
          case 5: { const o = osc("square", 800), st = rr(0.02, 0.09); for (let i = 0; i < d / st; i++) o.frequency.setValueAtTime(rr(180, 3200) * k, s + i * st); o.connect(dv); break; } // glitch shriek
          case 6: { const b = filt("bandpass", rr(200, 600) * k, rr(6, 16)); b.frequency.exponentialRampToValueAtTime(rr(2200, 5200) * k, e); const g = actx.createGain(); g.gain.setValueAtTime(0.05, s); g.gain.exponentialRampToValueAtTime(2, e); noise().connect(b).connect(g).connect(dv); break; } // whisper to shriek
          case 7: [1, rr(1.05, 1.1), 1.5, 2].forEach(m => { const o = osc("sawtooth", rr(28, 52) * m * k); o.frequency.linearRampToValueAtTime(rr(35, 70) * m * k, s + d * 0.5); o.frequency.linearRampToValueAtTime(rr(22, 45) * m * k, e); o.connect(dv); }); break; // giant roar
          case 8: { const h = filt("highpass", rr(1800, 6000) * k, rr(0.5, 4)); noise().connect(h); h.connect(gate(rr(1.5, 9), dv)); break; } // hiss
          case 9: { const o = osc("sawtooth", 400), st = rr(0.09, 0.2), f0 = rr(500, 1300) * k, g = actx.createGain(); g.gain.value = 0; for (let i = 0; i < d / st; i++) { const tt = s + i * st; o.frequency.setValueAtTime(f0 * (1 - i * rr(0.01, 0.04)), tt); g.gain.setValueAtTime(1, tt); g.gain.setValueAtTime(0, tt + st * 0.55); } o.connect(filt("bandpass", f0 * 1.5, 2)).connect(g).connect(dv); break; } // cackle
          case 10: { const b0 = rr(180, 700) * k, gap = rr(0.18, 0.5); [1, 2.76, 5.4, 8.93, 13.3].forEach(r => { const o = osc("sine", b0 * r), g = actx.createGain(); g.gain.value = 0; for (let i = 0; i < d / gap; i++) { g.gain.setValueAtTime(0.6 / r ** 0.4, s + i * gap); g.gain.exponentialRampToValueAtTime(0.001, s + i * gap + gap * 0.9); } o.connect(g).connect(dv); }); break; } // clanging chains
          case 11: { const o = osc("sine", rr(40, 70)), g = actx.createGain(), beat = rr(0.35, 0.8); g.gain.value = 0; for (let i = 0; i < d / beat; i++) [0, beat * 0.28].forEach(off => { const tt = s + i * beat + off; g.gain.setValueAtTime(1.5, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.15); }); o.connect(g).connect(dv); break; } // heartbeat
          case 12: { const o = osc(R() < 0.5 ? "triangle" : "sawtooth", rr(700, 1400) * k); lfo(rr(1.5, 8), rr(300, 900) * k, o.frequency); o.connect(dv); break; } // siren
          case 13: { const rm = actx.createGain(); rm.gain.value = 0; lfo(rr(18, 70), 1, rm.gain); [1, 1.06, 1.5, 2.01].forEach(m => { const o = osc("sawtooth", rr(65, 150) * m * k); o.frequency.exponentialRampToValueAtTime(rr(40, 90) * m * k, e); o.connect(rm); }); rm.connect(filt("bandpass", rr(500, 1100), rr(1, 4))).connect(dv); break; } // demon voice
          case 14: { const o = osc("sawtooth", rr(700, 1600) * k); o.frequency.exponentialRampToValueAtTime(rr(1400, 3000) * k, e); o.connect(gate(rr(7, 32), dv)); break; } // stutter scream
          default: { const b = filt("bandpass", rr(1400, 4200) * k, rr(8, 20)), g = actx.createGain(); g.gain.value = 0; for (let i = 0; i < d * rr(14, 30); i++) { const tt = s + R() * d; g.gain.setValueAtTime(2, tt); g.gain.setValueAtTime(0, tt + rr(0.005, 0.02)); } noise().connect(b).connect(g).connect(dv); } // rattling bones
        }
      };
      const a0 = vi % 16, a1 = (a0 + 1 + Math.floor(vi / 16) * 5) % 16, used = [a0, a1];
      const pick = () => { let k; do k = Math.floor(R() * 16); while (used.includes(k)); used.push(k); return k; };
      const m1 = pick(), m2 = pick(), e1 = pick(), e2 = pick();
      const L = rr(2.8, 4), c1 = L * rr(0.22, 0.34), c2 = L * rr(0.5, 0.66);
      seg(a0, 0, c1 + 0.15, rr(0.7, 1)); seg(a1, rr(0, 0.12), c1 + 0.1, rr(0.5, 0.9));
      seg(m1, c1, c2 - c1 + 0.15, rr(0.7, 1)); seg(m2, c1 + rr(0, 0.2), c2 - c1, rr(0.5, 0.9));
      seg(e1, c2, L - c2, rr(0.7, 1)); seg(e2, c2 + rr(0, 0.3), L - c2, rr(0.5, 0.9));
    } catch (e) { console.warn("Pack It scream failed", e); }
  }
  const fart = () => { tone(95, 0.35, "sawtooth", 0.09, 45); tone(70, 0.3, "square", 0.04, 40, 0.05); };
  ["drop", "snap", "rotate", "pick"].forEach(k => { const orig = sfx[k]; sfx[k] = () => (Date.now() < sillyUntil ? (k === "pick" ? tone(200, 0.25, "sine", 0.08, 700) : fart()) : orig()); });

  /* ---------------- monster jumpscares (all original Pack It monsters) ---------------- */
  const MONSTERS = [
    { id: "shark", name: "Suitcase Shark", em: "🦈", shape: "box", skin: "#6b7f92", dark: "#2c3846", eyes: [[110, 150, 16], [290, 150, 16]], eyeCol: "#000", pupil: "#fff", teeth: 15, extra: "fin", scr: [260, 1.4, 22] },
    { id: "goblin", name: "Sock Goblin", em: "🧦", shape: "round", skin: "#4f9a3a", dark: "#1f4a16", eyes: [[130, 160, 34], [270, 160, 34]], eyeCol: "#ffe21a", pupil: "#000", teeth: 9, extra: "ears", scr: [520, 1.8, 40] },
    { id: "cyclops", name: "Cyclops Slime", em: "👁️", shape: "blob", skin: "#7a2cc9", dark: "#36105c", eyes: [[200, 150, 70]], eyeCol: "#fff", pupil: "#c40000", teeth: 12, extra: "drips", scr: [180, 1.2, 15] },
    { id: "robot", name: "Glitch Robot", em: "🤖", shape: "box", skin: "#8d99a6", dark: "#3c4550", eyes: [[120, 150, 26, "sq"], [280, 150, 26, "sq"]], eyeCol: "#ff1a1a", pupil: "#ffe0e0", teeth: 10, extra: "antenna", scr: [340, 1.6, 60] },
    { id: "spider", name: "Spider Queen", em: "🕷️", shape: "round", skin: "#1b1b24", dark: "#000", eyes: [[150, 120, 16], [250, 120, 16], [110, 160, 22], [290, 160, 22], [165, 175, 12], [235, 175, 12], [130, 95, 9], [270, 95, 9]], eyeCol: "#ff1a1a", pupil: "#ffb0b0", teeth: 6, extra: "legs", scr: [600, 2, 50] },
    { id: "pumpkin", name: "Pumpkin Brute", em: "🎃", shape: "pumpkin", skin: "#e8711a", dark: "#7a3206", eyes: [[125, 160, 38, "tri"], [275, 160, 38, "tri"]], eyeCol: "#ffd21a", pupil: "#fff6a8", teeth: 7, extra: "stem", scr: [220, 1.3, 30] },
    { id: "jester", name: "Grinning Jester", em: "🃏", shape: "round", skin: "#ece6e0", dark: "#7a6a6a", eyes: [[130, 150, 28], [270, 150, 28]], eyeCol: "#000", pupil: "#ff2020", teeth: 18, extra: "jester", scr: [700, 2.2, 70] },
    { id: "zombie", name: "Zombie Hiker", em: "🧟", shape: "round", skin: "#7d9a6a", dark: "#344a2a", eyes: [[130, 160, 26], [270, 160, 18]], eyeCol: "#f4f0c0", pupil: "#600", teeth: 8, extra: "hat", scr: [150, 1.1, 12] },
    { id: "skull", name: "Skull Phantom", em: "💀", shape: "skull", skin: "#e9e4d4", dark: "#8a8470", eyes: [[130, 170, 42], [270, 170, 42]], eyeCol: "#000", pupil: "#ff1a1a", teeth: 12, extra: "none", scr: [300, 1.5, 35] },
    { id: "wolf", name: "Moon Wolf", em: "🐺", shape: "round", skin: "#596273", dark: "#232833", eyes: [[130, 150, 24, "al"], [270, 150, 24, "al"]], eyeCol: "#ffcc00", pupil: "#000", teeth: 12, extra: "ears", scr: [440, 1.9, 8] },
    { id: "alien", name: "Void Alien", em: "👽", shape: "blob", skin: "#8fae9a", dark: "#3d5446", eyes: [[125, 150, 44, "al"], [275, 150, 44, "al"]], eyeCol: "#000", pupil: "#4af", teeth: 10, extra: "antenna", scr: [900, 2.4, 90] }
  ];
  function monsterSvg(m) {
    const k = m.skin, d = m.dark, teeth = n => Array.from({ length: n }, (_, i) => `<path d="M${50 + i * (300 / n)} 0 L${50 + (i + .5) * (300 / n)} 44 L${50 + (i + 1) * (300 / n)} 0Z" fill="#f4f0e0" stroke="#000" stroke-width="3"/>`).join("");
    const body = {
      box: `<rect x="20" y="40" width="360" height="410" rx="40" fill="${k}" stroke="#000" stroke-width="6"/><rect x="150" y="10" width="100" height="40" rx="12" fill="none" stroke="${d}" stroke-width="16"/>`,
      round: `<ellipse cx="200" cy="250" rx="185" ry="205" fill="${k}" stroke="#000" stroke-width="6"/>`,
      blob: `<path d="M200 30 C330 20 390 120 380 250 C395 380 320 455 200 450 C80 455 5 380 20 250 C10 120 70 40 200 30Z" fill="${k}" stroke="#000" stroke-width="6"/>`,
      skull: `<path d="M200 20 C330 20 385 110 380 220 C378 280 350 300 340 330 L340 450 L60 450 L60 330 C50 300 22 280 20 220 C15 110 70 20 200 20Z" fill="${k}" stroke="#000" stroke-width="6"/><path d="M190 230 L200 200 L210 230Z" fill="#000"/>`,
      pumpkin: `<ellipse cx="120" cy="250" rx="110" ry="200" fill="${d}"/><ellipse cx="280" cy="250" rx="110" ry="200" fill="${d}"/><ellipse cx="200" cy="250" rx="150" ry="205" fill="${k}" stroke="#000" stroke-width="6"/>`
    }[m.shape];
    const extra = {
      fin: `<path d="M170 40 L230 -40 L250 40Z" fill="${d}" stroke="#000" stroke-width="5"/>`,
      ears: `<path d="M40 120 L60 -10 L150 70Z" fill="${d}" stroke="#000" stroke-width="5"/><path d="M360 120 L340 -10 L250 70Z" fill="${d}" stroke="#000" stroke-width="5"/>`,
      drips: `<path d="M80 420 q10 50 20 0 M160 440 q10 60 20 0 M290 430 q10 45 20 0" stroke="${k}" stroke-width="18" fill="none" stroke-linecap="round"/>`,
      antenna: `<path d="M200 40 L200 -20" stroke="#000" stroke-width="8"/><circle class="eye" cx="200" cy="-24" r="16" fill="#ff1a1a"/>`,
      legs: [0, 1, 2, 3].map(i => `<path d="M60 ${200 + i * 50} L${-30 - i * 5} ${120 + i * 80}" stroke="#000" stroke-width="18"/><path d="M340 ${200 + i * 50} L${430 + i * 5} ${120 + i * 80}" stroke="#000" stroke-width="18"/>`).join(""),
      stem: `<path d="M190 50 q-5 -40 25 -60" stroke="#3a5a12" stroke-width="22" fill="none" stroke-linecap="round"/>`,
      jester: `<path d="M30 110 L110 -20 L200 70 L290 -20 L370 110Z" fill="#8a1030" stroke="#000" stroke-width="5"/><circle cx="110" cy="-20" r="16" fill="#ffd21a"/><circle cx="290" cy="-20" r="16" fill="#ffd21a"/><path d="M90 200 l20 40 M310 200 l-20 40" stroke="#1b1b24" stroke-width="6"/>`,
      hat: `<rect x="0" y="70" width="400" height="26" rx="12" fill="#5b4a2a" stroke="#000" stroke-width="5"/><path d="M80 75 Q90 0 200 0 Q310 0 320 75Z" fill="#7a6438" stroke="#000" stroke-width="5"/><path d="M230 120 l40 20 M240 140 l20 -30 M250 150 l15 -32" stroke="#2a1010" stroke-width="5"/>`,
      none: ""
    }[m.extra];
    const eyes = m.eyes.map(([x, y, r, t]) => {
      const sh = t === "sq" ? `<rect x="${x - r}" y="${y - r * .6}" width="${r * 2}" height="${r * 1.2}" fill="${m.eyeCol}" class="eye"/>`
        : t === "tri" ? `<path d="M${x - r} ${y + r * .7} L${x} ${y - r} L${x + r} ${y + r * .7}Z" fill="${m.eyeCol}" class="eye"/>`
        : t === "al" ? `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .62}" transform="rotate(${x < 200 ? 20 : -20} ${x} ${y})" fill="${m.eyeCol}" class="eye"/>`
        : `<circle cx="${x}" cy="${y}" r="${r}" fill="${m.eyeCol}" class="eye"/>`;
      return sh + `<circle cx="${x}" cy="${y}" r="${Math.max(4, r * .35)}" fill="${m.pupil}"/>`;
    }).join("");
    const brows = m.eyes.length <= 2 ? m.eyes.map(([x, y, r]) => `<path d="M${x - r - 18} ${y - r - 22} L${x + r + 12} ${y - r + 4}" transform="${x > 200 ? `scale(-1 1) translate(${-2 * x} 0)` : ""}" stroke="#000" stroke-width="12" stroke-linecap="round"/>`).join("") : "";
    return `<svg viewBox="0 -50 400 510" aria-label="${m.name}">${m.extra === "legs" ? extra : ""}${body}${m.extra !== "legs" ? extra : ""}${eyes}${brows}
      <rect x="50" y="262" width="300" height="140" rx="24" fill="#0a0000"/><path d="M130 380 Q200 320 270 380 Q200 350 130 380Z" fill="#a8102a"/>
      <g class="jawTop"><rect x="44" y="240" width="312" height="22" rx="8" fill="${d}" stroke="#000" stroke-width="3"/><g transform="translate(0 262)">${teeth(m.teeth)}</g></g>
      <g class="jawBot"><g transform="translate(0 402) scale(1 -1)">${teeth(m.teeth)}</g><rect x="44" y="402" width="312" height="22" rx="8" fill="${d}" stroke="#000" stroke-width="3"/></g></svg>`;
  }
  function monsterScare(m) {
    const el = popup(`<div class="beast">${monsterSvg(m)}</div><div class="scareName">${m.em} ${esc(m.name)}</div>`, 2300);
    el.classList.add("full", "beastPop");
    scream(m.scr, Math.max(0, MONSTERS.indexOf(m)));
  }

  /* ---------------- quiz questions for battles ---------------- */
  const CAPITALS = [["France", "Paris"], ["Japan", "Tokyo"], ["Italy", "Rome"], ["Spain", "Madrid"], ["Germany", "Berlin"], ["Canada", "Ottawa"], ["Australia", "Canberra"], ["Brazil", "Brasília"], ["Egypt", "Cairo"], ["Kenya", "Nairobi"], ["India", "New Delhi"], ["China", "Beijing"], ["Mexico", "Mexico City"], ["Argentina", "Buenos Aires"], ["Russia", "Moscow"], ["United Kingdom", "London"], ["Ireland", "Dublin"], ["Norway", "Oslo"], ["Sweden", "Stockholm"], ["Greece", "Athens"], ["Portugal", "Lisbon"], ["Netherlands", "Amsterdam"], ["Thailand", "Bangkok"], ["South Korea", "Seoul"], ["New Zealand", "Wellington"], ["Peru", "Lima"], ["Turkey", "Ankara"], ["Poland", "Warsaw"], ["Chile", "Santiago"], ["Vietnam", "Hanoi"], ["United States", "Washington, D.C."], ["Indonesia", "Jakarta"]];
  const FLAGS = { France: "FR", Japan: "JP", Italy: "IT", Spain: "ES", Germany: "DE", Canada: "CA", Australia: "AU", Brazil: "BR", Egypt: "EG", Kenya: "KE", India: "IN", China: "CN", Mexico: "MX", Argentina: "AR", Russia: "RU", "United Kingdom": "GB", Ireland: "IE", Norway: "NO", Sweden: "SE", Greece: "GR", Portugal: "PT", Netherlands: "NL", Thailand: "TH", "South Korea": "KR", "New Zealand": "NZ", Peru: "PE", Turkey: "TR", Poland: "PL", Chile: "CL", Vietnam: "VN", "United States": "US", Indonesia: "ID" };
  const flagOf = c => [...FLAGS[c]].map(ch => String.fromCodePoint(0x1F1E6 + ch.charCodeAt(0) - 65)).join("");
  const SCIENCE = [
    ["What planet is closest to the Sun?", "Mercury", "Venus", "Mars", "Earth"], ["What gas do plants breathe in?", "Carbon dioxide", "Oxygen", "Helium", "Nitrogen"],
    ["How many legs does an insect have?", "6", "8", "4", "10"], ["What is H₂O?", "Water", "Salt", "Air", "Sugar"],
    ["Which is the biggest planet?", "Jupiter", "Saturn", "Earth", "Neptune"], ["What do bees make?", "Honey", "Milk", "Silk", "Wax paper"],
    ["What force pulls things down to Earth?", "Gravity", "Magnetism", "Friction", "Wind"], ["How many bones are in an adult human?", "206", "106", "306", "56"],
    ["Which organ pumps blood?", "Heart", "Lungs", "Liver", "Brain"], ["Water freezes at…", "0 °C", "10 °C", "100 °C", "-20 °C"],
    ["Water boils at sea level at…", "100 °C", "50 °C", "200 °C", "80 °C"], ["What is the closest star to Earth?", "The Sun", "Sirius", "Polaris", "Vega"],
    ["Which animal is a mammal?", "Dolphin", "Shark", "Trout", "Octopus"], ["What colour do you get mixing blue and yellow?", "Green", "Purple", "Orange", "Brown"],
    ["How many planets are in our solar system?", "8", "9", "7", "10"], ["What part of a plant takes in water?", "Roots", "Petals", "Leaves", "Seeds"],
    ["Which is a liquid at room temperature?", "Mercury", "Iron", "Gold", "Copper"], ["What do caterpillars turn into?", "Butterflies", "Beetles", "Bees", "Spiders"],
    ["Which planet is called the Red Planet?", "Mars", "Venus", "Jupiter", "Mercury"], ["What is the hardest natural material?", "Diamond", "Gold", "Granite", "Glass"],
    ["What does a thermometer measure?", "Temperature", "Weight", "Speed", "Height"], ["Which gas do we need to breathe?", "Oxygen", "Carbon dioxide", "Hydrogen", "Neon"],
    ["How many hearts does an octopus have?", "3", "1", "2", "8"], ["What is the largest ocean?", "Pacific", "Atlantic", "Indian", "Arctic"],
    ["Sound travels fastest through…", "Solids", "Air", "Space", "Gas"], ["What is the biggest animal ever?", "Blue whale", "T. rex", "Elephant", "Giraffe"],
    ["What makes a rainbow?", "Light bending in rain", "Clouds melting", "Wind", "Moonlight"], ["Which planet has big rings?", "Saturn", "Mars", "Mercury", "Venus"],
    ["What do you call a baby frog?", "Tadpole", "Kitten", "Cub", "Foal"], ["The Moon goes around the…", "Earth", "Sun only", "Mars", "Stars"]
  ];
  const WORDS = ["because", "friend", "beautiful", "necessary", "separate", "definitely", "tomorrow", "believe", "library", "February", "calendar", "different", "favourite", "island", "knowledge", "neighbour", "rhythm", "surprise", "Wednesday", "weird", "accommodate", "government", "restaurant", "temperature", "embarrass", "occasion", "backpack", "adventure", "suitcase", "passport"];
  function misspell(w, R) {
    const out = new Set();
    for (let tries = 0; out.size < 3 && tries < 40; tries++) {
      const i = 1 + Math.floor(R() * (w.length - 2)), k = Math.floor(R() * 3);
      const v = k === 0 ? w.slice(0, i) + w.slice(i + 1) : k === 1 ? w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2) : w.slice(0, i) + w[i] + w.slice(i);
      if (v !== w && v.length > 2) out.add(v);
    }
    return [...out];
  }
  const QUIZ = [["math", "🧮 Math", "Add, take away, times and divide"], ["times", "✖️ Times tables", "2 to 12 times tables"], ["capitals", "🏛️ Capitals", "Name the capital city"],
    ["flags", "🚩 Flags", "Which country is this flag?"], ["science", "🔬 Science", "Science and nature facts"], ["spelling", "🔤 Spelling", "Pick the right spelling"], ["mix", "🎲 Mix", "A bit of everything"]];
  function makeQ(cat, R) {
    const pick = a => a[Math.floor(R() * a.length)];
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const numQ = (q, ans) => { const w = new Set(); while (w.size < 3) { const d = ans + (Math.floor(R() * 10) - 5 || 7); if (d !== ans && d >= 0) w.add(d); } return { q, a: String(ans), opts: shuffle([ans, ...w].map(String)) }; };
    if (cat === "mix") cat = pick(QUIZ.slice(0, 6))[0];
    if (cat === "times") { const a = 2 + Math.floor(R() * 11), b = 2 + Math.floor(R() * 11); return numQ(`${a} × ${b}`, a * b); }
    if (cat === "math") {
      const op = Math.floor(R() * 4), a = 2 + Math.floor(R() * 60), b = 2 + Math.floor(R() * 40);
      if (op === 0) return numQ(`${a} + ${b}`, a + b);
      if (op === 1) return numQ(`${Math.max(a, b)} − ${Math.min(a, b)}`, Math.abs(a - b));
      if (op === 2) { const x = 2 + Math.floor(R() * 12), y = 2 + Math.floor(R() * 12); return numQ(`${x} × ${y}`, x * y); }
      const y = 2 + Math.floor(R() * 10), ans = 2 + Math.floor(R() * 12); return numQ(`${y * ans} ÷ ${y}`, ans);
    }
    if (cat === "capitals" || cat === "flags") {
      const c = pick(CAPITALS), others = shuffle(CAPITALS.filter(x => x !== c)).slice(0, 3);
      if (cat === "capitals") return { q: `Capital of ${c[0]}?`, a: c[1], opts: shuffle([c, ...others].map(x => x[1])) };
      return { q: flagOf(c[0]), big: true, a: c[0], opts: shuffle([c, ...others].map(x => x[0])) };
    }
    if (cat === "science") { const [q, a, ...w] = pick(SCIENCE); return { q, a, opts: shuffle([a, ...w]) }; }
    const w = pick(WORDS); return { q: "Which is spelled right?", a: w, opts: shuffle([w, ...misspell(w, R)]) };
  }

  /* ---------------- friends ---------------- */
  let creators = new Set();
  // YouTubers the owner marks: everyone sees their ⭐, and the owner gets them as friends automatically.
  function listenCreators() {
    if (!db) return;
    try {
      db.collection("creators").onSnapshot(s => {
        creators = new Set(s.docs.map(d => d.id));
        if (isAdmin) {
          let added = 0;
          s.docs.forEach(d => { if (d.id !== uid && !friends.some(f => f.id === d.id)) { const p = allPlayers.find(x => x.id === d.id) || players.find(x => x.id === d.id); friends.push({ id: d.id, name: (p && p.name) || d.data().name || "YouTuber", avatar: (p && p.avatar) || {} }); added++; } });
          if (added) { saveFriends(); toast(`⭐ ${added} YouTuber${added === 1 ? "" : "s"} added to your friends`); }
        }
        if (!$("#adminOv").hidden) renderAdmin();
        if (!$("#friendsOv").hidden) renderFriends();
      });
    } catch {}
  }
  let friends = LS.get("packit.friends", []), allPlayers = [], friendQ = "", friendView = "list";
  const saveFriends = () => { LS.set("packit.friends", friends); LS.set("packit.friendsAt", Date.now()); if (db && uid) db.doc(ud("friends")).set({ list: friends, at: Date.now() }).catch(() => {}); renderSocialBtns(); };
  /* ---------------- 💬 Chat: the nice-words filter ----------------
     Players can talk about anything, but rude, mean or inappropriate words are changed into nice ones.
     It runs when a message is sent AND when it is shown, so nothing rude gets through either way. */
  const NICE = (() => {
    const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];
    const seedOf = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
    // Sad things a player says about themselves: the whole message becomes kind, and they get a caring note.
    const SAD = [/\b(kill|hurt|cut)\s*(my\s*self|myself|me)\b/, /\bkms\b/, /\b(want|wanna|going|gonna)\s*(to\s*)?die\b/, /\bend\s*(it\s*all|my\s*life)\b/, /\bsuicid/, /\bhate\s*my\s*life\b/, /\bno\s*(one|body)\s*(loves|likes|cares about)\s*me\b/, /\bi\s*(should|wish i)\s*(just\s*)?(die|disappear|was dead|were dead)\b/];
    const SAD_SAY = ["I'm having a tough day. Sending good vibes 💙", "Feeling a bit down today, but I'll keep going 💙", "Not my best day, but tomorrow's a new one 🌈"];
    // Mean things a player says about themselves: turned into kind things.
    const SELF = [[/\bi\s*('?m|am)\s*(so\s*|really\s*|such\s*an?\s*|an?\s*)?(stupid|dumb|ugly|useless|worthless|trash|garbage|a\s*loser|loser|an\s*idiot|idiot|fat|bad at everything|pathetic|a\s*failure|failure)\b/gi, ["I'm awesome", "I'm doing my best", "I'm learning and getting better", "I'm pretty cool"]],
                  [/\bi\s*(suck|stink)\b/gi, ["I'm getting better", "I'm improving"]], [/\bi\s*hate\s*(my\s*self|myself|me)\b/gi, ["I'm proud of myself", "I believe in myself"]]];
    // Swear words → silly nice words
    const SWEAR = ["fuck", "phuck", "motherfuck", "shit", "bitch", "biatch", "cunt", "bastard", "asshole", "arsehole", "dickhead", "bullshit", "dipshit", "jackass", "wanker", "bollocks", "goddamn"];
    const SWEAR_W = ["fck", "fk", "fuk", "fuq", "sht", "shite", "ass", "arse", "prick", "twat", "piss", "pissed", "crap", "damn", "dammit", "bloody", "wtf", "stfu", "omfg", "fml", "ffs", "lmfao", "af"];
    const SWEAR_NICE = ["fudge", "sugar", "fiddlesticks", "jeepers", "golly", "cheese and crackers", "holy guacamole", "oh my goodness", "flapjacks", "gee whiz", "sweet potatoes", "cowabunga"];
    const SWEAR_FIX = { wtf: "what the fudge", stfu: "please be quiet", omfg: "oh my goodness", fml: "oh fiddlesticks", ffs: "for goodness sake", lmfao: "haha", pissed: "grumpy", "goddamn": "goodness", "dammit": "darn it", "damn": "darn", "crap": "crumbs", "bloody": "super" };
    // Grown-up / rude-body words → hidden
    const ADULT = ["porn", "porno", "sex", "sexy", "sexual", "nude", "nudes", "naked", "boob", "boobs", "tits", "titty", "penis", "vagina", "dick", "cock", "pussy", "horny", "orgasm", "condom", "rape", "rapist", "molest", "pedo", "xxx", "onlyfans", "hentai", "thot", "slut", "whore", "hoe", "nsfw", "dildo", "cum", "erection", "masturbat", "stripper", "cocaine", "meth", "vape", "vodka", "drunk"];
    // Hateful words → friendly words
    const HATE = ["nigg", "fagg", "retard"], HATE_W = ["nigga", "niga", "fag", "fags", "tranny", "spastic", "spaz", "chink", "kike", "nazi", "nazis", "hitler", "kkk", "paki", "gook", "wetback", "coon", "dyke"];
    const HATE_NICE = ["friend", "buddy", "pal", "legend", "superstar"];
    // Mean words aimed at others → compliments
    const MEAN = { stupid: "smart", dumb: "awesome", dumbass: "superstar", idiot: "legend", idiots: "legends", moron: "genius", morons: "geniuses", loser: "winner", losers: "winners", ugly: "amazing", fat: "fantastic", trash: "treasure", garbage: "gold", noob: "pro", noobs: "pros", n00b: "pro", nub: "pro", lame: "cool", weirdo: "wonderful person", freak: "star", pathetic: "brilliant", worthless: "priceless", useless: "useful", annoying: "funny", gross: "great", disgusting: "delightful", dork: "champ", nerd: "genius", clown: "comedian", jerk: "pal", scumbag: "sweetheart", bozo: "buddy", hate: "love", hates: "loves", hated: "loved", sucks: "rocks", suck: "rock", stinks: "rules", stink: "rule", trashy: "classy", cringe: "cool", bully: "buddy", kill: "hug", killed: "hugged", killing: "hugging", murder: "cuddle", die: "dance", stab: "tickle", punch: "high-five", slap: "high-five", dummy: "smarty", dumbo: "champ", simp: "sweetie" };
    const PHRASES = [[/\bshut\s*up\b/gi, "let's chill"], [/\bgo\s*away\b/gi, "let's play"], [/\bget\s*lost\b/gi, "let's team up"], [/\bnobody\s*likes\s*you\b/gi, "everybody likes you"], [/\bno\s*one\s*likes\s*you\b/gi, "everyone likes you"], [/\byou('?re|\s*are)\s*not\s*my\s*friend\b/gi, "you're my friend"], [/\bi\s*don'?t\s*like\s*you\b/gi, "I like you"], [/\bkill\s*your\s*self\b|\bkill\s*yourself\b|\bgo\s*die\b|\bkys\b/gi, "have an awesome day"], [/\blet'?s\s*fight\b/gi, "let's race"], [/\bi('?ll|\s*will)\s*(find|get)\s*you\b/gi, "I'll beat you at Pack It"], [/\bmind\s*your\s*own\s*business\b/gi, "let's keep playing"], [/\bwho\s*asked\b/gi, "good point"], [/\bl\s*\+\s*ratio\b|\bratio\b/gi, "nice one"], [/\bskill\s*issue\b/gi, "good try"], [/\bf+[\s*.]+(you|u)\b/gi, "bless you"], [/\bf+[\s*.]+off\b/gi, "see you later"]];
    // Keeping players safe: no phone numbers, emails, addresses, links or passwords in chat
    const PRIVATE = [[/[\w.+-]+@[\w-]+\.[\w.-]+/g, "🔒 (email hidden for safety)"], [/\b(?:https?:\/\/|www\.)\S+|\b\S+\.(?:com|net|org|io|gg|co|au|uk|us|xyz|ly|me|tv)(?:\/\S*)?\b/gi, "🔒 (link hidden for safety)"], [/(?:\+?\d[\s-]?){7,}/g, "🔒 (number hidden for safety)"], [/\b(my\s*)?(password|passcode|pin)\s*(is|:)\s*\S+/gi, "🔒 (password hidden: never share it!)"], [/\b\d{1,5}\s+\w+\s+(street|st|road|rd|avenue|ave|lane|ln|drive|dr|court|ct|crescent|cres|place|pl|boulevard|blvd|way)\b/gi, "🔒 (address hidden for safety)"], [/\bi\s*live\s*(at|on|in)\s+[^.!?,]+/gi, "I live on planet Earth 🌍"]];
    const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i", "|": "i", "+": "t", "8": "b" };
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const loose = w => w.split("").map(c => esc(c) + "+").join("[\\s._*\\-]*");     // f.u.c.k, fuuuck, f u c k
    const RX = (list, whole) => new RegExp((whole ? "\\b(" : "(") + list.slice().sort((a, b) => b.length - a.length).map(loose).join("|") + (whole ? ")s?\\b" : ")[a-z]*"), "gi");
    const R_SWEAR = RX(SWEAR, false), R_SWEAR_W = RX(SWEAR_W, true), R_ADULT = RX(ADULT, true), R_HATE = RX(HATE, false), R_HATE_W = RX(HATE_W, true), R_MEAN = RX(Object.keys(MEAN), true);
    // Words that contain a bad bit but are fine: "class", "Scunthorpe", "assassin", "cocktail", "shitake"? → we only match whole words for those lists
    const deleet = s => s.replace(/[013457@$!|+8](?=[a-z]|$)|(?<=[a-z])[013457@$!|+8]/gi, c => LEET[c] || c);
    function clean(raw) {
      let t = String(raw || "").replace(/[\u0000-\u001f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u206f\ufeff]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
      t = t.replace(/(.)\1{5,}/g, "$1$1$1");          // "aaaaaaaa" → "aaa"
      const seed = seedOf(t); let changed = false, sad = false, priv = false;
      const low = deleet(t.toLowerCase());
      if (SAD.some(r => r.test(low))) return { text: pick(SAD_SAY, seed), changed: true, sad: true, priv: false };
      // Work on a de-leeted copy only where it matters, so normal numbers stay
      let s = t;
      // Shouting: ALL CAPS becomes normal
      if (s.length > 8 && s === s.toUpperCase() && /[A-Z]{6}/.test(s)) { s = s[0] + s.slice(1).toLowerCase(); changed = true; }
      for (const [r, rep] of PRIVATE) s = s.replace(r, () => { priv = true; changed = true; return rep; });
      const fix = (r, fn) => { const before = s; s = s.replace(r, fn); const d = deleet(s); if (d !== s) { const d2 = d.replace(r, fn); if (d2 !== d) s = d2; } if (s !== before) changed = true; };
      for (const [r, opts] of SELF) fix(r, (m) => pick(opts, seed + m.length));
      for (const [r, rep] of PHRASES) fix(r, () => rep);
      fix(R_HATE, (m) => pick(HATE_NICE, seed + m.length)); fix(R_HATE_W, (m) => pick(HATE_NICE, seed + m.length));
      fix(R_ADULT, () => "🌸");
      const sw = (m) => { const k = m.toLowerCase().replace(/[^a-z]/g, ""); return SWEAR_FIX[k] || (k === "af" ? "super" : k === "ass" || k === "arse" ? "bottom" : pick(SWEAR_NICE, seed + m.length)); };
      fix(R_SWEAR, sw); fix(R_SWEAR_W, sw);
      const R_AFTER = new RegExp("\\b(" + SWEAR_NICE.join("|") + "|darn|crumbs|bottom)\\s+(off|you|u)\\b", "gi");
      s = s.replace(R_AFTER, (m, a, b) => b.toLowerCase() === "off" ? "see you later" : "bless you");
      fix(R_MEAN, (m) => { const k = m.toLowerCase().replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1"); const k2 = Object.keys(MEAN).find(w => w.replace(/(.)\1+/g, "$1") === k || w + "s" === k) || k; const v = MEAN[k2] || "nice"; return m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase() ? v[0].toUpperCase() + v.slice(1) : v; });
      return { text: s.trim() || "👋", changed, sad, priv };
    }
    return { clean };
  })();
  /* ---------------- 💬 Chat: talk to everyone, or to one player ---------------- */
  let chatHist = LS.get("packit.chatPeople", []), chatPeopleMode = "list";
  const chatRemember = (id, name, last, at, mine) => { if (!id || id === uid) return; const o = chatHist.find(x => x.id === id) || {}; chatHist = [{ ...o, id, name: name || o.name, last: last != null ? last : o.last, at: Math.max(at || 0, o.at || 0), mine: last != null ? !!mine : o.mine }, ...chatHist.filter(x => x.id !== id)].slice(0, 200); LS.set("packit.chatPeople", chatHist); };
  let chatRoom = "all", chatPeer = null, chatUnsub = null, chatMsgs = [], chatLastSend = 0, chatView = "room", chatQ = "", chatInbox = [], chatInboxOn = false;
  const dmRoom = (a, b) => "dm_" + [a, b].sort().join("__");
  const chatTime = t => { const d = new Date(t || 0), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString([], { day: "numeric", month: "short" }); };
  function chatUnread() { return chatInbox.filter(x => x.unread).length; }
  function renderChatBadge() { const n = chatUnread(); document.querySelectorAll(".chatBadge").forEach(b => { b.textContent = n > 99 ? "99+" : n; b.hidden = !n; }); }
  function listenInbox() {
    if (chatInboxOn || !db || !uid) return; chatInboxOn = true;
    try { db.collection("inbox").where("to", "==", uid).onSnapshot(s => {
      const before = chatUnread();
      chatInbox = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x && x.from && x.to === uid).sort((a, b) => b.at - a.at);
      chatInbox.forEach(x => { const h = chatHist.find(y => y.id === x.from); if (!h || (h.at || 0) < x.at) chatRemember(x.from, x.name, x.last, x.at, false); });
      // If this chat is open right now, it's already read
      if (!$("#chatOv").hidden && chatPeer) chatInbox.filter(x => x.from === chatPeer.id && x.unread).forEach(x => { x.unread = false; db.doc(`inbox/${x.id}`).update({ unread: false }).catch(() => {}); });
      const n = chatUnread(); renderChatBadge();
      if (n > before && $("#chatOv").hidden) { const x = chatInbox.find(m => m.unread); if (x) toast(`💬 ${x.name}: ${NICE.clean(x.last).text.slice(0, 60)}`); }
      if (!$("#chatOv").hidden && chatView === "people") renderChat();
    }); } catch {}
  }
  function openChat(room, peer) {
    $("#chatOv").hidden = false;
    if (!db || !uid) { chatView = "off"; renderChat(); return; }
    listenInbox(); if (!allPlayers.length) loadAllPlayers().then(() => { if (chatView === "people") renderChat(); });
    openRoom(room || chatRoom, peer === undefined ? chatPeer : peer);
  }
  function closeChat() { $("#chatOv").hidden = true; if (chatUnsub) { try { chatUnsub(); } catch {} chatUnsub = null; } }
  function openRoom(room, peer) {
    if (chatUnsub) { try { chatUnsub(); } catch {} chatUnsub = null; }
    chatRoom = room; chatPeer = peer || null; chatView = "room"; chatMsgs = []; renderChat();
    if (chatPeer) chatInbox.filter(x => x.from === chatPeer.id && x.unread).forEach(x => { x.unread = false; db.doc(`inbox/${x.id}`).update({ unread: false }).catch(() => {}); });
    renderChatBadge();
    try { chatUnsub = db.collection(`chats/${room}/m`).orderBy("at", "desc").limit(80).onSnapshot(s => {
      if (chatRoom !== room) return;
      chatMsgs = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(m => m && typeof m.text === "string").sort((a, b) => a.at - b.at).slice(-80);
      drawMsgs();
    }); } catch { $("#chatList").innerHTML = `<p class="muted">Couldn't load chat. Check you're online.</p>`; }
  }
  function msgHtml(m) {
    const me = m.from === uid, t = NICE.clean(m.text).text, nm = NICE.clean(m.name || "Player").text;
    const del = isAdmin && !me ? `<button class="chatDel" data-chatdel="${esc(m.id)}" aria-label="Delete message" title="Delete (admin)">🗑️</button>` : "";
    return `<div class="msg ${me ? "me" : "them"}">${me ? "" : `<b>${esc(nm)}</b>`}<p>${esc(t)}</p><small>${chatTime(m.at)}</small>${del}</div>`;
  }
  function drawMsgs() {
    const L = $("#chatList"); if (!L) return;
    const atBottom = L.scrollHeight - L.scrollTop - L.clientHeight < 80;
    L.innerHTML = chatMsgs.length ? chatMsgs.map(msgHtml).join("") : `<p class="muted chatEmpty">${chatPeer ? `No messages with ${esc(chatPeer.name)} yet. Say hi! 👋` : "No messages yet. Be the first to say hi! 👋"}</p>`;
    if (atBottom || L.dataset.first !== "1") { L.scrollTop = L.scrollHeight; L.dataset.first = "1"; }
  }
  /* ---------------- 🤖 Talk to AI: name as many AIs as you like and chat with each (claude.ai version) ---------------- */
  let aiBots = LS.get("packit.aiBots", null), aiCur = LS.get("packit.aiCur", ""), aiMode = "list", aiRenaming = false, aiBusy = false, aiSample;
  if (!aiBots) { const n = LS.get("packit.aiName", ""), l = LS.get("packit.aiChat", []); aiBots = n ? [{ id: "b" + Date.now(), name: n, log: l, at: Date.now() }] : []; if (aiBots[0]) aiCur = aiBots[0].id; }
  const aiBot = () => aiBots.find(b => b.id === aiCur) || null;
  const aiSave = () => { aiBots.forEach(b => (b.log = (b.log || []).slice(-40))); aiBots = aiBots.slice(-60); LS.set("packit.aiBots", aiBots); LS.set("packit.aiCur", aiCur); };
  async function aiApi() { if (aiSample !== undefined) return aiSample; try { aiSample = window.claude && window.claude.use ? await window.claude.use("sample") : null; } catch { aiSample = null; } return aiSample; }
  function aiPrompt(bot) {
    const me = (profile && profile.name) || "the player";
    return `You are an AI character named "${bot.name}" inside Pack It, a backpack-packing puzzle game played by kids. You're chatting with the player ${me}.
How to talk:
- Be friendly, curious and fun, like a cool friend. Answer what the player actually said, then keep the chat going: share something interesting, give your own opinion, or ask them a question back.
- Bring up things YOU want to talk about too: cool facts, games, animals, space, sport, inventions, funny stories, and what's happening lately with whatever you're named after.
- Never repeat something you already said in this chat. Each reply should say something new.
- 2 to 5 sentences, plain text, no markdown, a few emojis are fine.
- Everything must be suitable for kids. Never be rude, mean, scary or inappropriate, and never swear.
- If your name is a real company, brand, place or person, you are a fun AI character inspired by that name, not really them. Never claim to speak for them. If asked, say you're an AI character in Pack It.
- Use web search when it helps for recent news or facts, say roughly when it happened, and keep it kid-friendly.
- Never ask for or repeat personal info (full name, address, school, phone, passwords). If the player shares some, kindly remind them to keep it private.
- If the player seems sad or unsafe, be kind and suggest talking to a grown-up they trust (in Australia, Kids Helpline 1800 55 1800).
- Talk about anything the player wants. Share your own ideas, plans and opinions, and suggest fun things to talk about next.
Reply as ${bot.name}, with only your next message.`;
  }
  const AI_SKIP = /^(💭 Thinking…|😮‍💨 I need a little rest|I'm not switched on here|Oops, I couldn't answer|I can only talk in the claude\.ai|🧪 TEST COPY)|octopuses have three hearts/;
  function aiMessages(bot) {
    const msgs = [];
    for (const m of bot.log.slice(-30)) {
      if (!m.me && AI_SKIP.test(m.text || "")) continue;
      const role = m.me ? "user" : "assistant", text = String(m.text || "").slice(0, 1200);
      if (msgs.length && msgs[msgs.length - 1].role === role) msgs[msgs.length - 1].content += "\n" + text; else msgs.push({ role, content: text });
    }
    while (msgs.length && msgs[0].role !== "user") msgs.shift();
    if (!msgs.length || msgs[msgs.length - 1].role !== "user") return null;
    msgs[0] = { role: "user", content: `[Instructions for you, ${bot.name}]\n${aiPrompt(bot)}\n\n[The player says]\n${msgs[0].content}` };
    return msgs;
  }
  function aiDraw() {
    const L = $("#chatList"), bot = aiBot(); if (!L || !bot) return;
    L.innerHTML = bot.log.length ? bot.log.map(m => `<div class="msg ${m.me ? "me" : "them"}">${m.me ? "" : `<b>🤖 ${esc(bot.name)}</b>`}<p>${esc(m.me ? m.text : NICE.clean(m.text).text)}</p>${m.src && m.src.length ? `<small>${m.src.slice(0, 3).map(s => /^https?:\/\//.test(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || "source")}</a>` : "").join(" · ")}</small>` : `<small>${chatTime(m.at)}</small>`}</div>`).join("")
      : `<p class="muted chatEmpty">Say hi to ${esc(bot.name)}! 👋 Ask about cool stuff, news, games, animals… anything.</p>`;
    L.scrollTop = L.scrollHeight;
  }
  async function aiSend() {
    const inp = $("#chatIn"), v = inp.value, bot = aiBot(); if (!v.trim() || aiBusy || !bot) return;
    const r = NICE.clean(v); inp.value = "";
    if (r.sad) showCare(); else if (r.priv) toast("🔒 We hid private info to keep you safe."); else if (r.changed) toast("✨ We changed some words to keep chat kind.");
    bot.log.push({ me: 1, text: r.text, at: Date.now() }); bot.at = Date.now(); aiSave();
    const S = await aiApi(); if (!S) { bot.log.push({ text: "I can only talk in the claude.ai version of Pack It. Open it there to chat with me! 🤖", at: Date.now() }); aiSave(); return aiDraw(); }
    const prompt = aiMessages(bot); if (!prompt) return aiDraw(); aiBusy = true; const msg = { text: "💭 Thinking…", at: Date.now() }; bot.log.push(msg); aiDraw();
    try {
      let web = false; try { web = !!(await S.limits()).webSearch; } catch {}
      const res = await S(prompt, { cache: false, modelTier: "default", ...(web ? { webSearch: true } : {}), onText: ({ text }) => { msg.text = text || "💭 Thinking…"; if (aiCur === bot.id) aiDraw(); } });
      msg.text = String(res.text || "").trim().slice(0, 1200) || "🤔 Hmm, I'm not sure. Ask me something else!"; if (res.sources) msg.src = res.sources.filter(s => s && /^https?:\/\//.test(s.url)).slice(0, 3);
    } catch (e) {
      msg.text = e && e.code === "rate_limited" ? "😮‍💨 I need a little rest. Try again in a minute!" : e && e.code === "not_granted" ? "I'm not switched on here yet. Say yes when Claude asks to let the game talk to it." : "Oops, I couldn't answer that. Try again!";
    }
    aiBusy = false; bot.at = Date.now(); aiSave(); if (aiCur === bot.id && aiMode === "chat") aiDraw();
  }
  function aiView(B) {
    const bot = aiBot();
    if (aiMode === "name" || (aiMode === "list" && !aiBots.length)) {
      const re = aiRenaming && bot;
      B.innerHTML = `<div class="aiName"><div class="aiBot">🤖</div><h3>${re ? "Rename your AI" : "Name your new AI"}</h3><p class="muted">Pick any name you like: a name, a company, an animal… Your AI will talk to you as that character.</p>
        <form id="aiNameForm" class="chatForm" autocomplete="off"><input id="aiNameIn" class="ain" maxlength="30" placeholder="e.g. Sparky, Pizza Planet, Captain Comet" value="${re ? esc(bot.name) : ""}" aria-label="AI name"><button class="btn pri" type="submit">${re ? "Save" : "Start chatting"}</button></form>
        ${aiBots.length ? `<button class="btn mini" id="aiBack">← All my AIs</button>` : ""}
        <p class="muted chatRule">If you use a real company's name, your AI is a fun character inspired by it, not really that company.</p></div>`;
      $("#aiNameForm").onsubmit = e => { e.preventDefault(); const n = NICE.clean($("#aiNameIn").value).text.replace(/🔒.*$/, "").trim().slice(0, 30); if (!n || n === "👋") return toast("Type a name for your AI");
        if (re) bot.name = n; else { const b = { id: "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: n, log: [], at: Date.now() }; aiBots.push(b); aiCur = b.id; }
        aiRenaming = false; aiMode = "chat"; aiSave(); renderChat(); };
      const bk = $("#aiBack"); if (bk) bk.onclick = () => { aiRenaming = false; aiMode = "list"; renderChat(); };
      setTimeout(() => $("#aiNameIn") && $("#aiNameIn").focus(), 50); return;
    }
    if (aiMode === "list" || !bot) {
      const list = aiBots.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
      B.innerHTML = `<div class="chatListHead"><b>🤖 Your AIs (${list.length})</b><button class="btn pri mini" id="aiNew">➕ New AI chat</button></div>
        <div class="chatPeople">${list.map(b => { const last = (b.log || []).slice(-1)[0]; return `<div class="chatPersonRow"><button class="btn chatPerson" data-aibot="${esc(b.id)}"><b>🤖 ${esc(b.name)}</b><small>${last ? esc((last.me ? "You: " : "") + NICE.clean(last.text).text.slice(0, 50)) : "No messages yet"}${b.at ? " · " + chatTime(b.at) : ""}</small></button><button class="btn icon chatDelAi" data-aidel="${esc(b.id)}" aria-label="Delete ${esc(b.name)}" title="Delete this AI chat">🗑️</button></div>`; }).join("")}</div>`;
      $("#aiNew").onclick = () => { aiRenaming = false; aiMode = "name"; renderChat(); };
      B.querySelectorAll("[data-aibot]").forEach(x => (x.onclick = () => { aiCur = x.dataset.aibot; aiMode = "chat"; aiSave(); renderChat(); }));
      B.querySelectorAll("[data-aidel]").forEach(x => (x.onclick = () => { const b = aiBots.find(y => y.id === x.dataset.aidel); if (!b || !confirm(`Delete your chat with ${b.name}?`)) return; aiBots = aiBots.filter(y => y !== b); if (aiCur === b.id) aiCur = ""; aiSave(); renderChat(); }));
      return;
    }
    B.innerHTML = `<p class="chatWho"><button class="btn mini" id="aiList">← All my AIs</button> 🤖 <b>${esc(bot.name)}</b> <button class="btn mini" id="aiRename">✏️ Rename</button> <button class="btn mini pri" id="aiNew">➕ New chat</button></p>
      <div class="chatList" id="chatList" aria-live="polite"></div>
      <form class="chatForm" id="chatForm" autocomplete="off"><input id="chatIn" class="ain" maxlength="200" placeholder="Ask ${esc(bot.name)} anything…" aria-label="Message"><button class="btn pri" type="submit">Send</button></form>
      <p class="muted chatRule">${esc(bot.name)} is an AI. It can make mistakes, so check important facts. Never share private info. ✨</p>`;
    $("#chatForm").onsubmit = e => { e.preventDefault(); aiSend(); };
    $("#aiList").onclick = () => { aiMode = "list"; renderChat(); };
    $("#aiRename").onclick = () => { aiRenaming = true; aiMode = "name"; renderChat(); };
    $("#aiNew").onclick = () => { aiRenaming = false; aiMode = "name"; renderChat(); };
    aiDraw();
  }
  function renderChat() {
    const B = $("#chatBody");
    $("#chatAll").classList.toggle("pri", chatView === "room" && chatRoom === "all"); $("#chatPeople").classList.toggle("pri", chatView === "people" || (chatView === "room" && !!chatPeer)); $("#chatAi").classList.toggle("pri", chatView === "ai");
    if (chatView === "ai") return aiView(B);
    if (chatView === "off") { B.innerHTML = `<p class="muted">💬 Chat works when the game is online. Log in to chat with other players.</p>`; return; }
    if (chatView === "people" && chatPeopleMode === "list" && chatHist.length) {
      const unread = new Set(chatInbox.filter(x => x.unread).map(x => x.from));
      B.innerHTML = `<div class="chatListHead"><b>💬 Your chats (${chatHist.length})</b><button class="btn pri mini" id="chatNewP">➕ New chat</button></div>
        <div class="chatPeople">${chatHist.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).map(h => `<button class="btn chatPerson" data-chatp="${esc(h.id)}" data-chatn="${esc(h.name || "Player")}"><b>${unread.has(h.id) ? "🔵 " : ""}${esc(h.name || "Player")}</b><small>${esc((h.mine && h.last ? "You: " : "") + NICE.clean(h.last || "").text.slice(0, 50))}${h.at ? " · " + chatTime(h.at) : ""}</small></button>`).join("")}</div>`;
      $("#chatNewP").onclick = () => { chatPeopleMode = "find"; chatQ = ""; renderChat(); };
      return;
    }
    if (chatView === "people") {
      const q = chatQ.toLowerCase(), seen = new Set([uid]), rows = [];
      const add = (id, name, extra) => { if (!id || seen.has(id) || !name) return; if (q && !name.toLowerCase().includes(q)) return; seen.add(id); rows.push({ id, name, extra }); };
      chatInbox.forEach(x => add(x.from, x.name, `${x.unread ? "🔵 " : ""}${NICE.clean(x.last || "").text.slice(0, 40)}`));
      friends.forEach(f => add(f.id || f.uid, f.name, "⭐ Friend"));
      allPlayers.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).forEach(p => add(p.id, p.name, ""));
      B.innerHTML = `${chatHist.length ? `<div class="chatListHead"><button class="btn mini" id="chatBackP">← Your chats</button><b>➕ New chat: pick a player</b></div>` : `<div class="chatListHead"><b>➕ Pick a player to chat with</b></div>`}<input id="chatFind" class="ain" type="search" placeholder="Find a player…" value="${esc(chatQ)}" style="width:100%;flex:none;margin-bottom:8px">
        <div class="chatPeople">${rows.slice(0, 200).map(r => `<button class="btn chatPerson" data-chatp="${esc(r.id)}" data-chatn="${esc(r.name)}"><b>${esc(r.name)}</b>${r.extra ? `<small>${esc(r.extra)}</small>` : ""}</button>`).join("") || `<p class="muted">${allPlayers.length ? "No one matches." : "Loading players…"}</p>`}</div>`;
      const bp = $("#chatBackP"); if (bp) bp.onclick = () => { chatPeopleMode = "list"; renderChat(); };
      const f = $("#chatFind"); f.oninput = () => { chatQ = f.value; const pos = f.selectionStart; renderChat(); const g = $("#chatFind"); g.focus(); g.setSelectionRange(pos, pos); };
      return;
    }
    B.innerHTML = `<p class="chatWho">${chatPeer ? `<button class="btn mini" id="chatBackP">← All chats</button> 💬 <b>${esc(chatPeer.name)}</b> <button class="btn mini pri" id="chatNewP">➕ New chat</button>` : "🌍 Talking to <b>everyone</b>"}</p>
      <div class="chatList" id="chatList" aria-live="polite"><p class="muted">Loading…</p></div>
      <form class="chatForm" id="chatForm" autocomplete="off"><input id="chatIn" class="ain" maxlength="200" placeholder="${chatPeer ? `Message ${esc(chatPeer.name)}…` : "Say something to everyone…"}" aria-label="Message"><button class="btn pri" type="submit">Send</button></form>
      <p class="muted chatRule">Be kind! Talk about anything you like. Rude or mean words get changed into nice ones ✨ and private info (phone numbers, addresses, passwords) is hidden 🔒.</p>`;
    $("#chatForm").onsubmit = e => { e.preventDefault(); chatSend(); };
    const goP = mode => { if (chatUnsub) { try { chatUnsub(); } catch {} chatUnsub = null; } chatPeer = null; chatView = "people"; chatPeopleMode = mode; chatQ = ""; renderChat(); };
    { const b1 = $("#chatBackP"), b2 = $("#chatNewP"); if (b1) b1.onclick = () => goP("list"); if (b2) b2.onclick = () => goP("find"); }
    drawMsgs(); setTimeout(() => { const i = $("#chatIn"); if (i && matchMedia("(pointer:fine)").matches) i.focus(); }, 50);
  }
  function showCare() {
    fxText(`<div class="tp1">💙 You matter</div><div class="tp2">It sounds like you might be feeling really down. Please talk to a grown-up you trust, like a parent, carer or teacher. You don't have to feel this way alone.<br><br>In Australia you can call <b>Kids Helpline</b> any time, free: <b>1800 55 1800</b>.</div>`, 15000);
  }
  async function chatSend() {
    const inp = $("#chatIn"), v = inp.value; if (!v.trim()) return;
    if (Date.now() - chatLastSend < 1500) return toast("Slow down a little 🙂");
    const r = NICE.clean(v); chatLastSend = Date.now(); inp.value = "";
    if (r.sad) showCare(); else if (r.priv) toast("🔒 We hid private info to keep you safe."); else if (r.changed) toast("✨ We changed some words to keep chat kind.");
    const msg = { from: uid, name: (profile && profile.name) || "Player", text: r.text, at: Date.now() };
    try {
      await db.collection(`chats/${chatRoom}/m`).add(msg);
      if (chatPeer) chatRemember(chatPeer.id, chatPeer.name, r.text, msg.at, true);
      if (chatPeer) db.doc(`inbox/${chatPeer.id}_${uid}`).set({ to: chatPeer.id, from: uid, name: msg.name, last: r.text, at: msg.at, unread: true }).catch(() => {});
    } catch { toast("Couldn't send that. Check you're online."); inp.value = v; }
  }
  $("#chatBtn").onclick = () => openChat();
  $("#chatClose").onclick = closeChat;
  $("#chatAll").onclick = () => { if (!db || !uid) { chatView = "off"; return renderChat(); } openRoom("all", null); };
  $("#chatAi").onclick = () => { if (chatUnsub) { try { chatUnsub(); } catch {} chatUnsub = null; } chatPeer = null; chatView = "ai"; aiMode = aiBots.length > 1 || !aiBot() ? "list" : "chat"; aiRenaming = false; renderChat(); };
  $("#chatPeople").onclick = () => { if (!db || !uid) return; if (chatUnsub) { try { chatUnsub(); } catch {} chatUnsub = null; } chatPeer = null; chatView = "people"; chatPeopleMode = "list"; chatQ = ""; renderChat(); };
  $("#chatOv").addEventListener("click", e => {
    if (e.target.id === "chatOv") return closeChat();
    const p = e.target.closest("[data-chatp]"); if (p) { if (!chatHist.some(h => h.id === p.dataset.chatp)) chatRemember(p.dataset.chatp, p.dataset.chatn, "", Date.now(), true); return openRoom(dmRoom(uid, p.dataset.chatp), { id: p.dataset.chatp, name: p.dataset.chatn }); }
    const d = e.target.closest("[data-chatdel]"); if (d && isAdmin) db.doc(`chats/${chatRoom}/m/${d.dataset.chatdel}`).delete().then(() => toast("🗑️ Message deleted")).catch(() => toast("Couldn't delete that."));
  });
  function renderSocialBtns() {
    document.querySelectorAll(".vsBtn").forEach(b => { b.disabled = !friends.length; b.title = friends.length ? "Battle a friend" : "Add a friend first"; });
    document.querySelectorAll(".friendCount").forEach(s => (s.textContent = friends.length ? ` (${friends.length})` : ""));
  }
  async function loadAllPlayers() {
    if (!db) return;
    try { const s = await db.collection("scores").limit(1000).get(); allPlayers = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => typeof p.name === "string"); } catch {}
    if (!$("#friendsOv").hidden) renderFriends();
  }
  function openFriends(view = "list") { friendView = friends.length ? view : "add"; friendQ = ""; $("#friendsOv").hidden = false; renderFriends(); loadAllPlayers(); }
  function renderFriends() {
    const body = $("#friendsBody"), live = id => allPlayers.find(p => p.id === id);
    if (friendView === "list") {
      body.innerHTML = friends.length ? `<ul class="alist">${friends.map(f => { const p = live(f.id) || f; return `<li><span class="bav">${A.draw(p.avatar)}</span><span class="bname">${esc(String(p.name).slice(0, 16))}${creators.has(f.id) ? " ⭐" : ""}</span><button class="btn pri" data-fvs="${esc(f.id)}">⚔️ Battle</button><button class="btn" data-funf="${esc(f.id)}">Remove</button></li>`; }).join("")}</ul>` : `<p class="muted">You haven't added any friends yet.</p>`;
      body.innerHTML += `<button class="btn pri" id="fAdd" style="margin-top:12px">➕ Add friends</button>`;
      return;
    }
    const q = friendQ.trim().toLowerCase();
    const res = allPlayers.filter(p => p.id !== uid && (!q || p.name.toLowerCase().includes(q))).slice(0, 60);
    body.innerHTML = `${friends.length ? `<button class="btn" id="fBack">← My friends</button>` : ""}
      <input id="fSearch" class="ain" type="search" placeholder="Search a username…" value="${esc(friendQ)}" style="width:100%;margin:10px 0" autocomplete="off">
      <ul class="alist">${!db ? `<li class="muted">Finding friends works when you play from the online version (coming soon).</li>` : res.map(p => `<li><span class="bav">${A.draw(p.avatar)}</span><span class="bname">${esc(String(p.name).slice(0, 16))}${creators.has(p.id) ? " ⭐ YouTuber" : ""}</span>${friends.some(f => f.id === p.id) ? `<span class="muted">✓ Friends</span>` : `<button class="btn pri" data-fadd="${esc(p.id)}">Add friend</button>`}</li>`).join("") || `<li class="muted">${q ? "Nobody with that username." : "No other players yet."}</li>`}</ul>`;
    const s = $("#fSearch"); s.oninput = () => { friendQ = s.value; const p = s.value.length; renderFriends(); const n = $("#fSearch"); n.focus(); n.setSelectionRange(p, p); };
  }
  $("#friendsOv").addEventListener("click", e => {
    if (e.target.id === "friendsOv" || e.target.closest("#friendsClose")) { $("#friendsOv").hidden = true; return; }
    if (e.target.id === "fAdd") { friendView = "add"; return renderFriends(); }
    if (e.target.id === "fBack") { friendView = "list"; return renderFriends(); }
    const a = e.target.closest("[data-fadd]");
    if (a) { const p = allPlayers.find(x => x.id === a.dataset.fadd); if (p && !friends.some(f => f.id === p.id)) { friends.push({ id: p.id, name: p.name, avatar: p.avatar || {} }); saveFriends(); sfx.snap(); toast(`${p.name} is now your friend!`); } return renderFriends(); }
    const r = e.target.closest("[data-funf]");
    if (r) { friends = friends.filter(f => f.id !== r.dataset.funf); saveFriends(); return renderFriends(); }
    const v = e.target.closest("[data-fvs]");
    if (v) { $("#friendsOv").hidden = true; openVs(v.dataset.fvs); }
  });
  document.querySelectorAll(".friendsBtn").forEach(b => (b.onclick = () => openFriends()));
  document.querySelectorAll(".vsBtn").forEach(b => (b.onclick = () => openVs()));
  document.querySelectorAll(".vsAiBtn").forEach(b => (b.onclick = () => openVsAI()));

  /* ---------------- VS battles: 1 minute of questions, winner takes the coins ---------------- */
  let vs = { friend: "", cat: "math", stake: 100 }, battle = null, inviteSeen = new Set(LS.get("packit.invSeen", [])), settled = new Set(LS.get("packit.settled", []));
  function openVs(fid) {
    if (!friends.length) return openFriends("add");
    vs.friend = fid || vs.friend || friends[0].id;
    if (!friends.some(f => f.id === vs.friend)) vs.friend = friends[0].id;
    vs.stake = Math.min(vs.stake, coins);
    $("#vsOv").hidden = false; renderVsSetup();
  }
  function renderVsSetup() {
    $("#vsBody").innerHTML = `<label class="vsLbl">Who are you battling?</label>
      <select id="vsFriend" class="ain" style="width:100%">${friends.map(f => `<option value="${esc(f.id)}" ${f.id === vs.friend ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select>
      <label class="vsLbl">Pick your game</label>
      <div class="quizGrid">${QUIZ.map(([id, n, d]) => `<button class="qcard${id === vs.cat ? " on" : ""}" data-qcat="${id}"><b>${n}</b><small>${d}</small></button>`).join("")}</div>
      <label class="vsLbl">Coins to bet (you have ${coins.toLocaleString()})</label>
      <div class="arow"><input id="vsStake" class="ain" type="number" min="0" max="${coins}" value="${vs.stake}">${[0, 100, 700, 5000].filter(n => n <= coins).map(n => `<button class="btn" data-stake="${n}">${n.toLocaleString()}</button>`).join("")}<button class="btn" data-stake="${coins}">All in</button></div>
      <p class="muted">You both put in the same coins. Whoever answers the most questions in 1 minute wins all of them. A tie gives everyone their coins back.</p>
      <button class="btn pri big" id="vsSend">⚔️ Send challenge</button>`;
    $("#vsFriend").onchange = e => (vs.friend = e.target.value);
    $("#vsStake").oninput = e => (vs.stake = Math.max(0, Math.min(coins, Math.floor(+e.target.value) || 0)));
  }
  $("#vsOv").addEventListener("click", async e => {
    if (e.target.id === "vsOv" || e.target.closest("#vsClose")) { if (!battle || battle.phase === "done") closeBattle(); return; }
    const q = e.target.closest("[data-qcat]"); if (q) { vs.cat = q.dataset.qcat; return renderVsSetup(); }
    const s = e.target.closest("[data-stake]"); if (s) { vs.stake = +s.dataset.stake; return renderVsSetup(); }
    if (e.target.id === "vsSend") return sendChallenge();
    if (e.target.id === "vsCancel" && battle) { try { await db.doc(`battles/${battle.id}`).update({ status: "cancelled" }); } catch {} return; }
    const ans = e.target.closest("[data-ans]"); if (ans) return answer(ans.dataset.ans);
    if (e.target.id === "vsAgain") { const wasAi = battle && battle.ai; closeBattle(); wasAi ? openVsAI() : openVs(); }
    const al = e.target.closest("[data-ailvl]"); if (al) { vsAi.level = al.dataset.ailvl; return renderVsAISetup(); }
    const ac = e.target.closest("[data-aicat]"); if (ac) { vsAi.cat = ac.dataset.aicat; return renderVsAISetup(); }
    const ast = e.target.closest("[data-aistake]"); if (ast) { vsAi.stake = +ast.dataset.aistake; return renderVsAISetup(); }
    if (e.target.id === "aiGo") return startAiBattle();
    if (e.target.id === "vsDone") closeBattle();
    if (e.target.id === "invYes") return acceptInvite();
    if (e.target.id === "invNo") { try { await db.doc(`battles/${battle.id}`).update({ status: "declined" }); } catch {} closeBattle(); }
  });
  async function sendChallenge() {
    const f = friends.find(x => x.id === vs.friend);
    if (!db || !uid) { toast("Battles work when you play from the online version (coming soon)."); return; }
    if (!f) return;
    if (vs.stake > coins) { toast("You don't have that many coins"); return; }
    const doc = { from: uid, fromName: profile.name, to: f.id, toName: f.name, cat: vs.cat, stake: vs.stake, seed: Math.floor(Math.random() * 1e9), status: "invite", at: Date.now(), bonus: {} };
    try {
      const ref = await db.collection("battles").add(doc);
      startWatching(ref.id, doc, "me");
    } catch { toast("Couldn't send the challenge. Check your connection."); }
  }
  function startWatching(id, doc, side) {
    closeBattle(true);
    battle = { id, doc, side, phase: side === "me" ? "waiting" : "invited", my: 0, their: 0, theirDone: false, escrow: 0, unsub: [] };
    $("#vsOv").hidden = false; renderBattle();
    const u1 = db.doc(`battles/${id}`).onSnapshot(s => {
      if (!battle || battle.id !== id || !s.exists) return;
      battle.doc = s.data();
      const st = battle.doc.status;
      if (st === "go" && (battle.phase === "waiting" || battle.phase === "invited")) beginBattle();
      else if (st === "declined" && battle.phase === "waiting") { battle.phase = "declined"; renderBattle(); }
      else if (st === "cancelled" && battle.phase !== "done") { if (battle.escrow) { coins += battle.escrow; battle.escrow = 0; saveShop(); renderCoins(); } battle.phase = "cancelled"; clearInterval(battle.tick); renderBattle(); }
      else renderScores();
    });
    const u2 = db.collection(`battles/${id}/p`).onSnapshot(s => {
      if (!battle || battle.id !== id) return;
      s.docs.forEach(d => { if (d.id !== uid) { const v = d.data(); battle.their = +v.n || 0; battle.theirDone = !!v.done; } });
      renderScores(); if (battle.phase === "finished") trySettle();
    });
    battle.unsub.push(u1, u2);
  }
  const otherName = () => battle.side === "me" ? battle.doc.toName : battle.doc.fromName;
  const otherId = () => battle.side === "me" ? battle.doc.to : battle.doc.from;
  function renderBattle() {
    const b = battle, d = b.doc, body = $("#vsBody"), stake = (+d.stake || 0).toLocaleString(), game = (QUIZ.find(q => q[0] === d.cat) || QUIZ[0])[1];
    if (b.phase === "waiting") body.innerHTML = `<div class="vsWait"><div class="spin"></div><h3>Waiting for ${esc(d.toName)} to accept…</h3><p class="muted">${game} · ${stake} coins each</p><button class="btn" id="vsCancel">Cancel challenge</button></div>`;
    else if (b.phase === "invited") body.innerHTML = `<div class="vsWait"><h3>⚔️ ${esc(d.fromName)} challenges you!</h3><p>${game} · <b>${stake} coins</b> each · 1 minute</p><div class="arow" style="justify-content:center"><button class="btn pri big" id="invYes">Accept</button><button class="btn" id="invNo">Decline</button></div></div>`;
    else if (b.phase === "declined") body.innerHTML = `<div class="vsWait"><h3>${esc(d.toName)} said no this time.</h3><button class="btn pri" id="vsDone">OK</button></div>`;
    else if (b.phase === "cancelled") body.innerHTML = `<div class="vsWait"><h3>The battle was cancelled.</h3><p class="muted">${b.escrow === 0 && +d.stake ? "Your coins were given back." : ""}</p><button class="btn pri" id="vsDone">OK</button></div>`;
  }
  async function acceptInvite() {
    const st = +battle.doc.stake || 0;
    if (st > coins) { toast(`You need ${st.toLocaleString()} coins to accept`); return; }
    try { await db.doc(`battles/${battle.id}`).update({ status: "go", goAt: Date.now() }); } catch { toast("Couldn't join the battle."); }
  }
  function beginBattle() {
    const b = battle, st = +b.doc.stake || 0;
    b.escrow = Math.min(st, coins); coins -= b.escrow; saveShop(); renderCoins();
    b.R = E.rng(b.doc.seed); b.qn = 0; b.my = 0; b.lock = 0;
    b.phase = "count"; let c = 3;
    const body = $("#vsBody");
    body.innerHTML = `<div class="vsCount">3</div>`; sfx.pick();
    const t = setInterval(() => { c--; if (c > 0) { body.firstChild.textContent = c; sfx.pick(); } else { clearInterval(t); play(); } }, 800);
  }
  function play() {
    const b = battle; if (!b || b.phase !== "count") return;
    b.phase = "play"; b.end = Date.now() + 60000;
    $("#vsBody").innerHTML = `<div class="vsTop"><div class="vsSide me"><small>You</small><b id="vsMy">0</b></div><div class="vsClock" id="vsClock">60</div><div class="vsSide them"><small>${esc(otherName())}</small><b id="vsThem">0</b></div></div>
      <div class="vsQ" id="vsQ"></div><div class="vsAns" id="vsAns"></div>`;
    nextQ(); renderScores(); sfx.win(); if (b.ai) aiTurn();
    b.tick = setInterval(() => {
      const left = Math.max(0, Math.ceil((b.end - Date.now()) / 1000));
      const el = $("#vsClock"); if (el) { el.textContent = left; el.classList.toggle("low", left <= 10); }
      if (left <= 0) finishPlay();
    }, 200);
  }
  function nextQ() {
    const b = battle; b.q = makeQ(b.doc.cat, b.R); b.qn++;
    $("#vsQ").innerHTML = `<span class="${b.q.big ? "flag" : ""}">${esc(b.q.q)}</span>`;
    $("#vsAns").innerHTML = b.q.opts.map((o, i) => `<button class="btn qa" data-ans="${esc(o)}"><kbd>${i + 1}</kbd>${esc(o)}</button>`).join("");
  }
  function answer(a) {
    const b = battle; if (!b || b.phase !== "play" || Date.now() < b.lock) return;
    if (a === b.q.a) { b.my++; sfx.snap(); pushScore(); nextQ(); }
    else { sfx.bad(); b.lock = Date.now() + 700; const btn = [...document.querySelectorAll("[data-ans]")].find(x => x.dataset.ans === a); if (btn) btn.classList.add("wrong"); setTimeout(() => battle && battle.phase === "play" && nextQ(), 700); }
    renderScores();
  }
  addEventListener("keydown", e => { if (battle && battle.phase === "play" && /^[1-4]$/.test(e.key)) { const btn = document.querySelectorAll("[data-ans]")[+e.key - 1]; if (btn) answer(btn.dataset.ans); } });
  let pushing = false, pushAgain = false;
  async function pushScore(done) {
    const b = battle; if (!b || !db || b.ai) return;
    if (done) b.myDone = true;
    if (pushing) { pushAgain = true; return; }
    pushing = true;
    try { await db.doc(`battles/${b.id}/p/${uid}`).set({ n: b.my, done: !!b.myDone, at: Date.now() }); } catch {}
    pushing = false;
    if (pushAgain) { pushAgain = false; pushScore(); }
  }
  const bonusOf = id => +((battle.doc.bonus || {})[id] || 0);
  function renderScores() {
    const b = battle; if (!b) return;
    const m = $("#vsMy"), t = $("#vsThem");
    if (m) m.textContent = b.my + bonusOf(uid);
    if (t) t.textContent = b.their + bonusOf(otherId());
    if (b.phase === "finished") showResult(false);
  }
  function finishPlay() {
    const b = battle; clearInterval(b.tick); clearTimeout(b.aiT); if (b.ai) b.theirDone = true; b.phase = "finished"; pushScore(true);
    b.giveUpAt = Date.now() + 15000; showResult(false); trySettle();
    b.wait = setInterval(trySettle, 1000);
  }
  function trySettle() {
    const b = battle; if (!b || b.phase !== "finished") return;
    if (!b.theirDone && Date.now() < b.giveUpAt) return showResult(false);
    clearInterval(b.wait); b.phase = "done";
    const me = b.my + bonusOf(uid), them = b.their + bonusOf(otherId()), pot = b.escrow;
    const res = me > them ? "win" : me < them ? "lose" : "tie";
    if (!settled.has(b.id)) {
      settled.add(b.id); LS.set("packit.settled", [...settled].slice(-200));
      if (res === "win") coins += pot * 2; else if (res === "tie") coins += pot;
      b.escrow = 0; saveShop(); renderCoins();
    }
    b.result = { res, me, them, pot }; res === "win" ? sfx.win() : sfx.bad();
    showResult(true);
  }
  function showResult(final) {
    const b = battle, body = $("#vsBody");
    if (!final) { body.innerHTML = `<div class="vsWait"><div class="spin"></div><h3>Time's up! You got ${b.my + bonusOf(uid)}.</h3><p class="muted">Waiting for ${esc(otherName())} to finish… (${b.their + bonusOf(otherId())} so far)</p></div>`; return; }
    const r = b.result, word = { win: "🏆 You win!", lose: "😵 You lose", tie: "🤝 It's a tie" }[r.res];
    const money = r.res === "win" ? `+${(r.pot * 2).toLocaleString()} coins` : r.res === "tie" ? "Coins given back" : r.pot ? `−${r.pot.toLocaleString()} coins` : "";
    body.innerHTML = `<div class="vsWait"><h2 class="vsRes ${r.res}">${word}</h2><div class="vsTop"><div class="vsSide me"><small>You</small><b>${r.me}</b></div><div class="vsClock">VS</div><div class="vsSide them"><small>${esc(otherName())}</small><b>${r.them}</b></div></div>
      <p class="vsMoney">${money}</p><div class="arow" style="justify-content:center"><button class="btn pri" id="vsAgain">Battle again</button><button class="btn" id="vsDone">Done</button></div></div>`;
  }
  /* ---------------- VS AI: battle the computer ---------------- */
  const AI_LEVELS = [["easy", "🙂 Easy bot", "Takes its time, sometimes gets it wrong", 3000, 0.8], ["medium", "🤖 Medium bot", "Quick and usually right", 1700, 0.9], ["hard", "🦾 Hard bot", "Very fast, hardly ever wrong", 950, 0.96], ["extreme", "💀 Extreme bot", "Lightning fast and never wrong. Good luck!", 550, 1]];
  let vsAi = { level: "medium", cat: "math", stake: 100 };
  function openVsAI() { closeBattle(true); vsAi.stake = Math.min(vsAi.stake, coins); $("#vsOv").hidden = false; renderVsAISetup(); }
  function renderVsAISetup() {
    $("#vsBody").innerHTML = `<label class="vsLbl">Pick your AI</label>
      <div class="quizGrid">${AI_LEVELS.map(([id, n, d]) => `<button class="qcard${id === vsAi.level ? " on" : ""}" data-ailvl="${id}"><b>${n}</b><small>${d}</small></button>`).join("")}</div>
      <label class="vsLbl">Pick your game</label>
      <div class="quizGrid">${QUIZ.map(([id, n, d]) => `<button class="qcard${id === vsAi.cat ? " on" : ""}" data-aicat="${id}"><b>${n}</b><small>${d}</small></button>`).join("")}</div>
      <label class="vsLbl">Coins to bet (you have ${coins.toLocaleString()})</label>
      <div class="arow"><input id="aiStake" class="ain" type="number" min="0" max="${coins}" value="${vsAi.stake}">${[0, 100, 700, 5000].filter(n => n <= coins).map(n => `<button class="btn" data-aistake="${n}">${n.toLocaleString()}</button>`).join("")}</div>
      <p class="muted">The AI puts in the same coins. Answer more questions than the AI in 1 minute to win them all. A tie gives your coins back.</p>
      <button class="btn pri big" id="aiGo">🤖 Start the battle</button>`;
    $("#aiStake").oninput = e => (vsAi.stake = Math.max(0, Math.min(coins, Math.floor(+e.target.value) || 0)));
  }
  function startAiBattle() {
    if (vsAi.stake > coins) { toast("You don't have that many coins"); return; }
    const lv = AI_LEVELS.find(l => l[0] === vsAi.level) || AI_LEVELS[1];
    battle = { id: "ai-" + Date.now(), ai: lv, side: "me", phase: "count", my: 0, their: 0, theirDone: false, escrow: 0, unsub: [],
      doc: { from: uid || "me", fromName: profile ? profile.name : "You", to: "ai", toName: lv[1], cat: vsAi.cat, stake: vsAi.stake, seed: Math.floor(Math.random() * 1e9), bonus: {} } };
    LS.set("packit.stat.ai", LS.get("packit.stat.ai", 0) + 1);
    beginBattle();
  }
  function aiTurn() {
    const b = battle; if (!b || !b.ai || b.phase !== "play") return;
    const [, , , ms, acc] = b.ai;
    b.aiT = setTimeout(() => { if (!battle || battle !== b || b.phase !== "play") return; if (Math.random() < acc) { b.their++; renderScores(); tone(300, 0.05, "square", 0.03); } aiTurn(); }, ms * (0.6 + Math.random() * 0.8));
  }
  function closeBattle(keepOpen) {
    if (battle) { clearInterval(battle.tick); clearInterval(battle.wait); clearTimeout(battle.aiT); battle.unsub.forEach(u => typeof u === "function" && u()); if (battle.escrow && battle.phase !== "done") { coins += battle.escrow; saveShop(); renderCoins(); } }
    battle = null; if (!keepOpen) $("#vsOv").hidden = true;
  }
  function listenInvites() {
    if (!db || !uid) return;
    try {
      db.collection("battles").where("to", "==", uid).onSnapshot(s => {
        s.docs.forEach(d => {
          const v = d.data();
          if (v.status !== "invite" || inviteSeen.has(d.id) || Date.now() - (v.at || 0) > 120000) return;
          inviteSeen.add(d.id); LS.set("packit.invSeen", [...inviteSeen].slice(-200));
          if (battle && battle.phase !== "done") return;
          sfx.hint(); startWatching(d.id, v, "them");
        });
      });
    } catch {}
    db.doc(ud("friends")).get().then(s => { if (s.exists && Array.isArray(s.data().list) && (s.data().at || 0) > LS.get("packit.friendsAt", 0)) { friends = s.data().list; LS.set("packit.friends", friends); renderSocialBtns(); } }).catch(() => {});
  }
  renderSocialBtns();

  /* ---------------- admin: battles ---------------- */
  let adminBattles = [], battleSub = null, watchScores = {};
  function subBattles() {
    if (battleSub || !db) return;
    battleSub = db.collection("battles").orderBy("at", "desc").limit(30).onSnapshot(s => {
      adminBattles = s.docs.map(d => ({ id: d.id, ...d.data() }));
      adminBattles.filter(b => b.status === "go" && !watchScores[b.id]).forEach(b => {
        watchScores[b.id] = {};
        db.collection(`battles/${b.id}/p`).onSnapshot(p => { p.docs.forEach(x => (watchScores[b.id][x.id] = x.data())); if (adminTab === "battles" && !$("#adminOv").hidden) renderAdmin(); });
      });
      if (adminTab === "battles" && !$("#adminOv").hidden) renderAdmin();
    });
  }
  function adminBattlesHtml() {
    if (!db) return `<p class="muted">Battles show up here when you open this at the online version (coming soon).</p>`;
    const game = c => (QUIZ.find(q => q[0] === c) || QUIZ[0])[1];
    const st = { invite: "📨 Invited", go: "🔴 LIVE", declined: "Declined", cancelled: "Cancelled" };
    return `<p class="muted">Every friend battle, live. Give points, troll a player mid-battle, or cancel a battle (everyone gets their coins back).</p>
      <ul class="alist">${adminBattles.map(b => {
        const sc = watchScores[b.id] || {}, pts = id => ((sc[id] || {}).n || 0) + +((b.bonus || {})[id] || 0);
        const side = (id, name) => `<span class="bside"><b>${esc(String(name).slice(0, 16))}</b> ${b.status === "go" ? `<span class="bpts">${pts(id)}</span>` : ""}
          ${b.status === "go" ? `<button class="btn" data-bpts="${b.id}|${esc(id)}|3">+3</button><button class="btn" data-bpts="${b.id}|${esc(id)}|-3">−3</button>` : ""}
          <button class="btn" data-btroll="${esc(id)}|${esc(name)}">😈 Troll</button></span>`;
        return `<li class="battleRow"><div><b>${st[b.status] || b.status}</b> · ${game(b.cat)} · ${(+b.stake || 0).toLocaleString()} coins each</div>
          <div class="bsides">${side(b.from, b.fromName)}<span class="vsTag">VS</span>${side(b.to, b.toName)}</div>
          ${b.status === "go" || b.status === "invite" ? `<button class="btn" data-bcancel="${b.id}">Cancel battle</button>` : ""}</li>`;
      }).join("") || `<li class="muted">No battles yet.</li>`}</ul>`;
  }


  /* ---------------- admin action sections: 22 sections × 30 actions ---------------- */
  const pal = h => [`hsl(${h} 100% 60%)`, `hsl(${(h + 30) % 360} 100% 65%)`, `hsl(${(h + 330) % 360} 100% 55%)`, "#ffffff"];
  const PALS = [["Neon", 186], ["Ruby", 350], ["Gold", 45], ["Lime", 100], ["Violet", 275], ["Ocean", 210], ["Candy", 320], ["Sunset", 20], ["Mint", 155], ["Galaxy", 255]];
  const spread = (list, n = 30) => Array.from({ length: n }, (_, i) => list[Math.floor(i * (list.length - 1) / (n - 1))]);
  const DURS = [["10 min", 6e5], ["30 min", 18e5], ["1 hour", 36e5], ["3 hours", 108e5], ["1 day", 864e5], ["1 week", 6048e5]];
  const SOUNDS30 = ["Siren", "Boing", "Laser", "Alarm", "Ding", "Drum roll", "Air horn", "Slide whistle", "Robot beeps", "Kazoo"];
  const NAMETAGS = ["Pack Legend", "Sleepy Head", "Snack Hoarder", "Sock Wizard", "Zip Master", "Banana Brain", "Speed Demon", "Puzzle Pro", "Big Brain", "Lost Luggage",
    "Map Reader", "Noodle Arms", "Turbo Turtle", "King of Bags", "Queen of Bags", "Captain Chaos", "Mr Mysterious", "Ms Mysterious", "Goofy Goober", "The Chosen One",
    "Hint Hunter", "Coin Goblin", "Professional Napper", "Tetris Titan", "Suitcase Slayer", "Backpack Boss", "Fresh Spawn", "Pizza Lover", "Dino Rider", "Admin's Favourite"];
  const ANNOUNCE = ["🎉 Double coins this weekend!", "🛠️ New update coming soon!", "🏆 Tournament starts tomorrow!", "🎁 Free gifts for everyone today!", "👋 Welcome to Pack It!",
    "📣 Check the Top 100 — who's number 1?", "⚔️ Battle your friends in VS mode!", "🛒 New items just dropped in the shop!", "🎂 It's Pack It's birthday!", "❄️ Winter event is here!",
    "☀️ Summer event is here!", "🎃 Spooky season has started!", "🎄 Happy holidays from the owner!", "🧧 Happy New Year!", "🥳 We hit 100 players!",
    "🕹️ Try Extreme mode if you dare!", "🔑 A secret code is hidden somewhere…", "⭐ YouTubers are playing right now!", "🏃 Speed run challenge: beat 5 rounds!", "📅 Daily challenge is live!",
    "🔧 Maintenance in 10 minutes — save your game!", "💎 Exclusive items on sale (not really)!", "🤫 The owner is watching…", "🎮 GG everyone, great games today!", "🌙 Good night, packers!",
    "🌅 Good morning, packers!", "🐾 Pets are extra cute today", "🚀 Endless mode record broken!", "🎊 Thank you for playing Pack It!", "😎 Stay awesome!"];
  const CELEB = [["🎂", "Happy birthday!"], ["🏆", "GG! You're a champion!"], ["⭐", "You're a star!"], ["🎉", "Party time!"], ["🚀", "To the moon!"], ["💪", "You're unstoppable!"],
    ["🧠", "Big brain moves!"], ["👑", "All hail the king!"], ["👸", "All hail the queen!"], ["🔥", "You're on fire!"], ["🥇", "Gold medal!"], ["🎯", "Bullseye!"], ["🌈", "Rainbow vibes!"],
    ["💖", "The owner loves your packing!"], ["🙌", "Hands up!"], ["🍀", "Lucky day!"], ["⚡", "Lightning fast!"], ["🦄", "Magical!"], ["🍕", "Pizza party!"], ["🎈", "Balloon party!"],
    ["🥳", "Level up!"], ["😎", "Too cool!"], ["🌟", "Shining bright!"], ["🎵", "Dance party!"], ["🐉", "Dragon power!"], ["💎", "Diamond packer!"], ["🎆", "Fireworks for you!"],
    ["🤝", "Welcome to the team!"], ["🧳", "Trip of the year!"], ["🏅", "Hall of fame!"]];
  const EMO30 = "😀 😂 🤩 😍 🥳 😎 🤠 🤖 👽 👻 🐱 🐶 🦊 🐼 🐸 🐵 🦄 🐉 🍕 🍩 🍦 🍓 🍉 ⚽ 🏀 🎮 🚀 🌈 ⭐ 💎".split(" ");
  const SHOUT = ["⭐ Shout-out to", "🏆 Player of the day:", "👑 Respect to", "🔥 Everyone cheer for", "💎 Legend alert:", "🎉 Big clap for", "🚀 Rising star:", "🧠 Smartest packer:", "😎 Coolest player:", "🥇 MVP:"];
  const SPINS = Array.from({ length: 30 }, (_, i) => { const hi = Math.round(100 * Math.pow(1.55, i) / 10) * 10; return [Math.round(hi / 4 / 10) * 10 || 10, hi]; });
  const BOOST_QTY = [1, 3, 5, 10, 25];
  const shopSections = Object.keys(CATS).flatMap(c => COLL.map(([t, tn]) => [c, t, `${tn} ${CATS[c].tab}`]));
  const OUTFIT_PARTS = ["hat", "top", "shoes", "glasses", "acc"];
  const ACTS = [
    ["fireworks", "🎆 Fireworks", PALS.flatMap(([pn, h]) => ["blast", "fountain", "ring"].map(mo => ({ n: `${pn} ${mo} fireworks`, a: { cols: pal(h), motion: mo } })))],
    ["coins", "🪙 Coin showers", [50, 100, 250, 500, 750, 1e3, 2e3, 2500, 5e3, 7500, 1e4, 2e4, 25e3, 5e4, 75e3, 1e5, 2e5, 25e4, 5e5, 75e4, 1e6, 2e6, 25e5, 5e6, 75e5, 1e7, 25e6, 5e7, 1e8, 1e9].map(n => ({ n: `Shower of ${n.toLocaleString()} coins`, a: { coins: n }, keep: 1 }))],
    ["boxes", "🎁 Mystery boxes", shopSections.slice(0, 30).map(([c, t, n]) => ({ n: `${n} mystery box`, a: { cat: c, t }, keep: 1 }))],
    ["packs", "⚡ Power-up packs", BOOSTS.flatMap(b => BOOST_QTY.map(q => ({ n: `${q} × ${b.name}`, a: { boost: b.id, q }, keep: 1 })))],
    ["dj", "🎵 DJ takeover", spread(MUSIC900.slice(1)).map(t => ({ n: `Play "${t.name}"`, a: { track: t.id } }))],
    ["sky", "🌌 Sky takeover", spread(SCENE900.slice(1)).map(s => ({ n: `${s.name} sky`, a: { scene: s.id } }))],
    ["float", "🌠 Floaters", spread(MOVER900.slice(1)).map(m => ({ n: `${m.em} ${m.name}`, a: { mover: m.id } }))],
    ["wash", "🎨 Colour wash", Array.from({ length: 30 }, (_, i) => ({ n: `Colour wash #${i + 1}`, sw: `hsl(${i * 12} 100% 55%)`, a: { hue: i * 12 } }))],
    ["sound", "🔊 Soundboard", SOUNDS30.flatMap((s, si) => ["Low", "Normal", "High"].map((p, pi) => ({ n: `${s} (${p.toLowerCase()})`, a: { snd: si, p: [0.6, 1, 1.6][pi] } })))],
    ["tags", "🏷️ Name tags", NAMETAGS.map(t => ({ n: `"${t}" for 1:30`, a: { tag: t } }))],
    ["announce", "📣 Announcements", ANNOUNCE.map(t => ({ n: t, a: { text: t } }))],
    ["celebrate", "🎊 Celebrations", CELEB.map(([e, t]) => ({ n: `${e} ${t}`, a: { em: e, text: t } }))],
    ["coinEvent", "🌍 Coin events (everyone)", [2, 3, 5, 10, 20].flatMap(m => DURS.map(([dn, ms]) => ({ n: `×${m} coins for ${dn}`, a: { mult: m, ms }, local: 1 })))],
    ["hintEvent", "💡 Hint events (everyone)", [1, 2, 3, 5, 10].flatMap(m => DURS.map(([dn, ms]) => ({ n: `+${m} hint${m > 1 ? "s" : ""} a round for ${dn}`, a: { hints: m, ms }, local: 1 })))],
    ["emoji", "😀 Emoji bursts", EMO30.map(e => ({ n: `${e} burst`, a: { emoji: e } }))],
    ["outfits", "👕 Outfit drops", A.TINTS.flatMap(([t, tn], ti) => [0, 1, 2, 3].map(k => ({ n: `${tn} outfit ${k + 1}`, a: { t, k } }))).slice(0, 30).map(x => ({ ...x, keep: 1 }))],
    ["pets", "🐾 Pet parade", spread(CATS.pets.list.filter(p => p.price < EX)).map(p => ({ n: `${p.em} ${p.name} parade (they keep it)`, a: { pet: p.id }, keep: 1 }))],
    ["quiz", "🧠 Pop quiz", QUIZ.slice(0, 6).flatMap(([c, qn]) => [50, 100, 250, 500, 1000].map(r => ({ n: `${qn} question · win ${r} coins`, a: { cat: c, r }, keep: 1 })))],
    ["quickCodes", "🎟️ Quick codes", [50, 100, 200, 250, 300, 500, 750, 1e3, 1500, 2e3, 2500, 3e3, 5e3, 7500, 1e4, 15e3, 2e4, 25e3, 5e4, 75e4 / 10, 1e5, 25e4, 5e5, 1e6, 25e5, 5e6, 1e7, 5e7, 1e8, 1e9].map(n => ({ n: `New code worth ${n.toLocaleString()} coins`, a: { coins: n }, local: 1 }))],
    ["score", "📈 Score boosts", [10, 25, 50, 100, 250, 500, 750, 1e3, 2e3, 2500, 5e3, 7500, 1e4, 2e4, 25e3, 5e4, 75e3, 1e5, 2e5, 25e4, 5e5, 75e4, 1e6, 2e6, 25e5, 5e6, 1e7, 25e6, 5e7, 1e8].map(n => ({ n: `+${n.toLocaleString()} points on the Top 100`, a: { pts: n }, keep: 1 }))],
    ["shout", "⭐ Shout-outs", SHOUT.flatMap(s => PALS.slice(0, 3).map(([pn, h]) => ({ n: `${s} … (${pn.toLowerCase()} banner)`, a: { s, h } })))],
    ["spins", "🎡 Lucky spins", SPINS.map(([lo, hi], i) => ({ n: `Spin ${i + 1}: ${lo.toLocaleString()}–${hi.toLocaleString()} coins`, a: { lo, hi }, keep: 1 }))]
  ];
  const ACT = Object.fromEntries(ACTS.map(([id, name, list]) => [id, { name, list }]));

  // Global events everyone sees: coin multiplier and extra hints.
  let gEvent = { mult: 1, multUntil: 0, hints: 0, hintsUntil: 0 };
  const coinMult = () => (Date.now() < gEvent.multUntil ? gEvent.mult : 1) * (Date.now() < abuseMultUntil ? abuseMult : 1);
  const extraHints = () => (Date.now() < gEvent.hintsUntil ? gEvent.hints : 0) + (Date.now() < abuseHintsUntil ? abuseHints : 0);
  function renderEvent() {
    const left = ms => { const m = Math.round(ms / 6e4); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`; };
    const parts = [];
    if (coinMult() > 1) parts.push(`🌍 ×${gEvent.mult} coins (${left(gEvent.multUntil - Date.now())} left)`);
    if (extraHints()) parts.push(`💡 +${gEvent.hints} hint${gEvent.hints > 1 ? "s" : ""} a round (${left(gEvent.hintsUntil - Date.now())} left)`);
    document.querySelectorAll(".eventBanner").forEach(b => { b.textContent = parts.join(" · "); b.hidden = !parts.length; });
  }
  setInterval(renderEvent, 30000);
  function listenEvents() {
    if (!db) return;
    try { db.doc("events/now").onSnapshot(s => { if (s.exists) gEvent = { ...gEvent, ...s.data() }; renderEvent(); }); } catch {}
  }

  function fxText(html, ms = 5000) { const el = popup(html, ms); el.style.pointerEvents = "auto"; return el; }
  function emojiRain(em, ms = 12000, n = 36) {
    playSnd(soundFor(em));
    const box = document.createElement("div"); box.className = "trollRain"; layer().appendChild(box);
    for (let i = 0; i < n; i++) { const sp = document.createElement("span"); sp.textContent = em; sp.className = "mv mv-fall"; sp.style.top = "0"; sp.style.left = Math.random() * 96 + "%"; sp.style.fontSize = 24 + Math.random() * 36 + "px"; sp.style.animationDuration = 3 + Math.random() * 4 + "s"; sp.style.animationDelay = -Math.random() * 5 + "s"; box.appendChild(sp); }
    setTimeout(() => box.remove(), ms);
  }
  function playSound(i, p) {
    const T = (f, d, ty, v, f2, dl) => tone(f * p, d, ty, v, f2 ? f2 * p : f2, dl);
    [() => [0, .5, 1, 1.5].forEach(k => { T(700, .5, "sawtooth", .06, 1100, k); }),
     () => T(150, .5, "sine", .12, 600),
     () => [0, .12, .24].forEach(k => T(1800, .15, "square", .05, 200, k)),
     () => [0, .25, .5, .75, 1].forEach(k => T(880, .12, "square", .07, null, k)),
     () => { T(1320, .8, "sine", .1); T(1980, .6, "sine", .05); },
     () => { for (let k = 0; k < 24; k++) T(110 + k * 3, .05, "triangle", .08, null, k * .05); T(220, .6, "sawtooth", .1, null, 1.25); },
     () => [233, 294, 349].forEach(f => T(f, 1, "sawtooth", .07)),
     () => T(400, 1, "sine", .09, 1600),
     () => [0, .1, .2, .35, .45].forEach((k, j) => T([600, 900, 500, 1200, 800][j], .08, "square", .06, null, k)),
     () => T(300, .8, "sawtooth", .06, 420)][i]();
  }
  function runAct(g) {
    if (g.sec && !ACT[g.sec]) ensureTopup();
    const sec = g.sec, a = g.a || {}, act = ACT[sec], dur = 90000;
    if (!act) return "";
    const fn = ACT_RUN[sec] || ACT_RUN[act.kind];
    if (fn) return fn(a, g);
    if (sec === "fireworks") { burst({ cols: a.cols, motion: a.motion, shape: "o", price: 0 }); setTimeout(() => burst({ cols: a.cols, motion: a.motion, shape: "o", price: EX }), 900); sfx.win(); return "fx"; }
    if (sec === "coins") { const n = Math.min(1e12, +a.coins || 0); coins += n; saveShop(); renderCoins(); emojiRain("🪙", 6000); fxText(`<div class="tp1">🪙 +${n.toLocaleString()} coins</div><div class="tp2">A coin shower from the owner!</div>`); sfx.win(); return "gift"; }
    if (sec === "boxes") {
      const list = (CATS[a.cat] || CATS.pets).list.filter(x => (x.t || "") === (a.t || "") && x.id !== "none" && !owned.has(key(a.cat, x.id)));
      if (!list.length) { toast("🎁 Mystery box: you already own everything in it!"); return "gift"; }
      const it = list[Math.floor(Math.random() * list.length)]; owned.add(key(a.cat, it.id)); saveShop();
      fxText(`<div class="tp1">🎁 Mystery box!</div><div class="tp2">You got <b>${esc(it.name)}</b>. Equip it in the shop.</div>`); sfx.win(); return "gift";
    }
    if (sec === "packs") { inv[a.boost] = (inv[a.boost] || 0) + (+a.q || 1); saveShop(); if (!$("#game").hidden && S && S.puzzle) render(); fxText(`<div class="tp1">⚡ Power-up pack</div><div class="tp2">+${a.q} × ${esc((BOOSTS.find(b => b.id === a.boost) || {}).name || "")}</div>`, 4000); sfx.hint(); return "gift"; }
    if (sec === "dj") { const tr = find("music", a.track); if (muted || musicOff) toast("🎵 The owner is DJing! Turn sound and music on to hear it."); else { startTrack(tr); toast(`🎵 Owner DJ: ${tr.name}`); } setTimeout(() => { stopMusic(); playMusic(); }, dur); return "fx"; }
    if (sec === "sky") { const sc = find("scenes", a.scene), L = $("#sceneLayer"); L.style.background = sc.bg; L.hidden = false; setTimeout(applyGear, dur); return "fx"; }
    if (sec === "float") { const was = equip.mover; equip.mover = a.mover; renderMovers(); setTimeout(() => { equip.mover = was; moverKey = "\u0000"; renderMovers(); }, dur); return "fx"; }
    if (sec === "wash") { const el = document.createElement("div"); el.className = "trollWash"; el.style.background = `hsl(${a.hue} 100% 50% / .35)`; layer().appendChild(el); setTimeout(() => el.remove(), dur); return "fx"; }
    if (sec === "sound") { playSound(a.snd, a.p || 1); toast(`🔊 ${SOUNDS30[a.snd]}!`); return "fx"; }
    if (sec === "tags") { const tag = $("#titleTag"), was = [tag.textContent, tag.hidden]; tag.textContent = a.tag; tag.hidden = false; toast(`🏷️ The owner gave you the name tag "${a.tag}"`); setTimeout(() => { tag.textContent = was[0]; tag.hidden = was[1]; }, dur); return "fx"; }
    if (sec === "announce") { const el = fxText(`<div class="tp1">📣 Announcement</div><div class="tp2"></div>`, 7000); el.querySelector(".tp2").textContent = a.text; sfx.hint(); return "fx"; }
    if (sec === "celebrate") { const el = fxText(`<div class="tp1">${a.em}</div><div class="tp2"></div>`, 6000); el.querySelector(".tp2").textContent = a.text; emojiRain(a.em, 8000); sfx.win(); return "fx"; }
    if (sec === "emoji") { emojiRain(a.emoji, 15000, 50); return "fx"; }
    if (sec === "outfits") {
      const got = OUTFIT_PARTS.map((p, j) => { const l = A.PARTS[p].list.filter(x => x.t === a.t); return l.length ? [p, l[(a.k * 3 + j * 2 + 1) % l.length]] : null; }).filter(Boolean);
      got.forEach(([p, it]) => { avOwned.add(p + ":" + it.id); avMeta[p + ":" + it.id] = Date.now(); }); saveProfile();
      fxText(`<div class="tp1">👕 Outfit drop!</div><div class="tp2">${got.map(([, it]) => esc(it.name)).join(", ")}. Wear it from your avatar.</div>`, 7000); sfx.win(); return "gift";
    }
    if (sec === "pets") {
      const p = find("pets", a.pet); if (!p) return ""; owned.add(key("pets", p.id)); saveShop();
      const row = document.createElement("div"); row.className = "parade"; row.textContent = (p.em + " ").repeat(14); layer().appendChild(row); setTimeout(() => row.remove(), 9000);
      toast(`🐾 Pet parade! You got ${p.name}`); sfx.win(); return "gift";
    }
    if (sec === "quiz") {
      const q = makeQ(a.cat, E.rng(Date.now() % 1e9)), el = fxText(`<div class="tp1">🧠 Pop quiz! Win ${(+a.r).toLocaleString()} coins</div><div class="tp2 quizQ"></div><div class="vsAns"></div>`, 30000);
      el.querySelector(".quizQ").textContent = q.q; if (q.big) el.querySelector(".quizQ").classList.add("flag");
      el.querySelector(".vsAns").innerHTML = q.opts.map(o => `<button class="btn qa" data-pq="${esc(o)}">${esc(o)}</button>`).join("");
      el.onclick = e => { const b = e.target.closest("[data-pq]"); if (!b) return; const ok = b.dataset.pq === q.a; if (ok) { coins += +a.r; saveShop(); renderCoins(); sfx.win(); } else sfx.bad();
        el.innerHTML = `<div class="tp1">${ok ? "✅ Correct!" : "❌ Not quite"}</div><div class="tp2">${ok ? `+${(+a.r).toLocaleString()} coins` : `The answer was ${esc(q.a)}`}</div>`; setTimeout(() => el.remove(), 2500); };
      return "gift";
    }
    if (sec === "score") { const b = LS.get("packit.bonusPts", 0) + (+a.pts || 0); LS.set("packit.bonusPts", b); renderMenu(); postScore(true); fxText(`<div class="tp1">📈 +${(+a.pts).toLocaleString()} points</div><div class="tp2">The owner boosted your Top 100 score!</div>`, 5000); sfx.win(); return "gift"; }
    if (sec === "shout") { const el = fxText(`<div class="tp1 shout" style="color:hsl(${a.h} 100% 62%)"></div><div class="tp2">From the owner</div>`, 7000); el.querySelector(".shout").textContent = `${a.s} ${g.who || "you"}!`; emojiRain("⭐", 7000, 24); sfx.win(); return "fx"; }
    if (sec === "spins") {
      const win = Math.round((a.lo + Math.random() * (a.hi - a.lo)) / 10) * 10, el = fxText(`<div class="tp1">🎡 Lucky spin!</div><div class="wheel">🎡</div><div class="tp2">Spinning…</div>`, 7000);
      setTimeout(() => { coins += win; saveShop(); renderCoins(); sfx.win(); el.querySelector(".tp2").textContent = `You won ${win.toLocaleString()} coins!`; }, 2600);
      return "gift";
    }
    return "";
  }
  async function runLocalAct(sec, a) {
    if (!db) { toast("This works at the online version (coming soon)."); return; }
    try {
      if (sec === "coinEvent") { await db.doc("events/now").set({ ...gEvent, mult: a.mult, multUntil: Date.now() + a.ms, at: Date.now() }); toast(`🌍 ×${a.mult} coins for everyone is on!`); }
      if (sec === "hintEvent") { await db.doc("events/now").set({ ...gEvent, hints: a.hints, hintsUntil: Date.now() + a.ms, at: Date.now() }); toast(`💡 +${a.hints} hints for everyone is on!`); }
      if (sec === "quickCodes") {
        const code = "PACK" + Math.random().toString(36).slice(2, 8).toUpperCase();
        await db.doc(`codes/${await codeHash(code)}`).set({ coins: a.coins, active: true, at: Date.now() });
        if (isOwner) { myCodes = myCodes.concat([{ code, coins: a.coins, at: Date.now() }]); await db.doc(ud("codes")).set({ list: myCodes }); }
        try { await navigator.clipboard.writeText(code); } catch {}
        fxText(`<div class="tp1">🎟️ ${code}</div><div class="tp2">Worth ${a.coins.toLocaleString()} coins. Copied, ready to share!</div>`, 8000);
      }
    } catch { toast("Couldn't do that. Only admins who can edit the game can."); }
  }
  async function stopEvents() { if (db) try { await db.doc("events/now").set({ mult: 1, multUntil: 0, hints: 0, hintsUntil: 0, at: Date.now() }); toast("Events stopped"); } catch {} }

  /* ---------------- admins (owner only) ---------------- */
  let isOwner = false, admins = new Set(), vips = new Set(), isVip = false, ownerId = "", ownerName = "", adminDocs = new Map();
  /* ---------------- VIP (owner only): gem background + big golden button ---------------- */
  const GEM_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="gdD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#bff6ff"/><stop offset="1" stop-color="#7fd8ff"/></linearGradient>
    <linearGradient id="gdR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8aa6"/><stop offset=".5" stop-color="#e0103a"/><stop offset="1" stop-color="#6a0016"/></linearGradient>
    <linearGradient id="gdE" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9dffc8"/><stop offset=".5" stop-color="#12b866"/><stop offset="1" stop-color="#05502a"/></linearGradient>
    <linearGradient id="gdG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".4" stop-color="#ffd23d"/><stop offset="1" stop-color="#b07a00"/></linearGradient>
    <symbol id="gemCut" viewBox="0 0 40 34"><path d="M8 2h24l8 10-20 22L0 12z" fill="var(--gf)"/><path d="M0 12h40M8 2l6 10 6-10 6 10 6-10M14 12l6 22 6-22" stroke="#fff" stroke-opacity=".55" stroke-width="1" fill="none"/><path d="M10 4l3 6H4z" fill="#fff" opacity=".7"/></symbol>
    <symbol id="gemBar" viewBox="0 0 44 26"><path d="M8 2h28l8 22H0z" fill="url(#gdG)"/><path d="M12 6h20l4 12H8z" fill="#fff" opacity=".22"/><path d="M8 2h28l8 22H0z" fill="none" stroke="#7a5200" stroke-width="1.4"/></symbol>
    <symbol id="gemCoin" viewBox="0 0 30 30"><circle cx="15" cy="15" r="14" fill="url(#gdG)" stroke="#8a5d00" stroke-width="1.5"/><circle cx="15" cy="15" r="9.5" fill="none" stroke="#fff6c8" stroke-opacity=".7"/><text x="15" y="20" text-anchor="middle" font-size="13" font-weight="900" fill="#8a5d00" font-family="Orbitron,sans-serif">V</text></symbol>
  </defs></svg>`;
  const GEM_KINDS = [["gemCut", "url(#gdD)"], ["gemCut", "url(#gdR)"], ["gemBar", ""], ["gemCut", "url(#gdD)"], ["gemCoin", ""], ["gemCut", "url(#gdR)"], ["gemCut", "url(#gdE)"], ["gemBar", ""]];
  const gemSvg = (k, size, extra = "") => { const [sym, f] = GEM_KINDS[k % GEM_KINDS.length]; return `<svg class="gem" ${extra} width="${size}" height="${size}" style="--gf:${f}"><use href="#${sym}"/></svg>`; };
  let vipBuilt = false, vipGemsOn = LS.get("packit.vipGems", true);
  function buildVipBg() {
    if (vipBuilt) return; vipBuilt = true;
    document.body.insertAdjacentHTML("afterbegin", GEM_DEFS);
    const out = [];
    for (let i = 0; i < 110; i++) {
      const s = 16 + Math.round(Math.random() * 40), x = (i * 37.7) % 100 + Math.random() * 3, y = (i * 61.3) % 100 + Math.random() * 3;
      out.push(`<span class="gemSpot" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--r:${Math.round(Math.random() * 60 - 30)}deg;animation-delay:${(-Math.random() * 6).toFixed(2)}s;animation-duration:${(4 + Math.random() * 5).toFixed(2)}s">${gemSvg(i, s)}</span>`);
    }
    for (let i = 0; i < 40; i++) out.push(`<i class="gemTwinkle" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;animation-delay:${(-Math.random() * 3).toFixed(2)}s"></i>`);
    $("#vipBg").innerHTML = out.join("");
  }
  function renderOwnerBadge() { const b = $("#ownerBadge"); b.hidden = !ownerName; b.querySelector("b").textContent = ownerName.slice(0, 16); }
  function setVip() {
    renderRank();
    isVip = isOwner || vips.has(uid); const on = isVip;
    $("#vipZone").hidden = !on;
    if (on) buildVipBg();
    $("#vipBg").hidden = !(on && vipGemsOn);
    document.body.classList.toggle("vipOwner", on && vipGemsOn);
    $("#vipGems").textContent = vipGemsOn ? "💎 Gems: on" : "Gems: off";
  }
  $("#vipGems").onclick = () => { vipGemsOn = !vipGemsOn; LS.set("packit.vipGems", vipGemsOn); setVip(); };
  $("#vipShopBtn").onclick = () => openVipShop();
  function gemRain(ms = 9000, n = 46, only) {
    const box = document.createElement("div"); box.className = "trollRain"; layer().appendChild(box);
    box.innerHTML = Array.from({ length: n }, (_, i) => `<span class="mv mv-fall" style="top:0;left:${(Math.random() * 96).toFixed(1)}%;animation-duration:${(2.5 + Math.random() * 3.5).toFixed(2)}s;animation-delay:${(-Math.random() * 4).toFixed(2)}s">${gemSvg(only != null ? only : i, 22 + Math.round(Math.random() * 34))}</span>`).join("");
    setTimeout(() => box.remove(), ms);
  }
  function fanfare() { if (muted) return; [[523, 0], [659, .12], [784, .24], [1047, .36], [784, .6], [1047, .72]].forEach(([f, d]) => tone(f, .22, "triangle", .09, 0, d)); tone(1568, .6, "sine", .05, 2093, .9); }
  function chime() { if (muted) return; [0, .07, .14, .21, .28].forEach((d, i) => tone(1800 + i * 300, .18, "sine", .05, 0, d)); }
  const GOLD = ["#ffd23d", "#fff3b0", "#ffffff", "#e0103a", "#bff6ff", "#ffb300"];
  function vipFlash(cls, ms) { document.body.classList.remove(cls); void document.body.offsetWidth; document.body.classList.add(cls); setTimeout(() => document.body.classList.remove(cls), ms); }
  const VIP_FX = [
    ["Diamond storm", () => { gemRain(9000, 50, 0); chime(); }],
    ["Ruby rain", () => { gemRain(9000, 50, 1); chime(); }],
    ["Gold bar avalanche", () => { gemRain(9000, 44, 2); fanfare(); }],
    ["VIP coin shower", () => { gemRain(9000, 50, 4); chime(); }],
    ["Treasure everywhere", () => { gemRain(10000, 70); fanfare(); }],
    ["Golden fireworks", () => { burst({ cols: GOLD, motion: "blast", price: EX, shape: "◆" }); fanfare(); }],
    ["Gem fountain", () => { burst({ cols: GOLD, motion: "fountain", price: EX, shape: "◆" }); chime(); }],
    ["Royal ring", () => { burst({ cols: GOLD, motion: "ring", price: EX, shape: "◆" }); chime(); }],
    ["Gold spiral", () => { burst({ cols: GOLD, motion: "spiral", price: EX, shape: "◆" }); chime(); }],
    ["Gold dust rain", () => { burst({ cols: GOLD, motion: "rain", price: EX, shape: "◆" }); chime(); }],
    ["Golden sweep", () => { vipFlash("vipSweep", 1600); chime(); }],
    ["Gem party", () => { vipFlash("vipParty", 8000); emojiRain("✨", 8000, 30); fanfare(); }],
    ["Crown rain", () => { emojiRain("👑", 9000, 36); fanfare(); }],
    ["Money rain", () => { emojiRain("💰", 9000, 36); chime(); }],
    ["Red carpet", () => { popup(`<div class="tp1">👑 ${isOwner ? "THE OWNER" : "A VIP"} HAS ARRIVED</div><div class="tp2">Everybody bow to the VIP</div>`, 4500).classList.add("vipPop"); fanfare(); burst({ cols: GOLD, motion: "fountain", price: EX, shape: "◆" }); }],
    ["Giant VIP", () => { popup(`<div class="vipMega">VIP</div>`, 3500).classList.add("vipPop", "vipBare"); fanfare(); gemRain(6000, 30); }],
    ["Treasure chest", () => { popup(`<div class="tp1">🧰 VIP treasure chest</div><div class="tp2 vipChest">${[0, 1, 2, 4, 6].map(k => gemSvg(k, 46)).join("")}</div>`, 4500).classList.add("vipPop"); chime(); burst({ cols: GOLD, motion: "blast", price: EX, shape: "◆" }); }],
    ["Rainbow diamonds", () => { burst({ cols: ["#ff3d5a", "#ffb43d", "#fff23d", "#5dff9e", "#2ef2ff", "#7a5dff", "#ff3df2", "#ffffff"], motion: "blast", price: EX, shape: "◆" }); gemRain(8000, 40, 0); chime(); }],
    ["Spinning gems", () => { vipFlash("vipSpin", 6000); chime(); }],
    ["Golden screen", () => { vipFlash("vipGoldScreen", 5000); fanfare(); }]
  ];
  let vipLast = -1, vipClicks = LS.get("packit.vipClicks", 0);
  $("#vipBtn").onclick = () => {
    if (!isVip) return;
    let i; do i = Math.floor(Math.random() * VIP_FX.length); while (i === vipLast && VIP_FX.length > 1); vipLast = i;
    const b = $("#vipBtn"); b.classList.remove("hit"); void b.offsetWidth; b.classList.add("hit");
    VIP_FX[i][1]();
    vipClicks++; LS.set("packit.vipClicks", vipClicks);
    toast(`👑 ${VIP_FX[i][0]} · VIP click #${vipClicks.toLocaleString()}`);
  };
  function listenAdmins() {
    if (!db) return;
    try {
      db.collection("admins").onSnapshot(s => {
        adminDocs = new Map(s.docs.map(d => [d.id, d.data() || {}]));
        const own = [...adminDocs].find(([, v]) => v.owner); ownerId = own ? own[0] : ""; ownerName = own ? String(own[1].name || "") : "";
        admins = new Set([...adminDocs].filter(([, v]) => !v.owner && v.admin !== false).map(([id]) => id));
        vips = new Set([...adminDocs].filter(([, v]) => v.vip).map(([id]) => id));
        const wasVip = isVip; setVip(); renderOwnerBadge(); if (isVip && !wasVip && !isOwner) toast("💎 The owner made you a VIP!");
        const was = isAdmin; isAdmin = isOwner || admins.has(uid);
        $("#adminBtn").hidden = !(isAdmin || canAdmin);
        if (isAdmin && !was && !isOwner) toast("🛡️ You're now a helper admin!");
        if (!$("#adminOv").hidden) { if (!isAdmin) $("#adminOv").hidden = true; else renderAdmin(); }
      });
    } catch {}
  }

  [["lava", "Lava", "#c2410c", "#3a0d00"], ["ice", "Frost", "#7fd3ea", "#1d4f63"], ["toxic", "Toxic", "#7ccf1c", "#264a00"]].forEach(([v, vn, skin, dark]) =>
    MONSTERS.slice(0, 11).forEach(m => MONSTERS.push({ ...m, id: `${m.id}-${v}`, name: `${vn} ${m.name}`, skin, dark })));


  /* ---------------- 30 more admin sections, 50 things each ---------------- */
  const pick50 = list => spread(list, 50);
  const giftable = cat => CATS[cat].list.filter(x => x.price < EX && x.id !== "none");
  const avGiftable = part => A.PARTS[part].list.filter(x => x.price > 0 && x.price < A.EXA);
  const TRIPS9 = [0, 7777, 15555, 23333, 31111, 38888, 46666, 54444, 62222].map(i => E.tripAt(i)).filter(Boolean);
  const MODE5 = [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"], ["extreme", "Extreme"], ["endless", "Never-ending"]];
  const WEATHER = [["🌧️", "Rain"], ["❄️", "Snow"], ["🍂", "Falling leaves"], ["🌸", "Cherry blossom"], ["🫧", "Bubbles"], ["⭐", "Star shower"], ["☄️", "Meteor shower"], ["🦋", "Butterflies"], ["🍬", "Candy storm"], ["⚡", "Lightning storm"]];
  const INTENS = [["Light", 12], ["Gentle", 22], ["Steady", 34], ["Heavy", 50], ["Storm", 80]];
  const FILTERS = Array.from({ length: 50 }, (_, i) => {
    const kinds = [["Blur", v => `blur(${1 + v}px)`], ["Sepia", v => `sepia(${.3 + v * .07})`], ["Grey", v => `grayscale(${.3 + v * .07})`], ["Contrast", v => `contrast(${1.3 + v * .25})`], ["Super colour", v => `saturate(${1.6 + v * .5})`],
      ["Hue shift", v => `hue-rotate(${36 + v * 36}deg)`], ["Dim", v => `brightness(${.75 - v * .05})`], ["Glow", v => `brightness(${1.2 + v * .1})`], ["Retro", v => `sepia(.6) hue-rotate(${v * 30}deg) saturate(1.5)`], ["Dream", v => `blur(1px) saturate(${1.5 + v * .3}) hue-rotate(${v * 20}deg)`]];
    const [kn, f] = kinds[i % 10], v = Math.floor(i / 10); return { n: `${kn} filter, level ${v + 1}`, a: { f: f(v) } };
  });
  const PETSAY = ["I'm hungry. Feed me snacks!", "Pack faster, I'm bored!", "That sock smells weird.", "Can I come on the trip too?", "I ate one of your items. Oops.", "You're the best packer ever!", "Is it nap time yet?",
    "I saw the owner. They're watching.", "Turn it! Double tap it!", "Wow, nice move!", "That doesn't fit, silly.", "I believe in you!", "Where are we going?", "I want a bigger backpack.", "Did you pack my toy?",
    "Let's go to the beach!", "Brrr, it's cold in here.", "I'm a VIP pet now.", "One more round, please!", "Your hint is right there…", "High five! ✋", "I can smell pizza.", "Are we there yet?",
    "I'm secretly a dragon.", "Shhh, I'm hiding.", "Look behind you! Just kidding.", "You dropped something!", "Let's beat the Top 100!", "I need a holiday.", "Teach me to pack!",
    "Best day ever!", "Give me a cookie.", "I'm the boss now.", "Zzzz…", "Who packed this mess?", "So shiny!", "I'm dancing!", "Woohoo!", "Can we buy a hat?", "I love you!",
    "Battle a friend!", "That was close!", "Keep going!", "Legend!", "Packing champion!", "My paws are tired.", "Snack break?", "I'm famous!", "Don't forget the toothbrush!", "Bye bye!"];
  const ADMIN_LINES = ["Great job, keep packing!", "Remember to save your game!", "Who's going to top the leaderboard today?", "Try a VS battle with a friend!", "Secret codes drop soon…",
    "Be kind to other players!", "Extreme mode is calling you.", "Nice backpack!", "I see you…", "You're doing amazing!", "Drink some water!", "Take a break if you need one.", "Your avatar looks cool!",
    "Did you find the hidden code?", "Pets love you.", "Ready for a challenge?", "New items soon!", "Thanks for playing!", "You're a legend.", "Don't forget your passport!",
    "Packing is an art.", "Rotate with R!", "Hints help!", "Never give up!", "GG!", "Wow, fast!", "Can you beat round 10?", "Watch out for trolls 😈", "The shop has 72,900 items!",
    "Friends make it better.", "I'm the owner, hi!", "Have a great day!", "Stay cool 😎", "Big brain time 🧠", "You unlocked: my respect.", "Keep calm and pack on.",
    "Luck is on your side.", "Bonus round incoming…", "Look at the stars ⭐", "Smile!", "Party later? 🎉", "Packing master!", "That was epic.", "Teamwork!", "Go go go!",
    "Almost there!", "Perfect fit!", "One more round?", "Goodnight, packers 🌙", "See you tomorrow!"];
  const COMPANIES = ("Apple|Technology|USA,Microsoft|Technology|USA,Alphabet (Google)|Technology|USA,Amazon|Retail & cloud|USA,Meta|Social media|USA,Nvidia|Chips|USA,Tesla|Cars|USA,Netflix|Streaming|USA,Disney|Entertainment|USA,Nike|Sportswear|USA," +
    "Coca-Cola|Drinks|USA,PepsiCo|Food & drinks|USA,McDonald's|Restaurants|USA,Starbucks|Coffee|USA,Walmart|Retail|USA,Costco|Retail|USA,Target|Retail|USA,Home Depot|Retail|USA,IBM|Technology|USA,Intel|Chips|USA,AMD|Chips|USA," +
    "Oracle|Software|USA,Salesforce|Software|USA,Adobe|Software|USA,Cisco|Networking|USA,Qualcomm|Chips|USA,PayPal|Payments|USA,Visa|Payments|USA,Mastercard|Payments|USA,JPMorgan Chase|Banking|USA,Goldman Sachs|Banking|USA," +
    "Bank of America|Banking|USA,Berkshire Hathaway|Investing|USA,Johnson & Johnson|Health|USA,Pfizer|Medicine|USA,Procter & Gamble|Household goods|USA,General Motors|Cars|USA,Ford|Cars|USA,Boeing|Aircraft|USA,Lockheed Martin|Aerospace|USA,SpaceX|Space|USA," +
    "Uber|Ride sharing|USA,Airbnb|Travel|USA,Spotify|Music streaming|Sweden,Zoom|Video calls|USA,Snap|Social media|USA,Pinterest|Social media|USA,Reddit|Social media|USA,X (Twitter)|Social media|USA,LinkedIn|Social network|USA,eBay|Online shopping|USA," +
    "Dell|Computers|USA,HP|Computers|USA,Lenovo|Computers|China,Samsung|Electronics|South Korea,LG|Electronics|South Korea,Hyundai|Cars|South Korea,Kia|Cars|South Korea,SK Hynix|Chips|South Korea,Sony|Electronics|Japan,Nintendo|Games|Japan," +
    "Toyota|Cars|Japan,Honda|Cars|Japan,Nissan|Cars|Japan,Panasonic|Electronics|Japan,Canon|Cameras|Japan,Nikon|Cameras|Japan,Uniqlo|Clothing|Japan,SoftBank|Investing|Japan,Hitachi|Engineering|Japan,Mitsubishi|Industry|Japan," +
    "Alibaba|Online shopping|China,Tencent|Technology|China,ByteDance (TikTok)|Social media|China,Huawei|Telecoms|China,Xiaomi|Electronics|China,BYD|Electric cars|China,Baidu|Search|China,JD.com|Online shopping|China,Shein|Fashion|Singapore,TSMC|Chips|Taiwan," +
    "Foxconn|Electronics|Taiwan,Acer|Computers|Taiwan,Asus|Computers|Taiwan,Tata|Industry|India,Reliance Industries|Industry|India,Infosys|IT services|India,Wipro|IT services|India,Mahindra|Cars|India,Flipkart|Online shopping|India,Airtel|Telecoms|India," +
    "Volkswagen|Cars|Germany,BMW|Cars|Germany,Mercedes-Benz|Cars|Germany,Porsche|Cars|Germany,Audi|Cars|Germany,Siemens|Engineering|Germany,SAP|Software|Germany,Adidas|Sportswear|Germany,Puma|Sportswear|Germany,Bosch|Engineering|Germany," +
    "Allianz|Insurance|Germany,Deutsche Bank|Banking|Germany,Lufthansa|Airline|Germany,BASF|Chemicals|Germany,Bayer|Medicine|Germany,Airbus|Aircraft|France,LVMH|Luxury|France,L'Oréal|Beauty|France,Chanel|Luxury|France,Hermès|Luxury|France," +
    "Renault|Cars|France,Peugeot|Cars|France,Michelin|Tyres|France,TotalEnergies|Energy|France,Danone|Food|France,Carrefour|Retail|France,Ubisoft|Games|France,Air France|Airline|France,Ferrari|Cars|Italy,Lamborghini|Cars|Italy," +
    "Fiat|Cars|Italy,Gucci|Luxury|Italy,Prada|Luxury|Italy,Ferrero|Chocolate|Italy,Barilla|Food|Italy,Lavazza|Coffee|Italy,Nestlé|Food|Switzerland,Rolex|Watches|Switzerland,Novartis|Medicine|Switzerland,Roche|Medicine|Switzerland," +
    "Lindt|Chocolate|Switzerland,Swatch|Watches|Switzerland,UBS|Banking|Switzerland,Logitech|Electronics|Switzerland,IKEA|Furniture|Sweden,Volvo|Cars|Sweden,H&M|Clothing|Sweden,Ericsson|Telecoms|Sweden,Klarna|Payments|Sweden,Mojang|Games|Sweden," +
    "Lego|Toys|Denmark,Maersk|Shipping|Denmark,Novo Nordisk|Medicine|Denmark,Carlsberg|Drinks|Denmark,Pandora|Jewellery|Denmark,Nokia|Telecoms|Finland,Supercell|Games|Finland,Rovio|Games|Finland,Equinor|Energy|Norway,Philips|Electronics|Netherlands," +
    "Shell|Energy|UK,ASML|Chips|Netherlands,Heineken|Drinks|Netherlands,Booking.com|Travel|Netherlands,KLM|Airline|Netherlands,Adyen|Payments|Netherlands,Unilever|Household goods|UK,BP|Energy|UK,HSBC|Banking|UK,Barclays|Banking|UK," +
    "Tesco|Supermarkets|UK,Rolls-Royce|Engines|UK,Jaguar Land Rover|Cars|UK,Burberry|Fashion|UK,Vodafone|Telecoms|UK,BT|Telecoms|UK,Arm|Chips|UK,Dyson|Appliances|UK,Cadbury|Chocolate|UK,British Airways|Airline|UK," +
    "Zara (Inditex)|Clothing|Spain,Santander|Banking|Spain,Telefónica|Telecoms|Spain,Iberia|Airline|Spain,Red Bull|Drinks|Austria,KTM|Motorbikes|Austria,Spotify|Music|Sweden,Shopify|Online stores|Canada,RBC|Banking|Canada,Lululemon|Sportswear|Canada," +
    "Tim Hortons|Coffee|Canada,Bombardier|Trains & planes|Canada,BlackBerry|Software|Canada,Air Canada|Airline|Canada,Canva|Design software|Australia,Atlassian|Software|Australia,Qantas|Airline|Australia,BHP|Mining|Australia,Rio Tinto|Mining|Australia,Woolworths|Supermarkets|Australia," +
    "Commonwealth Bank|Banking|Australia,Telstra|Telecoms|Australia,Afterpay|Payments|Australia,Fonterra|Dairy|New Zealand,Air New Zealand|Airline|New Zealand,Xero|Accounting software|New Zealand,Petrobras|Energy|Brazil,Vale|Mining|Brazil,Embraer|Aircraft|Brazil,Nubank|Banking|Brazil," +
    "Mercado Libre|Online shopping|Argentina,Bimbo|Bakery|Mexico,Cemex|Building materials|Mexico,América Movil|Telecoms|Mexico,Emirates|Airline|UAE,Etihad|Airline|UAE,Qatar Airways|Airline|Qatar,Saudi Aramco|Energy|Saudi Arabia,Turkish Airlines|Airline|Turkey,Naspers|Investing|South Africa," +
    "MTN|Telecoms|South Africa,Shoprite|Supermarkets|South Africa,Dangote|Industry|Nigeria,Safaricom|Telecoms|Kenya,Jumia|Online shopping|Nigeria,Singapore Airlines|Airline|Singapore,Grab|Ride sharing|Singapore,DBS|Banking|Singapore,Sea (Shopee)|Online shopping|Singapore,Gojek|Ride sharing|Indonesia," +
    "Samsung Electronics|Electronics|South Korea,Epic Games|Games|USA,Roblox|Games|USA,Activision Blizzard|Games|USA,Electronic Arts|Games|USA,Valve|Games|USA,Riot Games|Games|USA,Mattel|Toys|USA,Hasbro|Toys|USA,Lego Group|Toys|Denmark," +
    "OpenAI|AI|USA,Anthropic|AI|USA,DeepMind|AI|UK,Hugging Face|AI|USA,Stripe|Payments|USA,Square (Block)|Payments|USA,Revolut|Banking|UK,Monzo|Banking|UK,Duolingo|Education|USA,Khan Academy|Education|USA," +
    "Patagonia|Outdoor clothing|USA,The North Face|Outdoor clothing|USA,JanSport|Backpacks|USA,Osprey|Backpacks|USA,Samsonite|Luggage|USA,Herschel|Backpacks|Canada,Fjällräven|Backpacks|Sweden,Eastpak|Backpacks|USA,Columbia|Outdoor clothing|USA,Decathlon|Sports shops|France").split(",").map(x => { const [n, i, c] = x.split("|"); return { n, i, c }; });
  const shopGift = (id, name, cat) => [id, name, pick50(giftable(cat)).map(x => ({ n: `Give: ${x.em ? x.em + " " : ""}${x.name}`, a: { cat, id: x.id }, keep: 1 })), "shopGift"];
  const avGift = (id, name, part) => [id, name, pick50(avGiftable(part)).map(x => ({ n: `Give: ${x.name}`, a: { part, id: x.id }, keep: 1 })), "avGift"];
  const ACTS2 = [
    ["everyone", "🌍 Everyone (force)", [
      ...[["shop", "Open the shop"], ["board", "Open the Top 100"], ["wardrobe", "Open their avatar wardrobe"], ["menu", "Send everyone back to the menu"], ["friends", "Open Friends"]].map(([go, n]) => ({ n: `Force everyone: ${n}`, a: { go } })),
      ...MODE5.flatMap(([m, mn]) => TRIPS9.map(t => ({ n: `Force everyone to play ${mn}: ${t.emoji} ${t.name}`, a: { mode: m, trip: t.id } })))], "all"],
    ["company", "🏢 Companies", COMPANIES.map(c => ({ n: `${c.n}`, sub: `${c.i} · ${c.c}`, a: { name: c.n, sub: `${c.i} · ${c.c}` } })), "all"],
    ["weather", "🌦️ Weather", WEATHER.flatMap(([e, w]) => INTENS.map(([iname, cnt]) => ({ n: `${e} ${iname} ${w.toLowerCase()}`, a: { em: e, cnt } })))],
    ["filters", "🎞️ Screen filters", FILTERS],
    ["bagSwap", "🎒 Bag recolour (1:30)", pick50(STYLES).map(x => ({ n: `${x.name} bag`, a: { look: x.id } }))],
    ["petSwap", "🐶 Pet swap (1:30)", pick50(CATS.pets.list.filter(p => p.price < EX)).map(p => ({ n: `${p.em} ${p.name}`, a: { em: p.em } }))],
    ["charmSwap", "🔑 Keychain swap (1:30)", pick50(CATS.charms.list.filter(p => p.price < EX)).map(p => ({ n: `${p.em} ${p.name}`, a: { em: p.em } }))],
    shopGift("giveTitles", "🏷️ Title gifts", "titles"), shopGift("giveSongs", "🎶 Song gifts", "music"), shopGift("giveScenes", "🖼️ Background gifts", "scenes"),
    shopGift("giveMovers", "✨ Moving thing gifts", "movers"), shopGift("giveFx", "🎇 Win effect gifts", "effects"), shopGift("giveBags", "🎒 Backpack gifts", "bags"), shopGift("givePatterns", "🧩 Pattern gifts", "styles"),
    avGift("giveHats", "🎩 Hat drops", "hat"), avGift("giveShoes", "👟 Shoe drops", "shoes"), avGift("giveGlasses", "🕶️ Glasses drops", "glasses"), avGift("giveTops", "👚 Top drops", "top"),
    avGift("giveHair", "💇 Hair drops", "hair"), avGift("giveAvBg", "🌄 Avatar background drops", "bg"),
    ["blitz", "🧮 Quiz blitz", [...QUIZ.flatMap(([c, qn]) => [25, 75, 150, 300, 600, 1200, 2500].map(r => ({ n: `${qn} question · win ${r.toLocaleString()} coins`, a: { cat: c, r }, keep: 1 }))), { n: "🎲 Mix mega question · win 10,000 coins", a: { cat: "mix", r: 10000 }, keep: 1 }]],
    ["tilt", "↪️ Screen tilts (1:30)", Array.from({ length: 50 }, (_, i) => { const d = (i % 25 + 1) * 3 * (i < 25 ? 1 : -1); return { n: `Tilt ${d > 0 ? "right" : "left"} ${Math.abs(d)}°`, a: { deg: d } }; })],
    ["zoom", "🔎 Zooms (1:30)", Array.from({ length: 50 }, (_, i) => { const z = [.5, .6, .7, .8, .9, 1.1, 1.2, 1.35, 1.5, 1.7][i % 10], o = ["center", "top left", "top right", "bottom left", "bottom right"][Math.floor(i / 10)]; return { n: `Zoom ×${z} from the ${o}`, a: { z, o } }; })],
    ["shakes", "📳 Shakes (1:30)", Array.from({ length: 50 }, (_, i) => { const amp = 2 + (i % 10) * 2, sp = [.08, .15, .25, .4, .7][Math.floor(i / 10)]; return { n: `Shake size ${i % 10 + 1}, speed ${5 - Math.floor(i / 10)}`, a: { amp, sp } }; })],
    ["petSays", "🐾 Pet speech", PETSAY.map(t => ({ n: `Pet says: "${t}"`, a: { text: t } }))],
    ["adminSays", "🗣️ Admin says", ADMIN_LINES.map(t => ({ n: `"${t}"`, a: { text: t } }))],
    ["party", "🥳 Party themes", ["🎉", "🎈", "🎂", "🪩", "🍕", "🎃", "🎄", "💖", "🌴", "🚀"].flatMap(e => [0, 72, 144, 216, 288].map(h => ({ n: `${e} party, colour ${h / 72 + 1}`, a: { em: e, h }, sw: `hsl(${h} 100% 55%)` })))],
    ["parade", "👾 Monster parades", [...MONSTERS.map(m => ({ n: `${m.em} ${m.name} walks by`, a: { m: m.id } })), ...["👻", "🦇", "🎃", "🕷️", "🐉", "👽"].map(e => ({ n: `${e} parade`, a: { em: e } }))].slice(0, 50)],
    ["timeGift", "⏱️ Time gifts", Array.from({ length: 50 }, (_, i) => ({ n: `+${(i + 1) * 5} seconds on their clock`, a: { s: (i + 1) * 5 }, keep: 1 }))],
    ["hintGift", "💡 Instant hints", Array.from({ length: 50 }, (_, i) => ({ n: `+${i + 1} hint${i ? "s" : ""} this round`, a: { h: i + 1 }, keep: 1 }))]
  ];
  const shopGiftC = (id, name, cat, coll) => [id, name, pick50(giftable(cat).filter(x => (x.t || "") === coll)).map(x => ({ n: `Give: ${x.em ? x.em + " " : ""}${x.name}`, a: { cat, id: x.id }, keep: 1 })), "shopGift"];
  COLL.filter(([t]) => ["neon", "sakura", "desert", "cyber", "royal"].includes(t)).forEach(([t, tn]) => Object.entries(CATS).forEach(([cat, c]) => ACTS2.push(shopGiftC(`g_${t}_${cat}`, `🎁 ${tn} ${c.tab.toLowerCase()} gifts`, cat, t))));
  ACTS2.push(avGift("giveBottoms", "👖 Bottoms drops", "bottom"), avGift("giveAcc", "🧣 Extras drops", "acc"));
  ACTS2.forEach(([id, name, list, kind]) => { ACT[id] = { name, list, kind, all: kind === "all" }; });
  const screens = () => document.querySelectorAll(".screen");
  const LOOK_UNDO = new Set();
  function timed(fn, undo) { fn(); const u = () => { if (!LOOK_UNDO.has(u)) return; LOOK_UNDO.delete(u); undo(); }; LOOK_UNDO.add(u); setTimeout(u, 90000); return "fx"; }
  // 🔄 Reset: puts your game back how it started (your backpack, pet, keychain, VIP gold and gems, no filters)
  function resetLooks() {
    [...LOOK_UNDO].forEach(u => { try { u(); } catch {} });
    screens().forEach(el => (el.style.filter = ""));
    [...document.body.classList].filter(c => c.startsWith("troll-")).forEach(c => document.body.classList.remove(c));
    document.querySelectorAll(".trollWash").forEach(el => el.remove());
    if (isOwner || isVip) { vipGemsOn = true; LS.set("packit.vipGems", true); }
    applyStyle(); applyGear(); setVip();
    toast("🔄 Reset! Everything is back to how it started.");
  }
  const ACT_RUN = {
    everyone: a => {
      document.querySelectorAll(".overlay").forEach(o => { if (o.id !== "vsOv" || !battle) o.hidden = true; });
      toast("🌍 The owner moved everyone!");
      if (a.go === "shop") openShop(); else if (a.go === "board") openBoard(); else if (a.go === "wardrobe") openProfile(); else if (a.go === "friends") openFriends();
      else if (a.go === "menu") { show("menu"); renderMenu(); }
      else if (a.mode) { pinned = a.trip; LS.set("packit.trip", pinned); renderTrips(); startMode(a.mode); }
      return "fx";
    },
    company: a => {
      const warn = fxText(`<div class="tp1">⚠️ Heads up</div><div class="tp2">A company showcase from the owner is coming. It will only stay for 2 minutes.</div>`, 4500);
      setTimeout(() => {
        const el = document.createElement("div"); el.className = "companyCard";
        el.innerHTML = `<div class="cLogo"></div><div><b class="cName"></b><small class="cSub"></small><small class="cNote">Shown by the owner · fades in 2 minutes</small></div>`;
        el.querySelector(".cLogo").textContent = String(a.name || "?").trim().charAt(0).toUpperCase();
        el.querySelector(".cName").textContent = String(a.name || "").slice(0, 60);
        el.querySelector(".cSub").textContent = String(a.sub || "").slice(0, 60);
        layer().appendChild(el); setTimeout(() => el.remove(), 120000);
      }, 4500);
      return "fx";
    },
    weather: a => { emojiRain(a.em, 90000, a.cnt); return "fx"; },
    filters: a => timed(() => screens().forEach(s => (s.style.filter = a.f)), () => screens().forEach(s => (s.style.filter = ""))),
    bagSwap: a => timed(() => applyStyle($("#pack"), lookOf(a.look)), () => applyStyle()),
    petSwap: a => { const p = $("#pet"), m = $("#menuPet"), was = [p.innerHTML, p.hidden, m.innerHTML, m.hidden]; return timed(() => { p.textContent = m.textContent = a.em; p.hidden = m.hidden = false; }, () => { [p.innerHTML, p.hidden, m.innerHTML, m.hidden] = was; }); },
    charmSwap: a => { const c = $("#charm"), was = [c.textContent, c.hidden]; return timed(() => { c.textContent = a.em; c.hidden = false; }, () => { [c.textContent, c.hidden] = was; }); },
    shopGift: a => { const it = find(a.cat, a.id); if (!it) return ""; owned.add(key(a.cat, a.id)); saveShop(); fxText(`<div class="tp1">🎁 Gift from the owner</div><div class="tp2">${esc(it.name)}. Equip it in the shop!</div>`, 4500); sfx.win(); return "gift"; },
    avGift: a => { const it = A.PARTS[a.part] && A.PARTS[a.part].list.find(x => x.id === a.id); if (!it) return ""; avOwned.add(a.part + ":" + a.id); avMeta[a.part + ":" + a.id] = Date.now(); saveProfile(); fxText(`<div class="tp1">👕 Gift from the owner</div><div class="tp2">${esc(it.name)}. Wear it from your avatar!</div>`, 4500); sfx.win(); return "gift"; },
    blitz: a => runAct({ sec: "quiz", a }),
    tilt: a => timed(() => screens().forEach(s => (s.style.rotate = a.deg + "deg")), () => screens().forEach(s => (s.style.rotate = ""))),
    zoom: a => timed(() => screens().forEach(s => { s.style.scale = a.z; s.style.transformOrigin = a.o; }), () => screens().forEach(s => { s.style.scale = ""; s.style.transformOrigin = ""; })),
    shakes: a => timed(() => { document.body.style.setProperty("--amp", a.amp + "px"); document.body.style.setProperty("--sp", a.sp + "s"); document.body.classList.add("troll-shakeX"); }, () => document.body.classList.remove("troll-shakeX")),
    petSays: a => { const el = document.createElement("div"); el.className = "petBubble"; el.textContent = `🐾 ${a.text}`; layer().appendChild(el); setTimeout(() => el.remove(), 9000); sfx.pick(); return "fx"; },
    adminSays: a => { const el = fxText(`<div class="tp1">🗣️ The owner says</div><div class="tp2"></div>`, 6000); el.querySelector(".tp2").textContent = a.text; sfx.hint(); return "fx"; },
    party: a => { emojiRain(a.em, 20000, 40); runAct({ sec: "wash", a: { hue: a.h } }); sfx.win(); toast(`${a.em} Party time!`); return "fx"; },
    parade: a => {
      const m = a.m && MONSTERS.find(x => x.id === a.m), row = document.createElement("div"); row.className = "parade monsterParade";
      row.innerHTML = m ? Array.from({ length: 5 }, () => `<span class="pm">${monsterSvg(m)}</span>`).join("") : (a.em + " ").repeat(14);
      layer().appendChild(row); setTimeout(() => row.remove(), 9000); return "fx";
    },
    timeGift: a => { if (!$("#game").hidden && S && S.puzzle && !S.done) { S.limit += a.s; toast(`⏱️ The owner gave you +${a.s} seconds!`); } else { inv.time = (inv.time || 0) + 1; saveShop(); toast("⏱️ The owner gave you an extra time power-up!"); } return "gift"; },
    hintGift: a => { if (!$("#game").hidden && S && S.puzzle && !S.done) { S.hints += a.h; render(); toast(`💡 The owner gave you +${a.h} hints!`); } else { inv.hint = (inv.hint || 0) + a.h; saveShop(); toast(`💡 The owner gave you ${a.h} hint power-up${a.h > 1 ? "s" : ""}!`); } return "gift"; }
  };

  /* ---------------- steal: take anything from any player ---------------- */
  let stealCat = "coins", stealColl = "", stealQ = "", stealCoins = 1000;
  const STEAL_CATS = [["coins", "💰 Coins"], ["boosts", "⚡ Power-ups"], ...Object.entries(CATS).map(([k, c]) => ["shop:" + k, "Shop: " + c.tab]), ...Object.entries(A.PARTS).filter(([, p]) => p.list.some(x => x.price > 0)).map(([k, p]) => ["av:" + k, "Avatar: " + p.name])];
  function stealList() {
    const q = stealQ.toLowerCase(), m = x => !q || x.name.toLowerCase().includes(q);
    if (stealCat === "boosts") return BOOSTS.filter(m).map(b => ({ id: b.id, name: b.name }));
    if (stealCat.startsWith("shop:")) return CATS[stealCat.slice(5)].list.filter(x => (x.t || "") === stealColl && x.id !== "none" && x.price > 0).filter(m);
    if (stealCat.startsWith("av:")) { const p = stealCat.slice(3), l = A.PARTS[p].list.filter(x => x.price > 0); return (A.THEMED.includes(p) ? l.filter(x => (x.t || "") === stealColl) : l).filter(m); }
    return [];
  }
  function stealHtml() {
    const who = trollAll ? `everyone (${players.filter(p => p.id !== uid).length} players)` : targetName(), items = stealList();
    const coll = (stealCat.startsWith("shop:") || (stealCat.startsWith("av:") && A.THEMED.includes(stealCat.slice(3))));
    return `<div class="arow"><span>Stealing from: <b class="tgt">${esc(who)}</b></span>
        <button class="btn${!giftTo && !trollAll ? " pri" : ""}" id="tMe">Me (test it)</button><button class="btn${trollAll ? " pri" : ""}" id="tAll">Everyone</button><button class="btn" data-atab="players">Pick a player</button></div>
      <div class="arow"><select id="sCat" class="ain">${STEAL_CATS.map(([k, n]) => `<option value="${k}" ${k === stealCat ? "selected" : ""}>${n}</option>`).join("")}</select>
        ${coll ? `<select id="sColl" class="ain">${COLL.map(([t, tn]) => `<option value="${t}" ${t === stealColl ? "selected" : ""}>${tn} collection</option>`).join("")}</select>` : ""}
        ${stealCat === "coins" ? "" : `<input id="sQ" class="ain" type="search" placeholder="Search…" value="${esc(stealQ)}">`}</div>
      ${stealCat === "coins" ? `<div class="arow"><input id="sCoins" class="ain" type="number" min="1" value="${stealCoins}"><button class="btn pri" data-steal="coins">Steal coins</button><button class="btn" data-steal="allcoins">Steal ALL coins</button></div>`
        : `<ul class="alist">${stealCat === "boosts" ? `<li><span class="bname"><b>Every power-up they have</b></span><button class="btn pri" data-steal="allboosts">Steal</button></li>` : ""}${items.slice(0, 150).map(x => `<li><span class="bname">${x.em ? x.em + " " : ""}${esc(x.name)}</span><button class="btn pri" data-steal="${esc(x.id)}">Steal</button></li>`).join("") || `<li class="muted">Nothing matches.</li>`}</ul>${items.length > 150 ? `<p class="muted">Showing 150 of ${items.length.toLocaleString()}. Search to find the exact thing.</p>` : ""}`}
      <p class="muted">You can't see what they own until they play, so pick anything. It's taken the next time they open the game, if they have it. They see "😈 The owner stole…".</p>`;
  }
  function stealPayload(v) {
    if (v === "coins") return { troll: "stealPick", coins: stealCoins };
    if (v === "allcoins") return { troll: "stealPick", coins: 1e15 };
    if (v === "allboosts") return { troll: "stealPick", allBoosts: 1 };
    if (stealCat === "boosts") return { troll: "stealPick", boost: v };
    if (stealCat.startsWith("shop:")) return { troll: "stealPick", item: [stealCat.slice(5), v] };
    return { troll: "stealPick", av: [stealCat.slice(3), v] };
  }
  function runStealPick(g) {
    let what = "";
    if (g.coins) { const n = Math.min(coins, Math.floor(+g.coins)); coins -= n; what = `${n.toLocaleString()} coins`; }
    else if (g.allBoosts) { const n = Object.values(inv).reduce((a, b) => a + (+b || 0), 0); for (const k in inv) inv[k] = 0; what = `all ${n} of your power-ups`; }
    else if (g.boost) { if (!(inv[g.boost] > 0)) return ""; inv[g.boost]--; what = `a ${(BOOSTS.find(b => b.id === g.boost) || {}).name || "power-up"}`; }
    else if (g.item) { const [cat, id] = g.item, k = key(cat, id), it = CATS[cat] && find(cat, id); if (!it || !owned.has(k)) return ""; owned.delete(k);
      const sl = CATS[cat].slot; if (equip[sl] === id) equip[sl] = sl === "bag" ? "0-0" : sl === "effect" ? "classic" : ["scene", "music", "mover"].includes(sl) ? "none" : ""; what = `your ${it.name}`; }
    else if (g.av) { const [p, id] = g.av, k = p + ":" + id, it = A.PARTS[p] && A.PARTS[p].list.find(x => x.id === id); if (!it || !avOwned.has(k)) return "";
      avOwned.delete(k); if (profile && profile.avatar && profile.avatar[p] === id) profile.avatar[p] = A.DEFAULT[p]; what = `your ${it.name}`; }
    saveShop(); saveProfile(); renderCoins(); applyGear(); if (!$("#game").hidden && S && S.puzzle) render(); else renderMenu();
    if (what) { toast(`😈 The owner stole ${what}!`); sfx.bad(); }
    return "stolen";
  }

  /* ---------------- 🔥 Admin abuse: 600 events that spawn for everyone ---------------- */
  const ABUSE_MS = 180000, ABUSE_CAP = 500000;
  const ABPALS = [["Gold", ["#ffd23d", "#fff3b0", "#ffb300", "#fff"]], ["Neon", ["#2ef2ff", "#ff3df2", "#5dff9e", "#fff"]], ["Fire", ["#ff4d1a", "#ffb43d", "#ff1a4d", "#fff3b0"]], ["Ice", ["#bff6ff", "#7fd8ff", "#ffffff", "#2ef2ff"]], ["Candy", ["#ff8ad8", "#ffd1f0", "#8affea", "#fff"]], ["Toxic", ["#b6ff3d", "#5dff9e", "#eaff8a", "#fff"]],
    ["Royal", ["#7a5dff", "#ffd23d", "#ff3df2", "#fff"]], ["Ocean", ["#1a8aff", "#2ef2ff", "#bff6ff", "#fff"]], ["Ruby", ["#e0103a", "#ff8aa6", "#ffd23d", "#fff"]], ["Emerald", ["#12b866", "#9dffc8", "#ffd23d", "#fff"]], ["Rainbow", ["#ff3d5a", "#ffb43d", "#fff23d", "#5dff9e", "#2ef2ff", "#ff3df2"]], ["Galaxy", ["#7a5dff", "#2ef2ff", "#ff3df2", "#ffffff"]]];
  const ABUSE = [];
  const ab = (n, a) => ABUSE.push({ n, a });
  [["🪙", "Coin"], ["💰", "Money bag"], ["💵", "Cash"], ["💎", "Diamond"], ["⭐", "Star"], ["🍀", "Lucky clover"]].forEach(([em, nm]) => [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000].forEach(v => ab(`${em} ${nm} rain · ${v.toLocaleString()} coins a catch`, { t: "coin", em, v })));
  ["Diamond", "Ruby", "Gold bar", "Diamond", "Gold coin", "Ruby", "Emerald", "Gold bar"].forEach((g, k) => { if (k === 3 || k === 5 || k === 7) return; [1000, 5000, 20000, 50000].forEach(v => ab(`💎 ${g} storm · ${v.toLocaleString()} coins a catch`, { t: "gem", k, v })); });
  SPEEDS_AB().forEach(([sn, sp]) => [1, 2, 3, 4, 5].forEach(v => ab(`💡 Hint rain (${sn}) · ${v} hint${v > 1 ? "s" : ""} a catch`, { t: "hint", v, sp })));
  BOOSTS.forEach(b => [1, 2, 3, 5, 10].forEach(v => ab(`⚡ ${b.name} rain · ${v} a catch`, { t: "boost", b: b.id, v })));
  Object.entries(CATS).forEach(([cat, c]) => COLL.forEach(([t, tn]) => ab(`🎁 ${tn} ${c.tab.toLowerCase()} rain · a free item a catch`, { t: "item", cat, coll: t })));
  Object.entries(A.PARTS).forEach(([part, p]) => SPEEDS_AB().slice(0, 3).forEach(([sn, sp]) => ab(`👕 ${p.name} rain (${sn}) · a free avatar item a catch`, { t: "av", part, sp })));
  [1000, 5000, 10000, 25000, 50000, 75000, 100000, 150000, 200000, 300000, 400000, 500000].forEach(v => ab(`🎁 Giant present drop · ${v.toLocaleString()} coins`, { t: "present", v }));
  [1000, 5000, 10000, 25000, 50000, 100000, 200000, 300000, 400000, 500000].forEach(v => ab(`🎡 Lucky wheel for everyone · up to ${v.toLocaleString()} coins`, { t: "wheel", v }));
  [2, 3, 4, 5, 6, 7, 8, 9, 10].forEach(v => ab(`🤑 ×${v} coins on every pack for 3 minutes`, { t: "mult", v }));
  [1, 2, 3, 4, 5].forEach(v => ab(`💡 +${v} hint${v > 1 ? "s" : ""} every round for 3 minutes`, { t: "hints", v }));
  CATS.pets.list.filter(x => !x.t && x.em).slice(0, 50).forEach(x => ab(`${x.em} Catch the ${x.name.replace(/^✦ /, "").toLowerCase()} · 250 coins each`, { t: "coin", em: x.em, v: 250 }));
  ["blast", "fountain", "ring", "spiral", "rain"].forEach(m => ABPALS.forEach(([pn, cols]) => ab(`🎆 ${pn} ${m} fireworks show`, { t: "fw", m, cols })));
  Array.from({ length: 36 }, (_, i) => i * 10).forEach(h => ab(`🌈 Colour takeover · hue ${h}°`, { t: "wash", h }));
  [["light", 18], ["heavy", 40], ["mega", 70], ["insane", 100]].forEach(([sn, n]) => STORMS.forEach(([em, nm]) => ab(`${em} ${nm} storm (${sn})`, { t: "storm", em, n })));
  ABUSE.length = Math.min(ABUSE.length, 600);
  function SPEEDS_AB() { return [["slow", 1.4], ["normal", 1], ["fast", .7], ["crazy", .45]]; }
  ACT.abuse = { name: "🔥 Admin abuse", list: ABUSE, kind: "abuse", all: true };
  [["abCoin", "🪙 Coin rains", x => x.a.t === "coin" && !x.n.includes("Catch the")], ["abPets", "🐾 Pet chases", x => x.n.includes("Catch the")], ["abGem", "💎 Gem storms", x => x.a.t === "gem"], ["abHint", "💡 Hint rains", x => x.a.t === "hint"],
   ["abBoost", "⚡ Power-up rains", x => x.a.t === "boost"], ["abItem", "🎁 Item rains", x => x.a.t === "item"], ["abAv", "👕 Avatar rains", x => x.a.t === "av"], ["abPrize", "🎡 Presents & wheels", x => x.a.t === "present" || x.a.t === "wheel"],
   ["abTimers", "🤑 Boost timers", x => x.a.t === "mult" || x.a.t === "hints"], ["abFw", "🎆 Fireworks shows", x => x.a.t === "fw"], ["abWash", "🌈 Colour takeovers", x => x.a.t === "wash"],
   ["abStorm1", "🌪️ Storms: light & heavy", x => x.a.t === "storm" && /\((light|heavy)\)/.test(x.n)], ["abStorm2", "🌪️ Storms: mega & insane", x => x.a.t === "storm" && /\((mega|insane)\)/.test(x.n)]]
    .forEach(([id, name, f]) => { const list = ABUSE.filter(f); ACT[id] = { name, list, kind: "abuse", all: true }; ACTS2.push([id, name, list, "abuse"]); });
  // ---- 60 more Admin abuse types: helpers, minigames and screen takeovers ----
  const playing = () => !$("#game").hidden && S && S.puzzle && !S.done;
  const addInv = (o, label) => { Object.entries(o).forEach(([b, n]) => (inv[b] = (inv[b] || 0) + n)); saveShop(); if (playing()) render(); fxText(`<div class="tp1">⚡ ${label}</div><div class="tp2">A gift from the owner</div>`, 3500); sfx.hint(); };
  const allBoosts = n => Object.fromEntries(BOOSTS.map(b => [b.id, n]));
  const coinGift = (n, label) => { giveCoins(n); fxText(`<div class="tp1">🪙 +${n.toLocaleString()} coins</div><div class="tp2">${label || "A gift from the owner"}</div>`, 3500); emojiRain("🪙", 4000, 20); sfx.win(); };
  const randItem = () => { const cats = Object.keys(CATS); for (let k = 0; k < 20; k++) { const cat = cats[Math.floor(Math.random() * cats.length)], it = randomUnowned(cat, COLL[Math.floor(Math.random() * COLL.length)][0]); if (it) { owned.add(key(cat, it.id)); saveShop(); return it.name; } } return ""; };
  const randAv = () => { const ps = Object.keys(A.PARTS); for (let k = 0; k < 20; k++) { const p = ps[Math.floor(Math.random() * ps.length)], l = A.PARTS[p].list.filter(x => x.price > 0 && x.price < A.EXA && !avOwned.has(p + ":" + x.id)); const it = l[Math.floor(Math.random() * l.length)]; if (it) { avOwned.add(p + ":" + it.id); avMeta[p + ":" + it.id] = Date.now(); saveProfile(); return it.name; } } return ""; };
  const autoPlace = n => { if (!playing()) { inv.hint = (inv.hint || 0) + n; saveShop(); toast(`🧩 The owner gave you ${n} hint power-up${n > 1 ? "s" : ""} for your next round`); return; } const hu = S.hintUsed; for (let k = 0; k < n && !S.done; k++) { S.hints++; hint(); } S.hintUsed = hu; toast(`🧩 The owner packed ${n} item${n > 1 ? "s" : ""} for you, free!`); };
  const useNow = (id, label) => { inv[id] = (inv[id] || 0) + 1; saveShop(); if (playing()) useBoost(id); else toast(`${label}: saved as a power-up for your next round`); };
  const addPts = n => { LS.set("packit.bonusPts", LS.get("packit.bonusPts", 0) + n); postScore(true); fxText(`<div class="tp1">🏆 +${n.toLocaleString()} points</div><div class="tp2">Your Top 100 score went up. From the owner!</div>`, 3500); sfx.win(); };
  const bodyFx = (cls, label, ms = ABUSE_MS) => { document.body.classList.add(cls); timerHud(label, ms, () => document.body.classList.remove(cls)); };
  function popGame({ label, em, value, cap = ABUSE_CAP, unit = "coins", life = 1400 }) {
    const end = Date.now() + ABUSE_MS, box = document.createElement("div"); box.className = "catchBox"; layer().appendChild(box);
    let got = 0; const hud = abuseHud("");
    const draw = () => (hud.innerHTML = `<b>${label}</b><span>${fmtLeft(end - Date.now())} left · tap them fast!</span><span>You got <b>${got.toLocaleString()}</b> / ${cap.toLocaleString()} ${unit}</span>`);
    draw();
    const iv = setInterval(() => {
      const b = document.createElement("button"); b.type = "button"; b.className = "popIt"; b.textContent = em; b.style.left = 5 + Math.random() * 85 + "%"; b.style.top = 12 + Math.random() * 75 + "%";
      b.onpointerdown = e => { e.preventDefault(); const n = Math.min(value, cap - got); if (n > 0) { got += n; giveCoins(n); playSnd("coin"); } else playSnd("pop"); b.remove(); draw(); };
      box.appendChild(b); setTimeout(() => b.remove(), life);
    }, 650);
    const tk = setInterval(draw, 1000);
    setTimeout(() => { clearInterval(iv); clearInterval(tk); hud.remove(); box.remove(); saveShop(); }, ABUSE_MS);
  }
  function tapPrize(html, onTap, ms = ABUSE_MS) { const el = fxText(html, ms); const b = el.querySelector("button"); if (b) b.onclick = () => onTap(el, b); return el; }
  function treasureHunt() {
    const win = Math.floor(Math.random() * 5), box = document.createElement("div"); box.className = "catchBox"; layer().appendChild(box);
    for (let i = 0; i < 5; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "popIt still"; b.textContent = "🧰"; b.style.left = 8 + i * 18 + "%"; b.style.top = 30 + ((i * 37) % 40) + "%";
      b.onclick = () => { [...box.children].forEach(c => (c.disabled = true)); const n = i === win ? 250000 : 5000; b.textContent = i === win ? "💎" : "🪙"; coinGift(n, i === win ? "You found the big treasure!" : "Not the big one, but still coins!"); setTimeout(() => box.remove(), 2500); }; box.appendChild(b); }
    timerHud("🧰 Treasure hunt from the owner: pick a chest!", 60000, () => box.remove());
  }
  const MATHQ = () => { const a = 2 + Math.floor(Math.random() * 12), b = 2 + Math.floor(Math.random() * 12); return [`${a} × ${b}`, a * b]; };
  const ABUSE2 = [
    ["💡 Free hint for everyone", () => addInv({ hint: 1 }, "+1 hint")], ["💡 5 free hints for everyone", () => addInv({ hint: 5 }, "+5 hints")],
    ["⚡ Free power-up pack (1 of each)", () => addInv(allBoosts(1), "Power-up pack")], ["⚡ Mega power-up pack (5 of each)", () => addInv(allBoosts(5), "Mega power-up pack")],
    ["👁️ 3 free X-ray scans", () => addInv({ xray: 3 }, "+3 X-ray scans")], ["⏭️ 3 free trip skips", () => addInv({ skip: 3 }, "+3 trip skips")],
    ["🔄 3 free turn helpers", () => addInv({ rotate: 3 }, "+3 turn helpers")], ["✖️2 3 free double points", () => addInv({ double: 3 }, "+3 double points")], ["⏱️ 5 free time boosts", () => addInv({ time: 5 }, "+5 time boosts")],
    ["🪙 1,000 coins for everyone", () => coinGift(1000)], ["🪙 10,000 coins for everyone", () => coinGift(10000)], ["🪙 100,000 coins for everyone", () => coinGift(100000)],
    ["🎰 Coin jackpot (random 1,000 – 500,000)", () => coinGift(Math.round((1000 + Math.random() * 499000) / 100) * 100, "Jackpot from the owner!")],
    ["🎁 Mystery box for everyone", () => { const n = randItem(); fxText(`<div class="tp1">🎁 Mystery box</div><div class="tp2">${n ? `You got <b>${esc(n)}</b>!` : "You already own everything!"}</div>`, 4000); sfx.win(); }],
    ["🎁 Mega mystery box (5 items)", () => { const ns = [0, 1, 2, 3, 4].map(randItem).filter(Boolean); fxText(`<div class="tp1">🎁 Mega mystery box</div><div class="tp2">${ns.map(esc).join("<br>") || "You own it all!"}</div>`, 5000); sfx.win(); }],
    ["👕 Free avatar item", () => { const n = randAv(); fxText(`<div class="tp1">👕 Free avatar item</div><div class="tp2">${n ? esc(n) : "You own them all!"}</div>`, 4000); sfx.win(); }],
    ["👗 Outfit drop (3 avatar items)", () => { const ns = [0, 1, 2].map(randAv).filter(Boolean); fxText(`<div class="tp1">👗 Outfit drop</div><div class="tp2">${ns.map(esc).join("<br>") || "You own them all!"}</div>`, 5000); sfx.win(); }],
    ["🏷️ Half-price shop for 3 minutes", () => { saleOff = .5; saleUntil = Date.now() + ABUSE_MS; timerHud("🏷️ Everything in the shop is half price!", ABUSE_MS); }],
    ["🏷️ 75% off the whole shop for 3 minutes", () => { saleOff = .75; saleUntil = Date.now() + ABUSE_MS; timerHud("🏷️ 75% off the whole shop!", ABUSE_MS); }],
    ["🏷️ 90% off the whole shop for 3 minutes", () => { saleOff = .9; saleUntil = Date.now() + ABUSE_MS; timerHud("🏷️ 90% off the whole shop!", ABUSE_MS); }],
    ["🧩 Auto-pack 1 item for everyone", () => autoPlace(1)], ["🧩 Auto-pack 3 items for everyone", () => autoPlace(3)],
    ["👁️ Instant X-ray for everyone playing", () => useNow("xray", "👁️ X-ray")], ["🔄 Turn everyone's items the right way", () => useNow("rotate", "🔄 Turn helper")], ["⏭️ Skip everyone's trip", () => useNow("skip", "⏭️ Trip skip")],
    ["⏱️ +60 seconds for everyone", () => ACT_RUN.timeGift({ s: 60 })], ["💡 +3 hints this round", () => ACT_RUN.hintGift({ h: 3 })],
    ["🏆 +1,000 Top 100 points", () => addPts(1000)], ["🏆 +10,000 Top 100 points", () => addPts(10000)], ["🏆 +50,000 Top 100 points", () => addPts(50000)],
    ["🎒 Golden backpacks for everyone", () => ACT_RUN.bagSwap({ look: "bp:diamond" })], ["👑 Everyone gets a crown pet", () => ACT_RUN.petSwap({ em: "👑" })],
    ["🪩 Disco mode", () => bodyFx("abDisco", "🪩 Disco mode by the owner")], ["🌈 Rainbow mode", () => bodyFx("abRainbow", "🌈 Rainbow mode by the owner")],
    ["🫨 Bouncy screens", () => bodyFx("abBounce", "🫨 Bouncy screens by the owner", 60000)], ["🧑‍🚀 Zero gravity", () => bodyFx("abFloat", "🧑‍🚀 Zero gravity by the owner")],
    ["🔦 Spotlight on everyone", () => bodyFx("abSpot", "🔦 Spotlight by the owner", 60000)], ["👾 Owner's monster parade", () => ACT_RUN.parade({ m: MONSTERS[Math.floor(Math.random() * MONSTERS.length)].id })],
    ["🎊 Confetti cannons", () => { for (let i = 0; i < 5; i++) setTimeout(() => burst({ cols: ABPALS[10][1], motion: "fountain", price: EX, shape: "■" }), i * 1500); sfx.win(); }],
    ["🎮 Giant GG banner", () => popup(`<div class="vipMega">GG</div>`, 4000).classList.add("vipPop", "vipBare")], ["📣 Owner shout-out: you're awesome!", () => fxText(`<div class="tp1">📣 From the owner</div><div class="tp2">You're an awesome packer. Keep going!</div>`, 5000)],
    ["🟡 Giant golden coin (100,000)", () => { const b = document.createElement("button"); b.className = "bigPresent"; b.type = "button"; b.innerHTML = `<span>🪙</span><small>Tap for 100,000!</small>`; layer().appendChild(b); const g = setTimeout(() => b.remove(), ABUSE_MS); b.onclick = () => { clearTimeout(g); b.remove(); coinGift(100000, "The owner's golden coin!"); }; }],
    ["🧰 Treasure hunt (one chest has 250,000)", treasureHunt],
    ["🐹 Whack-a-hamster (500 a tap)", () => popGame({ label: "🐹 Whack-a-hamster from the owner", em: "🐹", value: 500 })], ["🎈 Balloon pop (1,000 a pop)", () => popGame({ label: "🎈 Balloon pop from the owner", em: "🎈", value: 1000 })],
    ["🫧 Bubble pop (250 a pop)", () => popGame({ label: "🫧 Bubble pop from the owner", em: "🫧", value: 250, life: 1800 })], ["✨ Firefly catch (1,000 each)", () => popGame({ label: "✨ Firefly catch from the owner", em: "✨", value: 1000, life: 1100 })],
    ["👻 Ghost hunt (2,000 each)", () => popGame({ label: "👻 Ghost hunt from the owner", em: "👻", value: 2000, life: 1000 })], ["⭐ Star catch (5,000 each)", () => popGame({ label: "⭐ Star catch from the owner", em: "⭐", value: 5000, life: 900 })],
    ["🪅 Piñata (tap 10 times for 50,000)", () => { let n = 0; tapPrize(`<div class="tp1">🪅 Piñata from the owner</div><div class="tp2">Tap it 10 times!</div><button class="btn pri bigTap" type="button">🪅</button>`, (el, b) => { n++; b.style.transform = `rotate(${n % 2 ? 15 : -15}deg)`; sfx.pick(); if (n >= 10) { el.remove(); coinGift(50000, "The piñata burst!"); } }); }],
    ["🎟️ Scratch card (up to 200,000)", () => tapPrize(`<div class="tp1">🎟️ Scratch card from the owner</div><div class="tp2">Tap to scratch!</div><button class="btn pri bigTap" type="button">▒▒▒</button>`, el => { el.remove(); coinGift([1000, 5000, 10000, 25000, 50000, 200000][Math.floor(Math.random() * 6)], "Scratch card prize!"); })],
    ["🎲 Dice roll (6 × 10,000 max)", () => tapPrize(`<div class="tp1">🎲 Dice roll from the owner</div><button class="btn pri bigTap" type="button">🎲 Roll</button>`, el => { const d = 1 + Math.floor(Math.random() * 6); el.remove(); coinGift(d * 10000, `You rolled a ${d}!`); })],
    ["🪙 Coin flip (100,000 or 10,000)", () => tapPrize(`<div class="tp1">🪙 Coin flip from the owner</div><button class="btn pri bigTap" type="button">Flip!</button>`, el => { const h = Math.random() < .5; el.remove(); coinGift(h ? 100000 : 10000, h ? "Heads! Big win!" : "Tails, still a prize!"); })],
    ["🎰 Slot machine", () => tapPrize(`<div class="tp1">🎰 Slot machine from the owner</div><div class="tp2 slots">❔ ❔ ❔</div><button class="btn pri bigTap" type="button">Pull!</button>`, (el, b) => { b.disabled = true; const sy = ["🍒", "💎", "7️⃣", "🍋"], r = [0, 1, 2].map(() => sy[Math.floor(Math.random() * 4)]); el.querySelector(".slots").textContent = r.join(" "); const n = r[0] === r[1] && r[1] === r[2] ? 300000 : r[0] === r[1] || r[1] === r[2] || r[0] === r[2] ? 30000 : 3000; setTimeout(() => { el.remove(); coinGift(n, n >= 300000 ? "JACKPOT!" : "Slot prize!"); }, 1200); })],
    ["🧮 Math challenge (25,000 if right)", () => { const [qz, ans] = MATHQ(); const el = fxText(`<div class="tp1">🧮 Owner's math challenge</div><div class="tp2">What is ${qz}?</div><div class="arow"><input class="ain" type="number" inputmode="numeric" aria-label="Your answer"><button class="btn pri" type="button">Answer</button></div>`, 60000); const i = el.querySelector("input"); el.querySelector("button").onclick = () => { const ok = +i.value === ans; el.remove(); if (ok) coinGift(25000, "Correct!"); else toast(`Not quite: ${qz} = ${ans}`); }; i.focus(); }],
    ["💎 VIP gem world for everyone", () => { buildVipBg(); const was = $("#vipBg").hidden; $("#vipBg").hidden = false; timerHud("💎 The owner's VIP gem world", ABUSE_MS, () => { if (!isVip || !vipGemsOn) $("#vipBg").hidden = was; }); }],
    ["🥇 Gold rush (everything turns gold)", () => bodyFx("abGold", "🥇 Gold rush by the owner")], ["🌌 Starfield night", () => { bodyFx("abNight", "🌌 Starfield night by the owner"); emojiRain("✨", ABUSE_MS, 30); }],
    ["❄️ Snow globe", () => { bodyFx("abIce", "❄️ Snow globe by the owner"); emojiRain("❄️", ABUSE_MS, 45); }], ["🔥 Owner's blessing (power-ups + coins + item)", () => { addInv(allBoosts(1), "Owner's blessing"); giveCoins(5000); randItem(); }],
    ["🏎️ Turbo music + effects", () => { bodyFx("abTurbo", "🏎️ Turbo mode by the owner", 60000); burst({ cols: ABPALS[2][1], motion: "spiral", price: EX, shape: "●" }); }], ["🐉 Dragon fly-by", () => { emojiRain("🐉", 15000, 12); fxText(`<div class="tp1">🐉 The owner's dragons fly by!</div>`, 3500); }]
  ];
  ABUSE.length = Math.min(ABUSE.length, 600);
  ABUSE2.forEach(([n], i) => ABUSE.push({ n, a: { t: "x", k: i } }));
  ACT.abHelp = { name: "🦸 Helpers & minigames", list: ABUSE.filter(x => x.a.t === "x"), kind: "abuse", all: true }; ACTS2.push(["abHelp", ACT.abHelp.name, ACT.abHelp.list, "abuse"]);
  // ---- 60 more: 6 big event types × 10 versions ----
  const BIGV = [1000, 2500, 5000, 10000, 25000, 50000, 100000, 200000, 350000, 500000];
  function eventCard(html, ms = 60000) { const el = fxText(html, ms); el.classList.add("vipPop"); return el; }
  const BIG_EVENTS = [
    ["🚪 Mystery doors", v => `pick 1 of 3 doors, top prize ${v.toLocaleString()}`, v => { const el = eventCard(`<div class="tp1">🚪 Mystery doors from the owner</div><div class="tp2">Pick a door!</div><div class="doorRow">${[0, 1, 2].map(i => `<button class="btn door" type="button" data-d="${i}">🚪<small>${i + 1}</small></button>`).join("")}</div>`); const prizes = [v, Math.round(v / 5), Math.round(v / 20)].sort(() => Math.random() - .5);
      el.querySelectorAll(".door").forEach(b => (b.onclick = () => { el.querySelectorAll(".door").forEach((d, i) => { d.disabled = true; d.innerHTML = `${prizes[i] === v ? "💎" : "🪙"}<small>${prizes[i].toLocaleString()}</small>`; }); giveCoins(prizes[+b.dataset.d]); playSnd("chaching"); toast(`🚪 You won ${prizes[+b.dataset.d].toLocaleString()} coins!`); setTimeout(() => el.remove(), 2500); })); }],
    ["⏰ Grab it fast", v => `${v.toLocaleString()} coins if you tap within 10 seconds`, v => { const el = eventCard(`<div class="tp1">⏰ Quick! Grab it!</div><div class="tp2"><b class="grabT">10</b> seconds left</div><button class="btn pri bigTap" type="button">Grab ${v.toLocaleString()} coins</button>`, 10500); let n = 10; const iv = setInterval(() => { n--; const t = el.querySelector(".grabT"); if (t) t.textContent = n; tone(880, 0.05, "square", 0.04); if (n <= 0) clearInterval(iv); }, 1000);
      el.querySelector("button").onclick = () => { clearInterval(iv); el.remove(); coinGift(v, "You grabbed it in time!"); playSnd("chaching"); }; }],
    ["🎁 Gift train", v => `10 presents ride by, ${v.toLocaleString()} coins each`, v => { const box = document.createElement("div"); box.className = "catchBox"; layer().appendChild(box); playSnd("horn");
      for (let i = 0; i < 10; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "trainGift"; b.textContent = i === 0 ? "🚂" : "🎁"; b.style.animationDelay = i * 0.45 + "s"; if (i) b.onpointerdown = e => { e.preventDefault(); b.remove(); giveCoins(v); playSnd("chaching"); }; box.appendChild(b); }
      setTimeout(() => box.remove(), 14000); }],
    ["👆 Tap frenzy", v => `tap as fast as you can for 15 seconds, ${Math.max(1, Math.round(v / 100)).toLocaleString()} coins a tap`, v => { const per = Math.max(1, Math.round(v / 100)); let n = 0; const el = eventCard(`<div class="tp1">👆 Tap frenzy!</div><div class="tp2"><b class="tapN">0</b> taps · 15 seconds</div><button class="btn pri bigTap" type="button">TAP!</button>`, 16000);
      const b = el.querySelector("button"); b.onclick = () => { n++; el.querySelector(".tapN").textContent = n; playSnd("coin"); b.style.transform = `scale(${1 + (n % 2) * 0.08})`; };
      setTimeout(() => { b.disabled = true; const won = Math.min(ABUSE_CAP, n * per); giveCoins(won); playSnd("chaching"); el.querySelector(".tp2").textContent = `${n} taps = ${won.toLocaleString()} coins!`; }, 15000); }],
    ["🚀 Rocket launch", v => `launch for ×1 to ×10 of ${v.toLocaleString()} coins`, v => { const el = eventCard(`<div class="tp1">🚀 Rocket launch from the owner</div><div class="rocketPad"><span class="rocket">🚀</span></div><button class="btn pri bigTap" type="button">Launch!</button>`);
      el.querySelector("button").onclick = e => { e.target.disabled = true; const m = 1 + Math.floor(Math.random() * 10); el.querySelector(".rocket").classList.add("go"); playSnd("whoosh"); noise(1.5, "lowpass", 500, 0.2, 0, 100);
        setTimeout(() => { const won = Math.min(ABUSE_CAP, Math.round(v / 10) * m); el.remove(); coinGift(won, `Your rocket went ×${m}!`); playSnd("chaching"); }, 1600); }; }],
    ["🛍️ Free pick", v => `choose 1 free thing out of 6`, (v, k) => { const cats = Object.keys(CATS), cat = cats[k % cats.length], pick = []; for (let i = 0; i < 6; i++) { const it = randomUnowned(cat, COLL[(i + k) % COLL.length][0]); if (it && !pick.includes(it)) pick.push(it); }
      if (!pick.length) { toast("🛍️ You already own everything in this free pick!"); return; }
      const el = eventCard(`<div class="tp1">🛍️ Free pick from the owner</div><div class="tp2">Choose one ${CATS[cat].tab.toLowerCase().replace(/s$/, "")}, free!</div><div class="pickRow">${pick.map((x, i) => `<button class="btn" type="button" data-p="${i}">${x.em ? x.em + " " : ""}${esc(x.name)}</button>`).join("")}</div>`);
      el.querySelectorAll("[data-p]").forEach(b => (b.onclick = () => { const it = pick[+b.dataset.p]; owned.add(key(cat, it.id)); saveShop(); el.remove(); playSnd("chaching"); toast(`🛍️ ${it.name} is yours! Equip it in the shop.`); })); }]
  ];
  const BIG_START = ABUSE2.length;
  BIG_EVENTS.forEach(([name, sub, fn], ti) => BIGV.forEach((v, k) => { ABUSE2.push([`${name} · ${sub(v)}`, () => fn(v, k)]); }));
  ABUSE2.slice(BIG_START).forEach(([n], i) => ABUSE.push({ n, a: { t: "x", k: BIG_START + i } }));
  ACT.abBig = { name: "🎪 Big events", list: ABUSE.filter(x => x.a.t === "x" && x.a.k >= BIG_START), kind: "abuse", all: true }; ACTS2.push(["abBig", ACT.abBig.name, ACT.abBig.list, "abuse"]);

  /* ---------------- 124 more admin sections, 50 things each ---------------- */
  const chunk50 = (list, k) => { const out = []; for (let i = 0; out.length < 50 && i < list.length * 2; i++) out.push(list[(k * 50 + i) % list.length]); return out; };
  const MORE_SECS = [];
  [["lava", "Lava"], ["ice", "Ice"], ["galaxy", "Galaxy"], ["ocean", "Ocean"], ["gold", "Gold"], ["sunset", "Sunset"]].forEach(([t, tn]) => Object.entries(CATS).forEach(([cat, c]) => MORE_SECS.push(shopGiftC(`g_${t}_${cat}`, `🎁 ${tn} ${c.tab.toLowerCase()} gifts`, cat, t))));
  VIP_KINDS.filter(([c]) => c !== "boosts").forEach(([cat, kn], ki) => MORE_SECS.push([`gv_${cat}`, `💎 VIP ${kn.toLowerCase()} gifts`, Array.from({ length: 50 }, (_, i) => { const id = `vip~${cat}~${(i * 7 + ki) % VIP_MATS.length}~${(i * 37) % VIP_EACH}`, x = find(cat, id); return { n: `Give: ${x.name}`, a: { cat, id }, keep: 1 }; }), "shopGift"]));
  for (let v = 0; v < 10; v++) MORE_SECS.push([`gx_${v}`, `✦ Vault ${v + 1} gifts: ${VAULTS[v][0]}`, vaultList(v).map(([cat, x]) => ({ n: `Give: ${x.name}`, a: { cat, id: x.id }, keep: 1 })), "shopGift"]);
  const STORM_SECS = [["🐾 Animal storms", "🐔🦆🐸🐱🐶🐍🐀🦄🐟🐌🦖🐙"], ["🍔 Food storms", "🍌🍕🥔🧀🌮🍩🥦🥚🍪🍭🧁🍓🍉"], ["👻 Spooky storms", "👻💀🎃🕷️🦇🧠👀🦷🤡"], ["🌦️ Weather storms", "🌧️❄️⚡🔥☄️🌈☁️💧🌊"],
    ["🚀 Space storms", "🚀🛸👽🪐⭐🌟💫🌙☄️"], ["🎉 Party storms", "🎉🎈🎊🥳🪩🎂🎁🍰🎵"], ["💎 Treasure storms", "💎💰🪙💵👑⭐✨🏆🎁"], ["⚽ Sport storms", "⚽🏀🎾🏈⚾🏐🥏🏓🎳"], ["🌸 Nature storms", "🌸🌼🌺🍀🍂🍁🦋🌴🌵"], ["💩 Silly storms", "💩🧻🧦🤡🥔🐌🪳🧀🦷"]];
  STORM_SECS.forEach(([name, ems], gi) => { const list = [...ems.matchAll(/\p{Extended_Pictographic}\uFE0F?/gu)].map(m => m[0]); MORE_SECS.push([`st_${gi}`, name, chunk50(list.flatMap(em => INTENS.map(([iname, cnt]) => ({ n: `${em} ${iname} storm`, a: { em, cnt } }))), 0), "weather"]); });
  for (let k = 0; k < 5; k++) MORE_SECS.push([`fx_${k}`, `🎞️ Screen filters ${k + 1}`, Array.from({ length: 50 }, (_, i) => { const h = (i * 37 + k * 71) % 360, b = 0.8 + ((i + k) % 5) * 0.1, sat = 1 + ((i * 3 + k) % 6) * 0.4; return { n: `Hue ${h}°, brightness ${b.toFixed(1)}, colour ×${sat.toFixed(1)}`, a: { f: `hue-rotate(${h}deg) brightness(${b.toFixed(2)}) saturate(${sat.toFixed(2)})` } }; }), "filters"]);
  const PET_EM_LIST = [...new Set(CATS.pets.list.filter(x => x.em).map(x => x.em))], CHARM_EM_LIST = [...new Set(CATS.charms.list.filter(x => x.em).map(x => x.em))], ALL_EM_LIST = [...new Set([...PET_EM_LIST, ...CHARM_EM_LIST, ...OBJS, ...STORMS.map(s => s[0])])];
  for (let k = 0; k < 3; k++) MORE_SECS.push([`ps_${k}`, `🐶 Pet swaps ${k + 1}`, chunk50(ALL_EM_LIST, k).map(em => ({ n: `Their pet becomes ${em}`, a: { em } })), "petSwap"]);
  for (let k = 0; k < 3; k++) MORE_SECS.push([`cs_${k}`, `🔑 Keychain swaps ${k + 1}`, chunk50(ALL_EM_LIST, k + 3).map(em => ({ n: `Their keychain becomes ${em}`, a: { em } })), "charmSwap"]);
  const LOOK_LIST = [...CATS.bags.list, ...CATS.styles.list].filter(x => x.id !== "none");
  for (let k = 0; k < 10; k++) MORE_SECS.push([`bs_${k}`, `🎒 Backpack takeovers ${k + 1}`, Array.from({ length: 50 }, (_, i) => LOOK_LIST[(k * 997 + i * 131) % LOOK_LIST.length]).map(x => ({ n: `Their backpack looks like ${x.name}`, a: { look: x.id } })), "bagSwap"]);
  const SKY_LIST = CATS.scenes.list.filter(x => x.id !== "none"), DJ_LIST = CATS.music.list.filter(x => x.id !== "none");
  for (let k = 0; k < 10; k++) MORE_SECS.push([`sk_${k}`, `🌌 Sky takeovers ${k + 1}`, Array.from({ length: 50 }, (_, i) => SKY_LIST[(k * 613 + i * 89) % SKY_LIST.length]).map(x => ({ n: `Sky: ${x.name}`, a: { scene: x.id } })), "skyK"]);
  for (let k = 0; k < 10; k++) MORE_SECS.push([`dj_${k}`, `🎧 DJ sets ${k + 1}`, Array.from({ length: 50 }, (_, i) => DJ_LIST[(k * 701 + i * 97) % DJ_LIST.length]).map(x => ({ n: `Play: ${x.name}`, a: { track: x.id } })), "djK"]);
  MORE_SECS.slice(0, 124).forEach(([id, name, list, kind]) => { if (ACT[id]) return; ACT[id] = { name, list, kind }; ACTS2.push([id, name, list, kind]); });
  ACT_RUN.skyK = a => { const sc = find("scenes", a.scene); if (!sc) return ""; const L = $("#sceneLayer"); L.style.background = sc.bg; L.hidden = false; playSnd("magic"); setTimeout(applyGear, 90000); return "fx"; };
  ACT_RUN.djK = a => { const tr = find("music", a.track); if (!tr) return ""; if (muted || musicOff) toast("🎵 The owner is DJing! Turn sound and music on to hear it."); else { startTrack(tr); toast(`🎵 Owner DJ: ${tr.name}`); } setTimeout(() => { stopMusic(); playMusic(); }, 90000); return "fx"; };
  /* ---------------- 200 more admin sections, 100 things each ---------------- */
  const take100 = (list, off = 0) => list.length >= 100 ? Array.from({ length: 100 }, (_, i) => list[(Math.floor(i * list.length / 100) + off) % list.length]) : Array.from({ length: 100 }, (_, i) => list[(i + off) % list.length]);
  const H = [];
  [["", "Classic"], ["jungle", "Jungle"], ["candy", "Candy"], ["shadow", "Shadow"], ["toxic", "Toxic"]].forEach(([t, tn]) => Object.entries(CATS).forEach(([cat, c]) => {
    const l = giftable(cat).filter(x => (x.t || "") === t); if (l.length) H.push([`h_g_${t || "classic"}_${cat}`, `🎁 ${tn} ${c.tab.toLowerCase()} mega gifts`, take100(l, 3).map(x => ({ n: `Give: ${x.em ? x.em + " " : ""}${x.name}`, a: { cat, id: x.id }, keep: 1 })), "shopGift"]); }));
  ["hair", "top", "hat", "bg", "acc"].forEach(part => { const l = avGiftable(part); if (l.length) H.push([`h_av_${part}`, `👕 ${A.PARTS[part].name} mega drops`, take100(l, 1).map(x => ({ n: `Give: ${x.name}`, a: { part, id: x.id }, keep: 1 })), "avGift"]); });
  const COIN_EMS = ["🪙", "💰", "💵", "💎", "⭐", "🍀", "👑", "🏆", "💍", "🧧", "🎁", "🍩", "🍪", "🌟", "💖", "🔮", "🪅", "🧿", "🎈", "🍭"], CVALS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
  for (let k = 0; k < 10; k++) { const vs = [0, 1, 2, 3, 4].map(j => CVALS[(k + j * 2) % CVALS.length]); H.push([`h_coin_${k}`, `🪙 Coin rain pack ${k + 1}`, COIN_EMS.flatMap(em => vs.map(v => ({ n: `${em} rain · ${v.toLocaleString()} coins a catch`, a: { t: "coin", em, v } }))), "abuse"]); }
  const STORM_N = [["light", 18], ["heavy", 40], ["mega", 70], ["insane", 100], ["apocalypse", 130]];
  for (let k = 0; k < 5; k++) H.push([`h_storm_${k}`, `🌪️ Storm pack ${k + 1}`, Array.from({ length: 20 }, (_, i) => STORMS[(k * 20 + i) % STORMS.length]).flatMap(([em, nm]) => STORM_N.map(([sn, n]) => ({ n: `${em} ${nm} storm (${sn})`, a: { t: "storm", em, n } }))), "abuse"]);
  const FW_M = ["blast", "fountain", "ring", "spiral", "rain"];
  for (let k = 0; k < 5; k++) H.push([`h_fw_${k}`, `🎆 Fireworks pack ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const h = (k * 72 + i * 17) % 360, m = FW_M[i % 5]; return { n: `${m[0].toUpperCase() + m.slice(1)} fireworks · colour ${h}°`, a: { t: "fw", m, cols: [`hsl(${h} 100% 60%)`, `hsl(${(h + 40) % 360} 100% 65%)`, `hsl(${(h + 320) % 360} 100% 60%)`, "#ffffff"] } }; }), "abuse"]);
  for (let k = 0; k < 5; k++) H.push([`h_prize_${k}`, `🎁 Prize pack ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const v = nicePrice(1000 * Math.pow(500, ((i % 50) + k * 0.2) / 50)); return i < 50 ? { n: `🎁 Giant present · ${Math.min(v, ABUSE_CAP).toLocaleString()} coins`, a: { t: "present", v: Math.min(v, ABUSE_CAP) } } : { n: `🎡 Lucky wheel · up to ${Math.min(v, ABUSE_CAP).toLocaleString()} coins`, a: { t: "wheel", v: Math.min(v, ABUSE_CAP) } }; }), "abuse"]);
  for (let k = 0; k < 5; k++) H.push([`h_wash_${k}`, `🌈 Colour takeover pack ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const h = Math.round((i * 3.6 + k * 0.7) * 10) / 10; return { n: `Colour takeover · hue ${h}°`, a: { t: "wash", h }, sw: `hsl(${h} 100% 55%)` }; }), "abuse"]);
  for (let k = 0; k < 20; k++) H.push([`h_filt_${k}`, `🎞️ Mega filters ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const h = (i * 41 + k * 13) % 360, b = 0.7 + ((i + k) % 7) * 0.08, s2 = 0.6 + ((i * 3 + k) % 9) * 0.3, c = 0.9 + ((i + 2 * k) % 5) * 0.1, bl = (i + k) % 11 === 0 ? 1 : 0; return { n: `Hue ${h}° · light ${b.toFixed(2)} · colour ×${s2.toFixed(1)} · contrast ${c.toFixed(1)}${bl ? " · blur" : ""}`, a: { f: `hue-rotate(${h}deg) brightness(${b.toFixed(2)}) saturate(${s2.toFixed(2)}) contrast(${c.toFixed(2)})${bl ? " blur(1px)" : ""}` } }; }), "filters"]);
  for (let k = 0; k < 20; k++) H.push([`h_bag_${k}`, `🎒 Mega backpack takeovers ${k + 1}`, Array.from({ length: 100 }, (_, i) => LOOK_LIST[(k * 1693 + i * 157) % LOOK_LIST.length]).map(x => ({ n: `Their backpack looks like ${x.name}`, a: { look: x.id } })), "bagSwap"]);
  for (let k = 0; k < 15; k++) H.push([`h_sky_${k}`, `🌌 Mega sky takeovers ${k + 1}`, Array.from({ length: 100 }, (_, i) => SKY_LIST[(k * 977 + i * 113) % SKY_LIST.length]).map(x => ({ n: `Sky: ${x.name}`, a: { scene: x.id } })), "skyK"]);
  for (let k = 0; k < 15; k++) H.push([`h_dj_${k}`, `🎧 Mega DJ sets ${k + 1}`, Array.from({ length: 100 }, (_, i) => DJ_LIST[(k * 991 + i * 127) % DJ_LIST.length]).map(x => ({ n: `Play: ${x.name}`, a: { track: x.id } })), "djK"]);
  for (let k = 0; k < 10; k++) H.push([`h_pet_${k}`, `🐶 Mega pet swaps ${k + 1}`, take100(ALL_EM_LIST, k * 11).map(em => ({ n: `Their pet becomes ${em}`, a: { em } })), "petSwap"]);
  for (let k = 0; k < 10; k++) H.push([`h_charm_${k}`, `🔑 Mega keychain swaps ${k + 1}`, take100(ALL_EM_LIST, k * 13 + 5).map(em => ({ n: `Their keychain becomes ${em}`, a: { em } })), "charmSwap"]);
  for (let k = 0; k < 3; k++) H.push([`h_tilt_${k}`, `↪️ Mega tilts ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const d = ((i % 50) + 1) * (k + 1) * 0.6 * (i < 50 ? 1 : -1), dd = Math.round(d * 10) / 10; return { n: `Tilt ${dd > 0 ? "right" : "left"} ${Math.abs(dd)}°`, a: { deg: dd } }; }), "tilt"]);
  const ZO = ["center", "top left", "top right", "bottom left", "bottom right"];
  for (let k = 0; k < 3; k++) H.push([`h_zoom_${k}`, `🔎 Mega zooms ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const z = Math.round((0.4 + (i % 20) * 0.08 + k * 0.02) * 100) / 100, o = ZO[Math.floor(i / 20)]; return { n: `Zoom ×${z} from the ${o}`, a: { z, o } }; }), "zoom"]);
  for (let k = 0; k < 2; k++) H.push([`h_shake_${k}`, `📳 Mega shakes ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const amp = 1 + (i % 10) * (k + 1), sp = Math.round((0.06 + Math.floor(i / 10) * 0.07) * 100) / 100; return { n: `Shake size ${amp}, every ${sp}s`, a: { amp, sp } }; }), "shakes"]);
  const PARTY_EMS = ["🎉", "🎈", "🎂", "🪩", "🍕", "🎃", "🎄", "💖", "🌴", "🚀", "🦄", "🍦", "⚽", "🎮", "🐉", "🌸", "🍩", "🎸", "🏆", "🌈"];
  for (let k = 0; k < 2; k++) H.push([`h_party_${k}`, `🥳 Mega parties ${k + 1}`, PARTY_EMS.flatMap(e => [0, 1, 2, 3, 4].map(j => { const h = (j * 72 + k * 36) % 360; return { n: `${e} party, colour ${h}°`, a: { em: e, h }, sw: `hsl(${h} 100% 55%)` }; })), "party"]);
  const SAY_A = ["You're", "Today you are", "The owner thinks you're", "Everyone agrees you're", "Fun fact: you're", "Breaking news: you're", "Your backpack says you're", "Legend says you're", "Science proves you're", "Your pet thinks you're"];
  const SAY_B = ["a packing legend!", "super speedy!", "the best!", "a genius packer!", "on fire! 🔥", "unstoppable!", "a Top 100 star!", "really cool!", "a puzzle master!", "amazing!"];
  const TIPS_A = ["Tip:", "Pro tip:", "Secret:", "Remember:", "Hint:", "Did you know?", "Owner's advice:", "Quick tip:", "Psst…", "Heads up:"];
  const TIPS_B = ["pack the biggest items first.", "double tap an item (or press R) to turn it.", "save your game often.", "try a VS AI battle!", "codes give free coins.", "the shop has 146 sections.", "hints pack one item for you.", "Never-ending gets harder each round.", "add friends to battle them.", "check the Top 100!"];
  for (let k = 0; k < 10; k++) { const [A1, B1] = k % 2 ? [TIPS_A, TIPS_B] : [SAY_A, SAY_B]; H.push([`h_says_${k}`, `🗣️ Owner says ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const text = `${A1[(i + k) % 10]} ${B1[(Math.floor(i / 10) + k) % 10]}`; return { n: `"${text}"`, a: { text } }; }), "adminSays"]); }
  const PET_A = ["I'm hungry for", "I dreamed about", "Can we pack", "I hid your", "I want a", "Look at that", "I'm scared of the", "I love the", "Where is my", "I sat on the"], PET_B = ["snacks", "socks", "the toothbrush", "a bigger backpack", "the passport", "sunglasses", "the owner", "beach towel", "teddy", "headphones"];
  for (let k = 0; k < 10; k++) H.push([`h_pet_say_${k}`, `🐾 Pet speech ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const text = `${PET_A[(i + k) % 10]} ${PET_B[(Math.floor(i / 10) + k * 3) % 10]}!`; return { n: `"${text}"`, a: { text } }; }), "petSays"]);
  H.slice(0, 200).forEach(([id, name, list, kind]) => { if (ACT[id]) return; ACT[id] = { name, list, kind, all: false }; ACTS2.push([id, name, list, kind]); if (kind === "abuse") ACT[id].all = true; });
  /* ---------------- 200 more admin sections (set 3), 100 things each ---------------- */
  const H2 = [];
  [["neon", "Neon"], ["sakura", "Sakura"], ["desert", "Desert"], ["cyber", "Cyber"], ["royal", "Royal"]].forEach(([t, tn]) => Object.entries(CATS).forEach(([cat, c]) => {
    const l = giftable(cat).filter(x => (x.t || "") === t); if (l.length) H2.push([`h2_g_${t}_${cat}`, `🎁 ${tn} ${c.tab.toLowerCase()} mega gifts`, take100(l, 7).map(x => ({ n: `Give: ${x.em ? x.em + " " : ""}${x.name}`, a: { cat, id: x.id }, keep: 1 })), "shopGift"]); }));
  const VCATS = VIP_KINDS.filter(([c]) => c !== "boosts");
  for (let g = 0; g < 30; g++) H2.push([`h2_vip_${g}`, `💎 ${VIP_MATS[g][0]} VIP gifts`, Array.from({ length: 100 }, (_, i) => { const cat = VCATS[i % VCATS.length][0], id = `vip~${cat}~${g}~${(i * 53 + g * 11) % VIP_EACH}`, x = find(cat, id); return { n: `Give: ${x ? x.name : id}`, a: { cat, id }, keep: 1 }; }), "shopGift"]);
  for (let v = 10; v < 60; v += 2) H2.push([`h2_vx_${v}`, `✦ Vaults ${v + 1} & ${v + 2} gifts`, [...vaultList(v), ...vaultList(v + 1)].slice(0, 100).map(([cat, x]) => ({ n: `Give: ${x.name}`, a: { cat, id: x.id }, keep: 1 })), "shopGift"]);
  for (let k = 10; k < 20; k++) { const vs = [0, 1, 2, 3, 4].map(j => CVALS[(k * 3 + j * 3) % CVALS.length]); H2.push([`h2_coin_${k}`, `🪙 Coin rain pack ${k + 1}`, COIN_EMS.flatMap(em => vs.map(v => ({ n: `${em} rain · ${v.toLocaleString()} coins a catch`, a: { t: "coin", em, v } }))), "abuse"]); }
  for (let k = 5; k < 15; k++) H2.push([`h2_storm_${k}`, `🌪️ Storm pack ${k + 1}`, Array.from({ length: 20 }, (_, i) => STORMS[(k * 23 + i * 3) % STORMS.length]).flatMap(([em, nm]) => STORM_N.map(([sn, n]) => ({ n: `${em} ${nm} storm (${sn})`, a: { t: "storm", em, n } }))), "abuse"]);
  for (let k = 5; k < 15; k++) H2.push([`h2_fw_${k}`, `🎆 Fireworks pack ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const h = (k * 29 + i * 23) % 360, m = FW_M[(i + k) % 5]; return { n: `${m[0].toUpperCase() + m.slice(1)} fireworks · colour ${h}°`, a: { t: "fw", m, cols: [`hsl(${h} 100% 60%)`, `hsl(${(h + 120) % 360} 100% 65%)`, `hsl(${(h + 240) % 360} 100% 60%)`, "#ffd23d"] } }; }), "abuse"]);
  for (let k = 5; k < 15; k++) H2.push([`h2_wash_${k}`, `🌈 Colour takeover pack ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const h = Math.round(((i * 3.6 + k * 1.3) % 360) * 10) / 10; return { n: `Colour takeover · hue ${h}°`, a: { t: "wash", h }, sw: `hsl(${h} 100% 55%)` }; }), "abuse"]);
  for (let k = 15; k < 25; k++) H2.push([`h2_sky_${k}`, `🌌 Mega sky takeovers ${k + 1}`, Array.from({ length: 100 }, (_, i) => SKY_LIST[(k * 977 + i * 113) % SKY_LIST.length]).map(x => ({ n: `Sky: ${x.name}`, a: { scene: x.id } })), "skyK"]);
  for (let k = 15; k < 25; k++) H2.push([`h2_dj_${k}`, `🎧 Mega DJ sets ${k + 1}`, Array.from({ length: 100 }, (_, i) => DJ_LIST[(k * 991 + i * 127) % DJ_LIST.length]).map(x => ({ n: `Play: ${x.name}`, a: { track: x.id } })), "djK"]);
  for (let k = 20; k < 30; k++) H2.push([`h2_bag_${k}`, `🎒 Mega backpack takeovers ${k + 1}`, Array.from({ length: 100 }, (_, i) => LOOK_LIST[(k * 1693 + i * 157) % LOOK_LIST.length]).map(x => ({ n: `Their backpack looks like ${x.name}`, a: { look: x.id } })), "bagSwap"]);
  for (let k = 20; k < 30; k++) H2.push([`h2_filt_${k}`, `🎞️ Mega filters ${k + 1}`, Array.from({ length: 100 }, (_, i) => { const h = (i * 37 + k * 19) % 360, b = 0.7 + ((i + k) % 7) * 0.08, s2 = 0.6 + ((i * 5 + k) % 9) * 0.3, c = 0.9 + ((i + 3 * k) % 5) * 0.1, inv = (i + k) % 13 === 0; return { n: `Hue ${h}° · light ${b.toFixed(2)} · colour ×${s2.toFixed(1)} · contrast ${c.toFixed(1)}${inv ? " · upside-down colours" : ""}`, a: { f: `hue-rotate(${h}deg) brightness(${b.toFixed(2)}) saturate(${s2.toFixed(2)}) contrast(${c.toFixed(2)})${inv ? " invert(1)" : ""}` } }; }), "filters"]);
  for (let k = 10; H2.length < 200; k++) { const pet = k % 2, A1 = pet ? PET_A : k % 4 === 0 ? SAY_A : TIPS_A, B1 = pet ? PET_B : k % 4 === 0 ? SAY_B : TIPS_B;
    H2.push([`h2_say_${k}`, pet ? `🐾 Pet speech ${Math.floor(k / 2) + 6}` : `🗣️ Owner says ${Math.floor(k / 2) + 6}`, Array.from({ length: 100 }, (_, i) => { const text = pet ? `${A1[(i + k) % 10]} ${B1[(Math.floor(i / 10) + k * 7) % 10]}!` : `${A1[(i * 3 + k) % 10]} ${B1[(Math.floor(i / 10) + k * 3) % 10]}`; return { n: `"${text}"`, a: { text } }; }), pet ? "petSays" : "adminSays"]); }
  H2.slice(0, 200).forEach(([id, name, list, kind]) => { if (ACT[id]) return; ACT[id] = { name, list, kind, all: kind === "abuse" }; ACTS2.push([id, name, list, kind]); });
  /* ---------------- 300 more admin sections (set 4), 40 things each ---------------- */
  const H3 = [], take40 = (l, off) => Array.from({ length: 40 }, (_, i) => l[(Math.floor(i * l.length / 40) + off) % l.length]);
  const GEN3 = [
    k => { const [t, tn] = COLL[k % COLL.length], cats = Object.keys(CATS), cat = cats[Math.floor(k / COLL.length) % cats.length], l = giftable(cat).filter(x => (x.t || "") === t); return l.length ? [`h3_g_${k}`, `🎁 ${tn} ${CATS[cat].tab.toLowerCase()} picks ${Math.floor(k / (COLL.length * cats.length)) + 1}`, take40(l, k * 7).map(x => ({ n: `Give: ${x.em ? x.em + " " : ""}${x.name}`, a: { cat, id: x.id }, keep: 1 })), "shopGift"] : null; },
    k => { const parts = ["hair", "top", "hat", "bg", "acc"], part = parts[k % 5], l = avGiftable(part); return l.length ? [`h3_av_${k}`, `👕 ${A.PARTS[part].name} picks ${Math.floor(k / 5) + 1}`, take40(l, k * 31).map(x => ({ n: `Give: ${x.name}`, a: { part, id: x.id }, keep: 1 })), "avGift"] : null; },
    k => [`h3_coin_${k}`, `🪙 Quick coin rains ${k + 1}`, Array.from({ length: 40 }, (_, i) => { const em = COIN_EMS[(i + k) % COIN_EMS.length], v = CVALS[(i * 7 + k) % CVALS.length]; return { n: `${em} rain · ${v.toLocaleString()} coins a catch`, a: { t: "coin", em, v } }; }), "abuse"],
    k => [`h3_storm_${k}`, `🌪️ Quick storms ${k + 1}`, Array.from({ length: 40 }, (_, i) => { const [em, nm] = STORMS[(k * 41 + i * 7) % STORMS.length], [sn, n] = STORM_N[(i + k) % 5]; return { n: `${em} ${nm} storm (${sn})`, a: { t: "storm", em, n } }; }), "abuse"],
    k => [`h3_fw_${k}`, `🎆 Quick fireworks ${k + 1}`, Array.from({ length: 40 }, (_, i) => { const h = (k * 47 + i * 9) % 360, m = FW_M[(i * 3 + k) % 5]; return { n: `${m[0].toUpperCase() + m.slice(1)} fireworks · colour ${h}°`, a: { t: "fw", m, cols: [`hsl(${h} 100% 60%)`, `hsl(${(h + 180) % 360} 100% 60%)`, "#ffffff"] } }; }), "abuse"],
    k => [`h3_sky_${k}`, `🌌 Quick skies ${k + 1}`, Array.from({ length: 40 }, (_, i) => SKY_LIST[(k * 557 + i * 211) % SKY_LIST.length]).map(x => ({ n: `Sky: ${x.name}`, a: { scene: x.id } })), "skyK"],
    k => [`h3_dj_${k}`, `🎧 Quick DJ sets ${k + 1}`, Array.from({ length: 40 }, (_, i) => DJ_LIST[(k * 613 + i * 199) % DJ_LIST.length]).map(x => ({ n: `Play: ${x.name}`, a: { track: x.id } })), "djK"],
    k => [`h3_bag_${k}`, `🎒 Quick backpack takeovers ${k + 1}`, Array.from({ length: 40 }, (_, i) => LOOK_LIST[(k * 829 + i * 263) % LOOK_LIST.length]).map(x => ({ n: `Their backpack looks like ${x.name}`, a: { look: x.id } })), "bagSwap"],
    k => [`h3_pet_${k}`, `🐶 Quick pet swaps ${k + 1}`, take40(ALL_EM_LIST, k * 17).map(em => ({ n: `Their pet becomes ${em}`, a: { em } })), "petSwap"],
    k => [`h3_charm_${k}`, `🔑 Quick keychain swaps ${k + 1}`, take40(ALL_EM_LIST, k * 19 + 3).map(em => ({ n: `Their keychain becomes ${em}`, a: { em } })), "charmSwap"],
    k => [`h3_filt_${k}`, `🎞️ Quick filters ${k + 1}`, Array.from({ length: 40 }, (_, i) => { const h = (i * 53 + k * 29) % 360, s2 = (0.5 + ((i + k) % 8) * 0.35).toFixed(2); return { n: `Hue ${h}° · colour ×${s2}`, a: { f: `hue-rotate(${h}deg) saturate(${s2})` } }; }), "filters"],
    k => [`h3_wash_${k}`, `🌈 Quick colour takeovers ${k + 1}`, Array.from({ length: 40 }, (_, i) => { const h = (i * 9 + k * 4) % 360; return { n: `Colour takeover · hue ${h}°`, a: { t: "wash", h }, sw: `hsl(${h} 100% 55%)` }; }), "abuse"],
  ];
  for (let k = 0, tries = 0; H3.length < 300 && tries < 5000; tries++) { const sec = GEN3[tries % GEN3.length](Math.floor(tries / GEN3.length)); if (sec && !ACT[sec[0]] && !H3.some(x => x[0] === sec[0])) H3.push(sec); }
  H3.forEach(([id, name, list, kind]) => { ACT[id] = { name, list, kind, all: kind === "abuse" }; ACTS2.push([id, name, list, kind]); });
  /* ---------------- 1,000 more admin sections (set 5), 100 things each, built when opened ---------------- */
  const pick100 = (l, off) => Array.from({ length: 100 }, (_, i) => l[(off + i * Math.max(1, Math.floor(l.length / 100))) % l.length]);
  const SHOP_POOLS = []; Object.keys(CATS).forEach(cat => { const by = {}; giftable(cat).forEach(x => (by[x.t || ""] = by[x.t || ""] || []).push(x)); COLL.forEach(([t, tn]) => by[t] && by[t].length && SHOP_POOLS.push([cat, tn, by[t]])); });
  const AV_POOLS = []; Object.keys(A.PARTS).filter(p => p !== "body").forEach(part => [["n", "new style"], ["v", "VIP"], ["x", "exclusive"], ["", "classic"]].forEach(([k, kn]) => { const l = A.PARTS[part].list.filter(x => x.price > 0 && (k ? x.kind3 === k : !x.kind3)); if (l.length) AV_POOLS.push([part, kn, l]); }));
  const FAM4 = [
    k => { const [cat, tn, l] = SHOP_POOLS[k % SHOP_POOLS.length], pg = Math.floor(k / SHOP_POOLS.length); return [`h4_g_${k}`, `🎁 ${tn} ${CATS[cat].tab.toLowerCase()} vault ${pg + 1}`, "shopGift", () => pick100(l, pg * 100 + k).map(x => ({ n: `Give: ${x.em ? x.em + " " : ""}${x.name}`, a: { cat, id: x.id }, keep: 1 }))]; },
    k => { const [part, kn, l] = AV_POOLS[k % AV_POOLS.length], pg = Math.floor(k / AV_POOLS.length); return [`h4_av_${k}`, `👕 ${A.PARTS[part].name} ${kn} drops ${pg + 1}`, "avGift", () => pick100(l, pg * 100 + k).map(x => ({ n: `Give: ${x.name}`, a: { part, id: x.id }, keep: 1 }))]; },
    k => [`h4_coin_${k}`, `🪙 Coin rain mega pack ${k + 1}`, "abuse", () => Array.from({ length: 100 }, (_, i) => { const em = COIN_EMS[(i + k * 3) % COIN_EMS.length], v = CVALS[(i * 11 + k) % CVALS.length]; return { n: `${em} rain · ${v.toLocaleString()} coins a catch`, a: { t: "coin", em, v } }; })],
    k => [`h4_storm_${k}`, `🌪️ Storm mega pack ${k + 1}`, "abuse", () => Array.from({ length: 100 }, (_, i) => { const [em, nm] = STORMS[(k * 59 + i * 13) % STORMS.length], [sn, n] = STORM_N[(i * 3 + k) % 5]; return { n: `${em} ${nm} storm (${sn})`, a: { t: "storm", em, n } }; })],
    k => [`h4_fw_${k}`, `🎆 Fireworks mega pack ${k + 1}`, "abuse", () => Array.from({ length: 100 }, (_, i) => { const h = (k * 61 + i * 7) % 360, m = FW_M[(i + k * 2) % 5]; return { n: `${m[0].toUpperCase() + m.slice(1)} fireworks · colour ${h}°`, a: { t: "fw", m, cols: [`hsl(${h} 100% 60%)`, `hsl(${(h + 90) % 360} 100% 65%)`, `hsl(${(h + 200) % 360} 100% 60%)`, "#ffffff"] } }; })],
    k => [`h4_sky_${k}`, `🌌 Sky mega pack ${k + 1}`, "skyK", () => Array.from({ length: 100 }, (_, i) => SKY_LIST[(k * 389 + i * 97) % SKY_LIST.length]).map(x => ({ n: `Sky: ${x.name}`, a: { scene: x.id } }))],
    k => [`h4_dj_${k}`, `🎧 DJ mega pack ${k + 1}`, "djK", () => Array.from({ length: 100 }, (_, i) => DJ_LIST[(k * 401 + i * 89) % DJ_LIST.length]).map(x => ({ n: `Play: ${x.name}`, a: { track: x.id } }))],
    k => [`h4_bag_${k}`, `🎒 Backpack takeover mega pack ${k + 1}`, "bagSwap", () => Array.from({ length: 100 }, (_, i) => LOOK_LIST[(k * 431 + i * 173) % LOOK_LIST.length]).map(x => ({ n: `Their backpack looks like ${x.name}`, a: { look: x.id } }))],
    k => [`h4_pet_${k}`, `🐶 Pet swap mega pack ${k + 1}`, "petSwap", () => pick100(ALL_EM_LIST, k * 23).map(em => ({ n: `Their pet becomes ${em}`, a: { em } }))],
    k => [`h4_charm_${k}`, `🔑 Keychain swap mega pack ${k + 1}`, "charmSwap", () => pick100(ALL_EM_LIST, k * 29 + 7).map(em => ({ n: `Their keychain becomes ${em}`, a: { em } }))],
    k => [`h4_filt_${k}`, `🎞️ Filter mega pack ${k + 1}`, "filters", () => Array.from({ length: 100 }, (_, i) => { const h = (i * 43 + k * 31) % 360, s2 = (0.5 + ((i + k) % 9) * 0.3).toFixed(1), c = (0.8 + ((i * 3 + k) % 6) * 0.1).toFixed(1); return { n: `Hue ${h}° · colour ×${s2} · contrast ${c}`, a: { f: `hue-rotate(${h}deg) saturate(${s2}) contrast(${c})` } }; })],
    k => [`h4_wash_${k}`, `🌈 Colour takeover mega pack ${k + 1}`, "abuse", () => Array.from({ length: 100 }, (_, i) => { const h = Math.round(((i * 3.6 + k * 0.9) % 360) * 10) / 10; return { n: `Colour takeover · hue ${h}°`, a: { t: "wash", h }, sw: `hsl(${h} 100% 55%)` }; })],
    k => { const pet = k % 2, A1 = pet ? PET_A : k % 4 ? TIPS_A : SAY_A, B1 = pet ? PET_B : k % 4 ? TIPS_B : SAY_B; return [`h4_say_${k}`, pet ? `🐾 Pet speech mega pack ${k + 1}` : `🗣️ Owner says mega pack ${k + 1}`, pet ? "petSays" : "adminSays", () => Array.from({ length: 100 }, (_, i) => { const text = `${A1[(i * 7 + k) % 10]} ${B1[(Math.floor(i / 10) + k * 9) % 10]}${pet ? "!" : ""}`; return { n: `"${text}"`, a: { text } }; })]; },
  ];
  for (let i = 0, made = 0; made < 1000; i++) {
    const [id, name, kind, gen] = FAM4[i % FAM4.length](Math.floor(i / FAM4.length)); if (ACT[id]) continue;
    let cache = null; const lazy = () => cache || (cache = gen());
    ACT[id] = { name, kind, all: kind === "abuse", n: 100 }; Object.defineProperty(ACT[id], "list", { get: lazy, enumerable: true });
    const row = [id, name, null, kind]; Object.defineProperty(row, 2, { get: lazy }); ACTS2.push(row); made++;
  }
  /* ---------------- 500 more admin sections (set 6): pets for every animal, ride parades and more ---------------- */
  const addLazy = (id, name, kind, gen) => { if (ACT[id]) return false; let cache = null; const lazy = () => cache || (cache = gen()); ACT[id] = { name, kind, all: kind === "abuse" || kind === "petRide", n: 100 }; Object.defineProperty(ACT[id], "list", { get: lazy, enumerable: true }); const row = [id, name, null, kind]; Object.defineProperty(row, 2, { get: lazy }); ACTS2.push(row); return true; };
  const petPool = sp => { const base = vipBaseOf("pets"), bi0 = base.findIndex(x => x.sp === sp), out = CATS.pets.list.filter(x => x.sp === sp && x.id !== "none");
    if (bi0 >= 0) for (let mi = 0; mi < VIP_MATS.length && out.length < 400; mi++) for (let bi = bi0; bi < VIP_EACH && out.length < 400; bi += base.length * 7) out.push(vipItem("pets", mi, bi));
    return out; };
  let made5 = 0;
  PETS.forEach(([sp, name, em]) => { if (addLazy(`h5_pet_${sp}`, `🐾 ${name} pet gifts`, "shopGift", () => pick100(petPool(sp), 0).map(x => ({ n: `Give: ${x.name}${PackPets.canRide(sp) ? " 🏇" : ""}`, a: { cat: "pets", id: x.id }, keep: 1 })))) made5++; });
  const RIDE_SP = PETS.filter(([sp]) => PackPets.canRide(sp));
  for (let k = 0; k < 50; k++) if (addLazy(`h5_ride_${k}`, `🏇 Ride parade ${k + 1}`, "petRide", () => Array.from({ length: 100 }, (_, i) => { const [sp, name] = RIDE_SP[(i + k * 7) % RIDE_SP.length], l = CATS.pets.list.filter(x => x.sp === sp), x = l[(Math.floor(i / RIDE_SP.length) + k) % l.length]; return { n: `Everyone rides a ${x.name.replace(/^✦ /, "")}`, a: { id: x.id }, keep: 1 }; }))) made5++;
  for (let i = 2000; made5 < 500; i++) { const [id, name, kind, gen] = FAM4[i % FAM4.length](Math.floor(i / FAM4.length)); if (addLazy(id, name, kind, gen)) made5++; }
  /* ---------------- 💥 600 giant admin sections, 1,600 things each (built only when opened) ---------------- */
  const GIANT_N = ["🎁 Giant shop vault", "👕 Giant avatar drops", "🪙 Giant coin rain", "🌪️ Giant storms", "🎆 Giant fireworks", "🌌 Giant skies", "🎧 Giant DJ set", "🎒 Giant backpack takeover", "🐶 Giant pet swaps", "🔑 Giant keychain swaps", "🎞️ Giant filters", "🌈 Giant colour takeover", "🗣️ Giant messages"];
  for (let m = 0; m < 600; m++) {
    const f = m % FAM4.length, base = 9000 + Math.floor(m / FAM4.length) * 16, id = `mg_${m}`, kind = FAM4[f](base)[2];
    if (addLazy(id, `${GIANT_N[f]} ${Math.floor(m / FAM4.length) + 1}`, kind, () => { const out = []; for (let s2 = 0; s2 < 16; s2++) out.push(...FAM4[f](base + s2)[3]()); return out; })) ACT[id].n = 1600;
  }

  /* ---------------- 😱 Animal jumpscares: the real animal leaps out and eats you ---------------- */
  const EAT_SP = () => [...PETS.map(([id, nm]) => [id, nm]), ...Object.entries(PackPets.ADMIN_NAMES)];
  function findAnimal(words) {
    const L = EAT_SP(), ws = words.map(w => w.replace(/s$/, ""));
    for (let i = 0; i < words.length - 1; i++) { const two = (words[i] + " " + words[i + 1]).replace(/s$/, ""); const hit = L.find(([, nm]) => nm.toLowerCase() === two); if (hit) return hit; }
    return L.find(([id, nm]) => ws.includes(id) || ws.includes(nm.toLowerCase())) || L.find(([id, nm]) => ws.some(w => w.length > 3 && nm.toLowerCase().split(" ").includes(w))) || null;
  }
  const spHash = sp => { let h = 7; for (const c of String(sp)) h = Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0; return h; };
  // Every animal gets its own scream: its own mix of horror sounds (from its name) at its own pitch (from its size).
  function animalScream(sp, v) {
    if (muted) return;
    const d = PackPets.SP[sp] || PackPets.SP.dog, o = d[1] || {}, size = (o.bw || 22) * (o.big ? 1.6 : 1) + (o.bh || 12);
    const pitch = d[0] === "bird" ? 820 : d[0] === "fish" ? 300 : Math.max(150, Math.min(900, 1150 - size * 18));
    const h = spHash(sp + (v ? "#" + v : ""));
    scream([pitch], h % 4000);
    setTimeout(() => scream([pitch * 0.62], (h >>> 12) % 4000), 260); // a second, deeper layer so it is extra horrifying
    // the CHOMP when the jaws close
    setTimeout(() => { try { tone(70, 0.5, "sawtooth", 0.35, 28); tone(140, 0.25, "square", 0.25, 40, 0.02); } catch {} }, 950);
  }
  function animalEat(sp, nm, hue, v) {
    const P = PackPets, name = String(nm || (P.ADMIN_NAMES[sp] || (PETS.find(x => x[0] === sp) || [, sp])[1])).replace(/\s+(cub|pup|puppy|kitten|calf|chick|joey|baby)$/i, "").replace(/^(baby|little|tiny|mini)\s+/i, "");
    const [mx, my] = P.mouthSpot(sp) || [70, 30];
    const ox = ((mx + 4) / 108 * 100).toFixed(1), oy = ((my + 14) / 96 * 100).toFixed(1);
    const teeth = (flip) => `<svg viewBox="0 0 100 12" preserveAspectRatio="none"><path d="M0 ${flip ? 12 : 0} ${Array.from({ length: 12 }, (_, i) => `L${i * 8.33 + 4.16} ${flip ? 0 : 12} L${(i + 1) * 8.33} ${flip ? 12 : 0}`).join(" ")} Z" fill="#f3ead2" stroke="#2a0005" stroke-width=".6"/></svg>`;
    const ov = document.createElement("div"); ov.className = "eatOv"; ov.setAttribute("role", "alert");
    ov.innerHTML = `<div class="eatAnimal" style="transform-origin:${ox}% ${oy}%">${P.icon(sp, hue == null ? null : hue, 700)}</div>
      <div class="eatJaw top"><div class="gum"></div>${teeth(false)}</div><div class="eatJaw bot"><div class="gum"></div>${teeth(true)}</div>
      <div class="eatText"><b>🩸 YOU GOT EATEN 🩸</b><span>by the ${esc(name)}!</span><small>Tap to escape</small></div>`;
    document.body.appendChild(ov);
    animalScream(sp, v);
    try { navigator.vibrate && navigator.vibrate([300, 80, 500]); } catch {}
    const close = () => ov.remove();
    setTimeout(() => (ov.onclick = close), 1600);
    setTimeout(close, 5200);
    return "fx";
  }
  ACT_RUN.animalEat = a => animalEat(a.sp, a.name, a.hue);
  addLazy("animalJumps", "😱 Animal jumpscares (they eat you)", "animalEat", () => EAT_SP().map(([sp, nm]) => ({ n: `${nm} eats them`, a: { sp, name: nm } })));
  ACT.animalJumps.n = EAT_SP().length;
  /* ---------------- 😈 700 more troll sections ---------------- */
  {
    const HUES = ["", "Blood red", "Ghost white", "Toxic green", "Shadow black", "Lava orange", "Poison purple", "Ice blue", "Gold", "Zombie grey"];
    const NEEDS = /^steal|message|^gift/;
    const POOL = TROLLS.concat(COMBOS).filter(([id]) => !NEEDS.test(id));
    ACT_RUN.trollPack = a => runTroll({ dur: 90, amount: 500, emoji: a.em || "💩", text: "", ...a });
    let made = 0; const add = (id, name, kind, gen) => { if (made < 700 && addLazy(id, name, kind, gen)) { ACT[id].n = 700; made++; return true; } return false; };
    // one section for every animal: it eats them in 700 creepy colours
    EAT_SP().forEach(([sp, nm]) => { const nm2 = String(nm).replace(/\s+(cub|pup|puppy|kitten|calf|chick|joey|baby)$/i, ""); add(`tj_${sp}`, `😱 ${nm2} eats them`, "animalEat", () => Array.from({ length: 700 }, (_, i) => { const hue = i === 0 ? null : (i * 37) % 360; return { n: `${HUES[i % HUES.length] ? HUES[i % HUES.length] + " " : ""}${nm2} jumpscare${i ? ` #${i + 1}` : ""}`, a: { sp, name: nm2, hue } }; })); });
    // then troll packs, tilts, zooms and shakes, taking turns, until there are 700
    for (let k = 0; made < 700; k++) {
      const f = k % 4, n = Math.floor(k / 4);
      if (f === 0) add(`tp_${n}`, `😈 Troll pack ${n + 1}`, "trollPack", () => Array.from({ length: 700 }, (_, i) => { const [id, nm] = POOL[(n * 97 + i * 13) % POOL.length]; return { n: nm, a: { troll: id } }; }));
      if (f === 1) add(`tt_${n}`, `↪️ Crazy tilts ${n + 1}`, "tilt", () => Array.from({ length: 700 }, (_, i) => { const d = Math.round((((i * 7 + n * 11) % 179) + 1) * (i % 2 ? -1 : 1)); return { n: `Tilt ${d > 0 ? "right" : "left"} ${Math.abs(d)}°`, a: { deg: d } }; }));
      if (f === 2) add(`tz_${n}`, `🔍 Wild zooms ${n + 1}`, "zoom", () => Array.from({ length: 700 }, (_, i) => { const z = +(0.2 + ((i * 13 + n * 7) % 80) * 0.1).toFixed(1), o = ["center", "top left", "top right", "bottom left", "bottom right", "top", "bottom", "left", "right"][(i + n) % 9]; return { n: `Zoom ${z}× toward the ${o}`, a: { z, o } }; }));
      if (f === 3) add(`ts_${n}`, `📳 Earthquakes ${n + 1}`, "shakes", () => Array.from({ length: 700 }, (_, i) => { const amp = 2 + ((i * 3 + n) % 70), sp = +(0.03 + ((i * 7 + n * 3) % 20) * 0.03).toFixed(2); return { n: `Shake ${amp}px every ${sp}s`, a: { amp, sp } }; }));
    }
  }
  /* ---------------- 👹 1,000 more jumpscares and 😈 1,000 more trolls ---------------- */
  {
    const ADJ = ["Blood", "Toxic", "Shadow", "Ghost", "Lava", "Frozen", "Rotten", "Cursed", "Zombie", "Neon", "Void", "Bone", "Swamp", "Plague", "Inferno", "Nightmare", "Demon", "Haunted", "Rabid", "Mutant"];
    for (let k = 0; k < 10; k++) addLazy(`jx_${k}`, `👹 More jumpscares ${k + 1}`, "trollPack", () => Array.from({ length: 100 }, (_, i) => { const j = k * 100 + i, m = MONSTERS[j % MONSTERS.length], adj = ADJ[Math.floor(j / MONSTERS.length) % ADJ.length], h = (j * 47) % 360; return { n: `${m.em} ${adj} ${m.name} (its own scream #${j + 1})`, a: { troll: "monsterV", m: m.id, h, v: j, adj } }; }));
    const SC = SCREEN.filter(([id]) => id !== "blackout"), TRI = [];
    SC.forEach((a, i) => SC.slice(i + 1).forEach((b, j) => SC.slice(i + j + 2).forEach(c => TRI.push([a, b, c]))));
    for (let k = 0; k < 10; k++) addLazy(`tx_${k}`, `😈 Triple trolls ${k + 1}`, "trollPack", () => Array.from({ length: 100 }, (_, i) => { const j = k * 100 + i, [a, b, c] = TRI[j % TRI.length], lap = Math.floor(j / TRI.length), st = lap ? STORMS[(j * 7) % STORMS.length] : null;
      return { n: `${a[1]} + ${b[1]} + ${c[1]}${st ? ` + ${st[0]} ${st[1]} storm` : ""}`, a: { troll: `combo:${a[0]}+${b[0]}+${c[0]}${st ? `+rain=${st[0]}` : ""}` } }; }));
  }
  /* ---------------- 🎮 New admin abuse games (not just rain) ---------------- */
  [["balloon", "🎈 Balloon pop abuse", ["🎈", "🎈", "🪁", "🎀"]], ["bubble", "🫧 Bubble pop abuse", ["🫧", "🔮", "🌐", "💠"]], ["mole", "🐹 Whack-a-coin abuse", ["🐹", "🪙", "🐸", "🐭"]], ["star", "🌠 Shooting star abuse", ["🌠", "⭐", "☄️", "🚀"]], ["pinata", "🪅 Piñata smash abuse", ["🪅", "🎁", "🍬", "🧸"]], ["chests", "🧰 Treasure chest abuse", ["🧰"]], ["race", "👆 Tap race abuse", ["👆"]], ["golden", "🏃 Catch the golden thing abuse", ["🪙", "🐔", "🦄", "👑", "💎", "🐉"]]].forEach(([t, nm, ems]) => {
    if (addLazy(`ab3_${t}`, nm, "abuse", () => Array.from({ length: 60 }, (_, i) => { const v = CVALS[i % CVALS.length] * (1 + Math.floor(i / CVALS.length)) * 10, em = ems[i % ems.length]; return { n: `${em} ${nm.replace(/^\S+ /, "").replace(" abuse", "")} · ${v.toLocaleString()} coins`, a: { t, v, em } }; }))) ACT[`ab3_${t}`].n = 60;
  });
  /* ---------------- 🔥 700 more admin abuse sections, 700 things each ---------------- */
  const fmtC = n => { const s = String(Math.round(n)); return s.length < 5 ? s : s.replace(/\B(?=(\d{3})+(?!\d))/g, ","); };
  const AB_FAM_REF = [];
  {
    const AB_FAM = [
      ["🪙 Coin rain", (k, i) => { const em = COIN_EMS[(i + k) % COIN_EMS.length], v = CVALS[(i * 7 + k * 3) % CVALS.length]; return { n: `${em} ${fmtC(v)}-coin rain`, a: { t: "coin", em, v } }; }],
      ["🌪️ Storms", (k, i) => { const [em, nm] = STORMS[(i * 13 + k * 7) % STORMS.length], [sn, n] = STORM_N[(i + k) % 5]; return { n: `${em} ${nm} storm (${sn})`, a: { t: "storm", em, n } }; }],
      ["🎆 Fireworks", (k, i) => { const h = (i * 11 + k * 29) % 360, m = FW_M[(i + k) % 5]; return { n: `${m[0].toUpperCase() + m.slice(1)} fireworks · colour ${h}°`, a: { t: "fw", m, cols: [`hsl(${h} 100% 60%)`, `hsl(${(h + 40) % 360} 100% 65%)`, `hsl(${(h + 320) % 360} 100% 60%)`, "#ffffff"] }, sw: `hsl(${h} 100% 55%)` }; }],
      ["🌈 Colour takeovers", (k, i) => { const h = Math.round(((i * 0.51 + k * 3.3) % 360) * 10) / 10; return { n: `Colour takeover · hue ${h}°`, a: { t: "wash", h }, sw: `hsl(${h} 100% 55%)` }; }],
      ["🎁 Giant presents", (k, i) => { const v = Math.min(ABUSE_CAP, nicePrice(500 * Math.pow(1000, ((i + k * 3) % 700) / 700))); return { n: `🎁 Giant present · ${fmtC(v)} coins`, a: { t: "present", v } }; }],
      ["🎡 Lucky wheels", (k, i) => { const v = Math.min(ABUSE_CAP, nicePrice(1000 * Math.pow(500, ((i * 3 + k) % 700) / 700))); return { n: `🎡 Lucky wheel · up to ${fmtC(v)}`, a: { t: "wheel", v } }; }],
      ["✖️ Coin boosts", (k, i) => { const v = 2 + ((i + k) % 9); return { n: `${v}× coins for 3 minutes`, a: { t: "mult", v } }; }],
      ["💡 Hint rains", (k, i) => { const v = 1 + ((i + k) % 5), sp = [0.6, 0.8, 1, 1.3, 1.6][(i * 3 + k) % 5]; return { n: `💡 Hint rain · ${v} a catch · speed ${sp}`, a: { t: "hint", v, sp } }; }],
      ["⚡ Power-up rains", (k, i) => { const b = BOOSTS[(i + k) % BOOSTS.length], v = 1 + ((i * 3 + k) % 5); return { n: `⚡ ${b.name} rain · ${v} a catch`, a: { t: "boost", b: b.id, v } }; }],
      ["🎈 Balloon pops", (k, i) => { const v = CVALS[(i + k) % CVALS.length] * (1 + (i % 10)) * 10, em = ["🎈", "🪁", "🎀", "🍭", "🧸"][(i + k) % 5]; return { n: `${em} Balloon pop · ${fmtC(v)} a pop`, a: { t: "balloon", v, em } }; }],
      ["🫧 Bubble pops", (k, i) => { const v = CVALS[(i * 3 + k) % CVALS.length] * (1 + (i % 8)) * 10, em = ["🫧", "🔮", "🌐", "💠", "🪩"][(i + k) % 5]; return { n: `${em} Bubble pop · ${fmtC(v)} a bubble`, a: { t: "bubble", v, em } }; }],
      ["🐹 Whack-a-coins", (k, i) => { const v = CVALS[(i * 5 + k) % CVALS.length] * (1 + (i % 6)) * 10, em = ["🐹", "🪙", "🐸", "🐭", "🦔", "🐰"][(i + k) % 6]; return { n: `${em} Whack-a-coin · ${fmtC(v)} a whack`, a: { t: "mole", v, em } }; }],
      ["🌠 Shooting stars", (k, i) => { const v = CVALS[(i * 7 + k) % CVALS.length] * (1 + (i % 7)) * 10, em = ["🌠", "⭐", "☄️", "🚀", "🛸", "🌟"][(i + k) % 6]; return { n: `${em} Shooting stars · ${fmtC(v)} a star`, a: { t: "star", v, em } }; }],
      ["🪅 Piñata smashes", (k, i) => { const v = CVALS[(i + k * 3) % CVALS.length] * (1 + (i % 9)) * 10, em = ["🪅", "🎁", "🍬", "🧸", "🎂", "🦄"][(i + k) % 6]; return { n: `${em} Piñata smash · ${fmtC(Math.min(v * 20, ABUSE_CAP))} prize`, a: { t: "pinata", v, em } }; }],
      ["🧰 Treasure chests", (k, i) => { const v = CVALS[(i * 3 + k) % CVALS.length] * (1 + (i % 9)) * 10; return { n: `🧰 Treasure chests · top prize ${fmtC(Math.min(v * 20, ABUSE_CAP))}`, a: { t: "chests", v } }; }],
      ["👆 Tap races", (k, i) => { const v = CVALS[(i * 9 + k) % CVALS.length] * (1 + (i % 9)) * 10; return { n: `👆 Tap race · ${fmtC(Math.max(1, Math.round(v / 10)))} a tap`, a: { t: "race", v } }; }],
      ["🏃 Golden chases", (k, i) => { const v = CVALS[(i * 11 + k) % CVALS.length] * (1 + (i % 9)) * 10, em = ["🪙", "🐔", "🦄", "👑", "💎", "🐉", "🐙", "🦖"][(i + k) % 8]; return { n: `${em} Catch the golden thing · ${fmtC(Math.min(v * 30, ABUSE_CAP))}`, a: { t: "golden", v, em } }; }]
    ];
    AB_FAM_REF.push(...AB_FAM);
    for (let m = 0; m < 700; m++) { const f = m % AB_FAM.length, k = Math.floor(m / AB_FAM.length), [nm, gen] = AB_FAM[f];
      if (addLazy(`ab4_${m}`, `🔥 ${nm} abuse ${k + 1}`, "abuse", () => Array.from({ length: 700 }, (_, i) => gen(k, i)))) ACT[`ab4_${m}`].n = 700; }
  }
  /* ---------------- 🌟 1,000 mega admin sections, 700 things each (built only when opened) ---------------- */
  for (let m = 0; m < 1000; m++) {
    const f = (m * 5 + 3) % FAM4.length, lap = Math.floor(m / FAM4.length), base = 30000 + m * 7, id = `mx_${m}`, kind = FAM4[f](base)[2];
    if (addLazy(id, `${GIANT_N[f].replace("Giant", "Mega")} ${lap + 1}`, kind, () => { const out = []; for (let s2 = 0; s2 < 7; s2++) out.push(...FAM4[f](base + s2)[3]()); return out; })) ACT[id].n = 700;
  }
  /* ---------------- 💥 The biggest update: 10,000 jumpscares, 2,000 troll sections, 2,000 more in every folder ---------------- */
  const FOLDER_OF = new Map(), GRP_CACHE = new Map(); let ADMIN_TOPUP = null, adminTopped = false;
  // A list that makes its items in small chunks only when they're looked at
  const VLIST = (n, C, chunk, opt = {}) => {
    const cache = new Map();
    const ch = c => { let a = cache.get(c); if (!a) { a = chunk(c); cache.set(c, a); if (cache.size > 40) cache.delete(cache.keys().next().value); } return a; };
    const item = i => ch(Math.floor(i / C))[i % C];
    const vpage = (match, limit) => {
      if (!match) return { rows: Array.from({ length: Math.min(limit, n) }, (_, i) => [item(i), i]), total: n };
      const rows = []; let total = 0;
      const scanN = Math.min(n, opt.scanMax || n);
      for (let c = 0; c * C < scanN; c++) { const a = cache.get(c) || chunk(c); for (let j = 0; j < a.length && c * C + j < n; j++) if (match(a[j])) { total++; if (rows.length < limit) rows.push([a[j], c * C + j]); } }
      return { rows, total };
    };
    return new Proxy([], { get(t, p) { if (p === "length") return n; if (p === "vpage") return vpage; if (typeof p === "string" && /^\d+$/.test(p)) return +p < n ? item(+p) : undefined; return Reflect.get(t, p); } });
  };
  /* ---------------- 🎬 Owner videos: 7,000,000 two-minute shows about the owner and how Pack It started ----------------
     Each one is an animated show made from the game's own pictures and story. Pressing one plays it for every player online, and you. */
  const OV_N = 7000000, OV_LEN = 120000;
  const OV_TOPIC = ["How the Owner Started", "The Owner's Big Idea", "Rise of the Owner", "The Owner's Story", "How Pack It Began", "The First Backpack", "Meet the Owner", "The Owner's Journey", "Secrets of the Owner", "A Day with the Owner", "The Legend of the Owner", "Behind the Scenes", "The Owner's Greatest Moments", "From Idea to Game", "The Owner's Origin Story", "Building Pack It", "The Owner Levels Up", "The Owner's Mission", "Packing Like the Owner", "The Owner's Hall of Fame", "The Story So Far", "Pack It: The Beginning", "The Owner's Masterplan", "The Owner Goes Online", "The Owner's Admin Powers", "How the Owner Built Admin", "The Owner's Top Tips", "The Owner's Big Dream", "The Owner Takes Over", "Thank You from the Owner", "The Owner vs the Backpack", "Owner: The Movie", "The Owner Never Gives Up", "The Owner's Wild Ride", "The Making of Pack It", "The Owner's First Trip", "The Owner's Trophy Room", "Return of the Owner", "The Owner's Victory Lap", "The Owner Rewrites History"];
  const OV_STYLE = ["Neon", "Galaxy", "Retro", "Golden", "Rainbow", "Midnight", "Sunset", "Arcade", "Cosmic", "Ocean", "Jungle", "Volcano", "Frosty", "Pixel", "Disco", "Royal", "Cyber", "Candy", "Thunder", "Crystal", "Shadow", "Turbo", "Laser", "Dreamy", "Epic", "Spooky", "Sunny", "Starlight", "Aurora", "Firework", "Glitter", "Comic", "Cinema", "Hologram", "Lava", "Bubblegum", "Storm", "Ice", "Emerald", "Ruby", "Sapphire", "Velvet", "Chrome", "Moonlit", "Dino", "Pirate", "Robot", "Ninja", "Wizard", "Superhero"];
  const OV_CUT = ["Cut", "Edition", "Special", "Premiere", "Remix", "Saga", "Episode", "Trailer", "Documentary", "Adventure", "Spectacular", "Showcase", "Story", "Highlight Reel", "Mini-Movie", "Montage", "Celebration", "Countdown", "Tribute", "Live Show", "Broadcast", "Marathon", "Mixtape", "Throwback", "Flashback", "Feature", "Short", "Blockbuster", "Classic", "Encore", "Finale", "Season Opener", "Behind the Scenes", "Director's Cut", "Extended Cut", "Super Cut", "Party Cut", "Fan Cut", "Gold Cut", "Hype Reel"];
  const OV_WITH = ["with Dragons", "in Space", "at Midnight", "on the Moon", "with Fireworks", "Under the Sea", "in the Jungle", "with Robots", "in 3D Vibes", "with Confetti", "on a Rocket", "in the Clouds", "with Dinosaurs", "at the Disco", "in a Storm", "with Unicorns", "on a Volcano", "in the Arcade", "with Pirates", "in the Snow", "with Ninjas", "at Sunset", "in Slow Motion", "on Fast Forward", "with Pets", "with a Crown", "in a Castle", "on a Road Trip", "with Rainbows", "in the Desert", "with Lasers", "at the Beach", "in the City", "with Aliens", "in a Spaceship", "with a Marching Band", "at the Stadium", "on Stage", "in the Mountains", "with Balloons", "with Treasure", "in a Haunted House", "with Penguins", "in a Time Machine", "with Superpowers", "at a Theme Park", "on a Pirate Ship", "with Wizards", "in a Comic Book", "with Monster Trucks", "in Neon Lights", "with Golden Coins", "in a Snow Globe", "with Sharks", "in the Future", "in the Past", "with Fairy Lights", "at the Fair", "with Kites", "on a Train", "with Hot Air Balloons", "at a Concert", "on Ice Skates", "with Cupcakes", "with a Rock Band", "in a Treehouse", "with Glow Sticks", "at the Olympics", "on a Skateboard", "with Bubbles", "with Meteors", "in Candy Land", "with Owls", "at the Zoo", "in a Submarine", "with Comets", "on a Surfboard", "with Knights", "in a Museum", "with Spaceships", "on a Rollercoaster", "with Pandas", "in Wonderland", "with Starfish", "at Night", "at Dawn", "in Winter", "in Summer", "with Snowmen", "with Butterflies"];
  const OV_TOT = OV_TOPIC.length * OV_STYLE.length * OV_CUT.length * OV_WITH.length;   // 7,200,000 different names
  const OV_EM = { Neon: "💡", Galaxy: "🌌", Retro: "📼", Golden: "🏆", Rainbow: "🌈", Midnight: "🌙", Sunset: "🌅", Arcade: "🕹️", Cosmic: "🪐", Ocean: "🌊", Jungle: "🌴", Volcano: "🌋", Frosty: "❄️", Pixel: "👾", Disco: "🪩", Royal: "👑", Cyber: "🤖", Candy: "🍭", Thunder: "⚡", Crystal: "💎", Shadow: "🌑", Turbo: "🏎️", Laser: "🔦", Dreamy: "☁️", Epic: "🎬", Spooky: "👻", Sunny: "☀️", Starlight: "✨", Aurora: "🌠", Firework: "🎆", Glitter: "💫", Comic: "💥", Cinema: "🎥", Hologram: "🔮", Lava: "🔥", Bubblegum: "🫧", Storm: "🌪️", Ice: "🧊", Emerald: "💚", Ruby: "❤️", Sapphire: "💙", Velvet: "🎀", Chrome: "🪞", Moonlit: "🌕", Dino: "🦖", Pirate: "🏴‍☠️", Robot: "🤖", Ninja: "🥷", Wizard: "🧙", Superhero: "🦸" };
  function ovItem(i) {
    const j = (i * 1000003 + 12345) % OV_TOT; let r = j;
    const w = r % OV_WITH.length; r = Math.floor(r / OV_WITH.length);
    const c = r % OV_CUT.length; r = Math.floor(r / OV_CUT.length);
    const st = r % OV_STYLE.length; r = Math.floor(r / OV_STYLE.length);
    const t = r % OV_TOPIC.length, style = OV_STYLE[st];
    return { n: `${OV_EM[style] || "🎬"} ${OV_TOPIC[t]}: ${style} ${OV_CUT[c]} ${OV_WITH[w]}`, sub: "🎬 A 2-minute show for everyone playing, and you", a: { v: j, t, st, c, w } };
  }
  ACT.ownerVids = { name: "🎬 Owner videos: 7 million shows about you", kind: "ownerVid", all: true, n: OV_N, big: 1, list: VLIST(OV_N, 100, c => Array.from({ length: 100 }, (_, k) => ovItem(c * 100 + k)), { scanMax: 200000 }) };
  ACTS2.push(["ownerVids", ACT.ownerVids.name, ACT.ownerVids.list, "ownerVid"]); FOLDER_OF.set("ownerVids", "✨ Effects & takeovers");

  // The show: 8 scenes of 15 seconds, picked and ordered differently for every video
  let ovTimer = null;
  function playOwnerVid(a = {}) {
    stopOwnerVid();
    const seed = (+a.v || 0) >>> 0, rnd = k => { let x = (seed ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    const owner = String(a.owner || ownerName || "the owner").slice(0, 24), style = OV_STYLE[a.st % OV_STYLE.length] || "Neon";
    const title = `${OV_TOPIC[a.t % OV_TOPIC.length] || "The Owner's Story"}: ${style} ${OV_CUT[a.c % OV_CUT.length] || "Cut"} ${OV_WITH[a.w % OV_WITH.length] || ""}`.trim();
    const hue = Math.floor(rnd(1) * 360), hist = WHATS_NEW.slice().reverse(), pickH = k => hist[Math.floor(rnd(k) * hist.length)] || "";
    const E = OV_EM[style] || "🎬";
    const SC = [
      () => ({ em: ["🎒", "🧳", "🗺️", "✈️", "🏖️"], big: "It all started with one idea…", small: "A trip. A pile of stuff. One small backpack. Could it all fit?" }),
      () => ({ em: ["🧩", "🎒", "✅", "🔑"], big: "Exactly ONE way to pack it", small: "Every trip in Pack It has just one perfect answer. Finding it is the fun part!" }),
      () => ({ em: ["👑", "⭐", "🏆", "💎"], big: `Meet ${owner}`, small: `Owner. Builder. Chief packer. ${owner} runs Pack It! 👑` }),
      () => ({ em: ["📜", "🕰️", "🚀"], big: "How it grew", small: `Early on: ${hist[Math.floor(rnd(11) * Math.max(1, hist.length / 4))] || ""}` }),
      () => ({ em: ["🛠️", "✨", "📦"], big: "Then came…", small: pickH(12) }),
      () => ({ em: ["📈", "🎯", "🔥"], big: "Bigger and bigger", small: "70,000 trips · 600 ranks · 128,000 admin sections · billions of cool things" }),
      () => ({ em: ["🌍", "👥", "📡"], big: "Pack It goes online!", small: "Now friends can play together, battle in VS and climb the Top 100." }),
      () => ({ em: ["🛡️", "🌪️", "😈", "🎆"], big: `${owner}'s Admin powers`, small: "Storms, trolls, coin rains, fireworks… the owner can do it all!" }),
      () => ({ em: ["🐶", "🐉", "🦄", "🐱", "🦊"], big: "Pets, shops and style", small: "Pets, avatars, backpacks, the VIP shop… there's always something new." }),
      () => ({ em: ["💬", "💙", "🤝"], big: "Be kind!", small: `${owner} made chat so everyone can talk, and keep it friendly.` }),
      () => ({ em: ["💡", "🎲", "⭐"], big: "Fun fact", small: pickH(13) }),
      () => ({ em: ["🏆", "🪙", "💯"], big: "The ultimate goal", small: "Collect 10 googol coins to beat the game. That's a 1 with 101 zeros!" }),
      () => ({ em: ["🎉", "🥳", "🎊"], big: `Thanks for playing!`, small: `Love from ${owner}, the owner of Pack It 💖` })
    ];
    const mid = SC.slice(3, 12).map((f, k) => [rnd(20 + k), f]).sort((x, y) => x[0] - y[0]).map(x => x[1]).slice(0, 6);
    const scenes = [SC[Math.floor(rnd(2) * 3)], ...mid, SC[12]];
    const ov = document.createElement("div"); ov.id = "ownerVid"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Owner video");
    ov.style.setProperty("--h", hue);
    ov.innerHTML = `<div class="ovTop"><span>🎬 ${esc(owner)} presents</span><b class="ovTitle">${esc(E + " " + title)}</b><button class="btn icon ovX" aria-label="Close video">✕</button></div>
      <div class="ovStage"><div class="ovFloat"></div><div class="ovText"><div class="ovBig"></div><div class="ovSmall"></div></div></div>
      <div class="ovBar"><i></i></div><div class="ovTime"></div>`;
    document.body.appendChild(ov);
    ov.querySelector(".ovX").onclick = stopOwnerVid;
    const t0 = Date.now(); let shown = -1;
    const draw = () => {
      if (!document.body.contains(ov)) return stopOwnerVid();
      const el = Date.now() - t0; if (el >= OV_LEN) return stopOwnerVid();
      const k = Math.min(scenes.length - 1, Math.floor(el / (OV_LEN / scenes.length)));
      if (k !== shown) {
        shown = k; const s = scenes[k](); ov.style.setProperty("--h", (hue + k * 45) % 360);
        const F = ov.querySelector(".ovFloat"); F.innerHTML = Array.from({ length: 14 }, (_, q) => `<span style="left:${Math.floor(rnd(100 + k * 20 + q) * 92)}%;animation-delay:${(rnd(300 + k * 20 + q) * 6).toFixed(2)}s;font-size:${28 + Math.floor(rnd(500 + q + k) * 40)}px">${s.em[q % s.em.length]}</span>`).join("");
        const T = ov.querySelector(".ovText"); T.classList.remove("in"); void T.offsetWidth; T.classList.add("in");
        ov.querySelector(".ovBig").textContent = s.big; ov.querySelector(".ovSmall").textContent = s.small;
        try { sfx.snap(); } catch {}
      }
      ov.querySelector(".ovBar i").style.width = (el / OV_LEN * 100).toFixed(2) + "%";
      const left = Math.ceil((OV_LEN - el) / 1000); ov.querySelector(".ovTime").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left · scene ${k + 1} of ${scenes.length}`;
    };
    draw(); ovTimer = setInterval(draw, 250);
    return "fx";
  }
  function stopOwnerVid() { if (ovTimer) { clearInterval(ovTimer); ovTimer = null; } const o = document.getElementById("ownerVid"); if (o) o.remove(); }
  ACT_RUN.ownerVid = a => playOwnerVid(a);
  {
    const big = (id, name, kind, gen, folder, n) => { if (!addLazy(id, name, kind, gen)) return; ACT[id].big = 1; if (n) ACT[id].n = n; if (folder) FOLDER_OF.set(id, folder); };
    const ADJ2 = ["Blood", "Toxic", "Shadow", "Ghost", "Lava", "Frozen", "Rotten", "Cursed", "Zombie", "Neon", "Void", "Bone", "Swamp", "Plague", "Inferno", "Nightmare", "Demon", "Haunted", "Rabid", "Mutant", "Screaming", "Hollow", "Skeletal", "Venom", "Grave"];
    const EATS = EAT_SP();
    const nice = nm => String(nm).replace(/\s+(cub|pup|puppy|kitten|calf|chick|joey|baby)$/i, "");
    const jump = j => j % 2 === 0
      ? (() => { const m = MONSTERS[(j >> 1) % MONSTERS.length], adj = ADJ2[Math.floor(j / (2 * MONSTERS.length)) % ADJ2.length], h = (j * 53) % 360; return { n: `${m.em} ${adj} ${m.name} (own scream #${j + 1})`, a: { troll: "monsterV", m: m.id, h, v: 1000 + j, adj } }; })()
      : (() => { const [sp, nm] = EATS[(j >> 1) % EATS.length], adj = ADJ2[Math.floor(j / (2 * EATS.length)) % ADJ2.length], h = (j * 41) % 360; return { n: `😱 ${adj} ${nice(nm)} eats them (own scream #${j + 1})`, a: { troll: "animalEat", sp, name: `${adj} ${nice(nm)}`, hue: h, v: j } }; })();
    // 👻 1,000 brand new jumpscares: 10 sections of 100, with new scary names never used before
    {
      const ADJ3 = ["Glitching", "Midnight", "Howling", "Rusty", "Crawling", "Melting", "Thunder", "Spider", "Creeping", "Fanged", "Burning", "Laughing", "Whispering", "Sewer", "Graveyard", "Moonlit", "Electric", "Slimy", "Cobweb", "Abyss", "Pumpkin", "Phantom", "Mirror", "Storm", "Crypt"];
      const jump3 = j => j % 2 === 0
        ? (() => { const m = MONSTERS[(j >> 1) % MONSTERS.length], adj = ADJ3[Math.floor(j / (2 * MONSTERS.length) + j * 7) % ADJ3.length], h = (j * 67 + 13) % 360; return { n: `${m.em} ${adj} ${m.name} (new scare #${j + 1})`, a: { troll: "monsterV", m: m.id, h, v: 777000 + j, adj } }; })()
        : (() => { const [sp, nm] = EATS[(j >> 1) % EATS.length], adj = ADJ3[Math.floor(j / (2 * EATS.length) + j * 11) % ADJ3.length], h = (j * 29 + 7) % 360; return { n: `😱 ${adj} ${nice(nm)} eats them (new scare #${j + 1})`, a: { troll: "animalEat", sp, name: `${adj} ${nice(nm)}`, hue: h, v: 777000 + j } }; })();
      for (let k = 0; k < 10; k++) big(`jn1k_${k}`, `👻 1,000 new jumpscares · part ${k + 1}`, "trollPack", () => Array.from({ length: 100 }, (_, i) => jump3(k * 100 + i)), "😈 Trolls", 100);
    }
    // 👹 10,000 jumpscares: 100 sections of 100
    for (let k = 0; k < 100; k++) big(`jz_${k}`, `👹 Mega jumpscares ${k + 1}`, "trollPack", () => Array.from({ length: 100 }, (_, i) => jump(k * 100 + i)), "😈 Trolls");
    // 😈 2,000 more troll sections
    const SC = SCREEN.filter(([id]) => id !== "blackout"), TRI = [];
    SC.forEach((a, i) => SC.slice(i + 1).forEach((b, j) => SC.slice(i + j + 2).forEach(c => TRI.push([a, b, c]))));
    const POOL = TROLLS.concat(COMBOS).filter(([id]) => !/^steal|message|^gift/.test(id));
    const TF = [
      ["😈 Troll party", "trollPack", (k, i) => { const [id, nm] = POOL[(k * 131 + i * 17) % POOL.length]; return { n: nm, a: { troll: id } }; }],
      ["🤪 Triple trouble", "trollPack", (k, i) => { const [a, b, c] = TRI[(k * 37 + i * 11) % TRI.length], st = STORMS[(k * 7 + i * 3) % STORMS.length]; return { n: `${a[1]} + ${b[1]} + ${c[1]} + ${st[0]} ${st[1]} storm`, a: { troll: `combo:${a[0]}+${b[0]}+${c[0]}+rain=${st[0]}` } }; }],
      ["👹 Scare pack", "trollPack", (k, i) => jump(10000 + k * 100 + i)],
      ["↪️ Spin & tilt", "tilt", (k, i) => { const d = Math.round((((i * 13 + k * 7) % 359) + 1) * (i % 2 ? -1 : 1)); return { n: `Tilt ${d > 0 ? "right" : "left"} ${Math.abs(d)}°`, a: { deg: d } }; }],
      ["🔍 Zoom chaos", "zoom", (k, i) => { const z = +(0.2 + ((i * 17 + k * 3) % 90) * 0.1).toFixed(1), o = ["center", "top left", "top right", "bottom left", "bottom right", "top", "bottom", "left", "right"][(i + k) % 9]; return { n: `Zoom ${z}× toward the ${o}`, a: { z, o } }; }],
      ["📳 Mega quakes", "shakes", (k, i) => { const amp = 2 + ((i * 7 + k) % 90), sp = +(0.02 + ((i * 3 + k) % 25) * 0.03).toFixed(2); return { n: `Shake ${amp}px every ${sp}s`, a: { amp, sp } }; }]
    ];
    for (let m = 0; m < 2000; m++) { const [nm, kind, g] = TF[m % TF.length], k = Math.floor(m / TF.length); big(`tq_${m}`, `${nm} ${k + 1}`, kind, () => Array.from({ length: 100 }, (_, i) => g(k, i)), "😈 Trolls"); }
    // ➕ 2,000 more sections in every other folder
    const F = (f, base) => { const r = FAM4[f](base); return [r[2], r[3]]; };
    const FOLDERS = [
      ["🔑 Login", [["🔑 Login bonus rain", 2], ["🔑 Login gift vault", 0], ["🔑 Login avatar drop", 1], ["🔑 Login sky", 5]]],
      ["🙋 Me & players", [["🙋 Player gift pack", 0], ["🙋 Player outfit pack", 1], ["🙋 Player pet swap", 8], ["🙋 Player message pack", 12]]],
      ["🌍 Everyone", [["🌍 Everyone coin rain", 2], ["🌍 Everyone fireworks", 4], ["🌍 Everyone colour takeover", 11], ["🌍 Everyone storm", 3]]],
      ["🎁 Give", [["🎁 Gift pack", 0], ["🎁 Outfit gift pack", 1]]],
      ["💎 VIP & vault gifts", [["💎 VIP vault", 0], ["💎 VIP outfit vault", 1]]],
      ["🔥 Admin abuse", "ab"],
      ["🌪️ Storms", [["🌪️ Storm wave", 3]]],
      ["🎨 Looks & swaps", [["🎨 Backpack swap pack", 7], ["🎨 Pet swap pack", 8], ["🎨 Keychain swap pack", 9], ["🎨 Filter pack", 10]]],
      ["🎧 Skies & DJ", [["🎧 Sky pack", 5], ["🎧 DJ pack", 6]]],
      ["🗣️ Messages", [["🗣️ Message pack", 12]]],
      ["🎉 Fun for players", [["🎉 Party fireworks", 4], ["🎉 Party colours", 11], ["🎉 Party coin rain", 2]]],
      ["✨ Effects & takeovers", [["✨ Takeover colours", 11], ["✨ Takeover fireworks", 4], ["✨ Takeover filters", 10]]]
    ];
    FOLDERS.forEach(([folder, fams], fi) => {
      for (let m = 0; m < 2000; m++) {
        const id = `f2_${fi}_${m}`;
        if (fams === "ab") { const AF = AB_FAM_REF, [nm, gen] = AF[m % AF.length], k = 100 + Math.floor(m / AF.length); big(id, `🔥 ${nm} abuse ${k + 1}`, "abuse", () => Array.from({ length: 100 }, (_, i) => gen(k, i)), folder); continue; }
        const [nm, f] = fams[m % fams.length], k = Math.floor(m / fams.length), base = 60000 + fi * 5000 + m, [kind, gen] = F(f, base);
        big(id, `${nm} ${k + 1}`, kind, gen, folder);
      }
    });
    // 💥 Giant sections (1,600 things each) and 🌟 Mega sections (700 things each)
    for (let m = 0; m < 2000; m++) { const f = m % FAM4.length, base = 200000 + m * 16, kind = FAM4[f](base)[2]; big(`mg2_${m}`, `${GIANT_N[f]} ${Math.floor(600 / FAM4.length) + Math.floor(m / FAM4.length) + 2}`, kind, () => { const out = []; for (let s2 = 0; s2 < 16; s2++) out.push(...FAM4[f](base + s2)[3]()); return out; }, "💥 Giant sections", 1600); }
    for (let m = 0; m < 2000; m++) { const f = (m * 5 + 3) % FAM4.length, base = 300000 + m * 7, kind = FAM4[f](base)[2]; big(`mx2_${m}`, `${GIANT_N[f].replace("Giant", "Mega")} ${Math.floor(1000 / FAM4.length) + Math.floor(m / FAM4.length) + 2}`, kind, () => { const out = []; for (let s2 = 0; s2 < 7; s2++) out.push(...FAM4[f](base + s2)[3]()); return out; }, "🌟 Mega sections", 700); }
    // 🚀 Every folder filled up to 8,000 sections; each new section has 8,000 things. Built the first time Admin opens, and each list only when opened.
    ADMIN_TOPUP = (countOf, GORD) => {
      // 20× bigger: 160,000 things in each new section. Only the 2 most recently opened lists are kept in memory.
      const EACH = 160000, TARGET = 8000;
      // A list of 160,000 that makes its items in small chunks only when they're looked at
      const vlist = VLIST;
      const bigX = (id, name, kind, C, chunk, folder, n) => {
        if (ACT[id]) return; const list = vlist(n, C, chunk);
        ACT[id] = { name, kind, all: kind === "abuse" || kind === "petRide", n, big: 1, list };
        ACTS2.push([id, name, list, kind]); FOLDER_OF.set(id, folder);
      };
      const FILL = {
        "🔑 Login": [[2, "🔑 Login coin storm"], [0, "🔑 Login treasure"], [1, "🔑 Login outfit drop"], [5, "🔑 Login sky show"]],
        "🙋 Me & players": [[0, "🙋 Player treasure"], [1, "🙋 Player outfit mega drop"], [8, "🙋 Player pet chaos"], [12, "🙋 Player shout-outs"]],
        "🌍 Everyone": [[2, "🌍 Everyone mega coin rain"], [4, "🌍 Everyone mega fireworks"], [11, "🌍 Everyone rainbow"], [3, "🌍 Everyone mega storm"]],
        "🎁 Give": [[0, "🎁 Mega gift pile"], [1, "🎁 Mega outfit pile"]],
        "💎 VIP & vault gifts": [[0, "💎 VIP mega vault"], [1, "💎 VIP outfit mega vault"]],
        "🌪️ Storms": [[3, "🌪️ Mega storm wave"]],
        "🎨 Looks & swaps": [[7, "🎨 Mega backpack swaps"], [8, "🎨 Mega pet swaps"], [9, "🎨 Mega keychain swaps"], [10, "🎨 Mega filters"]],
        "🎧 Skies & DJ": [[5, "🎧 Mega sky show"], [6, "🎧 Mega DJ set"]],
        "🗣️ Messages": [[12, "🗣️ Mega message pack"]],
        "🎉 Fun for players": [[4, "🎉 Mega party fireworks"], [11, "🎉 Mega party colours"], [2, "🎉 Mega party coins"]],
        "✨ Effects & takeovers": [[11, "✨ Mega takeover colours"], [4, "✨ Mega takeover fireworks"], [10, "✨ Mega takeover filters"]],
        "🛒 Admin shop": [[0, "🛒 Admin treasure vault"], [1, "🛒 Admin outfit vault"]],
        "💥 Giant sections": FAM4.map((_, f) => [f, GIANT_N[f].replace("Giant", "Ultra giant")]),
        "🌟 Mega sections": FAM4.map((_, f) => [f, GIANT_N[f].replace("Giant", "Super mega")])
      };
      let added = 0;
      GORD.forEach((folder, gi) => {
        let need = TARGET - countOf(folder);
        // 😈 6,000 brand new trolls first: 60 packs of 100
        if (folder === "😈 Trolls") for (let k = 0; k < 60 && need > 0; k++, need--) {
          const g = TF[k % 3][2];
          big(`nt6_${k}`, `😈 New troll pack ${k + 1}`, "trollPack", () => Array.from({ length: 100 }, (_, i) => g(5000 + k, i)), folder, 100); added++;
        }
        for (let m = 0; need > 0; m++, need--) {
          const id = `t8_${gi}_${m}`;
          if (folder === "😈 Trolls") { const [nm, kind, g] = TF[m % TF.length], k = 9000 + Math.floor(m / TF.length) * 1600; bigX(id, `${nm} mega ${Math.floor(m / TF.length) + 1}`, kind, 100, c => Array.from({ length: 100 }, (_, j) => g(k + c, j)), folder, EACH); }
          else if (folder === "🔥 Admin abuse") { const AF = AB_FAM_REF, [nm, gen] = AF[m % AF.length], k = 5000 + Math.floor(m / AF.length) * 230; bigX(id, `🔥 ${nm} mega abuse ${Math.floor(m / AF.length) + 1}`, "abuse", 700, c => Array.from({ length: 700 }, (_, j) => gen(k + c, j)), folder, EACH); }
          else { const fams = FILL[folder] || FAM4.map((_, f) => [f, GIANT_N[f]]), [f, nm] = fams[m % fams.length], base = 1e7 + gi * 1e7 + m * 4800, kind = FAM4[f](base)[2]; bigX(id, `${nm} ${Math.floor(m / fams.length) + 1}`, kind, 100, c => FAM4[f](base + c * 3)[3](), folder, EACH); }
          added++;
        }
      });
      return added;
    };
  }
  // ---- 🔑 Login folder: 499 login sections (plus "Join a player") ----
  {
    const HI_A = ["Welcome back", "Hello again", "Yay, you're here", "Good to see you", "You logged in", "Ready to pack", "Look who's back", "Hey superstar", "Welcome, packer", "The owner says hi"],
      HI_B = ["— have a great game!", "— your backpack missed you!", "— let's beat your best score!", "— the trips are waiting!", "— get packing!", "— you're on fire today!", "— don't forget to save!", "— check the new shop!", "— show off your pet!", "— good luck on the Top 100!"];
    const LGF = [
      k => [`lg_hi_${k}`, `🔑 Login welcome ${k + 1}`, "adminSays", () => Array.from({ length: 100 }, (_, i) => { const text = `${HI_A[(i + k) % 10]}! ${HI_B[(Math.floor(i / 10) + k * 3) % 10]}`; return { n: `"${text}"`, a: { text } }; })],
      k => [`lg_coin_${k}`, `🔑 Login bonus rain ${k + 1}`, "abuse", () => Array.from({ length: 100 }, (_, i) => { const em = COIN_EMS[(i + k) % COIN_EMS.length], v = CVALS[(i * 7 + k) % CVALS.length]; return { n: `${em} Login bonus rain · ${v.toLocaleString()} coins a catch`, a: { t: "coin", em, v } }; })],
      k => [`lg_sky_${k}`, `🔑 Login skies ${k + 1}`, "skyK", () => Array.from({ length: 100 }, (_, i) => SKY_LIST[(k * 389 + i * 97) % SKY_LIST.length]).map(x => ({ n: `Login sky: ${x.name}`, a: { scene: x.id } }))],
      k => [`lg_pet_${k}`, `🔑 Login pet gifts ${k + 1}`, "shopGift", () => { const l = CATS.pets.list.filter(x => !x.adminOnly); return Array.from({ length: 100 }, (_, i) => l[(k * 523 + i * 131) % l.length]).map(x => ({ n: `Login gift: ${x.name}`, a: { cat: "pets", id: x.id }, keep: 1 })); }],
      k => [`lg_gift_${k}`, `🔑 Login gift boxes ${k + 1}`, "shopGift", () => { const cs = Object.keys(CATS).filter(c => c !== "pets"); return Array.from({ length: 100 }, (_, i) => { const c = cs[(i + k) % cs.length], l = CATS[c].list.filter(x => !x.adminOnly && x.id !== "none"); const x = l[(k * 311 + i * 151) % l.length]; return { n: `Login gift: ${x.name}`, a: { cat: c, id: x.id }, keep: 1 }; }); }]
    ];
    let made = 0; for (let i = 0; made < 499; i++) { const [id, name, kind, gen] = LGF[i % LGF.length](Math.floor(i / LGF.length)); if (addLazy(id, name, kind, gen)) made++; }
    // 🛒 Admin shop sections
    const CAT_N = { pets: "pets", bags: "backpacks", styles: "patterns", charms: "keychains", effects: "win effects", titles: "titles", scenes: "backgrounds", music: "music", movers: "moving things" };
    ASHOPS.forEach((S, si) => { const id = `ash_${si}`; if (addLazy(id, S.name, "admShop", () => Array.from({ length: ASHOP_EACH }, (_, i) => ({ n: "", a: { cat: S.cat, id: `az~${S.cat}~${si}~${i}` } })))) ACT[id].n = ASHOP_EACH; });
  }
  ACT_RUN.petRide = a => { const it = find("pets", a.id); if (!it) return ""; owned.add(key("pets", it.id)); equip.pet = it.id; saveShop(); applyGear(); playSnd("chaching");
    fxText(`<div class="tp1">🏇 A gift from the owner</div><div class="tp2">You're riding a ${esc(it.name.replace(/^✦ /, ""))}! It's yours to keep.</div>`, 5000); return "gift"; };

  /* ---------------- 8 new things on the menu, for everyone ---------------- */
  const today = () => new Date().toISOString().slice(0, 10);
  const statN = k => LS.get("packit.stat." + k, 0), statAdd = (k, n = 1) => LS.set("packit.stat." + k, statN(k) + n);
  const FEATS = [["daily", "🎁 Daily reward"], ["spin", "🎡 Lucky spin"], ["quests", "📜 Daily quests"], ["trivia", "🧠 Daily trivia"], ["memory", "🃏 Memory match"], ["achieve", "🏅 Achievements"], ["stats", "📊 My stats"], ["trophy", "🏛️ Trophy room"]];
  let featNow = "daily", mem = null;
  const coinsFx = n => { giveCoins(n); playSnd("chaching"); toast(`+${n.toLocaleString()} coins!`); };
  function openFeat(id) { featNow = id; $("#featOv").hidden = false; renderFeat(); }
  const QUESTS = [["win", "Win {n} rounds", [2, 3, 5]], ["ai", "Play {n} VS AI battles", [1, 2]], ["trivia", "Answer the daily trivia", [1]], ["memory", "Finish {n} memory matches", [1, 2]], ["spin", "Spin the lucky wheel", [1]], ["shop", "Buy {n} things in the shop", [1, 2]]];
  function questsToday() {
    let q = LS.get("packit.quests", null);
    if (!q || q.day !== today()) { const R = E.rng(+today().replace(/-/g, "")), pool = QUESTS.slice().sort(() => R() - 0.5).slice(0, 3);
      q = { day: today(), list: pool.map(([id, t, ns]) => { const n = ns[Math.floor(R() * ns.length)]; return { id, t: t.replace("{n}", n).replace(/^(\w+ ?\w*) 1 (.*?)s\b/, "$1 1 $2"), n, start: statN(id), done: false }; }) }; LS.set("packit.quests", q); }
    return q;
  }
  const ACHS = [["win", "Win {n} rounds", [1, 5, 10, 25, 50, 100, 250, 500]], ["ai", "Play {n} VS AI battles", [1, 5, 20, 50]], ["memory", "Finish {n} memory matches", [1, 5, 20]], ["spin", "Do {n} wheel spins", [1, 10, 50]], ["shop", "Buy {n} shop things", [1, 10, 50, 200]], ["daily", "Claim {n} daily rewards", [1, 7, 30]], ["trivia", "Do {n} daily trivias", [1, 7, 30]]];
  const achList = () => ACHS.flatMap(([id, t, ns]) => ns.map((n, i) => ({ key: id + n, id, t: t.replace("{n}", n).replace(/^(\w+) 1 (.*?)s\b/, "$1 1 $2"), n, r: 100 * (i + 1) * (i + 1) })));
  function renderFeat() {
    const b = $("#featBody"), claimed = LS.get("packit.achClaimed", []);
    $("#featTabs").innerHTML = FEATS.map(([id, n]) => `<button class="btn chip${id === featNow ? " on" : ""}" data-feat="${id}">${n}</button>`).join("");
    if (featNow === "daily") {
      const d = LS.get("packit.daily", { last: "", streak: 0 }), can = d.last !== today(), yest = new Date(Date.now() - 864e5).toISOString().slice(0, 10), streak = can ? (d.last === yest ? d.streak + 1 : 1) : d.streak, prize = Math.min(7, streak) * 150;
      b.innerHTML = `<div class="featBig">🎁</div><p>Come back every day. Your streak makes the reward bigger, up to day 7.</p><div class="dayRow">${[1, 2, 3, 4, 5, 6, 7].map(n => `<span class="${n <= (can ? streak - 1 : streak) ? "got" : ""}${n === streak && can ? " now" : ""}">Day ${n}<b>${(n * 150).toLocaleString()}</b></span>`).join("")}</div>
        <button class="btn pri big" id="dailyGo" ${can ? "" : "disabled"}>${can ? `Claim ${prize.toLocaleString()} coins` : "Come back tomorrow!"}</button>`;
    } else if (featNow === "spin") {
      const next = LS.get("packit.spinAt", 0), wait = next - Date.now();
      b.innerHTML = `<div class="featBig spinW" id="spinW">🎡</div><p>Spin for free every 4 hours.</p><p id="spinOut" class="featOut"></p><button class="btn pri big" id="spinGo" ${wait > 0 ? "disabled" : ""}>${wait > 0 ? `Next spin in ${Math.ceil(wait / 6e4)} min` : "Spin!"}</button>`;
    } else if (featNow === "quests") {
      const q = questsToday();
      b.innerHTML = `<p>3 new quests every day. Each one gives 300 coins.</p><ul class="alist">${q.list.map((x, i) => { const have = Math.min(x.n, statN(x.id) - x.start); return `<li><span class="bname">${x.t}<br><small class="muted">${have} / ${x.n}</small></span>${x.done ? "✅ Done" : `<button class="btn pri" data-quest="${i}" ${have >= x.n ? "" : "disabled"}>Claim 300</button>`}</li>`; }).join("")}</ul>`;
    } else if (featNow === "trivia") {
      const t = LS.get("packit.trivia", { day: "", i: 0, right: 0 });
      if (t.day !== today()) { t.day = today(); t.i = 0; t.right = 0; LS.set("packit.trivia", t); }
      if (t.i >= 5) { b.innerHTML = `<div class="featBig">🧠</div><p>You got ${t.right} of 5 today. New questions tomorrow!</p>`; return; }
      const R = E.rng(+today().replace(/-/g, "") * 7 + t.i), cat = QUIZ[Math.floor(R() * QUIZ.length)][0], q = makeQ(cat, R);
      b.innerHTML = `<p>5 questions a day. 50 coins for each right answer. Question ${t.i + 1} of 5.</p><h3 class="featQ">${esc(q.q)}</h3><div class="quizGrid">${q.opts.map(o => `<button class="qcard" data-triv="${esc(o)}" data-ok="${o === q.a ? 1 : 0}"><b>${esc(o)}</b></button>`).join("")}</div>`;
    } else if (featNow === "memory") {
      if (!mem) { const ems = ["🎒", "🧢", "🕶️", "🧴", "📷", "🎧", "🧦", "🍫"].sort(() => Math.random() - 0.5); mem = { cards: [...ems, ...ems].sort(() => Math.random() - 0.5), open: [], done: [], flips: 0 }; }
      b.innerHTML = `<p>Find all 8 pairs. Fewer flips means more coins.</p><div class="memGrid">${mem.cards.map((e, i) => `<button class="memC${mem.open.includes(i) || mem.done.includes(i) ? " up" : ""}" data-mem="${i}">${mem.open.includes(i) || mem.done.includes(i) ? e : "?"}</button>`).join("")}</div><p class="muted">Flips: ${mem.flips}</p>`;
    } else if (featNow === "achieve") {
      b.innerHTML = `<ul class="alist">${achList().map(a => { const have = statN(a.id), got = claimed.includes(a.key); return `<li><span class="bname">${have >= a.n ? "🏅" : "🔒"} ${a.t}<br><small class="muted">${Math.min(have, a.n)} / ${a.n}</small></span>${got ? "✅" : `<button class="btn pri" data-ach="${a.key}" ${have >= a.n ? "" : "disabled"}>${a.r.toLocaleString()} coins</button>`}</li>`; }).join("")}</ul>`;
    } else if (featNow === "stats") {
      const rows = [["🎖️ Rank", myRankN() > RANK_TOP ? "👑 Owner" : `${rankLabel(myRankN())} (${myRankN()} of ${RANK_TOP})`], ["🏆 Points", bestScore().toLocaleString()], ["🪙 Coins", coins.toLocaleString()], ["✅ Rounds won", statN("win").toLocaleString()], ["🔁 Best round", LS.get("packit.bestRound", 0)], ["🛍️ Things owned", owned.size.toLocaleString()], ["👥 Friends", friends.length], ["🤖 VS AI battles", statN("ai")], ["🃏 Memory matches", statN("memory")], ["🎡 Spins", statN("spin")], ["🎁 Daily rewards", statN("daily")], ["🧠 Trivia days", statN("trivia")]];
      b.innerHTML = `<div class="statGrid">${rows.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join("")}</div>`;
    } else {
      const per = Object.entries(CATS).map(([cat, c]) => [c.tab, [...owned].filter(k => k.startsWith(cat + ":")).length, c.list.length]);
      b.innerHTML = `<p>Everything you own, shelf by shelf.</p><ul class="alist">${per.map(([n, have, all]) => `<li><span class="bname">${n}<br><small class="muted">${have.toLocaleString()} owned</small></span><i class="bar" style="--p:${Math.min(100, have / Math.max(1, all) * 100 * 50)}%"></i></li>`).join("")}</ul>`;
    }
  }
  $("#featOv").addEventListener("click", e => {
    if (e.target.id === "featOv" || e.target.closest("#featClose")) { $("#featOv").hidden = true; return; }
    const f = e.target.closest("[data-feat]"); if (f) return openFeat(f.dataset.feat);
    if (e.target.id === "dailyGo") { const d = LS.get("packit.daily", { last: "", streak: 0 }), yest = new Date(Date.now() - 864e5).toISOString().slice(0, 10), streak = d.last === yest ? d.streak + 1 : 1; LS.set("packit.daily", { last: today(), streak }); statAdd("daily"); coinsFx(Math.min(7, streak) * 150); return renderFeat(); }
    if (e.target.id === "spinGo") { const P = [50, 100, 150, 250, 400, 600, 1000, 2500], v = P[Math.floor(Math.random() * Math.random() * P.length)]; LS.set("packit.spinAt", Date.now() + 4 * 36e5); statAdd("spin"); $("#spinW").classList.add("go"); e.target.disabled = true; setTimeout(() => { $("#spinOut").textContent = `You won ${v.toLocaleString()} coins!`; coinsFx(v); }, 1600); return; }
    const qb = e.target.closest("[data-quest]"); if (qb) { const q = questsToday(); q.list[+qb.dataset.quest].done = true; LS.set("packit.quests", q); coinsFx(300); return renderFeat(); }
    const tv = e.target.closest("[data-triv]"); if (tv) { const t = LS.get("packit.trivia", {}), ok = tv.dataset.ok === "1"; tv.classList.add(ok ? "good" : "bad"); t.i++; if (ok) { t.right++; coinsFx(50); } else sfx.hint && sfx.hint(); if (t.i >= 5) statAdd("trivia"); LS.set("packit.trivia", t); setTimeout(renderFeat, 700); return; }
    const mc = e.target.closest("[data-mem]"); if (mc && mem) { const i = +mc.dataset.mem; if (mem.open.includes(i) || mem.done.includes(i) || mem.open.length >= 2) return; mem.open.push(i); mem.flips++; renderFeat();
      if (mem.open.length === 2) { const [a, c] = mem.open; setTimeout(() => { if (mem.cards[a] === mem.cards[c]) { mem.done.push(a, c); playSnd("pop"); } mem.open = []; if (mem.done.length === 16) { const r = Math.max(50, 400 - (mem.flips - 16) * 10); statAdd("memory"); coinsFx(r); toast(`🃏 All pairs in ${mem.flips} flips!`); mem = null; } renderFeat(); }, 650); } return; }
    const ab = e.target.closest("[data-ach]"); if (ab) { const a = achList().find(x => x.key === ab.dataset.ach), c = LS.get("packit.achClaimed", []); if (a && !c.includes(a.key)) { c.push(a.key); LS.set("packit.achClaimed", c); coinsFx(a.r); } return renderFeat(); }
  });
  document.querySelectorAll("[data-openfeat]").forEach(b => (b.onclick = () => openFeat(b.dataset.openfeat)));
  /* ---------------- 🎒 Inventory: everything you own ---------------- */
  let invTab = "all", invQ = "", invShow = 120;
  const slotOff = sl => sl === "bag" ? "0-0" : sl === "effect" ? "classic" : ["scene", "music", "mover"].includes(sl) ? "none" : "";
  function invRows() {
    const rows = [];
    Object.entries(CATS).forEach(([cat, c]) => { if (invTab !== "all" && invTab !== cat) return; c.list.forEach(it => { if (it.id !== "none" && it.id !== "0-0" && it.id !== DEFAULT_EQUIP[c.slot] && it.price > 0 && owned.has(key(cat, it.id))) rows.push({ kind: "shop", cat, it }); });
      if (cat !== "boosts") [...owned].forEach(k => { if (k.startsWith(`${cat}:vip~`) || k.startsWith(`${cat}:xv~`) || k.startsWith(`${cat}:ax~`) || k.startsWith(`ax~${cat}~`) || k.startsWith(`${cat}:az~`) || k.startsWith(`az~${cat}~`)) { const it = find(cat, k.slice(cat.length + 1)); if (it) rows.push({ kind: "shop", cat, it }); } }); });
    if (invTab === "all" || invTab === "avatar") [...avOwned].forEach(k => { const [part, id] = k.split(":"), it = A.PARTS[part] && A.PARTS[part].list.find(x => x.id === id); if (it) rows.push({ kind: "av", part, it }); });
    if (invTab === "all" || invTab === "power") BOOSTS.forEach(b => { if (inv[b.id] > 0) rows.push({ kind: "boost", it: b, n: inv[b.id] }); });
    return rows.filter(r => !invQ || r.it.name.toLowerCase().includes(invQ));
  }
  function renderInv() {
    const rows = invRows(), tabs = [["all", "🎒 Everything"], ...Object.entries(CATS).map(([cat, c]) => [cat, c.tab]), ["avatar", "👕 Avatar"], ["power", "⚡ Power-ups"]];
    $("#invTabs").innerHTML = tabs.map(([id, n]) => `<button class="btn chip${id === invTab ? " on" : ""}" data-invtab="${id}">${n}</button>`).join("");
    $("#invCount").textContent = `${rows.length.toLocaleString()} thing${rows.length === 1 ? "" : "s"}`;
    $("#invGrid").innerHTML = rows.slice(0, invShow).map(r => {
      if (r.kind === "shop") { const slot = CATS[r.cat].slot, on = equip[slot] === r.it.id;
        return `<div class="invCard${on ? " on" : ""}">${shopPreview(r.cat, r.it)}<b>${esc(r.it.name)}</b><small>${CATS[r.cat].tab}</small>${on ? `<button class="btn" data-invoff="${r.cat}">Take off</button>` : `<button class="btn pri" data-invuse="${r.cat}|${esc(r.it.id)}">${r.cat === "pets" ? (PackPets.canRide(petSp(r.it)) ? "🏇 Ride" : "🐾 Take along") : "Use"}</button>`}</div>`; }
      if (r.kind === "av") { const on = profile && profile.avatar && profile.avatar[r.part] === r.it.id;
        return `<div class="invCard${on ? " on" : ""}"><div class="invAv">${thumb({ ...(profile ? profile.avatar : A.DEFAULT), [r.part]: r.it.id }, r.part)}</div><b>${esc(r.it.name)}</b><small>${A.PARTS[r.part].name}</small>${on ? `<button class="btn" disabled>Wearing</button>` : `<button class="btn pri" data-invwear="${r.part}|${esc(r.it.id)}">Wear</button>`}</div>`; }
      return `<div class="invCard"><div class="emo"><span>${r.it.em || "⚡"}</span></div><b>${esc(r.it.name)}</b><small>× ${r.n.toLocaleString()}</small><button class="btn" disabled>Use in a round</button></div>`;
    }).join("") + (rows.length > invShow ? `<button class="btn wmore" data-invmore="1">Show more (${(rows.length - invShow).toLocaleString()} left)</button>` : "") || `<p class="muted">Nothing here yet. Things you buy or get as gifts show up here.</p>`;
  }
  function openInv() { invShow = 120; $("#invOv").hidden = false; renderInv(); }
  $("#invOv").addEventListener("click", e => {
    if (e.target.id === "invOv" || e.target.closest("#invClose")) { $("#invOv").hidden = true; return; }
    const t = e.target.closest("[data-invtab]"); if (t) { invTab = t.dataset.invtab; invShow = 120; return renderInv(); }
    if (e.target.closest("[data-invmore]")) { invShow += 120; return renderInv(); }
    const u = e.target.closest("[data-invuse]"); if (u) { const [cat, id] = u.dataset.invuse.split("|"); equip[CATS[cat].slot] = id; saveShop(); applyGear(); sfx.pick(); toast(cat === "pets" ? "Your pet is with you now. Look at your avatar!" : "Equipped!"); return renderInv(); }
    const o = e.target.closest("[data-invoff]"); if (o) { const sl = CATS[o.dataset.invoff].slot; equip[sl] = slotOff(sl); saveShop(); applyGear(); return renderInv(); }
    const w = e.target.closest("[data-invwear]"); if (w && profile) { const [part, id] = w.dataset.invwear.split("|"); profile.avatar = { ...profile.avatar, [part]: id }; saveProfile(); renderProfile(); postScore(true); sfx.pick(); return renderInv(); }
  });
  $("#invQ").addEventListener("input", e => { invQ = e.target.value.trim().toLowerCase(); invShow = 120; renderInv(); });
  document.querySelectorAll("[data-openinv]").forEach(b => (b.onclick = openInv));

  /* ---------------- 👥 People: find players by type ---------------- */
  const ROLES = [["student", "🎒 Student"], ["gamer", "🎮 Gamer"], ["youtuber", "📹 YouTuber or streamer"], ["company", "💼 Works at a company"], ["artist", "🎨 Artist"], ["music", "🎵 Musician"], ["sport", "⚽ Sporty"], ["maker", "🛠️ Builder or maker"], ["other", "✨ Something else"]];
  let peopleType = "youtubers", peopleQ = "";
  const PEOPLE_TYPES = () => [["youtubers", "⭐ YouTubers (you marked)", p => creators.has(p.id) || p.role === "youtuber"], ...ROLES.map(([r, n]) => [r, n, p => p.role === r]), ["admins", "🛡️ Admins", p => admins.has(p.id)], ["vips", "💎 VIPs", p => vips.has(p.id)],
    ["top", "🏆 Top 10", p => players.slice().sort((a, b) => (b.best || 0) - (a.best || 0)).slice(0, 10).some(x => x.id === p.id)], ["today", "🕒 Played today", p => Date.now() - (p.at || 0) < 864e5], ["new", "🆕 Newest 20", p => players.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 20).some(x => x.id === p.id)], ["friends", "👥 My friends", p => friends.some(f => f.id === p.id)], ["all", "🌍 Everyone", () => true]];
  const SYN = [["singer", "sing", "music", "musician", "band", "rapper", "rap", "song", "dj", "pop star", "popstar"], ["youtuber", "youtube", "streamer", "stream", "creator", "tiktok", "twitch", "influencer", "vlogger"], ["company", "business", "works at", "boss", "ceo", "office", "job", "work"],
    ["athlete", "sport", "football", "soccer", "basketball", "footy", "cricket", "tennis", "swimmer", "runner"], ["artist", "art", "draw", "painter", "designer"], ["gamer", "games", "gaming", "esports"], ["actor", "actress", "acting", "movie", "film", "tv"], ["dancer", "dance"], ["chef", "cook", "baker"], ["coder", "programmer", "developer", "code"], ["student", "school", "kid", "uni"], ["builder", "maker", "engineer"]];
  function personMatches(p, q) {
    q = q.trim().toLowerCase(); if (!q) return true;
    const text = [p.name, p.does || "", (ROLES.find(r => r[0] === p.role) || ["", ""])[1], p.role || "", creators.has(p.id) ? "youtuber creator" : ""].join(" ").toLowerCase();
    if (text.includes(q)) return true;
    const g = SYN.find(list => list.some(w => w.startsWith(q) || q.startsWith(w)));
    return !!g && g.some(w => text.includes(w));
  }
  function peopleHtml() {
    const types = PEOPLE_TYPES(), cur = types.find(t => t[0] === peopleType) || types[0];
    const list = players.filter(p => p.id !== uid && (peopleQ ? personMatches(p, peopleQ) : cur[2](p)));
    return `<div class="collRow">${["singer", "YouTuber", "company", "athlete", "artist", "gamer", "actor", "dancer", "chef", "coder"].map(w => `<button class="btn chip" data-pq="${w}">🔎 ${w}</button>`).join("")}</div><p class="muted">Search for anything, or pick a type of person. Players choose what they are (like "Works at a company") on their profile; YouTubers are the ones you marked or who picked YouTuber.</p>
      <div class="collRow">${types.map(([id, n, f]) => `<button class="btn chip${id === peopleType ? " on" : ""}" data-ptype="${id}">${n} <small>${players.filter(p => p.id !== uid && f(p)).length}</small></button>`).join("")}</div>
      <input id="peopleQ" class="ain" type="search" placeholder="Search anything: singer, YouTuber, a company, footballer…" value="${esc(peopleQ)}" style="width:100%;margin:8px 0">
      <ul class="alist">${list.slice(0, 300).map(p => `<li><span class="bav">${A.draw(p.avatar)}</span><span class="bname">${esc(String(p.name).slice(0, 16))}<br><small class="muted">${esc((ROLES.find(r => r[0] === p.role) || ["", ""])[1])}${p.does ? " · " + esc(String(p.does).slice(0, 40)) : ""}${creators.has(p.id) ? " · ⭐ YouTuber" : ""}</small></span><small>${(+p.best || 0).toLocaleString()} pts</small><button class="btn pri" data-pick="${esc(p.id)}">Give to</button><button class="btn" data-ctlgo="${esc(p.id)}">Control</button></li>`).join("") || `<li class="muted">${db ? "Nobody of this type yet." : "Players show up at the online version (coming soon)."}</li>`}</ul>`;
  }
  let abuseMult = 1, abuseMultUntil = 0, abuseHints = 0, abuseHintsUntil = 0;
  const fmtLeft = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function abuseHud(text) { const el = document.createElement("div"); el.className = "abuseHud"; el.innerHTML = text; layer().appendChild(el); return el; }
  function ensureGemDefs() { if (!document.getElementById("gdD")) document.body.insertAdjacentHTML("afterbegin", GEM_DEFS); }
  // Things fall for 3 minutes; tap them to collect. Each event has its own cap.
  // Falling admin abuse: you go to the home screen and catch what falls with a bucket.
  function catchRain({ label, make, onCatch, cap, unit, sp = 1 }) {
    if (!(battle && battle.phase === "play")) { document.querySelectorAll(".overlay").forEach(o => { if (o.id !== "vsOv") o.hidden = true; }); show("menu"); }
    const end = Date.now() + ABUSE_MS, box = document.createElement("div"); box.className = "catchBox bucketMode"; layer().appendChild(box);
    const pad = document.createElement("div"); pad.className = "catchPad"; box.appendChild(pad);
    const bucket = document.createElement("div"); bucket.className = "bucket"; bucket.innerHTML = "🪣"; box.appendChild(bucket);
    let got = 0, bx = innerWidth / 2, done = false, raf = 0;
    const place = () => { bx = Math.max(40, Math.min(innerWidth - 40, bx)); bucket.style.left = bx + "px"; }; place();
    const mv = e => { bx = e.clientX; place(); };
    const keys = e => { if (e.key === "ArrowLeft" || e.key === "a") { bx -= 45; place(); e.preventDefault(); } if (e.key === "ArrowRight" || e.key === "d") { bx += 45; place(); e.preventDefault(); } };
    pad.addEventListener("pointermove", mv); pad.addEventListener("pointerdown", mv); addEventListener("keydown", keys);
    const hud = abuseHud("");
    const draw = () => { hud.innerHTML = `<b>${label}</b><span>${fmtLeft(end - Date.now())} left · move the 🪣 bucket to catch them (mouse, finger or ← →)</span><span>You caught <b>${got.toLocaleString()}</b> / ${cap.toLocaleString()} ${unit}${got >= cap ? " · max reached!" : ""}</span><button class="btn" type="button" data-stopcatch="1">Stop catching</button>`; };
    draw();
    const hit = b => {
      if (b.dataset.hit) return; b.dataset.hit = 1;
      const left = cap - got, amt = left > 0 ? onCatch(left) : 0;
      const pop = document.createElement("span"); pop.className = "catchPop"; pop.textContent = amt ? `+${typeof amt === "number" ? amt.toLocaleString() : amt}` : "MAX"; pop.style.left = bx + "px"; pop.style.top = (innerHeight - 150) + "px"; box.appendChild(pop); setTimeout(() => pop.remove(), 900);
      if (amt) { got += typeof amt === "number" ? amt : 1; playSnd("coin"); renderCoins(); }
      bucket.classList.remove("gulp"); void bucket.offsetWidth; bucket.classList.add("gulp");
      b.remove(); draw();
    };
    const loop = () => {
      if (done) return;
      const br = bucket.getBoundingClientRect();
      box.querySelectorAll(".catchIt").forEach(b => { const r = b.getBoundingClientRect(); if (r.bottom >= br.top + 14 && r.top <= br.bottom - 10 && r.right >= br.left + 8 && r.left <= br.right - 8) hit(b); });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const spawn = setInterval(() => {
      if (box.querySelectorAll(".catchIt").length > 18) return;
      const b = document.createElement("div"); b.className = "catchIt";
      b.innerHTML = make(); b.style.left = (3 + Math.random() * 88) + "%"; b.style.animationDuration = ((4 + Math.random() * 3) * sp).toFixed(2) + "s";
      b.onanimationend = () => b.remove();
      box.appendChild(b);
    }, Math.round(420 * sp));
    const tick = setInterval(draw, 1000);
    const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); clearInterval(spawn); clearInterval(tick); removeEventListener("keydown", keys); pad.remove(); bucket.remove(); box.querySelectorAll(".catchIt").forEach(b => b.remove()); hud.innerHTML = `<b>${label}</b><span>Finished! You caught ${got.toLocaleString()} ${unit}.</span>`; setTimeout(() => { hud.remove(); box.remove(); }, 4000); saveShop(); };
    hud.addEventListener("click", e => { if (e.target.closest("[data-stopcatch]")) finish(); });
    setTimeout(finish, ABUSE_MS);
  }
  // ---- New kinds of admin abuse that are not rain ----
  function tapGame({ label, make, anim, cap, v, every = 600, life = 4 }) {
    const end = Date.now() + 90000, box = document.createElement("div"); box.className = "catchBox"; layer().appendChild(box);
    let got = 0; const hud = abuseHud("");
    const draw = () => { hud.innerHTML = `<b>${label}</b><span>${fmtLeft(end - Date.now())} left · tap them fast!</span><span>You got <b>${got.toLocaleString()}</b> / ${cap.toLocaleString()} coins</span>`; }; draw();
    const spawn = setInterval(() => {
      if (box.childElementCount > 14) return;
      const b = document.createElement("button"); b.type = "button"; b.className = `tapIt ${anim}`; b.innerHTML = make();
      if (anim === "tapZoom") b.style.top = (10 + Math.random() * 70) + "%"; else b.style.left = (4 + Math.random() * 86) + "%";
      if (anim === "tapPop" || anim === "tapDrift") b.style.top = (14 + Math.random() * 68) + "%";
      b.style.animationDuration = (life * (0.8 + Math.random() * 0.5)).toFixed(2) + "s";
      b.onanimationend = () => b.remove();
      b.onpointerdown = e => { e.preventDefault(); if (b.dataset.hit) return; b.dataset.hit = 1; const amt = Math.min(v, cap - got); if (amt > 0) { giveCoins(amt); got += amt; playSnd("coin"); } const pop = document.createElement("span"); pop.className = "catchPop"; pop.textContent = amt > 0 ? `+${amt.toLocaleString()}` : "MAX"; pop.style.left = b.getBoundingClientRect().left + "px"; pop.style.top = b.getBoundingClientRect().top + "px"; box.appendChild(pop); setTimeout(() => pop.remove(), 900); b.classList.add("tapGone"); setTimeout(() => b.remove(), 250); draw(); };
      box.appendChild(b);
    }, every);
    const tick = setInterval(draw, 1000);
    setTimeout(() => { clearInterval(spawn); clearInterval(tick); hud.innerHTML = `<b>${label}</b><span>Finished! You got ${got.toLocaleString()} coins.</span>`; setTimeout(() => { hud.remove(); box.remove(); }, 4000); saveShop(); }, 90000);
    return "fx";
  }
  function runAbuse3(a) {
    const t = a.t, v = a.v || 1000, cap = Math.min(ABUSE_CAP, v * 60);
    if (t === "balloon") return tapGame({ label: `🎈 Balloon pop · ${v.toLocaleString()} coins a pop`, make: () => `<span style="filter:hue-rotate(${Math.random() * 360 | 0}deg)">${a.em || "🎈"}</span>`, anim: "tapRise", cap, v });
    if (t === "bubble") return tapGame({ label: `🫧 Bubble pop · ${v.toLocaleString()} coins a bubble`, make: () => `<span>${a.em || "🫧"}</span>`, anim: "tapDrift", cap, v, every: 450, life: 5 });
    if (t === "mole") return tapGame({ label: `🐹 Whack-a-coin · ${v.toLocaleString()} coins a whack`, make: () => `<span>${a.em || "🐹"}</span>`, anim: "tapPop", cap, v, every: 520, life: 1.6 });
    if (t === "star") return tapGame({ label: `🌠 Shooting stars · ${v.toLocaleString()} coins a star`, make: () => `<span>${a.em || "🌠"}</span>`, anim: "tapZoom", cap, v, every: 700, life: 2.6 });
    if (t === "pinata") {
      const need = 25, el = document.createElement("button"); el.type = "button"; el.className = "bigPresent pinata"; let hits = 0;
      el.innerHTML = `<span>${a.em || "🪅"}</span><small>Smash it! 0 / ${need}</small>`; layer().appendChild(el); sfx.win();
      const gone = setTimeout(() => el.remove(), 90000);
      el.onpointerdown = e => { e.preventDefault(); hits++; playSnd("coin"); el.classList.remove("hitShake"); void el.offsetWidth; el.classList.add("hitShake"); el.querySelector("small").textContent = `Smash it! ${hits} / ${need}`;
        if (hits >= need) { clearTimeout(gone); el.remove(); const n = giveCoins(Math.min(v * 20, ABUSE_CAP)); emojiRain("🍬", 5000, 40); burst({ cols: ABPALS[0][1], motion: "blast", shape: "o", price: EX }); fxText(`<div class="tp1">🪅 The piñata burst!</div><div class="tp2">+${n.toLocaleString()} coins</div>`, 4000); } };
      return "fx";
    }
    if (t === "chests") {
      const prizes = [v * 20, v * 4, v].map(x => Math.min(x, ABUSE_CAP)).sort(() => Math.random() - 0.5);
      const el = fxText(`<div class="tp1">🧰 Pick a treasure chest!</div><div class="tp2">One has a huge prize from the owner</div><div class="chestRow">${prizes.map((p, i) => `<button class="btn chestBtn" type="button" data-chest="${i}">🧰</button>`).join("")}</div>`, 60000);
      el.querySelectorAll("[data-chest]").forEach(b => (b.onclick = () => { const p = prizes[+b.dataset.chest]; giveCoins(p); playSnd("coin"); el.querySelector(".chestRow").innerHTML = prizes.map((x, i) => `<span class="chestOpen${i === +b.dataset.chest ? " mine" : ""}">💰<small>${x.toLocaleString()}</small></span>`).join(""); el.querySelector(".tp2").textContent = `You got ${p.toLocaleString()} coins!`; setTimeout(() => el.remove(), 3500); }));
      return "fx";
    }
    if (t === "race") {
      const per = Math.max(1, Math.round(v / 10)), el = fxText(`<div class="tp1">👆 Tap race!</div><div class="tp2">Tap as fast as you can for 10 seconds · ${per.toLocaleString()} coins a tap</div><button class="btn pri bigTap" type="button">TAP!</button><div class="raceN">0 taps</div>`, 60000);
      let n = 0, on = false, stop = false; const btn = el.querySelector(".bigTap");
      btn.onpointerdown = e => { e.preventDefault(); if (stop) return; if (!on) { on = true; setTimeout(() => { stop = true; const c = giveCoins(Math.min(n * per, ABUSE_CAP)); btn.textContent = "Done!"; el.querySelector(".raceN").textContent = `${n} taps · +${c.toLocaleString()} coins`; sfx.win(); setTimeout(() => el.remove(), 3500); }, 10000); } n++; playSnd("coin"); el.querySelector(".raceN").textContent = `${n} taps`; };
      return "fx";
    }
    if (t === "golden") {
      const el = document.createElement("button"); el.type = "button"; el.className = "goldenRun"; el.innerHTML = a.em || "🪙"; layer().appendChild(el);
      let x = 50, y = 50, dx = 0.9, dy = 0.7; const mv = setInterval(() => { x += dx; y += dy; if (x < 3 || x > 92) dx = -dx; if (y < 8 || y > 88) dy = -dy; el.style.left = x + "%"; el.style.top = y + "%"; }, 30);
      const hud = abuseHud(`<b>🏃 Catch the golden thing!</b><span>Tap it before it escapes · ${Math.min(v * 30, ABUSE_CAP).toLocaleString()} coins</span>`);
      const end = () => { clearInterval(mv); el.remove(); setTimeout(() => hud.remove(), 3000); };
      const gone = setTimeout(() => { hud.innerHTML = "<b>🏃 It got away!</b>"; end(); }, 30000);
      el.onpointerdown = e => { e.preventDefault(); clearTimeout(gone); const c = giveCoins(Math.min(v * 30, ABUSE_CAP)); hud.innerHTML = `<b>🎉 You caught it!</b><span>+${c.toLocaleString()} coins</span>`; burst({ cols: ABPALS[0][1], motion: "blast", shape: "o", price: EX }); end(); };
      return "fx";
    }
    return "";
  }

  function timerHud(label, ms, done) { const end = Date.now() + ms, h = abuseHud(""); const d = () => (h.innerHTML = `<b>${label}</b><span>${fmtLeft(end - Date.now())} left</span>`); d(); const iv = setInterval(d, 1000); setTimeout(() => { clearInterval(iv); h.remove(); done && done(); }, ms); }
  const giveCoins = n => { coins += n; saveShop(); renderCoins(); return n; };
  const randomUnowned = (cat, coll) => { const l = CATS[cat].list.filter(x => (x.t || "") === coll && x.id !== "none" && x.price < EX && !owned.has(key(cat, x.id))); return l[Math.floor(Math.random() * l.length)]; };
  function runAbuse(a) {
    const t = a.t;
    if (["balloon", "bubble", "mole", "star", "pinata", "chests", "race", "golden"].includes(t)) { popup(`<div class="tp1">🔥 ADMIN ABUSE</div><div class="tp2">Spawned by the owner for everyone playing!</div>`, 2600).classList.add("vipPop"); return runAbuse3(a); }
    popup(`<div class="tp1">🔥 ADMIN ABUSE</div><div class="tp2">Spawned by the owner for everyone playing!</div>`, 2600).classList.add("vipPop");
    sfx.win();
    if (t === "coin") return catchRain({ label: `${a.em} ${a.v.toLocaleString()}-coin rain from the owner`, make: () => `<span>${a.em}</span>`, onCatch: left => giveCoins(Math.min(a.v, left)), cap: ABUSE_CAP, unit: "coins" });
    if (t === "gem") { ensureGemDefs(); return catchRain({ label: `💎 Gem storm from the owner · ${a.v.toLocaleString()} coins a catch`, make: () => gemSvg(a.k, 46), onCatch: left => giveCoins(Math.min(a.v, left)), cap: ABUSE_CAP, unit: "coins" }); }
    if (t === "hint") return catchRain({ label: "💡 Hint rain from the owner", make: () => `<span>💡</span>`, onCatch: left => { const n = Math.min(a.v, left); inv.hint = (inv.hint || 0) + n; saveShop(); return n; }, cap: 100, unit: "hints", sp: a.sp });
    if (t === "boost") { const b = BOOSTS.find(x => x.id === a.b) || BOOSTS[0]; return catchRain({ label: `⚡ ${b.name} rain from the owner`, make: () => `<svg viewBox="0 0 24 24" class="catchIco">${ICON[b.id]}</svg>`, onCatch: left => { const n = Math.min(a.v, left); inv[b.id] = (inv[b.id] || 0) + n; saveShop(); return n; }, cap: 200, unit: b.name.toLowerCase() + "s" }); }
    if (t === "item") return catchRain({ label: `🎁 ${CATS[a.cat].tab} rain from the owner`, make: () => `<span>🎁</span>`, onCatch: () => { const it = randomUnowned(a.cat, a.coll || ""); if (!it) return 0; owned.add(key(a.cat, it.id)); saveShop(); toast(`🎁 You caught ${it.name}! Equip it in the shop.`); return 1; }, cap: 30, unit: "items" });
    if (t === "av") return catchRain({ label: `👕 ${A.PARTS[a.part].name} rain from the owner`, make: () => `<span>👕</span>`, onCatch: () => { const l = A.PARTS[a.part].list.filter(x => x.price > 0 && x.price < A.EXA && !avOwned.has(a.part + ":" + x.id)); const it = l[Math.floor(Math.random() * l.length)]; if (!it) return 0; avOwned.add(a.part + ":" + it.id); avMeta[a.part + ":" + it.id] = Date.now(); saveProfile(); toast(`👕 You caught ${it.name}! Wear it from your avatar.`); return 1; }, cap: 30, unit: "avatar items", sp: a.sp });
    if (t === "present") {
      const b = document.createElement("button"); b.className = "bigPresent"; b.type = "button"; b.innerHTML = `<span>🎁</span><small>Tap to open!</small>`; layer().appendChild(b);
      const gone = setTimeout(() => b.remove(), ABUSE_MS);
      b.onclick = () => { clearTimeout(gone); b.remove(); const n = giveCoins(Math.min(a.v, ABUSE_CAP)); fxText(`<div class="tp1">🎁 +${n.toLocaleString()} coins</div><div class="tp2">A present from the owner!</div>`, 4000); burst({ cols: ABPALS[0][1], motion: "blast", price: EX, shape: "◆" }); sfx.win(); };
      return "fx";
    }
    if (t === "wheel") {
      const prizes = [.02, .05, .1, .2, .35, .5, .75, 1].map(f => Math.max(100, Math.round(a.v * f / 100) * 100));
      const el = fxText(`<div class="tp1">🎡 Lucky wheel from the owner</div><div class="wheel"><div class="wheelIn">${prizes.map((p, i) => `<span style="transform:translate(-50%,-50%) rotate(${i * 45 + 22.5}deg) translateY(-78px)">${p >= 1000 ? Math.round(p / 1000) + "k" : p}</span>`).join("")}</div><i class="wheelPin"></i></div><button class="btn pri" type="button">Spin!</button>`, ABUSE_MS);
      const btn = el.querySelector("button"), wh = el.querySelector(".wheelIn");
      btn.onclick = () => { btn.disabled = true; const k = Math.floor(Math.random() * prizes.length); wh.style.transform = `rotate(${360 * 6 - k * 45 - 22.5}deg)`; sfx.hint();
        setTimeout(() => { const n = giveCoins(Math.min(prizes[k], ABUSE_CAP)); el.querySelector(".tp1").textContent = `🎉 You won ${n.toLocaleString()} coins!`; btn.remove(); sfx.win(); burst({ cols: ABPALS[10][1], motion: "fountain", price: EX, shape: "◆" }); setTimeout(() => el.remove(), 3500); }, 3200); };
      return "fx";
    }
    if (t === "mult") { abuseMult = a.v; abuseMultUntil = Date.now() + ABUSE_MS; timerHud(`🤑 ×${a.v} coins from the owner`, ABUSE_MS); return "fx"; }
    if (t === "hints") { abuseHints = a.v; abuseHintsUntil = Date.now() + ABUSE_MS; timerHud(`💡 +${a.v} hints a round from the owner`, ABUSE_MS); return "fx"; }
    if (t === "fw") { for (let i = 0; i < 6; i++) setTimeout(() => burst({ cols: a.cols, motion: a.m, price: EX, shape: "●" }), i * 5000); return "fx"; }
    if (t === "wash") { const el = document.createElement("div"); el.className = "trollWash"; el.style.background = `hsl(${a.h} 100% 50% / .35)`; layer().appendChild(el); setTimeout(() => el.remove(), ABUSE_MS); timerHud("🌈 Colour takeover by the owner", ABUSE_MS); return "fx"; }
    if (t === "storm") { emojiRain(a.em, ABUSE_MS, a.n); timerHud(`${a.em} Storm from the owner`, ABUSE_MS); return "fx"; }
    if (t === "x" && ABUSE2[a.k]) { ABUSE2[a.k][1](); return "fx"; }
    return "";
  }
  // Every admin abuse also gives each player a prize: coins, gems and diamonds.
  function abuseReward() {
    const c = nicePrice(25000 + Math.random() * 225000), g = 1 + Math.floor(Math.random() * 10), d = 1 + (Math.random() < 0.35 ? 1 : 0);
    coins += c; gems += g; diamonds += d; saveShop(); renderCoins();
    toast(`🎁 Admin abuse prize: +${c.toLocaleString()} coins · +${g} 💎 gem${g > 1 ? "s" : ""} · +${d} 💠 diamond${d > 1 ? "s" : ""}`);
  }
  ACT_RUN.abuse = a => { const r = runAbuse(a); abuseReward(); return r || "fx"; };

  /* ---------------- 🎛️ Control player: change any player's account ---------------- */
  let admShopShow = 60;
  /* ---------------- 🔎 Admin: search anything and make it happen ---------------- */
  const ANY_STOP = new Set(["a", "an", "the", "make", "it", "me", "my", "i", "want", "to", "do", "please", "on", "with", "of", "for", "some", "lots", "lot", "and", "can", "you", "let", "be", "that", "this", "is", "in", "at", "so", "like", "everyone", "everybody", "all", "players", "player", "someone", "them", "him", "her", "happen", "send", "show", "get", "put", "add", "everyones", "everybodys", "screen", "screens", "their", "his", "game", "now", "big", "really", "very"]);
  const ANY_SYN = { money: "coin", cash: "coin", coins: "coin", gold: "gold", scare: "jumpscare", scary: "jumpscare", monster: "jumpscare", rich: "coin", gift: "give", gifts: "give", present: "give", animal: "pet", animals: "pet", dog: "puppy", doggy: "puppy", kitty: "cat", sky: "sky", song: "music", songs: "music", dj: "dj", bag: "backpack", bags: "backpack", hat: "hat", firework: "firework", fireworks: "firework", snow: "snow", storm: "storm", poo: "poop", poop: "poop", message: "say", text: "say", talk: "say", wobble: "shake", earthquake: "shake", spin: "spin", flip: "flip" };
  let anyQ = "", anyRes = null, anyJob = 0;
  // Search also finds anything in the shops (and the admin creatures) and lets you give it.
  ACT.__anyGive = { name: "🎁 Give from search", kind: "shopGift", list: [] };
  function anyShopHits(words) {
    const ws = words.filter(w => w !== "give" && w !== "buy"), has = t => ws.length && ws.every(w => t.includes(w));
    const out = [], L = ACT.__anyGive.list; L.length = 0;
    Object.entries(PackPets.ADMIN_NAMES).forEach(([sp, nm]) => { if (!has(nm.toLowerCase() + " pet admin")) return;
      for (let i = 0; i < ADM_EACH; i++) { const it = admItem("pets", 0, i); if (it.sp === sp) { L.push({ n: `Give: ${it.name}`, a: { cat: "pets", id: it.id }, keep: 1, sub: "🛡️ Admin-only creature" }); break; } } });
    const order = ["pets", ...Object.keys(CATS).filter(c => c !== "pets")];
    for (const cat of order) { const c = CATS[cat]; for (const it of c.list) { if (L.length >= 120) break; if (it.id !== "none" && has((it.name + " " + c.tab).toLowerCase())) L.push({ n: `Give: ${it.name}`, a: { cat, id: it.id }, keep: 1, sub: `${c.tab}${it.price >= EX ? " · exclusive" : ""}` }); } }
    L.forEach((x, j) => out.push(["__anyGive", j])); return out;
  }
  const anyWords = q => q.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(w => w && !ANY_STOP.has(w)).map(w => ANY_SYN[w] || (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w));
  function anySearch(q) {
    anyQ = q; const words = anyWords(q), job = ++anyJob;
    anyRes = { words, secs: [], items: [], done: false, scanned: 0 };
    if (!words.length) { anyRes.done = true; return renderAdmin(); }
    const has = t => words.every(w => t.includes(w));
    const named = (window.__adminSecs || []).filter(([k, n]) => has(String(n).toLowerCase())); anyRes.secs = named.slice(0, 60);
    anyRes.items = anyShopHits(words).slice(0, 120);
    const keysAll = Object.keys(ACT).filter(k => k !== "__anyGive" && k !== "__do");
    let i = 0, lastDraw = 0;
    const step = () => {
      if (job !== anyJob) return;
      const t0 = performance.now();
      while (i < keysAll.length && performance.now() - t0 < 60 && anyRes.items.length < 320) {
        const k = keysAll[i++], act = ACT[k]; if (!act || act.kind === "admShop" || act.big) continue;
        const sn = String(act.name).toLowerCase(), list = act.list || [];
        for (let j = 0; j < list.length && anyRes.items.length < 320; j++) { const x = list[j]; if (x && x.n && has((x.n + " " + (x.sub || "") + " " + sn).toLowerCase())) anyRes.items.push([k, j]); }
      }
      anyRes.scanned = i;
      if (i >= keysAll.length || anyRes.items.length >= 320) anyRes.done = true;
      if (adminTab === "__search" && (anyRes.done || performance.now() - lastDraw > 400)) { lastDraw = performance.now(); $("#adminBody").innerHTML = anyHtml(); }
      if (!anyRes.done) setTimeout(step, 0);
    };
    adminTab = "__search"; renderAdmin(); setTimeout(step, 0);
  }
  /* ---------------- ✨ Do anything: type what you want and it happens ---------------- */
  const DO_EM = { tree: "🌳", palm: "🌴", pine: "🌲", christmas: "🎄", flower: "🌸", rose: "🌹", sunflower: "🌻", cactus: "🌵", mushroom: "🍄", leaf: "🍃", rock: "🪨", mountain: "🏔️", volcano: "🌋", house: "🏠", home: "🏠", castle: "🏰", tower: "🗼", school: "🏫", hospital: "🏥", church: "⛪", tent: "⛺", igloo: "🧊", bridge: "🌉", statue: "🗽", fountain: "⛲", rainbow: "🌈", sun: "☀️", moon: "🌙", star: "⭐", cloud: "☁️", snow: "❄️", snowflake: "❄️", snowman: "⛄", lightning: "⚡", tornado: "🌪️", fire: "🔥", water: "💧", wave: "🌊", ocean: "🌊", planet: "🪐", earth: "🌍", world: "🌍", comet: "☄️", meteor: "☄️", galaxy: "🌌", ufo: "🛸", alien: "👽", rocket: "🚀", robot: "🤖", ghost: "👻", skeleton: "💀", skull: "💀", zombie: "🧟", vampire: "🧛", clown: "🤡", monster: "👾", devil: "😈", angel: "😇", wizard: "🧙", witch: "🧙", ninja: "🥷", pirate: "🏴‍☠️", king: "🤴", queen: "👸", crown: "👑", superhero: "🦸", santa: "🎅", elf: "🧝", fairy: "🧚", mermaid: "🧜", genie: "🧞", baby: "👶", car: "🚗", truck: "🚚", bus: "🚌", train: "🚂", plane: "✈️", airplane: "✈️", helicopter: "🚁", boat: "⛵", ship: "🚢", bike: "🚲", bicycle: "🚲", motorbike: "🏍️", tractor: "🚜", ambulance: "🚑", police: "🚓", firetruck: "🚒", taxi: "🚕", skateboard: "🛹", scooter: "🛴", pizza: "🍕", burger: "🍔", hamburger: "🍔", taco: "🌮", burrito: "🌯", hotdog: "🌭", fries: "🍟", sandwich: "🥪", donut: "🍩", doughnut: "🍩", cookie: "🍪", cake: "🎂", cupcake: "🧁", pie: "🥧", candy: "🍬", lollipop: "🍭", chocolate: "🍫", icecream: "🍦", popcorn: "🍿", pancake: "🥞", waffle: "🧇", egg: "🥚", bacon: "🥓", cheese: "🧀", bread: "🍞", noodle: "🍜", spaghetti: "🍝", sushi: "🍣", rice: "🍚", apple: "🍎", banana: "🍌", grape: "🍇", watermelon: "🍉", strawberry: "🍓", cherry: "🍒", orange: "🍊", lemon: "🍋", pineapple: "🍍", coconut: "🥥", carrot: "🥕", corn: "🌽", broccoli: "🥦", potato: "🥔", tomato: "🍅", avocado: "🥑", milk: "🥛", juice: "🧃", soda: "🥤", coffee: "☕", tea: "🍵", ball: "⚽", soccer: "⚽", football: "🏈", basketball: "🏀", baseball: "⚾", tennis: "🎾", trophy: "🏆", medal: "🏅", gift: "🎁", present: "🎁", balloon: "🎈", party: "🎉", confetti: "🎊", firework: "🎆", bomb: "💣", dynamite: "🧨", sword: "🗡️", shield: "🛡️", bow: "🏹", hammer: "🔨", axe: "🪓", magnet: "🧲", key: "🔑", lock: "🔒", door: "🚪", chair: "🪑", bed: "🛏️", toilet: "🚽", bathtub: "🛁", couch: "🛋️", sofa: "🛋️", tv: "📺", television: "📺", phone: "📱", computer: "💻", laptop: "💻", camera: "📷", clock: "⏰", book: "📚", pencil: "✏️", backpack: "🎒", bag: "🎒", hat: "🎩", glasses: "👓", shoe: "👟", sock: "🧦", shirt: "👕", dress: "👗", ring: "💍", diamond: "💎", gem: "💎", gold: "🥇", money: "💰", coin: "🪙", cash: "💵", dollar: "💵", heart: "❤️", poop: "💩", toy: "🧸", teddy: "🧸", bear: "🐻", dice: "🎲", guitar: "🎸", drum: "🥁", piano: "🎹", trumpet: "🎺", microphone: "🎤", music: "🎵", note: "🎵", bell: "🔔", candle: "🕯️", lamp: "💡", light: "💡", bulb: "💡", flag: "🚩", map: "🗺️", compass: "🧭", anchor: "⚓", umbrella: "☂️", treasure: "💰", chest: "🧰", box: "📦", trash: "🗑️", bin: "🗑️", wall: "🧱", brick: "🧱", portal: "🌀", hole: "🕳️", eye: "👁️", brain: "🧠", tooth: "🦷", hand: "✋", smile: "😀", face: "😀", emoji: "😀", sad: "😢", angry: "😡", laugh: "😂", cool: "😎", love: "😍", kiss: "😘", shark: "🦈", whale: "🐳", dolphin: "🐬", fish: "🐟", octopus: "🐙", crab: "🦀", turtle: "🐢", snake: "🐍", lizard: "🦎", dinosaur: "🦖", dino: "🦖", trex: "🦖", dragon: "🐉", unicorn: "🦄", horse: "🐴", cow: "🐮", pig: "🐷", sheep: "🐑", goat: "🐐", chicken: "🐔", duck: "🦆", frog: "🐸", monkey: "🐒", gorilla: "🦍", lion: "🦁", tiger: "🐯", cat: "🐱", kitten: "🐱", dog: "🐶", puppy: "🐶", wolf: "🐺", fox: "🦊", rabbit: "🐰", bunny: "🐰", mouse: "🐭", hamster: "🐹", panda: "🐼", koala: "🐨", kangaroo: "🦘", elephant: "🐘", giraffe: "🦒", zebra: "🦓", hippo: "🦛", rhino: "🦏", camel: "🐫", penguin: "🐧", owl: "🦉", eagle: "🦅", parrot: "🦜", bird: "🐦", bee: "🐝", butterfly: "🦋", spider: "🕷️", ant: "🐜", bug: "🐛", worm: "🪱", snail: "🐌", sloth: "🦥", otter: "🦦", bat: "🦇", deer: "🦌", squirrel: "🐿️", hedgehog: "🦔", kraken: "🐙", phoenix: "🔥", yeti: "🦍", banana_peel: "🍌" };
  const DO_SCREEN = { spin: "spin", spinning: "spin", upside: "upside", flip: "upside", mirror: "mirror", backwards: "mirror", shake: "shake", earthquake: "shake", wobble: "shake", tiny: "tiny", shrink: "tiny", invert: "invert", negative: "invert", rainbow: "rainbow", silly: "comic", comic: "comic" };
  const DO_SKIP = new Set("a an the in on of to at for and with from into onto over under by make makes made let lets please can could you u i want wanna would like it its it's that this there their them they everyone everyone's everybody everybodys all every player players people person game screen screens front me my myself spawn spawns put place drop create add bring show summon appear appears give gives send do some lots lot many much big huge giant massive enormous little small mini one two three four five six seven eight nine ten hundred thousand million billion".split(" "));
  const singular = w => DO_EM[w] ? w : w.endsWith("ies") && DO_EM[w.slice(0, -3) + "y"] ? w.slice(0, -3) + "y" : w.endsWith("es") && DO_EM[w.slice(0, -2)] ? w.slice(0, -2) : w.endsWith("s") && DO_EM[w.slice(0, -1)] ? w.slice(0, -1) : w;
  const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, dozen: 12, hundred: 100, thousand: 1000, million: 1e6, billion: 1e9, trillion: 1e12, k: 1000, m: 1e6, b: 1e9 };
  function doEmojiOf(words) {
    for (let i = 0; i < words.length - 1; i++) { const two = words[i] + words[i + 1]; if (DO_EM[two]) return [DO_EM[two], words[i] + " " + words[i + 1]]; }
    for (const w0 of words) { const w = singular(w0); if (DO_EM[w]) return [DO_EM[w], w]; const p = PETS.find(([id, nm]) => id === w || nm.toLowerCase() === w); if (p) return [p[2], p[1].toLowerCase()]; }
    const st = STORMS.find(([e, n]) => words.some(w => singular(w) === n.toLowerCase())); if (st) return [st[0], st[1].toLowerCase()];
    const em = words.join(" ").match(/\p{Extended_Pictographic}/u); if (em) return [em[0], em[0]];
    return null;
  }
  function parseClause(c) {
    const raw = c.trim(), quoted = raw.match(/["“'‘](.+?)["”'’]/), words = raw.toLowerCase().replace(/[“”"'‘’]/g, " ").replace(/[^\p{L}\p{N}\p{Extended_Pictographic}\s,]/gu, " ").split(/\s+/).filter(Boolean);
    const has = (...ws) => ws.some(w => words.includes(w));
    // a number like 100, 5,000, 2 million
    let n = 0; const mm = raw.toLowerCase().match(/(\d[\d,]*(?:\.\d+)?)\s*(k|m|b|thousand|million|billion|trillion)?\b/);
    if (mm) n = Math.round(parseFloat(mm[1].replace(/,/g, "")) * (mm[2] ? NUMW[mm[2]] : 1)); else { const nw = words.find(w => NUMW[w] && w.length > 1 && !["k", "m", "b"].includes(w)); if (nw) n = NUMW[nw]; }
    const sizeBig = has("big", "huge", "giant", "massive", "enormous", "gigantic", "mega"), sizeSmall = has("tiny", "little", "small", "mini");
    // animal jumpscare: the animal eats them
    if (has("jumpscare", "jumpscares", "scare", "scares", "eat", "eats", "eaten", "devour", "devours", "chomp", "bite", "bites", "swallow") || /jump\s*scare/.test(raw.toLowerCase())) {
      const an = findAnimal(words) || ["crocodile", "Crocodile"];
      const fa = PackPets.SP[an[0]] ? an : ["dog", an[1]];
      const nm2 = fa[1].replace(/\s+(cub|pup|puppy|kitten|calf|chick|joey|baby)$/i, "").replace(/^(baby|little|tiny|mini)\s+/i, ""); return { t: "eat", sp: fa[0], name: nm2, d: `😱 The ${nm2} jumps out, fills the whole screen and eats them, with its own horror scream` };
    }
    // say something
    if (has("say", "says", "tell", "message", "announce", "write", "shout", "yell")) {
      const t = quoted ? quoted[1] : raw.replace(/^.*?\b(say|says|tell everyone|tell|message|announce|write|shout|yell)\b\s*(that\s*)?/i, "");
      return { t: "say", text: t.slice(0, 140) || raw.slice(0, 140), d: `🗣️ Show the message "${(t || raw).slice(0, 60)}"` };
    }
    // coins
    if (has("coin", "coins", "money", "cash", "rich") && !has("rain", "raining", "storm", "shower")) { const v = Math.min(1e12, n || 10000); return { t: "coins", v, d: `🪙 Give ${v.toLocaleString()} coins` }; }
    // music
    if (has("play", "song", "music", "dance", "disco", "sing")) {
      const s = SONG_ITEMS.find(x => words.some(w => w.length > 3 && x.name.toLowerCase().includes(w))) || SONG_ITEMS[Math.floor(Math.random() * SONG_ITEMS.length)];
      return { t: "song", id: s.id, d: `🎵 Play the song ${s.name}` };
    }
    // fireworks and parties
    if (has("firework", "fireworks", "confetti", "celebrate", "celebration", "party") && !doEmojiOf(words.filter(w => !["party", "confetti", "fireworks", "firework"].includes(w)))) return { t: "party", d: "🎆 Fireworks and confetti everywhere" };
    // screen tricks
    const scr = words.map(w => DO_SCREEN[w]).find(Boolean), obj = doEmojiOf(words.filter(w => !DO_SKIP.has(w) && !DO_SCREEN[w]));
    if (scr && (has("screen", "game", "everything", "world") || !obj)) return { t: "screen", s: scr, d: `🌀 Make the screen ${{ spin: "spin", upside: "go upside down", mirror: "go backwards", shake: "shake like an earthquake", tiny: "go tiny", invert: "go negative", rainbow: "go rainbow", comic: "use a silly font" }[scr]}` };
    // weather: rain, storm, snow
    const rain = has("rain", "raining", "rains", "storm", "shower", "fall", "falling", "pour", "flood", "snow", "snowing", "hail");
    const [em, nm] = obj || (has("snow", "snowing") ? ["❄️", "snow"] : rain ? ["💧", "rain"] : [null, ""]);
    if (rain && em) return { t: "rain", em, n: Math.min(120, Math.max(30, n || 50)), d: `🌧️ Make it ${nm === "snow" ? "snow" : `rain ${em} ${nm}${/s$|rain|snow/.test(nm) ? "" : "s"}`}` };
    // spawn things (the default)
    const left = words.filter(w => !DO_SKIP.has(w) && !/^\d/.test(w));
    const plural = left.some(w => /s$/.test(w) && !DO_EM[w] && DO_EM[singular(w)]) || has("lots", "many", "some");
    const cnt = Math.min(200, Math.max(1, n || (plural ? 15 : 1)));
    const size = sizeBig ? 3 : sizeSmall ? 0.6 : 1.5;
    if (em) return { t: "spawn", em, name: nm, n: cnt, size, d: `✨ Spawn ${cnt === 1 ? "a" : cnt} ${sizeBig ? "giant " : sizeSmall ? "tiny " : ""}${em} ${nm}${cnt > 1 && !nm.endsWith("s") ? "s" : ""} in front of them` };
    const label = left.join(" ").slice(0, 40) || raw.slice(0, 40);
    return { t: "spawn", em: "✨", name: label, label, n: cnt, size, d: `✨ Spawn a glowing "${label}" in front of them` };
  }
  function parseDo(q) {
    const low = q.toLowerCase(), parts = q.split(/\s*(?:,|;|\band then\b|\bthen\b|\band also\b|\band\b(?=\s+(?:make|spawn|give|play|say|put|drop|rain|let|shake|spin|flip|add|bring|send|show|turn)))\s*/i).filter(s => s && s.trim().length > 1);
    const me = /\b(me|myself|my screen)\b/.test(low) && !/\b(everyone|everybody|all players|every player|all)\b/.test(low);
    const pl = !me && players.find(p => p.name && p.id !== uid && new RegExp(`\\b${p.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(low));
    return { steps: (parts.length ? parts : [q]).slice(0, 6).map(parseClause), to: me ? "me" : pl ? pl : "everyone" };
  }
  function runDoStep(s) {
    const L = layer(), ms = 90000;
    if (s.t === "eat") { animalEat(s.sp, s.name); return; }
    if (s.t === "say") { popup(`<div class="tp1">📣 The owner says</div><div class="tp2" style="font-size:1.4em">${esc(s.text)}</div>`, 9000).classList.add("vipPop"); sfx.win(); return; }
    if (s.t === "coins") { giveCoins(Math.min(1e12, +s.v || 0)); emojiRain("🪙", 6000); fxText(`<div class="tp1">🪙 +${(+s.v).toLocaleString()} coins</div><div class="tp2">From the owner!</div>`); return; }
    if (s.t === "song") { const tr = SONG_ITEMS.find(x => x.id === s.id); if (tr) { startTrack(tr); timerHud(`🎵 ${tr.name}`, ms, () => { stopMusic(); playMusic(); }); } return; }
    if (s.t === "party") { burst({ cols: ABPALS[0][1], motion: "blast", shape: "o", price: EX }); setTimeout(() => burst({ cols: ABPALS[0][1], motion: "blast", shape: "o", price: 0 }), 800); emojiRain("🎊", 9000, 40); sfx.win(); return; }
    if (s.t === "screen") { runTroll({ troll: s.s }); return; }
    if (s.t === "rain") { emojiRain(s.em, ms, s.n); timerHud(`${s.em} It's raining ${esc(s.em)}!`, ms); return; }
    if (s.t === "spawn") {
      const box = document.createElement("div"); box.className = "doSpawn"; L.appendChild(box);
      const n = Math.min(200, s.n || 1);
      for (let i = 0; i < n; i++) {
        const el = document.createElement("div"); el.className = "doObj";
        const one = n === 1, x = one ? 50 : 6 + Math.random() * 88, y = one ? 55 : 12 + Math.random() * 78, sz = (s.size || 1.5) * (one ? 90 : 46 + Math.random() * 30);
        el.style.cssText = `left:${x}%;top:${y}%;font-size:${sz}px;animation-delay:${one ? 0 : Math.random() * 1.2}s,${Math.random() * 2}s`;
        el.innerHTML = s.label ? `<span class="doLabel" style="font-size:${Math.max(16, sz / 4)}px">✨ ${esc(s.label)} ✨</span>` : esc(s.em);
        box.appendChild(el);
      }
      sfx.win(); timerHud(`${esc(s.em)} The owner spawned ${n === 1 ? "a" : n} ${esc(s.name || "")}!`, ms, () => box.remove());
      setTimeout(() => box.remove(), ms + 500);
    }
  }
  ACT.__do = { name: "✨ Do anything", kind: "abuse", all: 1, n: 0, list: [] };
  ACT.__reset = { name: "🔄 Reset looks", kind: "abuse", all: 1, n: 0, list: [] };
  ACT_RUN.__reset = () => { resetLooks(); return "fx"; };
  const RESET_ROW = `<div class="resetRow"><button class="btn pri" type="button" data-resetme="1">🔄 Reset my game</button><button class="btn" type="button" data-resetall="1">🔄 Reset everyone</button><small class="muted">Puts back your own backpack, pet, keychain, VIP gold and gems, and takes off every swap and filter.</small></div>`;
  ACT_RUN.__do = a => { (a.steps || []).forEach((s, i) => setTimeout(() => runDoStep(s), i * 400)); return "fx"; };
  let doPlan = null;
  function doHtml() {
    if (!anyQ) return "";
    doPlan = parseDo(anyQ);
    const who = doPlan.to === "me" ? "just you" : doPlan.to === "everyone" ? "everyone in the game" : doPlan.to.name;
    return `<div class="doCard"><b>✨ Make it happen</b><ul>${doPlan.steps.map(s => `<li>${esc(s.d)}</li>`).join("")}</ul><small class="muted">For ${esc(who)} · lasts 1 min 30 s</small><button class="btn pri" type="button" data-doit="1">✨ Do it now</button></div>`;
  }
  function doIt() {
    if (!doPlan) return; const a = { steps: doPlan.steps };
    $("#adminOv").hidden = true;
    if (doPlan.to === "me") { runAct({ sec: "__do", a }); return; }
    if (doPlan.to === "everyone") return sendAll("__do", a);
    runAct({ sec: "__do", a }); const p = doPlan.to; giftTo = { id: p.id, name: p.name }; trollAll = false; sendTroll("act", { sec: "__do", a, keep: 0, who: p.name });
  }
  function anyHtml() {
    const who = trollAll ? `everyone (${players.filter(p => p.id !== uid).length} players)` : targetName();
    if (!anyRes) return `<p class="muted">Type anything you want to happen in the box above and press Enter. Try "spawn a tree in front of everyone", "make it rain pizza", "give everyone 5000 coins", "spin everyone's screen and play Kraken Rising", "say hello everyone", or search for a section like "kraken".</p>`;
    const r = anyRes, total = Object.keys(ACT).length;
    return `<h3 class="foldTitle">🔎 "${esc(anyQ)}"</h3>${doHtml()}
      <div class="arow"><span>Sending to: <b class="tgt">${esc(who)}</b></span><button class="btn${!giftTo && !trollAll ? " pri" : ""}" id="tMe">Me (test it)</button><button class="btn${trollAll ? " pri" : ""}" id="tAll">Everyone</button><button class="btn" data-atab="players">Pick a player</button></div>
      ${r.secs.length ? `<p class="muted">Sections that match:</p><div class="foldGrid">${r.secs.map(([k, n]) => `<button class="foldCard" data-atab="${k}"><b>${esc(n)}</b><small>Open</small></button>`).join("")}</div>` : ""}
      <p class="muted">${r.done ? `${r.items.length}${r.items.length >= 320 ? "+" : ""} things you can do` : `Searching… ${Math.round(r.scanned / total * 100)}% · ${r.items.length} found so far`}</p>
      <ul class="alist">${r.items.map(([k, j]) => { const x = ACT[k].list[j]; return `<li><span class="bname">${esc(x.n)}<br><small class="muted">${esc(x.sub && k === "__anyGive" ? x.sub : ACT[k].name)}${ACT[k].all ? " · goes to everyone" : ""}</small></span><button class="btn pri" data-act="${k}|${j}">Do it</button></li>`; }).join("") || (r.done && !r.secs.length ? `<li class="muted">Nothing matches "${esc(anyQ)}". Try fewer or different words.</li>` : "")}</ul>`;
  }
  $("#anyGo").onclick = () => { const q = $("#anyQ").value.trim(); if (q) anySearch(q); };
  $("#anyQ").addEventListener("keydown", e => { if (e.key === "Enter") { const q = e.target.value.trim(); if (q) anySearch(q); } });
  let ctlP = null, ctlQ = "", ctlCat = "bags", ctlColl = "", ctlIQ = "", ctlPart = "hat", ctlAQ = "";
  const DEFAULT_EQUIP = { bag: "0-0", pet: "", charm: "", effect: "classic", title: "", scene: "none", music: "none", mover: "none" };
  function ctlHtml() {
    if (!ctlP) {
      const list = players.filter(p => !ctlQ || p.name.toLowerCase().includes(ctlQ.toLowerCase()));
      return `<p class="muted">Pick a player to control. You can't sign in as them, but everything you do here changes their account: straight away if they're playing, otherwise the next time they open the game.</p>
        <input id="ctlQ" class="ain" type="search" placeholder="Search players…" value="${esc(ctlQ)}" style="width:100%;margin:8px 0">
        <ul class="alist"><li><span class="bname">Me (test it on my own account)</span><button class="btn pri" data-ctlpick="${esc(uid || "me")}">Control</button></li>
        ${list.filter(p => p.id !== uid).slice(0, 200).map(p => `<li><span class="bav">${A.draw(p.avatar)}</span><span class="bname">${esc(p.name.slice(0, 16))}</span><small>${(+p.best || 0).toLocaleString()} pts</small><button class="btn pri" data-ctlpick="${esc(p.id)}">Control</button></li>`).join("") || (db ? "" : `<li class="muted">Other players show up at the online version (coming soon).</li>`)}</ul>`;
    }
    const items = CATS[ctlCat].list.filter(x => (x.t || "") === ctlColl && (!ctlIQ || x.name.toLowerCase().includes(ctlIQ.toLowerCase())));
    const parts = A.PARTS[ctlPart].list.filter(x => !ctlAQ || x.name.toLowerCase().includes(ctlAQ.toLowerCase()));
    const me = ctlP.id === uid || ctlP.id === "me";
    return `<div class="ctlHead"><span class="bav big">${A.draw(me && profile ? profile.avatar : ctlP.avatar)}</span><div><b>${esc(String(me && profile ? profile.name : ctlP.name).slice(0, 16))}</b><small class="muted">${me ? "Your own account" : `${(+ctlP.best || 0).toLocaleString()} pts`}</small></div><button class="btn" data-ctl="unpick">Change player</button></div>
      <div class="ctlGrid">
      <section><h3>💰 Coins</h3><div class="arow"><input id="ctlN" class="ain" type="number" min="0" value="10000"><button class="btn pri" data-ctl="coinsSet">Set to</button><button class="btn" data-ctl="coinsAdd">Add</button><button class="btn" data-ctl="coinsTake">Take</button></div></section>
      <section><h3>⚡ Power-ups</h3><div class="arow"><select id="ctlB" class="ain">${BOOSTS.map(b => `<option value="${b.id}">${b.name}</option>`).join("")}</select><input id="ctlBN" class="ain" type="number" min="0" value="10"><button class="btn pri" data-ctl="boostSet">Set to</button><button class="btn" data-ctl="boostAdd">Add</button><button class="btn" data-ctl="boostTake">Take</button></div></section>
      <section><h3>✏️ Username</h3><div class="arow"><input id="ctlName" class="ain" maxlength="16" placeholder="New username"><button class="btn pri" data-ctl="rename">Rename</button></div></section>
      <section><h3>🏆 Progress</h3><div class="arow"><input id="ctlScore" class="ain" type="number" min="0" value="1000"><button class="btn pri" data-ctl="score">Set best score</button><button class="btn" data-ctl="menu">Send to menu</button><button class="btn" data-ctl="shop">Open their shop</button><button class="btn bad" data-ctl="wipe">Wipe account</button></div></section>
      <section class="wide"><h3>🛍️ Shop items</h3><div class="arow"><select id="ctlCat" class="ain">${Object.entries(CATS).map(([k, c]) => `<option value="${k}"${k === ctlCat ? " selected" : ""}>${c.tab}</option>`).join("")}</select>
        <select id="ctlColl" class="ain">${COLL.map(([t, tn]) => `<option value="${t}"${t === ctlColl ? " selected" : ""}>${tn}</option>`).join("")}</select>
        <input id="ctlIQ" class="ain" type="search" placeholder="Search…" value="${esc(ctlIQ)}"><button class="btn" data-ctl="giveAll">Give all ${items.length.toLocaleString()}</button><button class="btn" data-ctl="takeAll">Take all ${CATS[ctlCat].tab.toLowerCase()}</button></div>
        <ul class="alist">${items.slice(0, 40).map(x => `<li><span class="bname">${esc(x.name)}</span><button class="btn" data-ctl="give|${esc(x.id)}">Give</button><button class="btn pri" data-ctl="equip|${esc(x.id)}">Make them use it</button><button class="btn" data-ctl="take|${esc(x.id)}">Take</button></li>`).join("")}</ul></section>
      <section class="wide"><h3>👕 Avatar</h3><div class="arow"><select id="ctlPart" class="ain">${Object.entries(A.PARTS).map(([k, p]) => `<option value="${k}"${k === ctlPart ? " selected" : ""}>${p.name}</option>`).join("")}</select>
        <input id="ctlAQ" class="ain" type="search" placeholder="Search…" value="${esc(ctlAQ)}"><button class="btn" data-ctl="avRandom">Random outfit</button><button class="btn" data-ctl="avReset">Reset avatar</button></div>
        <ul class="alist">${parts.slice(0, 40).map(x => `<li><span class="bname">${esc(x.name)}</span><button class="btn pri" data-ctl="wear|${esc(x.id)}">Put it on them</button></li>`).join("")}</ul></section>
      </div>`;
  }
  function ctlWire() {
    const live = (id, set) => { const el = $("#" + id); if (el) el.oninput = () => { set(el.value); const p = el.value.length; renderAdmin(); const n = $("#" + id); n.focus(); n.setSelectionRange(p, p); }; };
    live("ctlQ", v => (ctlQ = v)); live("ctlIQ", v => (ctlIQ = v)); live("ctlAQ", v => (ctlAQ = v));
    const sel = (id, set) => { const el = $("#" + id); if (el) el.onchange = () => { set(el.value); renderAdmin(); }; };
    sel("ctlCat", v => { ctlCat = v; ctlColl = ""; ctlIQ = ""; }); sel("ctlColl", v => (ctlColl = v)); sel("ctlPart", v => { ctlPart = v; ctlAQ = ""; });
  }
  async function ctlClick(v) {
    if (v === "unpick") { ctlP = null; return renderAdmin(); }
    const [op, id] = v.split("|"), num = s => Math.max(0, Math.min(1e12, Math.floor(+($("#" + s) || {}).value || 0)));
    const g = { troll: "ctl", op, keep: 1 };
    if (op.startsWith("coins")) g.n = num("ctlN");
    if (op.startsWith("boost")) { g.b = $("#ctlB").value; g.n = num("ctlBN"); }
    if (op === "score") g.n = num("ctlScore");
    if (["give", "equip", "take", "giveAll", "takeAll"].includes(op)) { g.cat = ctlCat; g.coll = ctlColl; g.id = id; }
    if (op === "wear") { g.part = ctlPart; g.id = id; }
    if (op === "rename") { const n = $("#ctlName").value.trim(), bad = nameProblem(n); if (bad) { toast(bad); return; } g.name = n; }
    if (op === "wipe" && Date.now() - (window.__wipeArm || 0) > 5000) { window.__wipeArm = Date.now(); toast(`⚠️ Tap Wipe again within 5 seconds to wipe ${ctlP.name || "this"} account for good. Coins, items and scores go back to the start.`); return; }
    if (op === "wipe") window.__wipeArm = 0;
    if (ctlP.id === uid || ctlP.id === "me") { runCtl(g, true); return; }
    try { await db.collection(`gifts/${ctlP.id}/items`).add({ ...g, at: Date.now() }); sfx.snap(); toast(`🎛️ Sent to ${ctlP.name}. It happens straight away if they're playing.`); }
    catch { toast("Couldn't reach that player. Check your connection."); }
  }
  function runCtl(g, self) {
    const n = Math.max(0, Math.min(1e12, Math.floor(+g.n || 0))); let what = "";
    if (g.op === "coinsSet") { coins = n; what = `your coins were set to ${n.toLocaleString()}`; }
    if (g.op === "coinsAdd") { coins += n; what = `you got ${n.toLocaleString()} coins`; }
    if (g.op === "coinsTake") { coins = Math.max(0, coins - n); what = `${n.toLocaleString()} coins were taken`; }
    const b = BOOSTS.find(x => x.id === g.b);
    if (b && g.op === "boostSet") { inv[b.id] = n; what = `your ${b.name} count is now ${n}`; }
    if (b && g.op === "boostAdd") { inv[b.id] = (inv[b.id] || 0) + n; what = `you got ${n} × ${b.name}`; }
    if (b && g.op === "boostTake") { inv[b.id] = Math.max(0, (inv[b.id] || 0) - n); what = `${n} × ${b.name} were taken`; }
    const c = CATS[g.cat], it = c && g.id && find(g.cat, g.id);
    if (it && (g.op === "give" || g.op === "equip")) { owned.add(key(g.cat, it.id)); if (g.op === "equip") equip[c.slot] = it.id; what = g.op === "equip" ? `you're now using ${it.name}` : `you got ${it.name}`; }
    if (it && g.op === "take") { owned.delete(key(g.cat, it.id)); if (equip[c.slot] === it.id) equip[c.slot] = DEFAULT_EQUIP[c.slot]; what = `${it.name} was taken`; }
    if (c && g.op === "giveAll") { const l = c.list.filter(x => (x.t || "") === (g.coll || "")); l.forEach(x => owned.add(key(g.cat, x.id))); what = `you got ${l.length.toLocaleString()} ${c.tab.toLowerCase()}`; }
    if (c && g.op === "takeAll") { c.list.forEach(x => owned.delete(key(g.cat, x.id))); if (g.cat === "bags" || g.cat === "styles") owned.add("0-0"); equip[c.slot] = DEFAULT_EQUIP[c.slot]; what = `all your ${c.tab.toLowerCase()} were taken`; }
    if (profile && g.op === "wear" && A.PARTS[g.part] && A.PARTS[g.part].list.some(x => x.id === g.id)) { avOwned.add(g.part + ":" + g.id); avMeta[g.part + ":" + g.id] = Date.now(); profile.avatar = { ...profile.avatar, [g.part]: g.id }; what = "your avatar was changed"; }
    if (profile && g.op === "avRandom") { const av = {}; Object.entries(A.PARTS).forEach(([p, P]) => { const l = P.list.filter(x => x.price < A.EXA); const x = l[Math.floor(Math.random() * l.length)]; av[p] = x.id; if (x.price) { avOwned.add(p + ":" + x.id); avMeta[p + ":" + x.id] = Date.now(); } }); profile.avatar = A.clean(av); what = "you got a random outfit"; }
    if (profile && g.op === "avReset") { profile.avatar = A.clean(A.DEFAULT); what = "your avatar was reset"; }
    if (profile && g.op === "rename" && g.name && !nameProblem(String(g.name))) { profile.name = String(g.name); what = `your username is now ${profile.name}`; if (db && ACC.key) db.doc("accounts/" + ACC.key).update({ name: profile.name }).catch(() => {}); }
    if (g.op === "score") { MODES.forEach(m => LS.set(bestKey(m.id), 0)); LS.set("packit.bonusPts", n); what = `your best score was set to ${n.toLocaleString()}`; }
    if (g.op === "wipe") { coins = 200; inv = {}; owned = new Set(["0-0"]); Object.assign(equip, DEFAULT_EQUIP); avOwned.clear(); if (profile) profile.avatar = A.clean(A.DEFAULT); MODES.forEach(m => LS.set(bestKey(m.id), 0)); LS.set("packit.bonusPts", 0); what = "your account was reset to the start"; }
    if (g.op === "menu") { document.querySelectorAll(".overlay").forEach(o => (o.hidden = true)); show("menu"); renderMenu(); what = "you were sent to the menu"; }
    if (g.op === "shop") { document.querySelectorAll(".overlay").forEach(o => (o.hidden = true)); openShop(); what = "your shop was opened"; }
    if (!what) return "";
    saveShop(); saveProfile(); renderProfile(); renderCoins(); applyGear(); postScore(true);
    if (!$("#game").hidden && S && S.puzzle) render(); else if (g.op !== "shop") renderMenu();
    toast(self ? `🎛️ Done on your account: ${what}` : `🎛️ The owner changed your account: ${what}`);
    if (self && isAdmin && g.op !== "menu" && g.op !== "shop") renderAdmin();
    return "ctl";
  }

  /* ---------------- codes ---------------- */
  const normCode = c => c.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 24);
  async function codeHash(c) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("packit:" + c));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
  }
  function openCode() { $("#codeOv").hidden = false; $("#codeIn").value = ""; $("#codeMsg").textContent = ""; $("#codeIn").focus(); }
  async function redeem() {
    const c = normCode($("#codeIn").value), msg = $("#codeMsg");
    if (c.length < 3) { msg.textContent = "Type a code first."; return; }
    if (!db) { msg.textContent = "Codes work when you play from the online version (coming soon) while signed in."; return; }
    try {
      const h = await codeHash(c);
      if (redeemed.has(h)) { msg.textContent = "You've already used this code."; return; }
      const snap = await db.doc(`codes/${h}`).get();
      if (!snap.exists || snap.data().active === false) { msg.textContent = "That code doesn't work. Check the spelling."; sfx.bad(); return; }
      redeemed.add(h); saveClaims();
      const what = applyGift(snap.data());
      msg.textContent = `Code worked! You got ${what || "a surprise"}.`;
      sfx.win(); burst();
    } catch { msg.textContent = "Couldn't check the code right now. Try again soon."; }
  }
  document.querySelectorAll(".codeBtn").forEach(b => (b.onclick = openCode));
  $("#codeGo").onclick = redeem;
  $("#codeIn").addEventListener("keydown", e => { if (e.key === "Enter") redeem(); });
  $("#codeClose").onclick = () => ($("#codeOv").hidden = true);

  /* ---------------- admin (only the game's owner ever sees this) ---------------- */
  let adminFolder = "", adminFrom = "give", adminTab = "give", giftTo = null, players = [], giveCat = "coins", giveQ = "", giveColl = "";
  const themed = list => list.filter(x => (x.t || "") === giveColl);
  const hasColl = () => giveCat.startsWith("shop:") || (giveCat.startsWith("av:") && A.THEMED.includes(giveCat.slice(3)));
  // 💰 Money giver: anything from 1 up to 10 googol (the amount that beats the game)
  const MONEY_MAX = 1e101;
  const BIG_NAMES = ["thousand", "million", "billion", "trillion", "quadrillion", "quintillion", "sextillion", "septillion", "octillion", "nonillion", "decillion", "undecillion", "duodecillion", "tredecillion", "quattuordecillion", "quindecillion", "sexdecillion", "septendecillion", "octodecillion", "novemdecillion", "vigintillion"];
  function bigName(n) {
    n = +n || 0; if (n < 1e6) return Math.floor(n).toLocaleString();
    const r = x => +x.toPrecision(3);
    if (n >= 1e100) return `${r(n / 1e100)} googol`;
    const e = Math.floor(Math.log10(n) + 1e-9), k = Math.floor(e / 3);
    if (k - 1 < BIG_NAMES.length) return `${r(n / Math.pow(10, k * 3))} ${BIG_NAMES[k - 1]}`;
    return `${r(n / Math.pow(10, e))} × 10^${e}`;
  }
  // slider 0…1010 → 10^(v/10), rounded to 2 significant figures; whole powers are exact
  const sliderAmt = v => { v = +v; if (v % 10 === 0) return Number("1e" + v / 10); return +Math.pow(10, v / 10).toPrecision(2); };
  const amtSlider = n => Math.round(Math.log10(Math.max(1, n)) * 10);
  let moneyKind = "coins", moneyAmt = 1000, moneySteal = false, vanAll = false;
  function poofFx(what) {
    try { emojiRain("💨", 2500, 30); } catch {}
    try { fxText(`<div class="tp1">💨 POOF!</div><div class="tp2">${/^nothing/.test(what) ? "Nothing to make disappear: there wasn't any!" : `${esc(what)} just disappeared. Gone forever!`}</div>`, 4000); } catch { toast(`💨 ${what} disappeared!`); }
  }
  function vanishHtml() {
    const kindName = MONEY_KINDS.find(k => k[0] === moneyKind)[1], who = vanAll ? `everyone (${players.filter(p => p.id !== uid).length} players)` : targetName(), mine = !vanAll && (!giftTo || giftTo.id === uid);
    const have = mine ? `<p class="muted">You have ${bigName(moneyKind === "coins" ? coins : moneyKind === "gems" ? gems : diamonds)} ${kindName}.</p>` : "";
    return `<div class="moneyBox vanish"><h3>💨 Disappear</h3>
      <p class="muted">Makes money vanish. It doesn't go to you or anyone: it's just <b>gone</b>. They see a big 💨 POOF.</p>
      <div class="arow"><span>Making it vanish from: <b class="tgt">${esc(who)}</b></span><button class="btn${mine ? " pri" : ""}" id="vMe">Me</button><button class="btn${vanAll ? " pri" : ""}" id="vAll">Everyone</button><button class="btn" data-atab="players">Pick a player</button></div>
      <div class="arow moneyKinds">${MONEY_KINDS.map(([k, n]) => `<button class="btn ${k === moneyKind ? "pri" : ""}" data-mkind="${k}">${n}</button>`).join("")}</div>
      <label class="moneyRange"><span>1</span><input type="range" id="mRange" min="0" max="1010" step="1" value="${amtSlider(moneyAmt)}" aria-label="How much"><span>10 googol</span></label>
      <div class="moneyAmt" id="mAmt"><b>${bigName(moneyAmt)}</b> ${kindName}</div>
      <div class="arow"><input id="mType" class="ain" inputmode="decimal" placeholder="Or type a number, e.g. 5000 or 1e50" value=""><button class="btn" id="mSet">Set</button></div>
      <div class="arow moneyQuick">${MONEY_QUICK.map(([v, n]) => `<button class="btn" data-mquick="${v}">${v >= MONEY_MAX ? "💨 10 googol (all of it)" : n}</button>`).join("")}</div>
      <button class="btn pri moneyGo" id="vGo">💨 Disappear ${bigName(moneyAmt)} ${kindName} from ${esc(who)}</button>${have}
      <p class="muted">If they have less than that, all of theirs disappears. It never goes below 0.</p></div>`;
  }
  async function vanishGo() {
    const g = { take: { [moneyKind]: moneyAmt }, vanish: 1 };
    if (!vanAll) return sendGift(g);
    if (!db) return toast("Everyone works when the game is online.");
    const list = players.filter(p => p.id !== uid); let ok = 0;
    for (const p of list) { try { await db.collection(`gifts/${p.id}/items`).add({ ...g, at: Date.now() }); ok++; } catch {} }
    sfx.snap(); toast(`💨 Money disappearing for ${ok} player${ok === 1 ? "" : "s"}.`);
  }
  const MONEY_KINDS = [["coins", "🪙 Coins"], ["gems", "💎 Gems"], ["diamonds", "💠 Diamonds"]];
  const MONEY_QUICK = [[1, "1"], [100, "100"], [1e3, "1 thousand"], [1e6, "1 million"], [1e9, "1 billion"], [1e12, "1 trillion"], [1e15, "1 quadrillion"], [1e33, "1 decillion"], [1e100, "1 googol"], [MONEY_MAX, "🏆 10 googol (beat the game)"]];
  function moneyHtml() {
    const kindName = MONEY_KINDS.find(k => k[0] === moneyKind)[1];
    const verb = moneySteal ? "🫳 Steal" : "🎁 Give", tn = esc(targetName()), mine = !giftTo || giftTo.id === uid;
    const have = mine ? ` <small class="muted">(you have ${bigName(moneyKind === "coins" ? coins : moneyKind === "gems" ? gems : diamonds)})</small>` : "";
    return `<div class="moneyBox ${moneySteal ? "steal" : ""}"><h3>💰 Money</h3>
      <div class="arow moneyMode"><button class="btn ${moneySteal ? "" : "pri"}" data-msteal="0">🎁 Give</button><button class="btn ${moneySteal ? "pri" : ""}" data-msteal="1">🫳 Steal</button></div>
      <div class="arow moneyKinds">${MONEY_KINDS.map(([k, n]) => `<button class="btn ${k === moneyKind ? "pri" : ""}" data-mkind="${k}">${n}</button>`).join("")}</div>
      <label class="moneyRange"><span>1</span><input type="range" id="mRange" min="0" max="1010" step="1" value="${amtSlider(moneyAmt)}" aria-label="How much"><span>10 googol</span></label>
      <div class="moneyAmt" id="mAmt"><b>${bigName(moneyAmt)}</b> ${kindName}${moneyAmt >= 1e6 ? `<small>${moneyAmt >= 1e21 ? "" : Math.floor(moneyAmt).toLocaleString()}</small>` : ""}</div>
      <div class="arow"><input id="mType" class="ain" inputmode="decimal" placeholder="Or type a number, e.g. 5000 or 1e50" value=""><button class="btn" id="mSet">Set</button></div>
      <div class="arow moneyQuick">${MONEY_QUICK.map(([v, n]) => `<button class="btn" data-mquick="${v}">${n}</button>`).join("")}</div>
      <button class="btn pri moneyGo" id="mGive">${verb} ${bigName(moneyAmt)} ${kindName} ${moneySteal ? "from" : "to"} ${tn}</button>${have}
      ${moneySteal ? `<p class="muted">They lose that much, or everything they have if they've got less. It never goes below 0.</p>` : moneyKind === "coins" && moneyAmt >= MONEY_MAX ? `<p class="muted">🏆 That's enough to beat the game! The big sign will pop up for them.</p>` : ""}</div>`;
  }
  function moneyWire() {
    const r = $("#mRange"); if (!r) return;
    r.oninput = () => { moneyAmt = sliderAmt(r.value); const kindName = MONEY_KINDS.find(k => k[0] === moneyKind)[1]; $("#mAmt").innerHTML = `<b>${bigName(moneyAmt)}</b> ${kindName}`; $("#mGive").textContent = `${moneySteal ? "🫳 Steal" : "🎁 Give"} ${bigName(moneyAmt)} ${kindName} ${moneySteal ? "from" : "to"} ${targetName()}`; };
    r.onchange = () => renderAdmin();
    const setT = () => { const v = Number(String($("#mType").value).replace(/[,\s_]/g, "")); if (!(v >= 1)) return toast("Type a number from 1 to 10 googol (1e101)"); moneyAmt = Math.min(MONEY_MAX, Math.floor(v)); renderAdmin(); };
    $("#mSet").onclick = setT; $("#mType").onkeydown = e => { if (e.key === "Enter") setT(); };
  }
  const GIVE_CATS = [["coins", "💰 Money: coins, gems, diamonds"], ["boosts", "Power-ups"], ...Object.entries(CATS).map(([k, c]) => ["shop:" + k, c.tab]), ...Object.entries(A.PARTS).map(([k, p]) => ["av:" + k, "Avatar: " + p.name])];
  function openAdmin() { if (!isAdmin) return; $("#adminOv").hidden = false; renderAdmin(); }
  const targetName = () => (giftTo ? giftTo.name : "Me");
  async function loadPlayers() {
    if (!db) { players = []; return; }
    try {
      const snap = await db.collection("scores").limit(1000).get();
      players = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => typeof p.name === "string" && (isOwner || p.id !== ownerId));
    } catch { players = []; }
    renderAdmin();
  }
  function giveList() {
    const q = giveQ.toLowerCase();
    if (giveCat === "boosts") return BOOSTS.filter(b => !q || b.name.toLowerCase().includes(q)).map(b => ({ id: b.id, name: b.name }));
    if (giveCat.startsWith("shop:")) return themed(CATS[giveCat.slice(5)].list).filter(x => !q || x.name.toLowerCase().includes(q));
    if (giveCat.startsWith("av:")) return (hasColl() ? themed(A.PARTS[giveCat.slice(3)].list) : A.PARTS[giveCat.slice(3)].list).filter(x => !q || x.name.toLowerCase().includes(q));
    return [];
  }
  /* ---------------- 👤 Accounts: every player made, with pause and delete ---------------- */
  let accSub = false, accList = [], accCtl = {}, accQ = "", accEdit = null;
  // Changes one player's control doc without losing what's already in it (pause, edits).
  async function ctlMerge(k, patch) { const ref = db.doc("acctctl/" + k); let old = {}; try { const s = await ref.get(); if (s.exists) old = { ...s.data() }; } catch {} await ref.set({ ...old, ...patch }); }
  const AE_BASE = part => A.PARTS[part].list.filter(x => !x.t && !String(x.id).includes("~") && !String(x.id).includes("^"));
  function accEditorHtml() {
    const e = accEdit, a = accList.find(x => x.key === e.key) || { name: e.key };
    const parts = Object.keys(A.PARTS).map(part => { const l = AE_BASE(part), cur = e.avatar[part], has = l.some(x => x.id === cur), curIt = A.PARTS[part].list.find(x => x.id === cur);
      return `<label class="aeRow"><span>${esc(A.PARTS[part].name)}</span><select class="ain" data-aepart="${part}">${has || !curIt ? "" : `<option value="${esc(cur)}" selected>${esc(curIt.name)}</option>`}${l.map(x => `<option value="${esc(x.id)}" ${x.id === cur ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>`; }).join("");
    return `<div class="accEditor"><div class="aePrev" id="aePrev">${A.draw(e.avatar, 170)}</div><div class="aeForm"><h3>✏️ Edit ${esc(a.name)}'s profile</h3>
      <div class="aeParts">${parts}</div>
      <div class="arow"><button class="btn" data-aerand="1">🎲 Random look</button><button class="btn" data-aedefault="1">↺ Default look</button></div>
      <label class="aeRow"><span>What they are</span><select class="ain" id="aeRole">${[["", "Rather not say"], ...ROLES].map(([v, t]) => `<option value="${v}" ${e.role === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="aeRow"><span>What they do</span><input class="ain" id="aeDoes" maxlength="40" value="${esc(e.does || "")}"></label>
      <p class="muted">They see the change straight away if they're playing, or the next time they open the game. Usernames can't be changed.</p>
      <div class="arow"><button class="btn pri" data-aesave="1">💾 Save changes</button><button class="btn" data-aecancel="1">Cancel</button></div></div></div>`;
  }
  function subAccounts() {
    if (accSub || !db) return; accSub = true;
    const redraw = () => { if (adminTab === "accounts" && !$("#adminOv").hidden) renderAdmin(); };
    try {
      db.collection("accounts").onSnapshot(s => { accList = s.docs.map(d => ({ key: d.id, ...d.data() })); redraw(); });
      db.collection("acctctl").onSnapshot(s => { accCtl = Object.fromEntries(s.docs.map(d => [d.id, d.data() || {}])); redraw(); });
    } catch {}
    if (!players.length) loadPlayers();
  }
  // 🟢 Online now: only players whose game is open and on screen (checked in the last 75 seconds).
  let onSub = false, onList = [];
  const ONLINE_MS = window.claude && window.claude.fb ? 200000 : 75000;
  function subOnline() {
    if (onSub || !db) return; onSub = true; subAccounts();
    const redraw = () => { if (adminTab === "online" && !$("#adminOv").hidden) renderAdmin(); };
    try { db.collection("scores").onSnapshot(s => { onList = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => typeof p.name === "string"); redraw(); }); } catch {}
    setInterval(redraw, 15000);
  }
  const agoText = ms => { const m = Math.round(ms / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
  function onlineHtml() {
    if (!db) return `<p class="muted">On the website, each player's game is only on their own device, so you can't see who's online yet. Open the game from the online version (coming soon) to see everyone who's online, or put the website online first.</p><ul class="alist accRows"><li><span class="bname">${esc(ACC.name || "You")}</span><small>🟢 You, on this device</small></li></ul>`;
    if (!isOwner) return `<p class="muted">Only the game's owner can see who's online.</p>`;
    const now = Date.now(), adminK = (accCtl.__admin || {}).key || "";
    const on = onList.filter(p => now - (+p.seen || 0) < ONLINE_MS).sort((a, b) => (a.since || 0) - (b.since || 0));
    return `<p class="muted"><b>${on.length.toLocaleString()}</b> player${on.length === 1 ? " is" : "s are"} online now. This list updates by itself. A player counts as online while their game is open and on screen.</p>
      <ul class="alist accRows">${on.map(p => { const k = p.key || "", st = accCtl[k] || {}, me = p.id === uid;
        return `<li><span class="bav">${p.avatar ? A.draw(p.avatar) : "👤"}</span><span class="bname">🟢 ${esc(String(p.name).slice(0, 16))}${k && k === adminK ? " 👑" : ""}</span><small>${esc(p.doing || "Playing")} · online ${agoText(now - (p.since || p.seen))}${me ? " · this is you" : ""}${st.paused ? " · ⏸️ paused" : ""}</small>${!me && k && k !== adminK ? (st.paused ? `<button class="btn" data-accpause="${esc(k)}|0">▶️ Un-pause</button>` : `<button class="btn" data-accpause="${esc(k)}|1">⏸️ Pause</button>`) : ""}</li>`; }).join("") || "<li>Nobody is online right now.</li>"}</ul>`;
  }
  // Search ignores capitals, spaces and symbols: "ilovemyfamily", "I LOVE my family" and "i_love_my_family" all find "I love my family".
  const normName = v => String(v || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const nameMatch = (a, q) => !q || normName(a.name).includes(q) || normName(a.key).includes(q);
  // Every player the game knows about: signed-up accounts, players on the Top 100 list, and players made on this device.
  function allPlayerRows() {
    const map = new Map();
    accList.filter(a => a.name).forEach(a => map.set(a.key, { ...a, src: "online" }));
    players.forEach(p => {
      const k = p.key || ([...map.values()].find(r => r.cuid && p.id === r.cuid + "_" + r.key) || {}).key || "";
      if (k && map.has(k)) return;
      if (k) map.set(k, { key: k, name: p.name, at: p.at || 0, cuid: p.id.slice(0, Math.max(0, p.id.length - k.length - 1)), src: "score" });
      else map.set("sc:" + p.id, { key: "", name: p.name, at: p.at || 0, cuid: "", src: "score" });
    });
    (ACC.accounts ? ACC.accounts() : []).forEach(a => { if (!map.has(a.key)) map.set(a.key, { key: a.key, name: a.name, at: a.at || 0, cuid: "", src: "device" }); });
    return [...map.values()].filter(a => a.name).sort((a, b) => (b.at || 0) - (a.at || 0));
  }
  const noMatchMsg = q => `No player called “${esc(accQ)}” has signed up here. If they signed up on the website (scottzanevra.github.io/packit), their account is only on their own phone or iPad until the website goes online, so it can't show here yet.`;
  function accountsHtml() {
    const qn = normName(accQ), searchBox = `<input id="accQ" class="ain" type="search" placeholder="Search usernames…" value="${esc(accQ)}" style="width:100%;margin:8px 0">`;
    if (!db) { const dev = (ACC.accounts ? ACC.accounts() : []).slice().sort((a, b) => (b.at || 0) - (a.at || 0)), sh = dev.filter(a => nameMatch(a, qn));
      return `<p class="muted">On the website, each player's account is saved on their own device, so you only see players made on this device. To see, pause and delete everyone's accounts, open the game from the online version (coming soon).</p>${searchBox}
      <ul class="alist accRows">${sh.map(a => `<li><span class="bname">${esc(a.name)}</span><small>joined ${a.at > 1e9 ? new Date(a.at).toLocaleDateString() : "before accounts"}</small></li>`).join("") || `<li class="muted">${dev.length && qn ? noMatchMsg() : "No players on this device."}</li>`}</ul>`; }
    if (!isOwner) return `<p class="muted">Only the game's owner can see and change accounts.</p>`;
    const adminK = (accCtl.__admin || {}).key || "";
    const rows = allPlayerRows(), paused = rows.filter(a => (accCtl[a.key] || {}).paused).length;
    const shown = rows.filter(a => nameMatch(a, qn));
    return (accEdit ? accEditorHtml() : "") + `<p class="muted">Every player who has made an account: <b>${rows.length.toLocaleString()}</b> players, ${paused} paused. <b>✏️ Edit</b> changes their avatar and details. <b>⏸️ Pause</b> stops them playing until you un-pause them. <b>🗑️ Delete</b> removes the player with their coins, things and score, so they have to start the whole game again with a new player.</p>
      ${searchBox}${qn ? `<p class="muted">${shown.length.toLocaleString()} found for “${esc(accQ)}”.</p>` : ""}
      <ul class="alist accRows">${shown.slice(0, 400).map(a => { const st = accCtl[a.key] || {}, pid = a.cuid + "_" + a.key, sc = players.find(p => p.id === pid || (a.key && p.key === a.key)), adm = a.key && a.key === adminK;
        if (!a.key || a.src === "device") return `<li><span class="bav">${sc ? A.draw(sc.avatar) : "👤"}</span><span class="bname">${esc(String(a.name).slice(0, 16))}</span><small>${a.src === "device" ? "📱 Made on this device, not signed up online" : "🏆 On the Top 100 from before accounts"}${sc ? ` · ${(+sc.best || 0).toLocaleString()} pts` : ""}</small></li>`;
        return `<li><span class="bav">${sc ? A.draw(sc.avatar) : "👤"}</span><span class="bname">${esc(String(a.name).slice(0, 16))}${adm ? " 👑" : ""}</span><small>${st.paused ? "⏸️ Paused" : "🟢 Active"} · joined ${new Date(a.at || 0).toLocaleDateString()}${sc ? ` · ${(+sc.best || 0).toLocaleString()} pts` : ""}${a.key === ACC.key ? " · this is you" : a.cuid === cuid ? " · 🧪 on your Claude account" : ""}</small><button class="btn" data-accedit="${esc(a.key)}">✏️ Edit</button>${adm ? `<small class="muted">The admin can't be paused or deleted</small>` : (st.paused ? `<button class="btn pri" data-accpause="${esc(a.key)}|0">▶️ Un-pause</button>` : `<button class="btn" data-accpause="${esc(a.key)}|1">⏸️ Pause</button>`) + `<button class="btn bad" data-accdel="${esc(a.key)}">🗑️ Delete</button>`}</li>`; }).join("") || `<li class="muted">${rows.length && qn ? noMatchMsg() : "No accounts yet. New players show up here as soon as they sign up."}</li>`}</ul>`;
  }
  // Keep what's typed in the editor if the list redraws while editing.
  $("#adminOv").addEventListener("input", e => { if (accEdit && e.target.id === "aeDoes") accEdit.does = e.target.value; });
  $("#adminOv").addEventListener("change", e => { if (accEdit && e.target.id === "aeRole") accEdit.role = e.target.value; const s = e.target.closest("[data-aepart]"); if (!s || !accEdit) return; accEdit.avatar[s.dataset.aepart] = s.value; const pv = $("#aePrev"); if (pv) pv.innerHTML = A.draw(accEdit.avatar, 170); });
  $("#admPlayers").onclick = () => { adminTab = "accounts"; renderAdmin(); };
  $("#admOnline").onclick = () => { adminTab = "online"; renderAdmin(); };
  $("#admVanish").onclick = () => { adminTab = "disappear"; renderAdmin(); };
  $("#admVids").onclick = () => { adminTab = "ownerVids"; renderAdmin(); };
  let ADM_C = null, foldShow = 600, foldShowFor = "", actShow = 700, actShowFor = "";
  const secsAll = () => [["give", "🎁 Give"], ["troll", "😈 Troll"], ["jumps", "👹 Jumpscares"], ...ACTS.map(([k, n]) => [k, n]), ["battles", "⚔️ Battles"], ["players", "👥 Players"], ["online", "🟢 Online now"], ["accounts", "👤 Players: edit, pause, delete"], ["admins", "🛡️ Admins"], ["stats", "📊 Stats"], ["codes", "🔑 Codes"], ["steal", "🫳 Steal"], ["disappear", "💨 Disappear: make money vanish"], ["abuse", "🔥 Admin abuse"], ["control", "🔑 Join a player's account"], ["people", "👥 People finder"], ...ACTS2.map(([k, n]) => [k, n])];
  const secs0 = () => secsAll().filter(([k]) => k !== "admins" || isOwner);
  const MAIN = ["online", "accounts", "disappear", "give", "players", "people", "admins", "stats", "codes", "battles", "control", "steal"];
  const G0 = ["🙋 Me & players", "🌍 Everyone", "🎁 Give", "💎 VIP & vault gifts", "😈 Trolls", "🔥 Admin abuse", "🌪️ Storms", "🎨 Looks & swaps", "🎧 Skies & DJ", "🗣️ Messages", "🎉 Fun for players", "✨ Effects & takeovers"];
  const GORDER = ["🔑 Login", ...G0, "🛒 Admin shop", "💥 Giant sections", "🌟 Mega sections"];
  const kindOf = k => ACT[k] && ACT[k].kind;
  const grp0 = k => FOLDER_OF.get(k) || (/^ash_/.test(k) ? "🛒 Admin shop" : /^mg_/.test(k) ? "💥 Giant sections" : /^mx_/.test(k) ? "🌟 Mega sections" : k === "control" || /^lg_/.test(k) ? "🔑 Login" : MAIN.includes(k) ? G0[0] : k === "everyone" || k === "company" ? G0[1] : kindOf(k) === "abuse" ? G0[5] : /^g[vx]_/.test(k) ? G0[3] : kindOf(k) === "shopGift" || kindOf(k) === "avGift" || kindOf(k) === "petRide" ? G0[2]
    : k === "troll" || k === "jumps" || ["tilt", "zoom", "shakes"].includes(kindOf(k)) || ["tilt", "zoom", "shakes"].includes(k) || kindOf(k) === "animalEat" || kindOf(k) === "trollPack" ? G0[4] : /^st_/.test(k) || k === "weather" ? G0[6] : ["filters", "petSwap", "charmSwap", "bagSwap"].includes(kindOf(k)) || ["filters", "bagSwap", "petSwap", "charmSwap"].includes(k) ? G0[7]
    : ["skyK", "djK"].includes(kindOf(k)) ? G0[8] : ["adminSays", "petSays"].includes(kindOf(k)) || ["adminSays", "petSays"].includes(k) ? G0[9] : ACTS.some(([id]) => id === k) ? G0[10] : G0[11]);
  const grp = k => { let v = GRP_CACHE.get(k); if (v === undefined) { v = grp0(k); GRP_CACHE.set(k, v); } return v; };

  // 🎲 Remix: sections that were just "the same thing + a number" get a fun name and a random mix of all sorts of things
  const RX_INFO = new Map(), RX_CACHE = new Map();
  const REMIX = { has: k => RX_INFO.has(k), get: k => { const inf = RX_INFO.get(k); if (!inf) return undefined; let L = RX_CACHE.get(k); if (!L) { const [h, n, fp, gp] = inf; L = VLIST(n, 100, c => { const out = []; for (let j = 0; j < 100; j++) out.push(rxItem(h, c * 100 + j, fp, gp)); return out; }); RX_CACHE.set(k, L); if (RX_CACHE.size > 30) RX_CACHE.delete(RX_CACHE.keys().next().value); } return L; } };
  const RX_ADJ = ["Sparkly", "Wobbly", "Sneaky", "Giant", "Tiny", "Bouncy", "Spooky", "Fizzy", "Turbo", "Glowing", "Silly", "Mega", "Rainbow", "Crunchy", "Jelly", "Cosmic", "Wild", "Zappy", "Fluffy", "Slimy", "Frosty", "Blazing", "Upside-down", "Dizzy", "Ninja", "Robot", "Pirate", "Royal", "Secret", "Lucky", "Mystery", "Chaos", "Thunder", "Bubbly", "Hyper", "Golden", "Galaxy", "Jungle", "Disco", "Pixel", "Neon", "Laser", "Sticky", "Squishy", "Rocket", "Magic", "Haunted", "Grumpy", "Giggly", "Stormy", "Crystal", "Volcano", "Ocean", "Candy", "Midnight", "Sunny", "Ice", "Shadow", "Wacky", "Epic"];
  const RX_NOUN = ["Banana", "Tornado", "Dragon", "Penguin", "Llama", "Volcano", "Pizza", "Unicorn", "Robot", "Octopus", "Comet", "Taco", "Dinosaur", "Jellyfish", "Rocket", "Wizard", "Ninja", "Pickle", "Cupcake", "Monster", "Shark", "Waffle", "Goblin", "Kraken", "Hamster", "Meteor", "Donut", "Yeti", "Alien", "Narwhal", "Pancake", "Cactus", "Panda", "Zombie", "Phoenix", "Noodle", "Squid", "Gecko", "Wombat", "Popcorn", "Snowman", "Pumpkin", "Koala", "Pretzel", "Sloth", "Mummy", "Lobster", "Hedgehog", "Burrito", "Ghost", "Owl", "Muffin", "Hippo", "Cyclone", "Marshmallow", "Raccoon", "Avalanche", "Flamingo", "Meatball", "Platypus"];
  const RX_TAIL = ["Party", "Attack", "Surprise", "Madness", "Explosion", "Takeover", "Disco", "Stampede", "Rain", "Frenzy", "Parade", "Blast", "Chaos", "Mix", "Mayhem", "Dance", "Storm", "Showdown", "Invasion", "Jam", "Bonanza", "Rumble", "Carnival", "Fiesta", "Prank", "Shower", "Spin", "Zoom", "Wobble", "Boogie", "Riot", "Fever", "Fest", "Dash", "Splash", "Smash", "Bash", "Quake", "Swirl", "Blitz"];
  const RX_EM = ["🎆", "🌈", "🦄", "🐉", "🍕", "🚀", "🌪️", "👾", "🎉", "🧨", "🍩", "🐙", "☄️", "🎈", "🦖", "🧙", "🍭", "🌋", "🐧", "🛸", "🎸", "🦈", "🍌", "🤖", "🎃", "🧊", "🌟", "🪩", "🦩", "👻"];
  const rxHash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rxRand = (h, i) => { let t = (h + Math.imul(i + 1, 0x9E3779B1)) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0); };
  const RX_NUM = /(?:\s*·\s*part\s+\d[\d,]*|\s+#?\d[\d,]*|\s*\(#?\d[\d,]*\))\s*$/i;
  const RX_SKIP_KIND = new Set(["admShop"]), RX_SKIP_ID = new Set(["ownerVids", "company", "coinEvent", "hintEvent", "quickCodes", "__anyGive", "__do"]);
  const rxBase = nm => String(nm).replace(RX_NUM, "").replace(/\s+(mega|giant|ultra|super|pack|part|drop|vault|wave|set|mix)(\s+(abuse|gifts|pack))?$/i, "").replace(/^(\S+)\s+(mega|giant|ultra|super)\s+/i, "$1 ").trim();
  function remixAll(grp) {
    const used = new Set(), pools = { all: [], one: [] }, byFolder = new Map(), seenBase = new Map(), todo = [];
    for (const k of Object.keys(ACT)) {
      const a = ACT[k]; if (!a || RX_SKIP_ID.has(k) || RX_SKIP_KIND.has(a.kind) || k.startsWith("__")) continue;
      const numbered = RX_NUM.test(a.name);
      if (numbered) todo.push(k); else used.add(a.name);
      const b = rxBase(a.name), c = seenBase.get(b) || 0;
      if (c < 3) { seenBase.set(b, c + 1); const pk = a.all ? "all" : "one"; pools[pk].push(k); const fk = grp(k) + "|" + pk; if (!byFolder.has(fk)) byFolder.set(fk, []); byFolder.get(fk).push(k); }
    }
    for (const k of todo) {
      const a = ACT[k], h = rxHash(k), em = (String(a.name).match(/^\S+/) || ["🎲"])[0];
      let nm = "", t = 0;
      do { const r = rxRand(h, t++); nm = `${em.charCodeAt(0) > 255 ? em : RX_EM[r % RX_EM.length]} ${RX_ADJ[(r >>> 6) % RX_ADJ.length]} ${RX_NOUN[(r >>> 12) % RX_NOUN.length]} ${RX_TAIL[(r >>> 20) % RX_TAIL.length]}`; } while (used.has(nm) && t < 40);
      if (used.has(nm)) nm += ` ${RX_TAIL[t % RX_TAIL.length]}`;
      used.add(nm); a.name = nm;
      const pk = a.all ? "all" : "one", fp = byFolder.get(grp(k) + "|" + pk) || [], gp = pools[pk].length ? pools[pk] : fp, n = a.n || (Array.isArray(a.list) ? a.list.length : 100);
      if (!gp.length && !fp.length) continue;
      RX_INFO.set(k, [h, n, fp, gp]);
    }
    for (const row of ACTS2) { const a = ACT[row[0]]; if (a && row[1] !== a.name) row[1] = a.name; }
    for (const row of ACTS) { const a = ACT[row[0]]; if (a && row[1] !== a.name) row[1] = a.name; }
  }
  function rxItem(h, i, fp, gp) {
    for (let t = 0; t < 6; t++) {
      const r = rxRand(h, i * 7 + t), pool = fp.length && (r % 10 < 6 || !gp.length) ? fp : gp, src = pool[(r >>> 4) % pool.length], L = ACT[src].list;
      const x = L[(r >>> 9) % Math.min(L.length, 100)];
      if (!x || x.local || x.src) continue;
      const em = (String(x.n).match(/^\p{Extended_Pictographic}\S*/u) || [RX_EM[(r >>> 3) % RX_EM.length]])[0], r2 = rxRand(h, i * 7 + t + 99);
      return { n: `${em} ${RX_ADJ[r2 % RX_ADJ.length]} ${RX_NOUN[(r2 >>> 6) % RX_NOUN.length]} ${RX_TAIL[(r2 >>> 13) % RX_TAIL.length]}`, sub: String(x.n).replace(/\s*\((own scream|new scare) #\d+\)/, "").replace(/\s*·\s*(hue|colour|color)\s*[\d.]+°/gi, "").replace(/\s+(#|no\.?\s*)\d+$/i, ""), a: x.a, keep: x.keep, sw: x.sw, src };
    }
    return { n: "🎲 Surprise", sub: "A random surprise", a: {}, src: "fireworks" };
  }
  function ensureTopup() {
    if (adminTopped || !ADMIN_TOPUP) return; adminTopped = true;
    const T0 = performance.now(), cnt = new Map(); secsAll().forEach(([k]) => { const g = grp(k); cnt.set(g, (cnt.get(g) || 0) + 1); }); const T1 = performance.now(); ADMIN_TOPUP(g => cnt.get(g) || 0, GORDER);
    const T2 = performance.now(); GRP_CACHE.clear(); remixAll(grp); if (window.__packitTest) window.__topT = [T1 - T0, T2 - T1, performance.now() - T2].map(Math.round);
  }
  function renderAdmin() {
    // Sorting 40,000 sections is slow, so it is done once and kept until sections change.
    ensureTopup();
    const ck = ACTS2.length + "|" + isOwner;
    if (!ADM_C || ADM_C.k !== ck) {
      const list = secs0(), gi = new Map(list.map(([k]) => [k, GORDER.indexOf(grp(k))]));
      list.sort((a, b) => gi.get(a[0]) - gi.get(b[0]));
      const byG = new Map(GORDER.map(g => [g, []])), num = new Map();
      list.forEach((x, i) => { (byG.get(grp(x[0])) || byG.get(G0[11])).push(x); num.set(x[0], i + 1); });
      let sh = "", lg = "", inG = 0; list.forEach(([k, n], i) => { const g = grp(k); if (g !== lg) { if (lg && inG > 400) sh += `<option disabled>… ${(inG - 400).toLocaleString()} more: open the folder or search</option>`; sh += `${lg ? "</optgroup>" : ""}<optgroup label="${g}">`; lg = g; inG = 0; } if (++inG <= 400) sh += `<option value="${k}">${i + 1}. ${n}</option>`; });
      if (inG > 400) sh += `<option disabled>… ${(inG - 400).toLocaleString()} more: open the folder or search</option>`;
      ADM_C = { k: ck, secs: list, byG, num }; $("#adminSel").innerHTML = sh + "</optgroup>";
    }
    const secs = ADM_C.secs, inFolder = g => ADM_C.byG.get(g) || [];
    window.__adminSecs = secs;
    if (adminTab !== "__folder" && adminTab !== "__closed" && adminTab !== "__search") adminFolder = grp(adminTab);
    if (ADM_C.things == null) { let t = 0; for (const [k] of secs) { const a = ACT[k]; t += a ? (a.n || 100) : 1; } ADM_C.things = t; }
    let tabsH = `<div class="secHead">${secs.length.toLocaleString()} admin sections in ${GORDER.length} folders · ${bigName(ADM_C.things)} cool things</div>`;
    GORDER.forEach(g => { const inG = inFolder(g); if (!inG.length) return; const open = g === adminFolder;
      tabsH += `<button class="btn folder${open ? " open" : ""}${open && adminTab === "__folder" ? " on" : ""}" data-afold="${esc(g)}"><span>${g}</span><small>${inG.length}</small><i>${open ? "▾" : "▸"}</i></button>`;
      if (open) { const cur = inG.findIndex(x => x[0] === adminTab), from = Math.max(0, Math.min(cur - 100, inG.length - 300)), show = inG.slice(from, from + 300);
        tabsH += `<div class="folderIn">` + show.map(([k, n]) => `<button class="btn tab${k === adminTab ? " on" : ""}" data-atab="${k}"><span class="sn">${ADM_C.num.get(k)}</span>${n}</button>`).join("") + (inG.length > 300 ? `<button class="btn tab" data-afold="${esc(g)}">📂 See all ${inG.length.toLocaleString()} sections</button>` : "") + `</div>`; } });
    $("#adminTabs").innerHTML = tabsH; const selEl = $("#adminSel"); if (selEl.value !== adminTab) selEl.value = adminTab;
    if (adminTab === "__closed") { $("#adminBody").innerHTML = `<p class="muted">Pick a folder on the left to see its sections.</p><div class="foldGrid">${GORDER.map(g => `<button class="foldCard" data-afold="${esc(g)}"><b>${g}</b><small>${inFolder(g).length.toLocaleString()} sections</small></button>`).join("")}</div>`; return; }
    if (adminTab === "__search") { $("#adminBody").innerHTML = anyHtml(); return; }
    if (adminTab === "__folder") {
      const inG = inFolder(adminFolder), fq = ($("#foldQ") && $("#foldQ").value || "").toLowerCase();
      if (foldShowFor !== adminFolder + "|" + fq) { foldShowFor = adminFolder + "|" + fq; foldShow = 600; }
      const fMatch = fq ? inG.filter(([, n]) => n.toLowerCase().includes(fq)).length : inG.length;
      $("#adminBody").innerHTML = `<h3 class="foldTitle">${adminFolder} <small>${inG.length} sections</small></h3>${adminFolder === G0[7] ? RESET_ROW : ""}<input id="foldQ" class="ain" type="search" placeholder="Search these sections…" value="${esc(fq)}" style="width:100%;margin:0 0 10px">
        <div class="foldGrid">${inG.filter(([, n]) => !fq || n.toLowerCase().includes(fq)).slice(0, foldShow).map(([k, n]) => `<button class="foldCard" data-atab="${k}"><b>${n}</b><small>${ACT[k] ? (ACT[k].n || ACT[k].list.length).toLocaleString() + " things" : "Open"}</small></button>`).join("")}</div>${fMatch > foldShow ? `<div class="row"><button class="btn" id="foldMore">Show more (${(fMatch - foldShow).toLocaleString()} left)</button></div>` : ""}`;
      const fm = $("#foldMore"); if (fm) fm.onclick = () => { foldShow += 600; const y = $("#adminBody").scrollTop; renderAdmin(); $("#adminBody").scrollTop = y; };
      const fqEl = $("#foldQ"); fqEl.oninput = () => { const p = fqEl.value.length; renderAdmin(); const n = $("#foldQ"); n.focus(); n.setSelectionRange(p, p); };
      return;
    }
    const body = $("#adminBody");
    if (adminTab === "players") {
      const q = ($("#aSearch") && $("#aSearch").value || "").toLowerCase();
      const list = players.filter(p => !q || p.name.toLowerCase().includes(q));
      body.innerHTML = `<input id="aSearch" type="search" class="ain" placeholder="Search players by username…" value="${esc(q)}">
        <p class="muted">${players.length} player profile${players.length === 1 ? "" : "s"} found. Players appear here once they've created a profile at the online version (coming soon). Mark a player as a ⭐ YouTuber and they're added to your friends automatically.</p>
        <ul class="alist">${list.slice(0, 200).map(p => `<li><span class="bav">${A.draw(p.avatar)}</span><span class="bname">${esc(p.name.slice(0, 16))}${p.id === uid ? " (you)" : ""}</span><small>${(+p.best || 0).toLocaleString()} pts</small>${p.id === uid ? "" : `<button class="btn${creators.has(p.id) ? " gold" : ""}" data-yt="${esc(p.id)}">${creators.has(p.id) ? "⭐ YouTuber" : "Mark YouTuber"}</button>`}<button class="btn pri" data-pick="${esc(p.id)}">Give to</button></li>`).join("")}</ul>`;
      const s2 = $("#aSearch"); s2.oninput = renderAdmin; s2.focus(); s2.setSelectionRange(q.length, q.length);
      return;
    }
    if (adminTab === "stats") {
      const sq = ($("#sSearch") && $("#sSearch").value || "").toLowerCase();
      const ps = players.filter(p => typeof p.best === "number"), scored = ps.filter(p => p.best > 0);
      const total = scored.reduce((a, p) => a + p.best, 0), top = scored.slice().sort((a, b) => b.best - a.best);
      const newest = ps.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
      const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
      const row = p => `<li><span class="bav">${A.draw(p.avatar)}</span><span class="bname">${esc(String(p.name).slice(0, 16))}</span><small>${(+p.best || 0).toLocaleString()} pts${p.at ? " · " + ago(p.at) : ""}</small></li>`;
      const cards = [["Players", ps.length], ["Players with a score", scored.length], ["Top score", top[0] ? top[0].best : 0], ["Average best score", scored.length ? Math.round(total / scored.length) : 0],
        ["All scores added up", total], ["Active today", ps.filter(p => Date.now() - (p.at || 0) < 864e5).length], ["Your codes", myCodes.length], ["Shop items", Object.values(CATS).reduce((a, c) => a + c.list.length, 0)]];
      body.innerHTML = `<div class="statGrid">${cards.map(([l, v]) => `<div><b>${(+v).toLocaleString()}</b><small>${l}</small></div>`).join("")}</div>
        <input id="sSearch" class="ain" type="search" placeholder="Search a player's stats…" value="${esc(sq)}" style="width:100%;margin:10px 0">
        ${sq ? `<ul class="alist">${ps.filter(p => p.name.toLowerCase().includes(sq)).map(row).join("") || `<li class="muted">No players match.</li>`}</ul>` :
        `<div class="statCols"><div><h3>🏆 Top 5</h3><ul class="alist">${top.slice(0, 5).map(row).join("") || `<li class="muted">No scores yet.</li>`}</ul></div>
         <div><h3>🕒 Recently active</h3><ul class="alist">${newest.slice(0, 5).map(row).join("") || `<li class="muted">No players yet.</li>`}</ul></div></div>`}
        ${db ? "" : `<p class="muted">Stats fill in when you open this at the online version (coming soon).</p>`}`;
      const ss = $("#sSearch"); ss.oninput = () => { const p = ss.value.length; renderAdmin(); const n = $("#sSearch"); n.focus(); n.setSelectionRange(p, p); };
      return;
    }
    if (adminTab === "people") { body.innerHTML = peopleHtml(); const pq = $("#peopleQ"); pq.oninput = () => { peopleQ = pq.value; const p = pq.value.length; renderAdmin(); const n = $("#peopleQ"); n.focus(); n.setSelectionRange(p, p); }; return; }
    if (adminTab === "control") { body.innerHTML = ctlHtml(); ctlWire(); return; }
    if (adminTab === "steal") {
      body.innerHTML = stealHtml();
      $("#sCat").onchange = e => { stealCat = e.target.value; stealColl = ""; stealQ = ""; renderAdmin(); };
      const sc = $("#sColl"); if (sc) sc.onchange = e => { stealColl = e.target.value; renderAdmin(); };
      const sq = $("#sQ"); if (sq) sq.oninput = () => { stealQ = sq.value; const p = sq.value.length; renderAdmin(); const n = $("#sQ"); n.focus(); n.setSelectionRange(p, p); };
      const sn = $("#sCoins"); if (sn) sn.oninput = () => (stealCoins = Math.max(1, Math.floor(+sn.value) || 1));
      return;
    }
    if (ACT[adminTab] && ACT[adminTab].kind === "admShop") {
      const act0 = ACT[adminTab], act = REMIX.has(adminTab) ? Object.defineProperty(Object.create(act0), "list", { value: REMIX.get(adminTab) }) : act0, aq = ($("#actSearch") && $("#actSearch").value || "").toLowerCase();
      const items = act.list.map(x => [x.a.cat, find(x.a.cat, x.a.id)]).filter(([, it]) => it && (!aq || it.name.toLowerCase().includes(aq)));
      body.innerHTML = `<p class="muted">🛒 Admin shop · only admins can buy these. Admin animals cost from 1 coin up to 500 trillion; everything else costs 1 coin.${act.name.includes("pets") || /Admin [a-z]/.test(act.name) && ACT[adminTab] && act.list[0] && act.list[0].a.cat === "pets" ? " Admin pets take you to a cool admin world." : ""}</p><input id="actSearch" class="ain" type="search" placeholder="Search ${esc(act.name.replace(/^\S+ /, "").toLowerCase())}…" value="${esc(aq)}" style="width:100%;margin:8px 0">
        <p class="muted">${items.length.toLocaleString()} things in ${esc(act.name)}.</p><div class="sgrid admShopGrid">${items.slice(0, admShopShow).map(([c, it]) => card(c, it)).join("")}</div>${items.length > admShopShow ? `<div class="row"><button class="btn" id="admMore">Show more</button></div>` : ""}`;
      body.querySelectorAll("[data-look]").forEach(el => applyStyle(el, lookOf(el.dataset.look)));
      body.querySelectorAll("[data-scene]").forEach(el => { const sc = find("scenes", el.dataset.scene); el.style.background = (sc && sc.bg) || "linear-gradient(#040814,#0a0626)"; });
      const asq = $("#actSearch"); asq.oninput = () => { const p = asq.value.length; admShopShow = 60; renderAdmin(); const n = $("#actSearch"); n.focus(); n.setSelectionRange(p, p); };
      return;
    }
    if (ACT[adminTab]) {
      const act0 = ACT[adminTab], act = REMIX.has(adminTab) ? Object.defineProperty(Object.create(act0), "list", { value: REMIX.get(adminTab) }) : act0, local = act.list[0].local, aq = ($("#actSearch") && $("#actSearch").value || "").toLowerCase();
      if (actShowFor !== adminTab + "|" + aq) { actShowFor = adminTab + "|" + aq; actShow = 700; }
      let PG = null; const pageOf = match => { const L = act.list; if (L.vpage) return L.vpage(match, actShow); const all = L.map((x, i) => [x, i]).filter(([x]) => !match || match(x)); return { rows: all.slice(0, actShow), total: all.length }; };
      const moreBtn = n => n > actShow ? `<div class="row"><button class="btn" id="actMore">Show more (${(n - actShow).toLocaleString()} left)</button></div>` : "";
      const who = trollAll ? `everyone (${players.filter(p => p.id !== uid).length} players)` : targetName();
      const allNote = act.all ? `<p class="muted">${act.kind === "abuse" ? "Spawns it for <b>every player</b> playing now (and you). Everything lasts 3 minutes. Coin rains stop paying out at 500,000 coins per player for each event. Players tap the falling things to collect them." : adminTab === "company" ? "Shows the company to <b>every player</b> (and you). Everyone first sees a warning that it only stays for 2 minutes, then it fades away." : "This goes to <b>every player</b> at once (players online now, or within 10 minutes)."}</p>
        ${adminTab === "company" ? `<div class="arow"><input id="coAny" class="ain" placeholder="Type any company in the world…" maxlength="60" style="flex:1"><button class="btn pri" id="coGo">Show to everyone</button></div>` : ""}` : "";
      const rs = grp(adminTab) === G0[7] ? RESET_ROW : "";
      body.innerHTML = rs + (act.all ? allNote + `<input id="actSearch" class="ain" type="search" placeholder="Search ${esc(act.name.replace(/^\S+ /, "").toLowerCase())}…" value="${esc(aq)}" style="width:100%;margin:8px 0">
        <p class="muted">${act.list.length.toLocaleString()} things in ${esc(act.name)}.</p>
        <ul class="alist">${(PG = pageOf(aq ? x => (x.n + " " + (x.sub || "")).toLowerCase().includes(aq) : null)).rows.map(([x, i]) => `<li><span class="bname">${esc(x.n)}${x.sub ? `<br><small class="muted">${esc(x.sub)}</small>` : ""}</span><button class="btn pri" data-act="${adminTab}|${i}">${adminTab === "company" ? "Show" : "Do it"}</button></li>`).join("") || `<li class="muted">Nothing matches${adminTab === "company" ? ". Type it in the box above to show it anyway." : "."}</li>`}</ul>${moreBtn(PG.total)}`
        : (local ? `<p class="muted">${adminTab === "quickCodes" ? "Makes a random code and copies it so you can share it." : "This switches on for every player straight away."}</p>${adminTab.endsWith("Event") ? `<div class="arow"><span class="eventBanner"></span><button class="btn" id="evStop">Stop all events</button></div>` : ""}`
        : `<div class="arow"><span>Sending to: <b class="tgt">${esc(who)}</b></span>
          <button class="btn${!giftTo && !trollAll ? " pri" : ""}" id="tMe">Me (test it)</button><button class="btn${trollAll ? " pri" : ""}" id="tAll">Everyone</button><button class="btn" data-atab="players">Pick a player</button></div>`) +
        `<input id="actSearch" class="ain" type="search" placeholder="Search ${esc(act.name.replace(/^\S+ /, "").toLowerCase())}…" value="${esc(aq)}" style="width:100%;margin:8px 0">
        <p class="muted">${act.list.length.toLocaleString()} things in ${esc(act.name)}.</p>
        <ul class="alist">${(PG = pageOf(aq ? x => (x.n + " " + (x.sub || "")).toLowerCase().includes(aq) : null)).rows.map(([x, i]) => `<li><span class="bname">${x.sw ? `<i class="swatch" style="background:${x.sw}"></i>` : ""}${esc(x.n)}${x.sub ? `<br><small class="muted">${esc(x.sub)}</small>` : ""}</span><button class="btn pri" data-act="${adminTab}|${i}">Do it</button></li>`).join("") || `<li class="muted">Nothing matches.</li>`}</ul>${moreBtn(PG.total)}`);
      { const am = $("#actMore"); if (am) am.onclick = () => { actShow += 2000; const y = $("#adminBody").scrollTop; renderAdmin(); $("#adminBody").scrollTop = y; }; }
      renderEvent();
      const cg = $("#coGo"); if (cg) cg.onclick = () => { const n = $("#coAny").value.trim(); if (!n) { toast("Type a company name"); return; } sendAll("company", { name: n, sub: "" }); };
      const sx = $("#actSearch"); sx.oninput = () => { const p = sx.value.length; renderAdmin(); const n = $("#actSearch"); n.focus(); n.setSelectionRange(p, p); };
      return;
    }
    if (adminTab === "online") { subOnline(); body.innerHTML = onlineHtml(); return; }
    if (adminTab === "accounts") {
      subAccounts(); body.innerHTML = accountsHtml();
      const aq = $("#accQ"); if (aq) aq.oninput = () => { accQ = aq.value; const p = aq.value.length; renderAdmin(); const n = $("#accQ"); n.focus(); n.setSelectionRange(p, p); };
      return;
    }
    if (adminTab === "admins") {
      if (!isOwner) { body.innerHTML = `<p class="muted">Only the game's owner can choose admins.</p>`; return; }
      const q = ($("#adSearch") && $("#adSearch").value || "").toLowerCase();
      body.innerHTML = `<p class="muted">Give a player <b>admin</b> and they get this panel (except this Admins tab). Give <b>VIP</b> and they get the gem background, the golden VIP button and the VIP shop. Nobody can troll, steal from or control you, the owner, and you never show up in their player lists. Their gifts, trolls and codes only work if you also share the game with them as an <b>Editor</b> from claude.ai. Only you can add or remove admins.</p>
        <input id="adSearch" class="ain" type="search" placeholder="Search players…" value="${esc(q)}" style="width:100%;margin:8px 0">
        <ul class="alist">${players.filter(p => p.id !== uid && (!q || p.name.toLowerCase().includes(q))).slice(0, 200).map(p => `<li><span class="bav">${A.draw(p.avatar)}</span><span class="bname">${esc(p.name.slice(0, 16))}${admins.has(p.id) ? " 🛡️" : ""}${vips.has(p.id) ? " 💎" : ""}</span>${admins.has(p.id) ? `<button class="btn" data-power="${esc(p.id)}|admin|0">Remove admin</button>` : `<button class="btn pri" data-power="${esc(p.id)}|admin|1">Give admin</button>`}${vips.has(p.id) ? `<button class="btn" data-power="${esc(p.id)}|vip|0">Remove VIP</button>` : `<button class="btn gold" data-power="${esc(p.id)}|vip|1">Give VIP</button>`}${admins.has(p.id) && vips.has(p.id) ? "" : `<button class="btn pri" data-power="${esc(p.id)}|both|1">Give all</button>`}</li>`).join("") || `<li class="muted">${db ? "No players found." : "Players show up at the online version (coming soon)."}</li>`}</ul>`;
      const sa = $("#adSearch"); sa.oninput = () => { const p = sa.value.length; renderAdmin(); const n = $("#adSearch"); n.focus(); n.setSelectionRange(p, p); };
      return;
    }
    if (adminTab === "battles") { subBattles(); body.innerHTML = adminBattlesHtml(); return; }
    if (adminTab === "jumps") {
      const who = trollAll ? `everyone (${players.filter(p => p.id !== uid).length} players)` : targetName();
      const all = [{ id: "beast", name: "Backpack Beast", em: "🎒", troll: "beast" }, { id: "ghost", name: "Ghost BOO", em: "👻", troll: "jumpscare" }, ...MONSTERS];
      body.innerHTML = `<div class="arow"><span>Scaring: <b class="tgt">${esc(who)}</b></span>
          <button class="btn${!giftTo && !trollAll ? " pri" : ""}" id="tMe">Me (test it)</button><button class="btn${trollAll ? " pri" : ""}" id="tAll">Everyone</button><button class="btn" data-atab="players">Pick a player</button></div>
        <div class="jumpGrid">${all.map(m => `<button class="jcard" data-jump="${m.id}">${m.shape ? `<span class="jthumb">${monsterSvg(m)}</span>` : `<span class="jthumb em">${m.em}</span>`}<b>${m.em} ${m.name}</b><small>Scare!</small></button>`).join("")}</div>
        <p class="muted">Each monster has its own scream. Players with sound off only see it.</p>`;
      return;
    }
    if (adminTab === "troll") {
      const tq = ($("#tSearch") && $("#tSearch").value || "").toLowerCase();
      const who = trollAll ? `everyone (${players.filter(p => p.id !== uid).length} players)` : targetName();
      body.innerHTML = `<div class="arow"><span>Trolling: <b class="tgt">${esc(who)}</b></span>
          <button class="btn${!giftTo && !trollAll ? " pri" : ""}" id="tMe">Me (test it)</button><button class="btn${trollAll ? " pri" : ""}" id="tAll">Everyone</button><button class="btn" data-atab="players">Pick a player</button></div>
        <div class="arow"><span class="muted">Every troll lasts 1 min 30 sec.</span>
          <label>Coins to steal <input id="tAmt" class="ain" type="number" min="1" value="${trollAmt}"></label>
          <label>Emoji <select id="tEmoji" class="ain">${STORMS.map(([e]) => `<option ${e === trollEmoji ? "selected" : ""}>${e}</option>`).join("")}</select></label></div>
        <div class="arow"><input id="tText" class="ain" maxlength="140" placeholder="Your pop-up message…" value="${esc(trollText)}"></div>
        <input id="tSearch" class="ain" type="search" placeholder="Search trolls…" value="${esc(tq)}" style="width:100%;margin-bottom:8px">
        <p class="muted">${TROLLS.length + COMBOS.length} trolls. Search "storm", "spin", "frog"…</p>
        <ul class="alist">${TROLLS.concat(COMBOS).filter(([, n, d]) => !tq || (n + " " + d).toLowerCase().includes(tq)).map(([id, n, d]) => `<li><span class="bname"><b>${n}</b><br><small class="muted">${d}</small></span><button class="btn pri" data-troll="${id}">Do it</button></li>`).join("") || `<li class="muted">No trolls match.</li>`}</ul>
        <p class="muted">Pranks only go off if the player is in the game within 10 minutes. Stealing always happens.</p>`;
      $("#tAmt").oninput = e => (trollAmt = Math.max(1, Math.floor(+e.target.value) || 1));
      $("#tEmoji").onchange = e => (trollEmoji = e.target.value);
      $("#tText").oninput = e => (trollText = e.target.value);
      const ts = $("#tSearch"); ts.oninput = () => { const p = ts.value.length; renderAdmin(); const n = $("#tSearch"); n.focus(); n.setSelectionRange(p, p); };
      return;
    }
    if (adminTab === "disappear") { body.innerHTML = vanishHtml(); moneyWire(); const r = $("#mRange");
      r.oninput = () => { moneyAmt = sliderAmt(r.value); const kn = MONEY_KINDS.find(k => k[0] === moneyKind)[1]; $("#mAmt").innerHTML = `<b>${bigName(moneyAmt)}</b> ${kn}`; $("#vGo").textContent = `💨 Disappear ${bigName(moneyAmt)} ${kn} from ${vanAll ? "everyone" : targetName()}`; };
      $("#vMe").onclick = () => { vanAll = false; giftTo = null; renderAdmin(); }; $("#vAll").onclick = () => { vanAll = true; renderAdmin(); }; $("#vGo").onclick = vanishGo; return; }
    if (adminTab === "codes") {
      body.innerHTML = `<p class="muted">Make a code, then tell players. Each player can use each code once. They type it in the Code box next to their avatar.</p>
        <div class="arow"><input id="cName" class="ain" placeholder="CODE e.g. SUMMER2027" maxlength="24"><input id="cCoins" class="ain" type="number" min="1" placeholder="Coins" value="1000"><button class="btn pri" id="cMake">Create code</button></div>
        <p id="cMsg" class="muted"></p><input id="cSearch" class="ain" type="search" placeholder="Search your codes…" style="margin-bottom:8px;width:100%"><ul class="alist" id="cList"></ul>`;
      $("#cSearch").oninput = drawCodes;
      renderCodes();
      return;
    }
    const items = giveList();
    body.innerHTML = `<div class="arow"><span>Giving to: <b class="tgt">${esc(targetName())}</b></span>${giftTo ? `<button class="btn" id="aMe">Switch to me</button>` : ""}<button class="btn" data-atab="players">Pick a player</button></div>
      <div class="arow"><select id="aCat" class="ain">${GIVE_CATS.map(([k, n]) => `<option value="${k}" ${k === giveCat ? "selected" : ""}>${n}</option>`).join("")}</select>
      ${hasColl() ? `<select id="aColl" class="ain">${COLL.map(([t, tn]) => `<option value="${t}" ${t === giveColl ? "selected" : ""}>${tn} collection</option>`).join("")}</select>` : ""}
      ${giveCat === "coins" ? "" : `<input id="aQ" class="ain" type="search" placeholder="Search…" value="${esc(giveQ)}"><button class="btn" id="aAll">Give all ${items.length.toLocaleString()}</button>`}</div>
      ${giveCat === "coins" ? moneyHtml()
      : `<ul class="alist">${items.slice(0, 120).map(x => `<li><span class="bname">${esc(x.name)}</span><small>${x.price != null ? (x.price ? x.price.toLocaleString() + " coins" : "free") : ""}</small><button class="btn pri" data-give="${esc(x.id)}">Give</button></li>`).join("")}</ul>${items.length > 120 ? `<p class="muted">Showing 120 of ${items.length.toLocaleString()}. Search to narrow it down.</p>` : ""}`}`;
    const q2 = $("#aQ"); if (q2) { q2.oninput = () => { giveQ = q2.value; const pos = q2.value.length; renderAdmin(); const n = $("#aQ"); n.focus(); n.setSelectionRange(pos, pos); }; }
    $("#aCat").onchange = e => { giveCat = e.target.value; giveQ = ""; giveColl = ""; renderAdmin(); };
    moneyWire();
    const ac = $("#aColl"); if (ac) ac.onchange = e => { giveColl = e.target.value; renderAdmin(); };
  }
  let trollAll = false, trollDur = 90, trollAmt = 500, trollEmoji = "💩", trollText = "";
  async function sendAll(sec, a, keep) {
    const ab = ACT[sec] && (ACT[sec].kind === "abuse" || ACT[sec].kind === "ownerVid");
    if (sec === "company" || ab) { if (ab) $("#adminOv").hidden = true; runAct({ sec, a }); }
    const list = players.filter(p => p.id !== uid);
    if (!db || !list.length) { if (sec !== "company" && !ab) { $("#adminOv").hidden = true; runAct({ sec, a }); } toast(db ? "No other players yet. Showing it to you." : "Shown to you. It reaches everyone at the online version (coming soon)."); return; }
    let ok = 0;
    for (const p of list) { try { await db.collection(`gifts/${p.id}/items`).add({ troll: "act", sec, a, keep: keep ? 1 : 0, at: Date.now() }); ok++; } catch {} }
    toast(`🌍 Sent to ${ok} player${ok === 1 ? "" : "s"}`); sfx.snap();
  }
  async function sendTroll(id, extra) {
    if (id === "message" && !trollText.trim()) { toast("Type a message first"); return; }
    const g = { troll: id, dur: trollDur, amount: trollAmt, emoji: trollEmoji, text: trollText.trim().slice(0, 140), ...(extra || {}) };
    if (!trollAll && (!giftTo || giftTo.id === uid)) { $("#adminOv").hidden = true; runTroll(g); return; }
    const list = trollAll ? players.filter(p => p.id !== uid) : [giftTo];
    if (!list.length) { toast("No other players found yet"); return; }
    let ok = 0;
    for (const p of list) { try { await db.collection(`gifts/${p.id}/items`).add({ ...g, at: Date.now() }); ok++; } catch {} }
    toast(`😈 Sent to ${ok} player${ok === 1 ? "" : "s"}`); sfx.snap();
  }
  async function sendGift(g) {
    if (!giftTo || giftTo.id === uid) { const what = applyGift(g); if (g.vanish) { playSnd("pop"); poofFx(what); renderAdmin(); return; } if (g.take) { playSnd("pop"); toast(`🫳 You stole from yourself: ${what}`); } else { sfx.win(); toast(`Given to you: ${what}`); } renderAdmin(); return; }
    try {
      await db.collection(`gifts/${giftTo.id}/items`).add({ ...g, at: Date.now() });
      sfx.snap(); toast(g.vanish ? `💨 Making ${giftTo.name}'s money disappear. It happens straight away if they're playing, or next time they play.` : g.take ? `🫳 Stealing from ${giftTo.name}. It happens straight away if they're playing, or next time they play.` : `Sent to ${giftTo.name}. They get it next time they play.`);
    } catch { toast("Couldn't send that gift. Check your connection."); }
  }
  function giftFor(ids) {
    if (giveCat === "boosts") return { boosts: Object.fromEntries(ids.map(i => [i, 1])) };
    if (giveCat.startsWith("shop:")) return { items: ids.map(i => [giveCat.slice(5), i]) };
    return { avatar: ids.map(i => [giveCat.slice(3), i]) };
  }
  let myCodes = [];
  async function renderCodesQuiet() { try { const d = await db.doc(ud("codes")).get(); myCodes = d.exists ? (d.data().list || []) : []; } catch {} if (adminTab === "stats") renderAdmin(); }
  async function renderCodes() {
    try { const d = await db.doc(ud("codes")).get(); myCodes = d.exists ? (d.data().list || []) : []; } catch { myCodes = []; }
    drawCodes();
  }
  function drawCodes() {
    const ul = $("#cList"); if (!ul) return;
    const q = ($("#cSearch") && $("#cSearch").value || "").trim().toUpperCase();
    ul.innerHTML = myCodes.length ? myCodes.map((c, i) => [c, i]).filter(([c]) => !q || c.code.includes(q)).map(([c, i]) => `<li><span class="bname"><b>${esc(c.code)}</b></span><small>${(+c.coins).toLocaleString()} coins</small><button class="btn" data-delcode="${i}">Delete</button></li>`).join("") || `<li class="muted">No codes match.</li>` : `<li class="muted">No codes yet.</li>`;
  }
  $("#adminSel").addEventListener("change", e => { const b = document.createElement("button"); b.dataset.atab = e.target.value; $("#adminBody").appendChild(b); b.click(); b.remove(); });
  $("#adminOv").addEventListener("click", async e => {
    if (e.target.id === "adminOv") { $("#adminOv").hidden = true; return; }
    const t = e.target.closest("[data-atab]");
    if (t && t.dataset.atab === "players" && adminTab !== "players") adminFrom = adminTab === "troll" || adminTab === "jumps" || adminTab === "steal" || adminTab === "disappear" || ACT[adminTab] ? adminTab : "give";
    if (t) { admShopShow = 60; adminTab = t.dataset.atab; if (adminTab === "players" || adminTab === "troll" || adminTab === "stats" || adminTab === "jumps" || adminTab === "admins" || adminTab === "steal" || adminTab === "control" || adminTab === "people" || (ACT[adminTab] && !ACT[adminTab].list[0].local)) { loadPlayers(); if (adminTab === "stats" && db) renderCodesQuiet(); } return renderAdmin(); }
    if (e.target.id === "admMore") { admShopShow += 60; return renderAdmin(); }
    const ag = e.target.closest(".admShopGrid [data-get], .admShopGrid [data-equip], .admShopGrid [data-off]");
    if (ag) {
      if (!isAdmin) return;
      if (ag.dataset.off) { const sl = CATS[ag.dataset.off].slot; equip[sl] = sl === "scene" || sl === "music" || sl === "mover" ? "none" : ""; }
      else { const [cat, id] = (ag.dataset.get || ag.dataset.equip).split("|"), it = find(cat, id); if (!it) return;
        if (ag.dataset.get) { if (coins < costOf(it)) return; coins -= costOf(it); owned.add(key(cat, id)); playSnd("chaching"); toast(`🛡️ Bought ${it.name}`); }
        equip[CATS[cat].slot] = id; }
      saveShop(); applyGear(); renderCoins(); return renderAdmin();
    }
    if (e.target.closest("[data-doit]")) return doIt();
    if (e.target.closest("[data-resetme]")) { $("#adminOv").hidden = true; return resetLooks(); }
    if (e.target.closest("[data-resetall]")) { resetLooks(); return sendAll("__reset", {}); }
    const ac = e.target.closest("[data-act]");
    if (ac) {
      const [sec0, i] = ac.dataset.act.split("|"), x = (REMIX.get(sec0) || ACT[sec0].list)[+i], sec = x.src || sec0;
      if (x.local) return runLocalAct(sec, x.a);
      if (ACT[sec].kind === "ownerVid") return sendAll(sec, { ...x.a, owner: (profile && profile.name) || ownerName || "the owner" });
      if (ACT[sec].all) return sendAll(sec, x.a, x.keep);
      return sendTroll("act", { sec, a: x.a, keep: x.keep ? 1 : 0, who: trollAll ? "everyone" : giftTo ? giftTo.name : (profile && profile.name) || "you" });
    }
    if (e.target.id === "evStop") return stopEvents();
    const fo = e.target.closest("[data-afold]"); if (fo) { const g = fo.dataset.afold; if (adminFolder === g && adminTab === "__folder") { adminFolder = "~"; adminTab = "__closed"; } else { adminFolder = g; adminTab = "__folder"; } $("#adminBody").scrollTop = 0; return renderAdmin(); }
    const pt = e.target.closest("[data-ptype]"); if (pt) { peopleType = pt.dataset.ptype; peopleQ = ""; return renderAdmin(); }
    const pqb = e.target.closest("[data-pq]"); if (pqb) { peopleQ = pqb.dataset.pq; return renderAdmin(); }
    const ap = e.target.closest("[data-accpause]");
    if (ap) { const [k, v] = ap.dataset.accpause.split("|"), a = accList.find(x => x.key === k), nm = a ? a.name : k;
      ctlMerge(k, { paused: v === "1", name: nm, at: Date.now() }).then(() => toast(v === "1" ? `⏸️ Paused ${nm}. They can't play until you un-pause them.` : `▶️ ${nm} can play again`)).catch(() => toast("Couldn't change that. Only the owner can."));
      return; }
    const aed = e.target.closest("[data-accedit]");
    if (aed) { const k = aed.dataset.accedit, a = accList.find(x => x.key === k), sc = a && players.find(p => p.id === a.cuid + "_" + k);
      accEdit = { key: k, avatar: A.clean(sc && sc.avatar ? sc.avatar : A.DEFAULT), role: (sc && sc.role) || "", does: (sc && sc.does) || "" };
      renderAdmin(); $("#adminBody").scrollTop = 0; return; }
    if (e.target.closest("[data-aecancel]")) { accEdit = null; return renderAdmin(); }
    if (e.target.closest("[data-aerand]") && accEdit) { Object.keys(A.PARTS).forEach(part => { const l = AE_BASE(part).filter(x => part === "body" || x.id !== "none" || Math.random() < .5); accEdit.avatar[part] = l[Math.floor(Math.random() * l.length)].id; }); return renderAdmin(); }
    if (e.target.closest("[data-aedefault]") && accEdit) { accEdit.avatar = A.clean(A.DEFAULT); return renderAdmin(); }
    if (e.target.closest("[data-aesave]") && accEdit) {
      const ed = accEdit, a = accList.find(x => x.key === ed.key), edit = { at: Date.now(), avatar: { ...ed.avatar }, role: $("#aeRole").value, does: $("#aeDoes").value.trim().slice(0, 40) };
      (async () => { try {
        await ctlMerge(ed.key, { edit, name: a ? a.name : ed.key });
        if (a) { const pid = a.cuid + "_" + ed.key, sc = players.find(p => p.id === pid); if (sc) { const nw = { ...sc, avatar: edit.avatar, role: edit.role, does: edit.does }; delete nw.id; await db.doc("scores/" + pid).set(nw).catch(() => {}); Object.assign(sc, { avatar: edit.avatar, role: edit.role, does: edit.does }); } }
        if (ed.key === ACC.key) applyAdminEdit({ edit });
        accEdit = null; toast(`✏️ Saved ${a ? a.name : ed.key}'s profile`); renderAdmin();
      } catch { toast("Couldn't save that profile."); } })();
      return; }
    const adl = e.target.closest("[data-accdel]");
    if (adl) { const k = adl.dataset.accdel, a = accList.find(x => x.key === k); if (!a) return;
      // Tap twice to delete (browser pop-ups are blocked on claude.ai).
      if (adl.dataset.sure !== "1") { adl.dataset.sure = "1"; adl.textContent = `⚠️ Tap again to delete ${a.name} for good`; setTimeout(() => { if (adl.isConnected) { adl.dataset.sure = ""; adl.textContent = "🗑️ Delete"; } }, 5000); return; }
      (async () => { try {
        await db.doc("acctctl/" + k).set({ deletedAt: Date.now(), name: a.name });
        await db.doc("accounts/" + k).delete();
        const pid = a.cuid + "_" + k; await db.doc("scores/" + pid).delete().catch(() => {});
        if (adminDocs.has(pid)) await db.doc("admins/" + pid).delete().catch(() => {});
        players = players.filter(p => p.id !== pid); toast(`🗑️ Deleted ${a.name}`);
      } catch { toast("Couldn't delete that player."); } })();
      return; }
    const cg = e.target.closest("[data-ctlgo]"); if (cg) { ctlP = players.find(x => x.id === cg.dataset.ctlgo) || null; adminTab = "control"; return renderAdmin(); }
    const cp = e.target.closest("[data-ctlpick]");
    if (cp) { ctlP = cp.dataset.ctlpick === uid || cp.dataset.ctlpick === "me" ? { id: uid || "me", name: (profile && profile.name) || "you" } : players.find(x => x.id === cp.dataset.ctlpick) || null; return renderAdmin(); }
    const cb = e.target.closest("[data-ctl]");
    if (cb) return ctlClick(cb.dataset.ctl);
    const st = e.target.closest("[data-steal]");
    if (st) {
      const g = stealPayload(st.dataset.steal);
      if (!trollAll && (!giftTo || giftTo.id === uid)) { $("#adminOv").hidden = true; runStealPick(g); return; }
      const list = trollAll ? players.filter(p => p.id !== uid) : [giftTo]; let ok = 0;
      for (const p of list) { try { await db.collection(`gifts/${p.id}/items`).add({ ...g, at: Date.now() }); ok++; } catch {} }
      toast(`🫳 Steal sent to ${ok} player${ok === 1 ? "" : "s"}`); sfx.snap(); return;
    }
    const pw = e.target.closest("[data-power]");
    if (pw && isOwner && db) {
      const [id, what, on] = pw.dataset.power.split("|"), p = players.find(x => x.id === id), cur = adminDocs.get(id) || {};
      const next = { admin: admins.has(id), vip: vips.has(id) };
      if (what === "admin" || what === "both") next.admin = on === "1";
      if (what === "vip" || what === "both") next.vip = on === "1";
      try {
        if (!next.admin && !next.vip) await db.doc(`admins/${id}`).delete();
        else await db.doc(`admins/${id}`).set({ name: p ? p.name : cur.name || "", at: Date.now(), admin: next.admin, vip: next.vip });
        toast(`${p ? p.name : "They"}: ${next.admin ? "🛡️ admin" : "no admin"} · ${next.vip ? "💎 VIP" : "no VIP"}`);
      } catch { toast("Couldn't change that"); }
      return;
    }
    const yt = e.target.closest("[data-yt]");
    if (yt) {
      const p = players.find(x => x.id === yt.dataset.yt); if (!p || !db) return;
      try {
        if (creators.has(p.id)) { await db.doc(`creators/${p.id}`).delete(); toast(`${p.name} is no longer marked as a YouTuber`); }
        else {
          await db.doc(`creators/${p.id}`).set({ name: p.name, at: Date.now() });
          await db.collection(`gifts/${p.id}/items`).add({ coins: 2000, note: "YouTuber welcome", at: Date.now() });
          toast(`⭐ ${p.name} is a YouTuber, now your friend, and got 2,000 coins`);
        }
      } catch { toast("Couldn't change that"); }
      return;
    }
    const jp = e.target.closest("[data-jump]");
    if (jp) { const id = jp.dataset.jump; return id === "beast" ? sendTroll("beast") : id === "ghost" ? sendTroll("jumpscare") : sendTroll("monster", { m: id }); }
    const bp = e.target.closest("[data-bpts]");
    if (bp) { const [bid, pid, n] = bp.dataset.bpts.split("|"), b = adminBattles.find(x => x.id === bid); if (b) { const bonus = { ...(b.bonus || {}) }; bonus[pid] = (+bonus[pid] || 0) + +n; try { await db.doc(`battles/${bid}`).update({ bonus }); toast("Points changed"); } catch { toast("Couldn't change that battle"); } } return; }
    const bt = e.target.closest("[data-btroll]");
    if (bt) { const [pid, name] = bt.dataset.btroll.split("|"); giftTo = pid === uid ? null : { id: pid, name }; trollAll = false; adminTab = "troll"; return renderAdmin(); }
    const bc = e.target.closest("[data-bcancel]");
    if (bc) { try { await db.doc(`battles/${bc.dataset.bcancel}`).update({ status: "cancelled" }); toast("Battle cancelled"); } catch { toast("Couldn't cancel it"); } return; }
    const tr = e.target.closest("[data-troll]");
    if (tr) return sendTroll(tr.dataset.troll);
    if (e.target.id === "tMe") { giftTo = null; trollAll = false; return renderAdmin(); }
    if (e.target.id === "tAll") { trollAll = true; return renderAdmin(); }
    const pk = e.target.closest("[data-pick]");
    if (pk) { const p = players.find(x => x.id === pk.dataset.pick); giftTo = p && p.id !== uid ? p : null; trollAll = false; vanAll = false; adminTab = adminFrom; return renderAdmin(); }
    if (e.target.id === "aMe") { giftTo = null; return renderAdmin(); }
    const mk = e.target.closest("[data-mkind]"); if (mk) { moneyKind = mk.dataset.mkind; return renderAdmin(); }
    const mq = e.target.closest("[data-mquick]"); if (mq) { moneyAmt = +mq.dataset.mquick; return renderAdmin(); }
    const ms = e.target.closest("[data-msteal]"); if (ms) { moneySteal = ms.dataset.msteal === "1"; return renderAdmin(); }
    if (e.target.id === "mGive") return sendGift(moneySteal ? { take: { [moneyKind]: moneyAmt } } : { [moneyKind]: moneyAmt, big: 1 });
    const qk = e.target.closest("[data-quick]");
    if (qk) return sendGift({ coins: +qk.dataset.quick });
    if (e.target.id === "aGiveCoins") { const n = Math.floor(+$("#aCoins").value); if (n > 0) sendGift({ coins: n }); return; }
    const gv = e.target.closest("[data-give]");
    if (gv) return sendGift(giftFor([gv.dataset.give]));
    if (e.target.id === "aAll") return sendGift(giftFor(giveList().map(x => x.id)));
    if (e.target.id === "cMake") {
      const code = normCode($("#cName").value), n = Math.floor(+$("#cCoins").value), m = $("#cMsg");
      if (code.length < 4) { m.textContent = "Codes need at least 4 letters or numbers."; return; }
      if (!(n > 0)) { m.textContent = "Enter how many coins it gives."; return; }
      try {
        await db.doc(`codes/${await codeHash(code)}`).set({ coins: n, active: true, at: Date.now() });
        myCodes = myCodes.filter(c => c.code !== code).concat([{ code, coins: n, at: Date.now() }]);
        await db.doc(ud("codes")).set({ list: myCodes });
        m.textContent = `Code ${code} is live: it gives ${n.toLocaleString()} coins.`; renderCodes();
      } catch { m.textContent = "Couldn't save the code. Try again."; }
      return;
    }
    const dc = e.target.closest("[data-delcode]");
    if (dc) {
      const c = myCodes[+dc.dataset.delcode];
      try { await db.doc(`codes/${await codeHash(c.code)}`).delete(); myCodes.splice(+dc.dataset.delcode, 1); await db.doc(ud("codes")).set({ list: myCodes }); renderCodes(); toast(`Deleted ${c.code}`); } catch { toast("Couldn't delete that code."); }
    }
  });
  $("#adminBtn").onclick = () => { if (isAdmin) return openAdmin(); if (canAdmin) ACC.adminGate(db, cuid).then(ok => { if (ok) { becomeOwner(); openAdmin(); } }); };
  $("#adminClose").onclick = () => ($("#adminOv").hidden = true);
  addEventListener("keydown", e => { if (e.key === "Escape") { $("#adminOv").hidden = true; $("#codeOv").hidden = true; } });

  /* ---------------- how to play ---------------- */
  /* ---------------- tutorial: red circles around everything ---------------- */
  const MENU_STEPS = [["#playBig", "Tap Play to pack a new bag. Every bag gets a little harder."], [".moreModes > summary", "Want it harder, or a special trip? Pick it here."], ["#shopBtn", "Spend your coins in the shop: backpacks, pets, music and more."], [".avBtn.player", "This is you. Tap to change your look."], [".hubRow", "More to do: play with friends, your stuff, daily prizes and help."]];
  const GAME_STEPS = [["#shelf", "Your items for the trip. Drag one onto the backpack."], ["#grid", "The backpack. Every item has to fit, with no gaps."], ["#rotate", "Turn the picked item. You can also double tap an item, or press R."],
    ["#hint", "Stuck? A hint packs one item for you."], ["#undo", "Undo your last move."], ["#reset", "Start this trip again."], ["#time", "Your time. In Never-ending it counts down."], ["#score", "Your points."], ["#boosts", "Power-ups you bought from the shop."], ["#back", "Back to the menu. Have fun packing!"]];
  function runTour(steps, doneKey) {
    let i = 0; const ov = $("#tut"), ring = $("#tutRing"), tip = $("#tutTip");
    const end = () => { ov.hidden = true; LS.set(doneKey, true); LS.set("packit.seenHelp", true); removeEventListener("resize", draw); };
    function draw() {
      while (i < steps.length) { const el = document.querySelector(steps[i][0]); if (el && el.getClientRects().length && !el.closest("[hidden]")) break; i++; }
      if (i >= steps.length) return end();
      const el = document.querySelector(steps[i][0]); el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect(), pad = 14;
      Object.assign(ring.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
      ring.style.animation = "none"; void ring.offsetWidth; ring.style.animation = "";
      tip.querySelector("p").textContent = steps[i][1]; tip.querySelector("small").textContent = `${i + 1} of ${steps.length}`;
      tip.querySelector("[data-tut=next]").textContent = i === steps.length - 1 ? "Got it!" : "Next ▶";
      const below = r.bottom + 200 < innerHeight;
      tip.style.top = (below ? r.bottom + pad + 12 : Math.max(8, r.top - pad - 12 - tip.offsetHeight)) + "px";
      tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2)) + "px";
      tip.querySelector("[data-tut=next]").focus();
    }
    ov.hidden = false;
    ov.onclick = e => { const b = e.target.closest("[data-tut]"); if (!b) return; if (b.dataset.tut === "skip") return end(); i++; sfx.pick(); draw(); };
    addEventListener("resize", draw);
    requestAnimationFrame(draw);
  }

  /* ---------------- first-time tutorial: must be finished, shows once ---------------- */
  const shown = sel => { const e = document.querySelector(sel); return !!e && !e.hidden; };
  const cnt = k => window[k] || 0;
  const FT = [
    { at: "#playBig", say: "👋 Welcome to Pack It! Press <b>Play</b> to start your first trip.", allow: "#playBig", done: () => !$("#game").hidden && S && S.puzzle && $("#loading").hidden },
    { at: ".hud .trip", say: "This is your trip. Every item on the shelf has to fit in this trip's backpack. There is only <b>one</b> way they all fit." },
    { at: "#round", say: "Your <b>round</b>. Every bag you pack, the next one gets bigger, with more items." },
    { at: "#score", say: "Your <b>points</b>. Pack fast, with few moves and no hints, for more points. Points move you up the 600 ranks." },
    { at: "#time", say: "Your <b>time</b>. In Never-ending mode it counts down, so be quick!" },
    { at: "#moves", say: "How many <b>moves</b> you've made. Fewer moves = more points." },
    { at: "#reset", say: "🧹 <b>Unpack</b> takes everything out of the bag so you can start again." },
    { at: "#shopBtn2", say: "🛒 The <b>Shop</b>. Press it to look inside!", allow: "#shopBtn2", act: 1, done: () => shown("#shop") },
    { at: "#shopClose", say: "Here you spend coins on backpacks, pets, outfits, music and <b>power-ups</b>. Now press ✕ to <b>close the shop</b>.", act: 1, done: () => !shown("#shop") },
    { at: "#saveBtn", say: "💾 <b>Save</b> keeps your progress safe, so you can carry on later on any device." },
    { at: "#helpBtn2", say: "❓ Press <b>How to play</b> to open the help.", allow: "#helpBtn2", act: 1, done: () => shown("#help") },
    { at: "#helpClose", say: "The rules are always here if you forget. Press <b>Let's pack</b> to close it.", act: 1, done: () => !shown("#help") },
    { at: "#musicTog2", say: "🎵 Music on or off. 🔊 next to it turns sounds on or off." },
    { at: "#boosts", say: "⚡ Power-ups you buy in the shop show here: more time, skip a bag, double coins and more." },
    { at: "#back", say: "⬅️ This takes you to the home screen. You can't use it yet: first, let's pack!" },
    { at: "#shelf", say: "Packing, step 1: <b>pick up an item</b>. Your items are at the bottom. Tap one, or press on it and <b>start dragging it around</b>.", ok: "✅ You picked it up! It glows so you know which one you've got.", allow: "#shelf,#grid,#bagwrap", act: 1, start: () => { FTs.rot = cnt("__tutRot"); }, done: () => S && (S.sel >= 0 || S.place.some(Boolean) || cnt("__tutRot") > FTs.rot) },
    { at: "#rotate", say: "Packing, step 2: <b>turn it</b> so it fits. Three ways: press 🔄 <b>Rotate</b>, <b>double tap</b> the item, or press <b>R</b> on a keyboard.", ok: "✅ It turned! Keep turning until its shape fits a gap in the bag.", allow: "#rotate,#shelf,#grid,#bagwrap", act: 1, start: () => { FTs.rot = cnt("__tutRot"); }, done: () => cnt("__tutRot") > FTs.rot },
    { at: "#grid", say: "Packing, step 3: <b>drag it into the bag</b>. Press on the item, keep holding, move it over the backpack and let go. It snaps into the squares.", ok: "✅ It's in the bag! Items can't overlap, and nothing goes on the striped pockets.", allow: "#grid,#bagwrap,#shelf,#rotate", act: 1, done: () => S && S.place.some(Boolean) },
    { at: "#undo", say: "Packing, step 4: made a mistake? Press ↩️ <b>Undo</b> to take back your last move.", ok: "✅ Undo took it back out. You can undo as many times as you like.", allow: "#undo", act: 1, start: () => { FTs.un = cnt("__tutUndo"); }, done: () => cnt("__tutUndo") > FTs.un },
    { at: "#grid", say: "Packing, step 5: <b>drag an item into the bag</b> again. Tip: you can drag items <b>out</b> of the bag too, to move them somewhere else.", ok: "✅ Great packing!", allow: "#grid,#bagwrap,#shelf,#rotate", act: 1, done: () => S && S.place.some(Boolean) },
    { at: "#hint", say: "Stuck? Press 💡 <b>Hint</b> and it packs one item in the right spot for you. You only get a few, so use them wisely!", ok: "✅ The hint packed one item in its right spot.", allow: "#hint", act: 1, skip: () => !S || S.hints <= 0, start: () => { FTs.hi = cnt("__tutHint"); }, done: () => cnt("__tutHint") > FTs.hi },
    { note: true },
    { solve: true, coach: 1, say: "Fill the whole backpack!", block: "#back,#shopBtn2,#helpBtn2,#toMenu,#next", done: () => S && S.done },
    { at: "#saveBtn", ok: "✅ Saved!", say: "🎉 You did it! You won coins and points. Now press <b>Save</b> so your progress is saved.", allow: "#saveBtn", act: 1, start: () => { window.__tutSaved = false; }, done: () => window.__tutSaved },
    { at: "#back", say: "That's how you play! Now press this to <b>leave the game</b> and go to the <b>home screen</b>, so I can show you everything else.", allow: "#back", act: 1, done: () => !$("#menu").hidden },
    { at: "#playBig", say: "This is the home screen. <b>Play</b> starts your next trip. <b>Continue</b> (when you see it) carries on a saved game." },
    { at: ".moreModes > summary", say: "Press here to <b>choose how hard</b> it is, or pick a trip.", allow: ".moreModes > summary", act: 1, done: () => { const d = document.querySelector(".moreModes"); return !!d && d.open; } },
    { at: ".moreModes", say: "<b>Easy, Medium, Hard, Extreme</b> and <b>Never-ending</b> (a countdown that never stops). You can also search 70,000 trips: Japan, skiing, the beach…" },
    { at: "#rankChip", say: "Your <b>rank</b>. Press it to see all 600 ranks.", allow: "#rankChip", act: 1, done: () => shown("#ranksOv") },
    { at: "#ranksClose", say: "Win bags to earn points and climb the ranks. Press ✕ to <b>close</b>.", act: 1, done: () => !shown("#ranksOv") },
    { at: ".avBtn.player", say: "This is <b>you</b>! Tap it any time to change your avatar's look, name tag and more." },
    { at: "#menu .coins", say: "🪙 Your <b>coins</b>. You win coins for every bag you pack. Spend them in the shop." },
    { at: "#menu .gemPill", say: "💎 Gems and 💠 diamonds. Press here to see them.", allow: ".gemPill", act: 1, done: () => shown("#swapOv") },
    { at: "#swapOv .swapCard", say: "1 gem = 1 million coins. 1 diamond = 1 billion coins! Press outside the box or ✕ to <b>close</b>.", act: 1, done: () => !shown("#swapOv") },
    { at: "#shopBtn", say: "🛒 The <b>Shop</b>: backpacks, pets, music, outfits, power-ups and VIP things." },
    { at: "#musicTog", say: "🎵 Music on or off." },
    { at: '[data-hub="social"]', say: "Press <b>Play with others</b>.", allow: '[data-hub="social"]', act: 1, done: () => shown("#hub-social") },
    { at: "#hub-social", say: "👥 Add <b>friends</b>, battle them in <b>VS</b>, see the <b>Top 100</b>, and type secret <b>codes</b> for prizes." },
    { at: '[data-hub="me"]', say: "Press <b>My stuff</b>.", allow: '[data-hub="me"]', act: 1, done: () => shown("#hub-me") },
    { at: "#hub-me", say: "🎒 Everything you own, your <b>badges</b> and your <b>stats</b>." },
    { at: '[data-hub="fun"]', say: "Press <b>Daily fun</b>.", allow: '[data-hub="fun"]', act: 1, done: () => shown("#hub-fun") },
    { at: "#hub-fun", say: "🎁 Come back every day for a <b>daily prize</b>, a <b>spin</b>, <b>quests</b> and mini games." },
    { at: '[data-hub="help"]', say: "Press <b>Help</b>.", allow: '[data-hub="help"]', act: 1, done: () => shown("#hub-help") },
    { at: "#hub-help", say: "❓ How to play, and <b>🎓 Full tutorial</b> to do this tutorial again." },
    { at: "#menu .coins", say: "🏆 <b>How to beat the game:</b> collect <b>10 googol coins</b>! That's a 1 with <b>101 zeros</b> after it. Pack bags, win prizes, swap gems and diamonds, and save up!" },
    { at: "#playBig", say: "That's everything! 🎓 You finished the tutorial. Have fun packing! 🎒", last: 1 },
  ];
  const FTs = { i: -1, timer: 0, rot: 0 };
  if (window.__packitTest) { window.__S = () => S; window.__ACT = ACT; }
  function ftAllowed(t) {
    const st = FT[FTs.i]; if (!st) return true;
    if (!t.closest) return false;
    // ways out of the tutorial are always locked
    if (t.closest("#logoutBtn,#loginNew,#tutBtn,#toMenu,#next")) return false;
    if (st.solve && t.closest(st.block)) return false;
    if (t.closest("#tutTip,#tutNote,.toast")) return true;
    // never block another pop-up (admin password, birthday, swap…): those sit above the tutorial
    if (t.closest && t.closest('.overlay,[role="dialog"]:not(#tut),[aria-modal="true"]:not(#tut)')) return true;
    if (st.solve) return !(t.closest && t.closest(st.block)) && !!(t.closest && t.closest("#game"));
    return !!(st.allow && t.closest && t.closest(st.allow));
  }
  function ftBlock(e) {
    if (FTs.i < 0) return;
    if (ftAllowed(e.target)) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation && e.stopImmediatePropagation();
    if (e.type === "click") { const tip = $("#tutTip"); tip.classList.remove("ftShake"); void tip.offsetWidth; tip.classList.add("ftShake"); }
  }
  ["pointerdown", "mousedown", "touchstart", "click", "dblclick"].forEach(ev => document.addEventListener(ev, ftBlock, { capture: true, passive: false }));
  function ftFinish() {
    clearInterval(FTs.timer); FTs.i = -1; FTs.replay = false; LS.set("packit.firstTut", "done"); $("#tutTip").querySelector("[data-tut=skip]").textContent = "Skip"; LS.set("packit.seenHelp", true);
    const ov = $("#tut"); ov.hidden = true; ov.classList.remove("ft", "ftSolve"); $("#ftBar").hidden = true; $("#tutTip").style.display = ""; const n = $("#tutNote"); if (n) n.remove();
    $("#tutTip").querySelector("[data-tut=skip]").hidden = false;
    sfx.win && sfx.win(); toast("🎓 Tutorial done! Have fun packing.");
  }
  function ftGo(i) {
    FTs.i = i; LS.set("packit.firstTut", i);
    const st = FT[i]; if (!st) return ftFinish();
    if (st.skip && st.skip()) return ftGo(i + 1);
    st.start && st.start();
    const ov = $("#tut"), ring = $("#tutRing"), tip = $("#tutTip");
    ov.hidden = false; ov.classList.add("ft"); ov.classList.toggle("ftSolve", !!st.solve);
    const old = $("#tutNote"); if (old) old.remove();
    if (st.note) {
      ring.style.display = "none"; tip.style.display = "none";
      const n = document.createElement("div"); n.id = "tutNote";
      n.innerHTML = `<div class="ftCard"><div class="ftBig">🎒</div><h2>Your turn!</h2><p>You will have to try to solve this puzzle yourself. Fill the <b>full backpack</b> with your items at the bottom.</p><p>There is <b>one combination</b> for each one. Only one way makes everything fit!</p><p>Press <b>💾 Save</b> when done, so your progress is saved.</p><p class="muted">I'll keep helping you while you pack. Watch the green box at the top!</p><button class="btn pri" data-ftnote="1">OK, I'll try! ▶</button></div>`;
      ov.appendChild(n); n.querySelector("[data-ftnote]").onclick = () => { sfx.pick(); ftGo(FTs.i + 1); };
      return;
    }
    tip.style.display = st.solve ? "none" : ""; ring.style.display = st.solve ? "none" : ""; $("#ftBar").hidden = !st.solve;
    if (!tip.querySelector(".ftCoach")) { const c = document.createElement("div"); c.className = "ftCoach"; tip.querySelector("p").after(c); }
    { const c = tip.querySelector(".ftCoach"); c.innerHTML = ftCoach(st); c.hidden = !c.innerHTML; }
    tip.querySelector("p").innerHTML = st.say;
    tip.querySelector("small").textContent = `${st.solve ? "🧩 Solve the puzzle" : st.act || i === 0 ? "👆 Press it to carry on" : "📖 Read, then Next"} · step ${i + 1} of ${FT.length}`;
    const sk = tip.querySelector("[data-tut=skip]"); sk.hidden = true;
    const nx = tip.querySelector("[data-tut=next]"); nx.hidden = !!(st.done || st.solve); nx.textContent = st.last ? "Let's play! 🎒" : "Next ▶";
    ftDraw();
  }
  function ftDraw() {
    const st = FT[FTs.i]; if (!st || st.note) return;
    const ring = $("#tutRing"), tip = $("#tutTip");
    if (st.solve) { const sh = $("#shelf").getBoundingClientRect(); tip.style.top = Math.max(8, Math.min(innerHeight - tip.offsetHeight - 8, sh.top - tip.offsetHeight - 6)) + "px"; tip.style.left = Math.max(8, innerWidth / 2 - tip.offsetWidth / 2) + "px"; return; }
    const el = [...document.querySelectorAll(st.at)].find(x => x.getClientRects().length && !x.closest("[hidden]"));
    if (!el) { ring.style.display = "none"; tip.style.top = "40%"; tip.style.left = Math.max(8, innerWidth / 2 - tip.offsetWidth / 2) + "px"; return; }
    ring.style.display = "";
    const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) { el.scrollIntoView({ block: "center" }); return; }
    const pad = 12, key = [r.left, r.top, r.width, r.height].map(Math.round).join();
    if (ring.dataset.k !== key) { ring.dataset.k = key; Object.assign(ring.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" }); }
    const below = r.bottom + pad + 12 + tip.offsetHeight < innerHeight;
    tip.style.top = (below ? r.bottom + pad + 12 : Math.max(8, r.top - pad - 12 - tip.offsetHeight)) + "px";
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2)) + "px";
  }
  const FT_TIPS = ["Put the big items in first, then fill the gaps with small ones.", "Striped squares are pockets: nothing goes there.", "Item in the wrong spot? Drag it out of the bag, or press ↩️ Undo.", "Every square must be filled. No gaps!", "There's only one way everything fits. Stuck? Try turning things.", "Press 🧹 Unpack to take everything out and start again.", "Still stuck? Press 💡 Hint."];
  function ftCoach(st) {
    if (!S || !S.puzzle || $("#game").hidden || !(st.coach || (st.act && (st.at === "#grid" || st.at === "#shelf")))) return "";
    const its = items(), left = its.filter((_, i) => !S.place[i]).length, nm = i => esc((its[i] && its[i].name) || "it");
    let line;
    if (drag && drag.moved) line = `✋ You're holding <b>${nm(drag.i)}</b>! Move it over the bag and let go where it fits. Press <b>R</b> or double tap to turn it.`;
    else if (S.sel >= 0 && !S.place[S.sel]) line = `👉 You've picked up <b>${nm(S.sel)}</b>. Drag it into an empty spot in the bag. Doesn't fit? Turn it: 🔄 Rotate, double tap, or R.`;
    else if (S.sel >= 0) line = `👉 <b>${nm(S.sel)}</b> is in the bag. Drag it to move it, or turn it with 🔄 Rotate.`;
    else line = `🎒 <b>${left}</b> item${left === 1 ? "" : "s"} left at the bottom. Tap one to pick it up, or press on it and drag it.`;
    if (st.coach) line += `<br><span class="muted">💡 ${FT_TIPS[Math.floor(Date.now() / 8000) % FT_TIPS.length]}</span>`;
    return line;
  }
  function ftTick() {
    const st = FT[FTs.i]; if (!st) return;
    const co = ftCoach(st), cel = $("#tutTip .ftCoach"); if (cel && cel.innerHTML !== co) { cel.innerHTML = co; cel.hidden = !co; }
    const bar = $("#ftBar"); if (st.solve) { const html = `<small>🧩 Solve the puzzle · I'll help you</small><b class="ftHead">${st.say}</b>${co}`; if (bar.innerHTML !== html) bar.innerHTML = html; bar.hidden = false; } else bar.hidden = true;
    if (FTs.i > FT.indexOf(FT.find(x => x.solve)) && FTs.i < FT.findIndex(x => x.at === "#playBig" && FT.indexOf(x) > 0)) $("#win").hidden = true;
    if (st.done && st.done()) { sfx.pick(); const was = FTs.i; FTs.i = -2;
      if (st.ok) { $("#tutTip p").innerHTML = st.ok; const c = $("#tutTip .ftCoach"); if (c) c.hidden = true; $("#tutTip small").textContent = "👍 Well done"; }
      setTimeout(() => ftGo(was + 1), st.solve ? 1600 : st.ok ? 1500 : 350); return; }
    if (FTs.i >= 0) ftDraw();
  }
  function firstTutorial() {
    if (FTs.i !== -1 && FTs.i !== undefined && FTs.i >= 0) return;
    let at = LS.get("packit.firstTut", 0); if (at === "done") return;
    // after a reload: start again from the right place
    at = !$("#game").hidden && S && S.puzzle ? Math.max(1, Math.min(+at || 1, FT.findIndex(x => x.solve))) : 0;
    $("#updOv") && ($("#updOv").hidden = true);
    clearInterval(FTs.timer); FTs.timer = setInterval(ftTick, 250);
    ftGo(at);
  }
  $("#tut").addEventListener("click", e => { if (e.target.closest("[data-tut=skip]") && $("#tut").classList.contains("ft")) { e.stopImmediatePropagation(); return; }
    const b = e.target.closest("[data-tut=next]"); if (!b || !$("#tut").classList.contains("ft")) return; e.stopImmediatePropagation(); const st = FT[FTs.i]; if (!st || st.done) return; sfx.pick(); ftGo(FTs.i + 1); }, true);
  addEventListener("resize", () => FTs.i >= 0 && ftDraw());
  $("#tutBtn").onclick = () => { if (FTs.i >= 0) return; FTs.replay = true; document.querySelectorAll(".hubSheet").forEach(x => (x.hidden = true)); LS.set("packit.firstTut", 0); firstTutorial(); };

  /* ---------------- updates: "Updating…", then NEW highlights ---------------- */
  // Each time the game gets new stuff, BUILD changes and WHATS_NEW / NEW_MARKS list it.
  const BUILD = "2026-12-20.58";
  const WHATS_NEW = ["🧠 Talk to AI now follows the whole conversation, answers your questions and shares its own ideas", "📋 Chat now keeps a list of everyone you've chatted with, players and AIs. ➕ New chat starts with someone new, and your AI chats talk much better", "🤖 Chat → Talk to AI: give your AI any name and chat with it about cool stuff and what's happening now (in the claude.ai version)", "🎬 Admin: 7 million Owner videos! Press one and everyone playing watches a 2-minute show about the owner and how Pack It started", "💬 New Chat button next to Shop! Talk to everyone or to one player. Mean or rude words get changed into nice ones", "🎲 Admin: no more \"same thing + a number\". Every numbered section now has a fun name and a random mix of all sorts of cool things", "✖️20 Admin has 20 times as many cool things: the new sections have 160,000 things each", "👻 Admin: 1,000 brand new jumpscares, in 😈 Trolls → 👻 1,000 new jumpscares", "💨 Admin: Disappear makes anyone's coins, gems or diamonds vanish, from 1 all the way to 10 googol. Poof, gone forever!", "🚀 Admin's biggest update ever: every folder now has 8,000 sections, new sections have 8,000 cool things each, plus 6,000 brand new trolls", "🫳 Admin: steal coins, gems or diamonds from anyone, from 1 all the way to 10 googol", "💰 Admin: give coins, gems or diamonds, anything from 1 all the way to 10 googol", "🏆 Beat the game by collecting 10 googol coins (a 1 with 101 zeros)! A giant sign tells you when you do", "🧑‍🏫 The tutorial now helps you the whole time you pack: how to pick up, drag, turn and drop every item, with tips", "🎓 The tutorial now has you press the real buttons: open the shop, help, ranks, gems and every section. There's no way to skip it or leave until it's done", "❓ Help → 🎓 Full tutorial plays the whole tutorial again, any time", "🎓 New players get a step-by-step tutorial: press Play, learn every button, turn and pack your first item, solve the bag, save, then a tour of the home screen", "🌍 The website is online! Log in with your username and password on any device, and play with everyone", "🔎 Admin: Players search finds usernames however you type them (spaces, capitals or not)", "🚧 Giant COMING SOON signs at the bottom of the home page and every menu tile", "🟢 Admin: see who is online right now", "💎 Every admin abuse now gives you coins, gems and diamonds. Tap 💎 to swap them for coins", "🔄 Double tap an item to turn it. No keyboard needed!", "👑 Type admin in Log in with a username, then your password, to log in as the admin", "✏️ Admin: edit any player's avatar and profile, pause or delete them", "▶ New simpler menu with one big Play button", "💎 Exclusive and VIP things now cost 10 to 40 billion coins, power-ups 30 to 50 billion", "🎒 New players play straight away", "🔁 Admin: Forgot password? reset, with a recovery code", "👥 Accounts: every player has their own username, coins and things. Play as 2 players in 2 tabs", "👑 The admin logs in with a password", "🎵 New Music on/off button", "👤 Admin: see every account, pause or delete them", "👹 10,000 more jumpscares, each with its own scream", "😈 2,000 more troll sections, and 2,000 more sections in every admin folder", "🛒 1,000 more admin shops: material shops, admin world shops and more", "🔥 700 more admin abuse sections with 700 things each", "👹 1,000 more jumpscares and 😈 1,000 more trolls", "😈 700 more troll sections: every animal eats them in 700 creepy colours, 700 trolls in each section, plus troll packs, tilts, zooms and earthquakes", "😱 Animal jumpscares: the real animal leaps out, fills the screen and eats you, each with its own horror scream", "🪣 Falling admin abuse: you go to the home screen and catch it with a bucket", "🎈 New admin abuse: balloon pop, bubbles, whack-a-coin, shooting stars, piñata, treasure chests, tap race and catch the golden thing", "🔄 Admin Looks & swaps has a Reset button", "✨ Admin: type anything you want to happen in the search, like \"spawn a tree in front of everyone\", and press Do it", "🌟 1,000 mega admin sections with 700 things each", "🎖️ 600 ranks! Beginner at 100 points, all the way to Almost Owner at 1 quadrillion", "💰 Exclusive and VIP pets now cost 10 to 40 billion", "🐙 Admin animals cost from 1 coin up to 500 trillion", "💥 600 giant admin sections with 1,600 things each", "🎤 24 new songs with real tunes and drums: Taco Tuesday Shuffle, Pizza Party Polka, Summer Road Trip and more", "👑 12 epic admin songs like Kraken Rising and Throne of the Owner", "🛒 New Admin shop: 1,600 shops of one kind each, with 1,000 things in every shop", "🐙 Admin pets with 10 cool admin worlds", "🔑 Your login and progress save to your account by themselves, so you stay logged in", "🔎 Admin: search anything you want to happen and do it", "🛒 Admin shop: 600 sections of admin-only things, with the kraken, hydra, leviathan and more", "🔑 You stay logged in on this device", "🏅 Tap your rank to see every rank", "💀 VS AI is harder, with a new Extreme bot", "🐆 500 more animals: cheetah, moose, corgi, orca, narwhal, axolotl and lots more", "👑 600 more exclusive animals", "💎 600 more VIP animals", "🌍 Every animal takes you to its home: Arctic, savanna, jungle, forest, farm and 15 more", "🔑 Log in screen when you open the game", "🫶 New pet poses: on your back, hugging your leg, flying round you, standing on it", "🤲 Pick-up-able pets", "🏬 New Shop hub with every shop section", "🐾 600 more animals, 500 exclusive pets and 500 VIP pets", "🤗 Do things with your pet: carry it, put it on your shoulder, ride it, walk it… or get eaten!", "🐉 Real pets! Your pet stands next to your avatar, and you ride the big ones", "🎒 Inventory: everything you own in one place", "🐾 50 new pets", "👕 Avatar: 500 new styles, 500 VIP items and 400 more exclusives in every section", "🎁 8 new things on the menu: daily reward, lucky spin, quests, trivia, memory match, achievements, stats and trophy room", "🎖️ 60 ranks, from Rookie up to Almost Owner", "🏆 New leaderboards: most coins, best round and highest rank", "😱 Every monster now has its own scream from start to finish", "🧑 You can now say what you are on your profile (optional)", "🤖 VS AI: battle the computer for coins, next to VS", "🔊 Sounds for everything that pops up (cha-ching for gifts!)", "🎪 Big events from the owner: mystery doors, gift trains, rockets and more", "🎓 A tutorial that shows you around (tap 🎓 Tutorial any time)", "👑 The owner's name now shows at the top right", "👹 Every monster in the jumpscares has its own scream", "🛡️ The owner can now give players admin and VIP", "📂 Admin sections are sorted into groups"];
  const NEW_MARKS = [["#petPoseRow", "poses"], ["[data-afold=\"🔑 Login\"]", "login"], ["[data-tab=\"hub\"]", "hub"], [".invBtn", "inv"], [".featRow", "feats"], ["#rankChip", "rank"], ["#boardBtn", "boards"], ["#pRole", "role"], [".btn.folder", "folders"], ["[data-atab=\"people\"]", "people"], [".vsAiBtn", "vsai"], ["[data-atab=\"abBig\"]", "big"], ["#tutBtn", "tut"], ["[data-atab=\"jumps\"]", "jumps"], ["[data-atab=\"admins\"]", "admins"], ["#adminTabs .secGroup", "groups"]];
  const HIDE_NEW = false; // the "NEW in Pack It" popup and NEW tags are switched off for now
  let newState = HIDE_NEW ? null : LS.get("packit.newState", null);
  function markNew() {
    if (!newState || Date.now() - newState.at > 7 * 864e5) return;
    NEW_MARKS.forEach(([sel, k]) => { if (newState.seen.includes(k)) return; document.querySelectorAll(sel).forEach(el => { if (el.classList.contains("isNew")) return; el.classList.add("isNew"); el.dataset.newKey = k; if (getComputedStyle(el).position === "static") el.style.position = "relative"; }); });
  }
  document.addEventListener("click", e => { const el = e.target.closest(".isNew"); if (!el || !newState) return; const k = el.dataset.newKey; if (!newState.seen.includes(k)) newState.seen.push(k); LS.set("packit.newState", newState); document.querySelectorAll(`[data-new-key="${k}"]`).forEach(x => x.classList.remove("isNew")); }, true);
  let newT; new MutationObserver(() => { clearTimeout(newT); newT = setTimeout(markNew, 150); }).observe(document.body, { childList: true, subtree: true });
  function checkUpdate() {
    const prev = LS.get("packit.build", ""); LS.set("packit.build", BUILD);
    if (HIDE_NEW || !prev || prev === BUILD) { if (!HIDE_NEW) markNew(); return; }
    const ov = $("#updOv"); ov.hidden = false; $("#updDone").hidden = true; $("#updBar").style.width = "0%"; $("#updT").textContent = "Updating Pack It…";
    let p = 0; const iv = setInterval(() => { p = Math.min(100, p + 4 + Math.random() * 6); $("#updBar").style.width = p + "%"; $("#updPct").textContent = Math.round(p) + "%";
      if (p >= 100) { clearInterval(iv); $("#updT").textContent = "✨ NEW in Pack It!"; const seenW = new Set(LS.get("packit.seenNew", [])), fresh = WHATS_NEW.filter(w => !seenW.has(w)); $("#updList").innerHTML = (fresh.length ? fresh : WHATS_NEW).slice(0, 12).map(w => `<li>${esc(w)}</li>`).join(""); LS.set("packit.seenNew", WHATS_NEW.slice(0, 60)); $("#updDone").hidden = false; $("#updOk").focus(); sfx.win(); } }, 90);
    newState = { at: Date.now(), seen: [] }; LS.set("packit.newState", newState);
  }
  $("#updOk").onclick = () => { $("#updOv").hidden = true; if (!HIDE_NEW) markNew(); };
  function openHelp() { $("#help").hidden = false; $("#helpClose").focus(); }
  function closeHelp() { $("#help").hidden = true; LS.set("packit.seenHelp", true); }
  $("#helpBtn").onclick = openHelp;
  $("#helpBtn2").onclick = openHelp;
  $("#helpClose").onclick = closeHelp;
  $("#help").addEventListener("click", e => { if (e.target.id === "help") closeHelp(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("#help").hidden) closeHelp(); });

  /* ---------------- buttons ---------------- */
  $("#rotate").onclick = () => rotateItem(S.sel);
  $("#undo").onclick = undo;
  $("#reset").onclick = unpack;
  $("#hint").onclick = hint;
  $("#back").onclick = () => { S = null; nextP = null; renderMenu(); show("menu"); };
  $("#toMenu").onclick = () => { $("#win").hidden = true; $("#back").onclick(); };
  $("#next").onclick = () => { if (S.over) return startMode(S.mode); S.round++; S.minN = nextMin(); loadTrip(); };
  function syncMute() {
    $("#mute").setAttribute("aria-label", muted ? "Sound off" : "Sound on");
    $("#wave").style.display = muted ? "none" : "";
  }
  $("#mute").onclick = () => { muted = !muted; LS.set("packit.muted", muted); syncMute(); if (!muted) { sfx.pick(); playMusic(); } else stopMusic(); };
  syncMute();
  // 🎵 Background music on/off. Sound effects stay on (the speaker button turns everything off).
  function syncMusic() {
    $("#musicTog").textContent = musicOff ? "🔇 Music: off" : "🎵 Music: on";
    const b = $("#musicTog2"); b.classList.toggle("off", musicOff); b.setAttribute("aria-label", musicOff ? "Music off" : "Music on"); b.title = musicOff ? "Music is off. Tap to turn it on" : "Music is on. Tap to turn it off";
  }
  function toggleMusic() { musicOff = !musicOff; LS.set("packit.musicOff", musicOff); syncMusic(); if (musicOff) { stopMusic(); toast("🔇 Background music off"); } else { playMusic(); toast("🎵 Background music on"); } }
  $("#musicTog").onclick = toggleMusic; $("#musicTog2").onclick = toggleMusic;
  syncMusic();

  setInterval(() => {
    if (!S || !S.puzzle || $("#game").hidden) return;
    if (isEndless()) {
      const left = Math.max(0, remaining());
      $("#time").textContent = fmt(Math.ceil(left));
      $("#time").classList.toggle("low", !S.done && left < 10);
      if (!S.done && left <= 0) gameOver();
    } else { $("#time").textContent = fmt(elapsed()); $("#time").classList.remove("low"); }
  }, 250);
  let rz;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => S && S.puzzle && !$("#game").hidden && layout(), 80); });

  /* ---------------- win particles ---------------- */
  function burst(fxArg) {
    if (reduced) return;
    const cv = $("#fx"), ctx = cv.getContext("2d"), dpr = devicePixelRatio || 1;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const g0 = grid.getBoundingClientRect(), g = g0.width ? g0 : { left: 0, top: 0, width: innerWidth, height: innerHeight }, cx = g.left + g.width / 2, cy = g.top + g.height / 2;
    const fxs = fxArg || fxOf(), cols = fxs.cols, big = fxs.price >= EX;
    const pet = $("#pet"); pet.classList.remove("cheer"); void pet.offsetWidth; pet.classList.add("cheer");
    const mo = fxs.motion || "blast", W = innerWidth, H = innerHeight;
    const ps = Array.from({ length: big ? 320 : 140 }, (_, k) => {
      const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 7, c = cols[Math.floor(Math.random() * cols.length)], s = 2 + Math.random() * 4;
      if (mo === "fountain") return { x: cx + (Math.random() - .5) * 40, y: H, vx: (Math.random() - .5) * 6, vy: -9 - Math.random() * 9, s, c, life: 1 };
      if (mo === "rain") return { x: Math.random() * W, y: -20 - Math.random() * H * .6, vx: (Math.random() - .5), vy: 2 + Math.random() * 4, s, c, life: 1.3 };
      if (mo === "spiral") { const r = 4 + k * .3; return { x: cx, y: cy, vx: Math.cos(k * .5) * r * .5, vy: Math.sin(k * .5) * r * .5 - 2, s, c, life: 1 }; }
      if (mo === "ring") return { x: cx, y: cy, vx: Math.cos(k / 140 * 6.283) * 8, vy: Math.sin(k / 140 * 6.283) * 8, s, c, life: 1 };
      return { x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, s, c, life: 1 };
    });
    (function frame() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      let alive = 0;
      ps.forEach(p => {
        if (p.life <= 0) return;
        alive++;
        p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.vx *= 0.985; p.life -= 0.012;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.c;
        if (fxs.shape === "sq") ctx.fillRect(p.x, p.y, p.s, p.s);
        else if (fxs.shape === "o") { ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 7); ctx.fill(); }
        else { ctx.font = `${p.s * 4 + 6}px sans-serif`; ctx.fillText(fxs.shape, p.x, p.y); }
      });
      if (alive) requestAnimationFrame(frame); else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })();
  }

    /* ---------------- live-reload state ---------------- */
  const hot = window.claude && window.claude.hot;
  const runState = () => ({ trip: S.trip, limit: S.limit, mode: S.mode, round: S.round, minN: S.minN, score: S.score, puzzle: S.puzzle, place: S.place, rot: S.rot, moves: S.moves, hints: S.hints, hintUsed: S.hintUsed, double: S.double, el: elapsed(), done: S.done });
  hot && hot.snapshot && hot.snapshot(() => S && S.puzzle ? { g: runState() } : {});
  function resume(g) {
    S = { ...g, undo: [], sel: -1, final: 0, t0: performance.now() - g.el * 1000 };
    $("#timeLbl").textContent = isEndless() ? "Time left" : "Time";
    show("game");
    layout();
    prefetch();
  }
  function start(data) {
    renderMenu();
    const g = data && data.g;
    if (g && g.puzzle && !g.done && g.round) resume(g);
    else show("menu");
    applyGear();
    renderCoins();
    renderProfile();
    checkUpdate();
    if (!profile) quickStart();
    else if (LS.get("packit.firstTut", "done") !== "done") setTimeout(firstTutorial, 600);
    else { birthdayCheck(); if (!LS.get("packit.seenHelp", false)) openHelp(); }
    connectCloud();
  }
  hot && hot.ready ? hot.ready(start) : start(hot && hot.data || {});
}
