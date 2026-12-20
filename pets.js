/* Pack It — real drawn pets. Every pet is drawn in a 100 × 80 box, facing right, feet on y = 78.
   Big pets (ride: 1) carry the player on their back. */
{
  const K = "#0b1024";
  const P = (d, f, x = "") => `<path d="${d}" fill="${f}" stroke="${K}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" ${x}/>`;
  const E = (cx, cy, rx, ry, f, x = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${K}" stroke-width="1.8" ${x}/>`;
  const C = (cx, cy, r, f, x = "") => E(cx, cy, r, r, f, x);
  const N = (cx, cy, rx, ry, f) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}"/>`; // no outline
  const L = (d, s, w = 1.8) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const eye = (x, y, r = 3.2) => C(x, y, r, "#fff", 'stroke-width="1.2"') + N(x + r * 0.2, y, r * 0.6, r * 0.62, K) + N(x + r * 0.45, y - r * 0.35, r * 0.22, r * 0.22, "#fff");
  const RAINBOW = ["#ff3b4e", "#ff9a1a", "#ffd23d", "#3fd16b", "#2ef2ff", "#8a7dff"];
  const shade = (hex, k) => { if (!hex.startsWith("#")) return hex; const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

  // ---- four-legged animals ----
  function quad(o) {
    const c = o.c, d = o.d || shade(c, 0.72), b = o.b || c, bw = o.bw || 22, bh = o.bh || 12, hr = o.hr || 11, neck = o.neck || 0;
    const legH = { short: 10, med: 17, long: 25, thick: 16 }[o.legs || "med"], legW = o.legs === "thick" ? 9 : 6;
    const bx = 42, by = 78 - legH - bh * 0.55, hx = bx + bw * 0.85 + neck * 0.45, hy = by - bh * 0.55 - neck, f = [];
    const backX = bx - bw * 0.9, backY = by - bh * 0.25;
    // wings and tail behind
    if (o.wings) f.push(P(`M${bx - 4} ${by - bh * 0.6} Q${bx - 30} ${by - 48} ${bx - 34} ${by - 34} Q${bx - 22} ${by - 34} ${bx - 26} ${by - 22} Q${bx - 14} ${by - 26} ${bx - 14} ${by - 14} Q${bx - 6} ${by - 18} ${bx + 6} ${by - bh * 0.5}Z`, shade(o.wings, 0.8)));
    const tails = {
      thin: L(`M${backX + 2} ${backY} Q${backX - 12} ${backY - 4} ${backX - 10} ${backY - 18}`, K, 5.5) + L(`M${backX + 2} ${backY} Q${backX - 12} ${backY - 4} ${backX - 10} ${backY - 18}`, c, 3.6),
      bushy: P(`M${backX + 3} ${backY} Q${backX - 22} ${backY + 2} ${backX - 20} ${backY - 16} Q${backX - 8} ${backY - 12} ${backX + 4} ${backY - 4}Z`, c) + (o.tailTip ? P(`M${backX - 14} ${backY - 2} Q${backX - 24} ${backY - 4} ${backX - 20} ${backY - 16} Q${backX - 16} ${backY - 10} ${backX - 12} ${backY - 8}Z`, o.tailTip) : ""),
      curl: L(`M${backX + 2} ${backY} Q${backX - 10} ${backY - 2} ${backX - 8} ${backY - 12} Q${backX - 4} ${backY - 18} ${backX} ${backY - 12}`, K, 5.5) + L(`M${backX + 2} ${backY} Q${backX - 10} ${backY - 2} ${backX - 8} ${backY - 12} Q${backX - 4} ${backY - 18} ${backX} ${backY - 12}`, c, 3.6),
      tuft: L(`M${backX + 2} ${backY} Q${backX - 10} ${backY + 6} ${backX - 12} ${backY - 6}`, K, 4.5) + L(`M${backX + 2} ${backY} Q${backX - 10} ${backY + 6} ${backX - 12} ${backY - 6}`, c, 2.8) + C(backX - 12, backY - 8, 3.6, o.mane && o.mane !== "rainbow" ? o.mane : d),
      fluff: C(backX - 2, backY - 2, 5, b),
      puff: C(backX, backY, 5, "#fff"),
      spade: L(`M${backX + 2} ${backY} Q${backX - 18} ${backY + 10} ${backX - 24} ${backY - 4}`, K, 6.5) + L(`M${backX + 2} ${backY} Q${backX - 18} ${backY + 10} ${backX - 24} ${backY - 4}`, c, 4.6) + P(`M${backX - 24} ${backY - 4} l-6 -6 l8 -2 l2 8Z`, o.spikes || d),
      rainbow: RAINBOW.map((col, i) => L(`M${backX + 2} ${backY - 2 + i} Q${backX - 16} ${backY + 4 + i * 2} ${backX - 18} ${backY + 14 + i}`, col, 2.6)).join(""),
      long: L(`M${backX + 2} ${backY} Q${backX - 20} ${backY + 4} ${backX - 26} ${backY + 14}`, K, 7) + L(`M${backX + 2} ${backY} Q${backX - 20} ${backY + 4} ${backX - 26} ${backY + 14}`, c, 5),
      none: "",
    };
    f.push(tails[o.tail || "thin"] || "");
    // far legs
    const legs = (xs, col) => xs.map(x => P(`M${x} ${by + bh * 0.2} V${78 - 3} q0 3 3 3 h${legW - 3} q2 0 2 -3 V${by + bh * 0.2}Z`.replace(/h(\d)/, `h${legW - 3}`), col) + (o.hooves ? `<rect x="${x}" y="74" width="${legW + 2}" height="4" rx="1" fill="${o.hooves}" stroke="${K}" stroke-width="1.2"/>` : "") + (o.socks ? `<rect x="${x}" y="70" width="${legW + 2}" height="8" rx="2" fill="${o.socks}"/>` : "")).join("");
    f.push(legs([bx - bw * 0.55 + 4, bx + bw * 0.45 + 2], d));
    // body
    if (o.hump) f.push(E(bx - 2, by - bh * 0.8, bw * 0.4, bh * 0.7, c));
    f.push(E(bx, by, bw, bh, c));
    if (o.fluffy) f.push([-0.6, -0.2, 0.2, 0.6].map(k => C(bx + bw * k, by - bh * 0.7, 5.5, o.fluffy === 1 ? "#fff" : o.fluffy)).join("") + E(bx, by - 1, bw * 0.92, bh * 0.85, o.fluffy === 1 ? "#fff" : o.fluffy, 'stroke="none"'));
    if (o.b && o.b !== c) f.push(N(bx + 2, by + bh * 0.45, bw * 0.7, bh * 0.4, b));
    if (o.stripes) f.push([-0.5, -0.15, 0.2, 0.55].map(k => L(`M${bx + bw * k} ${by - bh + 1} q3 ${bh * 0.6} -1 ${bh * 1.1}`, o.stripeC || K, 2.4)).join(""));
    if (o.spots) f.push([[-0.5, -0.3], [-0.1, 0.1], [0.3, -0.35], [0.55, 0.2], [-0.25, 0.45], [0.1, -0.6]].map(([kx, ky]) => N(bx + bw * kx, by + bh * ky, 3.4, 2.6, o.spotC || d)).join(""));
    if (o.spikes) f.push([-0.7, -0.4, -0.1, 0.2, 0.5].map(k => P(`M${bx + bw * k - 4} ${by - bh * 0.92} l4 -8 l4 8Z`, o.spikes)).join(""));
    if (o.saddle) f.push(P(`M${bx - 10} ${by - bh + 1} q10 -4 20 0 v6 q-10 4 -20 0Z`, o.saddle));
    // near legs
    f.push(legs([bx - bw * 0.55 - 2, bx + bw * 0.45 - 4], c));
    // neck
    if (neck) f.push(P(`M${bx + bw * 0.45} ${by - bh * 0.4} L${hx - hr * 0.6} ${hy + hr * 0.2} L${hx + hr * 0.2} ${hy + hr * 0.5} L${bx + bw * 0.95} ${by + bh * 0.1}Z`, c));
    if (neck && o.spots) f.push([0.3, 0.6].map(k => N(bx + bw * 0.7 + (hx - bx - bw * 0.7) * k, by - bh * 0.3 + (hy - by + bh * 0.3) * k, 3, 2.4, o.spotC || d)).join(""));
    // mane behind head
    if (o.mane === "rainbow") f.push(RAINBOW.map((col, i) => L(`M${hx - hr * 0.2 - i * 1.4} ${hy - hr * 0.9 + i} Q${hx - hr - 6 - i * 2} ${hy + 4} ${hx - hr * 0.6 - i * 2.4} ${hy + hr + 10 + neck * 0.4}`, col, 2.6)).join(""));
    else if (o.mane && o.maneRound) f.push(C(hx - 1, hy + 1, hr * 1.55, o.mane));
    else if (o.mane) f.push(P(`M${hx - hr * 0.2} ${hy - hr} Q${hx - hr - 8} ${hy} ${hx - hr * 0.8} ${hy + hr + neck * 0.6 + 6} L${hx - hr * 0.1} ${hy + hr * 0.4}Z`, o.mane));
    // ears behind
    const ears = {
      point: P(`M${hx - hr * 0.7} ${hy - hr * 0.5} L${hx - hr * 0.55} ${hy - hr * 1.6} L${hx - hr * 0.05} ${hy - hr * 0.85}Z`, c) + P(`M${hx + hr * 0.05} ${hy - hr * 0.8} L${hx + hr * 0.45} ${hy - hr * 1.65} L${hx + hr * 0.7} ${hy - hr * 0.55}Z`, c),
      round: C(hx - hr * 0.6, hy - hr * 0.8, hr * 0.38, c) + C(hx + hr * 0.45, hy - hr * 0.85, hr * 0.38, c),
      flop: E(hx - hr * 0.75, hy + hr * 0.05, hr * 0.32, hr * 0.7, d, `transform="rotate(18 ${hx - hr * 0.75} ${hy})"`),
      long: E(hx - hr * 0.35, hy - hr * 1.5, hr * 0.28, hr * 0.85, c) + E(hx + hr * 0.25, hy - hr * 1.55, hr * 0.28, hr * 0.85, c),
      big: E(hx - hr * 0.6, hy + hr * 0.1, hr * 0.85, hr * 1.05, d),
      tiny: C(hx - hr * 0.55, hy - hr * 0.8, hr * 0.22, c),
      horn: P(`M${hx - hr * 0.5} ${hy - hr * 0.7} q-6 -10 -2 -14 q2 8 8 8Z`, o.hornC || "#fff3b0") + P(`M${hx + hr * 0.1} ${hy - hr * 0.85} q-2 -11 3 -14 q0 9 5 9Z`, o.hornC || "#fff3b0"),
      none: "",
    };
    f.push(ears[o.ears || "point"] || "");
    if (o.antlers) f.push(L(`M${hx - 3} ${hy - hr * 0.8} l-4 -12 m2 5 l-7 -3 m9 10 l-2 -4 M${hx + 3} ${hy - hr * 0.85} l3 -13 m-1 5 l6 -4`, o.antlers, 3));
    if (o.goatHorns) f.push(L(`M${hx - 2} ${hy - hr * 0.8} q-10 -8 -14 2`, o.goatHorns, 3.4));
    if (o.ossi) f.push(L(`M${hx - 3} ${hy - hr} v-6 M${hx + 2} ${hy - hr} v-6`, K, 2.4) + N(hx - 3, hy - hr - 6, 2, 2, o.d || d) + N(hx + 2, hy - hr - 6, 2, 2, o.d || d));
    // head
    f.push(C(hx, hy, hr, c));
    if (o.mask) f.push(P(`M${hx - hr * 0.6} ${hy - hr * 0.35} q${hr * 0.6} -4 ${hr * 1.5} 0 q0 6 -4 7 q-${hr * 0.5} -3 -${hr * 1.1} 0 q-3 -1 -3 -7Z`, o.mask, 'stroke="none"'));
    if (o.ears === "round" && o.innerEar) f.push(N(hx + hr * 0.45, hy - hr * 0.85, hr * 0.18, hr * 0.18, o.innerEar));
    if (o.horn) f.push(P(`M${hx + hr * 0.05} ${hy - hr * 0.8} L${hx + hr * 0.55} ${hy - hr * 2.2} L${hx + hr * 0.55} ${hy - hr * 0.7}Z`, "#ffd23d") + L(`M${hx + hr * 0.2} ${hy - hr * 1.1} l5 -2 M${hx + hr * 0.32} ${hy - hr * 1.5} l4 -2`, "#b88a00", 1.2));
    // snout
    const sn = o.snout || "short";
    if (o.trunk) f.push(P(`M${hx + hr * 0.6} ${hy} q${hr * 0.9} 2 ${hr * 0.8} ${hr * 1.2} q-1 ${hr * 0.8} 4 ${hr * 1.2} l-3 3 q-7 -4 -5 -${hr * 1.2} q0 -${hr * 0.5} -${hr * 0.6} -${hr * 0.7}Z`, c));
    else if (sn === "beak") f.push(P(`M${hx + hr * 0.75} ${hy - 2} L${hx + hr * 1.75} ${hy + 3} L${hx + hr * 0.75} ${hy + 6}Z`, o.beak || "#ffb02e"));
    else if (sn === "flat") f.push(E(hx + hr * 0.85, hy + hr * 0.15, hr * 0.32, hr * 0.42, o.snoutC || "#ff9ab8") + N(hx + hr * 0.95, hy + hr * 0.02, 1.2, 1.6, K) + N(hx + hr * 0.95, hy + hr * 0.32, 1.2, 1.6, K));
    else if (sn === "croc") f.push(P(`M${hx + hr * 0.3} ${hy - hr * 0.3} L${hx + hr * 2.6} ${hy} L${hx + hr * 2.6} ${hy + hr * 0.5} L${hx + hr * 0.3} ${hy + hr * 0.7}Z`, c) + L(`M${hx + hr * 0.8} ${hy + hr * 0.25} H${hx + hr * 2.5}`, K, 1.4) + [1, 1.4, 1.8, 2.2].map(k => P(`M${hx + hr * k} ${hy + hr * 0.25} l1.5 3 l1.5 -3Z`, "#fff", 'stroke-width="0.8"')).join(""));
    else if (sn !== "none") { const sl = sn === "long" ? 1.05 : sn === "med" ? 0.8 : 0.55; f.push(E(hx + hr * (0.4 + sl * 0.45), hy + hr * 0.25, hr * sl * 0.6, hr * 0.42, o.snoutC || b)); f.push(N(hx + hr * (0.4 + sl * 0.92), hy + hr * 0.12, 2.4, 1.8, K)); f.push(L(`M${hx + hr * (0.4 + sl * 0.7)} ${hy + hr * 0.5} q2 2 4 0`, K, 1.2)); }
    if (o.rhino) f.push(P(`M${hx + hr * 1.1} ${hy - hr * 0.1} L${hx + hr * 1.5} ${hy - hr * 1.1} L${hx + hr * 1.5} ${hy + hr * 0.1}Z`, "#f4ead8"));
    if (o.tusk) f.push(P(`M${hx + hr * 0.6} ${hy + hr * 0.6} q8 2 10 -5 q-4 8 -10 8Z`, "#fff8e8"));
    if (o.eyePatch) f.push(N(hx + hr * 0.28, hy - hr * 0.2, 4.6, 3.8, o.eyePatch === 1 ? K : o.eyePatch));
    f.push(eye(hx + hr * 0.3, hy - hr * 0.22, o.big ? 3.6 : 3.1));
    if (o.blush !== 0) f.push(N(hx + hr * 0.15, hy + hr * 0.4, 2.6, 1.6, "rgba(255,120,150,.45)"));
    if (o.fluffy) f.push(C(hx - 1, hy - hr * 0.85, 4.5, o.fluffy === 1 ? "#fff" : o.fluffy) + C(hx + 4, hy - hr * 0.95, 4, o.fluffy === 1 ? "#fff" : o.fluffy));
    if (o.wings) f.push(P(`M${bx - 2} ${by - bh * 0.5} Q${bx - 24} ${by - 52} ${bx - 18} ${by - 40} Q${bx - 10} ${by - 40} ${bx - 12} ${by - 30} Q${bx - 2} ${by - 32} ${bx - 2} ${by - 22} Q${bx + 6} ${by - 26} ${bx + 10} ${by - bh * 0.5}Z`, o.wings));
    return f.join("");
  }

  // ---- sitting animals (front-facing) ----
  function sit(o) {
    const c = o.c, b = o.b || shade(c, 1.25), s = o.small ? 0.82 : o.big ? 1.15 : 1, cx = 50, f = [];
    const by = 78 - 20 * s, hy = by - 24 * s, hr = 15 * s;
    if (o.tail === "curl") f.push(L(`M${cx + 12} ${by + 8} q20 2 18 -16 q-2 -8 -8 -4`, K, 5.5) + L(`M${cx + 12} ${by + 8} q20 2 18 -16 q-2 -8 -8 -4`, c, 3.6));
    if (o.tail === "bushy") f.push(P(`M${cx + 10} ${by + 12} Q${cx + 34} ${by + 4} ${cx + 30} ${by - 26} Q${cx + 22} ${by - 34} ${cx + 18} ${by - 22} Q${cx + 24} ${by - 4} ${cx + 8} ${by + 4}Z`, c));
    if (o.tail === "flat") f.push(E(cx + 22, by + 14, 14, 5, o.tailC || shade(c, 0.6), `transform="rotate(-20 ${cx + 22} ${by + 14})"`));
    if (o.tail === "thin") f.push(L(`M${cx + 12} ${by + 14} q16 0 20 -10`, K, 5) + L(`M${cx + 12} ${by + 14} q16 0 20 -10`, c, 3.2));
    if (o.tail === "big") f.push(P(`M${cx + 8} ${by + 12} Q${cx + 34} ${by + 14} ${cx + 42} ${by + 4} Q${cx + 30} ${by + 2} ${cx + 10} ${by + 2}Z`, c));
    f.push(E(cx, by, 17 * s, 19 * s, c));
    f.push(N(cx, by + 4 * s, 10 * s, 13 * s, b));
    if (o.ears === "long") f.push(E(cx - 7 * s, hy - 22 * s, 4.5 * s, 13 * s, c) + E(cx + 7 * s, hy - 22 * s, 4.5 * s, 13 * s, c) + N(cx - 7 * s, hy - 22 * s, 2 * s, 9 * s, o.b || "#ffc0d0") + N(cx + 7 * s, hy - 22 * s, 2 * s, 9 * s, o.b || "#ffc0d0"));
    if (o.ears === "round") f.push(C(cx - hr * 0.8, hy - hr * 0.8, hr * 0.38, o.d || c) + C(cx + hr * 0.8, hy - hr * 0.8, hr * 0.38, o.d || c));
    if (o.ears === "fluff") f.push(C(cx - hr * 0.95, hy - hr * 0.45, hr * 0.5, c) + C(cx + hr * 0.95, hy - hr * 0.45, hr * 0.5, c) + N(cx - hr * 0.95, hy - hr * 0.45, hr * 0.28, hr * 0.28, "#fff"));
    if (o.ears === "side") f.push(C(cx - hr * 1.0, hy, hr * 0.35, b) + C(cx + hr * 1.0, hy, hr * 0.35, b));
    if (o.ears === "tiny") f.push(C(cx - hr * 0.7, hy - hr * 0.75, hr * 0.2, c) + C(cx + hr * 0.7, hy - hr * 0.75, hr * 0.2, c));
    if (o.ears === "mouse") f.push(C(cx - hr * 0.85, hy - hr * 0.75, hr * 0.55, c) + C(cx + hr * 0.85, hy - hr * 0.75, hr * 0.55, c) + N(cx - hr * 0.85, hy - hr * 0.75, hr * 0.32, hr * 0.32, "#ffb0c4") + N(cx + hr * 0.85, hy - hr * 0.75, hr * 0.32, hr * 0.32, "#ffb0c4"));
    if (o.ears === "point") f.push(P(`M${cx - hr * 0.85} ${hy - hr * 0.3} L${cx - hr * 0.6} ${hy - hr * 1.4} L${cx - hr * 0.1} ${hy - hr * 0.8}Z`, c) + P(`M${cx + hr * 0.85} ${hy - hr * 0.3} L${cx + hr * 0.6} ${hy - hr * 1.4} L${cx + hr * 0.1} ${hy - hr * 0.8}Z`, c));
    if (o.arms) f.push(E(cx - 13 * s, by + 2 * s, 4.5 * s, 9 * s, o.d || c, `transform="rotate(20 ${cx - 13 * s} ${by})"`) + E(cx + 13 * s, by + 2 * s, 4.5 * s, 9 * s, o.d || c, `transform="rotate(-20 ${cx + 13 * s} ${by})"`));
    f.push(E(cx - 8 * s, 76, 7 * s, 3.5 * s, o.d || c) + E(cx + 8 * s, 76, 7 * s, 3.5 * s, o.d || c));
    f.push(C(cx, hy, hr, c));
    if (o.face) f.push(E(cx, hy + hr * 0.15, hr * 0.72, hr * 0.62, b, 'stroke="none"'));
    if (o.mane) f.push(C(cx, hy, hr * 1.4, o.mane) + C(cx, hy, hr, c));
    if (o.cheeks) f.push(N(cx - hr * 0.62, hy + hr * 0.35, hr * 0.3, hr * 0.24, b) + N(cx + hr * 0.62, hy + hr * 0.35, hr * 0.3, hr * 0.24, b));
    if (o.eyePatch) f.push(N(cx - hr * 0.38, hy - hr * 0.05, hr * 0.28, hr * 0.34, o.eyePatch === 1 ? K : o.eyePatch) + N(cx + hr * 0.38, hy - hr * 0.05, hr * 0.28, hr * 0.34, o.eyePatch === 1 ? K : o.eyePatch));
    if (o.mask) f.push(N(cx, hy - hr * 0.1, hr * 0.85, hr * 0.28, o.mask));
    f.push(eye(cx - hr * 0.38, hy - hr * 0.08, 3 * s) + eye(cx + hr * 0.38, hy - hr * 0.08, 3 * s));
    f.push(o.nose === "big" ? E(cx, hy + hr * 0.3, hr * 0.22, hr * 0.28, K) : N(cx, hy + hr * 0.28, 2.2 * s, 1.6 * s, K));
    f.push(L(`M${cx - 3 * s} ${hy + hr * 0.5} q${3 * s} ${3 * s} ${6 * s} 0`, K, 1.3));
    if (o.teeth) f.push(`<rect x="${cx - 2.5}" y="${hy + hr * 0.52}" width="5" height="4" fill="#fff" stroke="${K}" stroke-width="1"/>`);
    f.push(N(cx - hr * 0.6, hy + hr * 0.38, 2.4, 1.4, "rgba(255,120,150,.5)") + N(cx + hr * 0.6, hy + hr * 0.38, 2.4, 1.4, "rgba(255,120,150,.5)"));
    if (o.pouch) f.push(P(`M${cx - 8} ${by + 6} q8 8 16 0`, "none"));
    return f.join("");
  }

  // ---- birds ----
  function bird(o) {
    const c = o.c, b = o.b || shade(c, 1.3), s = o.small ? 0.75 : o.big ? 1.25 : 1, f = [], legLen = o.longLegs ? 26 : 6;
    const cx = 48, by = 78 - legLen - 16 * s, hy = by - 20 * s, hr = 11 * s;
    if (o.fan) f.push([-60, -35, -10, 15, 40, 65].map((a, i) => `<g transform="rotate(${a} ${cx - 6} ${by})">${E(cx - 6, by - 26, 6, 22, i % 2 ? o.b : c)}${C(cx - 6, by - 42, 3.4, "#ffd23d")}${N(cx - 6, by - 42, 1.6, 1.6, "#1e6fd9")}</g>`).join(""));
    if (o.spread) f.push(P(`M${cx - 4} ${by - 6} Q${cx - 46} ${by - 40} ${cx - 44} ${by - 10} Q${cx - 30} ${by - 14} ${cx - 30} ${by} Q${cx - 18} ${by - 4} ${cx - 4} ${by + 4}Z`, o.wingC || c) + P(`M${cx + 4} ${by - 6} Q${cx + 46} ${by - 40} ${cx + 44} ${by - 10} Q${cx + 30} ${by - 14} ${cx + 30} ${by} Q${cx + 18} ${by - 4} ${cx + 4} ${by + 4}Z`, o.wingC || c));
    if (o.flame) f.push([0, 1, 2].map(i => P(`M${cx - 6} ${by + 8} Q${cx - 26 - i * 8} ${by + 4 + i * 6} ${cx - 30 - i * 6} ${by + 20 + i * 4} Q${cx - 18} ${by + 14} ${cx - 4} ${by + 14}Z`, ["#ff3b4e", "#ff9a1a", "#ffd23d"][i])).join(""));
    if (o.tailLong) f.push(P(`M${cx - 8} ${by + 6} L${cx - 26} ${by + 28} L${cx - 18} ${by + 30} L${cx - 2} ${by + 12}Z`, o.wingC || c));
    if (o.longLegs || !o.noLegs) f.push(L(`M${cx - 4} ${by + 14 * s} V78 M${cx + 4} ${by + 14 * s} V78`, o.legC || "#ff9a1a", 2.4) + L(`M${cx - 8} 78 h7 M${cx} 78 h7`, o.legC || "#ff9a1a", 2.4));
    if (o.neck) f.push(L(`M${cx + 4} ${by - 8} Q${cx + 18} ${by - 20} ${cx + 6} ${hy - 16}`, K, 8.5) + L(`M${cx + 4} ${by - 8} Q${cx + 18} ${by - 20} ${cx + 6} ${hy - 16}`, c, 6));
    f.push(E(cx, by, 15 * s, 18 * s, c));
    f.push(N(cx + 2, by + 4 * s, 9 * s, 12 * s, b));
    if (!o.spread) f.push(P(`M${cx - 12 * s} ${by - 8 * s} Q${cx - 22 * s} ${by + 6 * s} ${cx - 8 * s} ${by + 14 * s} Q${cx - 4 * s} ${by} ${cx - 12 * s} ${by - 8 * s}Z`, o.wingC || shade(c, 0.8)));
    const hx = o.neck ? cx + 6 : cx, hyy = o.neck ? hy - 18 : hy;
    if (o.crest) f.push(L(`M${hx - 2} ${hyy - hr} l-3 -8 M${hx + 1} ${hyy - hr} l0 -9 M${hx + 4} ${hyy - hr} l3 -8`, o.crestC || c, 2) + C(hx - 5, hyy - hr - 8, 1.8, o.b || "#2ef2ff") + C(hx + 1, hyy - hr - 9, 1.8, o.b || "#2ef2ff") + C(hx + 7, hyy - hr - 8, 1.8, o.b || "#2ef2ff"));
    if (o.owl) f.push(P(`M${hx - hr * 0.8} ${hyy - hr * 0.6} l-2 -9 l8 5Z M${hx + hr * 0.8} ${hyy - hr * 0.6} l2 -9 l-8 5Z`, c));
    f.push(C(hx, hyy, hr, c));
    if (o.owl) f.push(C(hx - hr * 0.42, hyy - 1, hr * 0.42, "#fff4d8") + C(hx + hr * 0.42, hyy - 1, hr * 0.42, "#fff4d8"));
    if (o.penguinFace) f.push(N(hx, hyy + hr * 0.25, hr * 0.7, hr * 0.6, "#fff"));
    f.push(eye(hx - hr * 0.42, hyy - 1, o.owl ? 3.6 : 2.6) + eye(hx + hr * 0.42, hyy - 1, o.owl ? 3.6 : 2.6));
    f.push(o.duckBill ? E(hx + hr * 0.2, hyy + hr * 0.5, hr * 0.55, hr * 0.25, o.beak || "#ff9a1a") : P(`M${hx - 3} ${hyy + hr * 0.25} L${hx + 3} ${hyy + hr * 0.25} L${hx} ${hyy + hr * (o.hook ? 0.95 : 0.75)}Z`, o.beak || "#ffb02e"));
    return f.join("");
  }

  // ---- sea animals ----
  function fish(o) {
    const c = o.c, b = o.b || shade(c, 1.3), big = o.big ? 1.2 : 1, f = [], cx = 46, cy = 52, rx = 28 * big, ry = (o.whale ? 17 : 13) * big;
    f.push(P(`M${cx - rx + 4} ${cy} L${cx - rx - 14} ${cy - 14} Q${cx - rx - 8} ${cy} ${cx - rx - 14} ${cy + 14}Z`, o.d || c));
    if (o.fin) f.push(P(`M${cx - 6} ${cy - ry + 2} L${cx + 2} ${cy - ry - 18} L${cx + 12} ${cy - ry + 2}Z`, c));
    else f.push(P(`M${cx - 8} ${cy - ry + 2} Q${cx} ${cy - ry - 10} ${cx + 8} ${cy - ry + 1}Z`, o.d || c));
    f.push(E(cx, cy, rx, ry, c));
    f.push(N(cx + 4, cy + ry * 0.45, rx * 0.8, ry * 0.42, b));
    if (o.stripes) f.push(L(`M${cx - 6} ${cy - ry + 2} q4 ${ry} 0 ${ry * 2 - 4} M${cx + 8} ${cy - ry + 3} q4 ${ry} 0 ${ry * 2 - 6}`, o.d, 3));
    if (o.snout) f.push(E(cx + rx + 3, cy + 3, 7, 3.6, c));
    if (o.spout) f.push(L(`M${cx + 6} ${cy - ry} v-8 m0 0 q-6 -6 -10 -2 m10 2 q6 -6 10 -2`, "#8fd8ff", 2.6));
    f.push(P(`M${cx + 2} ${cy + 4} q8 10 0 14 q-4 -6 0 -14Z`, o.d || shade(c, 0.8)));
    f.push(eye(cx + rx * 0.6, cy - ry * 0.25, 3.2));
    f.push(o.teeth ? P(`M${cx + rx * 0.5} ${cy + ry * 0.35} L${cx + rx * 0.95} ${cy + ry * 0.15} L${cx + rx * 0.9} ${cy + ry * 0.55}Z`, "#fff", 'stroke-width="1"') + L(`M${cx + rx * 0.55} ${cy + ry * 0.4} l3 -2 l2 3 l3 -3 l2 3`, K, 1) : L(`M${cx + rx * 0.75} ${cy + ry * 0.35} q3 2 6 0`, K, 1.3));
    return f.join("");
  }
  // ---- everything else, one small drawing each ----
  const OTHER = {
    frog: o => E(50, 66, 22, 13, o.c) + N(50, 70, 14, 7, o.b) + C(40, 50, 7, o.c) + C(60, 50, 7, o.c) + eye(40, 50, 3.6) + eye(60, 50, 3.6) + L("M42 62 q8 6 16 0", K, 1.6) + E(32, 76, 8, 3, o.c) + E(68, 76, 8, 3, o.c),
    turtle: o => E(78, 62, 8, 7, o.c) + eye(81, 60, 2.6) + [26, 38, 58, 70].map(x => E(x, 74, 5, 5, o.c)).join("") + P("M20 70 Q22 36 48 34 Q74 36 76 70Z", o.shell) + L("M34 44 L40 66 M48 36 V68 M62 44 L56 66 M24 56 H72", o.d, 2) + L("M18 70 H78", K, 1.8),
    octo: o => [20, 32, 44, 56, 68, 80].map((x, i) => L(`M${x} 54 q${i % 2 ? 6 : -6} 12 ${i % 2 ? -2 : 2} 22`, K, 7.5) + L(`M${x} 54 q${i % 2 ? 6 : -6} 12 ${i % 2 ? -2 : 2} 22`, o.c, 5.5)).join("") + E(50, 40, 24, 22, o.c) + eye(42, 40, 3.6) + eye(58, 40, 3.6) + L("M46 50 q4 3 8 0", K, 1.6) + N(36, 30, 3, 2, "rgba(255,255,255,.6)"),
    hedge: o => P("M18 66 Q16 36 46 32 Q70 32 76 56 L80 64Z", o.c) + [26, 36, 46, 56, 66].map((x, i) => P(`M${x - 6} ${50 - (i % 2) * 6} l4 -12 l4 12Z`, shade(o.c, 0.7))).join("") + P("M62 50 Q80 50 88 62 Q80 70 62 68Z", o.b) + N(88, 62, 2.4, 2, K) + eye(74, 56, 2.6) + E(30, 74, 5, 4, o.b) + E(66, 74, 5, 4, o.b),
    snail: o => E(56, 72, 34, 6, o.c) + C(44, 52, 20, o.d) + L("M44 52 m-12 0 a12 12 0 1 1 12 12 a7 7 0 1 1 -6 -7", "#fff3d0", 2.4) + L("M84 68 l4 -18 M78 68 l-1 -18", K, 2) + C(88, 49, 3, o.c) + C(77, 49, 3, o.c) + eye(82, 62, 2.6),
    ladybug: o => E(68, 62, 9, 9, K) + E(46, 60, 24, 18, o.c) + L("M46 42 V78", K, 2) + [[36, 54], [56, 54], [34, 68], [58, 68], [46, 48]].map(([x, y]) => N(x, y, 4, 4, K)).join("") + eye(70, 60, 2.4) + L("M72 54 q4 -8 8 -8 M68 54 q0 -10 4 -12", K, 1.6),
    bee: o => E(50, 56, 22, 15, o.c) + L("M42 42 V70 M54 42 V70", K, 5) + E(40, 36, 10, 14, "rgba(220,240,255,.85)", `transform="rotate(-20 40 36)"`) + E(56, 34, 10, 14, "rgba(220,240,255,.85)", `transform="rotate(15 56 34)"`) + C(74, 54, 9, o.c) + eye(77, 52, 2.6) + P("M26 56 l-8 2 l8 3Z", K) + L("M76 46 q2 -8 6 -8 M72 46 q-2 -8 0 -10", K, 1.5),
    butterfly: o => E(36, 42, 18, 16, o.c) + E(64, 42, 18, 16, o.c) + E(38, 64, 12, 11, o.d) + E(62, 64, 12, 11, o.d) + N(36, 42, 7, 6, o.d) + N(64, 42, 7, 6, o.d) + E(50, 52, 4, 18, K) + L("M48 34 q-4 -10 -8 -12 M52 34 q4 -10 8 -12", K, 1.6) + C(40, 22, 2, K) + C(60, 22, 2, K),
    robot: o => `<rect x="30" y="44" width="40" height="28" rx="6" fill="${o.c}" stroke="${K}" stroke-width="1.8"/>` + `<rect x="34" y="18" width="32" height="24" rx="6" fill="${o.c}" stroke="${K}" stroke-width="1.8"/>` + `<rect x="38" y="24" width="24" height="10" rx="4" fill="${K}"/>` + N(44, 29, 3, 3, o.d) + N(56, 29, 3, 3, o.d) + L("M50 18 V10", K, 2) + C(50, 9, 3, "#ff3b4e") + `<rect x="36" y="72" width="10" height="6" rx="2" fill="${K}"/><rect x="54" y="72" width="10" height="6" rx="2" fill="${K}"/>` + C(50, 58, 5, o.d) + L("M30 52 l-8 8 M70 52 l8 8", K, 3),
    alien: o => E(50, 64, 14, 14, o.c) + E(50, 34, 22, 20, o.c) + E(41, 34, 7, 10, K, `transform="rotate(-20 41 34)"`) + E(59, 34, 7, 10, K, `transform="rotate(20 59 34)"`) + N(39, 30, 2, 2, "#fff") + N(57, 30, 2, 2, "#fff") + L("M44 12 l-4 -6 M56 12 l4 -6", K, 1.8) + C(39, 6, 2.6, "#ffd23d") + C(61, 6, 2.6, "#ffd23d") + L("M46 46 q4 3 8 0", K, 1.4) + E(42, 77, 5, 2.5, o.c) + E(58, 77, 5, 2.5, o.c),
    ghost: o => P("M26 78 V40 Q26 14 50 14 Q74 14 74 40 V78 L68 72 L62 78 L56 72 L50 78 L44 72 L38 78 L32 72Z", o.c, 'fill-opacity=".92"') + E(42, 38, 4, 6, K) + E(58, 38, 4, 6, K) + E(50, 54, 5, 6, K) + N(38, 46, 3, 2, "rgba(255,120,150,.5)") + N(62, 46, 3, 2, "rgba(255,120,150,.5)"),
    snake: o => L("M14 70 Q30 50 46 66 T80 56", K, 13) + L("M14 70 Q30 50 46 66 T80 56", o.c, 10) + [22, 36, 52, 66].map(x => N(x, 62 - (x % 3) * 2, 2.6, 2, o.d)).join("") + E(84, 50, 10, 8, o.c) + eye(87, 47, 2.6) + L("M93 52 l6 2 m-6 -2 l6 -1", "#ff3b4e", 1.4),
    crab: o => E(50, 62, 24, 14, o.c) + L("M28 64 l-8 10 M32 70 l-6 8 M72 64 l8 10 M68 70 l6 8", K, 2.6) + C(22, 44, 8, o.c) + C(78, 44, 8, o.c) + L("M22 44 l6 -2 M78 44 l-6 -2", K, 2) + L("M42 50 V38 M58 50 V38", K, 2) + eye(42, 36, 3.2) + eye(58, 36, 3.2) + L("M46 64 q4 3 8 0", K, 1.4),
    seal: o => P("M14 74 Q20 54 44 52 Q60 40 74 44 Q86 50 82 62 Q78 74 60 76Z", o.c) + P("M14 74 l-8 -6 l2 10Z", o.c) + eye(72, 52, 2.8) + N(82, 56, 2.4, 1.8, K) + L("M78 60 l8 -1 M78 61 l8 2", K, 1) + E(48, 74, 9, 3.5, shade(o.c, 0.8)),
    dino: o => L("M26 46 Q8 52 4 70", K, 11) + L("M26 46 Q8 52 4 70", o.c, 8.5) + E(40, 46, 22, 16, o.c) + N(44, 52, 14, 8, o.b) + [0, 1, 2, 3].map(i => P(`M${24 + i * 9} ${33 - (i % 2) * 2} l4 -9 l4 9Z`, o.d || "#ffb02e")).join("") + `<rect x="32" y="56" width="10" height="22" rx="3" fill="${shade(o.c, 0.8)}" stroke="${K}" stroke-width="1.8"/><rect x="44" y="56" width="10" height="22" rx="3" fill="${o.c}" stroke="${K}" stroke-width="1.8"/>` + P("M52 36 Q56 16 72 14 Q90 14 92 28 Q92 38 80 40 L60 44Z", o.c) + L("M72 34 H90", K, 1.4) + [76, 81, 86].map(x => P(`M${x} 34 l1.5 3 l1.5 -3Z`, "#fff", 'stroke-width=".8"')).join("") + eye(76, 22, 3.4) + L("M58 46 l8 4 M58 50 l7 3", K, 2.4),
    longneck: o => L("M22 52 Q6 60 2 74", K, 10) + L("M22 52 Q6 60 2 74", o.c, 7.5) + [26, 54].map(x => `<rect x="${x}" y="56" width="9" height="22" rx="3" fill="${shade(o.c, 0.85)}" stroke="${K}" stroke-width="1.8"/>`).join("") + E(42, 52, 24, 15, o.c) + [30, 46].map(x => `<rect x="${x}" y="58" width="9" height="20" rx="3" fill="${o.c}" stroke="${K}" stroke-width="1.8"/>`).join("") + L("M58 46 Q76 30 74 6", K, 12) + L("M58 46 Q76 30 74 6", o.c, 9.5) + E(80, 6, 9, 6, o.c) + eye(82, 4, 2.4) + [36, 46, 56].map(x => N(x, 46, 3, 2.4, o.d || shade(o.c, 0.75))).join(""),
  };

  // id: [kind, options] — names live in the shop list in app.js
  const SP = {
    cat: ["quad", { c: "#f4a64a", b: "#ffe2b8", ears: "point", tail: "thin", snout: "short", bw: 19, bh: 10, hr: 11, stripes: 1, stripeC: "#c9752a" }],
    dog: ["quad", { c: "#c98a4b", b: "#f6dcb8", ears: "flop", tail: "curl", snout: "med", bw: 20, bh: 11, hr: 11 }],
    bunny: ["sit", { c: "#f2f2f7", b: "#ffd0dc", ears: "long", small: 1 }],
    hamster: ["sit", { c: "#e8b06a", b: "#fff1dc", ears: "round", cheeks: 1, small: 1 }],
    fox: ["quad", { c: "#ff7a1a", b: "#fff4e8", ears: "point", tail: "bushy", tailTip: "#fff", snout: "long", bw: 19, bh: 10, hr: 10, socks: "#3a2a20" }],
    panda: ["sit", { c: "#ffffff", d: "#22232b", ears: "round", eyePatch: 1, arms: 1 }],
    koala: ["sit", { c: "#9aa3b2", b: "#e8ecf2", ears: "fluff", nose: "big", arms: 1 }],
    penguin: ["bird", { c: "#22253a", b: "#ffffff", beak: "#ffb02e", penguinFace: 1 }],
    frog: ["frog", { c: "#3fd16b", b: "#b9f7c9" }],
    owl: ["bird", { c: "#8a5a34", b: "#e9c99a", beak: "#ffb02e", owl: 1, hook: 1 }],
    turtle: ["turtle", { c: "#59c36a", d: "#2e7d3a", shell: "#8a5a2b" }],
    octopus: ["octo", { c: "#ff6f91" }],
    monkey: ["sit", { c: "#8a5a34", b: "#f1c79a", ears: "side", face: 1, tail: "curl", arms: 1 }],
    chick: ["bird", { c: "#ffd23d", beak: "#ff8a1a", small: 1 }],
    unicornfish: ["fish", { c: "#2ef2ff", d: "#ff3df2", stripes: 1 }],
    hedgehog: ["hedge", { c: "#7a5a3a", b: "#f1d3b0" }],
    sloth: ["sit", { c: "#a08566", b: "#e6d3b8", eyePatch: "#5a4630", arms: 1, face: 1 }],
    otter: ["sit", { c: "#7a4f2e", b: "#d9b48f", ears: "tiny", arms: 1, tail: "thin", face: 1 }],
    parrot: ["bird", { c: "#ff3b4e", b: "#ffd23d", beak: "#22232b", wingC: "#2e8bff", tailLong: 1, hook: 1 }],
    dolphin: ["fish", { c: "#5aa7e8", b: "#dff1ff", snout: 1, big: 1 }, 1],
    lion: ["quad", { c: "#f2b24a", b: "#ffe3ad", mane: "#a8571f", maneRound: 1, ears: "round", tail: "tuft", snout: "short", bw: 24, bh: 13, hr: 12 }, 1],
    tiger: ["quad", { c: "#ff8a1a", b: "#fff4e8", ears: "round", tail: "thin", snout: "short", bw: 25, bh: 13, hr: 12, stripes: 1 }, 1],
    wolf: ["quad", { c: "#8d96a8", b: "#e6eaf0", ears: "point", tail: "bushy", snout: "long", legs: "long", bw: 23, bh: 12, hr: 11 }, 1],
    bear: ["quad", { c: "#8a5a34", b: "#c99a6a", ears: "round", tail: "none", snout: "med", legs: "short", bw: 27, bh: 16, hr: 13 }, 1],
    polar: ["quad", { c: "#f4f8ff", b: "#e1e8f2", ears: "round", tail: "none", snout: "med", legs: "short", bw: 27, bh: 16, hr: 13 }, 1],
    llama: ["quad", { c: "#f3e6cf", b: "#fff8ec", ears: "long", neck: 20, tail: "fluff", snout: "med", legs: "long", bw: 21, bh: 12, hr: 9, fluffy: 1 }, 1],
    giraffe: ["quad", { c: "#ffcf4a", d: "#b5651d", spots: 1, neck: 32, ears: "point", ossi: 1, tail: "tuft", snout: "med", legs: "long", bw: 20, bh: 12, hr: 8 }, 1],
    elephant: ["quad", { c: "#9aa6b8", ears: "big", trunk: 1, tail: "thin", legs: "thick", bw: 28, bh: 17, hr: 14, tusk: 1 }, 1],
    shark: ["fish", { c: "#7f8ea3", b: "#eef3f8", fin: 1, teeth: 1, big: 1 }, 1],
    dino: ["dino", { c: "#3fd16b", b: "#c9f5b0", d: "#ffb02e" }, 1],
    robot: ["robot", { c: "#b8c3d6", d: "#2ef2ff" }],
    alien: ["alien", { c: "#7dff7a" }],
    ghost: ["ghost", { c: "#ffffff" }],
    butterfly: ["butterfly", { c: "#ff3df2", d: "#2ef2ff" }],
    snail: ["snail", { c: "#f1c27a", d: "#a8571f" }],
    ladybug: ["ladybug", { c: "#ff3b4e" }],
    peacock: ["bird", { c: "#1e6fd9", b: "#2ec4a6", beak: "#22232b", fan: 1, crest: 1 }],
    flamingo: ["bird", { c: "#ff8ab8", beak: "#22232b", longLegs: 1, neck: 1, legC: "#ff8ab8", hook: 1 }],
    dragon: ["quad", { c: "#ffd23d", b: "#fff3b0", wings: "#ffb02e", ears: "horn", tail: "spade", snout: "long", bw: 26, bh: 14, hr: 12, neck: 10, spikes: "#ff8a1a", blush: 0 }, 1],
    unicorn: ["quad", { c: "#ffffff", b: "#f4eaff", mane: "rainbow", horn: 1, ears: "point", tail: "rainbow", snout: "long", legs: "long", bw: 23, bh: 12, hr: 10, neck: 12, hooves: "#ffd23d" }, 1],
    // new pets
    horse: ["quad", { c: "#a0643a", b: "#c98a5a", mane: "#3a2213", ears: "point", tail: "long", snout: "long", legs: "long", bw: 24, bh: 12, hr: 10, neck: 14, hooves: "#3a2213", saddle: "#ff3b4e" }, 1],
    racehorse: ["quad", { c: "#2b2b33", b: "#3a3a46", mane: "#1b1b1b", ears: "point", tail: "long", snout: "long", legs: "long", bw: 24, bh: 11, hr: 10, neck: 14, hooves: "#ffd23d", saddle: "#2ef2ff", socks: "#fff" }, 1],
    pony: ["quad", { c: "#ff9ac8", b: "#ffd0e6", mane: "#8a7dff", ears: "point", tail: "long", snout: "med", legs: "med", bw: 20, bh: 11, hr: 10, neck: 8, hooves: "#fff" }, 1],
    pegasus: ["quad", { c: "#ffffff", b: "#eef6ff", mane: "#8fd8ff", wings: "#e8f4ff", ears: "point", tail: "long", snout: "long", legs: "long", bw: 23, bh: 12, hr: 10, neck: 12, hooves: "#c9d6e8" }, 1],
    griffin: ["quad", { c: "#d9a24a", b: "#fff1d0", wings: "#a8571f", ears: "point", tail: "tuft", snout: "beak", beak: "#ffd23d", legs: "med", bw: 25, bh: 13, hr: 11, neck: 8, blush: 0 }, 1],
    phoenix: ["bird", { c: "#ff5a1a", b: "#ffd23d", beak: "#ffd23d", spread: 1, wingC: "#ff3b4e", flame: 1, crest: 1, crestC: "#ffd23d", big: 1 }, 1],
    eagle: ["bird", { c: "#6a4426", b: "#fff", beak: "#ffd23d", spread: 1, wingC: "#4a2e18", hook: 1, big: 1 }, 1],
    icedragon: ["quad", { c: "#9fe8ff", b: "#e8fbff", wings: "#5ac8ff", ears: "horn", hornC: "#ffffff", tail: "spade", snout: "long", bw: 26, bh: 14, hr: 12, neck: 10, spikes: "#2e8bff", blush: 0 }, 1],
    shadowdragon: ["quad", { c: "#3a2b5a", b: "#6a4fa0", wings: "#1b1430", ears: "horn", hornC: "#ff3df2", tail: "spade", snout: "long", bw: 26, bh: 14, hr: 12, neck: 10, spikes: "#ff3df2", blush: 0 }, 1],
    firedragon: ["quad", { c: "#ff3b4e", b: "#ffb02e", wings: "#ff7a1a", ears: "horn", tail: "spade", snout: "long", bw: 26, bh: 14, hr: 12, neck: 10, spikes: "#ffd23d", blush: 0 }, 1],
    raccoon: ["quad", { c: "#8a8f9c", b: "#d8dce4", ears: "point", tail: "bushy", tailTip: "#3a3d48", snout: "med", mask: "#2b2d36", bw: 19, bh: 10, hr: 10, stripes: 0 }],
    pig: ["quad", { c: "#ffb0c4", b: "#ffd0dc", ears: "point", tail: "curl", snout: "flat", legs: "short", bw: 21, bh: 13, hr: 11 }],
    cow: ["quad", { c: "#ffffff", d: "#2b2b33", spots: 1, spotC: "#2b2b33", ears: "flop", tail: "tuft", snout: "flat", snoutC: "#ffb0c4", legs: "med", bw: 25, bh: 14, hr: 11, goatHorns: "#fff3d0", hooves: "#2b2b33" }, 1],
    sheep: ["quad", { c: "#3a3d48", fluffy: 1, ears: "flop", tail: "fluff", snout: "short", legs: "short", bw: 21, bh: 13, hr: 9, b: "#fff" }],
    goat: ["quad", { c: "#e8e2d6", b: "#fff", ears: "flop", tail: "thin", snout: "med", legs: "med", bw: 20, bh: 11, hr: 9, goatHorns: "#8a7a5a", hooves: "#3a3d48" }],
    deer: ["quad", { c: "#b5753d", b: "#f3dcbc", spots: 1, spotC: "#fff1dc", ears: "point", tail: "fluff", snout: "med", legs: "long", bw: 21, bh: 11, hr: 9, neck: 8, antlers: "#7a4f2e" }, 1],
    camel: ["quad", { c: "#d9a96a", b: "#f0d3a8", hump: 1, ears: "tiny", tail: "tuft", snout: "long", legs: "long", bw: 24, bh: 12, hr: 9, neck: 16 }, 1],
    zebra: ["quad", { c: "#ffffff", mane: "#22232b", ears: "point", tail: "tuft", snout: "long", legs: "long", bw: 23, bh: 12, hr: 10, neck: 12, stripes: 1, stripeC: "#22232b", hooves: "#22232b" }, 1],
    rhino: ["quad", { c: "#9aa0ac", ears: "point", tail: "thin", snout: "long", legs: "thick", bw: 28, bh: 16, hr: 13, rhino: 1 }, 1],
    hippo: ["quad", { c: "#a890b8", b: "#e0c8f0", ears: "tiny", tail: "thin", snout: "long", snoutC: "#d8b8e8", legs: "short", bw: 28, bh: 17, hr: 14 }, 1],
    mammoth: ["quad", { c: "#8a5a34", fluffy: "#6a4426", ears: "big", trunk: 1, tusk: 1, tail: "tuft", legs: "thick", bw: 30, bh: 18, hr: 15 }, 1],
    leopard: ["quad", { c: "#f2b24a", b: "#fff1d0", spots: 1, spotC: "#5a3418", ears: "round", tail: "long", snout: "short", bw: 24, bh: 12, hr: 11 }, 1],
    blackcat: ["quad", { c: "#2b2b33", b: "#3a3a46", ears: "point", tail: "thin", snout: "short", bw: 19, bh: 10, hr: 11 }],
    poodle: ["quad", { c: "#ffffff", fluffy: "#ffe0ee", ears: "flop", tail: "fluff", snout: "med", legs: "long", bw: 18, bh: 10, hr: 10 }],
    retriever: ["quad", { c: "#e8b060", b: "#f6dcb0", ears: "flop", tail: "bushy", snout: "long", bw: 22, bh: 12, hr: 11 }],
    husky: ["quad", { c: "#7d8798", b: "#ffffff", ears: "point", tail: "curl", snout: "long", legs: "long", bw: 22, bh: 12, hr: 11 }, 1],
    bison: ["quad", { c: "#5a3a22", fluffy: "#3a2213", ears: "tiny", tail: "tuft", snout: "short", legs: "short", bw: 27, bh: 16, hr: 13, goatHorns: "#f4ead8" }, 1],
    croc: ["quad", { c: "#3f9a4b", b: "#b9e07a", ears: "none", tail: "long", snout: "croc", legs: "short", bw: 28, bh: 9, hr: 9, spikes: "#2e7d3a", blush: 0 }, 1],
    gorilla: ["sit", { c: "#3a3d48", b: "#8a8f9c", ears: "side", face: 1, arms: 1, big: 1 }],
    kangaroo: ["sit", { c: "#c98a4b", b: "#f1d3b0", ears: "long", tail: "big", arms: 1, pouch: 1 }],
    mouse: ["sit", { c: "#c9ccd6", b: "#f2f3f7", ears: "mouse", tail: "thin", small: 1 }],
    squirrel: ["sit", { c: "#c8653a", b: "#f4d4b0", ears: "point", tail: "bushy", small: 1 }],
    beaver: ["sit", { c: "#8a5a32", b: "#c99a6a", ears: "tiny", tail: "flat", teeth: 1 }],
    capybara: ["sit", { c: "#a9784a", b: "#c99a6a", ears: "tiny", nose: "big" }],
    bat: ["bird", { c: "#3a2b5a", b: "#6a4fa0", spread: 1, wingC: "#2b1f44", beak: "#3a2b5a", noLegs: 1, small: 1 }],
    duck: ["bird", { c: "#ffffff", beak: "#ff9a1a", duckBill: 1 }],
    swan: ["bird", { c: "#ffffff", beak: "#ff7a1a", neck: 1, legC: "#22232b" }],
    whale: ["fish", { c: "#2e6cff", b: "#bfe0ff", whale: 1, spout: 1, big: 1 }, 1],
    seal: ["seal", { c: "#9aa6b8" }],
    crab: ["crab", { c: "#ff5a3d" }],
    bee: ["bee", { c: "#ffd23d" }],
    snake: ["snake", { c: "#5dd16b", d: "#2e7d3a" }],
    longneck: ["longneck", { c: "#7ac06a" }, 1],
    trex: ["dino", { c: "#ff7a1a", b: "#ffd2a0", d: "#8a3a10" }, 1],
    stego: ["dino", { c: "#5aa7e8", b: "#d8f0ff", d: "#ff3df2" }, 1],
    slime: ["ghost", { c: "#7dff7a" }],
    cyberdog: ["quad", { c: "#b8c3d6", b: "#2ef2ff", ears: "point", tail: "thin", snout: "med", bw: 20, bh: 11, hr: 11, stripes: 1, stripeC: "#2ef2ff", blush: 0 }],
  };
  // ---- 600 more animals: colour and pattern morphs of every kind (base id + "_" + morph) ----
  const MORPHS = [["albino", "Albino", { c: "#f6f1ec", b: "#ffffff", d: "#e8dcd2" }], ["golden", "Golden", { c: "#ffcf4a", b: "#fff3b0", d: "#c99a1a" }], ["midnight", "Midnight", { c: "#2b2d42", b: "#4a4e6e", d: "#16172a" }],
    ["spotted", "Spotted", { spots: 1, spotC: "#3a2a20" }], ["striped", "Striped", { stripes: 1, stripeC: "#2b2b33" }], ["snow", "Snow", { c: "#e3f4ff", b: "#ffffff", d: "#9fd2f0" }], ["lava", "Lava", { c: "#ff5a1a", b: "#ffd23d", d: "#7a1a00", spots: 1, spotC: "#7a1a00" }],
    ["jungle", "Jungle", { c: "#4f9a3a", b: "#b9e07a", d: "#2e5a20" }], ["candy", "Candy", { c: "#ff9ac8", b: "#ffe0ee", d: "#c95a9a" }]];
  const BASE_IDS = Object.keys(SP), MORPH_NAMES = {};
  outer: for (const [m, mn, mo] of MORPHS) for (const id of BASE_IDS) { if (Object.keys(MORPH_NAMES).length >= 600) break outer; SP[`${id}_${m}`] = [SP[id][0], { ...SP[id][1], ...mo }, SP[id][2]]; MORPH_NAMES[`${id}_${m}`] = [id, mn]; }
  // ---- 50 new kinds of animal ----
  const NEW_SP = {
    cheetah: ["quad", { c: "#f2c04a", b: "#fff1d0", spots: 1, spotC: "#3a2a20", ears: "round", tail: "thin", snout: "short", legs: "long", bw: 22, bh: 10, hr: 10 }, 1],
    jaguar: ["quad", { c: "#e8a23a", b: "#fff1d0", spots: 1, spotC: "#4a2a10", ears: "round", tail: "thin", snout: "short", bw: 24, bh: 12, hr: 11 }, 1],
    panther: ["quad", { c: "#22232b", b: "#3a3b48", ears: "round", tail: "thin", snout: "short", bw: 24, bh: 12, hr: 11 }, 1],
    liger: ["quad", { c: "#f2b24a", b: "#ffe3ad", stripes: 1, stripeC: "#c97a2a", mane: "#c9782a", maneRound: 1, ears: "round", tail: "tuft", snout: "short", bw: 26, bh: 14, hr: 12 }, 1],
    sabertooth: ["quad", { c: "#d4a060", b: "#f3dcbc", ears: "round", tail: "tuft", snout: "short", legs: "thick", bw: 26, bh: 14, hr: 12 }, 1],
    moose: ["quad", { c: "#5a3a22", b: "#8a6a4a", ears: "point", tail: "fluff", snout: "long", legs: "long", bw: 26, bh: 14, hr: 11, neck: 8, antlers: "#c9a070", hooves: "#2a1a10" }, 1],
    reindeer: ["quad", { c: "#9a7050", b: "#f3e3cc", ears: "point", tail: "fluff", snout: "med", legs: "long", bw: 22, bh: 12, hr: 10, neck: 8, antlers: "#7a4f2e", hooves: "#2a1a10" }, 1],
    alpaca: ["quad", { c: "#fff3e0", b: "#ffffff", ears: "point", tail: "fluff", snout: "med", legs: "long", bw: 20, bh: 13, hr: 9, neck: 16 }, 1],
    yak: ["quad", { c: "#3a2a20", b: "#6a5a4a", ears: "flop", tail: "tuft", snout: "flat", legs: "short", bw: 27, bh: 16, hr: 12, goatHorns: "#f3e3cc" }, 1],
    buffalo: ["quad", { c: "#4a3a2a", b: "#6a5a4a", ears: "flop", tail: "tuft", snout: "flat", legs: "thick", bw: 27, bh: 15, hr: 12, goatHorns: "#dddddd", hooves: "#222" }, 1],
    bull: ["quad", { c: "#4a2a1a", b: "#6a4a3a", ears: "flop", tail: "tuft", snout: "flat", snoutC: "#c98a7a", legs: "med", bw: 26, bh: 14, hr: 11, goatHorns: "#fff3d0", hooves: "#222" }, 1],
    donkey: ["quad", { c: "#8a8a8a", b: "#d0d0d0", mane: "#4a4a4a", ears: "point", tail: "tuft", snout: "long", legs: "med", bw: 22, bh: 12, hr: 10, neck: 10, hooves: "#333" }, 1],
    mustang: ["quad", { c: "#6a3a1a", b: "#8a5a3a", mane: "#222", ears: "point", tail: "long", snout: "long", legs: "long", bw: 24, bh: 12, hr: 10, neck: 14, hooves: "#222" }, 1],
    okapi: ["quad", { c: "#5a2a1a", b: "#8a5a4a", stripes: 1, stripeC: "#fff", ears: "point", tail: "tuft", snout: "long", legs: "long", bw: 22, bh: 12, hr: 9, neck: 14 }, 1],
    gazelle: ["quad", { c: "#d49a5a", b: "#fff", ears: "point", tail: "fluff", snout: "med", legs: "long", bw: 19, bh: 10, hr: 8, neck: 6, goatHorns: "#4a3a2a" }],
    lynx: ["quad", { c: "#c9a070", b: "#f3e3cc", spots: 1, spotC: "#8a6a4a", ears: "point", tail: "fluff", snout: "short", bw: 19, bh: 10, hr: 11 }],
    hyena: ["quad", { c: "#b59a6a", b: "#d8c8a0", spots: 1, spotC: "#5a4a2a", ears: "round", tail: "bushy", snout: "med", bw: 21, bh: 11, hr: 10 }],
    coyote: ["quad", { c: "#c9a070", b: "#f3e3cc", ears: "point", tail: "bushy", snout: "long", legs: "long", bw: 20, bh: 10, hr: 10 }],
    boar: ["quad", { c: "#6a4a32", b: "#9a7a5a", ears: "point", tail: "thin", snout: "flat", snoutC: "#c98a7a", legs: "short", bw: 22, bh: 12, hr: 11 }],
    badger: ["quad", { c: "#3a3b48", b: "#ffffff", stripes: 1, stripeC: "#ffffff", ears: "round", tail: "bushy", snout: "long", legs: "short", bw: 22, bh: 10, hr: 10 }],
    skunk: ["quad", { c: "#22232b", b: "#ffffff", stripes: 1, stripeC: "#ffffff", ears: "round", tail: "bushy", tailTip: "#fff", snout: "med", legs: "short", bw: 19, bh: 10, hr: 10 }],
    armadillo: ["quad", { c: "#a08a7a", b: "#c8b8a8", stripes: 1, stripeC: "#7a6a5a", ears: "point", tail: "thin", snout: "long", legs: "short", bw: 20, bh: 11, hr: 9 }],
    anteater: ["quad", { c: "#8a7a6a", b: "#3a3a3a", ears: "round", tail: "bushy", snout: "long", legs: "med", bw: 24, bh: 11, hr: 9 }],
    redpanda: ["quad", { c: "#c8501a", b: "#3a2a20", stripes: 1, stripeC: "#8a3a10", ears: "point", tail: "bushy", tailTip: "#fff", snout: "short", legs: "short", bw: 20, bh: 10, hr: 11 }],
    tapir: ["quad", { c: "#22232b", b: "#ffffff", ears: "round", tail: "none", snout: "long", legs: "short", bw: 26, bh: 14, hr: 11 }],
    wombat: ["quad", { c: "#8a6a4a", b: "#b09070", ears: "round", tail: "none", snout: "short", legs: "short", bw: 22, bh: 13, hr: 11 }],
    dalmatian: ["quad", { c: "#ffffff", b: "#ffffff", spots: 1, spotC: "#22232b", ears: "flop", tail: "thin", snout: "med", bw: 21, bh: 11, hr: 10 }],
    corgi: ["quad", { c: "#f0a040", b: "#ffffff", ears: "point", tail: "fluff", snout: "med", legs: "short", bw: 22, bh: 11, hr: 11 }],
    pug: ["quad", { c: "#e8d0a8", b: "#f3e3cc", ears: "flop", tail: "thin", snout: "flat", snoutC: "#3a2a20", legs: "short", bw: 19, bh: 11, hr: 12 }],
    shiba: ["quad", { c: "#e89a40", b: "#ffffff", ears: "point", tail: "bushy", snout: "med", bw: 19, bh: 10, hr: 11 }],
    dachshund: ["quad", { c: "#8a4a22", b: "#b07040", ears: "flop", tail: "thin", snout: "long", legs: "short", bw: 28, bh: 9, hr: 10 }],
    siamese: ["quad", { c: "#f3e3cc", b: "#fff8f0", socks: "#4a3a2a", ears: "point", tail: "thin", snout: "short", bw: 19, bh: 10, hr: 11 }],
    persian: ["quad", { c: "#f8f4f0", b: "#ffffff", ears: "point", tail: "bushy", snout: "short", bw: 20, bh: 11, hr: 12 }],
    lemur: ["sit", { c: "#9a9aa8", b: "#ffffff", ears: "point", tail: "bushy", arms: 1 }],
    orangutan: ["sit", { c: "#c8501a", b: "#f1a070", ears: "side", face: 1, arms: 1 }],
    chimp: ["sit", { c: "#3a2a20", b: "#d8b08a", ears: "side", face: 1, tail: "none", arms: 1 }],
    meerkat: ["sit", { c: "#c9a070", b: "#f3e3cc", ears: "side", small: 1 }],
    chinchilla: ["sit", { c: "#b0b0b8", b: "#ffffff", ears: "round", small: 1 }],
    guineapig: ["sit", { c: "#e8a050", b: "#ffffff", ears: "round", cheeks: 1, small: 1 }],
    toucan: ["bird", { c: "#22232b", b: "#ffffff", beak: "#ff8a1a" }],
    crow: ["bird", { c: "#22232b", b: "#3a3b48", beak: "#444" }],
    puffin: ["bird", { c: "#22232b", b: "#ffffff", beak: "#ff6a1a", penguinFace: 1 }],
    pelican: ["bird", { c: "#ffffff", b: "#f3e3cc", beak: "#ffb02e", duckBill: 1 }],
    rooster: ["bird", { c: "#c8301a", b: "#ffd23d", beak: "#ffb02e", tailLong: 1 }],
    hummingbird: ["bird", { c: "#2fbf8a", b: "#9ff0c8", beak: "#22232b", wingC: "#a35bff", small: 1 }],
    goose: ["bird", { c: "#ffffff", beak: "#ff8a1a", duckBill: 1 }],
    orca: ["fish", { c: "#22232b", b: "#ffffff", fin: 1, big: 1 }, 1],
    narwhal: ["fish", { c: "#9aa6b8", b: "#eef3f8", whale: 1, big: 1 }, 1],
    clownfish: ["fish", { c: "#ff7a1a", b: "#ffffff" }],
    pufferfish: ["fish", { c: "#ffd23d", b: "#fff3b0" }],
    goldfish: ["fish", { c: "#ffa83d", b: "#ffe0b0" }],
    walrus: ["seal", { c: "#a0704a" }],
    axolotl: ["frog", { c: "#ff9ac8", b: "#ffe0ee" }],
    tortoise: ["turtle", { c: "#8a9a5a", d: "#5a6a3a", shell: "#6a4a2a" }],
    lobster: ["crab", { c: "#c8201a" }]
  };
  Object.assign(SP, NEW_SP);
  // 450 more colour versions (new looks, and the new animals), on top of the first 600.
  MORPHS.push(["royal", "Royal", { c: "#7a3aff", b: "#d8c0ff", d: "#3a1a8a" }], ["neon", "Neon", { c: "#2ef2ff", b: "#c8fcff", d: "#ff3bd4" }], ["rosy", "Rosy", { c: "#ff7a9a", b: "#ffe0e8", d: "#c03a5a" }], ["frost", "Frost", { c: "#bfe8ff", b: "#ffffff", d: "#6ab0e0", spots: 1, spotC: "#ffffff" }]);
  { let extra = 0; outer2: for (const [m, mn, mo] of MORPHS) for (const id of Object.keys(NEW_SP).concat(BASE_IDS)) { if (extra >= 450) break outer2; const k = `${id}_${m}`; if (SP[k]) continue; SP[k] = [SP[id][0], { ...SP[id][1], ...mo }, SP[id][2]]; MORPH_NAMES[k] = [id, mn]; extra++; } }

  // ---- what you can do with each pet ----
  const TINY = new Set(["hamster", "chick", "frog", "snail", "ladybug", "bee", "butterfly", "crab", "hedgehog", "mouse", "unicornfish", "bat", "slime"]);
  const BIRDS = new Set(["owl", "parrot", "chick", "penguin", "duck", "bat", "eagle"]);
  const EATERS = new Set(["croc", "shark", "trex", "dino", "whale", "lion", "tiger", "wolf", "bear", "polar", "dragon", "icedragon", "firedragon", "shadowdragon", "hippo", "leopard", "snake"]);
  const baseOf = sp => (MORPH_NAMES[sp] || [sp])[0];
  const POSE_NAMES = { shoulder: "🦜 On my shoulder", head: "🎩 On my head", carry: "🤗 Carry it", back: "🎒 On my back", leg: "🫶 Hugging my leg", fly: "🪽 Flying round me", hold: "🐍 Hold it round my neck", ride: "🏇 Ride it", stand: "🏄 Stand on it", eaten: "😱 Get eaten by it" };
  const FLYERS = new Set(["owl", "parrot", "chick", "bat", "eagle", "butterfly", "bee", "ghost", "peacock", "flamingo", "duck", "swan", "phoenix", "slime"]);
  function poses(sp) {
    const b = baseOf(sp), big = !!(SP[sp] && SP[sp][2]), out = [];
    if (big) out.push("ride", "stand");
    else {
      if (b === "snake" || b === "basilisk") out.push("hold");
      out.push("shoulder", "carry", "back", "head", "leg");
      if (FLYERS.has(b)) out.push("fly");
    }
    if (EATERS.has(b)) out.push("eaten");
    return [...new Set(out)];
  }
  const canPickUp = sp => !(SP[sp] && SP[sp][2]);
  // Pets from other worlds take your avatar to their world.
  const WORLDS = {
    future: ["🌆 Future city", ["robot", "cyberdog"], `<defs><linearGradient id="wF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05061a"/><stop offset="1" stop-color="#1b0b4a"/></linearGradient></defs><rect width="100" height="150" fill="url(#wF)"/><circle cx="78" cy="22" r="9" fill="#ff3bd4" opacity=".55"/>${[[4,70,12,80],[18,52,10,98],[30,78,14,72],[46,40,9,110],[57,64,13,86],[72,48,11,102],[85,74,13,76]].map(([x,y,w,h],i)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#0c1240" stroke="${i%2?"#2ef2ff":"#ff3bd4"}" stroke-width=".7"/>`+Array.from({length:6},(_,k)=>`<rect x="${x+2+(k%2)*(w/2-1)}" y="${y+5+Math.floor(k/2)*9}" width="2.5" height="3" fill="${(i+k)%3?"#2ef2ff":"#ffd23d"}" opacity=".8"/>`).join("")).join("")}<path d="M0 120 H100" stroke="#2ef2ff" stroke-width="1" opacity=".7"/><rect x="10" y="30" width="20" height="3" rx="1.5" fill="#2ef2ff" opacity=".7"/>`],
    alien: ["🪐 Alien planet", ["alien", "slime"], `<defs><linearGradient id="wA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0638"/><stop offset="1" stop-color="#4b1a7a"/></linearGradient></defs><rect width="100" height="150" fill="url(#wA)"/>${Array.from({length:18},(_,i)=>`<circle cx="${(i*37)%100}" cy="${(i*23)%70}" r=".7" fill="#fff"/>`).join("")}<circle cx="74" cy="30" r="16" fill="#6cf2a0"/><ellipse cx="74" cy="30" rx="26" ry="4" fill="none" stroke="#ffd23d" stroke-width="1.4"/><circle cx="20" cy="22" r="5" fill="#ff8ad8"/><path d="M0 118 Q25 104 50 116 T100 112 V150 H0Z" fill="#3fbf6a"/><ellipse cx="22" cy="128" rx="7" ry="2.5" fill="#2a8a4a"/><ellipse cx="78" cy="134" rx="9" ry="3" fill="#2a8a4a"/>`],
    haunted: ["👻 Haunted world", ["ghost", "bat", "blackcat", "shadowdragon"], `<rect width="100" height="150" fill="#100a24"/><circle cx="76" cy="26" r="13" fill="#fdf6c8"/><circle cx="71" cy="23" r="13" fill="#100a24"/><path d="M0 120 Q50 110 100 120 V150 H0Z" fill="#1f2a1a"/>${[[12,108],[34,112],[80,106]].map(([x,y])=>`<path d="M${x} ${y+14} V${y+4} Q${x+5} ${y-2} ${x+10} ${y+4} V${y+14}Z" fill="#5a5f70"/><text x="${x+5}" y="${y+10}" font-size="4" text-anchor="middle" fill="#2a2f40">RIP</text>`).join("")}<path d="M90 120 V70 M90 84 L80 74 M90 92 L98 84" stroke="#2a1f14" stroke-width="2"/>`],
    fire: ["🌋 Fire world", ["dragon", "firedragon", "phoenix"], `<defs><linearGradient id="wR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a0606"/><stop offset="1" stop-color="#ff6a1a"/></linearGradient></defs><rect width="100" height="150" fill="url(#wR)"/><path d="M10 120 L40 56 L50 66 L60 56 L90 120Z" fill="#2a0d08"/><path d="M42 58 Q50 30 58 58" fill="#ffd23d" opacity=".9"/><path d="M50 62 L46 90 L52 110" stroke="#ff8a1a" stroke-width="2.5" fill="none"/><path d="M0 120 H100 V150 H0Z" fill="#1a0604"/>${Array.from({length:10},(_,i)=>`<circle cx="${(i*41)%100}" cy="${20+(i*29)%60}" r="1" fill="#ffd23d"/>`).join("")}`],
    ice: ["🧊 Arctic", ["icedragon", "polar", "penguin", "seal", "husky"], `<defs><linearGradient id="wI" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd8ff"/><stop offset="1" stop-color="#e6f7ff"/></linearGradient></defs><rect width="100" height="150" fill="url(#wI)"/><path d="M0 100 L22 60 L40 100 L60 50 L84 100 L100 72 V120 H0Z" fill="#fff" stroke="#b9e2ff"/><path d="M0 120 H100 V150 H0Z" fill="#dff3ff"/>${Array.from({length:14},(_,i)=>`<circle cx="${(i*31)%100}" cy="${(i*17)%110}" r="1" fill="#fff"/>`).join("")}`],
    rainbow: ["🌈 Rainbow land", ["unicorn", "pegasus", "pony"], `<rect width="100" height="150" fill="#ffd8f0"/>${["#ff4d6d","#ffa83d","#ffe14d","#5ee07a","#4dc3ff","#a35bff"].map((c,i)=>`<path d="M-10 110 A60 60 0 0 1 110 110" fill="none" stroke="${c}" stroke-width="5" transform="translate(0 ${i*5})"/>`).join("")}<ellipse cx="20" cy="30" rx="12" ry="5" fill="#fff"/><ellipse cx="80" cy="22" rx="10" ry="4" fill="#fff"/><path d="M0 125 Q50 115 100 125 V150 H0Z" fill="#9ef0a8"/>`],
    sea: ["🌊 Under the sea", ["shark", "dolphin", "whale", "octopus", "unicornfish", "crab", "turtle"], `<defs><linearGradient id="wS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a9ad8"/><stop offset="1" stop-color="#062a5a"/></linearGradient></defs><rect width="100" height="150" fill="url(#wS)"/>${Array.from({length:10},(_,i)=>`<circle cx="${8+(i*29)%90}" cy="${10+(i*37)%100}" r="${1+i%3}" fill="none" stroke="#bff" opacity=".6"/>`).join("")}<path d="M0 128 Q50 118 100 128 V150 H0Z" fill="#e8d29a"/><path d="M14 128 Q10 110 16 96 M18 128 Q22 112 18 100 M84 128 Q80 108 88 94" stroke="#2fbf6a" stroke-width="2.5" fill="none"/>`],
    savanna: ["🌅 Savanna", ["lion", "giraffe", "elephant", "zebra", "rhino", "hippo", "leopard"], `<defs><linearGradient id="wV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb35a"/><stop offset="1" stop-color="#ffe2a0"/></linearGradient></defs><rect width="100" height="150" fill="url(#wV)"/><circle cx="50" cy="96" r="18" fill="#ff7a2a" opacity=".85"/><path d="M0 112 Q50 104 100 112 V150 H0Z" fill="#d9a441"/><path d="M78 112 V86 M64 84 Q78 74 94 84 Q78 80 64 84Z" stroke="#4a2e14" stroke-width="2" fill="#3e5a1e"/><path d="M6 120 l2 -6 l2 6 M20 124 l2 -7 l2 7 M90 126 l2 -6 l2 6" stroke="#a87a2a" fill="none"/>`],
    jungle: ["🌴 Jungle", ["monkey", "gorilla", "parrot", "tiger", "frog", "sloth", "snake", "peacock"], `<defs><linearGradient id="wJ" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f6a3a"/><stop offset="1" stop-color="#0c3a1e"/></linearGradient></defs><rect width="100" height="150" fill="url(#wJ)"/><path d="M12 150 V40 M12 40 q-14 -2 -20 8 M12 40 q14 -2 20 8 M12 40 q-4 -12 -14 -14 M12 40 q4 -12 14 -14" stroke="#2fbf5a" stroke-width="3" fill="none"/><path d="M88 150 V30 M88 30 q-14 -2 -20 8 M88 30 q14 -2 20 8 M88 30 q-4 -12 -14 -14 M88 30 q4 -12 14 -14" stroke="#2fbf5a" stroke-width="3" fill="none"/><path d="M50 150 V20 M50 20 q-14 -2 -20 8 M50 20 q14 -2 20 8 M50 20 q-4 -12 -14 -14 M50 20 q4 -12 14 -14" stroke="#2fbf5a" stroke-width="3" fill="none"/><path d="M30 0 Q28 40 36 70 M70 0 Q74 30 66 60" stroke="#4a8a2a" stroke-width="1.5" fill="none"/><path d="M0 128 Q50 118 100 128 V150 H0Z" fill="#2a5a1a"/>`],
    forest: ["🌲 Forest", ["fox", "deer", "bear", "wolf", "owl", "hedgehog", "raccoon", "squirrel"], `<defs><linearGradient id="wT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#e8f6e0"/></linearGradient></defs><rect width="100" height="150" fill="url(#wT)"/><path d="M12 58 l12 30 h-7 l9 22 h-28 l9 -22 h-7z" fill="#2e7a3a"/><rect x="10" y="110" width="4" height="8" fill="#5a3a1a"/><path d="M36 50 l12 30 h-7 l9 22 h-28 l9 -22 h-7z" fill="#256a30"/><rect x="34" y="102" width="4" height="8" fill="#5a3a1a"/><path d="M66 54 l12 30 h-7 l9 22 h-28 l9 -22 h-7z" fill="#2e7a3a"/><rect x="64" y="106" width="4" height="8" fill="#5a3a1a"/><path d="M90 60 l12 30 h-7 l9 22 h-28 l9 -22 h-7z" fill="#1f5a28"/><rect x="88" y="112" width="4" height="8" fill="#5a3a1a"/><path d="M0 118 Q50 112 100 118 V150 H0Z" fill="#5aa040"/><circle cx="22" cy="128" r="2" fill="#ff5a5a"/><circle cx="74" cy="132" r="2" fill="#ffd23d"/>`],
    bamboo: ["🎋 Bamboo forest", ["panda"], `<defs><linearGradient id="wB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8f5c8"/><stop offset="1" stop-color="#a8e090"/></linearGradient></defs><rect width="100" height="150" fill="url(#wB)"/><path d="M8 150 V0" stroke="#4fa03a" stroke-width="5"/><path d="M5 10 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M5 32 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M5 54 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M5 76 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M5 98 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M5 120 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M5 142 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M8 48 q10 -6 16 -2 q-8 4 -16 2" fill="#5ec04a"/><path d="M26 150 V0" stroke="#4fa03a" stroke-width="5"/><path d="M23 10 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M23 32 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M23 54 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M23 76 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M23 98 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M23 120 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M23 142 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M26 66 q10 -6 16 -2 q-8 4 -16 2" fill="#5ec04a"/><path d="M74 150 V0" stroke="#4fa03a" stroke-width="5"/><path d="M71 10 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M71 32 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M71 54 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M71 76 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M71 98 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M71 120 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M71 142 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M74 54 q10 -6 16 -2 q-8 4 -16 2" fill="#5ec04a"/><path d="M92 150 V0" stroke="#4fa03a" stroke-width="5"/><path d="M89 10 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M89 32 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M89 54 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M89 76 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M89 98 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M89 120 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M89 142 h6" stroke="#2e6a22" stroke-width="1.5"/><path d="M92 42 q10 -6 16 -2 q-8 4 -16 2" fill="#5ec04a"/><path d="M0 128 Q50 122 100 128 V150 H0Z" fill="#7ab85a"/>`],
    outback: ["🦘 Outback", ["koala", "kangaroo"], `<defs><linearGradient id="wO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf8a"/><stop offset="1" stop-color="#ffe9c4"/></linearGradient></defs><rect width="100" height="150" fill="url(#wO)"/><circle cx="80" cy="26" r="9" fill="#fff3a8"/><path d="M14 112 Q50 70 86 112Z" fill="#c4502a"/><path d="M0 112 H100 V150 H0Z" fill="#d4874a"/><path d="M10 112 V80 M10 86 q-8 -6 -2 -14 q8 2 2 14 M10 90 q8 -6 14 0" stroke="#7a5a3a" stroke-width="2" fill="#8aa860"/>`],
    farm: ["🚜 Farm", ["cow", "pig", "sheep", "goat", "horse", "racehorse", "chick", "duck"], `<defs><linearGradient id="wM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd8ff"/><stop offset="1" stop-color="#dff3ff"/></linearGradient></defs><rect width="100" height="150" fill="url(#wM)"/><path d="M60 100 V76 L74 64 L88 76 V100Z" fill="#c8302a"/><path d="M68 100 V86 H80 V100" fill="#fff"/><path d="M0 104 H100 V150 H0Z" fill="#7ac04a"/><path d="M0 112 v10 M0 115 h12" stroke="#b07a40" stroke-width="2"/><path d="M12 112 v10 M12 115 h12" stroke="#b07a40" stroke-width="2"/><path d="M24 112 v10 M24 115 h12" stroke="#b07a40" stroke-width="2"/><path d="M36 112 v10 M36 115 h12" stroke="#b07a40" stroke-width="2"/><path d="M48 112 v10 M48 115 h12" stroke="#b07a40" stroke-width="2"/><path d="M60 112 v10 M60 115 h12" stroke="#b07a40" stroke-width="2"/><path d="M72 112 v10 M72 115 h12" stroke="#b07a40" stroke-width="2"/><path d="M84 112 v10 M84 115 h12" stroke="#b07a40" stroke-width="2"/><path d="M96 112 v10 M96 115 h12" stroke="#b07a40" stroke-width="2"/><ellipse cx="20" cy="28" rx="10" ry="4" fill="#fff"/>`],
    home: ["🏠 Cozy home", ["cat", "dog", "hamster", "bunny", "poodle", "retriever", "mouse"], `<rect width="100" height="150" fill="#ffe6c8"/><rect x="0" y="0" width="5" height="110" fill="#ffd9b0"/><rect x="12" y="0" width="5" height="110" fill="#ffd9b0"/><rect x="24" y="0" width="5" height="110" fill="#ffd9b0"/><rect x="36" y="0" width="5" height="110" fill="#ffd9b0"/><rect x="48" y="0" width="5" height="110" fill="#ffd9b0"/><rect x="60" y="0" width="5" height="110" fill="#ffd9b0"/><rect x="72" y="0" width="5" height="110" fill="#ffd9b0"/><rect x="84" y="0" width="5" height="110" fill="#ffd9b0"/><rect x="96" y="0" width="5" height="110" fill="#ffd9b0"/><rect x="60" y="22" width="28" height="30" fill="#9fd8ff" stroke="#fff" stroke-width="3"/><path d="M74 22 V52 M60 37 H88" stroke="#fff" stroke-width="2"/><rect x="0" y="110" width="100" height="40" fill="#b07a4a"/><ellipse cx="50" cy="132" rx="38" ry="8" fill="#e05a7a" opacity=".6"/><rect x="8" y="30" width="20" height="16" fill="#ffd23d" stroke="#8a5a2a" stroke-width="2"/>`],
    desert: ["🏜️ Desert", ["camel"], `<defs><linearGradient id="wD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd07a"/><stop offset="1" stop-color="#fff0c0"/></linearGradient></defs><rect width="100" height="150" fill="url(#wD)"/><circle cx="76" cy="26" r="11" fill="#fff8b0"/><path d="M0 106 Q30 88 60 106 Q80 94 100 104 V150 H0Z" fill="#e8b45a"/><path d="M14 104 V84 M14 92 h-6 v-6 M14 90 h6 v-8" stroke="#3a8a3a" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M60 70 l8 -14 l8 14Z" fill="#d49a40"/>`],
    mountain: ["🏔️ Mountains", ["llama", "eagle", "griffin", "bison"], `<defs><linearGradient id="wK" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ac0ff"/><stop offset="1" stop-color="#d8eeff"/></linearGradient></defs><rect width="100" height="150" fill="url(#wK)"/><path d="M-10 110 L30 40 L70 110Z" fill="#6a7a8a"/><path d="M30 40 L22 56 L30 52 L38 56Z" fill="#fff"/><path d="M40 110 L76 30 L112 110Z" fill="#5a6a7a"/><path d="M76 30 L66 52 L76 46 L86 52Z" fill="#fff"/><path d="M0 110 H100 V150 H0Z" fill="#7ab85a"/>`],
    garden: ["🌷 Flower garden", ["butterfly", "bee", "ladybug", "snail"], `<defs><linearGradient id="wG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe8ff"/><stop offset="1" stop-color="#e8fff0"/></linearGradient></defs><rect width="100" height="150" fill="url(#wG)"/><path d="M0 118 H100 V150 H0Z" fill="#6ac04a"/><path d="M8 128 V104" stroke="#3a8a2a" stroke-width="1.5"/><circle cx="8" cy="104" r="4" fill="#ff5a8a"/><circle cx="8" cy="104" r="1.5" fill="#ffd23d"/><path d="M20 128 V110" stroke="#3a8a2a" stroke-width="1.5"/><circle cx="20" cy="110" r="4" fill="#a35bff"/><circle cx="20" cy="110" r="1.5" fill="#ffd23d"/><path d="M34 128 V100" stroke="#3a8a2a" stroke-width="1.5"/><circle cx="34" cy="100" r="4" fill="#ff8a3d"/><circle cx="34" cy="100" r="1.5" fill="#ffd23d"/><path d="M66 128 V106" stroke="#3a8a2a" stroke-width="1.5"/><circle cx="66" cy="106" r="4" fill="#ff5a5a"/><circle cx="66" cy="106" r="1.5" fill="#ffd23d"/><path d="M80 128 V98" stroke="#3a8a2a" stroke-width="1.5"/><circle cx="80" cy="98" r="4" fill="#ff9ad8"/><circle cx="80" cy="98" r="1.5" fill="#ffd23d"/><path d="M92 128 V108" stroke="#3a8a2a" stroke-width="1.5"/><circle cx="92" cy="108" r="4" fill="#4dc3ff"/><circle cx="92" cy="108" r="1.5" fill="#ffd23d"/><circle cx="80" cy="22" r="10" fill="#fff3a8"/>`],
    river: ["🏞️ River", ["otter", "swan", "beaver", "capybara", "croc", "flamingo"], `<defs><linearGradient id="wR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8dcff"/><stop offset="1" stop-color="#e0f4ff"/></linearGradient></defs><rect width="100" height="150" fill="url(#wR)"/><path d="M0 96 Q40 88 100 96 V150 H0Z" fill="#5aa840"/><path d="M30 150 Q40 120 54 104 Q70 92 100 100 V112 Q74 106 62 118 Q52 130 50 150Z" fill="#3aa0e0"/><path d="M60 112 q6 -2 10 0 M44 132 q6 -2 10 0" stroke="#bff" stroke-width="1" fill="none"/><path d="M10 118 V100 M14 120 V104" stroke="#3a7a2a" stroke-width="2"/><ellipse cx="10" cy="98" rx="1.5" ry="4" fill="#7a4a2a"/>`],
    dino: ["🦕 Dino times", ["dino", "trex", "stego", "longneck", "mammoth"], `<rect width="100" height="150" fill="#ffd49a"/><circle cx="78" cy="24" r="10" fill="#fff1a8"/><path d="M0 104 L18 72 L32 104 Z" fill="#a86a3a"/><path d="M60 104 L76 60 L94 104Z" fill="#8a5530"/><path d="M76 60 Q78 50 82 56" stroke="#777" stroke-width="2" fill="none"/><path d="M0 115 Q50 104 100 115 V150 H0Z" fill="#6aa83a"/><path d="M10 115 Q6 96 14 88 Q20 96 14 115 M88 115 Q84 92 92 86 Q98 94 92 115" fill="#3a7a2a"/>`]
  };
  WORLDS.ice[1].push("walrus", "narwhal", "reindeer", "puffin");
  WORLDS.savanna[1].push("cheetah", "hyena", "gazelle", "buffalo", "liger");
  WORLDS.jungle[1].push("jaguar", "panther", "toucan", "chimp", "orangutan", "okapi", "tapir", "hummingbird", "anteater", "lemur");
  WORLDS.forest[1].push("lynx", "moose", "boar", "badger", "skunk", "coyote", "crow");
  WORLDS.bamboo[1].push("redpanda");
  WORLDS.outback[1].push("wombat");
  WORLDS.farm[1].push("rooster", "goose", "donkey", "bull");
  WORLDS.home[1].push("dalmatian", "corgi", "pug", "shiba", "dachshund", "siamese", "persian", "chinchilla", "guineapig", "goldfish");
  WORLDS.desert[1].push("meerkat", "armadillo");
  WORLDS.mountain[1].push("alpaca", "yak", "mustang");
  WORLDS.sea[1].push("orca", "clownfish", "pufferfish", "lobster", "pelican");
  WORLDS.river[1].push("axolotl");
  WORLDS.garden[1].push("tortoise");
  WORLDS.dino[1].push("sabertooth");
  ["cheetah", "jaguar", "panther", "liger", "sabertooth", "orca", "hyena"].forEach(x => EATERS.add(x));
  ["hummingbird", "crow", "toucan", "puffin", "pelican", "goose", "rooster"].forEach(x => FLYERS.add(x));
  // ---- 🛡️ Admin-only creatures (only in the admin shop) ----
  const ADMIN_SP = {
    kraken: ["octo", { c: "#5a1a8a", b: "#c89aff" }, 1], leviathan: ["fish", { c: "#1a2a6a", b: "#6a9aff", whale: 1, spout: 1, big: 1, fin: 1, teeth: 1 }, 1],
    hydra: ["quad", { ...SP.dragon[1], c: "#2a8a3a", b: "#9af0a8", wings: "#1a5a2a" }, 1], cerberus: ["quad", { ...SP.wolf[1], c: "#2a1a1a", b: "#5a2a2a", bw: 27, bh: 15, hr: 13 }, 1],
    thunderbird: ["bird", { ...SP.eagle[1], c: "#2a3aff", b: "#bfe0ff", wingC: "#ffd23d" }, 1], basilisk: ["snake", { c: "#1a6a2a", d: "#ffd23d" }],
    yeti: ["sit", { c: "#f0f4ff", b: "#c8d8ff", ears: "round", face: 1, arms: 1 }], kaiju: ["dino", { c: "#3a4a3a", b: "#8aa08a", d: "#2ef2ff" }, 1],
    mech: ["robot", { c: "#ffd23d", d: "#ff3b4e" }], wyvern: ["quad", { ...SP.firedragon[1], c: "#8a1a1a", b: "#ff7a5a", wings: "#3a0a0a" }, 1],
    sphinx: ["quad", { ...SP.lion[1], c: "#ffd23d", b: "#fff3b0", mane: "#2e6cff" }, 1], griffinking: ["quad", { ...SP.griffin[1], c: "#ffd23d", b: "#ffffff" }, 1],
    shadowwolf: ["quad", { ...SP.wolf[1], c: "#16172a", b: "#3a2a6a" }, 1], krakenling: ["octo", { c: "#a35bff", b: "#e0c8ff" }],
    voidcat: ["quad", { ...SP.cat[1], c: "#16172a", b: "#a35bff", stripes: 0 }], goldengoose: ["bird", { c: "#ffd23d", beak: "#ff8a1a", duckBill: 1 }]
  };
  const ADMIN_NAMES = { kraken: "Kraken", leviathan: "Leviathan", hydra: "Hydra", cerberus: "Three-headed hound", thunderbird: "Thunderbird", basilisk: "Basilisk", yeti: "Yeti", kaiju: "Kaiju", mech: "Battle mech", wyvern: "Wyvern", sphinx: "Sphinx", griffinking: "Griffin king", shadowwolf: "Shadow wolf", krakenling: "Baby kraken", voidcat: "Void cat", goldengoose: "Golden goose" };
  Object.assign(SP, ADMIN_SP);
  ["kraken", "leviathan", "hydra", "cerberus", "kaiju", "wyvern", "basilisk", "shadowwolf", "sphinx"].forEach(x => EATERS.add(x));
  ["thunderbird", "goldengoose"].forEach(x => FLYERS.add(x));
  WORLDS.abyss = ["🌑 The deep abyss", ["kraken", "leviathan", "krakenling"], `<defs><linearGradient id="wY" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06203a"/><stop offset="1" stop-color="#01040c"/></linearGradient></defs><rect width="100" height="150" fill="url(#wY)"/>${Array.from({ length: 14 }, (_, i) => `<circle cx="${(i * 37) % 100}" cy="${(i * 53) % 140}" r="${0.6 + (i % 3) * 0.5}" fill="#2ef2ff" opacity=".6"/>`).join("")}<path d="M0 132 Q20 120 40 130 T80 126 T100 130 V150 H0Z" fill="#0a1a24"/><path d="M8 132 Q2 110 12 96 M92 130 Q98 108 88 92" stroke="#1a5a5a" stroke-width="3" fill="none"/><path d="M40 0 L30 150 M70 0 L76 150" stroke="#2ef2ff" stroke-width="6" opacity=".06"/>`];
  WORLDS.throne = ["🛡️ Admin realm", ["hydra", "cerberus", "thunderbird", "basilisk", "yeti", "kaiju", "mech", "wyvern", "sphinx", "griffinking", "shadowwolf", "voidcat", "goldengoose"], `<defs><linearGradient id="wZ" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a0a3a"/><stop offset="1" stop-color="#7a1a1a"/></linearGradient></defs><rect width="100" height="150" fill="url(#wZ)"/>${[10, 30, 70, 90].map(x => `<rect x="${x - 4}" y="20" width="8" height="110" fill="#3a1a4a" stroke="#ffd23d" stroke-width=".8"/><circle cx="${x}" cy="16" r="3" fill="#ff8a1a"/>`).join("")}<path d="M38 60 L50 40 L62 60 L58 54 L50 64 L42 54Z" fill="#ffd23d"/><text x="50" y="80" text-anchor="middle" font-size="9" fill="#ffd23d" font-weight="800">ADMIN</text><path d="M0 130 H100 V150 H0Z" fill="#8a1a2a"/><path d="M30 130 L50 150 M70 130 L50 150" stroke="#ffd23d" stroke-width=".8"/>`];
  // ---- 8 more cool backgrounds just for admin pets ----
  const AW = (id, name, svg) => { WORLDS[id] = [name, [], svg]; };
  AW("galaxythrone", "🌌 Galaxy throne", `<defs><radialGradient id="wG" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#5a2aa8"/><stop offset="1" stop-color="#05031a"/></radialGradient></defs><rect width="100" height="150" fill="url(#wG)"/>${Array.from({ length: 30 }, (_, i) => `<circle cx="${(i * 37) % 100}" cy="${(i * 29) % 150}" r="${0.4 + (i % 3) * 0.4}" fill="#fff"/>`).join("")}<ellipse cx="50" cy="40" rx="30" ry="6" fill="none" stroke="#ff3bd4" stroke-width="1.2" opacity=".7"/><circle cx="50" cy="40" r="10" fill="#ffd23d" opacity=".85"/><path d="M20 150 L28 118 H72 L80 150Z" fill="#2a1a5a" stroke="#ffd23d" stroke-width="1"/>`);
  AW("lavacastle", "🏰 Lava castle", `<rect width="100" height="150" fill="#2a0606"/><path d="M14 110 V50 h8 v-8 h6 v8 h8 v-8 h6 v8 h8 v-8 h6 v8 h8 v-8 h6 v8 h8 V110Z" fill="#1a0a0a" stroke="#ff5a1a" stroke-width="1"/><rect x="44" y="80" width="12" height="30" rx="6" fill="#ff8a1a"/>${[24, 64, 76].map(x => `<rect x="${x}" y="64" width="5" height="8" fill="#ffd23d"/>`).join("")}<path d="M0 118 Q50 108 100 118 V150 H0Z" fill="#ff5a1a"/><path d="M0 128 Q50 120 100 128 V150 H0Z" fill="#ffd23d" opacity=".6"/>`);
  AW("crystalcave", "💎 Crystal cave", `<rect width="100" height="150" fill="#0a1830"/>${[[8, 40], [22, 20], [78, 30], [90, 50], [40, 10], [62, 18]].map(([x, h], i) => `<path d="M${x - 6} 0 L${x} ${h + 16} L${x + 6} 0Z" fill="${i % 2 ? "#2ef2ff" : "#a35bff"}" opacity=".75"/>`).join("")}${[[10, 30], [28, 22], [70, 26], [88, 34]].map(([x, h], i) => `<path d="M${x - 7} 150 L${x} ${150 - h - 20} L${x + 7} 150Z" fill="${i % 2 ? "#ff3bd4" : "#2ef2ff"}" opacity=".8"/>`).join("")}`);
  AW("cybervoid", "🟩 Cyber void", `<rect width="100" height="150" fill="#010806"/>${Array.from({ length: 11 }, (_, i) => `<path d="M${i * 10} 80 L${50 + (i * 10 - 50) * 3} 150" stroke="#2eff8a" stroke-width=".6" opacity=".6"/>`).join("")}${Array.from({ length: 6 }, (_, i) => `<path d="M0 ${84 + i * i * 2} H100" stroke="#2eff8a" stroke-width=".6" opacity=".6"/>`).join("")}${Array.from({ length: 12 }, (_, i) => `<text x="${(i * 17) % 100}" y="${10 + (i * 23) % 70}" font-size="6" fill="#2eff8a" opacity=".5">${i % 2}</text>`).join("")}`);
  AW("goldpalace", "👑 Golden palace", `<defs><linearGradient id="wP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#ffb02e"/></linearGradient></defs><rect width="100" height="150" fill="url(#wP)"/>${[8, 30, 70, 92].map(x => `<rect x="${x - 4}" y="30" width="8" height="96" fill="#fff8d8" stroke="#c99a1a"/>`).join("")}<path d="M0 30 L50 6 L100 30Z" fill="#c99a1a"/><path d="M0 126 H100 V150 H0Z" fill="#c8301a"/><path d="M40 126 H60 V150 H40Z" fill="#ffd23d"/>`);
  AW("stormsky", "⛈️ Storm sky", `<rect width="100" height="150" fill="#1a2030"/><ellipse cx="25" cy="22" rx="26" ry="10" fill="#3a4250"/><ellipse cx="72" cy="18" rx="30" ry="12" fill="#2e3440"/><path d="M60 26 L52 50 H60 L50 76" stroke="#ffd23d" stroke-width="2.4" fill="none"/>${Array.from({ length: 16 }, (_, i) => `<path d="M${(i * 13) % 100} ${36 + (i * 17) % 60} l-2 6" stroke="#9fd8ff" stroke-width=".8"/>`).join("")}<path d="M0 126 H100 V150 H0Z" fill="#2a3a2a"/>`);
  AW("neonarena", "🏟️ Neon arena", `<rect width="100" height="150" fill="#0a0420"/><ellipse cx="50" cy="128" rx="60" ry="18" fill="#1a0a40" stroke="#ff3bd4" stroke-width="1.4"/><ellipse cx="50" cy="128" rx="40" ry="11" fill="none" stroke="#2ef2ff" stroke-width="1"/>${[10, 90].map(x => `<path d="M${x} 0 L${x === 10 ? 40 : 60} 120" stroke="${x === 10 ? "#2ef2ff" : "#ff3bd4"}" stroke-width="5" opacity=".15"/><rect x="${x - 3}" y="0" width="6" height="8" fill="#fff"/>`).join("")}`);
  AW("dragonlair", "🐲 Dragon lair", `<rect width="100" height="150" fill="#1a1208"/><path d="M0 0 H100 V40 Q50 70 0 40Z" fill="#2a1a0a"/>${Array.from({ length: 22 }, (_, i) => `<circle cx="${8 + (i * 41) % 86}" cy="${128 + (i % 4) * 4}" r="${2 + (i % 3)}" fill="${i % 3 ? "#ffd23d" : "#ffb02e"}" stroke="#c99a1a" stroke-width=".5"/>`).join("")}<path d="M0 126 Q50 118 100 126 V150 H0Z" fill="#ffd23d" opacity=".4"/><circle cx="30" cy="60" r="2" fill="#ff3b4e"/><circle cx="36" cy="60" r="2" fill="#ff3b4e"/>`);
  const ADMIN_WORLDS = ["throne", "abyss", "galaxythrone", "lavacastle", "crystalcave", "cybervoid", "goldpalace", "stormsky", "neonarena", "dragonlair"];
  const worldOf = sp => { const b = baseOf(sp); for (const k in WORLDS) if (WORLDS[k][1].includes(b)) return k; return null; };
  // Where the mouth is, for being eaten.
  function mouthSpot(sp) {
    const s = SP[sp] || SP.dog, o = s[1];
    if (s[0] === "quad") { const legH = { short: 10, med: 17, long: 25, thick: 16 }[o.legs || "med"], bw = o.bw || 22, bh = o.bh || 12, hr = o.hr || 11, neck = o.neck || 0, by = 78 - legH - bh * 0.55; return [42 + bw * 0.85 + neck * 0.45 + hr * (o.snout === "croc" ? 2.2 : 1.1), by - bh * 0.55 - neck + hr * 0.3]; }
    if (s[0] === "fish") return [46 + 28 * (o.big ? 1.2 : 1) - 2, 56];
    return { dino: [88, 36], snake: [92, 52], octo: [50, 14] }[s[0]] || [80, 40];
  }
  // A soft 3D light on every pet, plus a shadow on the ground.
  const SHADE = `<filter id="pkShade" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="b"/><feSpecularLighting in="b" surfaceScale="4" specularConstant=".7" specularExponent="16" lighting-color="#ffffff" result="s"><fePointLight x="10" y="-40" z="90"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".5" k4="0"/></filter>`;
  const shaded = svg => `<ellipse cx="50" cy="79" rx="34" ry="3.5" fill="rgba(0,0,0,.28)"/><g filter="url(#pkShade)">${svg}</g>`;
  const DRAWERS = { quad, sit, bird, fish, ...OTHER };
  const hueCol = (h, l = 58) => `hsl(${h} 75% ${l}%)`;
  // Draw a pet in its 100 × 80 box. hue (optional) recolours it for glowing, themed and VIP pets.
  function drawPet(sp, hue) {
    const s = SP[sp] || SP.dog, o = { ...s[1] };
    if (hue != null && hue !== "") { o.c = hueCol(+hue); o.b = hueCol(+hue, 82); if (o.wings) o.wings = hueCol((+hue + 30) % 360, 62); if (o.d) o.d = hueCol((+hue + 180) % 360, 45); if (o.shell) o.shell = hueCol((+hue + 30) % 360, 40); }
    return (DRAWERS[s[0]] || quad)(o);
  }
  // Where the rider sits (top of the back), in the 100 × 80 box.
  function rideSpot(sp) {
    const s = SP[sp] || SP.dog, o = s[1];
    if (s[0] === "quad") { const legH = { short: 10, med: 17, long: 25, thick: 16 }[o.legs || "med"], bh = o.bh || 12, by = 78 - legH - bh * 0.55; return [40, by - bh + 3]; }
    if (s[0] === "fish") return [46, 52 - (o.whale ? 17 : 13) * (o.big ? 1.2 : 1) + 3];
    if (s[0] === "bird") { const sz = o.big ? 1.25 : 1, by = 78 - (o.longLegs ? 26 : 6) - 16 * sz; return [48, by - 10]; }
    return { dino: [40, 34], longneck: [42, 40], turtle: [48, 38] }[s[0]] || [50, 40];
  }
  const canRide = sp => !!(SP[sp] && SP[sp][2]);
  const nameOf = (sp, fallback) => MORPH_NAMES[sp] ? `${MORPH_NAMES[sp][1]} ${fallback || MORPH_NAMES[sp][0]}` : fallback || sp;
  window.PackPets = { SP, ADMIN_NAMES, ADMIN_WORLDS, MORPH_NAMES, canPickUp, WORLDS, worldOf, drawPet, canRide, rideSpot, mouthSpot, poses, POSE_NAMES, baseOf, nameOf, SHADE, shaded, icon: (sp, hue, size = 48) => `<svg viewBox="-4 -14 108 96" width="${size}" height="${Math.round(size * 0.89)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pet"><defs>${SHADE}</defs>${shaded(drawPet(sp, hue))}</svg>` };
}
