// 隊員の体（assets/model）に、遠くで使う粗い形を足す：node tools/make_lod.mjs。make_people.py のあとに毎回実行する。
// 頂点はそのまま使い、三角形の選び方（idx）だけを2段階足す
import { MeshoptSimplifier as S } from 'meshoptimizer';
import { readFileSync, writeFileSync } from 'fs';
await S.ready; const F = 'assets/model/', m = JSON.parse(readFileSync(F + 'body.json')); let b = readFileSync(F + 'body.bin');
for (const c in m.chars) { const d = m.chars[c], at = (C, o, n) => new C(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + n * C.BYTES_PER_ELEMENT)), q = at(Int16Array, d.pos, d.nv * 3), p = new Float32Array(d.nv * 3), I = new Uint32Array(at(Uint16Array, d.idx, d.ni));
  for (let i = 0; i < p.length; i++) p[i] = d.lo[i % 3] + (q[i] + 32768) / 65535 * (d.hi[i % 3] - d.lo[i % 3]);
  d.lod = []; for (const [k, e] of [[.36, .02], [.12, .06]]) { const [r, err] = S.simplify(I, p, 3, Math.floor(I.length * k / 3) * 3, e); while (b.length % 4) b = Buffer.concat([b, Buffer.alloc(1)]); d.lod.push([b.length, r.length]); b = Buffer.concat([b, Buffer.from(new Uint16Array(r).buffer)]); console.log(c, k, I.length / 3, '->', r.length / 3, err.toFixed(4)) } }
writeFileSync(F + 'body.bin', b); writeFileSync(F + 'body.json', JSON.stringify(m)); console.log('bytes', b.length);
