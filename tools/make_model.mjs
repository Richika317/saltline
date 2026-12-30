// 注意：いまゲームで使うのは、このスクリプトの出力のうち「動きの骨と動き」だけ。人の体は、このあと make_people.py と make_lod.mjs で作り直して置き換える
// assets/model/ の人型モデルと動きを、CC0の原データから作り直す（ふだんのビルドでは不要）。
// 使い方： node tools/make_model.mjs UAL1_Standard.fbx <人のモデルのフォルダ>
//   フォルダの中身： modular_men/*.glb と modular_women/*.glb
// 原データ：Quaternius「Universal Animation Library」Standard版（骨と動き）、
//   「Ultimate Modular Men」「Ultimate Modular Women」（人の体）。入手先は assets/model/CREDITS.md
// 出力：body.json（骨と動きと隊員の目次）と body.bin（頂点と動きの数値）
// 人の体は自分の体格のまま使う。動きの骨（65本）の関節を人の関節の位置へ移し、骨の向きは動きの骨のままにする。
// だから同じ動きがどの体格でも再生でき、腕や脚を引き伸ばさずに済む。
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
globalThis.window = globalThis; globalThis.self = globalThis;
globalThis.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }), createElement: () => ({ getContext: () => null, style: {} }) };
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const T = await import(root + '/node_modules/three/build/three.module.js');
const { FBXLoader } = await import(root + '/node_modules/three/examples/jsm/loaders/FBXLoader.js');
const { GLTFLoader } = await import(root + '/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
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

// --- 隊員：役割ごとの人の体。base は体、head は頭だけ別の人から借りるとき。tall は頭の関節の高さ（当たり判定の頭に合わせて全員同じ）、
//     wide は横幅の倍率、arm は腕を伸ばす倍率（原データは腕が短めで、両手で銃を構えると届かないため）
const CHARS = {
  hayate: { base: 'modular_women/SciFi', wide: 1, arm: 1.06 },
  mihari: { base: 'modular_men/Adventurer', wide: 1, arm: 1.22 },
  iwato: { base: 'modular_men/Swat', head: 'modular_men/Casual2', wide: 1.1, arm: 1.12 },
};
const HEAD_Y = 1.57, CMX = new T.Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
// 動きの骨の、両腕を広げた姿勢での位置（ゲームの向き：Yが上、-Zが前）
const UP = sk.boneInverses.map(m => new T.Vector3().setFromMatrixPosition(CMX.clone().multiply(m.clone().invert())));
const ub = n => B.findIndex(b => b.name == n);
async function loadGlb(file) {
  const b = fs.readFileSync(file), g = await new Promise((res, rej) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', res, rej));
  g.scene.updateMatrixWorld(true); const ms = []; g.scene.traverse(o => { if (o.isSkinnedMesh) ms.push(o) });
  const hb = ms[0].skeleton.bones, names = hb.map(x => x.name), bp = hb.map(x => new T.Vector3().setFromMatrixPosition(x.matrixWorld)), v = new T.Vector3();
  const verts = [], tris = [];
  for (const m of ms) {
    m.skeleton.update(); const ge = m.geometry, p = ge.attributes.position, si = ge.attributes.skinIndex, sw = ge.attributes.skinWeight, v0 = verts.length;
    for (let i = 0; i < p.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); verts.push({ p: v.clone(), w: [0, 1, 2, 3].map(k => [m.skeleton.bones[si.getComponent(i, k)].name, sw.getComponent(i, k)]).filter(x => x[1] > 0), mat: m.material.name, col: '#' + m.material.color.getHexString(), part: m.name }) }
    const ix = ge.index; for (let i = 0; i < (ix ? ix.count : p.count); i++) tris.push(v0 + (ix ? ix.getX(i) : i));
  }
  // 向きと大きさをそろえる：つま先のある側が前。地面は根元の骨、身長は頭の関節の高さで合わせる
  const J = n => bp[names.indexOf(n)], fl = J('FootL'); let cz = 0, cn = 0; for (const q of verts) if (q.w.some(x => x[0] == 'FootL' && x[1] > .5)) { cz += q.p.z; cn++ }
  const front = Math.sign(cz / cn - fl.z), k = HEAD_Y / (J('Head').y - J('Root').y);
  const G = new T.Matrix4().makeTranslation(0, -J('Root').y, -J('UpperLegL').z).premultiply(new T.Matrix4().makeScale(k, k, k)).premultiply(new T.Matrix4().makeRotationY(front > 0 ? Math.PI : 0));
  for (const q of verts) q.p.applyMatrix4(G); const joints = {}; names.forEach((n, i) => joints[n] = bp[i].clone().applyMatrix4(G));
  return { verts, tris, joints, names, parent: hb.map(x => x.parent && x.parent.isBone ? x.parent.name : null) };
}
const dirG = process.argv[3], chars = {};
for (const [cls, C] of Object.entries(CHARS)) {
  const base = await loadGlb(path.join(dirG, C.base + '.glb')); let verts = base.verts, tris = base.tris;
  if (C.head) { // 頭だけ別の人から借りる（同じ骨組みなので、首の位置はそのまま合う）
    const h = await loadGlb(path.join(dirG, C.head + '.glb')), keep = q => !/head/i.test(q.part), nv = [], nt = [], re = new Map();
    const take = (src, ok) => { for (let i = 0; i < src.tris.length; i += 3) { const t = src.tris.slice(i, i + 3); if (!ok(src.verts[t[0]])) continue; for (const j of t) { const key = (src == h ? 'h' : 'b') + j; if (!re.has(key)) { re.set(key, nv.length); nv.push(src.verts[j]) } nt.push(re.get(key)) } } };
    take(base, keep); take(h, q => !keep(q)); verts = nv; tris = nt;
  }
  // 人の骨 → 動きの骨
  const J = base.joints, map = {}, fing = {};
  for (const n of base.names) { const m = n.match(/^(Index|Middle|Ring|Pinky|Thumb)(\d)([LR])$/); if (m) (fing[m[1] + m[3]] = fing[m[1] + m[3]] || []).push(+m[2]) }
  for (const k in fing) { const a = fing[k].sort(), f = k.slice(0, -1), e = k.slice(-1), o = f == 'Thumb' && a.length < 3 ? 2 : 1; a.forEach((d, i) => map[f + d + e] = `${f.toLowerCase()}_0${i + o}_${e.toLowerCase()}`) }
  Object.assign(map, { Root: 'pelvis', Hips: 'pelvis', Abdomen: 'spine_01', Torso: 'spine_02', Chest: 'spine_03', Neck: 'neck_01', Head: 'Head' });
  for (const [e, u] of [['L', 'l'], ['R', 'r']]) Object.assign(map, { ['Shoulder' + e]: 'clavicle_' + u, ['UpperArm' + e]: 'upperarm_' + u, ['LowerArm' + e]: 'lowerarm_' + u, ['Hand' + e]: 'hand_' + u, ['UpperLeg' + e]: 'thigh_' + u, ['LowerLeg' + e]: 'calf_' + u, ['Foot' + e]: 'foot_' + u });
  for (const n of base.names) if (!map[n]) { let p = n; while (p && !map[p]) p = base.parent[base.names.indexOf(p)]; map[n] = map[p] || 'pelvis'; console.log(cls, '対応のない骨', n, '→', map[n]) }
  // 関節の位置。腰は両ももの付け根から、足首は足の骨（かかとの下にある）から決める
  const jp = B.map(() => null), kk = J.UpperLegL.y / UP[ub('thigh_l')].y;
  for (const [h, u] of Object.entries(map)) if (h != 'Root' && h != 'Hips') jp[ub(u)] = J[h].clone();
  jp[0] = new T.Vector3(); jp[ub('pelvis')] = J.UpperLegL.clone().add(J.UpperLegR).multiplyScalar(.5).add(UP[ub('pelvis')].clone().sub(UP[ub('thigh_l')].clone().add(UP[ub('thigh_r')]).multiplyScalar(.5)).multiplyScalar(kk));
  for (const e of ['l', 'r']) { const f = jp[ub('foot_' + e)]; f.y = UP[ub('foot_l')].y; f.z += .06 }
  // 腕を少し伸ばし（肩から手首まで）、手は手首を中心に少し小さくする（原データは腕が短く手が大きい）。最後に横幅を変える
  const sx = Math.abs(J.UpperArmL.x), wx = Math.abs(J.HandL.x), HS = C.hand || .86, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) };
  const warp = p => { const a = Math.abs(p.x), sg = Math.sign(p.x), w = J[sg < 0 ? 'HandL' : 'HandR'], h = 1 + (HS - 1) * ss(wx - .02, wx + .03, a); if (h < 1) { p.y = w.y + (p.y - w.y) * h; p.z = w.z + (p.z - w.z) * h }
    if (a > sx) p.x = sg * (sx + (Math.min(a, wx) - sx) * C.arm + Math.max(0, a - wx) * HS); p.x *= C.wide; p.z *= C.wide; return p };
  for (const q of verts) warp(q.p); for (const p of jp) if (p) warp(p);
  B.forEach((b, i) => { if (!jp[i]) { const p = B.indexOf(b.parent); jp[i] = jp[p].clone().add(UP[i].clone().sub(UP[p])) } });
  // 頂点：同じ場所で同じ色のものをまとめる（面の向きはゲーム側で計算する）
  const seen = new Map(), mats = [], vp = [], vi = [], vw = [], vm = [], index = [], used = {};
  for (const t of tris) {
    const q = verts[t], key = q.p.toArray().map(x => Math.round(x * 4000)).join() + q.mat; let k = seen.get(key);
    if (k === undefined) {
      k = vm.length; seen.set(key, k); vp.push(q.p.x, q.p.y, q.p.z); let mi = mats.findIndex(m => m.n == q.mat); if (mi < 0) { mi = mats.length; mats.push({ n: q.mat, c: q.col }) } vm.push(mi);
      const acc = {}; for (const [n, w] of q.w) { const u = ub(map[n]); acc[u] = (acc[u] || 0) + w } const w = Object.entries(acc).map(([u, x]) => [x, +u]).sort((a, b) => b[0] - a[0]).slice(0, 4); while (w.length < 4) w.push([0, 0]);
      const s = w.reduce((a, x) => a + x[0], 0), qz = w.map(x => Math.round(x[0] / s * 255)); qz[0] += 255 - qz.reduce((a, x) => a + x, 0);
      for (let j = 0; j < 4; j++) { vi.push(qz[j] ? w[j][1] : 0); vw.push(qz[j]); if (qz[j]) used[B[w[j][1]].name] = 1 }
    }
    index.push(k);
  }
  const idx = []; for (let i = 0; i < index.length; i += 3) if (index[i] != index[i + 1] && index[i + 1] != index[i + 2] && index[i] != index[i + 2]) idx.push(index[i], index[i + 1], index[i + 2]);
  const nv = vm.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < vp.length; i++) { lo[i % 3] = Math.min(lo[i % 3], vp[i]); hi[i % 3] = Math.max(hi[i % 3], vp[i]) }
  if (nv > 65535) throw new Error('頂点が多すぎる');
  chars[cls] = { src: C, nv, ni: idx.length, lo, hi, mats, k: +kk.toFixed(4), pos: put(Int16Array.from(vp, (v, i) => Math.round((v - lo[i % 3]) / (hi[i % 3] - lo[i % 3]) * 65535 - 32768))), skin: put(Uint8Array.from(vi)), wgt: put(Uint8Array.from(vw)), mat: put(Uint8Array.from(vm)), idx: put(Uint16Array.from(idx)), joints: put(Float32Array.from(jp.flatMap(p => p.toArray()))) };
  console.log(cls, 'verts', nv, 'tris', idx.length / 3, 'k', kk.toFixed(3), 'height', hi[1].toFixed(2), 'reach', (jp[ub('hand_l')].distanceTo(jp[ub('upperarm_l')])).toFixed(2), 'mats', mats.map(m => m.n + m.c).join(' '));
}
const meta = { fps: FPS, bones: B.map(b => ({ n: b.name, p: B.indexOf(b.parent) })), body, chars, clips: {} };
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
console.log('bytes', out.length, 'body bones', body.length, 'fingers', meta.fingers.length);
console.log(Object.entries(meta.clips).map(([k, c]) => `${k} ${(c.n / FPS).toFixed(2)}s${c.speed ? ' ' + c.speed + 'm/s lead ' + c.lead : ''}`).join(', '));
