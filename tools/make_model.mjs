// assets/model/ の人型モデルと動きを、CC0の原データから作り直す（ふだんのビルドでは不要）。
// 使い方： node tools/make_model.mjs UAL1_Standard.fbx
// 原データ：Quaternius「Universal Animation Library」Standard版（入手先は assets/model/CREDITS.md）
// 出力：body.json（骨と動きの目次）と body.bin（頂点と動きの数値）
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
globalThis.window = globalThis; globalThis.self = globalThis;
globalThis.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }), createElement: () => ({ getContext: () => null, style: {} }) };
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const T = await import(root + '/node_modules/three/build/three.module.js');
const { FBXLoader } = await import(root + '/node_modules/three/examples/jsm/loaders/FBXLoader.js');
const buf = fs.readFileSync(process.argv[2]); const warn = console.warn; console.warn = () => {};
const fbx = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), ''); console.warn = warn;
fbx.updateMatrixWorld(true);
const mesh = fbx.children.find(c => c.isSkinnedMesh), sk = mesh.skeleton, B = sk.bones, FPS = 24;
// 使う動き： ゲーム内の名前 → 原データの名前
const CLIPS = { idle: 'Idle_Loop', aim: 'Pistol_Idle_Loop', walk: 'Walk_Loop', jog: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', crouch: 'Crouch_Idle_Loop', sneak: 'Crouch_Fwd_Loop',
  air: 'Jump_Loop', death: 'Death01', hit: 'Hit_Chest', sit: 'Sitting_Idle_Loop' };
const finger = n => /^(index|thumb|pinky|middle|ring)_/.test(n);
const body = B.map((b, i) => i).filter(i => !finger(B[i].name));
const parts = []; let off = 0;
const put = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); const o = off; parts.push(u); off += u.length; while (off % 4) { parts.push(new Uint8Array(1)); off++ } return o };

// --- 頂点：重なった頂点をまとめ、座標を16ビットに詰める
const G = mesh.geometry, P = G.attributes.position, N = G.attributes.normal, SI = G.attributes.skinIndex, SW = G.attributes.skinWeight;
const matOf = new Uint8Array(P.count); for (const g of G.groups) for (let i = g.start; i < g.start + g.count; i++) matOf[i] = g.materialIndex;
const map = new Map(), vp = [], vn = [], vi = [], vw = [], vm = [], index = [];
for (let i = 0; i < P.count; i++) {
  const w = [0, 1, 2, 3].map(k => [SW.getComponent(i, k), SI.getComponent(i, k)]).sort((a, b) => b[0] - a[0]); const s = w.reduce((a, x) => a + x[0], 0);
  let q = w.map(x => Math.round(x[0] / s * 255)); q[0] += 255 - q.reduce((a, x) => a + x, 0);
  const key = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 2e4)).join() + '|' + [N.getX(i), N.getY(i), N.getZ(i)].map(v => Math.round(v * 60)).join() + '|' + matOf[i];
  let k = map.get(key);
  if (k === undefined) { k = vm.length; map.set(key, k); vp.push(P.getX(i), P.getY(i), P.getZ(i)); vn.push(N.getX(i), N.getY(i), N.getZ(i)); for (let j = 0; j < 4; j++) { vi.push(q[j] ? w[j][1] : 0); vw.push(q[j]) } vm.push(matOf[i]) }
  index.push(k);
}
const nv = vm.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (let i = 0; i < vp.length; i++) { lo[i % 3] = Math.min(lo[i % 3], vp[i]); hi[i % 3] = Math.max(hi[i % 3], vp[i]) }
const meta = { fps: FPS, bones: B.map(b => ({ n: b.name, p: B.indexOf(b.parent) })), body, nv, ni: index.length, lo, hi, mats: mesh.material.map(m => m.name), clips: {} };
meta.pos = put(Int16Array.from(vp, (v, i) => Math.round((v - lo[i % 3]) / (hi[i % 3] - lo[i % 3]) * 65535 - 32768)));
meta.nrm = put(Int8Array.from(vn, v => Math.round(v * 127)));
meta.skin = put(Uint8Array.from(vi)); meta.wgt = put(Uint8Array.from(vw)); meta.mat = put(Uint8Array.from(vm));
meta.idx = put(Uint16Array.from(index));
meta.inv = put(Float32Array.from(sk.boneInverses.flatMap(m => m.elements)));

