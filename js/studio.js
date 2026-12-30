// The art studio: everything that stands in the fourth room, past the maker room. One half is for
// traditional work (an H-frame easel with a canvas in progress, a paint cart, a tilted drafting table,
// canvases leaning in the corner), the other for digital work (a desk with a pen display and a
// reference monitor). Finished pieces hang framed on the walls; a flat file for prints sits by the door.
//
// Self-contained: it only needs three.js (and hires.js for crisp canvases). The room's shell (floor,
// walls, ceiling, door, ceiling light) is built elsewhere.
//
//   const studio = buildStudio({ data, mats });       // data = content/studio.json (optional)
//   scene.add(studio.group, studio.front); both at the room's back-left floor corner, no rotation
//   stations: studio.stations.easel / .artdesk  { pos, look, fov, anchor } (local Vector3s)
//   picks:    studio.picks (invisible proxies; userData.action = { type: 'station', id: 'easel' | 'artdesk' })
//   walking:  studio.colliders [[x0, x1, z0, z1], ...] and studio.heights [h, ...], local
//   light:    studio.lamps [{ light, base }] (one PointLight, no shadows); studio.setNight(0..1)
//   tick:     studio.update(dt) (cheap: the pen display's cursor only)
//   art:      studio.frames [{ id, mesh, w, h, kind }] and studio.setArt(id, url) swap a placeholder for
//             a real image. data.pieces = [{ slot, image, title }] does the same at build time; slots are
//             data.pinboard = [url x10] fills the cork board. Slots: 'lean1', 'lean2' (leaning canvases),
//             'easel', 'tablet', 'monitor', 'drafting', 'back1'..'back4', 'side1'..'side3', 'left1', 'front1', 'front2'.
//
// Local frame (metres): x = 0 is the wall shared with the maker room (door at z 2.36..3.22),
// x = W the far wall; z = 0 the back wall, z = D the front wall (returned separately as `front`,
// because the dollhouse view hides that wall). y up from the floor.
import * as THREE from 'three';
import { hiCanvas } from './hires.js';

const FONT = '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

let seed = 61205;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();
const pick = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
function canvasTex(c, aniso = 8) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }

