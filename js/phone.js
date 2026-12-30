// A red old-school rotary wall phone on the bedroom's front wall: the contact station.
// Built facing +z in its own space, then turned round to face into the room.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PHONE = { x: -0.42, y: 1.36, w: 0.34, h: 0.46 };

function dialCard() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#f3ecdc'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#b3141b'; x.lineWidth = 6; x.beginPath(); x.arc(128, 128, 112, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#2a1a16'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '700 40px system-ui, sans-serif'; x.fillText('CONTACT', 128, 108);
  x.font = '600 30px system-ui, sans-serif'; x.fillText('ME', 128, 156);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// a helix wound round a smooth path: the coiled cord
class Coil extends THREE.Curve {
  constructor(path, turns, r) { super(); this.path = path; this.turns = turns; this.r = r; this.frames = path.computeFrenetFrames(200, false); }
  getPoint(t, out = new THREE.Vector3()) {
    const i = Math.min(200, Math.round(t * 200)), a = t * this.turns * Math.PI * 2;
    // the coil tightens to nothing at both ends, where the straight lead goes into its socket
    const r = this.r * Math.min(1, t * 14, (1 - t) * 14);
    this.path.getPointAt(t, out);
    return out.addScaledVector(this.frames.normals[i], Math.cos(a) * r).addScaledVector(this.frames.binormals[i], Math.sin(a) * r);
  }
}

export function buildPhone(wallZ, M) {
  const g = new THREE.Group(); g.name = 'wallPhone';
  g.position.set(PHONE.x, PHONE.y, wallZ); g.rotation.y = Math.PI;
  const red = new THREE.MeshStandardMaterial({ color: '#a50d12', roughness: 0.4, envMapIntensity: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#7d0d13', roughness: 0.4, envMapIntensity: 0.3 });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const box = (w, h, d, r, mat, x, y, z) => add(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z);
  const disc = (r, d, mat, x, y, z, seg = 40) => { const m = add(new THREE.CylinderGeometry(r, r, d, seg), mat, x, y, z); m.rotation.x = Math.PI / 2; return m; };

  // wall plate and body
  box(0.25, 0.32, 0.018, 0.008, dark, 0, -0.01, 0.009);
  box(0.23, 0.27, 0.075, 0.028, red, 0, -0.025, 0.05);

  // rotary dial: chrome plate, red finger wheel with ten holes, number card in the middle, finger stop
  const DY = -0.045, FZ = 0.0875;
  disc(0.092, 0.008, M.plastic, 0, DY, FZ + 0.004);
  disc(0.084, 0.012, red, 0, DY, FZ + 0.012);
  for (let i = 0; i < 10; i++) {
    const a = (-20 + i * 29) * Math.PI / 180, x = Math.cos(a) * 0.062, y = DY + Math.sin(a) * 0.062;
    disc(0.0135, 0.003, M.plastic, x, y, FZ + 0.0188, 20);
    disc(0.005, 0.002, M.black, x, y, FZ + 0.0208, 10);
    add(new THREE.TorusGeometry(0.0138, 0.0022, 6, 20), dark, x, y, FZ + 0.02);
  }
  const card = new THREE.MeshStandardMaterial({ map: dialCard(), roughness: 0.6 });
  add(new THREE.CircleGeometry(0.038, 40), card, 0, DY, FZ + 0.0195).castShadow = false;
  add(new THREE.TorusGeometry(0.039, 0.0028, 8, 40), M.brass, 0, DY, FZ + 0.019);
  box(0.01, 0.034, 0.008, 0.003, M.brass, 0.066, DY - 0.047, FZ + 0.024).rotation.z = 0.85;

  // hook cradle on top
  for (const s of [-1, 1]) {
    box(0.03, 0.05, 0.05, 0.01, red, s * 0.052, 0.12, 0.062);
    box(0.012, 0.03, 0.05, 0.005, M.brass, s * 0.074, 0.142, 0.062);
  }

  // the big U-shaped handset lying across the hooks: arched grip, a fat cup hanging at each end
  const HZ = 0.064;
  const grip = new THREE.CatmullRomCurve3([[-0.15, 0.135], [-0.128, 0.182], [-0.07, 0.19], [0, 0.192], [0.07, 0.19], [0.128, 0.182], [0.15, 0.135]].map(([x, y]) => new THREE.Vector3(x, y, HZ)));
  add(new THREE.TubeGeometry(grip, 48, 0.022, 16), red, 0, 0, 0);
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.022, 16, 12), red, s * 0.15, 0.135, HZ);
    const cup = new THREE.Group(); cup.position.set(s * 0.155, 0.112, HZ); cup.rotation.z = s * 0.3; g.add(cup);
    add(new THREE.CylinderGeometry(0.03, 0.044, 0.05, 32), red, 0, 0, 0, cup);
    add(new THREE.CylinderGeometry(0.046, 0.046, 0.016, 32), red, 0, -0.03, 0, cup);
    add(new THREE.CylinderGeometry(0.034, 0.034, 0.004, 32), dark, 0, -0.04, 0, cup);
  }

  // coiled cord: out of the left cup, sagging well below the phone, back up into the body
  const run = new THREE.CatmullRomCurve3([
    [-0.165, 0.07, HZ], [-0.178, -0.03, 0.062], [-0.17, -0.17, 0.052], [-0.13, -0.265, 0.048], [-0.075, -0.25, 0.048], [-0.055, -0.16, 0.045],
  ].map((p) => new THREE.Vector3(...p)));
  add(new THREE.TubeGeometry(new Coil(run, 46, 0.012), 900, 0.0036, 7), red, 0, 0, 0);

  g.traverse((o) => { if (o.isMesh) o.userData.dynamic = true; });
  g.updateMatrixWorld(true);
  return g;
}
