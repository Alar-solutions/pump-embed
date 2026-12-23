// Интерактивная 3D-модель насосного агрегата (Three.js). Процедурная геометрия, PBR-материалы.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const canvas = document.getElementById('pump3d');
// запуск после загрузки страницы и в простое браузера: тяжёлая сцена не задерживает показ сайта
// облегчённый режим: телефоны, планшеты, слабые устройства и экономия трафика — без прозрачной воды (преломление), без теней, меньше частиц, 30 кадров/с
const LOW = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.connection && navigator.connection.saveData) || innerWidth <= 1080 || matchMedia('(pointer: coarse)').matches;
if (canvas) {
  // не ждём полной загрузки страницы (шрифты и сторонние скрипты могут её задерживать): стартуем сразу после разбора, но уступив браузеру первую отрисовку
  const start = () => requestAnimationFrame(() => setTimeout(init, 60));
  if (document.readyState !== 'loading') start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
}

async function init() {
  const PM = (n) => { (window.__pumpT || (window.__pumpT = [])).push([n, Math.round(performance.now())]); }; PM('init');
  const host = canvas.parentElement;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { canvas.parentElement.classList.remove('load-3d'); return; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(LOW ? 1 : Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !LOW;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  function studioEnv() {
    const es = new THREE.Scene();
    const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#2a3d52'); gr.addColorStop(0.5, '#14202d'); gr.addColorStop(0.52, '#0a1018'); gr.addColorStop(1, '#05080c');
    g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    es.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })));
    const box = (w, h, pos, col, k, look) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false }));
      m.position.set(...pos); m.lookAt(...(look || [0, 0, 0])); es.add(m);
    };
    box(9, 6, [0, 8, 1], 0xffffff, 7);            // верхний софтбокс
    box(5, 7, [-8, 3.5, 5], 0xfff0dd, 9);          // тёплый ключевой слева-спереди
    box(1.6, 8, [8, 3, -4], 0x9fdcff, 12);         // холодная узкая полоса справа-сзади
    box(6, 3, [5, 2, 7], 0xffffff, 2.2);           // мягкий заполняющий
    box(10, 1.2, [-2, 0.6, -9], 0x66ccff, 3);      // низкая контровая подсветка
    return es;
  }
  scene.environment = pmrem.fromScene(studioEnv(), 0.02).texture;
  scene.environmentIntensity = 1.35;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(-2.2, 1.9, 3.6);
  const target = new THREE.Vector3(0.05, 0.95, 0);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.enableZoom = false; controls.enablePan = false;
  controls.minPolarAngle = 0.9; controls.maxPolarAngle = 1.5;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.9;

  // ---------- свет ----------
  const key = new THREE.DirectionalLight(0xfff2e0, 1.9);
  key.position.set(-2.5, 4.2, 2.2); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.5, far: 12 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 8; key.shadow.blurSamples = 16;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x4cc9ff, 1.6); rim.position.set(3, 1.8, -3); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0x9fc8ff, 0x0b1420, 0.35));

  // ---------- материалы ----------
  function noiseTex(size, scale, contrast) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); const im = g.createImageData(size, size);
    const grid = []; const n = Math.ceil(size / scale) + 2;
    for (let i = 0; i < n * n; i++) grid.push(Math.random());
    const s = (x, y) => {
      const gx = x / scale, gy = y / scale, x0 = Math.floor(gx), y0 = Math.floor(gy);
      const fx = gx - x0, fy = gy - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const a = grid[y0 * n + x0], b = grid[y0 * n + x0 + 1], c2 = grid[(y0 + 1) * n + x0], d = grid[(y0 + 1) * n + x0 + 1];
      return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + d) * u * v;
    };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let v = s(x, y) * 0.6 + s(x * 2.3 % size, y * 2.3 % size) * 0.4;
      v = Math.max(0, Math.min(1, 0.5 + (v - 0.5) * contrast));
      const k = (y * size + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v * 255; im.data[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
  }
  const grain = noiseTex(256, 6, 2.2), peel = noiseTex(512, 2, 1.3);
  peel.repeat.set(6, 6);
  const blotch = noiseTex(256, 40, 1.2); blotch.repeat.set(2, 2);
  function scratchTex(base, count, vertical) {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < count; i++) {
      const x = Math.random() * 512, y = Math.random() * 512, l = 10 + Math.random() * 140, a = (Math.random() - 0.5) * 0.25 + (vertical ? Math.PI / 2 : 0);
      g.strokeStyle = Math.random() < 0.7 ? `rgba(255,255,255,${0.05 + Math.random() * 0.2})` : `rgba(0,0,0,${0.05 + Math.random() * 0.15})`;
      g.lineWidth = 0.4 + Math.random() * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }
  const scr = scratchTex('#8a8a8a', 1400, false); scr.repeat.set(3, 2);
  const scrB = scratchTex('#707070', 700, false); scrB.repeat.set(2, 1);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x1259a8, roughness: 0.62, roughnessMap: peel, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.3, bumpMap: peel, bumpScale: 0.35, sheen: 0.15 });
  const paintDark = paint.clone(); paintDark.color.set(0x0b3260);
  const cast = new THREE.MeshStandardMaterial({ color: 0x6a737e, roughness: 0.85, roughnessMap: grain, metalness: 0.7, bumpMap: grain, bumpScale: 0.25 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc2cad2, roughness: 0.55, roughnessMap: scr, metalness: 1, bumpMap: scr, bumpScale: 0.25 });
  const machined = new THREE.MeshStandardMaterial({ color: 0xd6dce2, roughness: 0.4, roughnessMap: scrB, metalness: 1, bumpMap: scrB, bumpScale: 0.12 });
  const zinc = new THREE.MeshStandardMaterial({ color: 0xaab4bc, roughness: 0.38, metalness: 1, roughnessMap: scrB });
  const gasketMat = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.95 });
  const weldMat = new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.7, metalness: 0.8, bumpMap: grain, bumpScale: 3 });
  const blackSteel = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.55, metalness: 0.8 });
  const guard = new THREE.MeshPhysicalMaterial({ color: 0xe0a800, roughness: 0.4, metalness: 0.2, clearcoat: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 });

  const pump = new THREE.Group(); scene.add(pump);
  const AY = 0.62; // высота оси вала
  const add = (geo, mat, x, y, z, parent = pump, shadow = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
  };
  // цилиндр вдоль оси X
  const cylX = (r1, r2, len, seg = 64) => { const g = new THREE.CylinderGeometry(r2, r1, len, seg, 1); g.rotateZ(Math.PI / 2); return g; };
  const cylY = (r1, r2, len, seg = 64) => new THREE.CylinderGeometry(r2, r1, len, seg, 1);

  // ---------- рама ----------
  const frame = new THREE.Group(); pump.add(frame);
  add(new RoundedBoxGeometry(3.3, 0.1, 0.78, 3, 0.02), paintDark, 0.15, 0.1, 0, frame);
  for (const z of [-0.36, 0.36]) add(new RoundedBoxGeometry(3.3, 0.14, 0.07, 3, 0.015), paintDark, 0.15, 0.05, z, frame);
  for (const x of [-1.25, -0.1, 0.55, 1.4]) add(new RoundedBoxGeometry(0.06, 0.06, 0.7, 2, 0.01), paintDark, x, 0.16, 0, frame);
  // анкерные болты
  const hexGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.025, 6);
  const hexMesh = new THREE.InstancedMesh(hexGeo, machined, 48); hexMesh.castShadow = true;
  let hi = 0; const dm = new THREE.Object3D();
  const bolt = (x, y, z, ry = 0, rz = 0) => { dm.position.set(x, y, z); dm.rotation.set(0, ry, rz); dm.updateMatrix(); hexMesh.setMatrixAt(hi++, dm.matrix); };
  for (const x of [-1.5, 1.8]) for (const z of [-0.3, 0.3]) bolt(x, 0.162, z);
  // ножки опор (приварены к раме)
  add(new RoundedBoxGeometry(0.5, 0.1, 0.5, 2, 0.015), paintDark, 0.9, 0.2, 0, frame);
  add(new RoundedBoxGeometry(0.4, 0.1, 0.46, 2, 0.015), paintDark, -0.6, 0.2, 0, frame);

  // ---------- электродвигатель ----------
  const motor = new THREE.Group(); pump.add(motor);
  const MX0 = 0.5, MX1 = 1.5, MR = 0.32;
  add(cylX(MR, MR, MX1 - MX0 - 0.1), paint, (MX0 + MX1) / 2, AY, 0, motor);
  // продольные рёбра охлаждения
  const rib = new THREE.InstancedMesh(new RoundedBoxGeometry(MX1 - MX0 - 0.16, 0.045, 0.026, 1, 0.006), paint, 28); rib.castShadow = true;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2; dm.position.set((MX0 + MX1) / 2, AY + Math.sin(a) * (MR + 0.012), Math.cos(a) * (MR + 0.012));
    dm.rotation.set(0, 0, 0); dm.rotation.x = a - Math.PI / 2 + Math.PI / 2; dm.rotation.x = -a + Math.PI / 2; dm.updateMatrix(); rib.setMatrixAt(i, dm.matrix);
  }
  // ориентация: ребро лежит вдоль X, «высота» по локальному Y, нормаль радиально
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    dm.position.set((MX0 + MX1) / 2, AY + Math.sin(a) * (MR + 0.012), Math.cos(a) * (MR + 0.012));
    dm.rotation.set(0, 0, 0); dm.rotation.x = Math.atan2(Math.cos(a), Math.sin(a)) * 0 + (Math.PI / 2 - a) * -1 + 0;
    dm.rotation.x = a; dm.updateMatrix(); rib.setMatrixAt(i, dm.matrix);
  }
  motor.add(rib);
  // фланец-щит со стороны насоса и задний щит
  add(cylX(MR + 0.025, MR + 0.025, 0.1), paint, MX0 + 0.05, AY, 0, motor);
  add(cylX(MR + 0.02, MR + 0.02, 0.1), paint, MX1 - 0.05, AY, 0, motor);
  add(cylX(0.13, 0.13, 0.04), machined, MX0 - 0.02, AY, 0, motor);
  // кожух вентилятора
  const prof = [[0.31, 0], [0.315, 0.03], [0.30, 0.11], [0.2, 0.17], [0.02, 0.19]].map(p => new THREE.Vector2(p[0], p[1]));
  const fanCover = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), blackSteel); fanCover.rotation.z = -Math.PI / 2; fanCover.position.set(MX1, AY, 0); fanCover.castShadow = true; motor.add(fanCover);
  const grille = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.05, 0.14), paint, 30);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2, rr = 0.2;
    dm.position.set(MX1 + 0.12, AY + Math.sin(a) * rr, Math.cos(a) * rr); dm.rotation.set(0, 0, 0); dm.rotation.x = a; dm.rotation.z = 0; dm.scale.set(1, 1, 1); dm.updateMatrix();
    // прорези — тёмные вставки
  }
  // лапы
  for (const z of [-0.26, 0.26]) for (const x of [MX0 + 0.14, MX1 - 0.2]) {
    add(new RoundedBoxGeometry(0.2, 0.09, 0.14, 2, 0.015), paint, x, AY - MR - 0.03, z * 1.0, motor);
    add(new RoundedBoxGeometry(0.16, 0.12, 0.1, 2, 0.015), paintDark, x, 0.255, z, motor);
    bolt(x, AY - MR - 0.085, z + 0.0);
  }
  // клеммная коробка
  const tb = add(new RoundedBoxGeometry(0.3, 0.14, 0.26, 4, 0.03), paint, (MX0 + MX1) / 2 + 0.05, AY + MR + 0.065, 0, motor);
  add(new RoundedBoxGeometry(0.22, 0.03, 0.2, 3, 0.012), paint, (MX0 + MX1) / 2 + 0.05, AY + MR + 0.15, 0, motor);
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 20), blackSteel, (MX0 + MX1) / 2 + 0.05, AY + MR + 0.06, 0.16, motor).rotation.x = Math.PI / 2;
  // проушина
  const eye = add(new THREE.TorusGeometry(0.035, 0.01, 12, 28), steel, MX0 + 0.38, AY + MR + 0.04, 0, motor); eye.rotation.y = Math.PI / 2;
  // шильдик
  const plate = document.createElement('canvas'); plate.width = 512; plate.height = 256; const pg = plate.getContext('2d');
  const grad = pg.createLinearGradient(0, 0, 512, 256); grad.addColorStop(0, '#dfe5ea'); grad.addColorStop(0.5, '#aab3bb'); grad.addColorStop(1, '#d4dadf');
  pg.fillStyle = grad; pg.fillRect(0, 0, 512, 256); pg.fillStyle = '#22303c'; pg.font = '800 54px sans-serif'; pg.fillText('ALAR', 30, 82);
  pg.font = '600 26px sans-serif'; pg.fillText('SOLUTIONS', 34, 120); pg.fillRect(30, 140, 452, 3);
  pg.font = '500 22px sans-serif'; for (let i = 0; i < 4; i++) pg.fillText('— — — — — —   — — —', 34, 176 + i * 26);
  const plateTex = new THREE.CanvasTexture(plate); plateTex.colorSpace = THREE.SRGBColorSpace; plateTex.anisotropy = 8;
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshStandardMaterial({ map: plateTex, metalness: 0.9, roughness: 0.35 }));
  pl.position.set((MX0 + MX1) / 2 - 0.12, AY + 0.04, MR + 0.045); pl.rotation.x = -0.12; motor.add(pl);
  const pl2 = pl.clone(); pl2.position.z = -(MR + 0.045); pl2.rotation.set(0.12, Math.PI, 0); motor.add(pl2);
  // светодиод
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x113322, emissive: 0x2dff8a, emissiveIntensity: 1.5 });
  add(new THREE.SphereGeometry(0.012, 12, 12), ledMat, (MX0 + MX1) / 2 + 0.18, AY + MR + 0.13, 0.1, motor, false);

  // ---------- муфта и защитный кожух ----------
  const rotor = new THREE.Group(); rotor.position.set(0, AY, 0); pump.add(rotor);
  add(cylX(0.075, 0.075, 0.5), steel, 0.2, 0, 0, rotor, false);
  add(cylX(0.1, 0.1, 0.12), machined, 0.0, 0, 0, rotor);
  add(cylX(0.1, 0.1, 0.12), machined, 0.4, 0, 0, rotor);
  add(cylX(0.085, 0.085, 0.16), rubber, 0.2, 0, 0, rotor);
  // метки на вращающейся муфте для «живости»
  for (const x of [0.0, 0.4]) add(new THREE.BoxGeometry(0.03, 0.012, 0.012), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), x, 0.1, 0, rotor, false);
  add(cylX(0.06, 0.06, 0.55), steel, -0.35, 0, 0, rotor);
  // кожух — решётка из полос
  const gx0 = -0.1, gx1 = 0.5, gR = 0.19;
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(gx1 - gx0, 0.022, 0.03), guard, 26); bars.castShadow = true;
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; dm.position.set((gx0 + gx1) / 2, AY + Math.sin(a) * gR, Math.cos(a) * gR); dm.rotation.set(a, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); bars.setMatrixAt(i, dm.matrix); }
  pump.add(bars);
  for (const x of [gx0, gx1 - 0.02]) add(new THREE.TorusGeometry(gR, 0.014, 10, 56), guard, x, AY, 0).rotation.y = Math.PI / 2;
  add(new THREE.TorusGeometry(gR, 0.014, 10, 56), guard, (gx0 + gx1) / 2, AY, 0).rotation.y = Math.PI / 2;

  // ---------- кронштейн подшипников ----------
  const bx = -0.2;
  add(cylX(0.17, 0.15, 0.32), cast, bx, AY, 0);
  add(cylX(0.2, 0.2, 0.07), cast, bx + 0.12, AY, 0);
  add(new RoundedBoxGeometry(0.28, 0.32, 0.22, 3, 0.03), cast, bx, 0.28, 0);
  add(cylX(0.06, 0.06, 0.04), blackSteel, bx + 0.17, AY + 0.1, 0.0);
  const oil = add(new THREE.SphereGeometry(0.03, 16, 16), glass, bx - 0.02, AY + 0.19, 0.0, pump, false);
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 12), brass(), bx - 0.02, AY + 0.17, 0, pump, false);
  function brass() { return new THREE.MeshStandardMaterial({ color: 0xc89b3c, metalness: 1, roughness: 0.3 }); }

  // ---------- спиральный корпус ----------
  const VX = -0.58; // ось корпуса по X
  const volute = new THREE.Group(); volute.position.set(VX, AY, 0); pump.add(volute);
  const sh = 0.115; // полуширина сечения
  const steps = 160, ring = 48;
  const pos = [], idx = [], uvs = [];
  // θ=0 — верх (направление +Y), идём по часовой, виток заканчивается наверху
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, th = t * Math.PI * 2;
    const rin = 0.27, rout = 0.34 + 0.2 * t;
    const rc = (rin + rout) / 2, a = (rout - rin) / 2;
    for (let j = 0; j <= ring; j++) {
      const ph = (j / ring) * Math.PI * 2;
      const r = rc + a * Math.cos(ph);
      const xa = sh * Math.sin(ph) * (0.85 + 0.15 * t);
      pos.push(xa, r * Math.cos(th), r * Math.sin(th)); uvs.push(t * 6, j / ring * 2);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < ring; j++) {
    const a = i * (ring + 1) + j, b = a + ring + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); vg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); vg.setIndex(idx); vg.computeVertexNormals();
  const scroll = new THREE.Mesh(vg, paint); scroll.castShadow = scroll.receiveShadow = true; volute.add(scroll);
  // центральная часть корпуса и крышка
  add(cylX(0.3, 0.3, 0.2), paint, 0, 0, 0, volute);
  add(cylX(0.33, 0.33, 0.04), cast, 0.13, 0, 0, volute);
  add(cylX(0.305, 0.29, 0.05), cast, -0.12, 0, 0, volute);
  // болты крышки корпуса
  const cb = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 6), machined, 10); cb.castShadow = true;
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; dm.position.set(-0.155, AY + Math.cos(a) * 0.26, Math.sin(a) * 0.26); dm.rotation.set(0, 0, Math.PI / 2); dm.scale.set(1, 1, 1); dm.updateMatrix(); cb.setMatrixAt(i, dm.matrix); }
  pump.add(cb); cb.position.set(VX - (-0.0), 0, 0); cb.position.set(VX + 0.0, 0, 0);
  // всасывающий патрубок
  const SX = VX - 0.12;
  add(cylX(0.15, 0.2, 0.22), paint, SX - 0.11, 0, 0, volute).position.x = -0.22;
  add(cylX(0.15, 0.15, 0.1), paint, -0.38, 0, 0, volute);

  // ---------- нагнетательный патрубок (вверх) ----------
  const DY = 0.0; // от верха корпуса
  const noz = new THREE.Group(); noz.position.set(VX, AY, 0); pump.add(noz);
  add(cylY(0.15, 0.14, 0.34), paint, 0, 0.55, 0, noz);
  add(cylY(0.2, 0.2, 0.05), cast, 0, 0.72, 0, noz);
  // фланцы
  // фланец: фаски, привалочный бурт, ступица, прокладки, шпильки с шайбами и гайками
  const flProfile = (R, rp) => [[rp, -0.052], [rp + 0.02, -0.052], [rp * 1.55, -0.03], [R * 0.82, -0.027], [R * 0.82, -0.032], [R, -0.025], [R, 0.0], [R, 0.025], [R * 0.82, 0.032], [R * 0.82, 0.027], [rp * 1.55, 0.03], [rp + 0.02, 0.052], [rp, 0.052]].map(q => new THREE.Vector2(q[0], q[1]));
  const nutGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.02, 6), washGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.004, 20), studGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 0.1, 10);
  function buildFlange(parent, axis, c, R = 0.21, n = 8, rp = 0.135) {
    const fl = new THREE.Mesh(new THREE.LatheGeometry(flProfile(R, rp), 72), machined); fl.castShadow = fl.receiveShadow = true;
    const inst = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; return m; };
    const studs = inst(studGeo, zinc), n1 = inst(nutGeo, zinc), n2 = inst(nutGeo, zinc), w1 = inst(washGeo, machined), w2 = inst(washGeo, machined);
    const g1 = new THREE.Mesh(new THREE.TorusGeometry(R * 0.8, 0.006, 8, 64), gasketMat), g2 = g1.clone();
    const grp = new THREE.Group(); parent.add(grp);
    grp.add(fl);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2, rr = R - 0.034, px = Math.cos(a) * rr, pz = Math.sin(a) * rr;
      const put = (mesh, off) => { dm.position.set(px, off, pz); dm.rotation.set(0, i * 0.5, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); mesh.setMatrixAt(i, dm.matrix); };
      put(studs, 0); put(n1, 0.062); put(n2, -0.062); put(w1, 0.049); put(w2, -0.049);
    }
    [studs, n1, n2, w1, w2].forEach(m => grp.add(m));
    g1.rotation.x = g2.rotation.x = Math.PI / 2; g1.position.y = 0.056; g2.position.y = -0.056; g1.scale.z = g2.scale.z = 1.0;
    // прокладка — плоское кольцо
    for (const g of [g1, g2]) { g.geometry = new THREE.RingGeometry(rp + 0.01, R * 0.8, 64); g.material = gasketMat; g.rotation.x = -Math.PI / 2; g.material.side = THREE.DoubleSide; }
    grp.add(g1); grp.add(g2);
    if (axis === 'y') grp.position.set(0, c, 0); else { grp.rotation.z = Math.PI / 2; grp.position.set(c, 0, 0); }
    return grp;
  }
  const flangeY = (parent, y, r, n) => buildFlange(parent, 'y', y, r, n);
  const flangeX = (parent, x, r, n) => buildFlange(parent, 'x', x, r, n);
  flangeY(noz, 0.745);
  // прозрачная вставка (смотровая) и труба вверх с отводом
  add(cylY(0.135, 0.135, 0.5), glass, 0, 1.02, 0, noz, false);
  flangeY(noz, 1.29);
  add(cylY(0.135, 0.135, 0.3), steel, 0, 1.46, 0, noz);
  // колено на -Z и труба
  const elbow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.135, 28, 40, Math.PI / 2), steel); elbow.castShadow = true;
  elbow.rotation.set(0, Math.PI / 2, 0); elbow.position.set(0, 1.61, -0.0);
  elbow.geometry.rotateZ(0); noz.add(elbow);
  elbow.position.set(0, 1.61, 0); elbow.rotation.set(0, 0, 0); elbow.rotation.y = Math.PI; elbow.position.set(0, 1.61, 0.0);
  // упрощение: за отводом идёт горизонтальная труба вправо (вдоль +X от патрубка)
  noz.remove(elbow);
  const elbow2 = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.135, 28, 40, Math.PI / 2), steel); elbow2.castShadow = true;
  elbow2.position.set(0.2, 1.61, 0); elbow2.rotation.set(0, 0, Math.PI / 2); noz.add(elbow2);
  add(cylX(0.135, 0.135, 0.5), steel, 0.2 + 0.2 + 0.25, 1.81, 0, noz);
  flangeX(noz, 0.2 + 0.2 + 0.52, 0.21);

  // ---------- всасывающая труба ----------
  const suc = new THREE.Group(); suc.position.set(VX, AY, 0); pump.add(suc);
  flangeX(suc, -0.5, 0.25, 8);
  add(cylX(0.15, 0.15, 0.52), glass, -0.79, 0, 0, suc, false);
  flangeX(suc, -1.07, 0.25, 8);
  add(cylX(0.15, 0.15, 0.4), steel, -1.3, 0, 0, suc);
  flangeX(suc, -1.52, 0.25, 8);
  // подставка под всасывающий патрубок
  add(new RoundedBoxGeometry(0.1, 0.38, 0.3, 2, 0.015), paintDark, VX - 0.78, 0.31, 0);

  // ---------- манометр на нагнетании ----------
  const gaugeGrp = new THREE.Group(); gaugeGrp.position.set(VX, AY + 0.52, 0.14); pump.add(gaugeGrp);
  add(cylX(0.012, 0.012, 0.12), steel, 0.0, 0, 0, gaugeGrp).rotation.set(Math.PI / 2, 0, 0);
  gaugeGrp.children[0].rotation.set(Math.PI / 2, 0, 0); gaugeGrp.children[0].geometry = new THREE.CylinderGeometry(0.013, 0.013, 0.1, 12); gaugeGrp.children[0].position.z = 0.05;
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 6), zinc, 0, 0, 0.012, gaugeGrp).rotation.x = Math.PI / 2;
  const gc2 = document.createElement('canvas'); gc2.width = gc2.height = 512; const g2 = gc2.getContext('2d');
  g2.fillStyle = '#f4f4ef'; g2.beginPath(); g2.arc(256, 256, 256, 0, 7); g2.fill();
  g2.strokeStyle = '#d33'; g2.lineWidth = 14; g2.beginPath(); g2.arc(256, 256, 218, Math.PI * (0.75 + 1.5 * 0.8), Math.PI * 2.25); g2.stroke();
  g2.fillStyle = g2.strokeStyle = '#1c1c1c';
  for (let i = 0; i <= 50; i++) { const a = Math.PI * (0.75 + 1.5 * i / 50), L = i % 5 === 0 ? 34 : 16; g2.lineWidth = i % 5 === 0 ? 5 : 2.5;
    g2.beginPath(); g2.moveTo(256 + Math.cos(a) * 196, 256 + Math.sin(a) * 196); g2.lineTo(256 + Math.cos(a) * (196 - L), 256 + Math.sin(a) * (196 - L)); g2.stroke(); }
  g2.font = '700 36px sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
  for (let i = 0; i <= 10; i += 2) { const a = Math.PI * (0.75 + 1.5 * i / 10); g2.fillText(String(i), 256 + Math.cos(a) * 138, 256 + Math.sin(a) * 138); }
  g2.font = '600 30px sans-serif'; g2.fillText('bar', 256, 340); g2.font = '700 26px sans-serif'; g2.fillText('ALAR', 256, 190);
  const dial = new THREE.CanvasTexture(gc2); dial.colorSpace = THREE.SRGBColorSpace; dial.anisotropy = 8;
  const gb = new THREE.Group(); gb.position.z = 0.115; gaugeGrp.add(gb);
  add(new THREE.CylinderGeometry(0.058, 0.06, 0.045, 48), machined, 0, 0, 0, gb).rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.05, 48), new THREE.MeshStandardMaterial({ map: dial, roughness: 0.6 })); face.position.z = 0.0232; gb.add(face);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.052, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1 })); lens.position.z = 0.032; gb.add(lens);
  const needle = new THREE.Group(); needle.position.z = 0.027; gb.add(needle);
  const nd = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.044, 0.001), new THREE.MeshBasicMaterial({ color: 0xcc2222 })); nd.position.y = 0.014; needle.add(nd);
  add(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 16), blackSteel, 0, 0, 0.001, needle, false).rotation.x = Math.PI / 2;

  // ---------- кабель питания ----------
  add(new THREE.CylinderGeometry(0.03, 0.026, 0.05, 20), blackSteel, 1.05, AY + 0.35, 0.16).rotation.x = Math.PI / 2;
  // ---------- сварные швы и контактные тени ----------
  for (const [cx, cz, w, d, y] of [[0.9, 0, 0.5, 0.5, 0.153], [-0.6, 0, 0.4, 0.46, 0.153]]) {
    for (const sgn of [-1, 1]) {
      add(new THREE.BoxGeometry(w + 0.02, 0.012, 0.012), weldMat, cx - 0.2 + 0.2, y, sgn * (d / 2 + 0.004), pump, false);
      add(new THREE.BoxGeometry(0.012, 0.012, d + 0.02), weldMat, cx + sgn * (w / 2 + 0.004), y, 0, pump, false);
    }
  }
  const ac = document.createElement('canvas'); ac.width = ac.height = 256; const ag = ac.getContext('2d');
  const ar = ag.createRadialGradient(128, 128, 10, 128, 128, 128); ar.addColorStop(0, 'rgba(0,0,0,0.65)'); ar.addColorStop(0.6, 'rgba(0,0,0,0.25)'); ar.addColorStop(1, 'rgba(0,0,0,0)');
  ag.fillStyle = ar; ag.fillRect(0, 0, 256, 256);
  const aoMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ac), transparent: true, depthWrite: false });
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), aoMat); ao.rotation.x = -Math.PI / 2; ao.scale.set(4.6, 1.7, 1); ao.position.set(0.15, 0.004, 0); pump.add(ao);

  // болты: применить
  hexMesh.count = hi; hexMesh.instanceMatrix.needsUpdate = true; pump.add(hexMesh);

  // ---------- поток воды (частицы внутри прозрачных вставок) ----------
  const NP = LOW ? 36 : 150;
  // пузырьки воздуха: мелкие, прозрачные, с бликами
  const partGeo = new THREE.SphereGeometry(1, 14, 14);
  const partMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.0, metalness: 0, transparent: true, opacity: 0.38, clearcoat: 1, clearcoatRoughness: 0, ior: 1.0, envMapIntensity: 2.2 });
  const parts = new THREE.InstancedMesh(partGeo, partMat, NP); parts.renderOrder = 3; pump.add(parts);
  const pdata = Array.from({ length: NP }, (_, i) => ({ s: i % 2, t: Math.random(), r: Math.sqrt(Math.random()) * 0.105, a: Math.random() * 6.283, v: 0.32 + Math.random() * 0.22, sz: 0.004 + Math.pow(Math.random(), 3) * 0.014, w: Math.random() * 6.283 }));
  // вода: преломление (transmission), цвет поглощения и бегущая рябь по нормали
  const ripple = noiseTex(256, 48, 1.4); ripple.repeat.set(2, 1); ripple.colorSpace = THREE.NoColorSpace;
  const water = LOW ? new THREE.MeshStandardMaterial({ color: 0x4fb4de, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.45, envMapIntensity: 1.4 }) : new THREE.MeshPhysicalMaterial({ color: 0xd7f1fb, roughness: 0.03, metalness: 0, transmission: 1, thickness: 0.28, ior: 1.333,
    attenuationColor: new THREE.Color(0x2f9fd0), attenuationDistance: 0.35, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 1.6 });
  const wH = add(cylX(0.126, 0.126, 0.5), water, VX - 0.79, AY, 0, pump, false); wH.renderOrder = 1;
  const wV = add(cylY(0.126, 0.126, 0.48), water, VX, AY + 1.02, 0, pump, false); wV.renderOrder = 1;
  const rippleH = ripple.clone(); rippleH.needsUpdate = true; 

  // ---------- пол ----------
  const floorMat = new THREE.ShadowMaterial({ opacity: 0.42 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const gc = document.createElement('canvas'); gc.width = gc.height = 512; const gg = gc.getContext('2d');
  const rg = gg.createRadialGradient(256, 256, 20, 256, 256, 256); rg.addColorStop(0, 'rgba(60,180,255,0.30)'); rg.addColorStop(0.55, 'rgba(30,120,200,0.10)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  gg.fillStyle = rg; gg.fillRect(0, 0, 512, 512);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.002; scene.add(glow);

  pump.position.x = -0.2;


  // ---------- робот Алари подключает насос к питанию ----------
  // Лёгкий робот из примитивов (≈10 тыс. треугольников, без внешних файлов): подходит к колонке питания, вставляет вилку,
  // насос раскручивается, течёт вода. Дальше робот машет рукой и остаётся стоять. Кабель живой: тянется за рукой.
  const NYH = canvas.dataset.ny === '1';
  const FIX = parseFloat(new URLSearchParams(location.search).get('t3d'));
  const navy = new THREE.MeshPhysicalMaterial({ color: 0x0f4a96, roughness: 0.3, metalness: 0.2, clearcoat: 0.85, clearcoatRoughness: 0.18 });
  const navyD = new THREE.MeshPhysicalMaterial({ color: 0x0a2c5c, roughness: 0.35, metalness: 0.3, clearcoat: 0.6 });
  const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xf1f5fa, roughness: 0.3, metalness: 0.05, clearcoat: 0.7 });
  const jointM = new THREE.MeshStandardMaterial({ color: 0x1a2430, roughness: 0.45, metalness: 0.7 });
  const glowM = new THREE.MeshStandardMaterial({ color: 0x06202c, emissive: 0x3fdcff, emissiveIntensity: 1.8 });
  function faceTex(kind) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d');
    g.fillStyle = '#02070d'; g.fillRect(0, 0, 256, 160);
    g.strokeStyle = g.fillStyle = '#5fe6ff'; g.lineCap = 'round'; g.shadowColor = '#3fdcff'; g.shadowBlur = 14;
    if (kind === 'joy') {
      g.lineWidth = 12; for (const x of [78, 178]) { g.beginPath(); g.arc(x, 74, 22, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      g.beginPath(); g.moveTo(88, 108); g.quadraticCurveTo(128, 154, 168, 108); g.closePath(); g.fill();
    } else {
      for (const x of [78, 178]) { g.beginPath(); g.roundRect ? g.roundRect(x - 17, 44, 34, 46, 14) : g.rect(x - 17, 44, 34, 46); g.fill(); }
      g.lineWidth = 9; g.beginPath(); g.moveTo(98, 116); g.quadraticCurveTo(128, 138, 158, 116); g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const faceSmile = faceTex('smile'), faceJoy = faceTex('joy');
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: faceSmile, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.3 });
  const chestTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#0a1722'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#e8f3fb'; g.font = '800 46px sans-serif'; g.textAlign = 'center'; g.fillText('ALAR', 128, 54);
    g.font = '600 15px sans-serif'; g.fillText('SOLUTIONS', 128, 80); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

  const robot = new THREE.Group(); scene.add(robot);
  const RB = new THREE.Group(); robot.add(RB);
  const mk = (geo, mat, x, y, z, par, sh = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; par.add(m); return m; };
  function legBuild(x) {
    const hip = new THREE.Group(); hip.position.set(x, 0.43, 0); robot.add(hip);
    mk(new THREE.CylinderGeometry(0.05, 0.045, 0.19, 14), ceramic, 0, -0.095, 0, hip);
    mk(new THREE.SphereGeometry(0.052, 14, 12), jointM, 0, 0, 0, hip);
    const knee = new THREE.Group(); knee.position.y = -0.19; hip.add(knee);
    mk(new THREE.SphereGeometry(0.044, 14, 12), jointM, 0, 0, 0, knee);
    mk(new THREE.CylinderGeometry(0.042, 0.04, 0.17, 14), navy, 0, -0.095, 0, knee);
    mk(new RoundedBoxGeometry(0.15, 0.075, 0.26, 3, 0.03), navyD, 0, -0.205, 0.04, knee);
    mk(new RoundedBoxGeometry(0.155, 0.014, 0.265, 2, 0.006), glowM, 0, -0.238, 0.04, knee, false);
    return { hip, knee };
  }
  const legL = legBuild(-0.095), legR = legBuild(0.095);
  mk(new RoundedBoxGeometry(0.27, 0.1, 0.19, 3, 0.03), jointM, 0, 0.47, 0, RB);
  mk(new RoundedBoxGeometry(0.36, 0.3, 0.23, 5, 0.06), navy, 0, 0.67, 0, RB);
  mk(new RoundedBoxGeometry(0.2, 0.075, 0.012, 2, 0.004), new THREE.MeshStandardMaterial({ map: chestTex, roughness: 0.4, metalness: 0.2 }), 0, 0.71, 0.121, RB, false);
  mk(new THREE.BoxGeometry(0.3, 0.012, 0.01), glowM, 0, 0.58, 0.116, RB, false);
  mk(new THREE.CylinderGeometry(0.04, 0.05, 0.07, 14), jointM, 0, 0.86, 0, RB);
  for (const sx of [-1, 1]) mk(new THREE.SphereGeometry(0.08, 18, 14), ceramic, sx * 0.235, 0.78, 0, RB);
  const head = new THREE.Group(); head.position.y = 1.0; RB.add(head);
  mk(new RoundedBoxGeometry(0.36, 0.26, 0.25, 5, 0.07), navy, 0, 0, 0, head);
  mk(new RoundedBoxGeometry(0.31, 0.2, 0.012, 2, 0.012), jointM, 0, 0, 0.123, head, false);
  const rscr = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.18), faceMat); rscr.position.z = 0.1305; head.add(rscr);
  for (const sx of [-1, 1]) { const ear = mk(new THREE.CylinderGeometry(0.072, 0.072, 0.045, 24), ceramic, sx * 0.2, 0, 0, head); ear.rotation.z = Math.PI / 2;
    const ring = mk(new THREE.TorusGeometry(0.05, 0.007, 8, 24), glowM, sx * 0.226, 0, 0, head, false); ring.rotation.y = Math.PI / 2; }
  mk(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8), jointM, 0, 0.15, 0, head, false);
  mk(new THREE.SphereGeometry(0.022, 12, 10), glowM, 0, 0.18, 0, head, false);
  if (NYH) {   // новогодняя шапка
    const hat = new THREE.Group(); hat.position.set(0.02, 0.12, -0.01); hat.rotation.z = -0.18; head.add(hat);
    const red = new THREE.MeshStandardMaterial({ color: 0xd62839, roughness: 0.6 }), wh = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    mk(new THREE.ConeGeometry(0.15, 0.3, 24, 1, true), red, 0, 0.16, 0, hat).rotation.z = 0.12;
    mk(new THREE.TorusGeometry(0.15, 0.04, 10, 28), wh, 0, 0.0, 0, hat).rotation.x = Math.PI / 2;
    mk(new THREE.SphereGeometry(0.045, 12, 10), wh, 0.04, 0.32, 0, hat);
  }
  const L1 = 0.17, L2 = 0.21;
  function armBuild(sx) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.235, 0.78, 0); RB.add(sh);
    mk(new THREE.CylinderGeometry(0.036, 0.034, L1, 14), navy, 0, -L1 / 2, 0, sh);
    const el = new THREE.Group(); el.position.y = -L1; sh.add(el);
    mk(new THREE.SphereGeometry(0.042, 14, 12), jointM, 0, 0, 0, el);
    mk(new THREE.CylinderGeometry(0.034, 0.03, 0.17, 14), ceramic, 0, -0.095, 0, el);
    mk(new THREE.SphereGeometry(0.044, 14, 12), jointM, 0, -0.19, 0, el);
    for (const dz of [-1, 1]) mk(new RoundedBoxGeometry(0.03, 0.05, 0.022, 2, 0.008), navyD, 0, -0.235, dz * 0.022, el);
    const tip = new THREE.Object3D(); tip.position.y = -0.2; el.add(tip);
    return { sh, el, tip, sx };
  }
  const armP = armBuild(-1), armF = armBuild(1);   // armP — рабочая рука (со стороны камеры), armF — свободная
  const DOWN = new THREE.Vector3(0, -1, 0), q1 = new THREE.Quaternion();
  function ik(arm, Tw) {
    const T = RB.worldToLocal(Tw.clone()), S = arm.sh.position;
    const v = T.clone().sub(S); let d = Math.max(0.1, Math.min(v.length(), L1 + L2 - 0.004)); const dir = v.normalize();
    const al = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const pole = new THREE.Vector3(arm.sx * 0.8, -1, -0.3).normalize();
    const perp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const u = dir.clone().multiplyScalar(Math.cos(al)).add(perp.multiplyScalar(Math.sin(al)));
    const elb = S.clone().add(u.clone().multiplyScalar(L1));
    const f = T.sub(elb).normalize();
    q1.setFromUnitVectors(DOWN, u); arm.sh.quaternion.copy(q1);
    arm.el.quaternion.setFromUnitVectors(DOWN, f.applyQuaternion(q1.clone().invert()));
  }

  // колонка питания
  const XP = 1.15, ZP = 1.1, YS = 0.56, XF = XP - 0.125;   // XF — лицевая плоскость розетки
  const ped = new THREE.Group(); ped.position.set(XP, 0, ZP); scene.add(ped);
  mk(new RoundedBoxGeometry(0.4, 0.04, 0.4, 2, 0.01), jointM, 0, 0.02, 0, ped);
  mk(new RoundedBoxGeometry(0.25, 0.74, 0.25, 3, 0.02), paintDark, 0, 0.4, 0, ped);
  mk(new RoundedBoxGeometry(0.27, 0.09, 0.27, 3, 0.02), guard, 0, 0.78, 0, ped);
  const sock = mk(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 28), blackSteel, -0.122, YS, 0, ped, false); sock.rotation.z = Math.PI / 2;
  for (const dz of [-1, 1]) mk(new THREE.BoxGeometry(0.012, 0.012, 0.02), machined, -0.141, YS, dz * 0.014, ped, false);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x200808, emissive: 0xff2a2a, emissiveIntensity: 1.6 });
  mk(new THREE.SphereGeometry(0.02, 14, 10), lampMat, -0.1, 0.7, 0.13 - 0.0, ped, false).position.set(-0.126, 0.68, 0);
  const warn = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#ffcf1a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#111'; g.beginPath(); g.moveTo(74, 14); g.lineTo(38, 70); g.lineTo(62, 70); g.lineTo(52, 114); g.lineTo(92, 54); g.lineTo(68, 54); g.closePath(); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const wp = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshStandardMaterial({ map: warn, roughness: 0.5 })); wp.position.set(-0.1262, 0.34, 0); wp.rotation.y = -Math.PI / 2; ped.add(wp);

  // вилка (в мировых координатах, зубцы смотрят в +X)
  const plug = new THREE.Group(); scene.add(plug);
  mk(new RoundedBoxGeometry(0.075, 0.052, 0.05, 2, 0.012), guard, 0, 0, 0, plug);
  mk(new THREE.CylinderGeometry(0.02, 0.026, 0.05, 14), rubber, -0.058, 0, 0, plug).rotation.z = Math.PI / 2;
  for (const dz of [-1, 1]) mk(new THREE.CylinderGeometry(0.006, 0.006, 0.045, 8), machined, 0.054, 0, dz * 0.014, plug, false).rotation.z = Math.PI / 2;

  // живой кабель: трубка пересчитывается по точкам (клемма насоса → вилка)
  const CS = 56, CR = 8, cPos = new Float32Array((CS + 1) * (CR + 1) * 3), cNor = new Float32Array((CS + 1) * (CR + 1) * 3), cIdx = [];
  for (let i = 0; i < CS; i++) for (let j = 0; j < CR; j++) { const a = i * (CR + 1) + j, b = a + CR + 1; cIdx.push(a, b, a + 1, b, b + 1, a + 1); }
  const cGeo = new THREE.BufferGeometry(); cGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3)); cGeo.setAttribute('normal', new THREE.BufferAttribute(cNor, 3)); cGeo.setIndex(cIdx);
  const cableMesh = new THREE.Mesh(cGeo, rubber); cableMesh.castShadow = true; cableMesh.frustumCulled = false; scene.add(cableMesh);
  const GL = new THREE.Vector3(1.05 - 0.2, AY + 0.355, 0.2);   // выход кабеля из клеммной коробки (мировые)
  const cT = new THREE.Vector3(), cN = new THREE.Vector3(), cB = new THREE.Vector3(), cUp = new THREE.Vector3(0, 1, 0);
  function cableTo(E) {
    const m1 = new THREE.Vector3(GL.x + 0.03, GL.y - 0.14, GL.z + 0.12);
    const span = E.clone().sub(m1); const fl = (k, off) => new THREE.Vector3(m1.x + span.x * k, 0.02, m1.z + span.z * k + off);
    const dist = Math.hypot(span.x, span.z), slack = Math.max(0, 1.7 - dist) * 0.5;
    const pts = [GL.clone(), new THREE.Vector3(GL.x + 0.015, GL.y - 0.06, GL.z + 0.07), m1, new THREE.Vector3(m1.x + 0.04, 0.2, m1.z + 0.1), fl(0.3, 0.1 + slack * 0.4), fl(0.6, -0.08 - slack * 0.3),
      new THREE.Vector3(E.x - 0.3 * Math.min(1, dist / 1.2) * Math.sign(span.x || 1), Math.max(0.025, E.y * 0.25), E.z), E.clone()];
    const pc = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); const sp = pc.getSpacedPoints(CS);
    for (let i = 0; i <= CS; i++) {
      const p = sp[i], q = sp[Math.min(CS, i + 1)], o = sp[Math.max(0, i - 1)];
      cT.copy(q).sub(o).normalize(); cN.crossVectors(cT, cUp); if (cN.lengthSq() < 1e-6) cN.set(1, 0, 0); cN.normalize(); cB.crossVectors(cT, cN).normalize();
      for (let j = 0; j <= CR; j++) {
        const a = (j / CR) * Math.PI * 2, nx = Math.cos(a), ny = Math.sin(a), k = (i * (CR + 1) + j) * 3;
        const ox = cN.x * nx + cB.x * ny, oy = cN.y * nx + cB.y * ny, oz = cN.z * nx + cB.z * ny;
        cPos[k] = p.x + ox * 0.014; cPos[k + 1] = p.y + oy * 0.014; cPos[k + 2] = p.z + oz * 0.014; cNor[k] = ox; cNor[k + 1] = oy; cNor[k + 2] = oz;
      }
    }
    cGeo.attributes.position.needsUpdate = true; cGeo.attributes.normal.needsUpdate = true; cGeo.computeBoundingSphere();
  }
  // искры при включении
  const NS = 18, sparkMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 6), new THREE.MeshBasicMaterial({ color: 0xbff4ff }), NS); sparkMesh.frustumCulled = false; scene.add(sparkMesh);
  const spark = Array.from({ length: NS }, () => ({ v: new THREE.Vector3(), s: 0 }));
  const flash = new THREE.PointLight(0x8fe8ff, 0, 2.2, 2); flash.position.set(XF - 0.05, YS, ZP); scene.add(flash);

  // хронометраж (секунды)
  const T0 = 0.7, TWALK = 4.4, XS = -2.1, XE = 0.7, ZR = 0.9;
  const TR0 = T0 + TWALK + 0.3, TR1 = TR0 + 1.0, TIN = TR1 + 0.55, TRET = TIN + 0.25, TTURN = TRET + 0.9, TWAVE = TTURN + 0.9, TEND = TWAVE + 3.2;
  let power = 0, sparked = false, seq = isFinite(FIX) ? FIX : (reduce ? 99 : 0);
  const sm = (a, b, x) => { const u = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const carryW = new THREE.Vector3(), reachPre = new THREE.Vector3(XF - 0.2, YS, ZP), reachEnd = new THREE.Vector3(XF - 0.075, YS, ZP), tipW = new THREE.Vector3(), plugC = new THREE.Vector3(), E = new THREE.Vector3();
  var garlandFn = null, puffFn = null, fireFn = null;
  function applySeq(ts, dt) {
    const walkU = sm(T0, T0 + TWALK, ts), walking = ts > T0 && ts < T0 + TWALK;
    const faceCam = sm(TTURN, TTURN + 0.9, ts);
    robot.position.set(THREE.MathUtils.lerp(XS, XE, walkU), 0, ZR);
    // к зрителю: после включения робот всегда поворачивается лицом к камере (камера медленно облетает вокруг)
    let toCam = Math.atan2(camera.position.x - robot.position.x, camera.position.z - robot.position.z);
    const away = Math.PI / 2; let dy = toCam - away; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    robot.rotation.y = away + dy * faceCam;
    const ph = (ts - T0) * 6.2;
    if (walking) {
      const c = Math.cos(ph), s = Math.sin(ph);
      legL.hip.rotation.x = -0.5 * s; legR.hip.rotation.x = 0.5 * s; legL.knee.rotation.x = 0.6 * Math.max(0, c); legR.knee.rotation.x = 0.6 * Math.max(0, -c);
      RB.position.y = 0.018 * Math.abs(c); armF.sh.rotation.set(0.5 * s, 0, 0.05); armF.el.rotation.set(-0.35, 0, 0);
    } else {
      for (const l of [legL, legR]) { l.hip.rotation.x *= 0.85; l.knee.rotation.x *= 0.85; }
      RB.position.y = 0.006 * Math.sin(ts * 2.2);
      const wv = sm(TWAVE, TWAVE + 0.4, ts) * (1 - sm(TEND, TEND + 0.4, ts));
      const hold = sm(TEND, TEND + 0.5, ts) * (NYH ? 1 : 0);
      armF.sh.rotation.set(0, 0, wv * (2.3 + 0.35 * Math.sin(ts * 9)) + (1 - wv) * (0.06 + hold * 2.35)); armF.el.rotation.set(0, 0, wv * (0.6 + 0.4 * Math.sin(ts * 9 + 1)) + hold * 0.25);
    }
    robot.updateMatrixWorld(true);
    // рабочая рука: несёт вилку → тянется к розетке → вставляет → опускается
    const carryL = new THREE.Vector3(-0.2, 0.6, 0.27); robot.localToWorld(carryW.copy(carryL));
    const reachU = sm(TR0, TR1, ts), insU = sm(TR1, TIN, ts), retU = sm(TRET, TRET + 0.8, ts);
    if (ts < TIN) { const goal = reachPre.clone().lerp(reachEnd, insU); tipW.copy(carryW).lerp(goal, reachU); ik(armP, tipW); }
    else { const down = new THREE.Vector3(-0.2, 0.5, 0.06); const rw = robot.localToWorld(down); tipW.copy(reachEnd).lerp(rw, retU); ik(armP, tipW); tipW.copy(reachEnd); }
    head.rotation.y = 0.12 * Math.sin(ts * 1.3) * sm(TWAVE, TWAVE + 1, ts);
    const joy = ts > TIN + 0.1; if (faceMat.emissiveMap !== (joy ? faceJoy : faceSmile)) { faceMat.emissiveMap = joy ? faceJoy : faceSmile; faceMat.needsUpdate = true; }
    // вилка и кабель
    if (ts < TIN) { armP.tip.getWorldPosition(plugC); if (insU > 0 || reachU > 0.99) plugC.copy(tipW); } else plugC.copy(reachEnd);
    plug.position.copy(plugC); E.copy(plugC); E.x -= 0.085; cableTo(E);
    // включение
    if (ts >= TIN && !sparked) { sparked = true; spark.forEach((p, i) => { const a = Math.random() * 6.283, b = Math.random() * 1.2; p.v.set(-0.5 - Math.random() * 1.2, 0.3 + Math.random() * 1.3, Math.cos(a) * 0.9 * b); p.s = 0.5 + Math.random() * 0.3; p.p = new THREE.Vector3(XF - 0.02, YS, ZP + Math.sin(a) * 0.01); }); }
    if (ts < TIN && sparked) { sparked = false; }
    power = sm(TIN, TIN + 2.4, ts); lampMat.emissive.setHex(ts >= TIN ? 0x2dff8a : 0xff2a2a);
    const ft = ts - TIN; flash.intensity = ft > 0 && ft < 0.5 ? 7 * (1 - ft / 0.5) * (0.6 + 0.4 * Math.random()) : 0;
    for (let i = 0; i < NS; i++) {
      const p = spark[i]; if (!p.p || ft < 0 || p.s <= 0) { dm.scale.setScalar(0.0001); dm.position.set(0, -5, 0); dm.updateMatrix(); sparkMesh.setMatrixAt(i, dm.matrix); continue; }
      if (dt) { p.v.y -= 4 * dt; p.p.addScaledVector(p.v, dt); p.s -= dt * 1.2; }
      if (isFinite(FIX)) { const t2 = Math.min(ft, 0.6); p.p.set(XF - 0.02, YS, ZP).addScaledVector(p.v, t2).add(new THREE.Vector3(0, -2 * t2 * t2, 0)); p.s = 0.5 - ft; }
      dm.position.copy(p.p); dm.rotation.set(0, 0, 0); dm.scale.setScalar(Math.max(0.0001, 0.008 * Math.min(1, p.s * 3))); dm.updateMatrix(); sparkMesh.setMatrixAt(i, dm.matrix);
    }
    sparkMesh.instanceMatrix.needsUpdate = true;
    if (garlandFn) garlandFn(ts - TIN);
    if (puffFn) puffFn(walking, ph, dt);
    if (fireFn) fireFn(ts, dt);
  }
  window.__alarPump = { seek: v => { seq = v; }, sim: (a, b, d) => { for (let x = a; x <= b; x += d) applySeq(x, d); seq = b; } };
  applySeq(seq, 0);


  // ---------- снег (новогодний сезон): на насосе и на роботе ----------
  let pumpSnow = [];
  const snowGeo = new THREE.SphereGeometry(1, 18, 12);
  { const pa = snowGeo.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const n = 1 + 0.12 * Math.sin(x * 9 + z * 5) * Math.cos(z * 8 - x * 3); pa.setXYZ(i, x * n, y < 0 ? y * 0.3 : y * (0.8 + 0.2 * n), z * n); } snowGeo.computeVertexNormals(); }
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.92, metalness: 0, emissive: 0x1a2a3a, emissiveIntensity: 0.6 });
  const snow = (par, x, y, z, sx, sy, sz, ry = 0) => { const m = new THREE.Mesh(snowGeo, snowMat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = ry; m.castShadow = false; par.add(m); return m; };
  if (NYH) {
    // насос
    snow(pump, 0.78, AY + MR - 0.005, 0.0, 0.2, 0.05, 0.13); snow(pump, 1.3, AY + MR - 0.005, 0.0, 0.17, 0.045, 0.11); snow(pump, 1.05, AY + MR + 0.145, 0, 0.17, 0.04, 0.14);
    snow(pump, 0.95, AY + MR - 0.04, 0.2, 0.28, 0.03, 0.06); snow(pump, 1.25, AY + MR - 0.04, -0.2, 0.2, 0.03, 0.05);
    snow(pump, VX + 0.03, AY + 0.34, 0.0, 0.2, 0.05, 0.2); snow(pump, VX + 0.05, AY + 0.3, 0.2, 0.12, 0.03, 0.07);
    snow(pump, VX, AY + 0.745, 0, 0.2, 0.03, 0.2);
    snow(pump, VX - 1.15, AY + 0.14, 0.0, 0.3, 0.035, 0.1); snow(pump, VX - 0.55, AY + 0.14, 0.02, 0.12, 0.03, 0.09);
    for (const [x, z, w] of [[-0.6, 0.2, 0.18], [0.15, 0.3, 0.22], [0.9, -0.22, 0.2], [1.5, 0.15, 0.16], [-0.05, -0.28, 0.14], [1.35, 0.3, 0.14]]) snow(pump, x, 0.172, z, w, 0.028, 0.06);
    snow(pump, 0.2, AY + 0.2, 0, 0.2, 0.025, 0.05);
    pumpSnow = pump.children.filter(c => c.geometry === snowGeo).map(m => ({ m, b: m.scale.clone(), y0: m.position.y }));   // тает от тепла насоса
    // робот
    for (const sx of [-1, 1]) snow(RB, sx * 0.235, 0.862, 0, 0.088, 0.034, 0.088);
    snow(RB, 0, 0.828, 0, 0.17, 0.028, 0.1);
    for (const sx of [-1, 1]) snow(head, sx * 0.2, 0.067, 0, 0.05, 0.016, 0.05);
    snow(head, -0.12, 0.13, 0, 0.07, 0.025, 0.1); snow(head, 0.1, 0.13, 0.02, 0.06, 0.02, 0.08);
    snow(head, 0.1, 0.205, 0.0, 0.07, 0.03, 0.07);   // на шапке
    snow(head, -0.1, 0.2, 0.0, 0.05, 0.022, 0.06);

    // сугробы под ногами: дорожка, по которой идёт робот, и снег у колонки питания
    {
      // ровный слой снега: мягкие неровные края, пологие волны, мелкая зернистость и искорки
      const W = 3.4, D = 0.8, gc3 = document.createElement('canvas'); gc3.width = 512; gc3.height = 128; const q = gc3.getContext('2d');
      const img = q.createImageData(512, 128); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const ph = Array.from({ length: 6 }, () => rnd() * 6.28);
      for (let y = 0; y < 128; y++) for (let x = 0; x < 512; x++) {
        const u = x / 511, v = y / 127, ex = Math.min(u, 1 - u) * W, ez = Math.min(v, 1 - v) * D;
        const edge = 0.10 + 0.07 * Math.sin(u * 23 + ph[0]) + 0.05 * Math.sin(u * 57 + ph[1]) + 0.035 * Math.sin(v * 31 + u * 9 + ph[2]);
        const d = Math.min(ex * 1.2, ez) - edge; const al = Math.max(0, Math.min(1, d / 0.12));
        const i = (y * 512 + x) * 4; const n = 235 + rnd() * 20; img.data[i] = n * 0.97; img.data[i + 1] = n * 0.99; img.data[i + 2] = 255; img.data[i + 3] = al * 255;
      }
      q.putImageData(img, 0, 0);
      const gtex = new THREE.CanvasTexture(gc3); gtex.colorSpace = THREE.SRGBColorSpace; gtex.anisotropy = 4;
      const gb = document.createElement('canvas'); gb.width = 256; gb.height = 64; const gq = gb.getContext('2d'); gq.fillStyle = '#808080'; gq.fillRect(0, 0, 256, 64);
      for (let i = 0; i < 2600; i++) { const v = 90 + rnd() * 120; gq.fillStyle = `rgb(${v},${v},${v})`; gq.fillRect(rnd() * 256, rnd() * 64, 1 + rnd() * 2, 1 + rnd() * 1.5); }
      const bump = new THREE.CanvasTexture(gb); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
      const geo = new THREE.PlaneGeometry(W, D, 96, 24); geo.rotateX(-Math.PI / 2);
      const gpa = geo.attributes.position;
      for (let i = 0; i < gpa.count; i++) { const x = gpa.getX(i), z = gpa.getZ(i); const f = Math.max(0, 1 - Math.pow(Math.abs(z) / (D / 2), 2)) * Math.max(0, 1 - Math.pow(Math.abs(x) / (W / 2), 4));
        gpa.setY(i, f * (0.018 + 0.012 * Math.sin(x * 3.1 + 0.7) * Math.cos(z * 5 + x) + 0.006 * Math.sin(x * 9 - z * 7))); }
      geo.computeVertexNormals();
      const gm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: gtex, transparent: true, alphaTest: 0.02, roughness: 0.9, metalness: 0, bumpMap: bump, bumpScale: 0.6, emissive: 0x16222e, emissiveIntensity: 0.6 }));
      gm.position.set(-0.05, 0.004, 0.9); gm.receiveShadow = true; scene.add(gm);
      // искорки на снегу
      const NSP = 70, spp = new Float32Array(NSP * 3); for (let i = 0; i < NSP; i++) { spp[i * 3] = -0.05 + (rnd() - 0.5) * 2.8; spp[i * 3 + 1] = 0.03; spp[i * 3 + 2] = 0.9 + (rnd() - 0.5) * 0.55; }
      const spg = new THREE.BufferGeometry(); spg.setAttribute('position', new THREE.BufferAttribute(spp, 3));
      scene.add(new THREE.Points(spg, new THREE.PointsMaterial({ size: 0.022, color: 0xffffff, transparent: true, opacity: 0.8, sizeAttenuation: true, depthWrite: false })));
    }
    // гирлянда: от колонки питания над мотором и муфтой к вертикальному патрубку; загорается после включения
    // несколько гирлянд: над мотором, по раме, вокруг вертикальной и входной труб и на самом роботе; все загораются волной после включения
    const bulbCol = [0xff3b4e, 0xffc83b, 0x3bff7a, 0x3bb8ff, 0xd23bff];
    const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hg = hc.getContext('2d'); const hr = hg.createRadialGradient(32, 32, 0, 32, 32, 32);
    hr.addColorStop(0, 'rgba(255,255,255,1)'); hr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); hr.addColorStop(1, 'rgba(255,255,255,0)'); hg.fillStyle = hr; hg.fillRect(0, 0, 64, 64);
    const hTex = new THREE.CanvasTexture(hc), wireMat = new THREE.MeshStandardMaterial({ color: 0x14301c, roughness: 0.7 }), garlands = [];
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function makeGarland(parent, pts, nb, delay, bulbR = 0.02, haloS = 0.17, wireR = 0.006) {
      const gc = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(gc, 80, wireR, 5, false), wireMat); parent.add(wire);
      const gpts = gc.getSpacedPoints(nb - 1);
      const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(bulbR, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), nb); bulbs.frustumCulled = false; parent.add(bulbs);
      const hGeo = new THREE.BufferGeometry(), hPos = new Float32Array(nb * 3), hCol = new Float32Array(nb * 3);
      gpts.forEach((v, i) => { hPos.set([v.x, v.y - bulbR * 0.6, v.z], i * 3); dm.position.set(v.x, v.y - bulbR * 0.8, v.z); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); bulbs.setMatrixAt(i, dm.matrix); });
      hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3)); hGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
      const halo = new THREE.Points(hGeo, new THREE.PointsMaterial({ size: haloS, map: hTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); halo.frustumCulled = false; parent.add(halo);
      garlands.push({ bulbs, hGeo, hCol, nb, delay });
    }
    const spiral = (cx, cy0, cy1, cz, rx, rz, turns, n, axis = 'y') => Array.from({ length: n }, (_, i) => { const u = i / (n - 1), a = u * turns * 6.2832;
      return axis === 'y' ? V(cx + Math.cos(a) * rx, cy0 + (cy1 - cy0) * u, cz + Math.sin(a) * rz) : V(cx0 + (cx - cx0) * u, cy0 + Math.cos(a) * rx, cz + Math.sin(a) * rz); });
    let cx0 = 0;
    makeGarland(scene, [V(XP - 0.02, 0.86, ZP - 0.02), V(1.0, 0.72, 0.82), V(0.78, 0.8, 0.5), V(0.45, 1.0, 0.43), V(0.1, 0.9, 0.41), V(-0.25, 0.97, 0.4), V(-0.55, 1.1, 0.3), V(-0.8, 1.2, 0.2), V(-0.98, 1.28, -0.02)], 30, 0);
    if (!LOW) {
      makeGarland(scene, [V(1.55, 0.3, 0.52), V(1.1, 0.23, 0.47), V(0.6, 0.3, 0.45), V(0.1, 0.23, 0.45), V(-0.4, 0.3, 0.45), V(-0.9, 0.23, 0.45), V(-1.4, 0.3, 0.44), V(-1.7, 0.24, 0.4)], 24, 0.35);
      makeGarland(scene, spiral(-0.78, 1.4, 1.95, 0, 0.23, 0.23, 3, 40), 26, 0.7);
      cx0 = -1.75; makeGarland(scene, spiral(-1.15, AY, AY, 0, 0.17, 0.17, 3.2, 40, 'x'), 22, 1.0);
    }
    // на самом роботе: спираль вокруг корпуса и перевязь через грудь
    makeGarland(RB, spiral(0, 0.55, 0.84, 0, 0.215, 0.15, 2.2, 36), 20, 1.3, 0.013, 0.1, 0.004);
    makeGarland(RB, [V(-0.2, 0.84, 0.0), V(-0.1, 0.7, 0.14), V(0.02, 0.66, 0.16), V(0.12, 0.7, 0.14), V(0.2, 0.84, 0.0)], 9, 1.5, 0.013, 0.1, 0.004);

    // салют: робот достаёт ракету-петарду, другой рукой поджигает фитиль зажигалкой, ракета взлетает со шлейфом и взрывается
    {
      const rocketGeo = new THREE.Group();
      // бумажная гильза: красная бумага с золотыми поясками и надписью
      const rcv = document.createElement('canvas'); rcv.width = 256; rcv.height = 128; const rg2 = rcv.getContext('2d');
      rg2.fillStyle = '#c8202f'; rg2.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 700; i++) { rg2.fillStyle = `rgba(${90 + Math.random() * 60},0,0,${Math.random() * 0.18})`; rg2.fillRect(Math.random() * 256, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 2); }
      rg2.fillStyle = '#e8c15a'; rg2.fillRect(0, 10, 256, 9); rg2.fillRect(0, 109, 256, 9); rg2.fillRect(0, 22, 256, 2); rg2.fillRect(0, 104, 256, 2);
      rg2.fillStyle = '#f3dc8e'; rg2.font = '700 40px serif'; rg2.textAlign = 'center'; rg2.fillText('FIRE', 64, 78); rg2.fillText('★ 2027', 192, 78);
      const rtex = new THREE.CanvasTexture(rcv); rtex.colorSpace = THREE.SRGBColorSpace; rtex.anisotropy = 4;
      const rbody = new THREE.MeshStandardMaterial({ map: rtex, roughness: 0.75 }), gold2 = new THREE.MeshStandardMaterial({ color: 0xe8c15a, roughness: 0.35, metalness: 0.6 });
      mk(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 18), rbody, 0, 0.05, 0, rocketGeo, false);
      mk(new THREE.CylinderGeometry(0.0158, 0.0158, 0.006, 18), gold2, 0, 0.002, 0, rocketGeo, false);        // торцевая заглушка
      mk(new THREE.ConeGeometry(0.0155, 0.04, 18), new THREE.MeshStandardMaterial({ color: 0xb01a28, roughness: 0.6 }), 0, 0.12, 0, rocketGeo, false);
      mk(new THREE.CylinderGeometry(0.0032, 0.0032, 0.11, 6), new THREE.MeshStandardMaterial({ color: 0xa8773d, roughness: 0.9 }), 0.012, -0.05, 0, rocketGeo, false);   // деревянная палочка
      const fuseCurve = new THREE.CatmullRomCurve3([V(0, 0.002, 0), V(0.004, -0.012, 0.003), V(0.011, -0.02, 0), V(0.017, -0.026, -0.004)]);
      mk(new THREE.TubeGeometry(fuseCurve, 12, 0.0012, 5, false), new THREE.MeshStandardMaterial({ color: 0x2b2b22, roughness: 0.9 }), 0, 0, 0, rocketGeo, false);   // фитиль
      const spk = mk(new THREE.SphereGeometry(0.007, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false }), 0.017, -0.026, -0.004, rocketGeo, false); spk.visible = false;
      const held = rocketGeo; held.scale.setScalar(1.7); scene.add(held); held.visible = false;
      const flyR = rocketGeo.clone(); scene.add(flyR); flyR.visible = false;
      // зажигалка в другой руке
      const lighter = new THREE.Group(); armP.tip.add(lighter); lighter.position.set(0, 0.0, 0.0); lighter.rotation.x = Math.PI; lighter.scale.setScalar(1.5); lighter.visible = false;
      const chrome = new THREE.MeshStandardMaterial({ color: 0xd9e0e6, metalness: 1, roughness: 0.2 });
      mk(new RoundedBoxGeometry(0.024, 0.04, 0.013, 3, 0.004), chrome, 0, 0.02, 0, lighter, false);                    // корпус
      mk(new RoundedBoxGeometry(0.024, 0.016, 0.013, 3, 0.004), chrome, 0.0, 0.048, 0, lighter, false);               // верх с крышкой
      const lid = mk(new RoundedBoxGeometry(0.024, 0.014, 0.004, 2, 0.002), chrome, 0, 0.058, -0.0085, lighter, false); lid.rotation.x = -1.2;   // откинутая крышка
      mk(new THREE.CylinderGeometry(0.0045, 0.0045, 0.014, 10), new THREE.MeshStandardMaterial({ color: 0x555b61, metalness: 0.8, roughness: 0.4 }), 0.004, 0.054, 0, lighter, false).rotation.z = Math.PI / 2;   // колёсико
      const flame = mk(new THREE.ConeGeometry(0.0085, 0.036, 10), new THREE.MeshBasicMaterial({ color: 0xffa21f, toneMapped: false, transparent: true, opacity: 0.9 }), 0, 0.078, 0, lighter, false);
      const core = mk(new THREE.ConeGeometry(0.0045, 0.02, 8), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, toneMapped: false, transparent: true, opacity: 0.9 }), 0, 0.068, 0, lighter, false);
      flame.userData.core = core;
      const fuseL = new THREE.PointLight(0xffa040, 0, 0.9, 2); scene.add(fuseL);
      const NFS = 16, fsp = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 5, 4), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }), NFS); fsp.frustumCulled = false; scene.add(fsp);
      for (let k = 0; k < NFS; k++) { dm.position.set(0, -5, 0); dm.scale.setScalar(0.0001); dm.rotation.set(0, 0, 0); dm.updateMatrix(); fsp.setMatrixAt(k, dm.matrix); }
      const TRN = 14, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffb84a, toneMapped: false, transparent: true, opacity: 0.85 }), TRN); trail.frustumCulled = false; scene.add(trail);
      const NSM = 10, smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb8bcc4, transparent: true, opacity: 0.28, depthWrite: false }), NSM); smoke.frustumCulled = false; scene.add(smoke);
      for (let k = 0; k < NSM; k++) smoke.setMatrixAt(k, new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001));
      const PAL = [[0xffd34d, 0xffb020, 0xfff2b0], [0xff4a6a, 0xff9ab0, 0xffd34d], [0x3bd8ff, 0x7dffb0, 0xffffff]];
      const NPB = 44, NB3 = 3, burst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), NPB * NB3); burst.frustumCulled = false; scene.add(burst);
      const dirs = Array.from({ length: NPB * NB3 }, () => { const u = Math.random() * 2 - 1, a = Math.random() * 6.2832, r = Math.sqrt(1 - u * u); return { d: V(r * Math.cos(a), u, r * Math.sin(a)), sp: 0.45 + Math.random() * 0.35 }; });
      for (let i = 0; i < NPB * NB3; i++) { const pal = PAL[(i / NPB) | 0]; burst.setColorAt(i, new THREE.Color(pal[i % 3])); }
      const hide = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001); for (let i = 0; i < NPB * NB3; i++) burst.setMatrixAt(i, hide); for (let i = 0; i < TRN; i++) trail.setMatrixAt(i, hide);
      // дым после взрыва: мягкие облачка, которые расползаются и медленно оседают вниз, как туман
      const NFG = 12, fogG = new THREE.SphereGeometry(1, 10, 8), fogs = [0, 1, 2].map(() => { const m = new THREE.InstancedMesh(fogG, new THREE.MeshBasicMaterial({ color: 0x9aa4b4, transparent: true, opacity: 0, depthWrite: false }), NFG); m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
      const fogD = Array.from({ length: NFG }, () => ({ x: Math.random() - 0.5, y: Math.random() - 0.3, z: Math.random() - 0.5, s: 0.7 + Math.random() * 0.6 }));
      const flashL = new THREE.PointLight(0xffd9a0, 0, 3, 2); scene.add(flashL);
      const OFF = [V(-0.35, 0.55, 0.35), V(0.0, 0.7, 0.2), V(-0.7, 0.5, 0.4)], L0 = [3.0, 6.6, 10.2], FL = 0.8, CY = 14.5, PREP = V(0.07, 0.92, 0.2), HI = V(0.3, 1.12, 0.12);
      const st = [0, 1, 2].map(() => ({ fly: false, o: V(0, 0, 0), c: V(0, 0, 0) })); const cc = new THREE.Color(), hw = V(0, 0, 0), fw2 = V(0, 0, 0), tw = V(0, 0, 0), qa2 = V(0, 0, 0), UP = V(0, 1, 0);
      fireFn = (ts, dt) => {
        const ft = ts - (TEND + 0.7);
        if (ft < 0) { held.visible = false; flyR.visible = false; burst.visible = false; trail.visible = false; lighter.visible = false; fuseL.intensity = 0; return; }
        burst.visible = true; const cyc = ft % CY; let smokeOn = false, heldVis = false, flyVis = false, light = 0, lit = 0, flameOn = false, fuseOn = false, armTarget = null, lightTarget = null;
        for (let i = 0; i < 3; i++) {
          const t = cyc - L0[i], S = st[i], pre = L0[i] - 2.4;
          if (cyc >= pre && t < FL * 0.0 + 0.0) {   // ракета в руках до запуска
            heldVis = true; const u = sm(L0[i] - 0.45, L0[i], cyc);
            armTarget = PREP.clone().lerp(HI, u);
            const w0 = L0[i] - 1.7, w1 = L0[i] - 0.25;   // зажигалка: рука подходит к фитилю, чиркает, держит пламя
            if (cyc > w0 && cyc < w1) { lit = 1; lightTarget = true; flameOn = true; if (cyc > w0 + 0.55) fuseOn = true; }
            else if (cyc >= w1 - 0.0 && cyc < w1 + 0.3) lit = 0;
            fuseOn = fuseOn || (cyc >= w1 && cyc < L0[i]);
            if (cyc < w0) lightTarget = null;
          }
          if (t < 0) { S.fly = false; continue; }
          if (!S.fly) { S.fly = true; S.o.copy(hw.lengthSq() ? hw : V(0, 1.2, 0.3)); S.c.copy(S.o).add(OFF[i]); }
          if (t < FL) {
            flyVis = true; const u = t / FL, e = 1 - (1 - u) * (1 - u);
            flyR.position.copy(S.o).addScaledVector(OFF[i], e); flyR.quaternion.setFromUnitVectors(UP, tw.copy(OFF[i]).normalize());
            for (let k = 0; k < TRN; k++) { const ue = Math.max(0, e - k * 0.03); dm.position.copy(S.o).addScaledVector(OFF[i], ue).add(V((Math.random() - 0.5) * 0.012, (Math.random() - 0.5) * 0.012 - k * 0.002, (Math.random() - 0.5) * 0.012)); dm.rotation.set(0, 0, 0); dm.scale.setScalar(0.009 * (1 - k / TRN) + 0.002); dm.updateMatrix(); trail.setMatrixAt(k, dm.matrix); }
            trail.instanceMatrix.needsUpdate = true;
          }
          if (t < FL + 1.8) {   // дымный след: тянется за ракетой, потом тает и поднимается
            smokeOn = true; const e = Math.min(1, t / FL), age = Math.max(0, t - FL), fade = Math.max(0, 1 - age / 1.8);
            for (let k = 0; k < NSM; k++) { const ue = Math.max(0, (t < FL ? 1 - (1 - t / FL) * (1 - t / FL) : 1) - k * 0.06); dm.position.copy(S.o).addScaledVector(OFF[i], ue).add(V((k % 3 - 1) * 0.01 * age, 0.05 * age + k * 0.004, 0)); dm.rotation.set(0, 0, 0); dm.scale.setScalar(Math.max(0.0001, (0.01 + k * 0.004 + age * 0.02) * fade * (1 - k / (NSM + 2)))); dm.updateMatrix(); smoke.setMatrixAt(k, dm.matrix); }
            smoke.instanceMatrix.needsUpdate = true; smoke.material.opacity = 0.3 * fade;
          }
          const tb = t - FL, FOGT = 6;
          const fg = fogs[i];
          if (tb > 0.05 && tb < FOGT) {
            const a = Math.min(1, tb / 0.8) * Math.pow(1 - tb / FOGT, 1.4);   // быстро появляется, долго тает
            fg.visible = true; fg.material.opacity = 0.11 * a;
            for (let k = 0; k < NFG; k++) { const d = fogD[k], sp = 1 - Math.exp(-1.4 * tb);
              dm.position.set(S.c.x + d.x * 0.5 * sp, S.c.y + d.y * 0.3 * sp - 0.06 * tb * (0.6 + d.s * 0.4), S.c.z + d.z * 0.5 * sp); dm.rotation.set(0, 0, 0);
              dm.scale.setScalar((0.05 + 0.1 * sp) * d.s); dm.updateMatrix(); fg.setMatrixAt(k, dm.matrix); }
            fg.instanceMatrix.needsUpdate = true;
          } else fg.visible = false;
          for (let k = 0; k < NPB; k++) {
            const idx = i * NPB + k, pd = dirs[idx];
            if (tb < 0 || tb > 1.6) { dm.position.set(0, -5, 0); dm.scale.setScalar(0.0001); }
            else { const ex = (1 - Math.exp(-2.6 * tb)) / 2.6, fade = Math.pow(1 - tb / 1.6, 1.5) * (0.75 + 0.25 * Math.sin(tb * 30 + k));
              dm.position.set(S.c.x + pd.d.x * pd.sp * ex * 2.0, S.c.y + pd.d.y * pd.sp * ex * 2.0 - 0.22 * tb * tb, S.c.z + pd.d.z * pd.sp * ex * 2.0); dm.scale.setScalar(0.022 * Math.sqrt(Math.max(0, fade)));
              const pal = PAL[i]; cc.setHex(pal[k % 3]).multiplyScalar(fade); burst.setColorAt(idx, cc); }
            dm.rotation.set(0, 0, 0); dm.updateMatrix(); burst.setMatrixAt(idx, dm.matrix);
          }
          if (tb > 0 && tb < 0.6) { flashL.position.copy(S.c); light = Math.max(light, 5 * Math.exp(-tb * 6)); }
        }
        // руки: свободная держит ракету перед грудью (потом поднимает для запуска), рабочая подносит зажигалку к фитилю
        robot.updateMatrixWorld(true);
        if (armTarget) {
          ik(armF, robot.localToWorld(tw.copy(armTarget))); armF.tip.updateWorldMatrix(true, false); armF.tip.getWorldPosition(hw);
          held.position.copy(hw).add(V(0, -0.012, 0.0)); held.quaternion.identity(); fw2.copy(held.position).add(V(0.029, -0.044, -0.007));
          if (lightTarget) { robot.localToWorld(qa2.copy(armP.sh.position)); tw.copy(fw2).sub(qa2).normalize(); ik(armP, tw.multiplyScalar(-0.11).add(fw2)); lighter.visible = true; }
          else { lighter.visible = false; }
        } else lighter.visible = false;
        const fl = flameOn ? 0.85 + 0.3 * Math.random() : 0; flame.visible = flameOn; flame.scale.set(fl * 0.9, fl * (1 + 0.25 * Math.random()), fl * 0.9); flame.userData.core.visible = flameOn;
        for (let k = 0; k < NFS; k++) { if (fuseOn) { dm.position.set(fw2.x + (Math.random() - 0.3) * 0.05, fw2.y + (Math.random() - 0.4) * 0.05, fw2.z + (Math.random() - 0.5) * 0.04); dm.scale.setScalar(0.0028 * (0.5 + Math.random())); } else { dm.position.set(0, -5, 0); dm.scale.setScalar(0.0001); } dm.rotation.set(0, 0, 0); dm.updateMatrix(); fsp.setMatrixAt(k, dm.matrix); }
        fsp.instanceMatrix.needsUpdate = true;
        spk.visible = fuseOn; if (fuseOn) { const f = 0.8 + 0.6 * Math.random(); spk.scale.setScalar(f); }
        fuseL.position.copy(fw2); fuseL.intensity = fuseOn ? 0.9 + 0.5 * Math.random() : (flameOn ? 0.4 : 0);
        held.visible = heldVis; flyR.visible = flyVis; trail.visible = flyVis; smoke.visible = smokeOn; flashL.intensity = light;
        burst.instanceMatrix.needsUpdate = true; if (burst.instanceColor) burst.instanceColor.needsUpdate = true;
      };
    }
    const gold = new THREE.PointLight(0xffc65a, 0, 3.2, 2); gold.position.set(0.1, 1.15, 0.75); scene.add(gold);
    const tc = new THREE.Color(), off = new THREE.Color(0x2a3036);
    garlandFn = (ft) => {
      gold.intensity = 2.2 * THREE.MathUtils.clamp((ft - 0.5) / 1.8, 0, 1);
      const now = performance.now() * 0.0032;
      for (const g of garlands) {
        for (let i = 0; i < g.nb; i++) {
          const on = THREE.MathUtils.clamp((ft - 0.35 - g.delay - i * 0.045) * 4, 0, 1), tw = 0.78 + 0.22 * Math.sin(now + i * 1.7);
          tc.setHex(bulbCol[(i + g.delay * 5 | 0) % 5]); g.bulbs.setColorAt(i, tc.clone().lerp(off, 1 - on).multiplyScalar(on > 0 ? 0.4 + 0.6 * on * tw : 1));
          g.hCol[i * 3] = tc.r * on * tw * 0.9; g.hCol[i * 3 + 1] = tc.g * on * tw * 0.9; g.hCol[i * 3 + 2] = tc.b * on * tw * 0.9;
        }
        g.bulbs.instanceColor.needsUpdate = true; g.hGeo.attributes.color.needsUpdate = true;
      }
    };
    garlandFn(seq - TIN);

    // снежная пыль из-под ног: при каждом шаге поднимается облачко и оседает
    const NPF = 48, pf = Array.from({ length: NPF }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), l: 0, m: 0.5 }));
    const pfMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xf4f9ff, transparent: true, opacity: 0.8, depthWrite: false }), NPF); pfMesh.frustumCulled = false; scene.add(pfMesh);
    let lastStep = -1, pi = 0; const fw = new THREE.Vector3();
    puffFn = (walking, ph, dt) => {
      if (!dt) return;
      const st = Math.floor(ph / Math.PI);
      if (walking && st !== lastStep) {
        lastStep = st; const side = st % 2 ? 1 : -1; robot.localToWorld(fw.set(side * 0.095, 0.03, 0.04));
        for (let k = 0; k < 9; k++) { const q = pf[pi++ % NPF]; q.p.copy(fw); q.v.set((Math.random() - 0.3) * 0.5, 0.25 + Math.random() * 0.35, (Math.random() - 0.5) * 0.5); q.l = q.m = 0.7 + Math.random() * 0.5; }
      }
      for (let i = 0; i < NPF; i++) {
        const q = pf[i];
        if (q.l <= 0) { dm.position.set(0, -5, 0); dm.scale.setScalar(0.0001); dm.updateMatrix(); pfMesh.setMatrixAt(i, dm.matrix); continue; }
        q.l -= dt; q.v.y -= 0.7 * dt; q.v.multiplyScalar(1 - 1.2 * dt); q.p.addScaledVector(q.v, dt); if (q.p.y < 0.012) { q.p.y = 0.012; q.v.set(0, 0, 0); }
        const u = q.l / q.m; dm.position.copy(q.p); dm.rotation.set(0, 0, 0); dm.scale.setScalar(Math.max(0.0001, (0.028 + 0.05 * (1 - u)) * Math.min(1, u * 3))); dm.updateMatrix(); pfMesh.setMatrixAt(i, dm.matrix);
      }
      pfMesh.instanceMatrix.needsUpdate = true;
    };
    for (const l of [legL, legR]) {   // снег на ногах: на ботинках, коленях и голенях
      snow(l.knee, 0, -0.164, 0.06, 0.07, 0.03, 0.1); snow(l.knee, 0, -0.19, 0.14, 0.06, 0.025, 0.06);
      snow(l.knee, 0, -0.05, 0.03, 0.042, 0.05, 0.03); snow(l.knee, 0.02, -0.12, -0.03, 0.035, 0.04, 0.025);
      snow(l.hip, 0, -0.14, 0.03, 0.04, 0.045, 0.03);
    }
  }

  PM('scene built');
  try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); } catch (e) { /* не страшно: скомпилируется при первом кадре */ }
  PM('compiled');
  // ---------- размеры и цикл ----------
  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;   // реальный размер холста (на телефоне он ниже панели)
    const w = cw > 0 && ch > 0 ? cw : host.clientWidth, h = cw > 0 && ch > 0 ? ch : host.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // на узких экранах отодвигаем камеру
    const k = Math.max(1, 1.15 / Math.min(1.15, camera.aspect));
    camera.position.sub(target).setLength(6.4 * Math.max(1, 1.2 / camera.aspect)).add(target);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host); new ResizeObserver(resize).observe(canvas); resize();
  // если видеокарта телефона потеряла контекст — возвращаем обычную картинку вместо чёрного экрана
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); host.classList.remove('has-3d'); host.classList.remove('load-3d'); running = false; visible = false; });

  // компоновка кадра: насос в верхней части панели, текст внизу
  function fitFrame() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    const w = cw > 0 && ch > 0 ? cw : host.clientWidth, h = cw > 0 && ch > 0 ? ch : host.clientHeight;
    camera.setViewOffset(w, h, 0, h * (innerWidth <= 1080 ? 0.0 : 0.27), w, h);
  }
  fitFrame(); new ResizeObserver(fitFrame).observe(host); new ResizeObserver(fitFrame).observe(canvas);

  if (window.__alarPump) window.__alarPump.shot = () => { renderer.render(scene, camera); return canvas.toDataURL('image/webp', 0.86); };   // для создания заставки (poster)
  let visible = true, last = performance.now(), t = 0;
  new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) loop(); }, { threshold: 0.01 }).observe(host);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) loop(); });
  let running = false, blankChk = 0;
  // тепло и пар: пока насос работает, он нагревается — над мотором и корпусом поднимается пар, а снег на нём медленно тает
  let heat = 0; if (window.__alarPump) window.__alarPump.heat = v => { heat = v; };
  const NST = LOW ? 10 : 22, steam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xeaf3fb, transparent: true, opacity: 0.12, depthWrite: false }), NST); steam.frustumCulled = false; steam.visible = false; scene.add(steam);
  const stD = Array.from({ length: NST }, (_, i) => ({ ph: i / NST, e: i % 2, dx: (Math.random() - 0.5) * 0.22, dz: (Math.random() - 0.5) * 0.18, w: Math.random() * 6.28, sp: 0.16 + Math.random() * 0.08 }));
  const pv = new THREE.Vector3();
  function loop() {
    if (running) return; running = true;
    const step = (now) => {
      if (!visible || document.hidden) { running = false; return; }
      if (LOW && now - last < 32) { requestAnimationFrame(step); return; }
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      if (!reduce) {
        if (!isFinite(FIX)) seq += dt;
        applySeq(seq, dt);
        rotor.rotation.x += dt * 34 * power;
        // пуск: резкий толчок всего агрегата, дрожь, затем она утихает до ровной работы
        const ft = seq - TIN, calm = ft > 0 ? Math.exp(-ft / 1.8) : 0;
        const jolt = ft > 0 && ft < 3.2 ? Math.exp(-ft * 1.7) * Math.sin(ft * 58) : 0, run = power * (0.0006 + 0.0030 * calm) * (0.85 + 0.15 * Math.sin(t * 3.1));
        const j = power * (0.0004 + 0.0012 * calm);
        pump.position.set(-0.2 + jolt * 0.016 + Math.sin(t * 47) * run, Math.abs(jolt) * 0.006 + Math.sin(t * 71) * run * 0.7, Math.cos(t * 39) * run * 0.8 + jolt * 0.01);
        pump.rotation.set(jolt * 0.012 + Math.sin(t * 53) * run * 0.5, 0, jolt * 0.02);
        motor.position.y = Math.sin(t * 95) * j; motor.position.z = Math.cos(t * 83) * j * 0.8;
        volute.position.y = AY + Math.sin(t * 91) * j * 0.5;
        needle.rotation.z = -Math.PI * (0.75 + 1.5 * 0.52 * power) - Math.PI / 2 + (Math.sin(t * 7) * 0.012 + Math.sin(t * 2.3) * 0.02) * power;
        ledMat.emissiveIntensity = 1.1 + 0.6 * Math.sin(t * 5);
        ledMat.emissive.setHex(power > 0.02 ? 0x2dff8a : 0xff2a2a); if (power <= 0.02) ledMat.emissiveIntensity = 0.7;
        parts.visible = power > 0.03;
        for (let i = 0; i < NP; i++) {
          const p = pdata[i]; p.t += dt * p.v * power; if (p.t > 1) p.t -= 1;
          if (p.s === 0) pv.set(VX - 1.04 + p.t * 0.5, AY + Math.cos(p.a + t * 0.8) * p.r * (0.8 + 0.2 * Math.sin(t * 3 + p.w)), Math.sin(p.a + t * 0.8) * p.r);
          else pv.set(VX + Math.cos(p.a + t * 0.8) * p.r, AY + 0.79 + p.t * 0.46, Math.sin(p.a + t * 0.8) * p.r);
          dm.position.copy(pv); dm.rotation.set(0, 0, 0); dm.scale.setScalar(p.sz * (0.8 + 0.3 * Math.sin(t * 7 + p.w))); dm.updateMatrix(); parts.setMatrixAt(i, dm.matrix);
        }
        parts.instanceMatrix.needsUpdate = true;
        heat = Math.min(1, heat + dt * power * 0.022);   // ≈45 с работы — снег почти сошёл
        const sv = heat > 0.02 && power > 0.05;
        steam.visible = sv;
        if (sv) {
          const k = Math.min(1, heat * 4) * power;
          for (let i = 0; i < NST; i++) { const d = stD[i]; d.ph = (d.ph + dt * d.sp) % 1; const a = d.ph;
            const bx = d.e ? VX : 1.05, by = d.e ? AY + 0.78 : AY + MR + 0.12;
            dm.position.set(bx + d.dx + Math.sin(d.w + t * 0.9 + a * 5) * 0.05 * a + 0.04 * a, by + a * 0.85, d.dz + Math.cos(d.w + t * 0.7) * 0.03 * a);
            dm.rotation.set(0, 0, 0); dm.scale.setScalar((0.035 + 0.11 * a) * Math.sin(Math.PI * Math.min(1, a * 1.05)) * k + 0.0001); dm.updateMatrix(); steam.setMatrixAt(i, dm.matrix); }
          steam.instanceMatrix.needsUpdate = true; steam.material.opacity = 0.13;
        }
        if (pumpSnow.length) { const mlt = heat * heat * 0.5 + heat * 0.5;
          for (const o of pumpSnow) { const f = 1 - 0.88 * mlt; o.m.scale.set(o.b.x * (1 - 0.25 * mlt), o.b.y * f, o.b.z * (1 - 0.25 * mlt)); o.m.position.y = o.y0 - o.b.y * (1 - f) * 0.9; } }
      }
      controls.update();
      renderer.render(scene, camera);
      if (!host.classList.contains('has-3d')) { PM('first frame'); host.classList.add('has-3d'); }
      // страховка для телефонов: если сцена нарисовалась пустой (чёрный экран) — возвращаем обычную картинку
      if (blankChk < 4 && ++blankChk >= 2) {
        try {
          const gl = renderer.getContext(), px = new Uint8Array(4); let seen = 0;
          for (let a = 1; a < 6; a++) for (let b = 1; b < 4; b++) { gl.readPixels((gl.drawingBufferWidth * a / 6) | 0, (gl.drawingBufferHeight * b / 4) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[3] > 0) seen++; }
          if (!seen) { host.classList.remove('has-3d'); host.classList.remove('load-3d'); running = false; visible = false; return; }
          blankChk = 9;
        } catch (e) { blankChk = 9; }
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  loop();
  renderer.debug.onShaderError = () => { host.classList.remove('has-3d'); host.classList.remove('load-3d'); running = false; visible = false; };

}