// ------------------------------------------------------------------ placeholder artwork
// Original drawn stand-ins, one per style, until real images arrive.
const PALETTES = [
  ['#f2c078', '#e9825a', '#b5485d', '#553a6b', '#1f2a4a'],   // dusk
  ['#e8e2c9', '#a9c4a0', '#5d8f7a', '#2f5d62', '#17323d'],   // moss
  ['#f6e7c1', '#f0b86c', '#d96c3f', '#8c2f39', '#2b1d2a'],   // ember
  ['#dfe9f3', '#9fc0de', '#5a86b8', '#2d4f86', '#141f3d'],   // tide
  ['#f4d9d0', '#e7a6a1', '#b86a86', '#6b4a7c', '#2a2440'],   // rose
];
function brush(x, W, H, cols, n, len) {
  for (let i = 0; i < n; i++) {
    const px = rnd() * W, py = rnd() * H, a = rr(-0.5, 0.5), l = rr(len * 0.4, len);
    x.strokeStyle = pick(cols); x.globalAlpha = rr(0.05, 0.16); x.lineWidth = rr(2, 9); x.lineCap = 'round';
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5, py + Math.sin(a) * l * 0.5 + rr(-8, 8), px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  x.globalAlpha = 1;
}
const STYLES = {
  // layered hills under a low sun
  landscape(x, W, H, p) {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, p[3]); g.addColorStop(0.45, p[1]); g.addColorStop(0.7, p[0]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff3d6'; x.globalAlpha = 0.9; x.beginPath(); x.arc(W * rr(0.3, 0.7), H * 0.5, W * 0.07, 0, 7); x.fill(); x.globalAlpha = 1;
    for (let k = 0; k < 5; k++) {
      const y0 = H * (0.5 + k * 0.1), ph = rnd() * 9, amp = H * rr(0.03, 0.08);
      x.fillStyle = '#' + new THREE.Color(p[2]).lerp(new THREE.Color(p[4]), k / 4).getHexString();
      x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i <= 40; i++) { const t = i / 40; x.lineTo(t * W, y0 + Math.sin(t * 5 + ph) * amp + Math.sin(t * 13 + ph * 2) * amp * 0.35); }
      x.lineTo(W, H); x.fill();
    }
    brush(x, W, H, p, 260, W * 0.14);
  },
  // soft stacked colour fields
  fields(x, W, H, p) {
    x.fillStyle = p[4]; x.fillRect(0, 0, W, H);
    let y = H * 0.07; const m = W * 0.08;
    for (let k = 0; k < 3; k++) {
      const h = H * [0.3, 0.2, 0.3][k];
      x.fillStyle = p[k]; x.globalAlpha = 0.92; x.fillRect(m, y, W - m * 2, h); x.globalAlpha = 1; y += h + H * 0.035;
    }
    brush(x, W, H, [p[0], p[1], p[2], p[3]], 420, W * 0.22);
  },
  // a table-top still life: bottle, bowl, fruit
  still(x, W, H, p) {
    x.fillStyle = p[3]; x.fillRect(0, 0, W, H); x.fillStyle = p[4]; x.fillRect(0, H * 0.66, W, H * 0.34);
    x.fillStyle = p[1]; x.beginPath(); x.roundRect(W * 0.2, H * 0.22, W * 0.16, H * 0.46, W * 0.05); x.fill(); x.fillRect(W * 0.25, H * 0.12, W * 0.06, H * 0.14);
    x.fillStyle = p[0]; x.beginPath(); x.ellipse(W * 0.62, H * 0.62, W * 0.24, H * 0.1, 0, 0, Math.PI); x.fill(); x.beginPath(); x.ellipse(W * 0.62, H * 0.62, W * 0.24, H * 0.035, 0, 0, 7); x.fillStyle = p[1]; x.fill();
    for (const [cx, cy, r, c] of [[0.54, 0.57, 0.07, p[2]], [0.66, 0.56, 0.075, p[0]], [0.75, 0.59, 0.055, p[2]]]) { x.fillStyle = c; x.beginPath(); x.arc(W * cx, H * cy, W * r, 0, 7); x.fill(); }
    brush(x, W, H, p, 320, W * 0.12);
  },
  // a quick figure study in ink on warm paper
  ink(x, W, H) {
    x.fillStyle = '#efe6d2'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#1d1a17'; x.lineCap = 'round'; x.lineJoin = 'round';
    const cx = W * 0.5, s = H * 0.11, top = H * 0.14;
    const line = (pts, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i]; x.quadraticCurveTo((pts[i - 1][0] + a) / 2 + rr(-6, 6), (pts[i - 1][1] + b) / 2 + rr(-6, 6), a, b); } x.stroke(); };
    x.lineWidth = 4; x.beginPath(); x.ellipse(cx, top + s * 0.5, s * 0.42, s * 0.52, 0.15, 0, 7); x.stroke();
    line([[cx, top + s], [cx - s * 0.2, top + s * 2.6], [cx + s * 0.1, top + s * 4.1]], 5);                       // spine
    line([[cx - s * 1.1, top + s * 1.5], [cx, top + s * 1.35], [cx + s * 1.1, top + s * 1.6]], 4);                // shoulders
    line([[cx - s * 1.1, top + s * 1.5], [cx - s * 1.5, top + s * 2.8], [cx - s * 0.9, top + s * 3.9]], 3);       // arm
    line([[cx + s * 1.1, top + s * 1.6], [cx + s * 1.7, top + s * 2.5], [cx + s * 1.3, top + s * 1.0]], 3);       // arm raised
    line([[cx + s * 0.1, top + s * 4.1], [cx - s * 0.7, top + s * 5.6], [cx - s * 0.5, top + s * 7.2]], 4);       // leg
    line([[cx + s * 0.1, top + s * 4.1], [cx + s * 0.8, top + s * 5.5], [cx + s * 0.9, top + s * 7.2]], 4);       // leg
    x.globalAlpha = 0.18; x.fillStyle = '#6b5a48'; x.beginPath(); x.ellipse(cx, top + s * 7.3, s * 1.6, s * 0.18, 0, 0, 7); x.fill(); x.globalAlpha = 1;
  },
  // a flat-colour digital piece: a figure on a ridge under a big moon
  digital(x, W, H, p) {
    const g = x.createLinearGradient(0, 0, W * 0.3, H); g.addColorStop(0, p[4]); g.addColorStop(0.6, p[3]); g.addColorStop(1, p[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { x.fillStyle = '#ffffff'; x.globalAlpha = rr(0.2, 0.9); x.fillRect(rnd() * W, rnd() * H * 0.6, 1.6, 1.6); } x.globalAlpha = 1;
    const mg = x.createRadialGradient(W * 0.66, H * 0.34, 4, W * 0.66, H * 0.34, W * 0.26); mg.addColorStop(0, '#fff6dd'); mg.addColorStop(0.62, p[0]); mg.addColorStop(0.64, 'rgba(255,220,170,0.25)'); mg.addColorStop(1, 'rgba(255,220,170,0)');
    x.fillStyle = mg; x.fillRect(0, 0, W, H);
    x.fillStyle = '#0d1020'; x.beginPath(); x.moveTo(0, H); x.lineTo(0, H * 0.78); x.lineTo(W * 0.3, H * 0.7); x.lineTo(W * 0.52, H * 0.6); x.lineTo(W * 0.7, H * 0.74); x.lineTo(W, H * 0.68); x.lineTo(W, H); x.fill();
    x.fillRect(W * 0.505, H * 0.5, W * 0.016, H * 0.1); x.beginPath(); x.arc(W * 0.513, H * 0.485, W * 0.014, 0, 7); x.fill();           // the figure
    x.beginPath(); x.moveTo(W * 0.52, H * 0.51); x.lineTo(W * 0.58, H * 0.56); x.lineTo(W * 0.52, H * 0.58); x.fill();                   // cloak
    x.strokeStyle = p[0]; x.globalAlpha = 0.5; x.lineWidth = 2; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(0, H * (0.82 + k * 0.045)); x.bezierCurveTo(W * 0.3, H * (0.8 + k * 0.045), W * 0.6, H * (0.86 + k * 0.045), W, H * (0.82 + k * 0.045)); x.stroke(); } x.globalAlpha = 1;
  },
  // loose watercolour blooms
  wash(x, W, H, p) {
    x.fillStyle = '#f4efe3'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const cx = rr(0.1, 0.9) * W, cy = rr(0.1, 0.9) * H, r = rr(0.08, 0.24) * W, c = pick(p.slice(0, 4));
      const g = x.createRadialGradient(cx, cy, r * 0.1, cx, cy, r); g.addColorStop(0, c + 'aa'); g.addColorStop(0.8, c + '44'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    x.strokeStyle = '#2b2620'; x.globalAlpha = 0.55; x.lineWidth = 2;
    for (let i = 0; i < 7; i++) { const bx = rr(0.2, 0.8) * W; x.beginPath(); x.moveTo(bx, H * 0.95); x.quadraticCurveTo(bx + rr(-30, 30), H * 0.6, bx + rr(-50, 50), H * rr(0.2, 0.45)); x.stroke(); }
    x.globalAlpha = 1;
  },
};
function paintArt(style, w, h, pal) {
  const L = 640, W = w >= h ? L : Math.round(L * w / h), H = w >= h ? Math.round(L * h / w) : L;
  const { c, x } = hiCanvas(W, H, { min: 1024, min4k: 2048 });
  STYLES[style](x, W, H, PALETTES[pal % PALETTES.length]);
  return canvasTex(c);
}
// pencil construction lines on drafting paper
function sketchTex() {
  const W = 768, H = 540, { c, x } = hiCanvas(W, H, { min: 1024 });
  x.fillStyle = '#f3efe4'; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(70,110,150,0.22)'; x.lineWidth = 1; for (let i = 24; i < W; i += 24) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } for (let i = 24; i < H; i += 24) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); }
  x.strokeStyle = 'rgba(40,38,36,0.75)'; x.lineWidth = 1.6;
  const vp = [W * 0.12, H * 0.42], vq = [W * 0.92, H * 0.38];
  for (const [bx, by, bh] of [[0.42, 0.72, 0.36], [0.56, 0.8, 0.5], [0.33, 0.84, 0.22]]) {
    const X = bx * W, Y = by * H, T = Y - bh * H; x.beginPath(); x.moveTo(X, Y); x.lineTo(X, T); x.stroke();
    for (const v of [vp, vq]) { const t = 0.28, ex = X + (v[0] - X) * t, ey = Y + (v[1] - Y) * t, et = T + (v[1] - T) * t; x.beginPath(); x.moveTo(X, Y); x.lineTo(ex, ey); x.lineTo(ex, et); x.lineTo(X, T); x.stroke(); }
  }
  x.strokeStyle = 'rgba(40,38,36,0.2)'; for (const v of [vp, vq]) for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(v[0], v[1]); x.lineTo(W * 0.5 + (k - 3) * 30, H); x.stroke(); }
  x.beginPath(); x.moveTo(0, H * 0.4); x.lineTo(W, H * 0.4); x.stroke();
  return canvasTex(c);
}
// the pen display: a painting app with a canvas, tool strip, layers and swatches
function tabletTex(art) {
  const W = 1280, H = 720, { c, x } = hiCanvas(W, H, { min: 2048 });
  const draw = (img) => {
    x.fillStyle = '#1c1f26'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#262a33'; x.fillRect(0, 0, W, 34); x.fillRect(0, 34, 52, H - 34); x.fillRect(W - 232, 34, 232, H - 34);
    x.fillStyle = '#8f98a6'; x.font = `500 13px ${FONT}`; ['File', 'Edit', 'Layer', 'Select', 'Filter', 'View'].forEach((t, i) => x.fillText(t, 16 + i * 58, 22));
    for (let i = 0; i < 11; i++) { x.fillStyle = i === 2 ? '#ffb765' : '#4a5160'; x.beginPath(); x.roundRect(12, 48 + i * 40, 28, 28, 6); x.fill(); }
    const ax = 76, ay = 58, aw = W - 232 - 100, ah = H - 34 - 48;
    x.fillStyle = '#0f1116'; x.fillRect(ax - 4, ay - 4, aw + 8, ah + 8);
    if (img) { const s = Math.max(aw / img.width, ah / img.height), sw = aw / s, sh = ah / s; x.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, ax, ay, aw, ah); }
    else { x.save(); x.beginPath(); x.rect(ax, ay, aw, ah); x.clip(); x.translate(ax, ay); const s0 = seed; seed = 7741; STYLES.digital(x, aw, ah, PALETTES[0]); seed = s0; x.restore(); }
    const px = W - 216;
    x.fillStyle = '#8f98a6'; x.font = `500 11px ${MONO}`; x.fillText('COLOUR', px, 58);
    const sw = ['#f2c078', '#e9825a', '#b5485d', '#553a6b', '#1f2a4a', '#fff6dd', '#0d1020', '#5a86b8', '#a9c4a0', '#e7a6a1', '#d96c3f', '#2f5d62'];
    sw.forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.roundRect(px + (i % 6) * 33, 70 + Math.floor(i / 6) * 33, 27, 27, 5); x.fill(); });
    x.fillStyle = '#8f98a6'; x.fillText('BRUSH', px, 168); x.fillStyle = '#3a404c'; x.fillRect(px, 180, 196, 6); x.fillRect(px, 204, 196, 6); x.fillStyle = '#ffb765'; x.fillRect(px, 180, 122, 6); x.fillRect(px, 204, 70, 6);
    x.fillStyle = '#8f98a6'; x.fillText('LAYERS', px, 250);
    ['Highlights', 'Figure', 'Ridge', 'Moon glow', 'Sky'].forEach((t, i) => {
      x.fillStyle = i === 1 ? '#3b4352' : '#2c313b'; x.beginPath(); x.roundRect(px, 262 + i * 46, 196, 40, 6); x.fill();
      x.fillStyle = ['#fff6dd', '#0d1020', '#1f2a4a', '#f2c078', '#553a6b'][i]; x.fillRect(px + 8, 268 + i * 46, 40, 28);
      x.fillStyle = '#d5dae2'; x.font = `500 13px ${FONT}`; x.fillText(t, px + 58, 287 + i * 46); x.font = `500 11px ${MONO}`;
    });
  };
  draw(null);
  const tex = canvasTex(c, 16);
  tex.userData.redraw = (img) => { draw(img); tex.needsUpdate = true; };
  return tex;
}
// a cork board of thumbnails, swatches and notes
function pinboardTex() {
  const W = 900, H = 600, { c, x } = hiCanvas(W, H, { min: 1024 });
  x.fillStyle = '#b08a5e'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(70,45,20,0.16)' : 'rgba(255,230,190,0.14)'; x.fillRect(rnd() * W, rnd() * H, rr(1, 4), rr(1, 4)); }
  const kinds = ['landscape', 'fields', 'still', 'wash', 'digital', 'ink'];
  const cells = [[40, 40, 190, 250], [250, 60, 240, 160], [520, 34, 150, 200], [700, 70, 160, 120], [60, 330, 220, 150], [310, 260, 170, 230], [510, 280, 210, 140], [745, 230, 120, 170], [520, 450, 140, 110], [700, 430, 160, 130]];
  const rot = cells.map(() => rr(-0.06, 0.06)), pin = cells.map(() => pick(['#c8372d', '#2a5bd7', '#e0b23a']));
  const cell = ([px, py, w, h], i, img) => {
    x.save(); x.translate(px + w / 2, py + h / 2); x.rotate(rot[i]); x.translate(-w / 2, -h / 2);
    x.fillStyle = '#f6f1e6'; x.fillRect(0, 0, w, h);
    const s = Math.max((w - 12) / img.width, (h - 12) / img.height), sw = (w - 12) / s, sh = (h - 12) / s;
    x.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 6, 6, w - 12, h - 12);
    x.fillStyle = pin[i]; x.beginPath(); x.arc(w / 2, 9, 6, 0, 7); x.fill(); x.restore();
  };
  cells.forEach(([px, py, w, h], i) => {
    x.save(); x.translate(px + w / 2, py + h / 2); x.rotate(rot[i]); x.translate(-w / 2, -h / 2);
    x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = 10; x.shadowOffsetY = 4; x.fillStyle = '#f6f1e6'; x.fillRect(0, 0, w, h); x.shadowColor = 'transparent';
    if (i === 3 || i === 8) { const p = PALETTES[i % 5]; p.forEach((col, k) => { x.fillStyle = col; x.fillRect(10 + k * (w - 20) / 5, 10, (w - 20) / 5 - 4, h - 20); }); }
    else { x.save(); x.beginPath(); x.rect(8, 8, w - 16, h - 16); x.clip(); x.translate(8, 8); STYLES[kinds[i % kinds.length]](x, w - 16, h - 16, PALETTES[(i * 2) % 5]); x.restore(); }
    x.fillStyle = pin[i]; x.beginPath(); x.arc(w / 2, 9, 6, 0, 7); x.fill();
    x.restore();
  });
  const tex = canvasTex(c);
  tex.userData.setCell = (i, img) => { if (cells[i]) { cell(cells[i], i, img); tex.needsUpdate = true; } };
  return tex;
}
function paletteTex() {
  const S = 256, { c, x } = hiCanvas(S, S, { min: 512 });
  x.fillStyle = '#c9a877'; x.fillRect(0, 0, S, S);
  const cols = ['#f4f1ea', '#f1c531', '#e2792b', '#c8372d', '#8c2f39', '#553a6b', '#2a5bd7', '#2f8f83', '#3e7d3a', '#6b4a32', '#1b1a18'];
  cols.forEach((col, i) => { const a = -2.6 + i * 0.5, r = 92; x.fillStyle = col; x.beginPath(); x.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 15, 12, a, 0, 7); x.fill(); });
  for (let i = 0; i < 16; i++) { x.fillStyle = pick(cols); x.globalAlpha = 0.75; x.beginPath(); x.ellipse(rr(80, 180), rr(90, 180), rr(8, 26), rr(6, 16), rnd() * 3, 0, 7); x.fill(); } x.globalAlpha = 1;
  return canvasTex(c);
}

