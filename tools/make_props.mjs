// assets/props/props.json と props.bin を、Poly Haven（CC0）のglTFから作る（ふだんのビルドでは不要）。
// 使い方： node tools/make_props.mjs 素材フォルダ（make_tex.py と同じもの）
// 面を減らし、頂点を小さな整数にして1つのファイルにまとめる。部品（part）ごとに、材質の名前（質感の絵の名前）を持つ。
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), src = process.argv[2];
const I = 'models-industrial-and-infrastructure', C = 'models-containers-and-storage', A = 'models-architecture', W = 'models-weapons';
// 名前: [リポジトリ, 目標の三角形の数, 使う部品（なければ全部）, 部品を分けて残すか]
const P = {
  concrete_road_barrier: [I, 1500], concrete_road_barrier_02: [I, 1400], utility_box_01: [I, 1200], portable_generator: [I, 5000], exterior_aircon_unit: [I, 2600, n => n == 'exterior_aircon_unit'],
  wooden_military_crate: [C, 1100], old_military_crate: [C, 1300, n => /_a$/.test(n)], barrel_03: [C, 800], Barrel_01: [C, 1000], cement_bag: [C, 400], metal_jerrycan_green: [C, 900],
  rollershutter_door: [A, 700, n => n == 'rollershutter_door'], rollershutter_window_01: [A, 700, n => n == 'rollershutter_window_01'],
  bolt_action_rifle_7_62: [W, 0, null, 1],
};
const parts = []; let off = 0;
const put = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o = off; parts.push(u); off += u.length; while (off % 4) { parts.push(new Uint8Array(1)); off++ } return o };
const COMP = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, meta = {};
for (const [name, [repo, want, pick, split]] of Object.entries(P)) {
  const base = path.join(src, 'polyhaven-' + repo, name), k = fs.existsSync(base + '/1k') ? '1k' : '2k', g = JSON.parse(fs.readFileSync(`${base}/${k}/${name}_${k}.gltf`)), bin = fs.readFileSync(`${base}/${k}/${g.buffers[0].uri}`);
  const acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = COMP[a.componentType], n = a.count * NC[a.type], s = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.buffer.slice(bin.byteOffset + s, bin.byteOffset + s + n * T.BYTES_PER_ELEMENT)) };
  const groups = new Map();
  for (const nd of g.nodes) {
    if (nd.mesh == null || pick && !pick(nd.name)) continue; const t = nd.translation || [0, 0, 0], q = nd.rotation || [0, 0, 0, 1], sc = nd.scale || [1, 1, 1];
    const rot = v => { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx] };
    for (const pr of g.meshes[nd.mesh].primitives) {
      const mat = g.materials[pr.material].name, key = (split ? nd.name.replace(name + '_', '').replace(name, 'body') + '|' : '|') + mat; if (!groups.has(key)) groups.set(key, { p: [], n: [], u: [], i: [], mat });
      const G = groups.get(key), v0 = G.p.length / 3, p = acc(pr.attributes.POSITION), n = acc(pr.attributes.NORMAL), u = acc(pr.attributes.TEXCOORD_0);
      for (let i = 0; i < p.length; i += 3) { const a = rot([p[i] * sc[0], p[i + 1] * sc[1], p[i + 2] * sc[2]]), b = rot([n[i], n[i + 1], n[i + 2]]); G.p.push(a[0] + t[0], a[1] + t[1], a[2] + t[2]); G.n.push(...b) } G.u.push(...u); for (const i of acc(pr.indices)) G.i.push(v0 + i);
    }
  }
  const total = [...groups.values()].reduce((s, G) => s + G.i.length / 3, 0), out = meta[name] = [];
  for (const [key, G] of groups) {
    const pos = Float32Array.from(G.p), nor = Float32Array.from(G.n), uv = Float32Array.from(G.u), nv = pos.length / 3, att = new Float32Array(nv * 5); for (let i = 0; i < nv; i++) att.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
    let idx = Uint32Array.from(G.i); const goal = want ? Math.max(12, Math.round(want * (G.i.length / 3) / total)) * 3 : Math.round(G.i.length * (split ? .55 : 1) / 3) * 3;
    if (idx.length > goal) { [idx] = S.simplifyWithAttributes(idx, pos, 3, att, 5, [.5, .5, .5, 1, 1], null, goal, want ? .08 : .004, ['Prune']) }
    const re = new Map(), P2 = [], N2 = [], U2 = [], I2 = []; for (const i of idx) { let j = re.get(i); if (j === undefined) { j = re.size; re.set(i, j); P2.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; N2.push(nor[i * 3] / l * 127, nor[i * 3 + 1] / l * 127, nor[i * 3 + 2] / l * 127, 0); U2.push(uv[i * 2], uv[i * 2 + 1]) } I2.push(j) }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; P2.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v) }); const r = lo.map((v, i) => hi[i] - v || 1);
    out.push({ part: key.split('|')[0], mat: G.mat, nv: re.size, ni: I2.length, lo: lo.map(v => +v.toFixed(5)), hi: hi.map(v => +v.toFixed(5)), pos: put(Uint16Array.from(P2, (v, i) => Math.round((v - lo[i % 3]) / r[i % 3] * 65535))), nor: put(Int8Array.from(N2, Math.round)), uv: put(Float32Array.from(U2)), idx: put(Uint16Array.from(I2)) });
  }
  console.log(name, total, '→', out.reduce((s, o) => s + o.ni / 3, 0), out.map(o => `${o.part}:${o.mat}:${o.ni / 3}`).join(' '));
}
fs.writeFileSync(root + '/assets/props/props.bin', Buffer.concat(parts)); fs.writeFileSync(root + '/assets/props/props.json', JSON.stringify(meta)); console.log('bytes', off);
