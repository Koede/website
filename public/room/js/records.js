// The record player on the living room's far wall, between the gaming desk and the
// maker room door. It stands for Forest's Spotify: the panel reads content/records.json.
import * as THREE from 'three';
import { box, cyl, tube } from './geo.js';

export const records = { data: {} };
fetch('content/records.json').then((r) => (r.ok ? r.json() : {})).then((d) => { records.data = d || {}; }).catch(() => {});

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const std = (o) => new THREE.MeshStandardMaterial(o);

// sleeve art: plain shapes of our own, not real album covers
const sleeveArt = (bg, a, b, kind) => canvasTex(256, (x, s) => {
  x.fillStyle = bg; x.fillRect(0, 0, s, s);
  if (kind === 0) for (let i = 6; i > 0; i--) { x.fillStyle = i % 2 ? a : b; x.beginPath(); x.arc(s / 2, s * 0.62, i * 19, Math.PI, 0); x.fill(); }
  else for (let i = 0; i < 9; i++) { x.strokeStyle = i % 3 ? a : b; x.lineWidth = 7; x.beginPath(); for (let u = 0; u <= s; u += 8) x.lineTo(u, 46 + i * 20 + Math.sin(u / 34 + i * 0.5) * 14); x.stroke(); }
});

// centred on z, back against the wall at x, facing -x into the room
export function buildRecords({ mats, x, z }) {
  const g = new THREE.Group(); g.position.set(x - 0.008, 0, z); g.rotation.y = -Math.PI / 2;
  // local axes: +x runs along the wall, +z comes out into the room
  const W = 0.78, D = 0.4, LEG = 0.13, TOP = 0.64, T = 0.022;
  const wood = mats.walnut, black = mats.black, brass = mats.brass;

  for (const sx of [-1, 1]) for (const sz of [0.05, D - 0.05]) cyl(g, 0.018, 0.011, LEG, brass, sx * (W / 2 - 0.06), LEG / 2, sz, { seg: 10 });
  box(g, W, T, D, wood, 0, LEG + T / 2, D / 2, { r: 0.004 });
  box(g, W, T, D, wood, 0, TOP - T / 2, D / 2, { r: 0.004 });
  for (const sx of [-W / 2 + T / 2, 0.1, W / 2 - T / 2]) box(g, T, TOP - LEG - 2 * T, D, wood, sx, (LEG + TOP) / 2, D / 2, { r: 0.003 });
  box(g, W - 2 * T, TOP - LEG - 2 * T, 0.012, wood, 0, (LEG + TOP) / 2, 0.01);

  // records standing in both bays, the last few leaning
  const spines = ['#8a2f33', '#d9c7a0', '#24435c', '#1d1e22', '#c9853d', '#4d6b4a', '#6a4a78', '#b9b4aa'].map((c) => std({ color: c, roughness: 0.75 }));
  const floor = LEG + T;
  const bay = (x0, x1, seed) => {
    let px = x0 + 0.008, i = seed;
    while (px < x1 - 0.07) {
      const w = 0.008 + ((i * 7) % 4) * 0.0022, h = 0.315 + ((i * 5) % 3) * 0.006;
      box(g, w, h, 0.31, spines[(i * 3) % spines.length], px + w / 2, floor + h / 2, D - 0.19, { r: 0.0015 });
      px += w + 0.0015; i++;
    }
    const lean = box(g, 0.012, 0.31, 0.31, spines[(i + 2) % spines.length], px + 0.035, floor + 0.15, D - 0.19, { r: 0.0015 });
    lean.rotation.z = 0.2;
  };
  bay(-W / 2 + T, 0.1 - T / 2, 1);
  bay(0.1 + T / 2, W / 2 - T, 4);

  // the turntable
  const tx = -0.13, tz = 0.2, deck = TOP + 0.052;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.018, 0.02, 0.012, black, tx + sx * 0.19, TOP + 0.006, tz + sz * 0.13, { seg: 12 });
  box(g, 0.45, 0.04, 0.34, wood, tx, TOP + 0.032, tz, { r: 0.008 });
  cyl(g, 0.142, 0.142, 0.012, std({ color: '#b8bcc2', metalness: 0.9, roughness: 0.32 }), tx - 0.04, deck + 0.006, tz, { seg: 48 });

  const platter = new THREE.Group(); platter.userData.dynamic = true; platter.position.set(tx - 0.04, deck + 0.016, tz); g.add(platter);
  const vinyl = canvasTex(512, (c, s) => {
    const m = s / 2;
    c.fillStyle = '#101013'; c.fillRect(0, 0, s, s);
    for (let r = 96; r < 248; r += 4) { c.strokeStyle = r % 12 ? '#1c1c22' : '#2a2a32'; c.lineWidth = 1.5; c.beginPath(); c.arc(m, m, r, 0, 7); c.stroke(); }
    for (const a of [0.5, 3.6]) { c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.moveTo(m, m); c.arc(m, m, 250, a, a + 0.45); c.fill(); }
    c.fillStyle = '#1db954'; c.beginPath(); c.arc(m, m, 84, 0, 7); c.fill();
    c.fillStyle = '#0c2414'; c.textAlign = 'center'; c.font = '600 24px "IBM Plex Sans", sans-serif';
    c.fillText("FOREST'S MIX", m, m - 30); c.font = '18px "IBM Plex Mono", monospace'; c.fillText('33⅓ · side A', m, m + 48);
    c.fillStyle = '#d8d8d8'; c.beginPath(); c.arc(m, m, 8, 0, 7); c.fill();
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.004, 64), [std({ color: '#111114', roughness: 0.3 }), std({ map: vinyl, roughness: 0.32, metalness: 0.15, emissive: '#ffffff', emissiveMap: vinyl, emissiveIntensity: 0.06 }), std({ color: '#111114' })]);
  disc.castShadow = disc.receiveShadow = true; platter.add(disc);
  cyl(g, 0.004, 0.004, 0.02, brass, tx - 0.04, deck + 0.026, tz, { seg: 8 });

  // tonearm: pivots at the back right corner of the deck
  const px = tx + 0.165, pz = tz - 0.095, metal = std({ color: '#d5d8dc', metalness: 0.9, roughness: 0.25 });
  cyl(g, 0.022, 0.026, 0.03, black, px, deck + 0.015, pz, { seg: 16 });
  const arm = new THREE.Group(); arm.userData.dynamic = true; arm.position.set(px, deck + 0.036, pz); g.add(arm);
  tube(arm, [[0, 0, -0.03], [0, 0.004, 0.03], [0, 0.002, 0.13], [-0.02, -0.006, 0.17]], 0.0045, metal, { radial: 6, segs: 20 });
  box(arm, 0.02, 0.012, 0.03, black, -0.024, -0.012, 0.176, { r: 0.002 }).rotation.y = -0.45;
  cyl(arm, 0.012, 0.012, 0.022, black, 0, 0, -0.038, { seg: 12 }).rotation.x = Math.PI / 2;
  cyl(g, 0.009, 0.009, 0.008, brass, tx + 0.17, deck + 0.004, tz + 0.12, { seg: 12 });

  // one speaker beside the deck
  box(g, 0.17, 0.25, 0.2, black, 0.26, TOP + 0.126, 0.14, { r: 0.012 });
  const cone = std({ color: '#2b2d33', roughness: 0.6 });
  for (const [r, y] of [[0.055, 0.09], [0.026, 0.19]]) {
    cyl(g, r + 0.006, r + 0.006, 0.006, brass, 0.26, TOP + y, 0.241, { seg: 28 }).rotation.x = Math.PI / 2;
    cyl(g, r, r, 0.009, cone, 0.26, TOP + y, 0.242, { seg: 28 }).rotation.x = Math.PI / 2;
  }

  // two sleeves framed on the wall
  [[-0.19, 1.3, sleeveArt('#1f2b45', '#e8a355', '#c4544a', 0)], [0.19, 1.3, sleeveArt('#e9dfc8', '#2f6b63', '#c4544a', 1)]].forEach(([sx, sy, map]) => {
    box(g, 0.32, 0.32, 0.018, black, sx, sy, 0.01, { r: 0.003 });
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.29), std({ map, roughness: 0.6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.14 }));
    art.position.set(sx, sy, 0.0205); art.receiveShadow = true; g.add(art);
  });

  let speed = 0, swing = 0;
  const update = (dt, playing) => {
    const k = Math.min(1, dt * 2.2);
    speed += ((playing ? 3.49 : 0) - speed) * k; // 33 and a third rpm
    swing += ((playing ? 1 : 0) - swing) * k;
    if (speed > 0.001) platter.rotation.y -= speed * dt;
    arm.rotation.y = -0.62 * swing;
  };

  return {
    group: g, update, height: 1.0,
    collider: [x - D - 0.02, x, z - W / 2, z + W / 2],
    pose: { pos: [x - 1.42, 1.5, z - 0.08], look: [x - 0.2, 0.96, z], fov: 52 },
  };
}