// ------------------------------------------------------------------ the room's contents
export function buildStudio({ data = {}, mats = {}, w: W = 3.0, d: D = 3.3, door = { z0: 2.36, z1: 3.22 } } = {}) {
  seed = 61205;
  const group = new THREE.Group(); group.name = 'studio';
  const front = new THREE.Group(); front.name = 'studio-front';
  const colliders = [], heights = [], frames = [], picks = [];
  const solid = (x0, x1, z0, z1, h) => { colliders.push([x0, x1, z0, z1]); heights.push(h); };

  const std = (color, roughness = 0.75, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
  const M = {
    beech: mats.beech || std('#c9a26d', 0.6), oak: mats.oak || std('#a67c4f', 0.6), walnut: mats.walnut || std('#5a3d2a', 0.55),
    white: mats.white || std('#efebe3', 0.55), black: mats.black || std('#1c1c1f', 0.5), steel: mats.steel || std('#aab0b6', 0.35, { metalness: 0.85 }),
    brass: mats.brass || std('#b9975b', 0.35, { metalness: 0.9 }), canvas: std('#eee7d6', 0.95), paper: std('#f3efe4', 0.9),
    clay: mats.clay || std('#b9694a', 0.85), leaf: mats.leaf || std('#3f7a4a', 0.7, { side: THREE.DoubleSide }),
    rubber: std('#2a2c30', 0.9), drop: std('#d9d2c2', 0.98), fabric: std('#34495c', 0.95), teal: std('#2f6f73', 0.6),
  };
  const add = (parent, geo, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
    m.castShadow = o.cast !== false; m.receiveShadow = true; parent.add(m); return m;
  };
  const box = (p, w, h, d, mat, x, y, z, o) => add(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z, o);
  const cyl = (p, rt, rb, h, mat, x, y, z, o = {}) => add(p, new THREE.CylinderGeometry(rt, rb, h, o.seg || 18), mat, x, y, z, o);
  const sub = (parent, x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
  const artMat = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 });
  const loader = new THREE.TextureLoader();
  // crop an image to fill a w x h face
  const cover = (tex, w, h) => {
    const img = tex.image, ia = img.width / img.height, fa = w / h;
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    if (ia > fa) { tex.repeat.set(fa / ia, 1); tex.offset.set((1 - fa / ia) / 2, 0); } else { tex.repeat.set(1, ia / fa); tex.offset.set(0, (1 - ia / fa) / 2); }
  };
  // a piece with a known aspect (w / h) reshapes its frame or canvas, keeping about the same area
  const PIECE = {}; for (const p of (data.pieces || [])) if (p && p.slot && p.image && !/^\s*TODO/i.test(p.image)) PIECE[p.slot] = p;
  const fitSize = (id, w, h) => { const a = PIECE[id] && +PIECE[id].aspect; if (!a) return [w, h]; const area = w * h, nh = Math.sqrt(area / a); return [nh * a, nh]; };
  // the easel canvas: the piece's shape, but landscape at the old portrait height (1.0 m wide); the easel and tray are unchanged
  function easelCanvas() { const [w, h] = fitSize('easel', 0.76, 1.0), a = PIECE.easel && +PIECE.easel.aspect; if (a) return [1.0, 1.0 / a]; return [w, h]; }
  const slot = (id, mesh, w, h, kind) => { frames.push({ id, mesh, w, h, kind }); return mesh; };

  // A framed piece hanging on a wall: built facing +z with its back on z = 0.
  const STYLE_ORDER = ['landscape', 'fields', 'ink', 'still', 'wash', 'digital'];
  let artN = 0;
  function framed(parent, id, w, h, x, y, z, ry, o = {}) {
    [w, h] = fitSize(id, w, h);
    const g = sub(parent, x, y, z, ry), fw = o.bar || 0.028, fd = 0.03, mat = o.frame || M.black, mw = o.mat == null ? 0.045 : o.mat;
    const W2 = w + mw * 2 + fw * 2, H2 = h + mw * 2 + fw * 2;
    box(g, W2, fw, fd, mat, 0, H2 / 2 - fw / 2, fd / 2); box(g, W2, fw, fd, mat, 0, -H2 / 2 + fw / 2, fd / 2);
    box(g, fw, H2 - fw * 2, fd, mat, -W2 / 2 + fw / 2, 0, fd / 2); box(g, fw, H2 - fw * 2, fd, mat, W2 / 2 - fw / 2, 0, fd / 2);
    box(g, W2 - fw * 2, H2 - fw * 2, 0.008, M.paper, 0, 0, 0.008, { cast: false });
    const style = o.style || STYLE_ORDER[artN % STYLE_ORDER.length], pal = o.pal == null ? artN : o.pal; artN++;
    const m = add(g, new THREE.PlaneGeometry(w, h), artMat(paintArt(style, w, h, pal)), 0, 0, 0.0135, { cast: false });
    return slot(id, m, w, h, style === 'digital' ? 'digital' : 'traditional');
  }

  // ---------- drop cloth and a rug ----------
  box(group, 1.5, 0.006, 1.25, M.drop, 0.98, 0.003, 0.74, { cast: false, ry: 0.06 });
  { // paint spatters on the cloth
    const spat = std('#c8372d', 0.8), cols = ['#c8372d', '#2a5bd7', '#f1c531', '#2f8f83', '#f4f1ea', '#553a6b'];
    for (let i = 0; i < 26; i++) { const m = cyl(group, rr(0.006, 0.022), rr(0.006, 0.022), 0.001, spat.clone(), rr(0.35, 1.6), 0.0068, rr(0.25, 1.25), { cast: false, seg: 8 }); m.material.color.set(pick(cols)); }
  }
  box(group, 1.25, 0.012, 1.7, std('#7c4a3a', 0.97), 1.55, 0.006, 2.0, { cast: false });
  box(group, 1.13, 0.013, 1.58, std('#c9b08a', 0.97), 1.55, 0.006, 2.0, { cast: false });
  box(group, 1.01, 0.014, 1.46, std('#35515c', 0.97), 1.55, 0.006, 2.0, { cast: false });

  // ---------- H-frame easel with a canvas in progress (back of the room, facing the door side) ----------
  const EX = 0.95, EZ = 0.62, ERY = 0.2, CY = 0.86, [CW, CH] = easelCanvas(); // canvas bottom edge at CY
  {
    const e = sub(group, EX, 0, EZ, ERY), lean = -0.12;
    const up = sub(e, 0, 0, 0); up.rotation.x = lean;                    // the leaning front frame
    for (const s of [-1, 1]) box(up, 0.045, 1.95, 0.03, M.beech, s * 0.29, 0.99, 0);
    box(up, 0.06, 2.25, 0.035, M.beech, 0, 1.2, -0.012);                 // the sliding centre mast
    box(up, 0.62, 0.045, 0.03, M.beech, 0, 0.3, 0); box(up, 0.62, 0.045, 0.03, M.beech, 0, 1.9, 0);
    box(up, 0.7, 0.03, 0.11, M.beech, 0, CY - 0.015, 0.06);             // canvas tray
    box(up, 0.7, 0.03, 0.02, M.beech, 0, CY + 0.012, 0.115);            // tray lip
    box(up, 0.2, 0.05, 0.07, M.beech, 0, CY + CH + 0.025, 0.035);       // top clamp
    cyl(up, 0.014, 0.014, 0.05, M.brass, 0, CY + CH + 0.07, -0.04, { rx: Math.PI / 2 });
    // the stretched canvas
    box(up, CW, CH, 0.035, M.canvas, 0, CY + CH / 2, 0.04);
    const cv = add(up, new THREE.PlaneGeometry(CW, CH), artMat(paintArt('landscape', CW, CH, 0)), 0, CY + CH / 2, 0.0582, { cast: false });
    slot('easel', cv, CW, CH, 'traditional');
    // feet and the rear leg
    for (const s of [-1, 1]) box(e, 0.05, 0.04, 0.6, M.beech, s * 0.29, 0.02, -0.12);
    box(e, 0.63, 0.04, 0.05, M.beech, 0, 0.02, -0.38);
    const rear = box(e, 0.04, 1.75, 0.03, M.beech, 0, 0.86, -0.3); rear.rotation.x = 0.1;
    // brushes resting in the tray
    for (let i = 0; i < 3; i++) { const b = cyl(up, 0.004, 0.005, 0.24, std(pick(['#7a1f24', '#1d2a44', '#2e5d3a']), 0.5), -0.2 + i * 0.07, CY + 0.008, 0.075, { rz: Math.PI / 2 + rr(-0.1, 0.1), seg: 8 }); b.rotation.y = rr(-0.15, 0.15); }
    solid(EX - 0.42, EX + 0.42, EZ - 0.48, EZ + 0.2, 2.2);
  }
  // a stool in front of the easel
  {
    const sx = EX + 0.22, sz = EZ + 0.72;
    cyl(group, 0.17, 0.17, 0.04, M.oak, sx, 0.62, sz, { seg: 28 });
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; const l = cyl(group, 0.014, 0.016, 0.62, M.steel, sx + Math.cos(a) * 0.15, 0.305, sz + Math.sin(a) * 0.15, { seg: 10 }); l.rotation.z = -Math.cos(a) * 0.1; l.rotation.x = Math.sin(a) * 0.1; }
    add(group, new THREE.TorusGeometry(0.155, 0.008, 8, 28), M.steel, sx, 0.22, sz, { rx: Math.PI / 2 });
    solid(sx - 0.2, sx + 0.2, sz - 0.2, sz + 0.2, 0.64);
  }

  // ---------- paint cart (taboret) beside the easel ----------
  {
    const tx = 1.68, tz = 0.5, tw = 0.5, td = 0.4, th = 0.78, t = sub(group, tx, 0, tz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { cyl(t, 0.012, 0.012, th - 0.06, M.steel, sx * (tw / 2 - 0.02), th / 2 + 0.03, sz * (td / 2 - 0.02), { seg: 8 }); cyl(t, 0.025, 0.025, 0.02, M.rubber, sx * (tw / 2 - 0.02), 0.025, sz * (td / 2 - 0.02), { rz: Math.PI / 2, seg: 12 }); }
    for (const y of [0.16, 0.47, th]) { box(t, tw, 0.018, td, M.white, 0, y, 0); for (const sz of [-1, 1]) box(t, tw, 0.035, 0.008, M.white, 0, y + 0.025, sz * (td / 2 - 0.004), { cast: false }); }
    // top: palette, a jar of brushes, a water jar, tubes of paint
    cyl(t, 0.15, 0.15, 0.006, new THREE.MeshStandardMaterial({ map: paletteTex(), roughness: 0.6 }), -0.07, th + 0.013, 0.03, { seg: 30, cast: false });
    cyl(t, 0.04, 0.035, 0.11, std('#8fb3c4', 0.2, { transparent: true, opacity: 0.55 }), 0.17, th + 0.065, -0.11);
    for (let i = 0; i < 7; i++) { const a = rnd() * 6.28, r = rr(0.005, 0.025), b = cyl(t, 0.004, 0.0045, 0.26, std(pick(['#7a1f24', '#1d2a44', '#2e5d3a', '#c08431', '#14181f']), 0.5), 0.17 + Math.cos(a) * r, th + 0.16, -0.11 + Math.sin(a) * r, { seg: 6 }); b.rotation.z = Math.cos(a) * 0.14; b.rotation.x = Math.sin(a) * 0.14; cyl(t, 0.006, 0.003, 0.03, std(pick(['#3a2a20', '#d8cdb8']), 0.9), b.position.x - Math.cos(a) * 0.018, th + 0.3, b.position.z + Math.sin(a) * 0.018, { seg: 6 }); }
    cyl(t, 0.045, 0.045, 0.09, std('#d9e6ea', 0.1, { transparent: true, opacity: 0.4 }), 0.18, th + 0.055, 0.1);
    cyl(t, 0.041, 0.041, 0.055, std('#7d8f8a', 0.3, { transparent: true, opacity: 0.7 }), 0.18, th + 0.04, 0.1, { cast: false });
    const tubeCols = ['#c8372d', '#f1c531', '#2a5bd7', '#3e7d3a', '#f4f1ea', '#553a6b', '#e2792b', '#1b1a18', '#2f8f83', '#8c2f39'];
    tubeCols.forEach((col, i) => { const y = 0.47 + 0.022, px = -0.19 + (i % 5) * 0.075, pz = -0.08 + Math.floor(i / 5) * 0.14; cyl(t, 0.013, 0.013, 0.1, std(col, 0.4), px, y, pz, { rx: Math.PI / 2, seg: 10 }); cyl(t, 0.007, 0.007, 0.018, M.white, px, y, pz + 0.058, { rx: Math.PI / 2, seg: 8 }); });
    // bottom: jars of medium and a roll of rags
    for (let i = 0; i < 3; i++) { cyl(t, 0.045, 0.045, 0.13, std(['#6b4a32', '#d8c9a0', '#3d4a52'][i], 0.3), -0.15 + i * 0.12, 0.235, -0.05); cyl(t, 0.047, 0.047, 0.018, M.black, -0.15 + i * 0.12, 0.308, -0.05); }
    cyl(t, 0.05, 0.05, 0.2, M.drop, 0.02, 0.22, 0.1, { rz: Math.PI / 2 });
    solid(tx - tw / 2 - 0.02, tx + tw / 2 + 0.02, tz - td / 2 - 0.02, tz + td / 2 + 0.02, 1.1);
  }

  // ---------- canvases leaning in the back corner by the door wall ----------
  {
    const specs = [[0.9, 1.2, '#eee7d6'], [0.7, 0.9, null], [0.6, 0.6, '#eee7d6'], [0.45, 0.6, null]];
    specs.forEach(([w, h, blank], i) => {
      const id = i === 1 ? 'lean1' : 'lean2'; if (!blank) [w, h] = fitSize(id, w, h);
      const g = sub(group, 0.06 + i * 0.045, 0, 0.62, Math.PI / 2); g.rotation.z = 0; const tilt = sub(g, 0, 0, 0); tilt.rotation.x = -0.14;
      box(tilt, w, h, 0.03, M.canvas, (i % 2 ? 0.08 : -0.05), h / 2, 0.015);
      if (!blank) slot(id, add(tilt, new THREE.PlaneGeometry(w, h), artMat(paintArt(i === 1 ? 'fields' : 'wash', w, h, i + 2)), (i % 2 ? 0.08 : -0.05), h / 2, 0.0312, { cast: false }), w, h, 'traditional');
    });
    solid(0, 0.36, 0.1, 1.16, 1.25);
  }

  // ---------- drafting table (far back corner, facing the back wall) ----------
  const DT = { x: 2.38, z: 0.48, w: 1.1, d: 0.76 };
  {
    const t = sub(group, DT.x, 0, DT.z, Math.PI); // local +z now points at the back wall; the user stands at local -z
    for (const s of [-1, 1]) {
      box(t, 0.04, 0.86, 0.04, M.steel, s * (DT.w / 2 - 0.06), 0.43, 0.16); box(t, 0.04, 0.035, 0.66, M.steel, s * (DT.w / 2 - 0.06), 0.02, 0);
      box(t, 0.03, 0.03, 0.5, M.steel, s * (DT.w / 2 - 0.06), 0.84, -0.03, { rx: -0.28 });
    }
    box(t, DT.w - 0.12, 0.03, 0.03, M.steel, 0, 0.3, 0.16); box(t, DT.w - 0.12, 0.03, 0.03, M.steel, 0, 0.02, -0.3);
    const top = sub(t, 0, 0.9, 0); top.rotation.x = -0.28; // tilted up toward the back wall
    box(top, DT.w, 0.028, DT.d, M.white, 0, 0, 0);
    box(top, DT.w, 0.03, 0.025, M.beech, 0, 0.022, -DT.d / 2 + 0.012);                    // pencil ledge
    const [SW, SH] = fitSize('drafting', 0.72, 0.5);
    const sheet = add(top, new THREE.PlaneGeometry(SW, SH), new THREE.MeshStandardMaterial({ map: sketchTex(), roughness: 0.9 }), -0.08, 0.0152, 0.04, { rx: -Math.PI / 2, cast: false });
    sheet.rotation.z = Math.PI; slot('drafting', sheet, SW, SH, 'traditional');
    box(top, DT.w - 0.04, 0.008, 0.045, std('#cfe3ea', 0.2, { transparent: true, opacity: 0.6 }), 0, 0.02, -0.12);  // parallel rule
    for (const s of [-1, 1]) cyl(top, 0.012, 0.012, 0.012, M.black, s * (DT.w / 2 - 0.03), 0.022, -0.12, { seg: 10 });
    const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.22, 0); tri.lineTo(0, 0.13); tri.lineTo(0, 0);
    const tm = add(top, new THREE.ExtrudeGeometry(tri, { depth: 0.003, bevelEnabled: false }), std('#f29b4c', 0.2, { transparent: true, opacity: 0.6 }), 0.24, 0.016, 0.2, { rx: -Math.PI / 2, cast: false }); tm.rotation.z = 0.5;
    for (let i = 0; i < 5; i++) cyl(top, 0.0035, 0.0035, 0.17, std(pick(['#f1c531', '#2a5bd7', '#c8372d', '#1b1a18', '#3e7d3a']), 0.5), 0.2 + i * 0.045, 0.021, -DT.d / 2 + 0.033, { rz: Math.PI / 2, seg: 6, cast: false });
    box(top, 0.05, 0.016, 0.022, std('#e9e2d6', 0.95), -0.42, 0.022, -DT.d / 2 + 0.035);  // eraser
    // swing-arm lamp clamped to the right edge (the room's one extra light)
    const lx = -DT.w / 2 + 0.06, lz = 0.3, ly = 1.0;
    cyl(t, 0.012, 0.012, 0.1, M.black, lx, ly, lz, { seg: 10 });
    const a1 = cyl(t, 0.007, 0.007, 0.42, M.black, lx + 0.08, ly + 0.22, lz - 0.06, { seg: 8 }); a1.rotation.z = -0.4; a1.rotation.x = -0.25;
    const a2 = cyl(t, 0.007, 0.007, 0.42, M.black, lx + 0.26, ly + 0.42, lz - 0.2, { seg: 8 }); a2.rotation.z = -1.25; a2.rotation.x = -0.3;
    const shade = add(t, new THREE.ConeGeometry(0.075, 0.1, 20, 1, true), std('#1c1c1f', 0.5, { side: THREE.DoubleSide }), lx + 0.46, ly + 0.44, lz - 0.27);
    shade.rotation.z = 0.25;
    add(t, new THREE.SphereGeometry(0.026, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff2d8', emissive: '#ffd9a0', emissiveIntensity: 2.2 }), lx + 0.47, ly + 0.41, lz - 0.27, { cast: false }).userData.bulb = true;
    solid(DT.x - DT.w / 2 - 0.02, DT.x + DT.w / 2 + 0.02, 0.06, DT.z + DT.d / 2 + 0.02, 1.2);
  }
  // the desk lamp's light (world side of the rotated table)
  const lamp = new THREE.PointLight('#ffd9a0', 1.0, 3.4, 1.9); lamp.position.set(DT.x + 0.03, 1.4, DT.z - 0.03); lamp.castShadow = false; group.add(lamp);
  const lamps = [{ light: lamp, base: 1.0 }];

  // ---------- digital desk along the far wall: pen display, reference monitor ----------
  const DK = { x0: W - 0.72, x1: W - 0.02, z0: 1.3, z1: 2.9, h: 0.74 };
  const dkz = (DK.z0 + DK.z1) / 2;
  let tabletMat, monitorMat, cursor, pinTex;
  {
    const dw = DK.x1 - DK.x0, dl = DK.z1 - DK.z0, cx = (DK.x0 + DK.x1) / 2;
    box(group, dw, 0.032, dl, M.oak, cx, DK.h - 0.016, dkz);
    for (const sz of [-1, 1]) { box(group, dw - 0.1, 0.035, 0.035, M.black, cx, 0.018, dkz + sz * (dl / 2 - 0.08)); for (const sx of [-1, 1]) box(group, 0.035, DK.h - 0.05, 0.035, M.black, cx + sx * (dw / 2 - 0.07), DK.h / 2 - 0.016, dkz + sz * (dl / 2 - 0.08)); }
    box(group, 0.02, 0.22, dl - 0.2, M.black, DK.x1 - 0.1, DK.h - 0.18, dkz);                                   // modesty panel
    // drawer unit under the door end
    box(group, dw - 0.14, 0.52, 0.4, M.white, cx + 0.02, 0.3, DK.z1 - 0.34);
    for (let i = 0; i < 3; i++) { box(group, 0.006, 0.15, 0.36, std('#e2ddd3', 0.5), DK.x0 + 0.086, 0.13 + i * 0.17, DK.z1 - 0.34, { cast: false }); box(group, 0.012, 0.012, 0.1, M.steel, DK.x0 + 0.078, 0.17 + i * 0.17, DK.z1 - 0.34, { cast: false }); }
    // pen display: a slab tilted on a stand, facing the chair (-x)
    const TW = 0.62, TH = 0.36, pd = sub(group, DK.x0 + 0.3, DK.h, dkz - 0.12, -Math.PI / 2); // local +z -> world -x
    const slab = sub(pd, 0, 0.115, 0); slab.rotation.x = -1.05;
    box(slab, TW + 0.05, TH + 0.05, 0.018, M.black, 0, 0, 0);
    tabletMat = new THREE.MeshStandardMaterial({ map: tabletTex(), roughness: 0.35, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0.55 });
    tabletMat.emissiveMap = tabletMat.map;
    const scr = add(slab, new THREE.PlaneGeometry(TW, TH), tabletMat, 0, 0, 0.0095, { cast: false }); slot('tablet', scr, TW, TH, 'digital');
    box(pd, 0.3, 0.012, 0.2, M.black, 0, 0.006, -0.05); box(pd, 0.2, 0.012, 0.19, M.black, 0, 0.07, -0.1, { rx: 0.9 });
    // the pen, mid-stroke above the glass (it moves)
    cursor = sub(slab, 0.05, 0.02, 0.012); cursor.userData.dynamic = true;
    const pen = cyl(cursor, 0.0045, 0.002, 0.15, std('#2a2c30', 0.4), 0.03, 0.045, 0.055, { seg: 8 }); pen.rotation.x = 0.85; pen.rotation.z = -0.5; pen.userData.dynamic = true;
    // reference monitor on an arm behind it
    const MW = 0.6, MH = 0.34, mon = sub(group, DK.x1 - 0.16, DK.h, dkz + 0.42, -Math.PI / 2 + 0.32);
    cyl(mon, 0.016, 0.016, 0.44, M.black, 0, 0.22, -0.04, { seg: 10 }); box(mon, 0.1, 0.01, 0.1, M.black, 0, 0.005, -0.04);
    box(mon, MW + 0.022, MH + 0.022, 0.022, M.black, 0, 0.45, 0);
    monitorMat = new THREE.MeshStandardMaterial({ map: paintArt('digital', MW, MH, 3), roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.5 }); monitorMat.emissiveMap = monitorMat.map;
    slot('monitor', add(mon, new THREE.PlaneGeometry(MW, MH), monitorMat, 0, 0.45, 0.0115, { cast: false }), MW, MH, 'digital');
    // keyboard, shortcut dial, mug of pens, a sketchbook
    box(group, 0.13, 0.014, 0.34, M.black, DK.x0 + 0.12, DK.h + 0.007, dkz + 0.46);
    cyl(group, 0.03, 0.032, 0.02, std('#3a3d44', 0.4), DK.x0 + 0.1, DK.h + 0.01, dkz - 0.52, { seg: 20 });
    cyl(group, 0.04, 0.036, 0.095, M.teal, DK.x1 - 0.12, DK.h + 0.048, DK.z0 + 0.12);
    for (let i = 0; i < 5; i++) { const b = cyl(group, 0.004, 0.004, 0.17, std(pick(['#1b1a18', '#c8372d', '#2a5bd7', '#f1c531']), 0.5), DK.x1 - 0.12 + rr(-0.02, 0.02), DK.h + 0.12, DK.z0 + 0.12 + rr(-0.02, 0.02), { seg: 6 }); b.rotation.z = rr(-0.15, 0.15); b.rotation.x = rr(-0.15, 0.15); }
    box(group, 0.21, 0.02, 0.29, std('#1f2d4a', 0.7), DK.x0 + 0.2, DK.h + 0.01, DK.z1 - 0.2, { ry: 0.2 });
    box(group, 0.2, 0.004, 0.28, M.paper, DK.x0 + 0.2, DK.h + 0.022, DK.z1 - 0.2, { ry: 0.2, cast: false });
    // a small speaker pair
    for (const sz of [DK.z0 + 0.3, DK.z1 - 0.52]) box(group, 0.1, 0.16, 0.1, M.black, DK.x1 - 0.1, DK.h + 0.08, sz);
    solid(DK.x0 - 0.02, W, DK.z0 - 0.02, DK.z1 + 0.02, 1.25);
  }
  // task chair at the desk
  {
    const cx = DK.x0 - 0.36, cz = dkz - 0.08, ch = sub(group, cx, 0, cz, Math.PI / 2 + 0.25);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; box(ch, 0.035, 0.025, 0.28, M.black, Math.sin(a) * 0.14, 0.06, Math.cos(a) * 0.14, { ry: a }); cyl(ch, 0.025, 0.025, 0.03, M.rubber, Math.sin(a) * 0.27, 0.025, Math.cos(a) * 0.27, { rz: Math.PI / 2, seg: 10 }); }
    cyl(ch, 0.022, 0.028, 0.36, M.steel, 0, 0.25, 0, { seg: 12 });
    box(ch, 0.46, 0.07, 0.44, M.fabric, 0, 0.47, 0); box(ch, 0.42, 0.5, 0.06, M.fabric, 0, 0.82, -0.21, { rx: -0.1 });
    box(ch, 0.05, 0.3, 0.03, M.black, 0, 0.6, -0.24);
    solid(cx - 0.27, cx + 0.27, cz - 0.27, cz + 0.27, 1.08);
  }

  // ---------- supply shelf on the door wall, between the canvases and the door ----------
  {
    const sx = 0.17, z0 = 1.3, z1 = 2.14, sd = 0.32, sh = 1.5, mid = (z0 + z1) / 2, sw = z1 - z0;
    for (const z of [z0 + 0.01, z1 - 0.01]) box(group, sd, sh, 0.02, M.oak, sx, sh / 2, z);
    box(group, 0.012, sh, sw, M.oak, 0.012, sh / 2, mid, { cast: false });
    const ys = [0.06, 0.42, 0.78, 1.14, sh - 0.01];
    for (const y of ys) box(group, sd, 0.02, sw - 0.04, M.oak, sx, y, mid);
    // row 1: storage bins
    for (let i = 0; i < 2; i++) box(group, sd - 0.04, 0.26, 0.36, std(['#6f7d86', '#b9694a'][i], 0.9), sx, 0.2, z0 + 0.22 + i * 0.4);
    // row 2: sketchbooks standing and stacked
    let z = z0 + 0.05; for (let i = 0; i < 9; i++) { const t = rr(0.018, 0.04), h = rr(0.24, 0.31); box(group, rr(0.2, 0.26), h, t, std(pick(['#1f2d4a', '#7d2a2e', '#14181f', '#2f5a3d', '#c08431', '#e6e0d2']), 0.7), sx - 0.01, 0.43 + h / 2, z + t / 2); z += t + 0.003; }
    for (let i = 0; i < 4; i++) box(group, 0.24, 0.03, 0.3, std(pick(['#3e3160', '#13505e', '#a8402f', '#d2bd52']), 0.7), sx, 0.445 + i * 0.031, z1 - 0.2, { ry: rr(-0.08, 0.08) });
    // row 3: bottles of acrylic and ink
    for (let i = 0; i < 12; i++) { const col = pick(['#c8372d', '#f1c531', '#2a5bd7', '#3e7d3a', '#f4f1ea', '#553a6b', '#e2792b', '#2f8f83']); const bx = sx + (i % 2 ? 0.07 : -0.05), bz = z0 + 0.08 + Math.floor(i / 2) * 0.092; cyl(group, 0.03, 0.03, 0.13, std(col, 0.35), bx, 0.855, bz, { seg: 12 }); cyl(group, 0.018, 0.018, 0.03, M.white, bx, 0.935, bz, { seg: 10 }); }
    for (let i = 0; i < 3; i++) cyl(group, 0.04, 0.04, 0.16, std('#d8cdb8', 0.3), sx, 0.87, z1 - 0.3 + i * 0.09, { seg: 14 });
    // row 4: jars of brushes and pencils, a wooden mannequin
    for (let j = 0; j < 3; j++) {
      const jz = z0 + 0.12 + j * 0.16; cyl(group, 0.04, 0.036, 0.12, [M.clay, M.teal, M.white][j], sx, 1.21, jz);
      for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, b = cyl(group, 0.0035, 0.004, 0.24, std(pick(['#7a1f24', '#1d2a44', '#c08431', '#14181f', '#f1c531']), 0.5), sx + Math.cos(a) * 0.015, 1.3, jz + Math.sin(a) * 0.015, { seg: 6, cast: false }); b.rotation.z = Math.cos(a) * 0.16; b.rotation.x = Math.sin(a) * 0.16; }
    }
    { // artist's mannequin
      const mx = sx, mz = z1 - 0.2, w = M.beech;
      cyl(group, 0.05, 0.05, 0.012, w, mx, 1.156, mz); cyl(group, 0.004, 0.004, 0.2, M.steel, mx, 1.25, mz - 0.02, { seg: 6 });
      box(group, 0.035, 0.07, 0.06, w, mx, 1.37, mz); box(group, 0.03, 0.035, 0.05, w, mx, 1.31, mz);
      add(group, new THREE.SphereGeometry(0.021, 12, 10), w, mx, 1.435, mz).scale.set(1, 1.2, 1);
      for (const s of [-1, 1]) { const arm = cyl(group, 0.007, 0.006, 0.1, w, mx, 1.37 + (s > 0 ? 0.04 : -0.01), mz + s * 0.05, { seg: 8 }); arm.rotation.x = s * (s > 0 ? 2.2 : 0.4); const leg = cyl(group, 0.009, 0.007, 0.13, w, mx, 1.23, mz + s * 0.02, { seg: 8 }); leg.rotation.x = s * 0.12; }
    }
    // on top: a plant and a roll of paper
    cyl(group, 0.07, 0.055, 0.12, M.clay, sx, sh + 0.06, z0 + 0.18);
    for (let i = 0; i < 9; i++) { const a = i * 0.7, l = add(group, new THREE.SphereGeometry(0.06, 8, 6), M.leaf, sx + Math.cos(a) * 0.05, sh + 0.17 + (i % 3) * 0.045, z0 + 0.18 + Math.sin(a) * 0.05); l.scale.set(0.55, 1.3, 0.3); l.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5); }
    for (let i = 0; i < 3; i++) cyl(group, 0.028, 0.028, 0.5, [M.paper, std('#c9b08a', 0.9), M.paper][i], sx - 0.04 + i * 0.045, sh + 0.03 + (i === 1 ? 0.045 : 0), z1 - 0.3, { rx: Math.PI / 2, seg: 12 });
    solid(0, sd + 0.03, z0 - 0.01, z1 + 0.01, 1.8);
  }

  // ---------- flat file for prints on the front wall (hidden with that wall) ----------
  {
    const fx0 = 0.95, fx1 = 2.0, fd = 0.52, fh = 0.78, cx = (fx0 + fx1) / 2, cz = D - fd / 2 - 0.01;
    box(front, fx1 - fx0, fh - 0.08, fd, M.white, cx, fh / 2 + 0.04, cz); box(front, fx1 - fx0 - 0.06, 0.08, fd - 0.06, M.black, cx, 0.04, cz);
    box(front, fx1 - fx0 + 0.02, 0.024, fd + 0.02, M.oak, cx, fh + 0.012, cz);
    for (let i = 0; i < 6; i++) { const y = 0.14 + i * 0.105; box(front, fx1 - fx0 - 0.04, 0.092, 0.008, std('#e4dfd5', 0.5), cx, y, D - fd - 0.012, { cast: false }); for (const s of [-1, 1]) box(front, 0.11, 0.012, 0.014, M.brass, cx + s * 0.28, y, D - fd - 0.02, { cast: false }); box(front, 0.07, 0.03, 0.003, M.paper, cx, y + 0.012, D - fd - 0.017, { cast: false }); }
    // on top: a cutting mat, a steel rule, a stack of prints, a plant
    box(front, 0.45, 0.004, 0.32, std('#2f6f5a', 0.8), cx - 0.22, fh + 0.026, cz, { cast: false });
    box(front, 0.4, 0.003, 0.03, M.steel, cx - 0.22, fh + 0.03, cz - 0.08, { cast: false, ry: 0.15 });
    for (let i = 0; i < 5; i++) box(front, 0.3, 0.003, 0.22, i === 4 ? artMat(paintArt('wash', 0.3, 0.22, 1)) : M.paper, cx + 0.3, fh + 0.026 + i * 0.003, cz + 0.02, { ry: rr(-0.12, 0.12), cast: false });
    solid(fx0 - 0.02, fx1 + 0.02, D - fd - 0.04, D, 0.95);
  }

  // ---------- art on the walls ----------
  const ws = (id) => id; // slot ids are plain strings
  // back wall (z = 0): a salon hang, kept clear of the easel
  framed(group, ws('back1'), 0.38, 0.5, 0.42, 1.92, 0.004, 0, { frame: M.walnut, style: 'ink' });
  framed(group, ws('back2'), 0.46, 0.34, 1.62, 2.02, 0.004, 0, { frame: M.black, style: 'fields', pal: 2 });
  framed(group, ws('back3'), 0.56, 0.42, 2.38, 1.78, 0.004, 0, { frame: M.oak, style: 'still', pal: 1 });
  framed(group, ws('back4'), 0.26, 0.26, 2.38, 2.3, 0.004, 0, { frame: M.black, style: 'wash', pal: 4, mat: 0.03 });
  // far wall (x = W): a pinboard over the digital desk and a large digital print beyond the drafting table
  {
    const pb = sub(group, W - 0.004, 1.62, dkz - 0.1, -Math.PI / 2);
    box(pb, 1.02, 0.7, 0.02, M.oak, 0, 0, 0.01); add(pb, new THREE.PlaneGeometry(0.97, 0.65), new THREE.MeshStandardMaterial({ map: (pinTex = pinboardTex()), roughness: 0.95 }), 0, 0, 0.0205, { cast: false });
  }
  framed(group, ws('side1'), 0.3, 0.42, W - 0.004, 1.86, 1.02, -Math.PI / 2, { frame: M.black, style: 'digital', pal: 4 });
  framed(group, ws('side2'), 0.5, 0.3, W - 0.004, 2.22, dkz - 0.36, -Math.PI / 2, { frame: M.walnut, style: 'landscape', pal: 3, mat: 0.03 });
  framed(group, ws('side3'), 0.3, 0.3, W - 0.004, 2.22, dkz + 0.34, -Math.PI / 2, { frame: M.walnut, style: 'digital', pal: 2, mat: 0.03 });
  // door wall (x = 0): one piece above the leaning canvases
  framed(group, ws('left1'), 0.5, 0.66, 0.004, 1.86, 0.64, Math.PI / 2, { frame: M.oak, style: 'wash', pal: 0 });
  // front wall (z = D): two prints above the flat file
  framed(front, ws('front1'), 0.42, 0.56, 1.2, 1.55, D - 0.004, Math.PI, { frame: M.black, style: 'digital', pal: 1 });
  framed(front, ws('front2'), 0.42, 0.56, 1.78, 1.55, D - 0.004, Math.PI, { frame: M.black, style: 'landscape', pal: 4 });

  // ---------- real artwork ----------
  // Art is loaded lazily: nothing is fetched until the visitor reaches the maker room or the studio (loadArt).
  const pending = [];
  function setArt(id, url) {
    const f = frames.find((s) => s.id === id); if (!f || !url) return false;
    pending.push(() => loader.load(url, (tex) => {
      if (id === 'tablet') { tabletMat.map.userData.redraw(tex.image); return; }
      cover(tex, f.w, f.h); f.mesh.material.map = tex; if (f.mesh.material.emissiveMap) f.mesh.material.emissiveMap = tex; f.mesh.material.needsUpdate = true;
    }, undefined, () => {}));
    return true;
  }
  for (const id in PIECE) setArt(id, PIECE[id].image);
  (data.pinboard || []).forEach((url, i) => { if (url && !/^\s*TODO/i.test(url)) pending.push(() => loader.load(url, (t) => pinTex.userData.setCell(i, t.image), undefined, () => {})); });
  let artLoaded = false;
  const loadArt = () => { if (artLoaded) return; artLoaded = true; pending.forEach((go) => go()); pending.length = 0; };

  // ---------- stations: where the camera goes, and what to click to get there ----------
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ec = V(EX - 0.03, CY + CH / 2 - 0.02, EZ + 0.02), en = V(Math.sin(ERY), 0.1, Math.cos(ERY)).normalize();
  const stations = {
    easel: { pos: ec.clone().addScaledVector(en, 2.0).setY(1.42), look: ec.clone(), fov: 46, anchor: V(EX, 2.2, EZ) },
    artdesk: { pos: V(DK.x0 - 0.78, 1.38, dkz - 0.1), look: V(DK.x0 + 0.34, 0.96, dkz + 0.06), fov: 46, anchor: V(DK.x0 + 0.3, 1.36, dkz) },
  };
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = (w, h, d, x, y, z, id) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pickMat); m.position.set(x, y, z); m.visible = false; m.userData.action = { type: 'station', id }; m.userData.dynamic = true; group.add(m); picks.push(m); return m; };
  proxy(0.9, 2.1, 0.7, EX, 1.05, EZ - 0.1, 'easel');
  proxy(0.74, 1.3, DK.z1 - DK.z0, (DK.x0 + W) / 2, 0.65, dkz, 'artdesk');

  // ---------- behaviour ----------
  let t = 0, night = 0;
  function update(dt) {
    t += dt;
    // the pen sweeps short strokes over the canvas area of the display
    const k = t * 0.9, sx = Math.sin(k) * 0.11 + Math.sin(k * 2.7) * 0.02, sy = Math.sin(k * 0.37) * 0.07 + Math.cos(k * 3.1) * 0.012;
    cursor.position.set(-0.06 + sx, 0.0 + sy, 0.012 + Math.max(0, Math.sin(k * 1.9)) * 0.006);
  }
  function setNight(n) {
    night = Math.max(0, Math.min(1, n));
    tabletMat.emissiveIntensity = 0.5 + 0.25 * night; monitorMat.emissiveIntensity = 0.45 + 0.25 * night;
  }
  update(0); setNight(0);

  return { group, front, stations, picks, colliders, heights, lamps, frames, setArt, loadArt, update, setNight, size: { w: W, d: D }, door };
}
