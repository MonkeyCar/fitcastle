// FitCastle – isometric fantasy map as inline SVG (all hand-drawn, no images).
// Colours come from CSS variables so day/night mode and skins can re-theme it.
import { BUILDINGS } from "./logic.js";

const TILE_W = 84, TILE_H = 42;
const ORIGIN = { x: 400, y: 118 };
const iso = (gx, gy) => ({
  x: ORIGIN.x + (gx - gy) * (TILE_W / 2),
  y: ORIGIN.y + (gx + gy) * (TILE_H / 2),
});
const pts = (arr) => arr.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// --- isometric box with gabled roof, door and windows ---------------------
function house(cx, cy, { a = 26, b = 22, h = 30, roofH = 18, wall = "var(--wall)", wallSide = "var(--wall-side)", roof = "var(--roof)", roofSide = "var(--roof-side)", chimney = true, door = true, windows = 2, trim = false } = {}) {
  // ground corners: E(+a,-b) S(+a,+b) W(-a,+b) N(-a,-b)
  const E = [cx + a + b, cy + (a - b) / 2], S = [cx + a - b, cy + (a + b) / 2];
  const W = [cx - a - b, cy + (b - a) / 2], N = [cx - a + b, cy - (a + b) / 2];
  const up = (p, d) => [p[0], p[1] - d];
  const Et = up(E, h), St = up(S, h), Wt = up(W, h), Nt = up(N, h);
  // roof ridge along the x axis, slightly overhanging
  const ov = 5;
  const rE = [cx + a + b + ov, cy + (a - b) / 2 - h - roofH + ov / 2];
  const rW = [cx - a - b - ov, cy + (b - a) / 2 - h - roofH + ov / 2];
  const rS = [cx + a - b, cy + (a + b) / 2 - h + 2];
  const rN = [cx - a + b, cy - (a + b) / 2 - h + 2];
  const ridgeE = [cx + a, cy + a / 2 - h - roofH];
  const ridgeW = [cx - a, cy - a / 2 - h - roofH];

  let s = "";
  s += `<polygon points="${pts([W, S, St, Wt])}" fill="${wall}"/>`;          // south wall
  s += `<polygon points="${pts([S, E, Et, St])}" fill="${wallSide}"/>`;      // east wall
  // timber beams
  s += `<polygon points="${pts([lerp(W, S, 0.02), lerp(W, S, 0.98), up(lerp(W, S, 0.98), 3), up(lerp(W, S, 0.02), 3)])}" fill="var(--timber)" opacity="0.55"/>`;
  // roof: south slope + east gable
  s += `<polygon points="${pts([rW, rS, ridgeE, ridgeW])}" fill="${roof}"/>`;
  s += `<polygon points="${pts([rS, rE, ridgeE])}" fill="${roofSide}"/>`;
  s += `<polygon points="${pts([rW, ridgeW, up(W, h)])}" fill="${wall}" opacity="0.9"/>`;
  if (trim) s += `<polyline points="${pts([ridgeW, ridgeE])}" stroke="var(--gold)" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  if (chimney) {
    const ch = lerp(ridgeW, ridgeE, 0.72);
    s += `<rect x="${ch[0] - 4}" y="${ch[1] - 12}" width="8" height="14" fill="var(--stone)"/>`;
    s += `<g class="smoke"><circle cx="${ch[0]}" cy="${ch[1] - 16}" r="3.5"/><circle cx="${ch[0] + 3}" cy="${ch[1] - 22}" r="4.5"/><circle cx="${ch[0] + 7}" cy="${ch[1] - 29}" r="5.5"/></g>`;
  }
  const faceQuad = (p1, p2, t, wdt, y0, y1, fill, cls = "") => {
    const b1 = lerp(p1, p2, t), b2 = lerp(p1, p2, t + wdt);
    return `<polygon class="${cls}" points="${pts([up(b1, y0), up(b2, y0), up(b2, y1), up(b1, y1)])}" fill="${fill}"/>`;
  };
  if (door) s += faceQuad(W, S, 0.42, 0.18, 0, h * 0.55, "var(--door)");
  for (let i = 0; i < windows; i++) {
    s += faceQuad(W, S, 0.12 + i * 0.62, 0.13, h * 0.45, h * 0.75, "var(--window)", "window");
  }
  s += faceQuad(S, E, 0.35, 0.16, h * 0.45, h * 0.75, "var(--window)", "window");
  return s;
}

function tower(cx, cy, { w = 17, h = 64, roof = "var(--roof)", wall = "var(--stone)", cone = true } = {}) {
  let s = `<polygon points="${cx - w},${cy} ${cx + w},${cy} ${cx + w * 0.82},${cy - h} ${cx - w * 0.82},${cy - h}" fill="${wall}"/>`;
  s += `<polygon points="${cx},${cy} ${cx + w},${cy} ${cx + w * 0.82},${cy - h} ${cx},${cy - h}" fill="var(--stone-side)"/>`;
  s += `<ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="${w * 0.32}" fill="var(--stone-side)"/>`;
  if (cone) {
    s += `<polygon points="${cx - w - 5},${cy - h} ${cx + w + 5},${cy - h} ${cx},${cy - h - 34}" fill="${roof}"/>`;
    s += `<polygon points="${cx},${cy - h} ${cx + w + 5},${cy - h} ${cx},${cy - h - 34}" fill="var(--roof-side)"/>`;
  }
  s += `<rect class="window" x="${cx - 4}" y="${cy - h + 16}" width="8" height="12" rx="4" fill="var(--window)"/>`;
  s += `<rect class="window" x="${cx - 4}" y="${cy - h * 0.45}" width="8" height="12" rx="4" fill="var(--window)"/>`;
  s += `<path d="M ${cx - 6} ${cy} v -16 a 6 6 0 0 1 12 0 v 16 z" fill="var(--door)"/>`;
  return s;
}

function pine(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-2" y="-8" width="4" height="9" fill="var(--trunk)"/>
    <polygon points="-13,-6 13,-6 0,-30" fill="var(--pine)"/>
    <polygon points="-10,-20 10,-20 0,-42" fill="var(--pine-light)"/>
    <polygon points="-7,-32 7,-32 0,-52" fill="var(--pine)"/></g>`;
}
function roundTree(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-2.5" y="-14" width="5" height="15" fill="var(--trunk)"/>
    <circle cx="0" cy="-26" r="15" fill="var(--leaf)"/>
    <circle cx="-10" cy="-18" r="10" fill="var(--leaf-light)"/>
    <circle cx="10" cy="-19" r="11" fill="var(--leaf)"/>
    <circle cx="-3" cy="-32" r="4" fill="var(--leaf-light)"/></g>`;
}

const ROOFS = ["var(--roof)", "#a0522d", "#7a4a8c", "#4a7a8c", "#8c4a4a", "#5a7a3a"];
function buildingSVG(b, level, lang) {
  const { x, y } = iso(b.plot[0], b.plot[1]);
  const scale = 0.92 + level * 0.1;
  const roof = ROOFS[[...b.id].reduce((a, c) => a + c.charCodeAt(0), 0) % ROOFS.length];
  let inner = "";
  switch (b.kind) {
    case "hut":
      inner = house(0, 0, { a: 20, b: 17, h: 22, roofH: 13, roof }) +
        `<g fill="var(--trunk)"><rect x="18" y="-4" width="20" height="5" rx="2.5"/><rect x="20" y="-9" width="17" height="5" rx="2.5"/></g>`;
      break;
    case "farm":
      inner = `<polygon points="-46,8 -6,28 14,18 -26,-2" fill="var(--field)"/>
        ${[0, 1, 2, 3].map((i) => `<polyline points="${-40 + i * 10},${5 + i * 5} ${-2 + i * 4},${24 - i * 2}" stroke="var(--field-line)" stroke-width="2.5" fill="none"/>`).join("")}` +
        house(16, -8, { a: 19, b: 16, h: 24, roofH: 14, roof: "#b03a2e" });
      break;
    case "well":
      inner = `<ellipse cx="0" cy="2" rx="17" ry="7" fill="var(--stone-side)"/>
        <path d="M -17 2 v -12 a 17 7 0 0 1 34 0 v 12 a 17 7 0 0 1 -34 0" fill="var(--stone)"/>
        <ellipse cx="0" cy="-10" rx="13" ry="5" fill="var(--water)"/>
        <rect x="-16" y="-34" width="4" height="26" fill="var(--trunk)"/><rect x="12" y="-34" width="4" height="26" fill="var(--trunk)"/>
        <polygon points="-22,-32 22,-32 0,-46" fill="${roof}"/>
        <line x1="0" y1="-32" x2="0" y2="-18" stroke="var(--timber)" stroke-width="2"/>
        <rect x="-4" y="-18" width="8" height="7" fill="var(--trunk)"/>`;
      break;
    case "mine":
      inner = `<polygon points="-42,6 -18,-38 8,-48 34,-20 42,6" fill="var(--rock)"/>
        <polygon points="8,-48 34,-20 42,6 10,6" fill="var(--rock-side)"/>
        <polygon points="-18,-38 -4,-20 -16,-14" fill="#fff" opacity="0.35"/>
        <path d="M -11 6 v -18 a 11 11 0 0 1 22 0 v 18 z" fill="#241a12"/>
        <path d="M -11 6 v -18 a 11 11 0 0 1 22 0 v 18" fill="none" stroke="var(--timber)" stroke-width="4"/>
        <g stroke="var(--stone-side)" stroke-width="2.5"><line x1="-6" y1="8" x2="-16" y2="22"/><line x1="6" y1="8" x2="-4" y2="22"/></g>
        <g><rect x="16" y="-2" width="18" height="10" rx="2" fill="var(--trunk)"/><circle cx="20" cy="10" r="3.5" fill="#333"/><circle cx="30" cy="10" r="3.5" fill="#333"/>
        <circle cx="22" cy="-4" r="4" fill="var(--stone)"/><circle cx="29" cy="-5" r="4.5" fill="var(--stone-side)"/></g>`;
      break;
    case "mill":
      inner = `<polygon points="-19,4 19,4 12,-52 -12,-52" fill="var(--wall)"/>
        <polygon points="0,4 19,4 12,-52 0,-52" fill="var(--wall-side)"/>
        <polygon points="-16,-52 16,-52 0,-70" fill="${roof}"/>
        <g class="blades" style="transform-origin:0px -58px">
          ${[0, 90, 180, 270].map((r) => `<g transform="rotate(${r} 0 -58)"><rect x="-2" y="-96" width="4" height="38" fill="var(--timber)"/><rect x="2" y="-96" width="11" height="26" fill="#f3ead8" opacity="0.92"/></g>`).join("")}
        </g><circle cx="0" cy="-58" r="4.5" fill="var(--timber)"/>
        <path d="M -6 4 v -15 a 6 6 0 0 1 12 0 v 15 z" fill="var(--door)"/>
        <rect class="window" x="-4" y="-38" width="8" height="10" rx="3" fill="var(--window)"/>`;
      break;
    case "forge":
      inner = house(0, 0, { a: 24, b: 20, h: 26, roofH: 15, roof: "#5a5a66", chimney: false }) +
        `<rect x="14" y="-58" width="11" height="34" fill="var(--stone)"/>
         <g class="smoke"><circle cx="19" cy="-62" r="4"/><circle cx="24" cy="-70" r="5.5"/><circle cx="30" cy="-79" r="7"/></g>
         <rect class="forge-glow" x="-16" y="-16" width="12" height="12" rx="2" fill="#ff8c3a"/>`;
      break;
    case "market": {
      const stall = (dx, dy, c1) => `<g transform="translate(${dx} ${dy})">
        <rect x="-16" y="-14" width="32" height="14" fill="var(--trunk)"/>
        ${[-16, -8, 0, 8].map((i, k) => `<polygon points="${i},-14 ${i + 8},-14 ${i + 4},-26 ${i - 4},-26" fill="${k % 2 ? "#f3ead8" : c1}"/>`).join("")}
        <circle cx="-8" cy="-17" r="3.5" fill="#d94f30"/><circle cx="0" cy="-18" r="3.5" fill="#e0a526"/><circle cx="8" cy="-17" r="3.5" fill="#7ab648"/></g>`;
      inner = stall(-16, 6, "#b03a2e") + stall(18, -2, "#3a6ea5") + stall(0, 16, "#5a7a3a");
      break;
    }
    case "aqueduct":
      inner = `<g fill="var(--stone)">
        ${[-38, -13, 12].map((dx) => `<path d="M ${dx} 8 v -34 h 9 v 34 z M ${dx + 9} -18 a 8 10 0 0 1 16 0 v 26 h -6 v -24 a 2.5 4 0 0 0 -5 0 v 24 h -5 z" fill-rule="evenodd"/>`).join("")}
        <rect x="-44" y="-42" width="88" height="9" rx="2"/></g>
        <path class="water-flow" d="M -44 -38 H 44" stroke="var(--water)" stroke-width="4" fill="none"/>`;
      break;
    case "tower":
      inner = tower(0, 4, { h: 58 + level * 8, roof });
      break;
    case "mage":
      inner = tower(0, 4, { w: 15, h: 76 + level * 8, roof: "#6d3bbf" }) +
        `<circle class="orb" cx="0" cy="${-118 - level * 8}" r="6" fill="#b388ff"/>`;
      break;
    case "harbor":
      inner = `<g fill="var(--trunk)">${[0, 1, 2, 3].map((i) => `<rect x="${-6 + i * 13}" y="${2 + i * 6}" width="15" height="5" rx="1" transform="rotate(24 ${-6 + i * 13} ${2 + i * 6})"/>`).join("")}</g>
        <g class="boat"><polygon points="18,26 52,26 44,36 26,36" fill="#7a4a2a"/>
        <rect x="33" y="-6" width="3.5" height="32" fill="var(--timber)"/>
        <polygon points="37,-6 37,22 54,22" fill="#f3ead8"/><polygon points="33,-2 33,22 20,22" fill="#e8dcc2"/></g>
        ${house(-24, -6, { a: 16, b: 14, h: 20, roofH: 12, roof: "#3a6ea5" })}`;
      break;
    case "castle":
      inner = house(0, 2, { a: 30, b: 26, h: 44, roofH: 0.1, roof: "var(--stone)", wall: "var(--stone)", wallSide: "var(--stone-side)", chimney: false, windows: 3 }) +
        tower(-38, 10, { w: 14, h: 66, roof: "#6d3bbf" }) + tower(38, 10, { w: 14, h: 66, roof: "#6d3bbf" }) +
        `<g fill="var(--stone-side)">${[-24, -12, 0, 12, 24].map((dx) => `<rect x="${dx - 4}" y="-52" width="8" height="9"/>`).join("")}</g>
         <path d="M -9 16 v -22 a 9 9 0 0 1 18 0 v 22 z" fill="var(--door)"/>
         <line x1="0" y1="-52" x2="0" y2="-78" stroke="var(--timber)" stroke-width="3"/>
         <path class="flag" d="M 0 -78 q 12 3 22 0 q -10 6 -22 5 z" fill="#8b5cf6"/>`;
      break;
    default:
      inner = house(0, 0, { roof, trim: level >= 3 });
  }
  const banner = level >= 2 && b.kind !== "castle"
    ? `<line x1="24" y1="-6" x2="24" y2="-34" stroke="var(--timber)" stroke-width="2.5"/><path class="flag" d="M 24 -34 q 9 2 16 0 q -7 5 -16 4 z" fill="var(--accent)"/>`
    : "";
  const pips = Array.from({ length: level }, (_, i) =>
    `<circle cx="${(i - (level - 1) / 2) * 11}" cy="24" r="3.4" fill="var(--gold)" stroke="#0003"/>`).join("");
  return `<g class="building" transform="translate(${x} ${y}) scale(${scale})">
    <title>${b.name[lang]} · ${level}</title>
    <ellipse cx="0" cy="10" rx="40" ry="13" fill="#000" opacity="0.13"/>
    ${inner}${banner}${pips}</g>`;
}

function campSVG(lang) {
  const { x, y } = iso(4, 3);
  return `<g transform="translate(${x} ${y})">
    <title>${lang === "de" ? "Dein Lager" : "Your camp"}</title>
    <ellipse cx="0" cy="10" rx="38" ry="12" fill="#000" opacity="0.13"/>
    <polygon points="-30,8 0,-30 30,8" fill="#c9a86a"/>
    <polygon points="0,-30 30,8 8,8" fill="#b08d4f"/>
    <polygon points="-8,8 0,-14 8,8" fill="#5a4028"/>
    <g transform="translate(30 14)">
      <circle cx="0" cy="2" r="9" fill="none" stroke="var(--stone-side)" stroke-width="4" stroke-dasharray="4 3"/>
      <path class="flame" d="M 0 -12 q 7 8 3 14 q -3 4 -6 0 q -4 -6 3 -14" fill="#ff8c3a"/>
      <path class="flame flame2" d="M 0 -6 q 4 5 2 9 q -2 3 -4 0 q -2 -4 2 -9" fill="#ffc93a"/>
    </g></g>`;
}

export function renderMap(ownedLevels, lang) {
  // terrain tiles 9 x 8
  let tiles = "";
  const shades = ["var(--grass)", "var(--grass-light)", "var(--grass)", "var(--grass-dark)"];
  for (let gy = 0; gy < 8; gy++) for (let gx = 0; gx < 9; gx++) {
    const { x, y } = iso(gx, gy);
    const shade = shades[(gx * 7 + gy * 13) % shades.length];
    tiles += `<polygon points="${x},${y - TILE_H / 2} ${x + TILE_W / 2},${y} ${x},${y + TILE_H / 2} ${x - TILE_W / 2},${y}" fill="${shade}"/>`;
  }
  // island edge (cliff) under the tile diamond
  const c1 = iso(0, 0), c2 = iso(8, 0), c3 = iso(8, 7), c4 = iso(0, 7);
  const island = `<polygon points="${c4.x - 42},${c4.y} ${c3.x},${c3.y + 21} ${c3.x},${c3.y + 52} ${c4.x - 42},${c4.y + 31}" fill="var(--cliff)"/>
    <polygon points="${c3.x},${c3.y + 21} ${c2.x + 42},${c2.y} ${c2.x + 42},${c2.y + 31} ${c3.x},${c3.y + 52}" fill="var(--cliff-side)"/>`;

  const mountains = `<g>
    <polygon points="30,150 110,40 190,150" fill="var(--rock)"/>
    <polygon points="110,40 190,150 110,150" fill="var(--rock-side)"/>
    <polygon points="88,72 110,40 132,72 118,64 108,74 98,63" fill="#fff" opacity="0.9"/>
    <polygon points="130,155 195,70 260,155" fill="var(--rock)"/>
    <polygon points="195,70 260,155 195,155" fill="var(--rock-side)"/>
    <polygon points="178,94 195,70 212,94 201,87 193,96 185,86" fill="#fff" opacity="0.9"/>
    <polygon points="560,140 640,45 720,140" fill="var(--rock)" opacity="0.85"/>
    <polygon points="640,45 720,140 640,140" fill="var(--rock-side)" opacity="0.85"/>
    <polygon points="620,72 640,45 660,72 648,65 639,74 630,64" fill="#fff" opacity="0.9"/></g>`;

  // river from top-right mountains to the lake, animated flow
  const river = `<path d="M 668 96 C 640 170, 700 230, 668 300 C 645 350, 680 400, 655 448" fill="none" stroke="var(--water)" stroke-width="26" stroke-linecap="round" opacity="0.9"/>
    <path class="water-flow" d="M 668 96 C 640 170, 700 230, 668 300 C 645 350, 680 400, 655 448" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
    <ellipse cx="640" cy="452" rx="86" ry="30" fill="var(--water)"/>
    <ellipse class="water-shimmer" cx="612" cy="444" rx="34" ry="8" fill="#fff" opacity="0.35"/>
    <ellipse class="water-shimmer shimmer2" cx="668" cy="460" rx="26" ry="6" fill="#fff" opacity="0.3"/>`;

  // dirt paths from the camp to the plots
  const camp = iso(4, 3);
  const paths = BUILDINGS.filter((b) => ownedLevels[b.id] >= 1).map((b) => {
    const p = iso(b.plot[0], b.plot[1]);
    const mx = (camp.x + p.x) / 2, my = (camp.y + p.y) / 2 + 14;
    return `<path d="M ${camp.x} ${camp.y + 8} Q ${mx} ${my} ${p.x} ${p.y + 10}" fill="none" stroke="var(--path)" stroke-width="9" stroke-linecap="round" opacity="0.75"/>`;
  }).join("");

  // empty-plot markers
  const markers = BUILDINGS.filter((b) => !(ownedLevels[b.id] >= 1)).map((b) => {
    const { x, y } = iso(b.plot[0], b.plot[1]);
    return `<polygon class="plot-marker" points="${x},${y - 17} ${x + 34},${y} ${x},${y + 17} ${x - 34},${y}"/>`;
  }).join("");

  // scenery trees (fixed spots, clear of plots)
  const treeSpots = [
    [0.4, 3.4, "p"], [0.2, 4.6, "p"], [1.4, 3.8, "r"], [6.6, 0.3, "p"], [7.6, 2.6, "r"],
    [3.4, 3.2, "r"], [5.6, 6.6, "p"], [4.4, 6.8, "r"], [0.5, 6.4, "p"], [6.4, 6.9, "r"],
    [2.6, 3.6, "p"], [5.4, 3.4, "r"], [8.2, 5.6, "p"], [1.2, 7.2, "r"], [3.2, 7.3, "p"],
  ];
  const treesBack = treeSpots.filter(([, gy]) => gy < 3).map(([gx, gy, k]) => {
    const { x, y } = iso(gx, gy); return k === "p" ? pine(x, y, 0.95) : roundTree(x, y, 0.95);
  }).join("");
  const treesFront = treeSpots.filter(([, gy]) => gy >= 3).map(([gx, gy, k]) => {
    const { x, y } = iso(gx, gy); return k === "p" ? pine(x, y, 1.05) : roundTree(x, y, 1.05);
  }).join("");

  const flowers = Array.from({ length: 46 }, (_, i) => {
    const gx = ((i * 37) % 85) / 10, gy = ((i * 53) % 75) / 10;
    const { x, y } = iso(gx, gy);
    const c = ["#fff", "#ffd93a", "#ff9ecb", "#c9a7ff"][i % 4];
    return `<circle class="flower" cx="${x}" cy="${y}" r="2.2" fill="${c}"/>`;
  }).join("");

  const built = BUILDINGS.filter((b) => ownedLevels[b.id] >= 1)
    .sort((a, b) => (a.plot[0] + a.plot[1]) - (b.plot[0] + b.plot[1]))
    .map((b) => buildingSVG(b, ownedLevels[b.id], lang)).join("");

  const sky = `
    <g class="stars">${Array.from({ length: 40 }, (_, i) =>
      `<circle cx="${(i * 197) % 800}" cy="${(i * 61) % 150 + 8}" r="${1 + (i % 3) * 0.6}" fill="#fff"/>`).join("")}</g>
    <g class="sun"><circle cx="712" cy="58" r="27" fill="#ffd93a"/><circle cx="712" cy="58" r="38" fill="#ffd93a" opacity="0.25"/></g>
    <g class="moon"><circle cx="712" cy="58" r="23" fill="#f4f1de"/><circle cx="703" cy="50" r="19" fill="var(--sky)"/></g>
    <g class="cloud cloud1"><ellipse cx="150" cy="52" rx="46" ry="15"/><ellipse cx="182" cy="42" rx="32" ry="13"/></g>
    <g class="cloud cloud2"><ellipse cx="480" cy="34" rx="38" ry="12"/><ellipse cx="505" cy="26" rx="26" ry="10"/></g>
    <g class="birds">
      ${[0, 1, 2].map((i) => `<g class="bird"><path d="M -9 0 Q -4 -6 0 0 Q 4 -6 9 0" fill="none" stroke="var(--bird)" stroke-width="2.4" stroke-linecap="round"/>
        <animateMotion dur="${26 + i * 7}s" begin="${-i * 9}s" repeatCount="indefinite"
          path="M -40 ${70 + i * 26} C 220 ${30 + i * 20}, 520 ${110 - i * 14}, 850 ${55 + i * 22}"/></g>`).join("")}
    </g>`;

  return `<svg class="map-svg" viewBox="24 0 752 498" role="img" aria-label="FitCastle settlement map" preserveAspectRatio="xMidYMid meet">
    <rect class="sky-rect" x="0" y="0" width="800" height="560" fill="var(--sky)"/>
    ${sky}${mountains}${island}${tiles}${river}${paths}${markers}${flowers}${treesBack}
    ${campSVG(lang)}${built}${treesFront}
  </svg>`;
}
