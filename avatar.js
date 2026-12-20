/* Pack It — player avatars. A full-body character built from layered parts.
   Every part has a price in game coins (starters are free, exclusives cost 2,000,000). */
{
  const K = "#0b1024", EXA = 2000000;
  const P = (d, f, x = "") => `<path d="${d}" fill="${f}" stroke="${K}" stroke-width="1.6" stroke-linejoin="round" ${x}/>`;
  const C = (cx, cy, r, f, x = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" stroke="${K}" stroke-width="1.6" ${x}/>`;
  const R = (x, y, w, h, rx, f, xx = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" stroke="${K}" stroke-width="1.6" ${xx}/>`;
  const L = (d, s, w = 1.6) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
  const T = (x, y, t, f, s = 9) => `<text x="${x}" y="${y}" font-family="Orbitron,sans-serif" font-weight="800" font-size="${s}" text-anchor="middle" fill="${f}">${t}</text>`;

  const COLORS16 = ["#2ef2ff", "#ff3df2", "#5dff9e", "#ffd23d", "#ff3b4e", "#2e6cff", "#8a7dff", "#ff7a1a", "#ffffff", "#1b2238", "#3fd16b", "#ff9ac8", "#8a5a32", "#c9d6e8", "#00b3a4", "#b6ff3d"];
  const COLORNAMES = ["Cyan", "Magenta", "Mint", "Sunshine", "Red", "Blue", "Violet", "Orange", "White", "Midnight", "Green", "Pink", "Brown", "Silver", "Teal", "Lime"];
  const HAIRCOLS = ["#2b1a10", "#5a3418", "#8a5a32", "#e0b060", "#f4e0a0", "#c8553a", "#1b1b1b", "#d9d9e0", "#ff3df2", "#2ef2ff", "#5dff9e", "#8a7dff", "#ff7a1a", "#2e6cff", "#ff3b4e", "#ffd23d"];
  const HAIRNAMES = ["Dark brown", "Brown", "Light brown", "Blonde", "Platinum", "Ginger", "Black", "Silver", "Neon pink", "Neon blue", "Neon green", "Purple", "Orange", "Blue", "Red", "Gold"];
  const SKINS = ["#ffe0c4", "#f5cba7", "#eab68a", "#d9a06b", "#c68a55", "#a8703f", "#8a5a32", "#6b4226", "#4e2f1a", "#3a2213"];
  const EYES = [["Brown", "#5a3418"], ["Blue", "#2e6cff"], ["Green", "#3fd16b"], ["Hazel", "#8a7a32"], ["Grey", "#8a96b0"], ["Neon cyan", "#2ef2ff"], ["Neon pink", "#ff3df2"], ["Gold", "#ffd23d"]];

  // Hair: [id, name, price, back(c), front(c)]
  const capShort = c => P("M33 40 Q33 21 50 21 Q67 21 67 40 Q61 29 50 29 Q39 29 33 40Z", c);
  const HAIR = [
    ["short", "Short", 0, () => "", capShort],
    ["long", "Long", 0, c => P("M30 40 Q30 19 50 19 Q70 19 70 40 L72 82 L28 82Z", c), c => P("M32 42 Q30 20 52 20 Q70 22 68 42 Q66 30 56 28 Q46 34 32 42Z", c)],
    ["buzz", "Buzz cut", 1, () => "", c => P("M34 36 Q36 23 50 23 Q64 23 66 36 Q58 28 50 28 Q42 28 34 36Z", c)],
    ["bob", "Bob", 5, c => P("M30 40 Q30 18 50 18 Q70 18 70 40 L70 58 L30 58Z", c), c => P("M33 38 Q34 21 50 21 Q66 21 67 38 L60 33 L52 36 L44 32 L36 37Z", c)],
    ["spiky", "Spiky", 10, () => "", c => P("M32 40 L33 24 L40 28 L43 16 L50 25 L56 15 L60 27 L67 22 L68 40 Q60 29 50 29 Q40 29 32 40Z", c)],
    ["ponytail", "Ponytail", 15, c => P("M64 30 Q82 34 78 60 Q74 72 70 60 Q74 44 62 38Z", c), capShort],
    ["pigtails", "Pigtails", 20, c => C(28, 48, 8, c) + C(72, 48, 8, c), c => P("M33 40 Q33 21 50 21 Q67 21 67 40 Q60 31 50 34 Q40 31 33 40Z", c)],
    ["sidepart", "Side part", 25, () => "", c => P("M32 42 Q30 20 52 20 Q70 22 68 42 Q66 30 56 28 Q46 34 32 42Z", c)],
    ["curly", "Curly", 40, c => [[34, 30], [40, 22], [50, 19], [60, 22], [66, 30], [68, 40], [32, 40]].map(([x, y]) => C(x, y, 7, c)).join(""), () => ""],
    ["bun", "Top bun", 50, c => C(50, 17, 8, c), c => P("M33 40 Q33 22 50 22 Q67 22 67 40 Q61 30 50 30 Q39 30 33 40Z", c)],
    ["mohawk", "Mohawk", 75, () => "", c => P("M44 30 L45 10 L55 10 L56 30Z", c) + P("M35 36 Q37 26 44 26 L44 30 Q38 30 35 36Z M65 36 Q63 26 56 26 L56 30 Q62 30 65 36Z", c, 'opacity=".55"')],
    ["braids", "Braids", 100, c => R(24, 38, 9, 46, 4, c) + R(67, 38, 9, 46, 4, c) + L("M24 50 h9 M24 60 h9 M24 70 h9 M67 50 h9 M67 60 h9 M67 70 h9", K, 1.2), capShort],
    ["afro", "Afro", 150, c => C(50, 36, 26, c), () => ""],
    ["wavy", "Wavy long", 200, c => P("M30 40 Q30 18 50 18 Q70 18 70 40 Q76 50 70 60 Q76 70 70 82 L30 82 Q24 70 30 60 Q24 50 30 40Z", c), c => P("M33 38 Q34 21 50 21 Q66 21 67 38 Q58 28 46 32 Q38 34 33 38Z", c)],
    ["spacebuns", "Space buns", 300, c => C(35, 22, 8, c) + C(65, 22, 8, c), capShort],
    ["mullet", "Mullet", 350, c => P("M32 40 L30 66 L70 66 L68 40Z", c), capShort],
    ["sweep", "Side sweep", 500, () => "", c => P("M31 44 Q26 15 56 17 Q73 21 68 40 Q58 25 36 46Z", c)],
    ["bangs", "Straight bangs", 650, c => R(30, 30, 40, 50, 8, c), c => P("M33 35 Q34 21 50 21 Q66 21 67 35 L67 37 L33 37Z", c)],
    ["quiff", "Quiff", 800, () => "", c => P("M34 38 Q32 14 52 12 Q72 14 66 38 Q60 26 50 28 Q40 28 34 38Z", c)],
    ["galaxyhair", "Galaxy hair", 1500, c => P("M30 40 Q30 18 50 18 Q70 18 70 40 L72 82 L28 82Z", "#3a1a8a") + C(38, 60, 1.6, "#fff") + C(62, 70, 1.6, "#fff") + C(56, 52, 1.2, "#fff"), c => P("M32 42 Q30 20 52 20 Q70 22 68 42 Q66 30 56 28 Q46 34 32 42Z", "#6a3aff")]
  ];

  // Tops: [id, name, price, draw(col, skin)] — torso + sleeves
  const torso = c => P("M32 60 Q50 56 68 60 L68 100 L32 100Z", c);
  const sleeves = c => R(24, 61, 9, 26, 4, c) + R(67, 61, 9, 26, 4, c);
  const TOPS = [
    ["tee", "T-shirt", 0, c => sleeves(c) + torso(c)],
    ["hoodie", "Hoodie", 0, c => P("M38 58 Q50 70 62 58 L64 64 Q50 74 36 64Z", c) + sleeves(c) + torso(c) + R(40, 82, 20, 10, 3, c) + L("M46 64 L45 76 M54 64 L55 76", "#fff", 1.2)],
    ["tank", "Tank top", 1, c => torso(c) + L("M40 58 L38 66 M60 58 L62 66", K)],
    ["stripes", "Striped top", 5, c => sleeves(c) + torso(c) + L("M33 70 H67 M33 80 H67 M33 90 H67", "#ffffff", 3)],
    ["jersey", "Sports jersey", 15, c => sleeves(c) + torso(c) + T(50, 88, "7", "#fff", 18)],
    ["jacket", "Jacket", 30, c => sleeves(c) + torso(c) + L("M50 60 V100", K) + P("M40 58 L50 72 L44 74 Z M60 58 L50 72 L56 74Z", "#ffffff")],
    ["sweater", "Sweater", 50, c => sleeves(c) + torso(c) + L("M33 76 H67", "#ffffff", 4) + L("M24 82 H33 M67 82 H76", "#ffffff", 3)],
    ["dress", "Dress", 80, c => torso(c) + P("M32 90 L24 116 L76 116 L68 90Z", c) + L("M32 90 H68", "#ffffff", 2)],
    ["overalls", "Overalls", 120, c => sleeves("#ffffff") + torso("#ffffff") + R(38, 70, 24, 30, 3, c) + L("M38 72 L36 60 M62 72 L64 60", c, 4)],
    ["suit", "Smart suit", 300, c => sleeves(c) + torso(c) + P("M44 58 L50 68 L56 58Z", "#fff") + P("M48 64 L52 64 L53 86 L50 90 L47 86Z", "#ff3b4e")],
    ["superhero", "Hero suit", 800, c => sleeves(c) + torso(c) + P("M42 68 L58 68 L50 82Z", "#ffd23d") + T(50, 79, "P", K, 8)],
    ["astronaut", "Gold astronaut suit", EXA, () => sleeves("#f4f8ff") + torso("#f4f8ff") + R(40, 68, 20, 14, 3, "#ffd23d") + C(45, 75, 2, "#ff3b4e") + C(55, 75, 2, "#2ef2ff") + L("M24 80 H33 M67 80 H76", "#ffd23d", 3)],
    ["armour", "Diamond armour", EXA, () => sleeves("#bff8ff") + torso("#bff8ff") + P("M50 62 L64 76 L50 96 L36 76Z", "#ffffff") + L("M36 76 H64 M50 62 V96", "#2ef2ff", 1.4)]
  ];
  const BOTTOMS = [
    ["jeans", "Jeans", 0, () => R(36, 98, 13, 30, 3, "#2e6cff") + R(51, 98, 13, 30, 3, "#2e6cff")],
    ["shorts", "Shorts", 0, (s) => R(37, 110, 11, 18, 3, s) + R(52, 110, 11, 18, 3, s) + R(35, 98, 30, 14, 3, "#3fd16b")],
    ["track", "Track pants", 3, () => R(36, 98, 13, 30, 3, "#1b2238") + R(51, 98, 13, 30, 3, "#1b2238") + L("M38 100 V126 M62 100 V126", "#ffffff", 2)],
    ["skirt", "Skirt", 8, (s) => R(38, 108, 10, 20, 3, s) + R(52, 108, 10, 20, 3, s) + P("M34 98 H66 L72 114 H28Z", "#ff3df2")],
    ["leggings", "Leggings", 20, () => R(37, 98, 11, 30, 4, "#8a7dff") + R(52, 98, 11, 30, 4, "#8a7dff")],
    ["cargo", "Cargo pants", 45, () => R(36, 98, 13, 30, 3, "#6b7a3a") + R(51, 98, 13, 30, 3, "#6b7a3a") + R(37, 110, 7, 7, 1, "#55632d") + R(56, 110, 7, 7, 1, "#55632d")],
    ["plaid", "Plaid trousers", 120, () => R(36, 98, 13, 30, 3, "#ff3b4e") + R(51, 98, 13, 30, 3, "#ff3b4e") + L("M36 106 H49 M51 106 H64 M36 116 H49 M51 116 H64 M42 98 V128 M58 98 V128", "#1b2238", 1.4)],
    ["neon", "Neon joggers", 400, () => R(36, 98, 13, 30, 3, "#5dff9e") + R(51, 98, 13, 30, 3, "#ff3df2")]
  ];
  const SHOES = [
    ["white", "White sneakers", 0, "#ffffff"], ["black", "Black sneakers", 0, "#1b2238"], ["red", "Red sneakers", 2, "#ff3b4e"], ["boots", "Brown boots", 10, "#8a5a32"],
    ["yellow", "Rain boots", 25, "#ffd23d"], ["pink", "Pink slippers", 40, "#ff9ac8"], ["hightop", "Neon high-tops", 90, "#2ef2ff"], ["purple", "Purple kicks", 150, "#8a7dff"],
    ["gold", "Gold sneakers", 1000, "#ffd23d"], ["rocket", "Rocket boots", EXA, "#ff7a1a"]
  ].map(([id, n, p, c]) => [id, n, p, () => P("M34 126 H49 V134 H30 Q30 128 34 126Z", c) + P("M51 126 H66 Q70 128 70 134 H51Z", c) + (id === "rocket" ? P("M36 135 L40 145 L44 135Z M56 135 L60 145 L64 135Z", "#ffd23d") : "")]);
  const HATS = [
    ["none", "No hat", 0, () => ""], ["cap", "Cap", 1, c => P("M33 32 Q34 18 50 18 Q66 18 67 32Z", "#ff3b4e") + P("M60 30 Q74 30 78 34 L60 34Z", "#ff3b4e")],
    ["beanie", "Beanie", 3, () => P("M32 34 Q32 14 50 14 Q68 14 68 34Z", "#2ef2ff") + R(31, 30, 38, 7, 3, "#1fb8c8") + C(50, 12, 4, "#fff")],
    ["party", "Party hat", 6, () => P("M40 24 L50 2 L60 24Z", "#ff3df2") + C(50, 3, 3, "#ffd23d") + L("M44 16 L56 16 M42 21 L58 21", "#ffd23d", 2)],
    ["bunny", "Bunny ears", 12, () => P("M38 24 Q32 0 40 0 Q46 4 44 24Z", "#fff") + P("M56 24 Q54 4 60 0 Q68 0 62 24Z", "#fff")],
    ["cat", "Cat ears", 18, () => P("M34 26 L36 10 L46 22Z", "#1b2238") + P("M54 22 L64 10 L66 26Z", "#1b2238")],
    ["headphones", "Headphones", 35, () => L("M31 42 Q31 16 50 16 Q69 16 69 42", "#1b2238", 4) + R(27, 36, 8, 14, 3, "#ff3df2") + R(65, 36, 8, 14, 3, "#ff3df2")],
    ["cowboy", "Cowboy hat", 60, () => P("M22 28 Q50 34 78 28 Q74 22 66 24 Q66 10 50 10 Q34 10 34 24 Q26 22 22 28Z", "#8a5a32")],
    ["bandana", "Bandana", 80, () => P("M32 32 Q50 20 68 32 L68 26 Q50 14 32 26Z", "#ff3b4e") + C(70, 30, 3, "#ff3b4e")],
    ["flowers", "Flower crown", 120, () => [36, 43, 50, 57, 64].map((x, i) => C(x, 22 - (i === 2 ? 2 : 0), 4, ["#ff9ac8", "#ffd23d", "#ff3df2", "#ffd23d", "#ff9ac8"][i])).join("")],
    ["tophat", "Top hat", 200, () => R(38, 4, 24, 20, 2, "#1b2238") + R(30, 22, 40, 5, 2, "#1b2238") + R(38, 18, 24, 4, 0, "#ff3b4e")],
    ["wizard", "Wizard hat", 450, () => P("M30 26 L52 -6 L70 26Z", "#6a3aff") + C(48, 12, 2, "#ffd23d") + C(56, 18, 1.6, "#ffd23d")],
    ["crown", "Gold crown", 3000, () => P("M34 24 L36 8 L43 16 L50 4 L57 16 L64 8 L66 24Z", "#ffd23d") + C(50, 16, 2.4, "#ff3b4e")],
    ["diamondcrown", "Diamond crown", EXA, () => P("M32 24 L34 4 L42 14 L50 0 L58 14 L66 4 L68 24Z", "#bff8ff") + C(50, 14, 3, "#ff3df2") + C(40, 18, 2, "#2ef2ff") + C(60, 18, 2, "#2ef2ff")],
    ["halo", "Glowing halo", EXA, () => `<ellipse cx="50" cy="10" rx="16" ry="4" fill="none" stroke="#ffd23d" stroke-width="3" style="filter:drop-shadow(0 0 4px #ffd23d)"/>`]
  ];
  const GLASSES = [
    ["none", "No glasses", 0, () => ""], ["round", "Round glasses", 2, () => `<g fill="none" stroke="${K}" stroke-width="1.6">${C(43, 41, 5, "none")}${C(57, 41, 5, "none")}</g>` + L("M48 41 H52", K)],
    ["square", "Square glasses", 5, () => `<g fill="none">${R(37, 37, 11, 8, 2, "none")}${R(52, 37, 11, 8, 2, "none")}</g>` + L("M48 41 H52", K)],
    ["shades", "Sunglasses", 15, () => R(36, 37, 12, 8, 3, "#1b2238") + R(52, 37, 12, 8, 3, "#1b2238") + L("M48 40 H52", K)],
    ["hearts", "Heart glasses", 40, () => P("M42 46 L36 40 Q36 35 42 38 Q48 35 48 40Z", "#ff3df2") + P("M58 46 L52 40 Q52 35 58 38 Q64 35 64 40Z", "#ff3df2")],
    ["stars", "Star glasses", 70, () => [43, 57].map(x => P(`M${x} 35 l2 4 4 0.5 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -0.5z`, "#ffd23d")).join("")],
    ["3d", "3D glasses", 100, () => R(36, 37, 12, 8, 2, "#ff3b4e") + R(52, 37, 12, 8, 2, "#2ef2ff") + L("M48 40 H52", K)],
    ["monocle", "Monocle", 250, () => C(57, 41, 5, "none") + L("M62 43 Q66 56 62 66", "#ffd23d", 1)],
    ["vr", "VR goggles", 600, () => R(34, 35, 32, 12, 5, "#1b2238") + R(37, 38, 26, 6, 3, "#2ef2ff", 'opacity=".8"')],
    ["laser", "Laser visor", EXA, () => R(32, 36, 36, 9, 4, "#ff3b4e", 'style="filter:drop-shadow(0 0 4px #ff3b4e)"') + L("M35 40 H65", "#fff6a8", 1.4)]
  ];
  // Accessories: some sit behind the body (back), others in front.
  const ACCS = [
    ["none", "Nothing", 0, () => ["", ""]], ["scarf", "Scarf", 2, () => ["", P("M36 58 Q50 66 64 58 L64 64 Q50 72 36 64Z", "#ff3b4e") + R(54, 62, 7, 16, 2, "#ff3b4e")]],
    ["necklace", "Necklace", 6, () => ["", L("M40 60 Q50 70 60 60", "#ffd23d", 1.6) + C(50, 68, 2.4, "#ff3df2")]],
    ["bowtie", "Bow tie", 12, () => ["", P("M42 58 L50 62 L42 66Z M58 58 L50 62 L58 66Z", "#ff3df2") + C(50, 62, 2, "#ff3df2")]],
    ["minibag", "Mini backpack", 25, () => [R(30, 62, 40, 34, 8, "#2ef2ff"), L("M38 60 V80 M62 60 V80", "#1fb8c8", 3)]],
    ["balloon", "Balloon", 50, () => [L("M78 86 Q84 60 84 40", "#c9d6e8", 1) + `<ellipse cx="84" cy="30" rx="10" ry="12" fill="#ff3df2" stroke="${K}" stroke-width="1.6"/>`, ""]],
    ["medal", "Gold medal", 90, () => ["", L("M42 58 L50 74 L58 58", "#2e6cff", 2) + C(50, 77, 4, "#ffd23d")]],
    ["wand", "Magic wand", 160, () => ["", L("M76 90 L88 66", "#1b2238", 2.4) + P("M88 60 l2 4 4 .5 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -.5z", "#ffd23d")]],
    ["cape", "Hero cape", 400, () => [P("M34 60 L66 60 L76 124 L24 124Z", "#ff3b4e"), ""]],
    ["skate", "Skateboard", 700, () => [R(76, 60, 8, 60, 4, "#ff3df2") + C(80, 66, 2.4, "#ffd23d") + C(80, 114, 2.4, "#ffd23d"), ""]],
    ["angel", "Angel wings", EXA, () => [P("M34 70 Q4 50 6 84 Q18 76 22 90 Q28 80 34 86Z", "#ffffff") + P("M66 70 Q96 50 94 84 Q82 76 78 90 Q72 80 66 86Z", "#ffffff"), ""]],
    ["dragon", "Dragon wings", EXA, () => [P("M34 68 L2 46 L10 66 L0 74 L14 80 L8 92 L34 86Z", "#3fd16b") + P("M66 68 L98 46 L90 66 L100 74 L86 80 L92 92 L66 86Z", "#3fd16b"), ""]]
  ];
  const BGS = [
    ["night", "Night sky", 0, "#0a1430"], ["cyan", "Neon cyan", 0, "#0b3a46"], ["pink", "Neon pink", 1, "#4a0f40"], ["mint", "Mint", 2, "#0f3a2a"],
    ["sunset", "Sunset", 8, "linear:#ff7a1a:#ff3df2"], ["ocean", "Ocean", 15, "linear:#2e6cff:#2ef2ff"], ["forest", "Forest", 25, "linear:#1d3a12:#3fd16b"],
    ["candy", "Candy", 40, "linear:#ff9ac8:#8a7dff"], ["lava", "Lava", 80, "linear:#3a0500:#ff4d00"], ["aurora", "Aurora", 150, "linear:#00c98d:#8a3dff"],
    ["gold", "Gold", 500, "linear:#7a5200:#ffd23d"], ["rainbow", "Rainbow", 900, "rainbow"], ["throne", "Galaxy throne", EXA, "galaxy"], ["palace", "Golden palace", EXA, "palace"]
  ];

  // Seven legendary themes × seven kinds = 49 more exclusives (59 with the 10 above).
  const THEMES = [["gold", "Gold", "#ffd23d", "#fff3b0"], ["galaxy", "Galaxy", "#3a1a8a", "#ff3df2"], ["lava", "Lava", "#ff4d00", "#ffd23d"], ["ice", "Ice", "#bff8ff", "#2ef2ff"],
    ["rainbow", "Rainbow", "#ff3b4e", "#2ef2ff"], ["shadow", "Shadow", "#1b1b2b", "#8a7dff"], ["emerald", "Emerald", "#0f8a4a", "#5dff9e"]];
  const glowF = c => `style="filter:drop-shadow(0 0 3px ${c})"`;
  THEMES.forEach(([t, n, a, b]) => {
    HAIR.push([`x-${t}`, `${n} legend hair`, EXA, () => P("M30 40 Q30 18 50 18 Q70 18 70 40 L72 84 L28 84Z", a) + C(36, 66, 1.6, b) + C(64, 74, 1.6, b) + C(58, 54, 1.2, "#fff"),
      () => P("M32 42 Q30 20 52 20 Q70 22 68 42 Q66 30 56 28 Q46 34 32 42Z", b, glowF(b))]);
    TOPS.push([`x-${t}`, `${n} legend armour`, EXA, () => sleeves(a) + torso(a) + P("M50 62 L62 74 L50 92 L38 74Z", b, glowF(b)) + R(32, 92, 36, 6, 2, b) + C(28.5, 64, 5, b) + C(71.5, 64, 5, b)]);
    SHOES.push([`x-${t}`, `${n} legend boots`, EXA, () => P("M35 118 H49 V134 H30 Q30 126 35 124Z", a) + P("M51 118 H65 V124 Q70 126 70 134 H51Z", a) + L("M35 122 H49 M51 122 H65", b, 2.4)]);
    HATS.push([`x-${t}`, `${n} legend crown`, EXA, () => P("M32 26 L33 6 L41 16 L50 -2 L59 16 L67 6 L68 26Z", a, glowF(b)) + C(50, 15, 3, b) + C(39, 20, 2, b) + C(61, 20, 2, b)]);
    GLASSES.push([`x-${t}`, `${n} legend visor`, EXA, () => R(32, 35, 36, 11, 5, a, glowF(b)) + L("M36 40.5 H64", b, 2)]);
    ACCS.push([`x-${t}`, `${n} legend wings`, EXA, () => [[0, 1, 2].map(k => P(`M34 ${66 + k * 6} Q${6 + k * 6} ${44 + k * 10} ${4 + k * 4} ${80 + k * 6} Q20 ${80 + k * 4} 34 ${86 + k * 2}Z`, k % 2 ? b : a) +
      P(`M66 ${66 + k * 6} Q${94 - k * 6} ${44 + k * 10} ${96 - k * 4} ${80 + k * 6} Q80 ${80 + k * 4} 66 ${86 + k * 2}Z`, k % 2 ? b : a)).join(""), ""]]);
    BGS.push([`x-${t}`, `${n} legend realm`, EXA, `realm:${a}:${b}`]);
  });
  const mk = list => list.map(([id, name, price, draw, extra]) => ({ id, name, price, draw, extra }));
  const PARTS = {
    body: { name: "Body", list: [["girl", "Girl", 0], ["boy", "Boy", 0]].map(([id, name, price]) => ({ id, name, price })) },
    skin: { name: "Skin", list: SKINS.map((c, i) => ({ id: "s" + i, name: `Tone ${i + 1}`, price: 0, col: c })) },
    hair: { name: "Hair", list: mk(HAIR) },
    hairCol: { name: "Hair colour", list: HAIRCOLS.map((c, i) => ({ id: "h" + i, name: HAIRNAMES[i], price: i < 4 ? 0 : i < 8 ? 3 + i : 40 + i * 20, col: c })) },
    eyes: { name: "Eyes", list: EYES.map(([n, c], i) => ({ id: "e" + i, name: n, price: i < 4 ? 0 : 30 * i, col: c })) },
    top: { name: "Top", list: mk(TOPS) },
    topCol: { name: "Top colour", list: COLORS16.map((c, i) => ({ id: "c" + i, name: COLORNAMES[i], price: i < 3 ? 0 : i * 4, col: c })) },
    bottom: { name: "Bottoms", list: mk(BOTTOMS) },
    shoes: { name: "Shoes", list: mk(SHOES) },
    hat: { name: "Hats", list: mk(HATS) },
    glasses: { name: "Glasses", list: mk(GLASSES) },
    acc: { name: "Extras", list: mk(ACCS) },
    bg: { name: "Background", list: BGS.map(([id, name, price, bg]) => ({ id, name, price, bg })) }
  };
  const DEFAULT = { body: "girl", skin: "s1", hair: "long", hairCol: "h1", eyes: "e0", top: "tee", topCol: "c0", bottom: "jeans", shoes: "white", hat: "none", glasses: "none", acc: "none", bg: "night" };
  const IDX = {}, idx = part => IDX[part] && IDX[part].size === PARTS[part].list.length ? IDX[part] : (IDX[part] = new Map(PARTS[part].list.map(x => [x.id, x])));
  const get = (part, id) => idx(part).get(id) || idx(part).get(DEFAULT[part]);
  const clean = cfg => { const o = {}; for (const k in DEFAULT) o[k] = get(k, cfg && cfg[k]).id; if (cfg && typeof cfg.pet === "string" && /^[a-z0-9_]+(:\d*)?(:[a-z]*)?(:[a-z]+)?$/.test(cfg.pet)) o.pet = cfg.pet; return o; };

  let uid = 0;
  function draw(cfg, size) {
    cfg = clean(cfg);
    const n = ++uid, skin = get("skin", cfg.skin).col, hc = get("hairCol", cfg.hairCol).col, tc = get("topCol", cfg.topCol).col;
    const hair = get("hair", cfg.hair), top = get("top", cfg.top), acc = get("acc", cfg.acc).draw(), bgIt = get("bg", cfg.bg), bg = bgIt.bg, girl = cfg.body === "girl";
    let defs = "", fill = bg;
    if (bg.startsWith("linear:")) { const [, a, b] = bg.split(":"); defs = `<linearGradient id="g${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`; fill = `url(#g${n})`; }
    if (bg === "rainbow") { defs = `<linearGradient id="g${n}" x1="0" y1="0" x2="1" y2="1">${["#ff3b4e", "#ff7a1a", "#ffd23d", "#3fd16b", "#2ef2ff", "#8a7dff"].map((c, i) => `<stop offset="${i / 5}" stop-color="${c}"/>`).join("")}</linearGradient>`; fill = `url(#g${n})`; }
    let extraBg = "";
    if (bg.startsWith("realm:")) { const [, a, b] = bg.split(":"); defs = `<radialGradient id="g${n}" cx="50%" cy="35%"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></radialGradient>`; fill = `url(#g${n})`;
      extraBg = [[12, 20], [86, 14], [20, 110], [88, 100], [70, 40], [10, 70], [50, 8], [92, 60]].map(([x, y]) => `<path d="M${x} ${y - 3} L${x + 1} ${y} L${x} ${y + 3} L${x - 1} ${y}Z M${x - 3} ${y} L${x} ${y - 1} L${x + 3} ${y} L${x} ${y + 1}Z" fill="#fff"/>`).join("") + `<ellipse cx="50" cy="140" rx="46" ry="10" fill="${b}" opacity=".5"/>`; }
    if (bg === "galaxy") { defs = `<radialGradient id="g${n}"><stop offset="0" stop-color="#6a3aff"/><stop offset="1" stop-color="#05020f"/></radialGradient>`; fill = `url(#g${n})`; extraBg = [[12, 20], [86, 14], [20, 110], [88, 100], [70, 40], [10, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff"/>`).join("") + `<path d="M16 150 V96 Q50 70 84 96 V150Z" fill="#ffd23d" opacity=".55"/>`; }
    if (bg === "palace") { defs = `<linearGradient id="g${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#c98a00"/></linearGradient>`; fill = `url(#g${n})`; extraBg = [14, 30, 70, 86].map(x => `<rect x="${x - 4}" y="20" width="8" height="130" fill="#ffffff" opacity=".45"/>`).join(""); }
    if (bgIt.tint) extraBg += `<rect width="100" height="150" fill="rgb(${bgIt.tint.map(v => Math.round(v * 255)).join(",")})" opacity=".38"/>`;
    const lashes = girl ? L("M39.5 38.6 L38 37 M41 38 L40.4 36.2 M60.5 38.6 L62 37 M59 38 L59.6 36.2", K, 1.1) : L("M39 35.5 L46 35 M54 35 L61 35.5", K, 1.6);
    const ec = get("eyes", cfg.eyes).col;
    const body =
      `<rect x="0" y="0" width="100" height="150" fill="${fill}"/>` + extraBg + acc[0] + hair.draw(hc) +
      get("bottom", cfg.bottom).draw(skin) + get("shoes", cfg.shoes).draw() +
      C(28.5, 90, 4.5, skin) + C(71.5, 90, 4.5, skin) + (top.id === "tank" ? R(24, 61, 9, 26, 4, skin) + R(67, 61, 9, 26, 4, skin) : "") +
      R(45, 52, 10, 10, 3, skin) + top.draw(tc, skin) +
      C(50, 40, 17, skin) + C(33, 41, 3, skin) + C(67, 41, 3, skin) +
      C(43, 41, 2.6, ec, 'stroke-width="1"') + C(57, 41, 2.6, ec, 'stroke-width="1"') + `<circle cx="44" cy="40" r=".9" fill="#fff"/><circle cx="58" cy="40" r=".9" fill="#fff"/>` + lashes +
      `<circle cx="38" cy="47" r="2.6" fill="#ff7a9a" opacity=".45"/><circle cx="62" cy="47" r="2.6" fill="#ff7a9a" opacity=".45"/>` +
      L("M45 49 Q50 53 55 49", K, 1.6) + hair.extra(hc) + get("glasses", cfg.glasses).draw() + get("hat", cfg.hat).draw() + acc[1];
    let scene = body, petDefs = "";
    const PP = window.PackPets, [psp, phue, ppose, pworld] = cfg.pet ? cfg.pet.split(":") : [];
    const bgStr = `<rect x="0" y="0" width="100" height="150" fill="${fill}"/>` + extraBg;
    if (PP && psp && PP.SP[psp] && body.startsWith(bgStr)) {
      const chr = body.slice(bgStr.length), pet = PP.shaded(PP.drawPet(psp, phue)), ok = PP.poses(psp), pose = ok.includes(ppose) ? ppose : ok[0];
      const at = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${pet}</g>`;
      petDefs = PP.SHADE;
      const wk = pworld && PP.WORLDS[pworld] ? pworld : PP.worldOf(psp), bg0 = wk ? `<svg x="0" y="0" width="100" height="150" viewBox="0 0 100 150">${PP.WORLDS[wk][2].replace(/id="w(\w)"/g, `id="w$1${n}"`).replace(/url\(#w(\w)\)/g, `url(#w$1${n})`)}</svg>` : bgStr;
      if (pose === "ride" || pose === "stand") {
        const [rx, ry] = PP.rideSpot(psp), k = pose === "ride" ? 0.68 : 0.6, foot = pose === "ride" ? 97 : 148, ax = rx - 50 * k, ay = 68 + ry - foot * k;
        scene = bg0 + at(0, 68, 1) + (pose === "ride" ? `<clipPath id="r${n}"><rect x="-20" y="-20" width="140" height="122"/></clipPath>` : "") + `<g transform="translate(${ax.toFixed(1)} ${ay.toFixed(1)}) scale(${k})"${pose === "ride" ? ` clip-path="url(#r${n})"` : ""}>${chr}</g>`;
      } else if (pose === "eaten") {
        const [mx, my] = PP.mouthSpot(psp), px = 64 - mx * 0.9, gy = 72 + my * 0.9;
        scene = bg0 + `<clipPath id="r${n}"><rect x="-20" y="64" width="140" height="120"/></clipPath><g transform="translate(64 ${(gy + 6).toFixed(1)}) rotate(172) scale(.55) translate(-50 -64)" clip-path="url(#r${n})">${chr}</g>` + at(px.toFixed(1), 72, 0.9) + `<text x="50" y="16" text-anchor="middle" font-size="12">😱</text>`;
      } else if (pose === "shoulder") scene = bg0 + chr + at(58, 36, 0.3);
      else if (pose === "head") scene = bg0 + `<g transform="translate(6 14) scale(.88)">${chr}</g>` + at(34, -4, 0.34);
      else if (pose === "carry") scene = bg0 + chr + at(26, 58, 0.48) + `<circle cx="30" cy="86" r="4.5" fill="${skin}" stroke="#0b1024" stroke-width="1.6"/><circle cx="70" cy="86" r="4.5" fill="${skin}" stroke="#0b1024" stroke-width="1.6"/>`;
      else if (pose === "hold") scene = bg0 + chr + `<g transform="translate(14 46) scale(.7)">${pet}</g>`;
      else if (pose === "back") scene = bg0 + at(48, 16, 0.58) + chr + `<path d="M62 64 L74 50" stroke="#6a4a2a" stroke-width="2.4"/>`;
      else if (pose === "leg") scene = bg0 + chr + at(40, 104, 0.46) + `<text x="78" y="114" font-size="8">💞</text>`;
      else if (pose === "fly") scene = bg0 + `<g transform="translate(-8 10) scale(.9)">${chr}</g>` + at(56, 2, 0.4) + `<path d="M54 30 q-6 -3 -10 2 M56 36 q-6 -2 -9 3" stroke="#fff" stroke-width="1" fill="none" opacity=".7"/>`;
      else scene = bg0 + chr + at(58, 36, 0.3);
    }
    return `<svg viewBox="0 0 100 150" ${size ? `width="${size}" height="${size * 1.5}"` : ""} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Avatar"><defs>${defs}${tintDefs}${petDefs}${Object.keys(DEFAULT).map(k => get(k, cfg[k]).fx).filter(Boolean).filter((v, i, l) => l.indexOf(v) === i).map(id => fxDefs.get(id)).join("")}<clipPath id="k${n}"><rect width="100" height="150" rx="14"/></clipPath></defs><g clip-path="url(#k${n})">${scene}</g></svg>`;
  }
  // 9 collections (Classic + 8 tints) for 8 parts: 72 wardrobe sections. Exclusives stay at 59.
  const TINTS = [["lava", "Lava", [1, .35, .1]], ["ice", "Ice", [.55, .9, 1]], ["galaxy", "Galaxy", [.65, .4, 1]], ["jungle", "Jungle", [.35, .9, .3]],
    ["ocean", "Ocean", [.2, .55, 1]], ["candy", "Candy", [1, .5, .85]], ["shadow", "Shadow", [.35, .32, .5]], ["gold", "Gold", [1, .82, .25]]];
  const THEMED = ["hair", "top", "bottom", "shoes", "hat", "glasses", "acc", "bg"];
  const tintDefs = TINTS.map(([t, , [r, g, b]]) => { const row = c => [.3, .59, .11].map(w => (w * c * 1.35).toFixed(3)); const R = row(r), G = row(g), B = row(b);
    return `<filter id="pkT-${t}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${+R[0] + .25} ${R[1]} ${R[2]} 0 0 ${G[0]} ${+G[1] + .25} ${G[2]} 0 0 ${B[0]} ${B[1]} ${+B[2] + .25} 0 0 0 0 0 1 0"/></filter>`; }).join("");
  const wrapT = (t, svg) => svg ? `<g filter="url(#pkT-${t})">${svg}</g>` : "";
  const EX_IDS = new Set(Object.entries(PARTS).flatMap(([part, p]) => p.list.filter(x => x.price >= EXA).map(x => part + ":" + x.id)));
  THEMED.forEach(part => {
    const base = PARTS[part].list.slice();
    TINTS.forEach(([t, tn, rgb]) => base.forEach(x => {
      if (x.price >= EXA || x.id === "none") return;
      const y = { ...x, id: `${x.id}^${t}`, name: `${tn} ${x.name}`, t, price: Math.max(5, Math.round((x.price * 2 + 20) / 5) * 5) };
      if (part === "acc") y.draw = () => x.draw().map(v => wrapT(t, v));
      else if (part === "bg") y.tint = rgb;
      else { y.draw = (...a) => wrapT(t, x.draw(...a)); if (x.extra) y.extra = (...a) => wrapT(t, x.extra(...a)); }
      PARTS[part].list.push(y);
    }));
  });
  // Per part: 500 more normal items, 500 VIP items and 400 more exclusives, made by recolouring the base items.
  const CW = ["Cherry", "Coral", "Peach", "Mango", "Lemon", "Lime", "Mint", "Sage", "Teal", "Aqua", "Sky", "Denim", "Cobalt", "Indigo", "Violet", "Lilac", "Plum", "Berry", "Rose", "Blush",
    "Rust", "Cocoa", "Sand", "Olive", "Forest", "Pine", "Storm", "Slate", "Smoke", "Pearl", "Neon", "Pastel", "Dusk", "Dawn", "Sunny", "Frosty", "Misty", "Cosmic", "Electric", "Toxic", "Fire", "Ocean", "Jade", "Amber", "Ruby", "Mocha", "Candy", "Arctic", "Midnight", "Tropical"];
  const GEMW = ["Diamond", "Ruby", "Emerald", "Sapphire", "Gold", "Platinum", "Amethyst", "Topaz", "Opal", "Onyx", "Pearl", "Jade", "Garnet", "Citrine", "Quartz", "Obsidian", "Moonstone", "Sunstone", "Aquamarine", "Tanzanite"];
  const MYTHW = ["Phoenix", "Dragon", "Titan", "Celestial", "Void", "Eternal", "Astral", "Inferno", "Glacier", "Thunder", "Shadow king", "Star lord", "Nebula", "Kraken", "Griffin", "Unicorn", "Hydra", "Pharaoh", "Samurai", "Cyber god"];
  const fxDefs = new Map();
  const fxOf = (h, s, b) => { const id = `pkF-${h}-${s}-${b}`.replace(/\./g, "_"); if (!fxDefs.has(id)) fxDefs.set(id, `<filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="hueRotate" values="${h}"/><feColorMatrix type="saturate" values="${s}"/><feComponentTransfer><feFuncR type="linear" slope="${b}"/><feFuncG type="linear" slope="${b}"/><feFuncB type="linear" slope="${b}"/></feComponentTransfer></filter>`); return id; };
  const wrapF = (id, svg) => svg ? `<g filter="url(#${id})">${svg}</g>` : "";
  const KINDS3 = [["n", 500, 0], ["v", 500, 1], ["x", 400, 2]];
  Object.keys(PARTS).filter(p => p !== "body").forEach((part, pi) => {
    const all = PARTS[part].list, base = all.filter(x => !x.t && x.id !== "none" && x.price < EXA), exBase = all.filter(x => !x.t && x.price >= EXA);
    KINDS3.forEach(([kind, count, ki]) => { for (let i = 0; i < count; i++) {
      const words = kind === "n" ? CW : kind === "v" ? GEMW : MYTHW, w = words[i % words.length], hue = (i * 37 + pi * 11 + ki * 120) % 360, src = kind === "x" && exBase.length ? exBase : base;
      const b = src[(i * 7 + Math.floor(i / words.length)) % src.length];
      const y = { ...b, id: `${kind}~${i}`, name: `${kind === "v" ? "💎 " : kind === "x" ? "✦ " : ""}${w} ${b.name}${i >= words.length ? " " + (Math.floor(i / words.length) + 1) : ""}`, price: kind === "x" ? EXA : kind === "v" ? 25000 + i * 50 : 20 + i * 3, kind3: kind, vip: kind === "v" };
      delete y.t;
      if ("col" in b) { const l = part === "skin" && kind === "n" ? 25 + (i * 13) % 60 : 30 + (i * 7) % 45, sat = part === "skin" && kind === "n" ? 25 + (i * 5) % 40 : kind === "n" ? 55 + (i % 4) * 10 : 95, hh = part === "skin" && kind === "n" ? 12 + (i * 3) % 28 : hue; y.col = `hsl(${hh} ${sat}% ${l}%)`; }
      else if (part === "bg") { const a = `hsl(${hue} ${kind === "n" ? 55 : 90}% ${kind === "x" ? 12 : 22}%)`, c = `hsl(${(hue + 40 + ki * 30) % 360} ${kind === "n" ? 70 : 100}% ${kind === "n" ? 55 : 62}%)`; y.bg = kind === "x" ? `realm:${a}:${c}` : `linear:${a}:${c}`; delete y.tint; }
      else { const fid = fxOf(hue, kind === "n" ? 1 : kind === "v" ? 1.6 : 2.2, kind === "n" ? 1 : kind === "v" ? 1.1 : 1.2); y.fx = fid;
        if (part === "acc") y.draw = () => b.draw().map(v => wrapF(fid, v)); else { y.draw = (...a) => wrapF(fid, b.draw(...a)); if (b.extra) y.extra = (...a) => wrapF(fid, b.extra(...a)); } }
      all.push(y);
    } });
  });
  const EXCLUSIVES = Object.entries(PARTS).flatMap(([part, p]) => p.list.filter(x => x.price >= EXA).map(x => ({ part, it: x })));
  const combos = Object.values(PARTS).reduce((a, p) => a * p.list.length, 1);
  window.PackAvatar = { PARTS, DEFAULT, EXA, EXCLUSIVES, draw, clean, get, combos, TINTS, THEMED };
}
