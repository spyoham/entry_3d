// A model (.glb) -> out/cars/<uid>.json + .bin: its triangles by material in the model's own space, and the materials' pictures as raw RGBA.
//   node tools/car_export.mjs uid8 ...
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import url from 'node:url';
import { createRequire } from 'node:module';
const HERE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(path.join(HERE, '../../entry-vibe-coding/package.json'))('playwright');
const ids = process.argv.slice(2), OUT = path.join(HERE, 'out', 'cars'); fs.mkdirSync(OUT, { recursive: true });
const page0 = `<!doctype html><body><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const pic = (t, most) => { const i = t.image, k = Math.min(1, most / Math.max(i.width, i.height)), w = Math.max(1, Math.round(i.width * k)), h = Math.max(1, Math.round(i.height * k)); const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); return { w, h, data: x.getImageData(0, 0, w, h).data }; };
window.go = async (id) => {
 const g = await new GLTFLoader().loadAsync('/raw/cars/' + id + '.glb'); g.scene.updateMatrixWorld(true);
 const parts = new Map(), pics = new Map(), send = [];
 const pid = (t) => { if (!t || !t.image) return -1; const k = t.source.uuid; if (!pics.has(k)) { const p = pic(t, 1024); pics.set(k, { n: pics.size, w: p.w, h: p.h, data: p.data, wrap: t.wrapS }); } return pics.get(k).n; };
 g.scene.traverse((o) => { if (!o.isMesh) return; const G = o.geometry, N = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), flip = o.matrixWorld.determinant() < 0; if (!G.attributes.normal) G.computeVertexNormals();
  const ms = [].concat(o.material), P = G.attributes.position, U = G.attributes.uv, U1 = G.attributes.uv1, I = G.index; const groups = G.groups.length && ms.length > 1 ? G.groups : [{ start: 0, count: I ? I.count : P.count, materialIndex: 0 }];
  for (const gr of groups) { const m = ms[gr.materialIndex]; const key = m.uuid;
   if (!parts.has(key)) parts.set(key, { name: m.name, color: m.color ? m.color.toArray() : [1, 1, 1], metal: m.metalness ?? 0, rough: m.roughness ?? 1, opacity: m.transparent ? m.opacity : 1, transparent: m.transparent, cut: m.alphaTest, emissive: m.emissive ? m.emissive.toArray() : [0, 0, 0], map: pid(m.map), mr: pid(m.metalnessMap), nor: pid(m.normalMap), em: pid(m.emissiveMap), coat: m.clearcoat ?? 0, trans: m.transmission ?? 0, pos: [], nrm: [], uv: [], meshes: [] });
   const q = parts.get(key), v = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector2(); const tf = m.map; if (tf) tf.updateMatrix(); const ch = tf && tf.channel === 1 && U1 ? U1 : U; q.meshes.push([o.name, q.pos.length / 9, gr.count / 3]);
   for (let k = gr.start; k < gr.start + gr.count; k += 3) for (const j of flip ? [0, 2, 1] : [0, 1, 2]) { const i = I ? I.getX(k + j) : k + j; v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(G.attributes.normal, i).applyMatrix3(N).normalize(); q.pos.push(v.x, v.y, v.z); q.nrm.push(n.x, n.y, n.z); if (ch) { t.fromBufferAttribute(ch, i); if (tf) t.applyMatrix3(tf.matrix); q.uv.push(t.x, t.y); } else q.uv.push(0, 0); }
  } });
 const meta = { parts: [], pics: [] }; const put = async (name, a) => { await fetch('/put/' + name, { method: 'POST', body: new Blob([a]) }); };
 let nfl = 0; const L = []; for (const q of parts.values()) { const n = q.pos.length / 9; const { pos, nrm, uv, ...r } = q; meta.parts.push({ ...r, tris: n, at: nfl }); const f = new Float32Array(n * 24); f.set(pos, 0); f.set(nrm, n * 9); f.set(uv, n * 18); L.push(f); nfl += n * 24; }
 const all = new Float32Array(nfl); let a = 0; for (const f of L) { all.set(f, a); a += f.length; } await put(id + '.bin', all);
 for (const p of pics.values()) { meta.pics.push({ w: p.w, h: p.h }); await put(id + '_' + p.n + '.rgba', p.data); }
 return meta;
};</script>`;
const types = { '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, a) => { const p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') { a.setHeader('content-type', 'text/html'); return a.end(page0); }
  if (p.startsWith('/put/')) { const f = path.join(OUT, path.basename(p)); const w = fs.createWriteStream(f); q.pipe(w); w.on('close', () => a.end('ok')); return; }
  const f = path.join(HERE, p); if (!f.startsWith(HERE) || !fs.existsSync(f)) { a.statusCode = 404; return a.end(); } a.setHeader('content-type', types[path.extname(f)] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(a); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ headless: true });
await Promise.all(ids.map(async (id) => {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log(id, 'ERR', e.message));
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.waitForFunction(() => window.go);
  try { const m = await p.evaluate((x) => window.go(x), id); fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify(m)); console.log(id, m.parts.length, 'materials', m.parts.reduce((s, x) => s + x.tris, 0), 'triangles', m.pics.length, 'pictures'); } catch (e) { console.log(id, 'FAIL', String(e).slice(0, 300)); }
  await p.close();
}));
await b.close(); srv.close();