// --- 動き：24コマ/秒のまま、体の骨の回転と腰の位置だけを持つ。指は握った形を1つだけ持つ
const pelvis = B.findIndex(b => b.name == 'pelvis');
const track = (a, n, kind) => a.tracks.find(t => t.name == n + '.' + kind);
const find = n => fbx.animations.find(a => a.name.split('|')[1] == n);
const rest = find('A_TPose');
meta.rest = put(Float32Array.from(B.flatMap(b => [...track(rest, b.name, 'position').values.slice(0, 3), ...track(rest, b.name, 'quaternion').values.slice(0, 4)])));
const grip = find('Pistol_Idle_Loop'); meta.fingers = B.map((b, i) => i).filter(i => finger(B[i].name));
meta.grip = put(Float32Array.from(meta.fingers.flatMap(i => [...track(grip, B[i].name, 'quaternion').values.slice(0, 4)])));
const mixer = new T.AnimationMixer(fbx), v = new T.Vector3();
for (const [name, src] of Object.entries(CLIPS)) {
  const a = find(src), n = track(a, 'pelvis', 'quaternion').times.length, q = new Int16Array(n * body.length * 4), p = new Float32Array(n * 3);
  for (let f = 0; f < n; f++) {
    body.forEach((bi, j) => { const t = track(a, B[bi].name, 'quaternion'), k = Math.min(f, t.times.length - 1); for (let c = 0; c < 4; c++) q[(f * body.length + j) * 4 + c] = Math.round(t.values[k * 4 + c] * 32767) });
    const t = track(a, 'pelvis', 'position'), k = Math.min(f, t.times.length - 1); p.set(t.values.slice(k * 3, k * 3 + 3), f * 3);
  }
  const c = meta.clips[name] = { n, q: put(q), p: put(p) };
  // 足が地面に着いている間の速さから、足が滑らない移動速度を測る
  if (['walk', 'jog', 'sprint', 'sneak'].includes(name)) {
    const act = mixer.clipAction(a); mixer.stopAllAction(); act.play(); const foot = B.find(b => b.name == 'foot_l'), ys = [], zs = [];
    for (let f = 0; f < n - 1; f++) { mixer.setTime(f / FPS); fbx.updateMatrixWorld(true); v.setFromMatrixPosition(foot.matrixWorld); ys.push(v.y); zs.push(v.z) }
    // 接地中の足は体に対して一定の速さで後ろへ動く。その速さ（速い3コマの平均）が、足の滑らない移動速度
    const m = n - 1, vel = ys.map((y, f) => (ys[(f + 1) % m] - ys[(f + m - 1) % m]) * FPS / 2).sort((x, y) => y - x), top = vel.slice(0, 3);
    const s = top.reduce((x, y) => x + y, 0) / top.length; c.lead = +(ys.indexOf(Math.min(...ys)) / m).toFixed(3);
    if (process.env.DBG) console.log(name, 'y', ys.map(x => x.toFixed(2)).join(' '), '\n z', zs.map(x => x.toFixed(2)).join(' '));
    c.speed = +s.toFixed(2); act.stop();
  }
}
const out = Buffer.concat(parts);
fs.writeFileSync(root + '/assets/model/body.bin', out); fs.writeFileSync(root + '/assets/model/body.json', JSON.stringify(meta));
console.log('verts', nv, 'tris', index.length / 3, 'bytes', out.length, 'body bones', body.length, 'fingers', meta.fingers.length);
console.log(Object.entries(meta.clips).map(([k, c]) => `${k} ${(c.n / FPS).toFixed(2)}s${c.speed ? ' ' + c.speed + 'm/s lead ' + c.lead : ''}`).join(', '));
