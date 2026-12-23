// Pictures of the downloaded models, to choose from: node tools/preview.mjs uid8 ...  -> out/prev_<uid>.png + the list of their materials
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import url from 'node:url';
import { createRequire } from 'node:module';
const HERE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(path.join(HERE, '../../entry-vibe-coding/package.json'))('playwright');
const ids = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
const page0 = `<!doctype html><body style="margin:0;background:#889"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
window.go = async (id) => {
 const W = 560, H = 340, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W * 2, H * 2); document.body.replaceChildren(r.domElement);
 r.toneMapping = THREE.ACESFilmicToneMapping; const s = new THREE.Scene(); s.background = new THREE.Color(0x9aa4ae);
 s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture;
 const g = await new GLTFLoader().loadAsync('/raw/cars/' + id + '.glb'); s.add(g.scene); g.scene.updateMatrixWorld(true);
 const mats = {}; const big = new THREE.Box3();
 g.scene.traverse((o) => { if (!o.isMesh) return; const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; const b = new THREE.Box3().setFromObject(o);
   for (const m of [].concat(o.material)) { const k = m.name; mats[k] ??= { tris: 0, col: m.color ? '#' + m.color.getHexString() : '', met: m.metalness, rough: m.roughness, tex: !!m.map, alpha: m.transparent ? m.opacity : 1, meshes: 0 }; mats[k].tris += n; mats[k].meshes++; } big.union(b); });
 const c = big.getCenter(new THREE.Vector3()), z = big.getSize(new THREE.Vector3()); const R = z.length() / 2;
 const cam = new THREE.PerspectiveCamera(30, W / H, R / 50, R * 50); r.setScissorTest(true);
 const V = [[1, .45, 1], [-1, .45, -1], [1, .12, 0.02], [0.02, .15, 1]];
 V.forEach((v, i) => { cam.position.copy(new THREE.Vector3(...v).normalize().multiplyScalar(R * 3.3)).add(c); cam.lookAt(c); const x = (i % 2) * W, y = (1 - (i >> 1)) * H; r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(s, cam); });
 return { size: z.toArray().map((x) => +x.toFixed(3)), mats };
};</script>`;
const types = { '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, a) => { const p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') { a.setHeader('content-type', 'text/html'); return a.end(page0); } const f = path.join(HERE, p); if (!f.startsWith(HERE) || !fs.existsSync(f)) { a.statusCode = 404; return a.end(); } a.setHeader('content-type', types[path.extname(f)] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(a); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
await Promise.all(ids.map(async (id) => {
  const p = await b.newPage({ viewport: { width: 1120, height: 680 } }); p.on('pageerror', (e) => console.log(id, 'ERR', e.message));
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.waitForFunction(() => window.go);
  try {
    const i = await p.evaluate((x) => window.go(x), id); await p.screenshot({ path: path.join(HERE, 'out', 'prev_' + id + '.png') });
    fs.writeFileSync(path.join(HERE, 'out', 'prev_' + id + '.json'), JSON.stringify(i, null, 1));
    console.log(id, i.size.join(' x '), Object.keys(i.mats).length, 'materials');
  } catch (e) { console.log(id, 'FAIL', String(e).slice(0, 300)); }
  await p.close();
}));
await b.close(); srv.close();
